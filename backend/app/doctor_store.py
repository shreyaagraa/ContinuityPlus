"""In-memory store for synthetic doctor profiles.

Kept outside app.routes so visits, follow-ups, doctors and search can all read it without
importing each other's route modules (which would be circular). Like the patient and visit
stores, it lasts for the backend session only; a database can replace it later.
"""

from app.schemas.doctor import DoctorRecord

_DOCTORS_STORE: dict[str, DoctorRecord] = {}


def get_doctor(doctor_id: str | None) -> DoctorRecord | None:
    """Return the doctor for an ID, or None when the ID is empty or unknown."""
    if not doctor_id:
        return None
    return _DOCTORS_STORE.get(doctor_id)


def clinician_line(doctor_id: str | None, doctor_name: str | None) -> str | None:
    """'Dr. Nandini Iyer, Internal Medicine' for memory text; None when no doctor was recorded."""
    if not doctor_name:
        return None
    doctor = get_doctor(doctor_id)
    return f"{doctor_name}, {doctor.specialty}" if doctor else doctor_name
