# ContinuityPlus – Patient Continuity Agent

**Every visit remembers.**

ContinuityPlus is an AI-powered clinical documentation continuity prototype built for **HackWithHyderabad 4.0**. It helps nurses and physicians review a patient's documented history before a follow-up visit. It generates a pre-visit brief in seconds, answers questions about the chart, tracks pending follow-ups, shows exactly what changed between two visits, keeps an attending doctor and care team for every patient, and prepares a printable prescription. Every AI answer shows the exact patient memories it was given. A landing page at `/` introduces it all, and **View demo** opens the app.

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
- [Why Hindsight?](#why-hindsight)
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
5. **Visible Memory:** Every brief and chart answer comes with a **memory trace**: the facts and observations Hindsight recalled, grouped by the profile or visit they came from. Patient profiles show which records are in memory, and the Dashboard shows the size of the memory bank.
6. **Follow-up Tracking:** Every pending or missing item from a visit becomes a trackable follow-up. Statuses are reflected across the Dashboard and patient profiles.
7. **Visit Comparison:** A side-by-side diff of any two visits shows what changed in medications, labs, measurements, pending items and notes. It describes changes and never makes clinical judgements.
8. **Prescriptions:** A visit's documented medicines pre-fill a printable prescription. The prescriber enters every dose and frequency; nothing is suggested.
9. **Doctors and Care Teams:** Each patient can have an attending doctor, and each visit records who attended it. Doctor profiles list their patients and the visits they attended, and every patient profile shows its care team.
10. **Search Everything:** One search box finds patients, doctors, visits, follow-ups and medicines, including medicines that only appear in visit notes.

---

## Key Features

### Clinical workflow

| Page | Route | What it does |
| :--- | :--- | :--- |
| **Landing Page** | `/` | A skimmable scrolling introduction: key points at a glance, how it works, a highlighted section on the memory layer (flow, six safeguards, an example memory trace), a task-by-task comparison with traditional hospital record systems, every feature (each card opens that page in the demo) plus the dashboard, activity log, themes and keyboard shortcuts, who it is for, and its safety limits. **View demo** in the header, the hero and the closing banner opens the app. Has its own light/dark toggle. |
| **Dashboard** | `/dashboard` | Counts of patients, documented visits and open follow-ups. Recent visits are listed newest first with a pending-items chip that opens the matching follow-ups. **Needs Attention** ranks patients by open items, and the **Patient Memory** card shows how many documents, facts and observations Hindsight holds. |
| **Patient Directory** | `/patients` | Rows show age, sex, conditions, medications, allergies (highlighted) and the attending doctor. Search by ID, name, medication, condition, allergy or attending doctor (`/patients?q=metformin` works too). Register new synthetic patients: the patient ID is assigned automatically and an attending doctor can be chosen. |
| **Patient Profile** | `/patients/:patientId` | Baseline profile in three aligned rows (date of birth, sex, phone; medications, allergies, conditions; attending doctor and baseline notes), with inline **Edit Profile** in the same layout. The attending doctor links to their profile and can be changed or removed. A **Care Team** card (the attending doctor first, then the doctors who attended this patient's visits), a **Patient Memory** panel listing which records are saved in Hindsight, and a chronological visit timeline. Resolved follow-ups are crossed out; each visit shows who attended it and can be compared with the previous one or turned into a prescription. `?visit=<visit_id>` opens a specific visit. |
| **Doctors** | `/doctors` | Directory of synthetic doctors with specialty, department, patients (and how many they are attending doctor for), visits, open follow-ups and last visit. Search by name, specialty or department, and register new doctors (the next free ID is suggested). |
| **Doctor Profile** | `/doctors/:doctorId` | Profile details with inline editing, counts, **Patients Treated** (patients they are attending doctor for, tagged "Attending", plus everyone they have seen, with visit span and open items) and **Visits Attended** (with prescription links). |
| **Record Visit** | `/visits/new` | Structured visit note: complaint, subjective history, family concerns, observations or vitals, medications, allergies, labs, plan, and pending items. Medications use a searchable picker. The **Attending Doctor** picker preselects the patient's attending doctor, otherwise the last doctor used on the device. The confirmation names the memory document the visit was saved as. |
| **Pre-Visit Brief** | `/briefs` | AI brief with a summary, documented facts, and missing or pending items, plus an expandable **memory trace**. **Print / Save as PDF** produces a one-page layout with pending items highlighted first. |
| **Ask the Chart** | `/chat` | Patient-scoped Q&A with quick-question chips, rendered tables and lists, memories recalled, source visit dates, and a memory trace per answer. Answers can be copied as plain text; the conversation can be cleared. |
| **Follow-ups** | `/follow-ups` | Every pending item across all patients, with the doctor who recorded it. Change one item, or select several and update them together. Filter by status (the summary cards filter too) and search by patient, doctor, item or visit ID. |
| **Compare Visits** | `/visits/compare` | Side-by-side diff of two visits. It covers medication changes (matched by drug name), lab updates, extracted measurements (BP, HR, weight, glucose, HbA1c, lipids and more, with deltas), pending items, and word-level note changes. |
| **Write Prescription** | `/prescriptions/new` | Pre-filled from a visit's documented medicines. The prescribing doctor defaults to the visit's attending doctor, or to the patient's attending doctor if the visit has none (or can be picked from the registered doctors, or typed), and their qualifications print under their name. The prescriber fills dose, frequency, duration and instructions. Prints as a one-page prescription marked as a synthetic specimen. |
| **Activity Log** | `/activity-log` | A history of registrations, profile edits, recorded visits, briefs, questions, follow-up updates and demo loads, kept across refreshes. Click any entry to see its details. |

### Usability

- **Search everything:** the header search (or `/`, or `⌘K` / `Ctrl K` from anywhere) finds patients, doctors, visits, follow-ups and medicines. Use the arrow keys and Enter to open a result.
- **Medicine picker:** type part of a name (`aml`) or a drug class (`statin`) to choose from about 130 common generic medicines with their usual strengths. Anything not on the list can still be typed in.
- **Warm, print-friendly design:** off-white and greige in light mode, charcoal in dark mode, olive accents, serif headings.
- **Demo data ready on startup:** the backend starts with 5 synthetic doctors, 6 synthetic patients and 12 visits already loaded. **Settings → Load Demo Data** restores them after a Reset and re-saves the patients and visits to Hindsight, with a progress bar. The open page refreshes automatically.
- **Light / Dark / System theme**, remembered between visits.
- **Searchable patient picker** on every patient-specific page, showing conditions, allergies and medication count.
- **Consistent patient labels**: every reference reads `P001 (Ramesh Kumar)`, alongside colour-coded initial avatars.
- **Relative dates** ("1 week ago") with exact dates, all in one format (`15 Oct 2026`).
- **Breadcrumbs, keyboard shortcuts**, and a **phone-friendly layout** with a collapsible sidebar. The ContinuityPlus logo at the top of the sidebar returns to the landing page.
- **Backend status** indicator, plus clear error banners whose Retry button retries the action that failed.

### Safety by design

- The AI prompts forbid diagnosis and treatment recommendations, and every AI output carries a disclaimer.
- Visit comparison uses neutral wording only. Arrows show direction, never "better" or "worse". A medication missing from a later visit is shown as "Not listed", never "stopped".
- Registration requires confirming the data is synthetic (`is_synthetic=True` is enforced by the API).

---

## Two-Minute Demo

1. Open the site and click **View demo** on the landing page to enter the app. Demo data is already loaded when the backend starts. *First run with a new Hindsight bank only:* open **Settings** (bottom of the sidebar) and click **Load Demo Data** once (30–45 seconds), so briefs and Ask the Chart have memories to read.
2. **Dashboard:** recent visits, open follow-ups and patient avatars appear.
3. **Patient Directory → P003 (Vikram Patel) → Compare Visits.**
   - Medications: amlodipine 5mg → 10mg is shown as a change.
   - Labs: the lipid panel result has arrived.
   - Measurements: BP 148/92 → 136/86 (−12 / −6).
4. **Generate Brief** for P003. Documented facts and pending items (serum creatinine result, cardiology referral) appear in a few seconds. Open **Memory trace** to see exactly what Hindsight recalled, then click **Print / Save as PDF**.
5. **Ask the Chart** for P003: *"What follow-up is still pending?"*, then **Show the memories behind this answer**.
6. **Follow-ups:** search "creatinine" and mark it **Completed**. The Dashboard count and P003's timeline update to match.
7. **P003's profile → Visit 2 → Write prescription:** the medicines and the prescribing doctor (Dr. Nandini Iyer) are pre-filled; add doses, then print.
8. **Doctors → Dr. Nandini Iyer:** her patients (P001 and P003, tagged "Attending") and the visits she attended. Then press `/` and search "amlodipine" to see one search across patients, visits and medicines.

---

## Application Workflow

1. **Register a Synthetic Patient** in **Patient Directory** (the ID is assigned automatically; optionally choose an attending doctor), or load the demo data from Settings.
2. **Record Clinical Visits** in **Record Visit**. Document complaints, medication experiences, family concerns, observations, plan, and pending items.
3. **Memory Retention:** each record is saved to Hindsight Cloud, tagged to that patient only.
4. **Review the Patient Profile** and its visit timeline, and edit baseline details if needed.
5. **Compare Visits** to see exactly what changed between any two visits.
6. **Generate a Pre-Visit Brief** and print or save it as a PDF. Check its memory trace to see what it was based on.
7. **Ask the Chart** targeted questions, for example *"What medication experience was documented?"*.
8. **Manage Follow-ups**: close items one at a time or in bulk, and the whole app reflects the change.
9. **Write a Prescription** from any visit that documented medicines, and print it.

---

## Technology Stack

### Frontend (`frontend/`)
- **Framework:** React 19 with Vite 8
- **Routing:** React Router 7
- **Styling:** Tailwind CSS 4 (class-based dark mode, custom olive / greige / ink palette in `src/index.css`)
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

More detail: [docs/architecture.md](docs/architecture.md) and [docs/workflow.md](docs/workflow.md).

```mermaid
flowchart LR
    User["Clinician / Nurse Browser"] --> UI["React + Vite Frontend"]
    UI -->|"REST / JSON"| API["FastAPI Backend"]
    API -->|"Session store"| MemStore["Patients, Doctors, Visits, Follow-up Statuses (in memory)"]
    API -->|"aretain / arecall (tags_match=all_strict)"| Hindsight["Hindsight Cloud"]
    API -->|"AsyncGroq chat completions"| Groq["Groq API"]
```

- **Frontend:** a shared Axios instance in `src/services/api.js`, configured via `VITE_API_BASE_URL`. Theme and Activity Log live in React contexts saved in `localStorage`. Visit comparison runs entirely in the browser (`src/utils/visitDiff.js`), and so does the prescription page.
- **Memory transparency:** brief and chat responses return the recalled memories (`memories`: text, fact or observation, source profile or visit, date). The frontend renders them as a memory trace, so what the model saw is always inspectable.
- **Backend:** routes validate payloads with Pydantic schemas and delegate external calls to `HindsightService` and `GroqService`.
- **Per-Patient Isolation:**
  - Every save attaches the tag `patient:{patient_id}` and matching metadata.
  - Every recall filters on that tag with `tags_match="all_strict"`.
  - Results are then double-checked against the returned tags and metadata.
- **Doctors:** doctor profiles are session data, like patients and visits, and are never written to Hindsight (its bank holds patient memory only). Each visit and patient profile stores the doctor's ID and name as registered at the time. A doctor's patients are those they are attending doctor for plus those whose visits they attended. When a profile has an attending doctor, its memory text gains `Attending Doctor: Dr. Name, Specialty`; when a visit has a doctor, its memory text gains one line, `Attending Clinician: Dr. Name, Specialty`, so Ask the Chart can answer who saw the patient. Visits without a doctor get no such line, so briefs don't report it as missing.
- **Patient IDs:** the server assigns them (P007, P008, ...), one past the highest ID used either in the session or in Hindsight memory. Memory outlives the in-memory session, so an ID from an earlier session is never handed to a new patient, who would otherwise inherit someone else's history. Gaps are never refilled. Registrations are serialised so two at once can't take the same ID, and if Hindsight can't be reached, registration fails instead of guessing.
- **Memory Hygiene:**
  - Patient profiles are saved without a date (`timestamp="unset"`), so they are never mistaken for a visit.
  - Re-saving a profile or visit replaces the previous copy (`update_mode="replace"`) instead of duplicating it.

---

## Why Hindsight?

- **Cross-visit retention:** profiles and visit notes are kept as long-term memories, so context isn't re-assembled by hand before each appointment.
- **Targeted recall:** a brief or chart question recalls only the relevant memories for that one patient, instead of putting every raw record into a prompt.
- **Clear boundary:** Hindsight complements structured patient and visit records; it does not replace them. Neither Hindsight nor Groq guarantees clinical correctness, so outputs are documentation aids only.

---

## Project Structure

```text
ContinuityPlus/
├── vercel.json                    # Vercel multi-service deployment (frontend + backend)
├── CONTRIBUTING.md
├── docs/                          # Architecture, workflow and screenshots
├── backend/
│   ├── app/
│   │   ├── config.py              # Settings loaded from .env
│   │   ├── doctor_store.py        # In-memory doctor registry shared by several routes
│   │   ├── main.py                # FastAPI app, CORS, routers, /health
│   │   ├── routes/
│   │   │   ├── briefs.py          # POST /briefs
│   │   │   ├── chat.py            # POST /chat
│   │   │   ├── demo.py            # Demo data load / reset (patients, visits, doctors)
│   │   │   ├── doctors.py         # Register, list, view and edit doctors
│   │   │   ├── followups.py       # Follow-up list and status updates
│   │   │   ├── memory.py          # Memory bank stats and per-patient memory documents
│   │   │   ├── patients.py        # Register, list, get, edit patients
│   │   │   ├── search.py          # One search across every record
│   │   │   └── visits.py          # Record and list visits
│   │   ├── schemas/               # Pydantic models (brief, doctor, followup, memory,
│   │   │                          # patient, search, visit)
│   │   └── services/
│   │       ├── groq_service.py
│   │       └── hindsight_service.py
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── public/favicon.svg
    ├── src/
    │   ├── components/            # Layout, Breadcrumbs, PatientSelector, PatientAvatar,
    │   │                          # MedicationInput, MemoryTrace, MemoryBankCard,
    │   │                          # PatientMemoryPanel, GlobalSearch, MarkdownText,
    │   │                          # SafetyNotice, BackendErrorBanner
    │   ├── contexts/              # ThemeContext, ActivityLogContext
    │   ├── data/                  # Medicine list for the picker, specialty suggestions
    │   ├── pages/                 # Landing, Dashboard, Directory, Profile, Record Visit, Brief,
    │   │                          # Ask the Chart, Follow-ups, Compare Visits,
    │   │                          # Prescription, Doctors, Doctor Profile, Activity Log
    │   ├── services/              # API clients (patients, visits, briefs, chat,
    │   │                          # doctors, follow-ups, memory, search, demo)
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

Open `http://localhost:5173` for the landing page, then click **View demo** (or go straight to `http://localhost:5173/dashboard`). The demo patients are already there. If your Hindsight bank is new, click **Settings → Load Demo Data** once so their memories are saved.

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
| `SEED_DEMO_DATA` | No | Start with the 5 demo doctors, 6 demo patients and 12 visits in the session (no Hindsight writes) | `true` (default) |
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
| `POST` | `/patients` | Register a synthetic patient; the server assigns `patient_id` | `full_name`, optional `attending_doctor_id`, `date_of_birth`, `sex`, `phone`, `allergies`, `medications`, `conditions`, `notes`, `is_synthetic: true` | `201` with `patient` (including its new `patient_id` and `attending_doctor_name`), `hindsight_retained`, `message`; `422` if the doctor isn't registered |
| `GET` | `/patients/next-id` | Preview the ID the next registration will receive | – | `patient_id` |
| `GET` | `/patients` | List session patients | – | `patients`, `count` |
| `GET` | `/patients/{patient_id}` | Get a patient profile | Path: `patient_id` | Patient record, or `404` if not in session |
| `PATCH` | `/patients/{patient_id}` | Edit a profile (ID and name are fixed) | Any of `date_of_birth`, `sex`, `phone`, `allergies`, `medications`, `conditions`, `notes`, `attending_doctor_id` (`""` removes it) | Updated `patient`; memory copy is replaced; `422` if the doctor isn't registered |
| `POST` | `/doctors` | Register a synthetic doctor | `doctor_id`, `full_name`, `specialty`, optional `department`, `qualifications`, `registration_number`, `phone`, `email`, `notes`, `is_synthetic: true` | `201` with `doctor`, `message`; `409` if the ID is taken |
| `GET` | `/doctors` | List doctors with counts | – | `doctors` (each with `patient_count`, `attending_count`, `visit_count`, `open_follow_ups`, `last_visit_date`), `count` |
| `GET` | `/doctors/{doctor_id}` | A doctor's profile | Path: `doctor_id` | `doctor`, `patients` (those they attend, flagged `is_attending`, plus those they have seen, with visit span and open items), `visits` (attended, newest first); `404` if unknown |
| `PATCH` | `/doctors/{doctor_id}` | Edit a doctor (ID and name are fixed) | Any of `specialty`, `department`, `qualifications`, `registration_number`, `phone`, `email`, `notes`; an empty string clears a field | Updated `doctor` |
| `GET` | `/search` | Search every record | `q` (required), optional `limit` per kind (default 6) | `results` grouped as patients, doctors, visits, follow-ups, medicines, plus `totals` per kind |
| `POST` | `/visits` | Record a visit | `patient_id`, `chief_complaint`, optional `doctor_id`, `visit_date`, `visit_type`, `subjective_notes`, `objective_notes`, `medications_reviewed`, `allergies_reviewed`, `labs_or_tests`, `documented_plan`, `missing_information` | `201` with `visit` (including `doctor_name`), `hindsight_retained`, `message`; `422` if `doctor_id` isn't registered |
| `GET` | `/visits/{patient_id}` | List a patient's visits | Path: `patient_id` | `patient_id`, `visits`, `count` |
| `POST` | `/briefs` | Generate a pre-visit brief | `patient_id`, optional `focus` | `summary`, `documented_facts`, `missing_information`, `sources_count`, `memories`, `generated_at`, `disclaimer` |
| `POST` | `/chat` | Ask the chart | `patient_id`, `question` | `answer`, `sources_count`, `source_visits`, `memories`, `disclaimer` |
| `GET` | `/memory/stats` | Size and freshness of the memory bank | – | `documents`, `memories`, `facts`, `observations`, `links`, `last_write_at`, `pending_operations` |
| `GET` | `/memory/patients/{patient_id}` | A patient's memory documents | Path: `patient_id` | `documents` (profile first) with memory counts and update times; `422` for an invalid ID |
| `GET` | `/follow-ups` | All pending/missing items | – | `items` with `item_id`, patient, visit, doctor, `description`, `status` |
| `PATCH` | `/follow-ups/{item_id}` | Update a follow-up status | `status`: `pending` \| `completed` \| `not_applicable` | Updated item |
| `POST` | `/demo/load` | Restore the demo patients and visits, and re-save them to Hindsight | – | Counts and `hindsight_retained`. Safe to repeat: saves replace earlier copies |
| `POST` | `/demo/reset` | Clear session patients, visits, doctors and follow-up statuses | – | `message` (Hindsight memories are kept) |

---

## Keyboard Shortcuts

Available anywhere outside a text field:

| Key | Action |
| :--- | :--- |
| `/` | Search everything |
| `⌘K` / `Ctrl K` | Search everything, even from inside a text field |
| `D` | Doctors |
| `N` | Record Visit |
| `B` | Pre-Visit Brief |
| `C` | Ask the Chart |
| `F` | Follow-ups |
| `?` | Show / hide the shortcut panel |

---

## Screenshots

See [docs/screenshots.md](docs/screenshots.md). The dashboard image there predates the current design. Suggested new captures:

- Landing page (hero and the memory section)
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
2. **Long-Term Memory Outlives Sessions:** anything saved to Hindsight stays there after **Reset** or a restart, so briefs and chat keep remembering it. Avoid recording throwaway test visits for the demo patients. For the same reason, a registered patient's ID stays used: the next patient gets the following ID even after a restart.
3. **Browser-Local Activity Log:** the Activity Log is stored in the browser's `localStorage`. It is per device and is not a server-side audit trail.
4. **No Database or Authentication:** PostgreSQL persistence and clinician login are not implemented.
5. **Doctors Are Session Data:** demo doctors come back on every start, but doctors registered by hand are lost when the backend restarts, like other session data. The demo patients and visits only carry their doctors in Hindsight memory after **Settings → Load Demo Data** re-saves them. There are no logins, so a doctor profile is a record, not an account.
6. **Prescriptions Are Print-Only:** prescriptions are not stored and are not sent to any pharmacy. The medicine list is a short curated list of common generics, not a drug formulary, and has no interaction or dose checking.
7. **No Automated Tests:** the production build and lint are verified, but there are no backend `pytest` or browser E2E suites yet.

---

## Future Enhancements

*Planned (not yet implemented):*

- **Persistent Storage:** PostgreSQL with async SQLAlchemy and Alembic migrations, including saved prescriptions.
- **Care Team:** doctor logins, clinic schedules and referrals between doctors.
- **Pharmacy and Scheduling:** pharmacy hand-off for prescriptions, surgeon and nurse roles, and scheduled procedures.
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

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full guidelines. In short:

1. Create a feature branch from `main`.
2. Never commit `backend/.env`, API keys, or real patient data.
3. Before opening a pull request, run `npm run build` and `npm run lint` in `frontend/`, and confirm the backend starts cleanly.

---

## Disclaimer

ContinuityPlus is an experimental prototype created for hackathon demonstration and educational purposes only. It uses synthetic patient data, does not provide medical advice, diagnosis, or treatment recommendations, and is not a substitute for professional clinical judgement.

---

## License

No `LICENSE` file is currently present in this repository. All rights remain with the project authors until an explicit license is added.
