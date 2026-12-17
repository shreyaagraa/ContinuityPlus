# ContinuityPlus – Patient Continuity Agent

**Every visit remembers.**

ContinuityPlus is an AI-powered clinical documentation continuity prototype built for **HackWithHyderabad 4.0**. It helps nurses and physicians review a patient's documented history before a follow-up visit. It can generate a 30-second pre-visit brief, answer questions about the chart, track pending follow-ups, and show exactly what changed between two visits.

> **Prototype & Safety Notice:** ContinuityPlus works only with **synthetic patient data** for documentation and demonstration purposes. It is **not** a diagnostic or treatment recommendation system and must not be used for real-world clinical decision-making.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Our Solution](#our-solution)
- [Key Features](#key-features)
- [Two-Minute Demo](#two-minute-demo)
- [Application Workflow](#application-workflow)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Installation and Local Setup](#installation-and-local-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Screenshots](#screenshots)
- [Security and Privacy](#security-and-privacy)
- [Current Limitations](#current-limitations)
- [Future Enhancements](#future-enhancements)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)
- [License](#license)

---

## Problem Statement

Across recurring outpatient and follow-up consultations, patient information frequently becomes fragmented:

- **Scattered Visit Context:** Important details are buried across separate visit notes. These include prior medication side effects, family or caregiver concerns, and pending laboratory orders.
- **Time-Constrained Reviews:** Clinicians and nurses often have only seconds before a consultation to reconstruct what happened at previous visits.
- **Missed Follow-Ups and Silent Gaps:** Pending tests (for example, an ordered HbA1c recheck) and undocumented items are often not surfaced clearly. Follow-up continuity then suffers, and clinicians cannot easily tell what was never recorded from what was negative or normal.

---

## Our Solution

ContinuityPlus pairs **patient-isolated long-term memory** with **constrained documentation synthesis**:

1. **Structured Capture:** Synthetic patient profiles and visit notes are recorded through the UI. They are stored for the session and saved to long-term memory.
2. **Per-Patient Memory:** Every record is saved to **Hindsight Cloud**, tagged `patient:{patient_id}`. It is recalled with `tags_match="all_strict"`, so one patient's history can never leak into another's.
3. **Pre-Visit Briefs:** **Groq** turns the recalled memories into a brief that keeps **Documented Facts** separate from **Missing Information & Pending Follow-ups**.
4. **Ask the Chart:** Natural-language questions are answered only from that patient's documented history. Anything not recorded is reported as "Not documented".
5. **Follow-up Tracking:** Every pending or missing item from a visit becomes a trackable follow-up. Statuses are reflected across the Dashboard and patient profiles.
6. **Visit Comparison:** A side-by-side diff of any two visits shows what changed in medications, labs, measurements, pending items and notes. It describes changes and never makes clinical judgements.

---

## Key Features

### Clinical workflow

| Page | Route | What it does |
| :--- | :--- | :--- |
| **Dashboard** | `/` | Counts of patients, documented visits and open follow-ups. Recent visits are listed newest first with pending items, and quick links lead to every workflow. |
| **Patient Directory** | `/patients` | Search by ID, name, medication, condition or allergy. Register new synthetic patients, including phone number. |
| **Patient Profile** | `/patients/:patientId` | Baseline profile with inline **Edit Profile**, plus a chronological visit timeline. Resolved follow-ups are crossed out, and each visit can be compared with the previous one. |
| **Record Visit** | `/visits/new` | Structured visit note: complaint, subjective history, family concerns, observations or vitals, medications, allergies, labs, plan, and pending items. |
| **Pre-Visit Brief** | `/briefs` | AI brief with a summary, documented facts, and missing or pending items. **Print / Save as PDF** produces a clean, printer-friendly black-and-white layout titled with the patient's name. |
| **Ask the Chart** | `/chat` | Patient-scoped Q&A with quick-question chips, rendered tables and lists, records used, and source visit dates. |
| **Follow-ups** | `/follow-ups` | Every pending item across all patients. Mark items Completed or Not Applicable, filter by status, and search by patient, item or visit ID. |
| **Compare Visits** | `/visits/compare` | Side-by-side diff of two visits. It covers medication changes (matched by drug name), lab updates, extracted measurements (BP, HR, weight, glucose, HbA1c, lipids and more, with deltas), pending items, and word-level note changes. |
| **Activity Log** | `/activity-log` | A history of every action, kept across refreshes. Click any entry to see exactly what changed. |

### Usability

- **Demo data ready on startup:** the backend starts with 6 synthetic patients and 12 visits already loaded. **Settings → Load Demo Data** restores them after a Reset and re-saves them to Hindsight, with a progress bar. The open page refreshes automatically.
- **Light / Dark / System theme**, remembered between visits.
- **Searchable patient picker** on every patient-specific page, showing conditions, allergies and medication count.
- **Consistent patient labels**: every reference reads `P001 (Ramesh Kumar)`, alongside colour-coded initial avatars.
- **Relative dates** ("1 week ago") with exact dates, all in one format (`15 Oct 2026`).
- **Breadcrumbs, keyboard shortcuts**, and a **phone-friendly layout** with a collapsible sidebar.
- **Backend status** indicator, plus clear error banners whose Retry button retries the action that failed.

### Safety by design

- The AI prompts forbid diagnosis and treatment recommendations, and every AI output carries a disclaimer.
- Visit comparison uses neutral wording only. Arrows show direction, never "better" or "worse". A medication missing from a later visit is shown as "Not listed", never "stopped".
- Registration requires confirming the data is synthetic (`is_synthetic=True` is enforced by the API).

---

## Two-Minute Demo

1. Demo data is already loaded when the backend starts. *First run with a new Hindsight bank only:* open **Settings** (bottom of the sidebar) and click **Load Demo Data** once (30–45 seconds), so briefs and Ask the Chart have memories to read.
2. **Dashboard:** recent visits, open follow-ups and patient avatars appear.
3. **Patient Directory → P003 (Vikram Patel) → Compare Visits.**
   - Medications: amlodipine 5mg → 10mg is shown as a change.
   - Labs: the lipid panel result has arrived.
   - Measurements: BP 148/92 → 136/86 (−12 / −6).
4. **Generate Brief** for P003. Documented facts and pending items (serum creatinine result, cardiology referral) appear in a few seconds. Click **Print / Save as PDF**.
5. **Ask the Chart** for P003: *"What follow-up is still pending?"*
6. **Follow-ups:** search "creatinine" and mark it **Completed**. The Dashboard count and P003's timeline update to match.

---

## Application Workflow

1. **Register a Synthetic Patient** in **Patient Directory**, or load the demo data from Settings.
2. **Record Clinical Visits** in **Record Visit**. Document complaints, medication experiences, family concerns, observations, plan, and pending items.
3. **Memory Retention:** each record is saved to Hindsight Cloud, tagged to that patient only.
4. **Review the Patient Profile** and its visit timeline, and edit baseline details if needed.
5. **Compare Visits** to see exactly what changed between any two visits.
6. **Generate a Pre-Visit Brief** and print or save it as a PDF.
7. **Ask the Chart** targeted questions, for example *"What medication experience was documented?"*.
8. **Manage Follow-ups**: close items as they're resolved, and the whole app reflects the change.

---

## Technology Stack

### Frontend (`frontend/`)
- **Framework:** React 19 with Vite 8
- **Routing:** React Router 7
- **Styling:** Tailwind CSS 4 (class-based dark mode)
- **HTTP Client:** Axios (with one automatic retry on network errors)
- **Icons:** Lucide React
- **Linting:** oxlint

### Backend (`backend/`)
- **Framework:** FastAPI with Uvicorn
- **Validation & Config:** Pydantic 2, Pydantic Settings, python-dotenv
- **Long-Term Memory:** `hindsight-client` (Hindsight Cloud)
- **LLM Inference:** `groq` (`AsyncGroq`), default model `openai/gpt-oss-120b`
- **Session Storage (MVP):** in-memory Python dictionaries

---

## System Architecture

```mermaid
flowchart LR
    User["Clinician / Nurse Browser"] --> UI["React + Vite Frontend"]
    UI -->|"REST / JSON"| API["FastAPI Backend"]
    API -->|"Session store"| MemStore["Patients, Visits, Follow-up Statuses (in memory)"]
    API -->|"aretain / arecall (tags_match=all_strict)"| Hindsight["Hindsight Cloud"]
    API -->|"AsyncGroq chat completions"| Groq["Groq API"]
```

- **Frontend:** a shared Axios instance in `src/services/api.js`, configured via `VITE_API_BASE_URL`. Theme and Activity Log live in React contexts saved in `localStorage`. Visit comparison runs entirely in the browser (`src/utils/visitDiff.js`).
- **Backend:** routes validate payloads with Pydantic schemas and delegate external calls to `HindsightService` and `GroqService`.
- **Per-Patient Isolation:**
  - Every save attaches the tag `patient:{patient_id}` and matching metadata.
  - Every recall filters on that tag with `tags_match="all_strict"`.
  - Results are then double-checked against the returned tags and metadata.
- **Memory Hygiene:**
  - Patient profiles are saved without a date (`timestamp="unset"`), so they are never mistaken for a visit.
  - Re-saving a profile or visit replaces the previous copy (`update_mode="replace"`) instead of duplicating it.

---

## Project Structure

```text
ContinuityPlus/
├── vercel.json                    # Vercel multi-service deployment (frontend + backend)
├── backend/
│   ├── app/
│   │   ├── config.py              # Settings loaded from .env
│   │   ├── main.py                # FastAPI app, CORS, routers, /health
│   │   ├── routes/
│   │   │   ├── briefs.py          # POST /briefs
│   │   │   ├── chat.py            # POST /chat
│   │   │   ├── demo.py            # Demo data load / reset
│   │   │   ├── followups.py       # Follow-up list and status updates
│   │   │   ├── patients.py        # Register, list, get, edit patients
│   │   │   └── visits.py          # Record and list visits
│   │   ├── schemas/               # Pydantic models (brief, followup, patient, visit)
│   │   └── services/
│   │       ├── groq_service.py
│   │       └── hindsight_service.py
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── public/favicon.svg
    ├── src/
    │   ├── components/            # Layout, Breadcrumbs, PatientSelector, PatientAvatar,
    │   │                          # MarkdownText, SafetyNotice, BackendErrorBanner
    │   ├── contexts/              # ThemeContext, ActivityLogContext
    │   ├── pages/                 # Dashboard, Directory, Profile, Record Visit, Brief,
    │   │                          # Ask the Chart, Follow-ups, Compare Visits, Activity Log
    │   ├── services/              # API clients (patients, visits, briefs, chat, follow-ups, demo)
    │   ├── utils/                 # visitDiff, relativeTime, followUpStatus, patientLabel
    │   ├── App.jsx
    │   ├── index.css              # Tailwind, dark mode variant, print styles
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Installation and Local Setup

### Prerequisites
- **Python 3.11+** (with `pip` and `venv`)
- **Node.js 20+** and **npm**
- A **Hindsight Cloud** API key and a **Groq** API key

### 1. Clone the Repository

```bash
git clone https://github.com/shreyaagraa/ContinuityPlus.git
cd ContinuityPlus
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows PowerShell: .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env              # then add your GROQ_API_KEY and HINDSIGHT_API_KEY
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs: `http://127.0.0.1:8000/docs`

> **macOS SSL error** (`ClientConnectorCertificateError` when contacting Hindsight): run this in the same terminal before starting the server.
> ```bash
> export SSL_CERT_FILE=$(python -c "import certifi; print(certifi.where())")
> ```

### 3. Frontend Setup

In a new terminal, from the repository root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The demo patients are already there. If your Hindsight bank is new, click **Settings → Load Demo Data** once so their memories are saved.

> **Testing on a phone (same Wi-Fi):**
> 1. Start the backend with `--host 0.0.0.0`.
> 2. Start the frontend with `VITE_API_BASE_URL=http://<your-computer-ip>:8000 npm run dev -- --host`.
> 3. Open `http://<your-computer-ip>:5173` on the phone.
> 4. Add the phone's origin to `CORS_ORIGINS` if requests are blocked.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Purpose | Example |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Yes | API key for Groq | `your_groq_api_key_here` |
| `GROQ_MODEL` | No | Groq chat model ID | `openai/gpt-oss-120b` (default) |
| `HINDSIGHT_API_KEY` | Yes | API key for Hindsight Cloud | `your_hindsight_api_key_here` |
| `HINDSIGHT_BANK_ID` | Yes | Hindsight memory bank | `continuityplus-patients` |
| `HINDSIGHT_BASE_URL` | No | Hindsight API base URL | `https://api.hindsight.vectorize.io` |
| `SEED_DEMO_DATA` | No | Start with the 6 demo patients and 12 visits in the session (no Hindsight writes) | `true` (default) |
| `CORS_ORIGINS` | No | Allowed frontend origins (JSON list) | `["http://localhost:5173"]` |

> `llama-3.3-70b-versatile`, the previous default, is no longer available on Groq and returns `NotFoundError`. Use `openai/gpt-oss-120b`.

### Frontend (`frontend/.env`)

| Variable | Required | Purpose | Example |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | No | Backend base URL | `http://127.0.0.1:8000` |

---

## API Documentation

| Method | Endpoint | Purpose | Body / Params | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Health check | – | `{"status": "ok", "service": "ContinuityPlus API", "version": "0.1.0"}` |
| `POST` | `/patients` | Register a synthetic patient | `patient_id`, `full_name`, optional `date_of_birth`, `sex`, `phone`, `allergies`, `medications`, `conditions`, `notes`, `is_synthetic: true` | `201` with `patient`, `hindsight_retained`, `message` |
| `GET` | `/patients` | List session patients | – | `patients`, `count` |
| `GET` | `/patients/{patient_id}` | Get a patient profile | Path: `patient_id` | Patient record, or `404` if not in session |
| `PATCH` | `/patients/{patient_id}` | Edit a profile (ID and name are fixed) | Any of `date_of_birth`, `sex`, `phone`, `allergies`, `medications`, `conditions`, `notes` | Updated `patient`; memory copy is replaced |
| `POST` | `/visits` | Record a visit | `patient_id`, `chief_complaint`, optional `visit_date`, `visit_type`, `subjective_notes`, `objective_notes`, `medications_reviewed`, `allergies_reviewed`, `labs_or_tests`, `documented_plan`, `missing_information` | `201` with `visit`, `hindsight_retained`, `message` |
| `GET` | `/visits/{patient_id}` | List a patient's visits | Path: `patient_id` | `patient_id`, `visits`, `count` |
| `POST` | `/briefs` | Generate a pre-visit brief | `patient_id`, optional `focus` | `summary`, `documented_facts`, `missing_information`, `sources_count`, `generated_at`, `disclaimer` |
| `POST` | `/chat` | Ask the chart | `patient_id`, `question` | `answer`, `sources_count`, `source_visits`, `disclaimer` |
| `GET` | `/follow-ups` | All pending/missing items | – | `items` with `item_id`, patient, visit, `description`, `status` |
| `PATCH` | `/follow-ups/{item_id}` | Update a follow-up status | `status`: `pending` \| `completed` \| `not_applicable` | Updated item |
| `POST` | `/demo/load` | Restore the demo patients and visits, and re-save them to Hindsight | – | Counts and `hindsight_retained`. Safe to repeat: saves replace earlier copies |
| `POST` | `/demo/reset` | Clear session data and follow-up statuses | – | `message` (Hindsight memories are kept) |

---

## Keyboard Shortcuts

Available anywhere outside a text field:

| Key | Action |
| :--- | :--- |
| `/` | Search patients |
| `N` | Record Visit |
| `B` | Pre-Visit Brief |
| `C` | Ask the Chart |
| `F` | Follow-ups |
| `?` | Show / hide the shortcut panel |

---

## Screenshots

Screenshots are not yet committed. Suggested captures:

- Dashboard (light and dark)
- Compare Visits for P003
- Pre-Visit Brief and its printed PDF
- Ask the Chart with a table answer
- Follow-ups with search

---

## Security and Privacy

- **Synthetic Data Only:** the API enforces `is_synthetic=True`, and every page shows a synthetic-data notice. Real Protected Health Information (PHI) must never be entered.
- **Strict Per-Patient Isolation:** every memory read and write is scoped to one validated `patient_id` with `tags_match="all_strict"`, plus a secondary check on the returned tags and metadata.
- **No Secret Exposure:** API keys are loaded from `backend/.env` (git-ignored) and never returned by the API. Error responses are sanitised.
- **Non-Diagnostic Output:** AI prompts forbid diagnosis and treatment advice, and the comparison view uses neutral, descriptive language only.
- **Known gaps (MVP):** no authentication, authorisation, server-side audit log, or encrypted persistence.

---

## Current Limitations

1. **In-Memory Session Data:** patients, visits and follow-up statuses live in the backend process. On every start (including auto-reload after a code change), the demo patients and visits are re-added automatically. Anything else created in the session, and all follow-up status changes, is cleared. On serverless hosting such as Vercel this can happen between any two requests (see [Deployment](#deployment)).
2. **Long-Term Memory Outlives Sessions:** anything saved to Hindsight stays there after **Reset** or a restart, so briefs and chat keep remembering it. Avoid recording throwaway test visits for the demo patients.
3. **Browser-Local Activity Log:** the Activity Log is stored in the browser's `localStorage`. It is per device and is not a server-side audit trail.
4. **No Database or Authentication:** PostgreSQL persistence and clinician login are not implemented.
5. **No Automated Tests:** the production build and lint are verified, but there are no backend `pytest` or browser E2E suites yet.

---

## Future Enhancements

*Planned (not yet implemented):*

- **Persistent Storage:** PostgreSQL with async SQLAlchemy and Alembic migrations.
- **Authentication & RBAC:** clinician login, role-based access, and a server-side audit trail.
- **Longitudinal Views:** charts of lab values and vitals over time, and follow-up due dates with reminders.
- **Interoperability:** HL7 FHIR R4 import/export for synthetic patient bundles.
- **Automated Testing:** `pytest` for API routes, and Playwright/Vitest for frontend workflows.

---

## Deployment

### Vercel (configured)

[`vercel.json`](vercel.json) deploys the repository as two Vercel services from one project:

| Service | Root | Framework | Receives |
| :--- | :--- | :--- | :--- |
| `frontend` | `frontend/` | Vite | Every path except `/api/*` |
| `backend` | `backend/` | FastAPI | Requests to `/api/*` |

Every push to `main` triggers a new deployment.

**Already handled in the code:**

- `frontend/.env.production` sets `VITE_API_BASE_URL=/api`, so the deployed site calls its own `/api` route. Local `npm run dev` still uses `frontend/.env` (`http://127.0.0.1:8000`).
- The backend serves every route both with and without the `/api` prefix (`/health` and `/api/health`).

**Setup checklist:**

1. In the Vercel project's environment variables, add the backend variables from [Environment Variables](#environment-variables): `GROQ_API_KEY`, `GROQ_MODEL`, `HINDSIGHT_API_KEY`, `HINDSIGHT_BANK_ID` and `HINDSIGHT_BASE_URL`. Then redeploy.
2. After deploying, open `<your-vercel-url>/api/health`. It should return `{"status":"ok",...}`.

> **In-memory data on serverless:** the backend keeps session data in memory, and Vercel runs Python as short-lived serverless functions. Every new instance starts with the demo patients and visits, so the Dashboard, Directory, Compare Visits and Follow-ups always have data, and briefs and Ask the Chart read from Hindsight. Anything changed on the hosted site, such as new patients, new visits, profile edits or follow-up statuses, can disappear between requests. Use a local or always-on backend (for example Render, Railway or Fly.io) to demo those features reliably.

### Other hosts

- **Frontend:** any static host can serve the Vite build (`npm run build` → `frontend/dist`). Set `VITE_API_BASE_URL` to the backend URL at build time.
- **Backend:** any host that runs `uvicorn app.main:app`, with the variables from `backend/.env`.

---

## Contributing

1. Create a feature branch from `main`.
2. Never commit `backend/.env`, API keys, or real patient data.
3. Before opening a pull request, run `npm run build` and `npm run lint` in `frontend/`, and confirm the backend starts cleanly.

---

## Disclaimer

ContinuityPlus is an experimental prototype created for hackathon demonstration and educational purposes only. It uses synthetic patient data, does not provide medical advice, diagnosis, or treatment recommendations, and is not a substitute for professional clinical judgement.

---

## License

No `LICENSE` file is currently present in this repository. All rights remain with the project authors until an explicit license is added.
