# System Architecture

ContinuityPlus is structured as a decoupled two-service web application (React + Vite frontend and FastAPI backend) backed by Hindsight Cloud for long-term patient-scoped memory and Groq for constrained clinical documentation synthesis.

---

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React 19 + Vite + Tailwind CSS)"]
        UI["Pages: Landing, Dashboard, Directory, Profile, Doctors, Record Visit, Compare Visits, Briefs, Ask Chart, Follow-ups, Prescription, Activity Log"]
        API_Client["Axios Client (src/services/api.js)"]
        UI --> API_Client
    end

    subgraph Backend["Backend (FastAPI + Pydantic v2)"]
        Router["API Routes: patients, doctors, visits, briefs, chat, followups, memory, search, demo"]
        MemStore["In-Memory Session Store (_PATIENTS_STORE, _DOCTORS_STORE, _VISITS_STORE, _STATUS_OVERRIDES)"]
        HService["HindsightService (app/services/hindsight_service.py)"]
        GService["GroqService (app/services/groq_service.py)"]

        Router --> MemStore
        Router --> HService
        Router --> GService
    end

    subgraph External["External Cloud Services"]
        Hindsight["Hindsight Cloud (hindsight-client SDK)"]
        Groq["Groq API (AsyncGroq / openai/gpt-oss-120b)"]
    end

    API_Client -->|"REST / JSON over HTTP"| Router
    HService -->|"aretain / arecall (tags_match=all_strict)"| Hindsight
    GService -->|"chat.completions.create (temperature=0.1)"| Groq
```

---

## Component Breakdown

### 1. Frontend (`frontend/`)
- **Entry & Routing (`src/App.jsx`)**: Uses `react-router-dom`. The landing page (`/`) stands alone; the app (from `/dashboard`) uses a shared `Layout` shell (`src/components/Layout.jsx`) providing responsive sidebar navigation, breadcrumb trails (`Breadcrumbs.jsx`), theme switching (`ThemeContext.jsx`), and a session activity log (`ActivityLogContext.jsx`).
- **API Layer (`src/services/`)**:
  - `api.js`: Centralized Axios instance configured via `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`) with automatic single-retry on `ERR_NETWORK` and normalized error extraction.
  - Dedicated service modules: `patientService.js`, `visitService.js`, `briefService.js`, `chatService.js`, `followupService.js`, `doctorService.js`, `memoryService.js`, `searchService.js`, and `demoService.js`.

### 2. Backend (`backend/app/`)
- **Application Entry (`main.py`)**: Configures FastAPI (`ContinuityPlus API`), CORS middleware (`settings.CORS_ORIGINS`), structured exception handlers for `HindsightServiceError` and `GroqServiceError`, and `GET /health`.
- **Route Modules (`app/routes/`)**:
  - `patients.py`: `POST /patients`, `GET /patients/next-id`, `GET /patients`, `GET /patients/{patient_id}`, `PATCH /patients/{patient_id}`
  - `doctors.py`: `POST /doctors`, `GET /doctors`, `GET /doctors/{doctor_id}`, `PATCH /doctors/{doctor_id}`
  - `visits.py`: `POST /visits`, `GET /visits/{patient_id}`
  - `briefs.py`: `POST /briefs`
  - `chat.py`: `POST /chat`
  - `followups.py`: `GET /follow-ups`, `PATCH /follow-ups/{item_id}`
  - `memory.py`: `GET /memory/stats`, `GET /memory/patients/{patient_id}`
  - `search.py`: `GET /search`
  - `demo.py`: `POST /demo/load`, `POST /demo/reset`
- **Validation (`app/schemas/`)**: Strict Pydantic v2 schemas (`PatientCreate`, `PatientUpdate`, `VisitCreate`, `BriefRequest`, `ChatRequest`, `FollowUpUpdateRequest`) validate `patient_id` characters and enforce `is_synthetic=True` on patient and doctor creation.

### 3. Persistent Memory vs. Structured Session Storage
ContinuityPlus intentionally separates **structured record storage** from **semantic continuity memory**:

| Layer | Implementation | Role | Persistence |
| :--- | :--- | :--- | :--- |
| **Structured Record Store** | Python dictionaries (`_PATIENTS_STORE`, `_DOCTORS_STORE`, `_VISITS_STORE`, `_STATUS_OVERRIDES`) | Powers directory listing, chronological visit timelines, visit comparison, and follow-up status tracking | Process-scoped in-memory (resets on server restart; PostgreSQL planned) |
| **Persistent Continuity Memory** | Hindsight Cloud (`HindsightService` via `hindsight-client`) | Retains formatted patient profiles and visit notes (`aretain`) and performs patient-isolated semantic recall (`arecall`) | Cloud-persisted across restarts in `HINDSIGHT_BANK_ID` |

Hindsight does **not** replace a relational database; rather, it acts as the semantic memory layer alongside structured records.

### 4. AI Synthesis (`GroqService`)
- Uses `AsyncGroq` (`groq` Python SDK) with `GROQ_MODEL` (default `openai/gpt-oss-120b`) at `temperature=0.1`.
- Enforces a system prompt prohibiting medical diagnosis, treatment recommendations, or fabrication of undocumented facts.
- When `HindsightService.recall_patient_memories` returns zero items, `GroqService` short-circuits without calling the LLM and returns an explicit `"Not documented: ..."` response.

### 5. Deployment Configuration (`vercel.json`)
`vercel.json` at the repository root defines a two-service Vercel configuration (`backend` with `framework: "fastapi"` and `frontend` with `framework: "vite"`), rewriting `/api/(.*)` to `backend` and `/(.*)` to `frontend`.
