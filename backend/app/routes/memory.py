"""Routes that show what Hindsight holds for patients."""

from fastapi import APIRouter, HTTPException, status

from app.schemas.memory import MemoryStats, PatientMemoryResponse
from app.schemas.patient import validate_patient_id
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/memory", tags=["Memory"])


@router.get("/stats", response_model=MemoryStats)
async def memory_stats() -> MemoryStats:
    """Size and freshness of the patient memory bank."""
    async with HindsightService() as hindsight:
        return await hindsight.get_bank_stats()


@router.get("/patients/{patient_id}", response_model=PatientMemoryResponse)
async def patient_memory(patient_id: str) -> PatientMemoryResponse:
    """Profile and visit documents retained for one patient."""
    try:
        patient_id = validate_patient_id(patient_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc
    async with HindsightService() as hindsight:
        documents = await hindsight.list_patient_documents(patient_id)
    documents.sort(key=lambda d: (d.source != "profile", d.updated_at is None, d.updated_at))
    return PatientMemoryResponse(
        patient_id=patient_id,
        documents=documents,
        memory_count=sum(d.memory_count for d in documents),
    )
