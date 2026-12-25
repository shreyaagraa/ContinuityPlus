"""Schemas for synthetic clinical visit documentation."""

from datetime import datetime
from pydantic import BaseModel, Field, field_validator

from app.schemas.doctor import validate_doctor_id
from app.schemas.patient import validate_patient_id


class VisitCreate(BaseModel):
    """Request schema for recording a synthetic clinical visit."""

    patient_id: str = Field(..., description="Synthetic patient identifier")
    doctor_id: str | None = Field(default=None, description="Registered doctor who attended the visit")
    visit_date: str | None = Field(default=None, description="Visit date (ISO-8601 or YYYY-MM-DD)")
    visit_type: str = Field(default="follow-up", description="Visit type (e.g. intake, follow-up)")
    chief_complaint: str = Field(..., min_length=1, description="Documented reason for visit")
    subjective_notes: str | None = Field(default=None, description="Documented patient-reported history")
    objective_notes: str | None = Field(default=None, description="Documented observations or vitals")
    medications_reviewed: list[str] = Field(default_factory=list, description="Medications reviewed at visit")
    allergies_reviewed: list[str] = Field(default_factory=list, description="Allergies reviewed at visit")
    labs_or_tests: list[str] = Field(default_factory=list, description="Documented labs or test results")
    documented_plan: str | None = Field(default=None, description="Clinician-documented plan")
    missing_information: list[str] = Field(
        default_factory=list,
        description="Explicitly noted missing or pending documentation",
    )

    @field_validator("patient_id")
    @classmethod
    def _check_patient_id(cls, v: str) -> str:
        return validate_patient_id(v)

    @field_validator("doctor_id")
    @classmethod
    def _check_doctor_id(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        return validate_doctor_id(v)


class VisitRecord(BaseModel):
    """Stored synthetic visit record."""

    visit_id: str
    patient_id: str
    doctor_id: str | None = None
    # Name as registered when the visit was saved, so the record keeps who attended.
    doctor_name: str | None = None
    visit_date: str | None = None
    visit_type: str
    chief_complaint: str
    subjective_notes: str | None = None
    objective_notes: str | None = None
    medications_reviewed: list[str] = Field(default_factory=list)
    allergies_reviewed: list[str] = Field(default_factory=list)
    labs_or_tests: list[str] = Field(default_factory=list)
    documented_plan: str | None = None
    missing_information: list[str] = Field(default_factory=list)
    recorded_at: datetime


class VisitResponse(BaseModel):
    """Response returned after recording a visit."""

    visit: VisitRecord
    hindsight_retained: bool
    message: str


class VisitListResponse(BaseModel):
    """Response listing recorded visits for a synthetic patient."""

    patient_id: str
    visits: list[VisitRecord]
    count: int
