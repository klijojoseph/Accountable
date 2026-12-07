# Deployment

Part of the Accountable spec. The index is in `docs/spec.md`.

## Render

- The app deploys to Render's free plan as one web service. FastAPI serves the built frontend and the API from the same address, which is the onrender.com address Render gives the service.
- Migrations run when the service starts.
- A `render.yaml` at the root describes the service. The Supabase settings (`DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`) are entered in Render's dashboard. They are not written in the file. The frontend build reads the same values as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (`frontend/vite.config.ts` also accepts the plain names), and the running server reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Set them once in Render, so they must not differ.
- The deployed app must refuse to start when those settings are missing. It never runs in local mode (see `docs/specs/running.md`).
- Render checks `GET /api/health` to decide that the service is up.
- On the free plan, Render stops the service after a quiet spell, so the first request after it is slow.

## Checking it on this computer

The built app runs on this computer the way Render runs it, with the settings from `.env`, signed in against Supabase. Build the frontend and start the server with the same commands `render.yaml` gives.
