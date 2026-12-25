"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings for ContinuityPlus API."""

    APP_NAME: str = "ContinuityPlus API"
    APP_VERSION: str = "0.1.0"

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"

    HINDSIGHT_API_KEY: str = ""
    HINDSIGHT_BANK_ID: str = "continuityplus-patients"
    HINDSIGHT_BASE_URL: str = "https://api.hindsight.vectorize.io"

    DATABASE_URL: str = ""

    # Put the demo patients and visits in the session store at startup (no Hindsight writes).
    SEED_DEMO_DATA: bool = True

    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=("venv/.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
