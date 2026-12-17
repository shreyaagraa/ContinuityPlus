"""Schemas for synthetic patient records."""

from datetime import datetime
from pydantic import BaseModel, Field, field_validator


def validate_patient_id(value: str) -> str:
    """Validate that patient_id is non-empty and uses safe characters."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("patient_id must not be empty")
    if not all(ch.isalnum() or ch in ("-", "_") for ch in cleaned):
        raise ValueError("patient_id may only contain alphanumeric characters, '-' and '_'")
    return cleaned


class PatientCreate(BaseModel):
    """Request schema for creating a synthetic patient."""

    patient_id: str = Field(..., description="Unique synthetic patient identifier")
    full_name: str = Field(..., min_length=1, description="Synthetic patient full name")
    date_of_birth: str | None = Field(default=None, description="Synthetic date of birth (YYYY-MM-DD)")
    sex: str | None = Field(default=None, description="Documented sex")
    allergies: list[str] = Field(default_factory=list, description="Documented allergies")
    medications: list[str] = Field(default_factory=list, description="Documented medications")
    conditions: list[str] = Field(default_factory=list, description="Documented conditions")
    phone: str | None = Field(default=None, description="Synthetic contact phone number")
    notes: str | None = Field(default=None, description="Additional baseline documentation")
    is_synthetic: bool = Field(
        default=True,
        description="Confirmation that this record contains synthetic data only",
    )

    @field_validator("patient_id")
    @classmethod
    def _check_patient_id(cls, v: str) -> str:
        return validate_patient_id(v)

    @field_validator("is_synthetic")
    @classmethod
    def _must_be_synthetic(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Only synthetic patient data is permitted in ContinuityPlus")
        return v


class PatientUpdate(BaseModel):
    """Request schema for updating a synthetic patient (all fields optional)."""

    date_of_birth: str | None = None
    sex: str | None = None
    allergies: list[str] | None = None
    medications: list[str] | None = None
    conditions: list[str] | None = None
    phone: str | None = None
    notes: str | None = None


class PatientRecord(BaseModel):
    """Stored synthetic patient record."""

    patient_id: str
    full_name: str
    date_of_birth: str | None = None
    sex: str | None = None
    allergies: list[str] = Field(default_factory=list)
    medications: list[str] = Field(default_factory=list)
    conditions: list[str] = Field(default_factory=list)
    phone: str | None = None
    notes: str | None = None
    created_at: datetime


class PatientResponse(BaseModel):
    """Response returned after creating a synthetic patient."""

    patient: PatientRecord
    hindsight_retained: bool
    message: str


class PatientListResponse(BaseModel):
    """Response listing synthetic patients."""

    patients: list[PatientRecord]
    count: int
