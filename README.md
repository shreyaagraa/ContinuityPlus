# ContinuityPlus – Patient Continuity Agent

**Every visit remembers.**

ContinuityPlus is an AI-powered clinical documentation continuity prototype built for **HackWithHyderabad 4.0**. It helps healthcare providers—nurses and physicians—review previously documented synthetic patient history, capture structured visit notes, generate pre-visit continuity briefs, and query patient-specific records before follow-up consultations.

> **Prototype & Safety Notice:** ContinuityPlus operates exclusively on **synthetic patient data** for documentation and demonstration purposes. It is **not** a diagnostic or treatment recommendation system and must not be used for real-world clinical decision-making.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Our Solution](#our-solution)
- [Key Features](#key-features)
- [Application Workflow](#application-workflow)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Installation and Local Setup](#installation-and-local-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Screenshots](#screenshots)
- [Security and Privacy](#security-and-privacy)
- [Current Limitations](#current-limitations)
- [Future Enhancements](#future-enhancements)
- [Demo and Deployment](#demo-and-deployment)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)
- [License](#license)

---

## Problem Statement

Across recurring outpatient and follow-up consultations, patient information frequently becomes fragmented:

- **Scattered Visit Context:** Important details—such as prior medication side effects, family or caregiver concerns, and pending laboratory orders—are buried across separate visit notes.
- **Time-Constrained Reviews:** Clinicians and nurses often have only seconds before a consultation to reconstruct what happened at previous visits.
- **Missed Follow-Ups and Silent Gaps:** When pending tests (for example, an ordered HbA1c recheck) or undocumented items are not surfaced clearly, follow-up continuity suffers and clinicians cannot easily distinguish what was never recorded from what was negative or normal.

---

## Our Solution

ContinuityPlus addresses documentation fragmentation by pairing **patient-isolated long-term memory** with **constrained clinical documentation synthesis**:

1. **Structured Capture:** Registers synthetic patient profiles and clinical visit notes via FastAPI endpoints (`POST /patients`, `POST /visits`).
2. **Per-Patient Memory Retention:** Retains formatted clinical records in **Hindsight Cloud** (`aretain`) tagged strictly with `patient:{patient_id}` and `patient_id` metadata.
3. **Pre-Visit Continuity Briefs:** Recalls patient-scoped memories (`arecall` with `tags_match="all_strict"`) and uses **Groq** (`AsyncGroq`) to generate a structured briefing that explicitly separates **Documented Facts** from **Missing Information & Pending Follow-ups**.
4. **Chart Q&A (`Ask the Chart`):** Allows clinicians to ask natural-language questions against a single patient's recalled memories, returning grounded answers with source memory counts and explicit `"Not documented"` responses when records are absent.

---

## Key Features

### Implemented Features

- **Dashboard (`/`)**: Displays session counts for registered synthetic patients, recent visits, and flagged pending follow-up items, along with recent patient activity and quick workflow links.
- **Patient Directory (`/patients`)**: Lists session-registered patients (`GET /patients`), supports client-side search by ID, name, medication, condition, or allergy, and provides a synthetic patient registration form (`POST /patients`).
- **Patient Profile (`/patients/:patientId`)**: Retrieves baseline patient details (`GET /patients/{patient_id}`) and displays recorded visits (`GET /visits/{patient_id}`) in a chronological timeline with quick actions for Record Visit, Generate Brief, and Ask the Chart.
- **Record Visit (`/visits/new`)**: Captures visit date, visit type, chief complaint, subjective history/medication experiences, family concerns, clinical observations, medications/allergies reviewed, labs/tests, documented plan, and explicitly pending/missing items (`POST /visits`), retaining each note in Hindsight Cloud.
- **Pre-Visit Brief (`/briefs`)**: Generates a structured continuity brief (`POST /briefs`) displaying a summary, documented facts, missing/pending information, Hindsight memory `sources_count`, generation timestamp, and non-diagnostic disclaimer.
- **Ask the Chart (`/chat`)**: Patient-scoped Q&A interface (`POST /chat`) with quick-prompt chips, session conversation history isolated per `patient_id`, memory `sources_count`, and explicit `"Not documented"` handling when no matching records exist.
- **Backend Health Monitoring**: Sidebar indicator polling `GET /health` with manual retry and clear error banners when the backend is unreachable.

### Incomplete / Prototype-Stage Features

- **Persistent Relational Storage**: Structured patient and visit lists (`GET /patients`, `GET /visits/{patient_id}`) are currently held in-memory per backend process; PostgreSQL persistence is planned but not yet implemented.
- **Authentication & Role-Based Access Control**: User login and clinician session management are not implemented in this MVP.

---

## Application Workflow

1. **Register a Synthetic Patient**: Navigate to **Patient Directory** and submit a synthetic profile (e.g., `P001`) with baseline medications, allergies, conditions, and notes. The backend validates `is_synthetic=True` and retains the profile in Hindsight Cloud.
2. **Record Clinical Visits**: Open **Record Visit**, select or enter `patient_id`, and document complaints, medication experiences (e.g., stomach discomfort after taking metformin), family concerns, observations, plan, and pending items (e.g., HbA1c recheck pending).
3. **Retain & Isolate Memory**: Each visit is tagged with `patient:{patient_id}` in Hindsight Cloud via `aretain`.
4. **Review Patient Timeline**: Open **Patient Profile** to inspect baseline metadata and chronological visit history.
5. **Generate a Pre-Visit Brief**: Open **Pre-Visit Brief**, select the patient, and click **Generate Pre-Visit Brief** to recall patient-scoped memories (`tags_match="all_strict"`) and synthesize documented facts vs. missing/pending items via Groq.
6. **Ask the Chart**: Open **Ask the Chart**, select the patient, and ask targeted questions (e.g., *"What medication experience was documented?"* or *"What follow-up is still pending?"*). Answers cite the count of recalled Hindsight memories and never cross patient boundaries.

---

## Technology Stack

### Frontend (`frontend/`)
- **Framework**: React `19.3.1` with Vite `8.4.3`
- **Routing**: React Router (`react-router-dom` `7.18.7`)
- **Styling**: Tailwind CSS `4.3.5` (`@tailwindcss/vite`)
- **HTTP Client**: Axios `1.22.0`
- **Icons**: Lucide React `1.93.0`
- **Linting**: `oxlint` `1.97.0`

### Backend (`backend/`)
- **Framework**: FastAPI `0.168.1` with Uvicorn `0.58.0`
- **Configuration & Validation**: Pydantic `2.14.4`, Pydantic Settings `2.16.4`, `python-dotenv` `1.2.4`
- **Long-Term Memory SDK**: `hindsight-client` `1.3.2` (Hindsight Cloud)
- **LLM Inference SDK**: `groq` `1.7.0` (`AsyncGroq`)
- **Session Storage (MVP)**: Python in-memory dictionaries (`_PATIENTS_STORE`, `_VISITS_STORE`)

---

## System Architecture

```mermaid
flowchart LR
    User["Clinician / Nurse Browser"] --> UI["React + Vite Frontend (Tailwind CSS, Axios)"]
    UI -->|"HTTP REST / JSON"| API["FastAPI Backend (ContinuityPlus API)"]
    API -->|"In-Memory Session Store"| MemStore["Session Patient & Visit Lists"]
    API -->|"aretain / arecall (tags_match=all_strict)"| Hindsight["Hindsight Cloud (hindsight-client)"]
    API -->|"AsyncGroq chat.completions.create"| Groq["Groq API (Llama 3.3 70B Versatile)"]
```

- **Frontend (`src/services/`)**: Uses a centralized Axios instance in `src/services/api.js` configured via `VITE_API_BASE_URL`, with dedicated modules for patients, visits, briefs, and chat.
- **Backend (`app/routes/` & `app/services/`)**: Routes validate payloads via Pydantic schemas (`app/schemas/`) and delegate all external calls to `HindsightService` and `GroqService`.
- **Per-Patient Isolation**: Every `aretain` call attaches `tags=[f"patient:{patient_id}"]` and `metadata={"patient_id": patient_id, ...}`. Every `arecall` call passes `tags=[f"patient:{patient_id}"]` and `tags_match="all_strict"`, followed by secondary filtering on returned `tags` and `metadata`.

---

## Project Structure

```text
ContinuityPlus/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── main.py
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── briefs.py
│   │   │   ├── chat.py
│   │   │   ├── patients.py
│   │   │   └── visits.py
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── brief.py
│   │   │   ├── patient.py
│   │   │   └── visit.py
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── groq_service.py
│   │       └── hindsight_service.py
│   ├── .env.example
│   ├── .gitignore
│   └── requirements.txt
└── frontend/
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    ├── src/
    │   ├── components/
    │   │   ├── BackendErrorBanner.jsx
    │   │   ├── Layout.jsx
    │   │   ├── PatientSelector.jsx
    │   │   └── SafetyNotice.jsx
    │   ├── pages/
    │   │   ├── AskChartPage.jsx
    │   │   ├── DashboardPage.jsx
    │   │   ├── PatientDirectoryPage.jsx
    │   │   ├── PatientProfilePage.jsx
    │   │   ├── PreVisitBriefPage.jsx
    │   │   └── RecordVisitPage.jsx
    │   ├── services/
    │   │   ├── api.js
    │   │   ├── briefService.js
    │   │   ├── chatService.js
    │   │   ├── patientService.js
    │   │   └── visitService.js
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── .gitignore
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Installation and Local Setup

### Prerequisites
- **Python 3.11+** (with `pip` and `venv`)
- **Node.js 20+** and **npm** (verified with Node `v24.11.1` and npm `11.6.2`)
- Valid **Hindsight Cloud** API key and **Groq** API key

### 1. Clone the Repository

```bash
git clone https://github.com/shreyaagraa/ContinuityPlus.git
cd ContinuityPlus
```

### 2. Backend Setup (`backend/`)

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell):**
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source venv/bin/activate
  ```

Install dependencies and configure environment variables:

```bash
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` with your `GROQ_API_KEY` and `HINDSIGHT_API_KEY`, then start the FastAPI server:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs will be available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (`frontend/`)

Open a new terminal from the repository root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The Vite development server will start (typically at `http://localhost:5173`).

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Purpose | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Yes | API key for `AsyncGroq` | `your_groq_api_key_here` |
| `GROQ_MODEL` | Yes | Groq chat completion model ID | `llama-3.3-70b-versatile` |
| `HINDSIGHT_API_KEY` | Yes | API key for Hindsight Cloud | `your_hindsight_api_key_here` |
| `HINDSIGHT_BANK_ID` | Yes | Hindsight memory bank identifier | `continuityplus-patients` |
| `HINDSIGHT_BASE_URL` | No | Hindsight Cloud API base URL | `https://api.hindsight.vectorize.io` |
| `CORS_ORIGINS` | No | Allowed frontend origins (JSON list) | `["http://localhost:3000","http://localhost:5173"]` |

### Frontend (`frontend/.env`)

| Variable | Required | Purpose | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | No | Base URL for FastAPI backend requests | `http://127.0.0.1:8000` |

---

## API Documentation

| Method | Endpoint | Purpose | Request Body / Params | Response Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Backend health check | None | Returns `{"status": "ok", "service": "ContinuityPlus API", "version": "0.1.0"}`. |
| `POST` | `/patients` | Register synthetic patient & retain baseline | `PatientCreate` (`patient_id`, `full_name`, optional demographics/meds/allergies/conditions/notes, `is_synthetic: true`) | `201 Created` with `PatientResponse` (`patient`, `hindsight_retained`, `message`). |
| `GET` | `/patients` | List session patients | None | `200 OK` with `PatientListResponse` (`patients`, `count`). |
| `GET` | `/patients/{patient_id}` | Get synthetic patient profile | Path: `patient_id` | `200 OK` with `PatientRecord`, or `404` if not in current session. |
| `POST` | `/visits` | Record clinical visit & retain memory | `VisitCreate` (`patient_id`, `chief_complaint`, optional `visit_date`, `visit_type`, `subjective_notes`, `objective_notes`, `medications_reviewed`, `allergies_reviewed`, `labs_or_tests`, `documented_plan`, `missing_information`) | `201 Created` with `VisitResponse` (`visit`, `hindsight_retained`, `message`). |
| `GET` | `/visits/{patient_id}` | List patient visits | Path: `patient_id` | `200 OK` with `VisitListResponse` (`patient_id`, `visits`, `count`). |
| `POST` | `/briefs` | Generate pre-visit continuity brief | `BriefRequest` (`patient_id`, optional `focus`) | `200 OK` with `BriefResponse` (`summary`, `documented_facts`, `missing_information`, `sources_count`, `generated_at`, `disclaimer`). |
| `POST` | `/chat` | Query documented patient history | `ChatRequest` (`patient_id`, `question`) | `200 OK` with `ChatResponse` (`patient_id`, `answer`, `sources_count`, `disclaimer`). |

---

## Screenshots

Application screenshots are not yet committed to the repository. Once captured, add them here:

- `[Placeholder: Dashboard Overview]`
- `[Placeholder: Patient Directory & Registration]`
- `[Placeholder: Patient Profile & Chronological Visit Timeline]`
- `[Placeholder: Pre-Visit Continuity Brief]`
- `[Placeholder: Ask the Chart]`

---

## Security and Privacy

- **Synthetic Data Only**: `PatientCreate` enforces `is_synthetic=True`, and the UI displays synthetic-only notices across all pages. Real Protected Health Information (PHI) must never be entered.
- **Strict Per-Patient Isolation**: All Hindsight memory writes and reads require a validated `patient_id`, apply `tags=[f"patient:{patient_id}"]` with `tags_match="all_strict"`, and perform secondary filtering on returned tags and metadata.
- **No Secret Exposure**: API keys are loaded via Pydantic Settings from `.env` and are never returned in API responses; service error handlers return sanitized error messages.
- **Current Security Limitations**: The MVP has no user authentication, authorization, audit logging, or encrypted database persistence.

---

## Current Limitations

1. **In-Memory Session Lists**: `_PATIENTS_STORE` and `_VISITS_STORE` are stored in Python memory. Restarting the FastAPI server clears `GET /patients` and `GET /visits/{patient_id}`, although memories already retained in Hindsight Cloud remain queryable by `patient_id` via `POST /briefs` and `POST /chat`.
2. **No Database Persistence**: PostgreSQL integration is not yet implemented.
3. **No Authentication**: Endpoints are open for local hackathon demonstration via CORS-configured localhost origins.
4. **No Automated Frontend Browser Suite**: Frontend production build (`vite build`) and linting (`oxlint`) are verified, and backend API workflows were tested via `httpx.AsyncClient`, while interactive browser E2E tests have not yet been added.

---

## Future Enhancements

*Planned improvements (not yet implemented):*

- **Persistent Database Storage**: Add PostgreSQL with async SQLAlchemy and Alembic migrations for durable structured patient and visit records.
- **Authentication & RBAC**: Add clinician login, role-based access control, and audit trails.
- **Advanced Continuity Intelligence**: Surface longitudinal medication adherence trends, lab result timelines, and structured follow-up reminders.
- **Interoperability**: Support HL7 FHIR R4 import/export for synthetic patient bundles.
- **Automated Testing**: Add `pytest` suites for backend routes and Playwright/Vitest tests for frontend workflows.

---

## Demo and Deployment

- **Deployment Configuration**: No cloud deployment manifests (e.g., `Dockerfile`, `render.yaml`, `vercel.json`) or live hosted URLs are currently configured in this repository.
- **Local Demo Scenario**: Run both backend and frontend locally, register synthetic patient `P001`, record Visit 1 (elevated blood sugar, metformin, stomach discomfort, daughter Priya's dietary concerns) and Visit 2 (continued stomach discomfort, dietary changes discussed, HbA1c recheck pending), then generate a Pre-Visit Brief and query `Ask the Chart` for medication experiences and pending follow-ups.

---

## Contributing

1. Fork the repository and create a feature branch from `main`.
2. Keep changes scoped and never commit `.env` files, API keys, or real patient data.
3. Verify the frontend builds cleanly (`npm run build` and `npm run lint` in `frontend/`) and backend endpoints start cleanly before opening a pull request.

---

## Disclaimer

ContinuityPlus is an experimental prototype created for hackathon demonstration and educational purposes only. It uses synthetic patient data, does not provide medical advice, diagnosis, or treatment recommendations, and is not a substitute for professional clinical judgment.

---

## License

No `LICENSE` file is currently present in this repository. All rights remain with the project authors until an explicit license is added.
