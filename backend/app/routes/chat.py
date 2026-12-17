"""Routes for patient-scoped clinical documentation Q&A."""

import re

from fastapi import APIRouter

from app.schemas.brief import ChatRequest, ChatResponse
from app.services.groq_service import DOCUMENTATION_DISCLAIMER, GroqService
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/chat", tags=["Chat"])

_VISIT_ID_RE = re.compile(r"Visit ID:\s*(vis_\S+)")
_VISIT_DATE_RE = re.compile(r"Visit Date:\s*(\S+)")


def _extract_source_visits(memories: list[str]) -> list[dict[str, str]]:
    seen: set[str] = set()
    sources: list[dict[str, str]] = []
    for mem in memories:
        vid_match = _VISIT_ID_RE.search(mem)
        if vid_match and vid_match.group(1) not in seen:
            vid = vid_match.group(1)
            seen.add(vid)
            date_match = _VISIT_DATE_RE.search(mem)
            sources.append({
                "visit_id": vid,
                "visit_date": date_match.group(1) if date_match else None,
            })
    return sources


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
        source_visits=_extract_source_visits(memories),
        disclaimer=DOCUMENTATION_DISCLAIMER,
    )
