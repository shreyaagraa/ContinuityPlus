"""Routes for follow-up tracking across patients."""

from hashlib import md5

from fastapi import APIRouter, HTTPException, status

from app.routes.patients import _PATIENTS_STORE
from app.routes.visits import _VISITS_STORE
from app.schemas.followup import (
    FollowUpItem,
    FollowUpListResponse,
    FollowUpUpdateRequest,
)

router = APIRouter(prefix="/follow-ups", tags=["Follow-ups"])

VALID_STATUSES = {"pending", "completed", "not_applicable"}

_STATUS_OVERRIDES: dict[str, str] = {}


def _make_item_id(patient_id: str, visit_id: str, description: str) -> str:
    raw = f"{patient_id}:{visit_id}:{description}"
    return md5(raw.encode()).hexdigest()[:12]


def _collect_follow_ups() -> list[FollowUpItem]:
    items: list[FollowUpItem] = []
    for patient_id, visits in _VISITS_STORE.items():
        for visit in visits:
            for desc in visit.missing_information:
                item_id = _make_item_id(patient_id, visit.visit_id, desc)
                patient_record = _PATIENTS_STORE.get(patient_id)
                patient_name = patient_record.full_name if patient_record else None
                items.append(
                    FollowUpItem(
                        item_id=item_id,
                        patient_id=patient_id,
                        patient_name=patient_name,
                        visit_id=visit.visit_id,
                        visit_date=visit.visit_date,
                        description=desc,
                        status=_STATUS_OVERRIDES.get(item_id, "pending"),
                    )
                )
    return items


@router.get("", response_model=FollowUpListResponse)
async def list_follow_ups() -> FollowUpListResponse:
    """List all follow-up items across patients."""
    items = _collect_follow_ups()
    return FollowUpListResponse(items=items, count=len(items))


@router.patch("/{item_id}", response_model=FollowUpItem)
async def update_follow_up(item_id: str, payload: FollowUpUpdateRequest) -> FollowUpItem:
    """Update the status of a follow-up item."""
    if payload.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{payload.status}'. Must be one of: {', '.join(sorted(VALID_STATUSES))}",
        )

    items = _collect_follow_ups()
    target = next((item for item in items if item.item_id == item_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Follow-up item '{item_id}' not found.",
        )

    _STATUS_OVERRIDES[item_id] = payload.status
    target.status = payload.status
    return target
