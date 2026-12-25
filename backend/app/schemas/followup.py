"""Schemas for follow-up tracking."""

from pydantic import BaseModel, Field


class FollowUpItem(BaseModel):
    """A single pending or tracked follow-up item."""

    item_id: str
    patient_id: str
    patient_name: str | None = None
    visit_id: str
    visit_date: str | None = None
    doctor_id: str | None = None
    doctor_name: str | None = None
    description: str
    status: str = Field(default="pending", description="pending | completed | not_applicable")


class FollowUpListResponse(BaseModel):
    """Response listing all follow-up items."""

    items: list[FollowUpItem]
    count: int


class FollowUpUpdateRequest(BaseModel):
    """Request to update a follow-up item's status."""

    status: str = Field(..., description="pending | completed | not_applicable")
