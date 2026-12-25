"""Async connection pool for Supabase Postgres.

When DATABASE_URL is set, routes persist data in Postgres. When it is not set
(local dev without a database), the app falls back to the in-memory dicts it
used before this module existed — nothing breaks, data just disappears on restart.
"""

import asyncpg
from app.config import get_settings

_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool | None:
    """Return the shared connection pool, creating it on first call.

    Returns None when DATABASE_URL is not configured.
    """
    global _pool
    settings = get_settings()
    if not settings.DATABASE_URL:
        return None
    if _pool is None:
        _pool = await asyncpg.create_pool(
            settings.DATABASE_URL,
            min_size=1,
            max_size=5,
            statement_cache_size=0,
        )
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


async def ensure_tables() -> None:
    """Create tables if they don't exist. Safe to call on every startup."""
    pool = await get_pool()
    if pool is None:
        return

    async with pool.acquire() as conn:
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                patient_id       TEXT PRIMARY KEY,
                full_name        TEXT NOT NULL,
                date_of_birth    TEXT,
                sex              TEXT,
                allergies        TEXT[] NOT NULL DEFAULT '{}',
                medications      TEXT[] NOT NULL DEFAULT '{}',
                conditions       TEXT[] NOT NULL DEFAULT '{}',
                phone            TEXT,
                notes            TEXT,
                attending_doctor_id   TEXT,
                attending_doctor_name TEXT,
                created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
            );

            CREATE TABLE IF NOT EXISTS doctors (
                doctor_id           TEXT PRIMARY KEY,
                full_name           TEXT NOT NULL,
                specialty           TEXT NOT NULL,
                department          TEXT,
                qualifications      TEXT,
                registration_number TEXT,
                phone               TEXT,
                email               TEXT,
                notes               TEXT,
                created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
            );

            CREATE TABLE IF NOT EXISTS visits (
                visit_id             TEXT PRIMARY KEY,
                patient_id           TEXT NOT NULL,
                doctor_id            TEXT,
                doctor_name          TEXT,
                visit_date           TEXT,
                visit_type           TEXT NOT NULL DEFAULT 'follow-up',
                chief_complaint      TEXT NOT NULL,
                subjective_notes     TEXT,
                objective_notes      TEXT,
                medications_reviewed TEXT[] NOT NULL DEFAULT '{}',
                allergies_reviewed   TEXT[] NOT NULL DEFAULT '{}',
                labs_or_tests        TEXT[] NOT NULL DEFAULT '{}',
                documented_plan      TEXT,
                missing_information  TEXT[] NOT NULL DEFAULT '{}',
                recorded_at          TIMESTAMPTZ NOT NULL DEFAULT now()
            );

            CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id);

            CREATE TABLE IF NOT EXISTS follow_up_statuses (
                item_id  TEXT PRIMARY KEY,
                status   TEXT NOT NULL DEFAULT 'pending'
            );
        """)
