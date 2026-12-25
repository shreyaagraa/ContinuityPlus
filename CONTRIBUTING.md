# Contributing to ContinuityPlus

Thank you for your interest in contributing to **ContinuityPlus**.

## Guidelines

1. **Synthetic Data Only:** Never commit real patient data, Protected Health Information (PHI), or personally identifiable clinical records.
2. **No Secrets:** Never commit `.env` files, API keys (`GROQ_API_KEY`, `HINDSIGHT_API_KEY`), or credentials.
3. **Preserve Safety Boundaries:** All AI prompts and UI copy must maintain the non-diagnostic, documentation-only scope of ContinuityPlus.

## Development Workflow

1. Fork the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Make focused changes in `backend/` or `frontend/`.
3. Verify the frontend builds and lints cleanly before opening a pull request:
   ```bash
   cd frontend
   npm run build
   npm run lint
   ```
4. Verify the backend starts cleanly:
   ```bash
   cd backend
   uvicorn app.main:app --reload
   ```
5. Open a Pull Request describing the change, how it was tested, and any relevant screenshots.

## Reporting Bugs & Proposing Features

- **Bug Reports:** Include steps to reproduce, expected vs. actual behavior, and relevant backend/frontend console errors (with secrets redacted).
- **Feature Proposals:** Describe the clinical documentation workflow problem being solved and whether the change affects API schemas or Hindsight memory tagging.
