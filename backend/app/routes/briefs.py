"""Routes for generating patient continuity briefs."""

from datetime import datetime, timezone

from fastapi import APIRouter

from app.schemas.brief import BriefRequest, BriefResponse
from app.services.groq_service import DOCUMENTATION_DISCLAIMER, GroqService
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/briefs", tags=["Briefs"])


@router.post("", response_model=BriefResponse)
async def generate_brief(payload: BriefRequest) -> BriefResponse:
    """Recall a single patient's memories from Hindsight and generate a continuity brief via Groq."""
    query = (
        f"All documented clinical history, visits, medications, allergies, conditions, "
        f"test results, and missing information for patient {payload.patient_id}"
    )
    if payload.focus:
        query = f"{query}. Focus: {payload.focus}"

    async with HindsightService() as hindsight:
        memories = await hindsight.recall_patient_memories(
            patient_id=payload.patient_id,
            query=query,
        )

    async with GroqService() as groq:
        brief_data = await groq.generate_continuity_brief(
            patient_id=payload.patient_id,
            recalled_memories=[m.text for m in memories],
            focus=payload.focus,
        )

    return BriefResponse(
        patient_id=payload.patient_id,
        summary=brief_data["summary"],
        documented_facts=brief_data["documented_facts"],
        missing_information=brief_data["missing_information"],
        sources_count=len(memories),
        memories=memories,
        generated_at=datetime.now(timezone.utc),
        disclaimer=DOCUMENTATION_DISCLAIMER,
    )
