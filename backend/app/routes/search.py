"""One search across patients, doctors, visits, follow-ups and medicines in the session."""

from fastapi import APIRouter, Query

from app.doctor_store import _DOCTORS_STORE
from app.routes.doctors import visit_day
from app.routes.followups import _make_item_id, _sync_from_db, status_of
from app.routes.patients import _PATIENTS_STORE
from app.routes.visits import _VISITS_STORE
from app.services.db_service import db_all_visits, db_list_doctors, db_list_patients
from app.schemas.search import SearchResponse, SearchResult

router = APIRouter(prefix="/search", tags=["Search"])

GROUP_ORDER = ["patient", "doctor", "visit", "follow_up", "medicine"]


def _tokens(query: str) -> list[str]:
    return [t for t in query.lower().split() if t]


def _matches(tokens: list[str], fields: list[tuple[str, str | None]]) -> bool:
    """Every word of the query must appear somewhere in the record."""
    haystack = " ".join(text for _, text in fields if text).lower()
    return all(token in haystack for token in tokens)


def _where(tokens: list[str], fields: list[tuple[str, str | None]], title: str) -> str | None:
    """The first non-title field containing a query word, e.g. 'Medication: amlodipine 10mg'."""
    if any(token in title.lower() for token in tokens):
        return None
    for label, text in fields:
        if text and label and any(token in text.lower() for token in tokens):
            snippet = text if len(text) <= 90 else text[:87].rstrip() + "..."
            return f"{label}: {snippet}"
    return None


def _rank(tokens: list[str], title: str, record_id: str) -> tuple[int, str]:
    """Exact ID first, then titles starting with the query, then titles containing it."""
    query = " ".join(tokens)
    lowered = title.lower()
    if record_id.lower() == query:
        score = 0
    elif lowered.startswith(query):
        score = 1
    elif query in lowered:
        score = 2
    else:
        score = 3
    return score, lowered


def _newest_first(day: str) -> int:
    """Sort key that puts later YYYY-MM-DD dates first."""
    digits = day.replace("-", "")
    return -int(digits) if digits.isdigit() else 0


def _generic_name(medicine: str) -> str:
    """'metformin ER 500mg' -> 'metformin'; groups strengths and forms of the same drug."""
    words = medicine.strip().split()
    return words[0].lower() if words else ""


@router.get("", response_model=SearchResponse)
async def search(
    q: str = Query(..., min_length=1, max_length=100, description="Words to find"),
    limit: int = Query(6, ge=1, le=25, description="Most results per kind"),
) -> SearchResponse:
    """Search every record in the session. Each kind is ranked and capped at `limit`."""
    await _sync_from_db()
    db_docs = await db_list_doctors()
    if db_docs is not None:
        for d in db_docs:
            _DOCTORS_STORE.setdefault(d.doctor_id, d)
    tokens = _tokens(q)
    found: dict[str, list[tuple[tuple, SearchResult]]] = {kind: [] for kind in GROUP_ORDER}
    all_visits = [v for visits in _VISITS_STORE.values() for v in visits]

    def patient_name(patient_id: str) -> str | None:
        record = _PATIENTS_STORE.get(patient_id)
        return record.full_name if record else None

    for p in _PATIENTS_STORE.values():
        fields = [
            ("ID", p.patient_id),
            ("", p.full_name),
            ("Condition", ", ".join(p.conditions)),
            ("Medication", ", ".join(p.medications)),
            ("Allergy", ", ".join(p.allergies)),
            ("Phone", p.phone),
            ("Notes", p.notes),
            ("Attending doctor", p.attending_doctor_name),
        ]
        if _matches(tokens, fields):
            found["patient"].append((
                _rank(tokens, p.full_name, p.patient_id),
                SearchResult(
                    kind="patient", id=p.patient_id, title=p.full_name, patient_id=p.patient_id,
                    doctor_id=p.attending_doctor_id, doctor_name=p.attending_doctor_name, tags=p.conditions, match=_where(tokens, fields, f"{p.patient_id} {p.full_name}"),
                ),
            ))

    for d in _DOCTORS_STORE.values():
        fields = [
            ("ID", d.doctor_id),
            ("", d.full_name),
            ("Specialty", d.specialty),
            ("Department", d.department),
            ("Qualifications", d.qualifications),
            ("Registration", d.registration_number),
            ("Notes", d.notes),
        ]
        if _matches(tokens, fields):
            found["doctor"].append((
                _rank(tokens, d.full_name, d.doctor_id),
                SearchResult(
                    kind="doctor", id=d.doctor_id, title=d.full_name, doctor_id=d.doctor_id,
                    doctor_name=d.full_name, tags=[t for t in (d.specialty, d.department) if t],
                    match=_where(tokens, fields, f"{d.doctor_id} {d.full_name} {d.specialty} {d.department or ''}"),
                ),
            ))

    for v in all_visits:
        name = patient_name(v.patient_id)
        fields = [
            ("", v.chief_complaint),
            ("Visit ID", v.visit_id),
            ("Patient", f"{v.patient_id} {name or ''}"),
            ("Doctor", v.doctor_name),
            ("Type", v.visit_type),
            ("Medication", ", ".join(v.medications_reviewed)),
            ("Labs", ", ".join(v.labs_or_tests)),
            ("Plan", v.documented_plan),
            ("History", v.subjective_notes),
            ("Observations", v.objective_notes),
            ("Pending", ", ".join(v.missing_information)),
        ]
        if _matches(tokens, fields):
            found["visit"].append((
                (_rank(tokens, v.chief_complaint, v.visit_id)[0], _newest_first(visit_day(v))),
                SearchResult(
                    kind="visit", id=v.visit_id, title=v.chief_complaint, patient_id=v.patient_id,
                    patient_name=name, doctor_id=v.doctor_id, doctor_name=v.doctor_name, visit_id=v.visit_id,
                    date=visit_day(v), tags=[v.visit_type],
                    match=_where(tokens, fields, f"{v.chief_complaint} {v.patient_id} {name or ''} {v.doctor_name or ''}"),
                ),
            ))

    for v in all_visits:
        name = patient_name(v.patient_id)
        for desc in v.missing_information:
            fields = [("", desc), ("Patient", f"{v.patient_id} {name or ''}"), ("Doctor", v.doctor_name), ("Visit ID", v.visit_id)]
            if _matches(tokens, fields):
                item_id = _make_item_id(v.patient_id, v.visit_id, desc)
                found["follow_up"].append((
                    _rank(tokens, desc, item_id),
                    SearchResult(
                        kind="follow_up", id=item_id, title=desc, patient_id=v.patient_id, patient_name=name,
                        doctor_id=v.doctor_id, doctor_name=v.doctor_name, visit_id=v.visit_id, date=visit_day(v),
                        status=status_of(v.patient_id, v.visit_id, desc),
                        match=_where(tokens, fields, f"{desc} {v.patient_id} {name or ''}"),
                    ),
                ))

    # Medicines: one result per drug per patient, from the profile and every visit, so a medicine
    # first documented at a visit (e.g. budesonide) is found even though the profile doesn't list it.
    medicines: dict[tuple[str, str], dict] = {}

    def note_medicine(patient_id: str, medicine: str, source: str) -> None:
        if not _matches(tokens, [("", medicine)]):
            return
        entry = medicines.setdefault(
            (_generic_name(medicine), patient_id), {"names": [], "visits": set(), "on_profile": False}
        )
        if medicine not in entry["names"]:
            entry["names"].append(medicine)
        if source == "profile":
            entry["on_profile"] = True
        else:
            entry["visits"].add(source)

    for p in _PATIENTS_STORE.values():
        for medicine in p.medications:
            note_medicine(p.patient_id, medicine, "profile")
    for v in all_visits:
        for medicine in v.medications_reviewed:
            note_medicine(v.patient_id, medicine, v.visit_id)

    for (generic, patient_id), entry in medicines.items():
        where = []
        if entry["on_profile"]:
            where.append("On profile")
        if entry["visits"]:
            count = len(entry["visits"])
            where.append(f"Reviewed at {count} visit{'s' if count != 1 else ''}")
        title = ", ".join(entry["names"])
        found["medicine"].append((
            _rank(tokens, title, generic),
            SearchResult(
                kind="medicine", id=f"{generic}:{patient_id}", title=title, patient_id=patient_id,
                patient_name=patient_name(patient_id), tags=where,
            ),
        ))

    results: list[SearchResult] = []
    totals: dict[str, int] = {}
    for kind in GROUP_ORDER:
        ranked = sorted(found[kind], key=lambda pair: pair[0])
        totals[kind] = len(ranked)
        results.extend(result for _, result in ranked[:limit])

    return SearchResponse(query=q, results=results, totals=totals)
