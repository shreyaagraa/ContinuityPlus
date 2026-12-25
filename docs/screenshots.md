# Application Screenshots

This gallery documents the ContinuityPlus user interface.

---

## Clinical Continuity Dashboard

![ContinuityPlus Dashboard](images/dashboard.png)

**Overview:** An earlier version of the primary workspace (now at `/dashboard`), captured before the olive redesign, displaying active session metrics (Registered Patients, Recent Visits, Pending Follow-ups), Recent Patient Activity, Quick Workflows (Generate 30s Pre-Visit Brief, Ask the Patient Chart, Browse Patient Directory), sidebar navigation, and the synthetic-data documentation badge.

---

## Additional Views (Screenshots Pending Capture)

The following routes are implemented in `frontend/src/pages/` and can be captured from a running local instance:

- **Patient Directory** (`/patients`) — Searchable synthetic patient list and registration form.
- **Patient Profile** (`/patients/:patientId`) — Baseline demographics, medications, allergies, and chronological visit timeline.
- **Record Visit** (`/visits/new`) — Structured clinical visit documentation form.
- **Pre-Visit Brief** (`/briefs`) — Documented facts vs. missing/pending information briefing view.
- **Ask the Chart** (`/chat`) — Patient-isolated Q&A interface with memory source counts.
- **Follow-ups** (`/follow-ups`) — Cross-patient pending follow-up tracker.
