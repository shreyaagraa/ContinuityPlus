"""Schemas describing what Hindsight holds and recalls for patients."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class RecalledMemory(BaseModel):
    """One memory Hindsight returned for a recall, as given to the model."""

    text: str
    kind: Literal["fact", "observation"]
    source: Literal["profile", "visit"] | None = None
    visit_id: str | None = None
    document_id: str | None = None
    occurred_on: str | None = Field(default=None, description="ISO date the memory refers to, when known")
    supporting_facts: int | None = Field(default=None, description="For observations: how many facts back it")


class MemoryStats(BaseModel):
    """Size and freshness of the patient memory bank."""

    bank_id: str
    documents: int
    memories: int
    facts: int
    observations: int
    links: int
    last_write_at: datetime | None = None
    pending_operations: int = 0


class PatientMemoryDocument(BaseModel):
    """A profile or visit document retained for one patient."""

    document_id: str
    source: Literal["profile", "visit", "other"]
    visit_id: str | None = None
    memory_count: int = 0
    updated_at: datetime | None = None


class PatientMemoryResponse(BaseModel):
    """Everything retained in memory for one patient."""

    patient_id: str
    documents: list[PatientMemoryDocument] = Field(default_factory=list)
    memory_count: int = 0
