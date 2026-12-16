"""Groq LLM service using the official groq Python SDK."""

import json
from typing import Any

from groq import AsyncGroq

from app.config import Settings, get_settings

CLINICAL_DOCUMENTATION_SYSTEM_PROMPT = """You are ContinuityPlus, a clinical documentation assistant for synthetic patient records.

STRICT SAFETY RULES:
1. You are a documentation assistant ONLY — NOT a diagnostic or treatment recommendation system.
2. NEVER diagnose medical conditions, suggest diagnoses, or recommend treatments, medications, dosages, or clinical actions.
3. Rely ONLY on the documented facts provided in the context for the requested patient_id.
4. Clearly distinguish documented facts from missing, unrecorded, or unknown information.
5. NEVER invent, infer, or assume medications, allergies, symptoms, vital signs, or test results that are not explicitly documented.
6. If information is not present in the provided documentation, explicitly state that it is not documented.
7. Never reference or speculate about any other patient.
"""

DOCUMENTATION_DISCLAIMER = (
    "Clinical documentation summary of synthetic patient records only. "
    "Not a diagnosis or treatment recommendation."
)


class GroqServiceError(Exception):
    """Raised when a Groq configuration or API error occurs."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GroqService:
    """Async wrapper around the official Groq Python SDK."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._client: AsyncGroq | None = None

    async def __aenter__(self) -> "GroqService":
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        """Close the underlying AsyncGroq client if initialized."""
        if self._client is not None:
            await self._client.close()
            self._client = None

    def _get_client(self) -> AsyncGroq:
        if not self._settings.GROQ_API_KEY:
            raise GroqServiceError(
                "GROQ_API_KEY is not configured. Set it in your environment or .env file.",
                status_code=503,
            )
        if not self._settings.GROQ_MODEL:
            raise GroqServiceError(
                "GROQ_MODEL is not configured. Set it in your environment or .env file.",
                status_code=503,
            )
        if self._client is None:
            self._client = AsyncGroq(api_key=self._settings.GROQ_API_KEY)
        return self._client

    async def generate_continuity_brief(
        self,
        patient_id: str,
        recalled_memories: list[str],
        focus: str | None = None,
    ) -> dict[str, Any]:
        """Synthesize a structured continuity brief from recalled patient memories."""
        if not recalled_memories:
            return {
                "summary": (
                    f"Not documented: No documented records were found in memory "
                    f"for synthetic patient '{patient_id}'."
                ),
                "documented_facts": [],
                "missing_information": [
                    "No baseline profile or clinical visit notes have been documented yet."
                ],
            }

        client = self._get_client()
        memories_block = "\n".join(f"- {item}" for item in recalled_memories)
        focus_line = f"Requested focus: {focus}\n" if focus else ""

        user_prompt = (
            f"Patient ID: {patient_id}\n"
            f"{focus_line}"
            "Documented memories retrieved for this patient:\n"
            f"{memories_block}\n\n"
            "Return a JSON object with exactly these keys:\n"
            '- "summary": string summarizing only the documented continuity information.\n'
            '- "documented_facts": array of concise strings listing explicitly documented facts.\n'
            '- "missing_information": array of strings listing notable gaps or unrecorded items.\n'
            "Do not diagnose or recommend treatment."
        )

        try:
            completion = await client.chat.completions.create(
                model=self._settings.GROQ_MODEL,
                messages=[
                    {"role": "system", "content": CLINICAL_DOCUMENTATION_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                response_format={"type": "json_object"},
            )
            raw_content = completion.choices[0].message.content or "{}"
        except GroqServiceError:
            raise
        except Exception as exc:
            raise GroqServiceError(
                f"Failed to generate continuity brief via Groq: {type(exc).__name__}"
            ) from exc

        try:
            parsed = json.loads(raw_content)
        except json.JSONDecodeError:
            return {
                "summary": raw_content.strip(),
                "documented_facts": [],
                "missing_information": ["Structured JSON parsing fallback was used."],
            }

        return {
            "summary": str(parsed.get("summary", "")).strip(),
            "documented_facts": [str(x) for x in parsed.get("documented_facts", [])],
            "missing_information": [str(x) for x in parsed.get("missing_information", [])],
        }

    async def answer_patient_question(
        self,
        patient_id: str,
        question: str,
        recalled_memories: list[str],
    ) -> str:
        """Answer a documentation question using only the patient's recalled memories."""
        if not recalled_memories:
            return (
                f"Not documented: No documented records were found in memory "
                f"for synthetic patient '{patient_id}'."
            )

        client = self._get_client()
        memories_block = "\n".join(f"- {item}" for item in recalled_memories)

        user_prompt = (
            f"Patient ID: {patient_id}\n"
            "Documented memories retrieved for this patient:\n"
            f"{memories_block}\n\n"
            f"Question: {question}\n\n"
            "Answer using ONLY the documented memories above. Clearly state what is documented "
            "and what is missing or not documented. Do not diagnose or recommend treatment."
        )

        try:
            completion = await client.chat.completions.create(
                model=self._settings.GROQ_MODEL,
                messages=[
                    {"role": "system", "content": CLINICAL_DOCUMENTATION_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
            )
            return (completion.choices[0].message.content or "").strip()
        except GroqServiceError:
            raise
        except Exception as exc:
            raise GroqServiceError(
                f"Failed to answer question via Groq: {type(exc).__name__}"
            ) from exc
