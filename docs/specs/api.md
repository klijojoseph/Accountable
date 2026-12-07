# API

Part of the Accountable spec. The index is in `docs/spec.md`.

### API

All routes are under `/api`. Lists return arrays. The frontend does search and sort on those arrays.

Every route needs a valid Supabase token in the `Authorization: Bearer` header. A missing or invalid token returns HTTP 401 with the code `unauthenticated`. The backend takes the signed-in person from the token, never from the request. The one exception is `GET /api/health`, which returns only a status and no data.

- `GET /api/health`
- `GET /api/me`: the signed-in person's email address, for the user menu.
- `GET /api/search?q=`: organizations, contacts and deals whose names contain the text, ignoring case, up to five of each (see `docs/specs/search.md`).
- Organizations: `GET` (list, with contact and deal counts), `POST`, `GET /{id}` (with its contacts and deals), `PATCH /{id}`, `GET /{id}/impact`, `DELETE /{id}`.
- Contacts: `GET ?status=`, `POST`, `GET /{id}` (with its deals), `PATCH /{id}`, `GET /{id}/impact`, `DELETE /{id}`, `GET /{id}/timeline`.
- Deals: `GET`, `POST`, `GET /{id}`, `PATCH /{id}`, `POST /{id}/move` with `{ stage, position }`, `GET /{id}/impact`, `DELETE /{id}`, `GET /{id}/timeline`.
- Pipeline: `GET /api/pipeline` returns the six columns with their deals and totals, and the open totals.
- Activities: `POST`, `PATCH /{id}`, `DELETE /{id}`. Stage changes are refused with a 409 `read_only` error.
- Dashboard: `GET /api/dashboard` returns the figure tiles, won by month, the funnel, the follow-ups and recent activity.

Errors use one shape: `{ "error": { "code", "message" } }`. Validation errors return HTTP 422, with a `fields` map of messages by field name.

Each move runs in one transaction. It renumbers the source and target columns, applies the stage rules, and writes the stage-change entry.

