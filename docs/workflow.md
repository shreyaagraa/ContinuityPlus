# Clinical Continuity Workflow

This document details the end-to-end data flow in ContinuityPlus from synthetic patient registration through pre-visit briefing and chart querying.

---

## Workflow Overview

```mermaid
flowchart TD
    A["Patient Registration (POST /patients)"] --> B["Server-Assigned Patient ID"]
    B --> C["Clinical Visit Documentation (POST /visits)"]
    C --> D["Structured Session Visit Record"]
    C --> E["Hindsight Cloud Retain (aretain + tag patient:ID)"]
    D --> F["Patient Profile Timeline & Follow-ups"]
    E --> G["Patient-Specific Recall (arecall + tags_match=all_strict)"]
    G --> H["Groq Documentation Synthesis (temperature=0.1)"]
    H --> I["Pre-Visit Brief (POST /briefs)"]
    H --> J["Ask the Chart (POST /chat)"]
    I --> K["Healthcare Provider Review"]
    J --> K
    K --> L["New Clinical Visit"]
    L --> C
```

---

## Step-by-Step Walkthrough

### 1. Synthetic Patient Registration
- **UI**: **Patient Directory** (`/patients`) or **Dashboard** (`/dashboard`) → **Register Patient**.
- **API**: `POST /patients`
- **Behavior**:
  1. Enforces `is_synthetic: true`, checks the optional attending doctor is registered, and assigns the next `patient_id`, one past the highest used in the session or in Hindsight, so an ID is never reused.
  2. Stores `PatientRecord` in `_PATIENTS_STORE[patient_id]`.
  3. Formats a structured baseline summary (name, DOB, sex, attending doctor if set, allergies, medications, conditions, notes) and calls `HindsightService.retain_patient_record(...)` with `tags=[f"patient:{patient_id}"]` and `document_id=f"patient:{patient_id}:profile"`.

### 2. Clinical Visit Documentation
- **UI**: **Record Visit** (`/visits/new`)
- **API**: `POST /visits`
- **Behavior**:
  1. Captures the attending doctor (`doctor_id`), `visit_date`, `visit_type`, `chief_complaint`, `subjective_notes` (including any family concerns), `objective_notes`, `medications_reviewed`, `allergies_reviewed`, `labs_or_tests`, `documented_plan`, and `missing_information`.
  2. Generates a unique `visit_id` (`vis_<hex>`) and appends `VisitRecord` to `_VISITS_STORE[patient_id]`.
  3. Calls `HindsightService.retain_visit_note(...)` with `tags=[f"patient:{patient_id}"]`, `document_id=f"visit:{patient_id}:{visit_id}"`, and `metadata={"patient_id": patient_id, "visit_id": visit_id, "record_type": "visit_note"}`.

### 3. Longitudinal Review & Follow-Up Tracking
- **Patient Profile (`/patients/:patientId`)**: Fetches `GET /patients/{patient_id}` and `GET /visits/{patient_id}` to render a chronological timeline of visits.
- **Visit Comparison (`/visits/compare`)**: Compares documented fields between two visits for the same patient using `src/utils/visitDiff.js`.
- **Follow-ups (`/follow-ups`)**: Aggregates `missing_information` items across visits via `GET /follow-ups` and supports status updates (`pending`, `completed`, `not_applicable`) via `PATCH /follow-ups/{item_id}`.

### 4. Pre-Visit Continuity Brief
- **UI**: **Pre-Visit Brief** (`/briefs`)
- **API**: `POST /briefs`
- **Behavior**:
  1. Recalls memories via `HindsightService.recall_patient_memories(patient_id, query)` using `tags=[f"patient:{patient_id}"]` and `tags_match="all_strict"`.
  2. Applies secondary filtering on returned `tags` and `metadata["patient_id"]`.
  3. Passes recalled memories to `GroqService.generate_continuity_brief(...)` requesting JSON with `summary`, `documented_facts`, and `missing_information`.
  4. Returns `BriefResponse` with `sources_count`, the recalled `memories` (shown as the memory trace), `generated_at`, and the non-diagnostic `disclaimer`.

### 5. Ask the Chart
- **UI**: **Ask the Chart** (`/chat`)
- **API**: `POST /chat`
- **Behavior**:
  1. Recalls patient-scoped memories from Hindsight Cloud using the user's question as the query.
  2. Passes recalled memories to `GroqService.answer_patient_question(...)`.
  3. Returns `ChatResponse` with `answer`, `sources_count`, `source_visits`, `memories`, and `disclaimer`. If no memories exist for `patient_id`, returns `"Not documented: No documented records were found in memory for synthetic patient '{patient_id}'."`.

### 6. Demo Dataset Loading (Optional)
- **UI**: Sidebar Settings → **Load Demo Data** / **Reset Demo Data**
- **API**: `POST /demo/load` and `POST /demo/reset`
- **Behavior**: The demo data is already in the session at startup. Loading restores 5 synthetic doctors, 6 patients (`P001`–`P006`) and 12 clinical visits, and retains the patients and visits in Hindsight Cloud for immediate demonstration.
