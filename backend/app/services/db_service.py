"""Database CRUD operations for patients, doctors, visits and follow-up statuses.

Every function returns None (or an empty list) when the pool is unavailable, so callers
can fall back to the in-memory store transparently.
"""

from datetime import datetime, timezone

import asyncpg

from app.database import get_pool
from app.schemas.doctor import DoctorRecord
from app.schemas.patient import PatientRecord
from app.schemas.visit import VisitRecord


# ── helpers ──────────────────────────────────────────────────────────────

def _patient_from_row(row: asyncpg.Record) -> PatientRecord:
    return PatientRecord(
        patient_id=row["patient_id"],
        full_name=row["full_name"],
        date_of_birth=row["date_of_birth"],
        sex=row["sex"],
        allergies=list(row["allergies"] or []),
        medications=list(row["medications"] or []),
        conditions=list(row["conditions"] or []),
        phone=row["phone"],
        notes=row["notes"],
        attending_doctor_id=row["attending_doctor_id"],
        attending_doctor_name=row["attending_doctor_name"],
        created_at=row["created_at"],
    )


def _doctor_from_row(row: asyncpg.Record) -> DoctorRecord:
    return DoctorRecord(
        doctor_id=row["doctor_id"],
        full_name=row["full_name"],
        specialty=row["specialty"],
        department=row["department"],
        qualifications=row["qualifications"],
        registration_number=row["registration_number"],
        phone=row["phone"],
        email=row["email"],
        notes=row["notes"],
        created_at=row["created_at"],
    )


def _visit_from_row(row: asyncpg.Record) -> VisitRecord:
    return VisitRecord(
        visit_id=row["visit_id"],
        patient_id=row["patient_id"],
        doctor_id=row["doctor_id"],
        doctor_name=row["doctor_name"],
        visit_date=row["visit_date"],
        visit_type=row["visit_type"],
        chief_complaint=row["chief_complaint"],
        subjective_notes=row["subjective_notes"],
        objective_notes=row["objective_notes"],
        medications_reviewed=list(row["medications_reviewed"] or []),
        allergies_reviewed=list(row["allergies_reviewed"] or []),
        labs_or_tests=list(row["labs_or_tests"] or []),
        documented_plan=row["documented_plan"],
        missing_information=list(row["missing_information"] or []),
        recorded_at=row["recorded_at"],
    )


# ── patients ─────────────────────────────────────────────────────────────

async def db_create_patient(p: PatientRecord) -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO patients
               (patient_id, full_name, date_of_birth, sex, allergies, medications,
                conditions, phone, notes, attending_doctor_id, attending_doctor_name, created_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
               ON CONFLICT (patient_id) DO UPDATE SET
                 full_name=$2, date_of_birth=$3, sex=$4, allergies=$5, medications=$6,
                 conditions=$7, phone=$8, notes=$9, attending_doctor_id=$10,
                 attending_doctor_name=$11""",
            p.patient_id, p.full_name, p.date_of_birth, p.sex,
            p.allergies, p.medications, p.conditions,
            p.phone, p.notes, p.attending_doctor_id, p.attending_doctor_name,
            p.created_at,
        )
    return True


async def db_get_patient(patient_id: str) -> PatientRecord | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        row = await conn.fetchrow("SELECT * FROM patients WHERE patient_id=$1", patient_id)
    return _patient_from_row(row) if row else None


async def db_list_patients() -> list[PatientRecord] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM patients ORDER BY patient_id")
    return [_patient_from_row(r) for r in rows]


async def db_update_patient(patient_id: str, updates: dict) -> PatientRecord | None:
    pool = await get_pool()
    if pool is None:
        return None
    sets = []
    vals = []
    i = 1
    for key, value in updates.items():
        sets.append(f"{key}=${i}")
        vals.append(value)
        i += 1
    if not sets:
        return await db_get_patient(patient_id)
    vals.append(patient_id)
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"UPDATE patients SET {', '.join(sets)} WHERE patient_id=${i} RETURNING *",
            *vals,
        )
    return _patient_from_row(row) if row else None


async def db_patient_ids() -> set[str] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT patient_id FROM patients")
    return {r["patient_id"] for r in rows}


# ── doctors ──────────────────────────────────────────────────────────────

async def db_create_doctor(d: DoctorRecord) -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO doctors
               (doctor_id, full_name, specialty, department, qualifications,
                registration_number, phone, email, notes, created_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
               ON CONFLICT (doctor_id) DO UPDATE SET
                 full_name=$2, specialty=$3, department=$4, qualifications=$5,
                 registration_number=$6, phone=$7, email=$8, notes=$9""",
            d.doctor_id, d.full_name, d.specialty, d.department, d.qualifications,
            d.registration_number, d.phone, d.email, d.notes, d.created_at,
        )
    return True


async def db_get_doctor(doctor_id: str) -> DoctorRecord | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        row = await conn.fetchrow("SELECT * FROM doctors WHERE doctor_id=$1", doctor_id)
    return _doctor_from_row(row) if row else None


async def db_list_doctors() -> list[DoctorRecord] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM doctors ORDER BY doctor_id")
    return [_doctor_from_row(r) for r in rows]


async def db_update_doctor(doctor_id: str, updates: dict) -> DoctorRecord | None:
    pool = await get_pool()
    if pool is None:
        return None
    sets = []
    vals = []
    i = 1
    for key, value in updates.items():
        sets.append(f"{key}=${i}")
        vals.append(value)
        i += 1
    if not sets:
        return await db_get_doctor(doctor_id)
    vals.append(doctor_id)
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"UPDATE doctors SET {', '.join(sets)} WHERE doctor_id=${i} RETURNING *",
            *vals,
        )
    return _doctor_from_row(row) if row else None


async def db_doctor_exists(doctor_id: str) -> bool | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        return await conn.fetchval("SELECT EXISTS(SELECT 1 FROM doctors WHERE doctor_id=$1)", doctor_id)


# ── visits ───────────────────────────────────────────────────────────────

async def db_create_visit(v: VisitRecord) -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO visits
               (visit_id, patient_id, doctor_id, doctor_name, visit_date, visit_type,
                chief_complaint, subjective_notes, objective_notes, medications_reviewed,
                allergies_reviewed, labs_or_tests, documented_plan, missing_information, recorded_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
               ON CONFLICT (visit_id) DO NOTHING""",
            v.visit_id, v.patient_id, v.doctor_id, v.doctor_name, v.visit_date,
            v.visit_type, v.chief_complaint, v.subjective_notes, v.objective_notes,
            v.medications_reviewed, v.allergies_reviewed, v.labs_or_tests,
            v.documented_plan, v.missing_information, v.recorded_at,
        )
    return True


async def db_list_visits(patient_id: str) -> list[VisitRecord] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT * FROM visits WHERE patient_id=$1 ORDER BY COALESCE(visit_date, recorded_at::text) DESC",
            patient_id,
        )
    return [_visit_from_row(r) for r in rows]


async def db_all_visits() -> dict[str, list[VisitRecord]] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM visits ORDER BY patient_id, visit_date")
    result: dict[str, list[VisitRecord]] = {}
    for r in rows:
        result.setdefault(r["patient_id"], []).append(_visit_from_row(r))
    return result


# ── follow-up statuses ───────────────────────────────────────────────────

async def db_get_followup_status(item_id: str) -> str | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        return await conn.fetchval("SELECT status FROM follow_up_statuses WHERE item_id=$1", item_id)


async def db_set_followup_status(item_id: str, new_status: str) -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO follow_up_statuses (item_id, status) VALUES ($1, $2)
               ON CONFLICT (item_id) DO UPDATE SET status=$2""",
            item_id, new_status,
        )
    return True


async def db_all_followup_statuses() -> dict[str, str] | None:
    pool = await get_pool()
    if pool is None:
        return None
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT item_id, status FROM follow_up_statuses")
    return {r["item_id"]: r["status"] for r in rows}


# ── bulk seed ────────────────────────────────────────────────────────────

async def db_seed_all(
    patients: list[PatientRecord],
    doctors: list[DoctorRecord],
    visits: list[VisitRecord],
) -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        for d in doctors:
            await conn.execute(
                """INSERT INTO doctors
                   (doctor_id, full_name, specialty, department, qualifications,
                    registration_number, phone, email, notes, created_at)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                   ON CONFLICT (doctor_id) DO NOTHING""",
                d.doctor_id, d.full_name, d.specialty, d.department, d.qualifications,
                d.registration_number, d.phone, d.email, d.notes, d.created_at,
            )
        for p in patients:
            await conn.execute(
                """INSERT INTO patients
                   (patient_id, full_name, date_of_birth, sex, allergies, medications,
                    conditions, phone, notes, attending_doctor_id, attending_doctor_name, created_at)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                   ON CONFLICT (patient_id) DO NOTHING""",
                p.patient_id, p.full_name, p.date_of_birth, p.sex,
                p.allergies, p.medications, p.conditions,
                p.phone, p.notes, p.attending_doctor_id, p.attending_doctor_name,
                p.created_at,
            )
        for v in visits:
            await conn.execute(
                """INSERT INTO visits
                   (visit_id, patient_id, doctor_id, doctor_name, visit_date, visit_type,
                    chief_complaint, subjective_notes, objective_notes, medications_reviewed,
                    allergies_reviewed, labs_or_tests, documented_plan, missing_information, recorded_at)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
                   ON CONFLICT (visit_id) DO NOTHING""",
                v.visit_id, v.patient_id, v.doctor_id, v.doctor_name, v.visit_date,
                v.visit_type, v.chief_complaint, v.subjective_notes, v.objective_notes,
                v.medications_reviewed, v.allergies_reviewed, v.labs_or_tests,
                v.documented_plan, v.missing_information, v.recorded_at,
            )
    return True


async def db_clear_all() -> bool:
    pool = await get_pool()
    if pool is None:
        return False
    async with pool.acquire() as conn:
        await conn.execute("DELETE FROM follow_up_statuses")
        await conn.execute("DELETE FROM visits")
        await conn.execute("DELETE FROM patients")
        await conn.execute("DELETE FROM doctors")
    return True
