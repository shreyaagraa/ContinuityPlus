"""FastAPI application entrypoint for ContinuityPlus API."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import close_pool, ensure_tables
from app.routes import briefs, chat, demo, doctors, followups, memory, patients, search, visits
from app.services.groq_service import GroqServiceError
from app.services.hindsight_service import HindsightServiceError

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_tables()
    if settings.SEED_DEMO_DATA:
        await demo.seed_demo_to_db()
    yield
    await close_pool()


app = FastAPI(
    title="ContinuityPlus API",
    version=settings.APP_VERSION,
    description=(
        "Clinical documentation continuity assistant for synthetic patients. "
        "Not a diagnostic or treatment recommendation system."
    ),
    lifespan=lifespan,
)

class StripApiPrefixMiddleware:
    """Serve every route at both /x and /api/x.

    On Vercel the backend is mounted under /api (see vercel.json), while locally it runs at the root.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        if scope["type"] in ("http", "websocket") and (path == "/api" or path.startswith("/api/")):
            scope = dict(scope)
            scope["path"] = path[4:] or "/"
            if scope.get("raw_path"):
                scope["raw_path"] = scope["raw_path"][4:] or b"/"
        await self.app(scope, receive, send)


app.add_middleware(StripApiPrefixMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HindsightServiceError)
async def hindsight_exception_handler(
    _request: Request, exc: HindsightServiceError
) -> JSONResponse:
    """Return structured error responses for Hindsight service failures."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "service": "hindsight"},
    )


@app.exception_handler(GroqServiceError)
async def groq_exception_handler(
    _request: Request, exc: GroqServiceError
) -> JSONResponse:
    """Return structured error responses for Groq service failures."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "service": "groq"},
    )


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Basic health check endpoint."""
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(visits.router)
app.include_router(briefs.router)
app.include_router(chat.router)
app.include_router(followups.router)
app.include_router(demo.router)
app.include_router(memory.router)
app.include_router(search.router)

if settings.SEED_DEMO_DATA:
    demo.seed_demo_session()

