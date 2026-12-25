"""Schemas for synthetic doctor (clinician) profiles."""

from datetime import datetime

from pydantic import BaseModel, Field, field_validator


def validate_doctor_id(value: str) -> str:
    """Validate that doctor_id is non-empty and uses safe characters."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("doctor_id must not be empty")
    if not all(ch.isalnum() or ch in ("-", "_") for ch in cleaned):
        raise ValueError("doctor_id may only contain alphanumeric characters, '-' and '_'")
    return cleaned


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


class DoctorCreate(BaseModel):
    """Request schema for registering a synthetic doctor."""

    doctor_id: str = Field(..., description="Unique synthetic doctor identifier, e.g. D001")
    full_name: str = Field(..., min_length=1, description="Doctor's name as it should appear, e.g. Dr. Nandini Iyer")
    specialty: str = Field(..., min_length=1, description="Clinical specialty, e.g. Internal Medicine")
    department: str | None = Field(default=None, description="Department or clinic")
    qualifications: str | None = Field(default=None, description="Degrees, e.g. MBBS, MD")
    registration_number: str | None = Field(default=None, description="Synthetic medical registration number")
    phone: str | None = Field(default=None, description="Synthetic contact phone number")
    email: str | None = Field(default=None, description="Synthetic contact email")
    notes: str | None = Field(default=None, description="Clinic days, interests or other notes")
    is_synthetic: bool = Field(
        default=True,
        description="Confirmation that this profile contains synthetic data only",
    )

    @field_validator("doctor_id")
    @classmethod
    def _check_doctor_id(cls, v: str) -> str:
        return validate_doctor_id(v)

    @field_validator("full_name", "specialty")
    @classmethod
    def _required_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("must not be blank")
        return cleaned

    @field_validator("department", "qualifications", "registration_number", "phone", "email", "notes")
    @classmethod
    def _optional_text(cls, v: str | None) -> str | None:
        return _clean_optional(v)

    @field_validator("is_synthetic")
    @classmethod
    def _must_be_synthetic(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Only synthetic data is permitted in ContinuityPlus")
        return v


class DoctorUpdate(BaseModel):
    """Editable doctor fields. ID and name are fixed because saved visits record them."""

    specialty: str | None = None
    department: str | None = None
    qualifications: str | None = None
    registration_number: str | None = None
    phone: str | None = None
    email: str | None = None
    notes: str | None = None

    @field_validator("specialty")
    @classmethod
    def _specialty_not_blank(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("specialty must not be blank")
        return cleaned


class DoctorRecord(BaseModel):
    """Stored synthetic doctor profile."""

    doctor_id: str
    full_name: str
    specialty: str
    department: str | None = None
    qualifications: str | None = None
    registration_number: str | None = None
    phone: str | None = None
    email: str | None = None
    notes: str | None = None
    created_at: datetime


class DoctorSummary(DoctorRecord):
    """A doctor with counts derived from the visits they attended and the patients assigned to them."""

    # Patients they attended a visit for or are the attending doctor of, counted once.
    patient_count: int = 0
    attending_count: int = 0
    visit_count: int = 0
    open_follow_ups: int = 0
    last_visit_date: str | None = None


class DoctorResponse(BaseModel):
    """Response returned after registering or editing a doctor."""

    doctor: DoctorRecord
    message: str


class DoctorListResponse(BaseModel):
    """Response listing registered doctors."""

    doctors: list[DoctorSummary]
    count: int


class DoctorPatient(BaseModel):
    """A patient this doctor has seen or is the attending doctor of, with their visits together."""

    patient_id: str
    full_name: str | None = None
    conditions: list[str] = Field(default_factory=list)
    is_attending: bool = False
    visit_count: int = 0
    first_visit_date: str | None = None
    last_visit_date: str | None = None
    open_follow_ups: int = 0


class DoctorVisit(BaseModel):
    """A visit this doctor attended."""

    visit_id: str
    patient_id: str
    patient_name: str | None = None
    visit_date: str | None = None
    visit_type: str
    chief_complaint: str
    medications_reviewed: list[str] = Field(default_factory=list)
    open_follow_ups: int = 0


class DoctorDetailResponse(BaseModel):
    """A doctor's profile with the patients they treated and the visits they attended."""

    doctor: DoctorSummary
    patients: list[DoctorPatient]
    visits: list[DoctorVisit]
