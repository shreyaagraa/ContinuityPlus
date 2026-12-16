"""Routes for patient-scoped clinical documentation Q&A."""

from fastapi import APIRouter

from app.schemas.brief import ChatRequest, ChatResponse
from app.services.groq_service import DOCUMENTATION_DISCLAIMER, GroqService
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/chat", tags=["Chat"])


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
            recalled_memories=memories,
        )

    return ChatResponse(
        patient_id=payload.patient_id,
        answer=answer,
        sources_count=len(memories),
        disclaimer=DOCUMENTATION_DISCLAIMER,
    )
