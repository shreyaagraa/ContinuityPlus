"""Routes for managing synthetic patient profiles."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status

from app.schemas.patient import (
    PatientCreate,
    PatientListResponse,
    PatientRecord,
    PatientResponse,
    PatientUpdate,
)
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/patients", tags=["Patients"])

# Lightweight in-memory store for the MVP session (PostgreSQL can replace this later).
_PATIENTS_STORE: dict[str, PatientRecord] = {}


def _format_patient_memory(patient: PatientRecord) -> str:
    allergies = ", ".join(patient.allergies) if patient.allergies else "None documented"
    medications = ", ".join(patient.medications) if patient.medications else "None documented"
    conditions = ", ".join(patient.conditions) if patient.conditions else "None documented"
    dob = patient.date_of_birth or "Not documented"
    sex = patient.sex or "Not documented"
    notes = patient.notes or "None documented"

    return (
        "Record Type: Baseline patient profile (reference information, not a clinical visit)\n"
        f"Synthetic Patient ID: {patient.patient_id}\n"
        f"Full Name: {patient.full_name}\n"
        f"Date of Birth: {dob}\n"
        f"Sex: {sex}\n"
        f"Documented Allergies: {allergies}\n"
        f"Documented Medications: {medications}\n"
        f"Documented Conditions: {conditions}\n"
        f"Baseline Documentation Notes: {notes}"
    )


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(payload: PatientCreate) -> PatientResponse:
    """Create a synthetic patient profile and retain it in Hindsight Cloud."""
    record = PatientRecord(
        patient_id=payload.patient_id,
        full_name=payload.full_name,
        date_of_birth=payload.date_of_birth,
        sex=payload.sex,
        allergies=payload.allergies,
        medications=payload.medications,
        conditions=payload.conditions,
        phone=payload.phone,
        notes=payload.notes,
        created_at=datetime.now(timezone.utc),
    )

    async with HindsightService() as hindsight:
        retain_result = await hindsight.retain_patient_record(
            patient_id=record.patient_id,
            content=_format_patient_memory(record),
        )

    _PATIENTS_STORE[record.patient_id] = record

    return PatientResponse(
        patient=record,
        hindsight_retained=bool(retain_result.success),
        message=f"Synthetic patient {record.patient_id} registered.",
    )


@router.get("", response_model=PatientListResponse)
async def list_patients() -> PatientListResponse:
    """List synthetic patients created during the current session."""
    patients = list(_PATIENTS_STORE.values())
    return PatientListResponse(patients=patients, count=len(patients))


@router.get("/{patient_id}", response_model=PatientRecord)
async def get_patient(patient_id: str) -> PatientRecord:
    """Retrieve a synthetic patient profile by patient_id."""
    patient = _PATIENTS_STORE.get(patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Synthetic patient '{patient_id}' not found in current session.",
        )
    return patient


@router.patch("/{patient_id}", response_model=PatientResponse)
async def update_patient(patient_id: str, payload: PatientUpdate) -> PatientResponse:
    """Update editable fields of a synthetic patient profile."""
    patient = _PATIENTS_STORE.get(patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Synthetic patient '{patient_id}' not found in current session.",
        )

    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return PatientResponse(
            patient=patient,
            hindsight_retained=False,
            message="No fields to update.",
        )

    updated = patient.model_copy(update=updates)
    _PATIENTS_STORE[patient_id] = updated

    async with HindsightService() as hindsight:
        retain_result = await hindsight.retain_patient_record(
            patient_id=patient_id,
            content=_format_patient_memory(updated),
        )

    return PatientResponse(
        patient=updated,
        hindsight_retained=bool(retain_result.success),
        message=f"Patient '{patient_id}' profile updated.",
    )
