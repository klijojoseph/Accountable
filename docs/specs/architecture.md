# Architecture and data model

Part of the Accountable spec. The index is in `docs/spec.md`.

## Architecture

- **Frontend:** React and Vite, in TypeScript, in `frontend/`. React Router for pages, TanStack Query for server data, TanStack Table for the tables, dnd-kit for the pipeline board, Recharts for the charts, and React Hook Form with Zod for forms.
- **Backend:** FastAPI in `backend/`, with SQLAlchemy Core for queries (no raw SQL) and Pydantic for request bodies.
- **Auth:** Supabase Auth with email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the signed-in person from it.
- **Data:** Postgres on Supabase, through SQLAlchemy Core. The local mode and the tests use SQLite. Money is stored as whole cents. Dates are ISO dates, and date-times are local times.
- **Shared:** `shared/stages.json` holds the stage definitions.
- **Settings:** in `.env`: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. On Render they are entered in the dashboard.
- **Deployment:** one Render web service. See `docs/specs/deployment.md`.

### Data model

- **organizations:** name, website, industry, notes, created and updated times, created by and updated by.
- **contacts:** name, email, phone, job title, organization (optional; cleared when the organization is deleted), status, created by and updated by.
- **deals:** name, organization (optional), main contact (optional; cleared when the contact is deleted), stage, position within its stage, value in cents, probability, expected close date, actual close date, created by and updated by.
- **activities:** kind (`note`, `call`, `email` or `stage_change`), contact or deal (exactly one; deleted with it), description, occurred-at time, follow-up date, done flag, and for stage changes the from and to stages, created by and updated by.

"Created by" and "updated by" hold the signed-in person's email address, written when the record is created or changed. Records made before this change, such as the sample data, show "Sample data" (see `docs/specs/sample-data.md`).

