"""Routes for patient-scoped clinical documentation Q&A."""

from fastapi import APIRouter

from app.routes.visits import _VISITS_STORE
from app.schemas.brief import ChatRequest, ChatResponse
from app.schemas.memory import RecalledMemory
from app.services.groq_service import DOCUMENTATION_DISCLAIMER, GroqService
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/chat", tags=["Chat"])


def _source_visits(patient_id: str, memories: list[RecalledMemory]) -> list[dict[str, str | None]]:
    """Visits whose documents the recalled memories came from, oldest first."""
    session_dates = {v.visit_id: v.visit_date for v in _VISITS_STORE.get(patient_id, [])}
    dates: dict[str, str | None] = {}
    for mem in memories:
        if mem.source == "visit" and mem.visit_id:
            known = session_dates.get(mem.visit_id) or dates.get(mem.visit_id)
            dates[mem.visit_id] = known or (mem.occurred_on if mem.kind == "fact" else None)
    ordered = sorted(dates.items(), key=lambda kv: (kv[1] is None, kv[1] or ""))
    return [{"visit_id": vid, "visit_date": date} for vid, date in ordered]


@router.post("", response_model=ChatResponse)
async def chat_with_patient_records(payload: ChatRequest) -> ChatResponse:
    """Answer a documentation question strictly from a single patient's Hindsight memories."""
    async with HindsightService() as hindsight:
        memories = await hindsight.recall_patient_memories(
            patient_id=payload.patient_id,
            query=payload.question,
        )

    async with GroqService() as groq:
        answer = await groq.answer_patient_question(
            patient_id=payload.patient_id,
            question=payload.question,
            recalled_memories=[m.text for m in memories],
        )

    return ChatResponse(
        patient_id=payload.patient_id,
        answer=answer,
        sources_count=len(memories),
        source_visits=_source_visits(payload.patient_id, memories),
        memories=memories,
        disclaimer=DOCUMENTATION_DISCLAIMER,
    )
