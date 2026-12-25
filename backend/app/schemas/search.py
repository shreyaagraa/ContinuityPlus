"""Schemas for searching across every kind of record."""

from typing import Literal

from pydantic import BaseModel, Field

SearchKind = Literal["patient", "doctor", "visit", "follow_up", "medicine"]


class SearchResult(BaseModel):
    """One match. Fields that don't apply to a kind are left empty."""

    kind: SearchKind
    id: str
    title: str
    patient_id: str | None = None
    patient_name: str | None = None
    doctor_id: str | None = None
    doctor_name: str | None = None
    visit_id: str | None = None
    date: str | None = None
    status: str | None = None
    tags: list[str] = Field(default_factory=list)
    match: str | None = Field(default=None, description="Where the query matched, when that isn't the title")


class SearchResponse(BaseModel):
    """Matches grouped by kind (patients, doctors, visits, follow-ups, medicines), each group capped."""

    query: str
    results: list[SearchResult]
    totals: dict[str, int]
