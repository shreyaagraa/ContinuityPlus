"""Routes for synthetic doctor profiles and the patients they have treated.

Doctors are session data only: they are not written to Hindsight, whose bank holds patient
memory. A doctor's patients are those whose visits they attended plus those they are the
attending doctor of, so the list always matches the visit and profile records.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status

from app.doctor_store import _DOCTORS_STORE
from app.routes.followups import open_items
from app.routes.patients import _PATIENTS_STORE
from app.routes.visits import _VISITS_STORE
from app.services.db_service import (
    db_create_doctor,
    db_get_doctor as db_get_doctor_record,
    db_list_doctors,
    db_update_doctor,
)
from app.schemas.doctor import (
    DoctorCreate,
    DoctorDetailResponse,
    DoctorListResponse,
    DoctorPatient,
    DoctorRecord,
    DoctorResponse,
    DoctorSummary,
    DoctorUpdate,
    DoctorVisit,
)
from app.schemas.visit import VisitRecord

router = APIRouter(prefix="/doctors", tags=["Doctors"])


def visit_day(visit: VisitRecord) -> str:
    """YYYY-MM-DD for sorting and display; falls back to when the visit was recorded."""
    return (visit.visit_date or visit.recorded_at.date().isoformat())[:10]


def _visits_by(doctor_id: str) -> list[VisitRecord]:
    """The doctor's visits, newest first."""
    visits = [v for visits in _VISITS_STORE.values() for v in visits if v.doctor_id == doctor_id]
    return sorted(visits, key=lambda v: (visit_day(v), v.recorded_at), reverse=True)


def _attending_patient_ids(doctor_id: str) -> set[str]:
    return {p.patient_id for p in _PATIENTS_STORE.values() if p.attending_doctor_id == doctor_id}


def _summary(doctor: DoctorRecord, visits: list[VisitRecord]) -> DoctorSummary:
    attending = _attending_patient_ids(doctor.doctor_id)
    return DoctorSummary(
        **doctor.model_dump(),
        patient_count=len({v.patient_id for v in visits} | attending),
        attending_count=len(attending),
        visit_count=len(visits),
        open_follow_ups=sum(len(open_items(v)) for v in visits),
        last_visit_date=visit_day(visits[0]) if visits else None,
    )


def _not_found(doctor_id: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Doctor '{doctor_id}' not found in current session.",
    )


@router.post("", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
async def create_doctor(payload: DoctorCreate) -> DoctorResponse:
    """Register a synthetic doctor. IDs are unique: an existing ID is never overwritten."""
    if payload.doctor_id in _DOCTORS_STORE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Doctor ID '{payload.doctor_id}' is already registered. Choose a different ID.",
        )

    record = DoctorRecord(
        **payload.model_dump(exclude={"is_synthetic"}),
        created_at=datetime.now(timezone.utc),
    )
    _DOCTORS_STORE[record.doctor_id] = record
    await db_create_doctor(record)
    return DoctorResponse(doctor=record, message=f"Doctor {record.doctor_id} registered.")


@router.get("", response_model=DoctorListResponse)
async def list_doctors() -> DoctorListResponse:
    """List registered doctors with how many patients and visits each has."""
    db_docs = await db_list_doctors()
    if db_docs is not None:
        for d in db_docs:
            _DOCTORS_STORE.setdefault(d.doctor_id, d)
    doctors = [_summary(d, _visits_by(d.doctor_id)) for d in _DOCTORS_STORE.values()]
    doctors.sort(key=lambda d: d.doctor_id)
    return DoctorListResponse(doctors=doctors, count=len(doctors))


@router.get("/{doctor_id}", response_model=DoctorDetailResponse)
async def get_doctor_detail(doctor_id: str) -> DoctorDetailResponse:
    """A doctor's profile, the patients they treated, and the visits they attended."""
    doctor = _DOCTORS_STORE.get(doctor_id)
    if doctor is None:
        db_doc = await db_get_doctor_record(doctor_id)
        if db_doc is not None:
            _DOCTORS_STORE[doctor_id] = db_doc
            doctor = db_doc
    if doctor is None:
        raise _not_found(doctor_id)

    visits = _visits_by(doctor_id)

    attending = _attending_patient_ids(doctor_id)
    by_patient: dict[str, list[VisitRecord]] = {pid: [] for pid in attending}
    for visit in visits:
        by_patient.setdefault(visit.patient_id, []).append(visit)

    patients = []
    for patient_id, patient_visits in by_patient.items():
        record = _PATIENTS_STORE.get(patient_id)
        days = [visit_day(v) for v in patient_visits]
        patients.append(
            DoctorPatient(
                patient_id=patient_id,
                full_name=record.full_name if record else None,
                conditions=record.conditions if record else [],
                is_attending=patient_id in attending,
                visit_count=len(patient_visits),
                first_visit_date=min(days) if days else None,
                last_visit_date=max(days) if days else None,
                open_follow_ups=sum(len(open_items(v)) for v in patient_visits),
            )
        )
    # Most recently seen first; assigned patients with no visits yet go last, by ID.
    patients.sort(key=lambda p: p.patient_id)
    patients.sort(key=lambda p: p.last_visit_date or "", reverse=True)

    visit_rows = [
        DoctorVisit(
            visit_id=v.visit_id,
            patient_id=v.patient_id,
            patient_name=_PATIENTS_STORE[v.patient_id].full_name if v.patient_id in _PATIENTS_STORE else None,
            visit_date=visit_day(v),
            visit_type=v.visit_type,
            chief_complaint=v.chief_complaint,
            medications_reviewed=v.medications_reviewed,
            open_follow_ups=len(open_items(v)),
        )
        for v in visits
    ]

    return DoctorDetailResponse(doctor=_summary(doctor, visits), patients=patients, visits=visit_rows)


@router.patch("/{doctor_id}", response_model=DoctorResponse)
async def update_doctor(doctor_id: str, payload: DoctorUpdate) -> DoctorResponse:
    """Edit a doctor's details. Sending an empty string clears an optional field."""
    doctor = _DOCTORS_STORE.get(doctor_id)
    if doctor is None:
        db_doc = await db_get_doctor_record(doctor_id)
        if db_doc is not None:
            _DOCTORS_STORE[doctor_id] = db_doc
            doctor = db_doc
    if doctor is None:
        raise _not_found(doctor_id)

    updates = payload.model_dump(exclude_unset=True)
    # Explicit nulls are ignored; empty strings clear optional fields. Specialty is validated as non-blank.
    cleaned = {key: (value.strip() or None) for key, value in updates.items() if value is not None}
    if not cleaned:
        return DoctorResponse(doctor=doctor, message="No fields to update.")

    updated = doctor.model_copy(update=cleaned)
    _DOCTORS_STORE[doctor_id] = updated
    await db_update_doctor(doctor_id, cleaned)
    return DoctorResponse(doctor=updated, message=f"Doctor '{doctor_id}' profile updated.")
