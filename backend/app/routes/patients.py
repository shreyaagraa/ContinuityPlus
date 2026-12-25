"""Routes for managing synthetic patient profiles."""

import asyncio
import re
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status

from app.doctor_store import clinician_line, get_doctor
from app.schemas.patient import (
    NextPatientIdResponse,
    PatientCreate,
    PatientListResponse,
    PatientRecord,
    PatientResponse,
    PatientUpdate,
)
from app.services.db_service import (
    db_create_patient,
    db_get_patient,
    db_list_patients,
    db_patient_ids,
    db_update_patient,
)
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/patients", tags=["Patients"])

# Lightweight in-memory store for the MVP session (PostgreSQL can replace this later).
_PATIENTS_STORE: dict[str, PatientRecord] = {}

# Serialises ID assignment so two registrations at the same moment cannot take the same ID.
_REGISTRATION_LOCK = asyncio.Lock()
_NUMBERED_ID_RE = re.compile(r"^P(\d+)$")


async def _next_patient_id(hindsight: HindsightService) -> str:
    """The next unused ID (P007, P008, ...), one past the highest ever used.

    Checks the database, in-memory store and Hindsight memory, so IDs from earlier sessions
    are counted too. Gaps are never filled: an ID is never handed out twice.
    """
    db_ids = await db_patient_ids() or set()
    used = set(_PATIENTS_STORE) | db_ids | await hindsight.list_patient_ids_in_memory()
    highest = max(
        (int(match.group(1)) for pid in used if (match := _NUMBERED_ID_RE.match(pid))),
        default=0,
    )
    return f"P{highest + 1:03d}"


def _attending_doctor(doctor_id: str | None) -> tuple[str | None, str | None]:
    """(doctor_id, name snapshot) for a profile; rejects an ID that is not registered."""
    if not doctor_id:
        return None, None
    doctor = get_doctor(doctor_id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Doctor '{doctor_id}' is not registered. Register the doctor first, or leave the field empty.",
        )
    return doctor.doctor_id, doctor.full_name


def _format_patient_memory(patient: PatientRecord) -> str:
    allergies = ", ".join(patient.allergies) if patient.allergies else "None documented"
    medications = ", ".join(patient.medications) if patient.medications else "None documented"
    conditions = ", ".join(patient.conditions) if patient.conditions else "None documented"
    dob = patient.date_of_birth or "Not documented"
    sex = patient.sex or "Not documented"
    notes = patient.notes or "None documented"
    # Only written when set: "attending doctor not documented" would read as a fact about the patient.
    clinician = clinician_line(patient.attending_doctor_id, patient.attending_doctor_name)
    attending = f"Attending Doctor: {clinician}\n" if clinician else ""

    return (
        "Record Type: Baseline patient profile (reference information, not a clinical visit)\n"
        f"Synthetic Patient ID: {patient.patient_id}\n"
        f"Full Name: {patient.full_name}\n"
        f"Date of Birth: {dob}\n"
        f"Sex: {sex}\n"
        f"{attending}"
        f"Documented Allergies: {allergies}\n"
        f"Documented Medications: {medications}\n"
        f"Documented Conditions: {conditions}\n"
        f"Baseline Documentation Notes: {notes}"
    )


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(payload: PatientCreate) -> PatientResponse:
    """Create a synthetic patient profile, assign it the next free ID, and retain it in Hindsight Cloud."""
    doctor_id, doctor_name = _attending_doctor(payload.attending_doctor_id)

    async with _REGISTRATION_LOCK, HindsightService() as hindsight:
        # Hindsight is checked on every registration (not cached) because another backend
        # instance may have registered a patient since. If it cannot be reached, registration
        # fails rather than risk reusing an ID that still has memory.
        patient_id = await _next_patient_id(hindsight)
        record = PatientRecord(
            patient_id=patient_id,
            full_name=payload.full_name,
            date_of_birth=payload.date_of_birth,
            sex=payload.sex,
            allergies=payload.allergies,
            medications=payload.medications,
            conditions=payload.conditions,
            phone=payload.phone,
            notes=payload.notes,
            attending_doctor_id=doctor_id,
            attending_doctor_name=doctor_name,
            created_at=datetime.now(timezone.utc),
        )
        retain_result = await hindsight.retain_patient_record(
            patient_id=record.patient_id,
            content=_format_patient_memory(record),
        )
        _PATIENTS_STORE[record.patient_id] = record
        await db_create_patient(record)

    return PatientResponse(
        patient=record,
        hindsight_retained=bool(retain_result.success),
        message=f"Synthetic patient {record.patient_id} registered.",
    )


@router.get("", response_model=PatientListResponse)
async def list_patients() -> PatientListResponse:
    """List synthetic patients. Uses the database when available, otherwise the session store."""
    db_patients = await db_list_patients()
    if db_patients is not None:
        for p in db_patients:
            _PATIENTS_STORE[p.patient_id] = p
        patients = db_patients
    else:
        patients = list(_PATIENTS_STORE.values())
    return PatientListResponse(patients=patients, count=len(patients))


@router.get("/next-id", response_model=NextPatientIdResponse)
async def preview_next_patient_id() -> NextPatientIdResponse:
    """The ID the next registration will most likely receive. The server confirms it on save."""
    async with HindsightService() as hindsight:
        return NextPatientIdResponse(patient_id=await _next_patient_id(hindsight))


@router.get("/{patient_id}", response_model=PatientRecord)
async def get_patient(patient_id: str) -> PatientRecord:
    """Retrieve a synthetic patient profile by patient_id."""
    patient = _PATIENTS_STORE.get(patient_id)
    if patient is None:
        patient = await db_get_patient(patient_id)
        if patient is not None:
            _PATIENTS_STORE[patient_id] = patient
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Synthetic patient '{patient_id}' not found.",
        )
    return patient


@router.patch("/{patient_id}", response_model=PatientResponse)
async def update_patient(patient_id: str, payload: PatientUpdate) -> PatientResponse:
    """Update editable fields of a synthetic patient profile."""
    patient = _PATIENTS_STORE.get(patient_id)
    if patient is None:
        patient = await db_get_patient(patient_id)
        if patient is not None:
            _PATIENTS_STORE[patient_id] = patient
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Synthetic patient '{patient_id}' not found.",
        )

    updates = payload.model_dump(exclude_none=True)
    # The attending doctor can also be removed, so look at whether it was sent, not just its value.
    if "attending_doctor_id" in payload.model_fields_set:
        doctor_id, doctor_name = _attending_doctor((payload.attending_doctor_id or "").strip())
        updates["attending_doctor_id"] = doctor_id
        updates["attending_doctor_name"] = doctor_name
    if not updates:
        return PatientResponse(
            patient=patient,
            hindsight_retained=False,
            message="No fields to update.",
        )

    updated = patient.model_copy(update=updates)
    _PATIENTS_STORE[patient_id] = updated
    await db_create_patient(updated)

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
