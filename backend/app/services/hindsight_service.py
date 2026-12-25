"""Hindsight Cloud memory service using the official hindsight-client SDK."""

import inspect
import re
from datetime import datetime
from typing import Any

from hindsight_client import Hindsight
from hindsight_client_api.models.recall_response import RecallResponse
from hindsight_client_api.models.reflect_response import ReflectResponse
from hindsight_client_api.models.retain_response import RetainResponse

from app.config import Settings, get_settings
from app.schemas.memory import MemoryStats, PatientMemoryDocument, RecalledMemory

_VISIT_DOC_RE = re.compile(r"^visit:[^:]+:(?P<visit_id>.+)$")
_PROFILE_DOC_RE = re.compile(r"^patient:[^:]+:profile$")
# Patient ID inside any document_id this app writes: patient:{id}:profile or visit:{id}:{visit}.
_DOC_PATIENT_RE = re.compile(r"^(?:patient|visit):(?P<patient_id>[^:]+):")


def _document_source(document_id: str | None) -> tuple[str | None, str | None]:
    """Map a document_id to ("profile" | "visit" | None, visit_id)."""
    if not document_id:
        return None, None
    if _PROFILE_DOC_RE.match(document_id):
        return "profile", None
    match = _VISIT_DOC_RE.match(document_id)
    if match:
        return "visit", match.group("visit_id")
    return None, None


def _iso_date(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, str) and re.match(r"^\d{4}-\d{2}-\d{2}", value):
        return value[:10]
    return None


class HindsightServiceError(Exception):
    """Raised when a Hindsight Cloud configuration or API error occurs."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class HindsightService:
    """Async wrapper around Hindsight Cloud with strict per-patient isolation."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._client: Hindsight | None = None

    async def __aenter__(self) -> "HindsightService":
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        """Close the underlying Hindsight HTTP client session if initialized."""
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def _get_client(self) -> Hindsight:
        if not self._settings.HINDSIGHT_API_KEY:
            raise HindsightServiceError(
                "HINDSIGHT_API_KEY is not configured. Set it in your environment or .env file.",
                status_code=503,
            )
        if not self._settings.HINDSIGHT_BANK_ID:
            raise HindsightServiceError(
                "HINDSIGHT_BANK_ID is not configured. Set it in your environment or .env file.",
                status_code=503,
            )
        if self._client is None:
            self._client = Hindsight(
                base_url=self._settings.HINDSIGHT_BASE_URL,
                api_key=self._settings.HINDSIGHT_API_KEY,
            )
        return self._client

    @staticmethod
    def _patient_tags(patient_id: str) -> list[str]:
        if not patient_id or not patient_id.strip():
            raise HindsightServiceError("patient_id is required for all memory operations.", status_code=400)
        return [f"patient:{patient_id.strip()}"]

    async def retain_patient_record(
        self,
        patient_id: str,
        content: str,
        metadata: dict[str, str] | None = None,
        document_id: str | None = None,
    ) -> RetainResponse:
        """Retain a synthetic patient baseline profile in Hindsight Cloud."""
        client = self._get_client()
        tags = self._patient_tags(patient_id)
        merged_metadata = {"patient_id": patient_id, "record_type": "patient_profile"}
        if metadata:
            merged_metadata.update(metadata)

        try:
            # "unset" keeps the profile timeless: dated profiles were read by the LLM as a visit on the save date.
            # "replace" overwrites the previous copy so re-saving (edits, demo reloads) never duplicates memories.
            return await client.aretain(
                bank_id=self._settings.HINDSIGHT_BANK_ID,
                content=content,
                timestamp="unset",
                context=f"Synthetic patient {patient_id} baseline profile (reference record, not a clinical visit)",
                document_id=document_id or f"patient:{patient_id}:profile",
                metadata=merged_metadata,
                tags=tags,
                update_mode="replace",
            )
        except HindsightServiceError:
            raise
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to retain patient record in Hindsight: {type(exc).__name__}"
            ) from exc

    async def retain_visit_note(
        self,
        patient_id: str,
        visit_id: str,
        content: str,
        timestamp: datetime | str | None = None,
        metadata: dict[str, str] | None = None,
    ) -> RetainResponse:
        """Retain a synthetic clinical visit note in Hindsight Cloud."""
        client = self._get_client()
        tags = self._patient_tags(patient_id)
        merged_metadata = {
            "patient_id": patient_id,
            "visit_id": visit_id,
            "record_type": "visit_note",
        }
        if metadata:
            merged_metadata.update(metadata)

        try:
            return await client.aretain(
                bank_id=self._settings.HINDSIGHT_BANK_ID,
                content=content,
                context=f"Synthetic patient {patient_id} clinical visit {visit_id}",
                document_id=f"visit:{patient_id}:{visit_id}",
                timestamp=timestamp,
                metadata=merged_metadata,
                tags=tags,
                update_mode="replace",
            )
        except HindsightServiceError:
            raise
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to retain visit note in Hindsight: {type(exc).__name__}"
            ) from exc

    async def recall_patient_memories(
        self,
        patient_id: str,
        query: str,
        max_tokens: int = 4096,
    ) -> list[RecalledMemory]:
        """Recall memories strictly scoped to a single patient_id."""
        client = self._get_client()
        tags = self._patient_tags(patient_id)
        patient_tag = tags[0]

        try:
            response: RecallResponse = await client.arecall(
                bank_id=self._settings.HINDSIGHT_BANK_ID,
                query=query,
                max_tokens=max_tokens,
                tags=tags,
                tags_match="all_strict",
            )
        except HindsightServiceError:
            raise
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to recall memories from Hindsight: {type(exc).__name__}"
            ) from exc

        memories: list[RecalledMemory] = []
        for item in response.results or []:
            # Defense-in-depth: verify patient isolation if tags/metadata are returned
            if item.tags is not None and patient_tag not in item.tags:
                continue
            if item.metadata and item.metadata.get("patient_id") not in (None, patient_id):
                continue
            if not item.text:
                continue
            source, visit_id = _document_source(item.document_id)
            is_observation = item.type == "observation"
            memories.append(
                RecalledMemory(
                    text=item.text,
                    kind="observation" if is_observation else "fact",
                    source=source,
                    visit_id=visit_id,
                    document_id=item.document_id,
                    occurred_on=_iso_date(item.occurred_start) or _iso_date(item.mentioned_at),
                    supporting_facts=item.proof_count if is_observation else None,
                )
            )
        return memories

    async def get_bank_stats(self) -> MemoryStats:
        """Size and freshness of the memory bank."""
        client = self._get_client()
        try:
            stats = client.banks.get_agent_stats(self._settings.HINDSIGHT_BANK_ID)
            if inspect.isawaitable(stats):
                stats = await stats
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to read memory bank stats from Hindsight: {type(exc).__name__}"
            ) from exc

        by_type = stats.nodes_by_fact_type or {}
        return MemoryStats(
            bank_id=self._settings.HINDSIGHT_BANK_ID,
            documents=stats.total_documents or 0,
            memories=stats.total_nodes or 0,
            facts=sum(count for kind, count in by_type.items() if kind != "observation"),
            observations=stats.total_observations or by_type.get("observation", 0),
            links=stats.total_links or 0,
            last_write_at=stats.last_memory_write_at,
            pending_operations=stats.pending_operations or 0,
        )

    async def list_patient_documents(self, patient_id: str) -> list[PatientMemoryDocument]:
        """Profile and visit documents retained for one patient."""
        client = self._get_client()
        tags = self._patient_tags(patient_id)
        try:
            response = await client.alist_documents(
                bank_id=self._settings.HINDSIGHT_BANK_ID,
                tags=tags,
                tags_match="all_strict",
                limit=200,
            )
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to list patient documents in Hindsight: {type(exc).__name__}"
            ) from exc

        documents: list[PatientMemoryDocument] = []
        for doc in response.items or []:
            if doc.tags is not None and tags[0] not in doc.tags:
                continue
            source, visit_id = _document_source(doc.id)
            documents.append(
                PatientMemoryDocument(
                    document_id=doc.id,
                    source=source or "other",
                    visit_id=visit_id,
                    memory_count=doc.memory_unit_count or 0,
                    updated_at=doc.updated_at,
                )
            )
        return documents

    async def list_patient_ids_in_memory(self) -> set[str]:
        """Every patient ID that has a profile or visit document in the bank, from any session.

        Used to assign new patient IDs: an ID that still has memory must never be handed to a
        new patient, or they would inherit someone else's history.
        """
        client = self._get_client()
        patient_ids: set[str] = set()
        cursor: str | None = None
        try:
            for _ in range(200):  # Hard stop at 40,000 documents rather than loop forever.
                response = await client.alist_documents(
                    bank_id=self._settings.HINDSIGHT_BANK_ID,
                    limit=200,
                    cursor=cursor,
                )
                for doc in response.items or []:
                    match = _DOC_PATIENT_RE.match(doc.id or "")
                    if match:
                        patient_ids.add(match.group("patient_id"))
                cursor = getattr(response, "next_cursor", None)
                if not cursor or not response.items:
                    break
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to list documents in Hindsight: {type(exc).__name__}"
            ) from exc
        return patient_ids

    async def reflect_patient_memories(
        self,
        patient_id: str,
        query: str,
        context: str | None = None,
    ) -> dict[str, Any]:
        """Reflect over memories strictly scoped to a single patient_id."""
        client = self._get_client()
        tags = self._patient_tags(patient_id)

        try:
            response: ReflectResponse = await client.areflect(
                bank_id=self._settings.HINDSIGHT_BANK_ID,
                query=query,
                context=context,
                tags=tags,
                tags_match="all_strict",
                include_facts=True,
            )
            return {
                "text": response.text,
                "based_on": response.based_on,
            }
        except HindsightServiceError:
            raise
        except Exception as exc:
            raise HindsightServiceError(
                f"Failed to reflect on memories in Hindsight: {type(exc).__name__}"
            ) from exc
