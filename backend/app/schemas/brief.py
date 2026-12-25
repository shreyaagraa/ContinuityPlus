"""Schemas for continuity briefs and patient documentation Q&A."""

from datetime import datetime
from pydantic import BaseModel, Field, field_validator

from app.schemas.memory import RecalledMemory
from app.schemas.patient import validate_patient_id


class BriefRequest(BaseModel):
    """Request schema for generating a patient continuity brief."""

    patient_id: str = Field(..., description="Synthetic patient identifier")
    focus: str | None = Field(
        default=None,
        description="Optional documentation focus (e.g. pre-visit summary, medication history)",
    )

    @field_validator("patient_id")
    @classmethod
    def _check_patient_id(cls, v: str) -> str:
        return validate_patient_id(v)


class BriefResponse(BaseModel):
    """Structured clinical documentation continuity brief."""

    patient_id: str
    summary: str
    documented_facts: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    sources_count: int
    memories: list[RecalledMemory] = Field(default_factory=list)
    generated_at: datetime
    disclaimer: str


class ChatRequest(BaseModel):
    """Request schema for asking a documentation question about a patient."""

    patient_id: str = Field(..., description="Synthetic patient identifier")
    question: str = Field(..., min_length=1, description="Documentation question")

    @field_validator("patient_id")
    @classmethod
    def _check_patient_id(cls, v: str) -> str:
        return validate_patient_id(v)


class ChatResponse(BaseModel):
    """Response to a patient documentation question."""

    patient_id: str
    answer: str
    sources_count: int
    source_visits: list[dict[str, str | None]] = Field(default_factory=list)
    memories: list[RecalledMemory] = Field(default_factory=list)
    disclaimer: str
