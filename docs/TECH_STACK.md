This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, or in a local SQLite file in local mode, using SQLAlchemy Core with no raw SQL. It fills an empty database with the sample data on first start. Schema changes are Alembic migrations in `backend/migrations/`, and the app runs them when it starts.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The libraries for the MVP:

| Need | Library |
| --- | --- |
| Tables (search, sort) | TanStack Table |
| Board drag and drop, with keyboard support | dnd-kit |
| Charts | Recharts |
| Routing | React Router |
| Server state | TanStack Query |
| Forms | React Hook Form with Zod |
| Sign-in in the browser | Supabase's JavaScript client (`@supabase/supabase-js`) |
| Checking the sign-in token on the backend | PyJWT, with Supabase's public keys (JWKS) |
| Postgres driver | psycopg (version 3) |
| Migrations | Alembic |

Search and sort run in the browser. The backend serves plain lists.

The app reaches the internet only for Supabase, the sign-in and the database. It loads nothing else at run time. The fonts from `docs/BRAND.md` (Instrument Sans, Instrument Serif and JetBrains Mono) are self-hosted in the frontend build.

Prerequisites, installed once: Node.js (the current LTS) and uv. uv installs Python 3.12 itself, so Python does not need installing separately. `docs/STATUS.md` gives one install line per system for Mac, Linux and Windows.

Supabase provides sign-in (email and password) and the Postgres database. The browser holds only the publishable key, and the backend checks each request's token against Supabase's public keys. Without the Supabase settings in `.env`, the app runs in local mode, with SQLite and no sign-in. The app is deployed to Render as one web service (`render.yaml`).

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the local SQLite database to the sample data. It refuses to run against Supabase.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data. The end-to-end tests sign in with a key pair they make for themselves, and they never reach Supabase.
