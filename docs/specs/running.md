# Running it

Part of the Accountable spec. The index is in `docs/spec.md`.

## Running it

- `npm install` once, after the prerequisites in `docs/STATUS.md` (Node.js and uv).
- The settings live in `.env`, which is git-ignored: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The backend, the seed and the frontend build all read them from that file. A setting already in the environment wins over the file. With all three set, the app uses the Supabase Postgres database and asks for sign-in.
- Without the settings, the app runs in local mode. It uses the local SQLite file, asks for no sign-in and prints a warning that it is running in local mode. The deployed app must never run in local mode (see `docs/specs/deployment.md`).
- `npm run dev` starts the backend and the frontend together and prints the address to open (http://localhost:5173). It opens nothing else.
- `npm run seed` deletes the local SQLite database and recreates it with sample data. It refuses to run while the app holds the database, and says so. It refuses to run when `DATABASE_URL` points at Supabase, so it can never erase the team's shared records.
- `npm test` runs the backend tests (pytest), frontend tests (Vitest) and end-to-end tests (Playwright, with installed Chrome). It needs no internet connection and no Supabase settings. The end-to-end tests use their own database file, and they sign in without a real password and never reach Supabase.
- `npm run check` needs no internet connection and no Supabase settings, with or without `.env`.
- The app needs an internet connection to sign in and to reach Supabase. It loads its fonts from the build, not from the web.
- In local mode, data is stored in one SQLite file, `data/accountable.db`, which is git-ignored. Setting `ACCOUNTABLE_DB` points the app at another file.
- On first start, an empty database is loaded with sample data. This applies to Supabase too.
- The database schema is brought up to date each time the app starts, in local mode and on Supabase, using the migrations in `backend/migrations/`. A local database made before sign-in existed is upgraded in place, and its records keep no "created by" or "updated by" value, so they show "Sample data".
