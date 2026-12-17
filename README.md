<div align="center">

# ContinuityPlus

### Every visit remembers.

**An AI-powered Patient Continuity Agent that remembers a patient's documented medical journey across consultations.**

[![React](https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Hindsight Cloud](https://img.shields.io/badge/Memory-Hindsight_Cloud-0F2942?style=flat-square)](https://github.com/vectorize-io/hindsight)
[![Groq](https://img.shields.io/badge/LLM-Groq_Llama_3.3_70B-F55036?style=flat-square)](https://groq.com/)

[Overview](#our-solution) · [Dashboard Preview](#dashboard-preview) · [Architecture](#system-architecture) · [Getting Started](#getting-started) · [API Reference](#api-documentation) · [Docs](docs/architecture.md)

</div>

---

> **Clinical Safety & Scope Notice:** ContinuityPlus is a documentation continuity prototype using **synthetic patient data only**. It is not a diagnostic or treatment recommendation system and must not be used for real-world clinical decision-making.

---

## Table of Contents

1. [Dashboard Preview](#dashboard-preview)
2. [Problem Statement](#problem-statement)
3. [Our Solution](#our-solution)
4. [Key Features](#key-features)
5. [How It Works – Workflow Diagram](#how-it-works--workflow-diagram)
6. [System Architecture](#system-architecture)
7. [Why Hindsight?](#why-hindsight)
8. [Technology Stack](#technology-stack)
9. [Repository Structure](#repository-structure)
10. [Getting Started](#getting-started)
11. [Environment Variables](#environment-variables)
12. [API Documentation](#api-documentation)
13. [Patient Memory Isolation and Privacy](#patient-memory-isolation-and-privacy)
14. [Screenshots and Demo](#screenshots-and-demo)
15. [Current Limitations](#current-limitations)
16. [Roadmap](#roadmap)
17. [Contributing](#contributing)
18. [Disclaimer](#disclaimer)
19. [License](#license)

---

## Dashboard Preview

![ContinuityPlus Dashboard](docs/images/dashboard.png)

*ContinuityPlus Clinical Continuity Dashboard (`/`), showing active synthetic patient counts, retained visits, pending follow-ups, recent patient activity, and one-click workflows for Pre-Visit Briefs and Chart Q&A.*

---

## Problem Statement

Across recurring outpatient and follow-up consultations, clinical context routinely fragments:

- **Repetitive Manual Review:** Clinicians and nurses spend valuable consultation prep time scanning disconnected notes to reconstruct what happened at prior visits.
- **Hard-to-Retrieve Context:** Crucial patient-reported experiences (such as medication side effects) and caregiver or family concerns get buried inside free-text narratives.
- **Disconnected Consultation Records:** Each visit often reads like an isolated snapshot rather than part of a longitudinal patient journey.
- **Missing Documentation Ambiguity:** Without explicit gap tracking, it is difficult to distinguish information that was *never recorded* from information that was *assessed and negative*.
- **Follow-Up Tracking Challenges:** Pending lab orders, referrals, and rechecks can slip through the cracks between visits.

---

## Our Solution

ContinuityPlus serves as an **intelligent clinical continuity layer** between consultations—rather than a full hospital management or billing system—built around three core pillars:

1. **Persistent Patient Memory:** Every registered synthetic patient profile and clinical visit note is retained in **Hindsight Cloud** with strict per-patient tagging (`patient:{patient_id}`).
2. **AI-Powered Clinical Summarization:** Before a consultation, ContinuityPlus recalls patient-scoped memories and uses **Groq** (`AsyncGroq`) to synthesize a structured **Pre-Visit Brief** that separates **Documented Facts** from **Missing Information & Pending Follow-ups**.
3. **Context-Aware Record Retrieval:** Through **Ask the Chart**, providers can query a single patient's documented history in natural language and receive grounded answers with memory source counts—or an explicit `"Not documented"` response when records do not exist.

---

## Key Features

### Implemented

- **Patient Registration (`POST /patients`)**: Registers synthetic patient profiles (`is_synthetic=True` enforced) with baseline demographics, phone, allergies, medications, conditions, and notes, retaining each profile in Hindsight Cloud.
- **Patient Directory & Search (`/patients`)**: Lists active session patients (`GET /patients`) with client-side search across ID, name, medications, conditions, and allergies, plus inline profile editing (`PATCH /patients/{patient_id}`).
- **Clinical Visit Documentation (`POST /visits`)**: Captures visit date, visit type, chief complaint, subjective history/medication experiences, family concerns, objective observations, reviewed medications/allergies, labs/tests, documented plan, and explicitly pending/missing items.
- **Persistent Patient Memory (`HindsightService`)**: Retains profiles and visit notes via `aretain()` and retrieves patient-isolated context via `arecall()` with `tags_match="all_strict"`.
- **AI-Powered Pre-Visit Brief (`POST /briefs`)**: Generates a structured clinical briefing separating documented facts (complaints, medications, family concerns) from missing/pending items, complete with `sources_count` and timestamp.
- **Ask the Chart (`POST /chat`)**: Patient-scoped Q&A interface with quick-prompt chips, session history isolated per `patient_id`, memory `sources_count`, and explicit `"Not documented"` handling.
- **Patient History & Visit Comparison (`/patients/:patientId`, `/visits/compare`)**: Chronological visit timeline per patient plus side-by-side visit diffing (`visitDiff.js`).
- **Pending Follow-Up Tracking (`GET /follow-ups`, `PATCH /follow-ups/{item_id}`)**: Aggregates `missing_information` items across visits and tracks their status (`pending`, `completed`, `not_applicable`).
- **Dashboard & Session Utilities (`/`, `/activity-log`)**: Live `/health` status indicator, KPI cards, recent patient activity, session activity log, light/dark/system theme toggle, and optional synthetic demo loader (`POST /demo/load`, `POST /demo/reset`).

### Prototype-Stage / Partial

- **Structured Record Persistence**: Patient profiles, visit lists, and follow-up status overrides are currently stored in-memory per backend process while Hindsight Cloud persists semantic memories across restarts.

---

## How It Works – Workflow Diagram

For a detailed step-by-step walkthrough, see [docs/workflow.md](docs/workflow.md).

```mermaid
flowchart TD
    Reg["Patient Registration (POST /patients)"] --> ID["Validated Synthetic Patient ID"]
    ID --> Visit["Clinical Visit Documentation (POST /visits)"]
    Visit --> Struct["Structured Session Records"]
    Visit --> Retain["Hindsight Retain (aretain + tag patient:ID)"]
    Retain --> Recall["Patient-Specific Memory Retrieval (arecall + all_strict)"]
    Recall --> LLM["Groq Context Processing (temperature=0.1)"]
    LLM --> Brief["Pre-Visit Brief (POST /briefs)"]
    LLM --> Chat["Ask the Chart (POST /chat)"]
    Brief --> Provider["Healthcare Provider Review"]
    Chat --> Provider
    Provider --> Next["New Clinical Visit"]
    Next --> Visit
```

---

## System Architecture

For a deeper component breakdown, see [docs/architecture.md](docs/architecture.md).

```mermaid
flowchart LR
    Browser["Clinician Browser"] --> Frontend["React + Vite Frontend (Tailwind CSS, Axios)"]
    Frontend -->|"REST / JSON"| Backend["FastAPI Backend (ContinuityPlus API)"]

    subgraph BackendServices["Backend Layers"]
        Routes["Routes: patients, visits, briefs, chat, followups, demo"]
        MemStore["In-Memory Session Store (Structured Records)"]
        HService["HindsightService"]
        GService["GroqService"]
        Routes --> MemStore
        Routes --> HService
        Routes --> GService
    end

    Backend --> BackendServices
    HService -->|"aretain / arecall (tags_match=all_strict)"| Hindsight["Hindsight Cloud"]
    GService -->|"AsyncGroq chat.completions.create"| Groq["Groq API (Llama 3.3 70B Versatile)"]
```

> **Note on Storage Separation:** Hindsight Cloud provides persistent semantic continuity memory across visits, while structured patient/visit lists are currently held in-memory in the FastAPI process (with PostgreSQL planned for durable relational storage).

---

## Why Hindsight?

In ContinuityPlus, **Hindsight Cloud** (`hindsight-client`) acts as the dedicated memory layer so that clinical context does not have to be manually re-assembled before every appointment:

- **Cross-Visit Retention (`aretain`):** Baseline profiles and each clinical visit note are retained as structured narrative memories with timestamps, `document_id`, and `patient_id` metadata.
- **Targeted Context Recall (`arecall`):** When generating a Pre-Visit Brief or answering a chart question, ContinuityPlus recalls only relevant memories for that `patient_id` using `tags_match="all_strict"`.
- **Reduced Context Reconstruction:** Instead of stuffing every raw record into a prompt or forcing clinicians to read every historical note, Hindsight retrieves pertinent longitudinal facts (such as prior medication intolerance or caregiver concerns).
- **Clear Boundary with Structured Data:** Hindsight complements—rather than replaces—structured patient/visit records. Neither Hindsight nor Groq guarantees clinical correctness; outputs are strictly documentation aids.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React `19.3.1`, Vite `8.4.3`, JavaScript, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router `7.18.7`, Axios `1.22.0`, Lucide React `1.93.0`, `oxlint` `1.97.0` |
| **Backend** | Python `3.11+`, FastAPI `0.168.1`, Uvicorn `0.58.0`, Pydantic `2.14.4`, Pydantic Settings `2.16.4`, `python-dotenv` `1.2.4` |
| **Memory & AI** | Hindsight Cloud (`hindsight-client` `1.3.2`), Groq API (`groq` `1.7.0` `AsyncGroq`, default model `llama-3.3-70b-versatile`) |
| **Session Storage** | Python in-memory dictionaries (`_PATIENTS_STORE`, `_VISITS_STORE`, `_STATUS_OVERRIDES`) |
| **Deployment Config** | Vercel multi-service configuration (`vercel.json`) |

---

## Repository Structure

```text
ContinuityPlus/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── briefs.py
│   │   │   ├── chat.py
│   │   │   ├── demo.py
│   │   │   ├── followups.py
│   │   │   ├── patients.py
│   │   │   └── visits.py
│   │   ├── schemas/
│   │   │   ├── brief.py
│   │   │   ├── followup.py
│   │   │   ├── patient.py
│   │   │   └── visit.py
│   │   ├── services/
│   │   │   ├── groq_service.py
│   │   │   └── hindsight_service.py
│   │   ├── config.py
│   │   └── main.py
│   ├── .env.example
│   ├── .gitignore
│   └── requirements.txt
├── docs/
│   ├── images/
│   │   └── dashboard.png
│   ├── architecture.md
│   ├── screenshots.md
│   └── workflow.md
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── CONTRIBUTING.md
├── README.md
└── vercel.json
```

---

## Getting Started

### Prerequisites

- **Python 3.11+** (`pip` and `venv`)
- **Node.js 20+** and **npm**
- Your own **Hindsight Cloud** API key and **Groq** API key

### 1. Clone the Repository

```bash
git clone https://github.com/shreyaagraa/ContinuityPlus.git
cd ContinuityPlus
```

### 2. Backend Setup & Startup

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

Add your `GROQ_API_KEY` and `HINDSIGHT_API_KEY` to `backend/.env`, then start FastAPI:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup & Startup

Open a second terminal from the repository root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Local Development URLs

- **Frontend App:** `http://localhost:5173`
- **Backend API:** `http://127.0.0.1:8000`
- **Swagger / OpenAPI Docs:** `http://127.0.0.1:8000/docs`

---

## Environment Variables

Users must obtain and configure their own API credentials. Never commit `.env` files.

### Backend (`backend/.env`)

| Variable | Purpose | Required | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Groq API key for `AsyncGroq` | Yes | `your_groq_api_key_here` |
| `GROQ_MODEL` | Groq model identifier | Yes | `llama-3.3-70b-versatile` |
| `HINDSIGHT_API_KEY` | Hindsight Cloud API key | Yes | `your_hindsight_api_key_here` |
| `HINDSIGHT_BANK_ID` | Hindsight memory bank ID | Yes | `continuityplus-patients` |
| `HINDSIGHT_BASE_URL` | Hindsight Cloud base URL | No | `https://api.hindsight.vectorize.io` |
| `CORS_ORIGINS` | Allowed frontend origins (JSON array) | No | `["http://localhost:3000","http://localhost:5173"]` |

### Frontend (`frontend/.env`)

| Variable | Purpose | Required | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | FastAPI backend base URL | No | `http://127.0.0.1:8000` |

---

## API Documentation

Interactive Swagger documentation is available locally at `http://127.0.0.1:8000/docs`.

<details>
<summary><strong>View All Implemented Endpoints (13 routes across 7 modules)</strong></summary>

| Method | Endpoint | Purpose | Key Request Parameters | Expected Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health check | None | `200 OK` `{ status, service, version }` |
| `POST` | `/patients` | Register synthetic patient | `patient_id`, `full_name`, optional demographics/meds/allergies/conditions/phone/notes, `is_synthetic: true` | `201 Created` `PatientResponse` |
| `GET` | `/patients` | List session patients | None | `200 OK` `{ patients, count }` |
| `GET` | `/patients/{patient_id}` | Get patient profile | Path: `patient_id` | `200 OK` `PatientRecord` or `404` |
| `PATCH` | `/patients/{patient_id}` | Update patient profile | `PatientUpdate` (optional fields) | `200 OK` `PatientResponse` |
| `POST` | `/visits` | Record clinical visit | `patient_id`, `chief_complaint`, optional date/type/notes/meds/allergies/labs/plan/missing | `201 Created` `VisitResponse` |
| `GET` | `/visits/{patient_id}` | List patient visits | Path: `patient_id` | `200 OK` `{ patient_id, visits, count }` |
| `POST` | `/briefs` | Generate pre-visit brief | `patient_id`, optional `focus` | `200 OK` `BriefResponse` |
| `POST` | `/chat` | Ask the patient chart | `patient_id`, `question` | `200 OK` `ChatResponse` |
| `GET` | `/follow-ups` | List follow-up items | None | `200 OK` `{ items, count }` |
| `PATCH` | `/follow-ups/{item_id}` | Update follow-up status | `status` (`pending` \| `completed` \| `not_applicable`) | `200 OK` `FollowUpItem` |
| `POST` | `/demo/load` | Load 6 synthetic demo patients & 12 visits | None | `200 OK` `DemoLoadResponse` |
| `POST` | `/demo/reset` | Clear in-memory session store | None | `200 OK` `DemoResetResponse` |

</details>

---

## Patient Memory Isolation and Privacy

ContinuityPlus enforces strict patient scoping at both the backend and frontend layers:

- **Patient-Tagged Memory:** Every `aretain()` call attaches `tags=[f"patient:{patient_id}"]` and `metadata={"patient_id": patient_id, ...}`.
- **Strict Retrieval Filtering:** Every `arecall()` call enforces `tags=[f"patient:{patient_id}"]` with `tags_match="all_strict"`, followed by secondary filtering on returned `tags` and `metadata["patient_id"]`.
- **Frontend State Isolation:** Switching patients in `PreVisitBriefPage` or `RecordVisitPage` immediately clears prior patient outputs, and `AskChartPage` stores session messages keyed by `patient_id`.
- **Synthetic Data Only:** `PatientCreate` rejects `is_synthetic=False`.
- **Prototype Privacy Scope:** This prototype does not implement authentication, role-based access control, or HIPAA/production compliance controls.

---

## Screenshots and Demo

- **Dashboard:** Embedded above and documented in [docs/screenshots.md](docs/screenshots.md).
- **Additional Views:** Individual screenshots for Patient Directory, Patient Profile, Record Visit, Pre-Visit Brief, Ask the Chart, and Follow-ups have not yet been committed to `docs/images/`.
- **Quick Demo Flow:** Use **Settings → Load Demo Data** (`POST /demo/load`) in the sidebar to populate synthetic patients `P001`–`P006`, open **P001 (Ramesh Kumar)** to inspect the 3-visit timeline, generate a **Pre-Visit Brief**, and query **Ask the Chart** (e.g., *"What medication experience was documented?"*).

---

## Current Limitations

1. **In-Memory Session Store:** `_PATIENTS_STORE`, `_VISITS_STORE`, and `_STATUS_OVERRIDES` reset when the FastAPI server restarts (though Hindsight Cloud retains previously ingested memories).
2. **No Relational Database Yet:** PostgreSQL persistence is not yet wired up.
3. **No Authentication / Authorization:** All routes are unauthenticated for local demonstration.
4. **No Cloud Deployment Verification:** `vercel.json` is present in the repository, but no live hosted deployment URL is configured or verified here.

---

## Roadmap

*Planned future enhancements (not yet implemented):*

- [ ] **Persistent Structured Storage:** Migrate session stores to PostgreSQL with async SQLAlchemy and Alembic.
- [ ] **Authentication & RBAC:** Add clinician authentication, role-based permissions, and server-side audit logs.
- [ ] **Enhanced Patient Search:** Support backend-indexed search including phone numbers and fuzzy matching.
- [ ] **Source-Referenced Chart Answers:** Return exact visit IDs and memory snippets alongside `sources_count` in `/briefs` and `/chat`.
- [ ] **Longitudinal Timelines & Follow-Up Alerts:** Expand visit comparison and automated follow-up reminders.
- [ ] **Healthcare Interoperability:** Add HL7 FHIR R4 import/export for synthetic patient bundles.

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on synthetic data safety, branching, and build/lint verification.

---

## Disclaimer

ContinuityPlus is an experimental prototype created for demonstration and educational purposes only. It uses synthetic patient data exclusively, never diagnoses conditions or recommends treatments, and is not a substitute for professional medical judgment.

---

## License

No `LICENSE` file is currently present in this repository. All rights remain with the project authors until an explicit open-source license is added.
