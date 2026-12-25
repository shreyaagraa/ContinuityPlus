"""Routes for recording synthetic clinical visits."""

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, HTTPException, status

from app.doctor_store import clinician_line, get_doctor
from app.schemas.visit import (
    VisitCreate,
    VisitListResponse,
    VisitRecord,
    VisitResponse,
)
from app.services.db_service import db_all_visits, db_create_visit, db_list_visits
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/visits", tags=["Visits"])

# Lightweight in-memory store for the MVP session (PostgreSQL can replace this later).
_VISITS_STORE: dict[str, list[VisitRecord]] = {}


def _format_visit_memory(visit: VisitRecord) -> str:
    meds = ", ".join(visit.medications_reviewed) if visit.medications_reviewed else "Not documented"
    allergies = ", ".join(visit.allergies_reviewed) if visit.allergies_reviewed else "Not documented"
    labs = ", ".join(visit.labs_or_tests) if visit.labs_or_tests else "None documented"
    missing = ", ".join(visit.missing_information) if visit.missing_information else "None noted"
    # Only written when a doctor was recorded, so older visits don't gain a "not documented" gap.
    clinician = clinician_line(visit.doctor_id, visit.doctor_name)
    clinician_text = f"Attending Clinician: {clinician}\n" if clinician else ""

    return (
        f"Synthetic Patient ID: {visit.patient_id}\n"
        f"Visit ID: {visit.visit_id}\n"
        f"Visit Date: {visit.visit_date or visit.recorded_at.isoformat()}\n"
        f"Visit Type: {visit.visit_type}\n"
        f"{clinician_text}"
        f"Chief Complaint: {visit.chief_complaint}\n"
        f"Subjective Notes: {visit.subjective_notes or 'Not documented'}\n"
        f"Objective Notes: {visit.objective_notes or 'Not documented'}\n"
        f"Medications Reviewed: {meds}\n"
        f"Allergies Reviewed: {allergies}\n"
        f"Labs or Tests Documented: {labs}\n"
        f"Clinician-Documented Plan: {visit.documented_plan or 'Not documented'}\n"
        f"Explicitly Missing Information: {missing}"
    )


@router.post("", response_model=VisitResponse, status_code=status.HTTP_201_CREATED)
async def create_visit(payload: VisitCreate) -> VisitResponse:
    """Record a synthetic clinical visit and retain it in Hindsight Cloud."""
    doctor = get_doctor(payload.doctor_id)
    if payload.doctor_id and doctor is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Doctor '{payload.doctor_id}' is not registered. Register the doctor first, or leave the field empty.",
        )

    visit_id = f"vis_{uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)

    record = VisitRecord(
        visit_id=visit_id,
        patient_id=payload.patient_id,
        doctor_id=doctor.doctor_id if doctor else None,
        doctor_name=doctor.full_name if doctor else None,
        visit_date=payload.visit_date,
        visit_type=payload.visit_type,
        chief_complaint=payload.chief_complaint,
        subjective_notes=payload.subjective_notes,
        objective_notes=payload.objective_notes,
        medications_reviewed=payload.medications_reviewed,
        allergies_reviewed=payload.allergies_reviewed,
        labs_or_tests=payload.labs_or_tests,
        documented_plan=payload.documented_plan,
        missing_information=payload.missing_information,
        recorded_at=now,
    )

    async with HindsightService() as hindsight:
        retain_result = await hindsight.retain_visit_note(
            patient_id=record.patient_id,
            visit_id=record.visit_id,
            content=_format_visit_memory(record),
            timestamp=payload.visit_date or now,
        )

    _VISITS_STORE.setdefault(record.patient_id, []).append(record)
    await db_create_visit(record)

    return VisitResponse(
        visit=record,
        hindsight_retained=bool(retain_result.success),
        message=f"Visit saved for patient {record.patient_id}.",
    )


@router.get("/{patient_id}", response_model=VisitListResponse)
async def list_patient_visits(patient_id: str) -> VisitListResponse:
    """List recorded visits for a single synthetic patient."""
    db_visits = await db_list_visits(patient_id)
    if db_visits is not None:
        _VISITS_STORE[patient_id] = db_visits
        visits = db_visits
    else:
        visits = _VISITS_STORE.get(patient_id, [])
    return VisitListResponse(patient_id=patient_id, visits=visits, count=len(visits))
