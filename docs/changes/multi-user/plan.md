# Plan: sign-in, search and a user menu

This is how we build `intent.md`. The area files in `docs/specs/` already describe the result, so the build changes code and tests. Where the build shows a spec line is wrong, fix the spec in the same change and say so in `docs/STATUS.md`.

## Files that change

### Decisions

- **Token check:** the backend verifies the Supabase token itself against the project's public keys (JWKS), with PyJWT. It reads `issuer`, `audience` and `expiry` from the token. It does not call Supabase on each request, because a network call per request would slow every API call and would need stubbing in tests.
- **New dependencies:** `psycopg[binary]` (the Postgres driver SQLAlchemy needs), `alembic` (migrations, as `docs/STANDARDS.md` item 21 asks), `PyJWT[crypto]` (token check) and `@supabase/supabase-js` (sign-in and session in the browser). Hand-rolled token checking and hand-rolled auth were rejected, as `docs/TECH_STACK.md` prefers libraries.
- **Config reaches the browser at build time:** the frontend reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Render sets them at build time, and the backend reads the same values at run time. `GET /api/health` stays the only unauthenticated route.
- **Local mode:** with no Supabase settings, the backend and the frontend skip sign-in, as `docs/specs/running.md` says.
- **Migrations replace `create_all` at start-up:** local and Supabase runs both call Alembic.

### Rule for the parts

Each part owns the files listed under it. Within a phase, no file belongs to two parts, so the parts of one phase can be built by different agents at the same time. A file that appears in two phases is changed in the earlier phase first.

### Phase 1: sign-in and the database

**Part 1A: Database and migrations (backend)**

- `backend/app/db.py`: one engine for SQLite (local and tests) or Postgres (from `DATABASE_URL`). Adds `created_by` and `updated_by` (text, the email address) to `organizations`, `contacts`, `deals` and `activities`.
- `backend/app/seed.py`: refuses to run when `DATABASE_URL` points at Postgres. Sample rows keep `created_by` empty, so they show "Sample data".
- `backend/alembic.ini` (new), `backend/migrations/env.py` (new), `backend/migrations/versions/0001_schema.py` (new: the schema as it is today), `backend/migrations/versions/0002_who_added_and_changed.py` (new).
- `pyproject.toml` and `uv.lock`: add `psycopg[binary]`, `alembic` and `PyJWT[crypto]`. Only this part edits dependency files in phase 1 on the backend.
- `backend/tests/test_schema.py` (new): the migrations produce the same tables as the models, and the seed guard refuses Postgres.

**Part 1B: Sign-in on the API (backend)**

- `backend/app/settings.py` (new): reads and checks `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Chooses local mode when all three are missing. Refuses to start when `RENDER` is set and any of them is missing. Refuses the test key when `DATABASE_URL` or `RENDER` is set.
- `backend/app/auth.py` (new): checks the bearer token against the Supabase keys, with a short list of allowed algorithms, and returns `CurrentUser(email)`. It fetches the keys once, caches them, and refetches only when a token names a key id it does not know. In local mode it returns a fixed local user. Any failure returns HTTP 401 `unauthenticated`, with no detail.
- `backend/app/routes/me.py` (new): `GET /api/me`.
- `backend/app/routes/common.py`: adds the `CurrentUser` dependency next to `DbConn` and `Today`.
- `backend/app/main.py`: every router except health requires `CurrentUser`. Includes the `me` router.
- `backend/tests/conftest.py`: creates a test RSA key once per session and signs test tokens with it. The `client` fixture sends a valid token by default, so the existing API tests change only through this file.
- `backend/tests/test_auth.py` (new): every route except health refuses a missing token, a bad signature, an expired token, the wrong audience or issuer, and `alg: none`. `GET /api/me` returns the email in the token.
- `backend/tests/test_settings.py` (new): local mode with no settings, refusal on `RENDER` with a setting missing, and refusal of the test key when `DATABASE_URL` or `RENDER` is set.

Depends on 1A for `PyJWT`, which 1A adds to `pyproject.toml`.

**Part 1C: Who added and who changed (backend)**

- `backend/app/schemas.py`: `created_by` and `updated_by` in the record responses.
- `backend/app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`: set `created_by` and `updated_by` from `CurrentUser` on each create and change. The request body cannot set them.
- `backend/app/deals.py`: a stage move sets `updated_by` on the deal, and the stage-change entry it writes sets `created_by`.
- `backend/tests/test_audit.py` (new): each record kind shows who added it and who last changed it, and a body that names someone else is ignored.

Depends on 1A (columns) and 1B (`CurrentUser`).

**Part 1D: Sign-in screen (frontend)**

- `frontend/package.json` and the lock file for the frontend: add `@supabase/supabase-js`. Only this part edits them in phase 1.
- `frontend/src/auth/supabase.ts` (new): the client, built from the `VITE_` values. It is empty in local mode.
- `frontend/src/auth/AuthGate.tsx` (new) and `AuthGate.test.tsx`: shows the sign-in screen when there is no session, and skips the check in local mode.
- `frontend/src/auth/SignInScreen.tsx` (new) and `SignInScreen.test.tsx`: an Email field, a Password field, a "Sign in" button, and "Email or password is not right." on a wrong sign-in. Uses React Hook Form with Zod.
- `frontend/src/main.tsx`: wraps `App` in `AuthGate`.
- `frontend/src/api.ts` and `api.test.ts`: sends the session's token as `Authorization: Bearer`. A 401 signs the person out.

`frontend/src/testing/harness.tsx` does not change in this phase, because the gate sits outside `App`.

Depends on nothing in the backend. It can start with 1A.

**Part 1E: Sign-in in the end-to-end tests**

- `playwright.config.ts`: starts the backend with a test key and no Supabase settings, and builds the frontend with a placeholder Supabase address.
- `e2e/global-setup.ts` (new): creates the test key pair and writes the private half to `data/e2e-auth.json`, which is git-ignored.
- `e2e/fixtures.ts`: the shared `test` signs in with a session that the fixture makes from the test key, so each test starts signed in. It stops every request to the placeholder address, so a test that reaches Supabase fails.
- `e2e/sign-in.spec.ts` (new): signed out shows only the sign-in screen, a wrong password shows the message (the token request is answered by a stub on the placeholder address), a right one opens the Dashboard, and the session holds after a reload.
- `.gitignore`: `data/e2e-auth.json`, if `data/` does not already cover it.

Depends on 1D for the screen and on 1B for the backend it signs in against.

### Phase 2: top-bar search

**Part 2A: Search (backend)**

- `backend/app/search.py` (new): finds organizations, contacts and deals whose name contains the text. Compares `lower(name)` with the lower-cased text, escapes `%`, `_` and `\` so they match as plain characters, and returns up to five of each, ordered by name. Uses SQLAlchemy Core only.
- `backend/app/routes/search.py` (new): `GET /api/search?q=`. An empty `q` returns empty groups. A `q` over the length limit returns HTTP 422.
- `backend/app/main.py`: includes the search router.
- `backend/tests/test_search.py` (new): matches part of a name in any case, treats `%` and `_` as plain text, returns at most five per group, gives each result its detail line, and needs a token.

**Part 2B: Top-bar search (frontend)**

- `frontend/src/search.ts` (new): the request and its types. Uses `api.ts`.
- `frontend/src/components/TopSearch.tsx` (new) and `TopSearch.test.tsx`: results appear as the person types, grouped under Organizations, Contacts and Deals. Arrow keys move through the results, Enter opens the first one, and "No matches for" shows when nothing matches.
- `frontend/src/components/Layout.tsx`: places `TopSearch` in the top bar.
- `frontend/src/index.css`: the search styles, using design tokens only.

**Part 2C: Search in the end-to-end tests**

- `e2e/search.spec.ts` (new): search by mouse and by keyboard, a click opens the record, and an empty result shows the message. `e2e/records.spec.ts` does not change, because table search runs in the browser and is unchanged.

Parts 2A, 2B and 2C use the API as the spec describes it, so they start together once phase 1 passes its gate.

### Phase 3: user menu

**Part 3A: User menu (frontend)**

- `frontend/src/components/UserMenu.tsx` (new) and `UserMenu.test.tsx`: the initials button, the email at the top, the Light, Dark and System choice with the current one marked, and Sign out. Closes on a click outside or on Escape.
- `frontend/src/components/ThemeToggle.tsx` and `ThemeToggle.test.tsx`: deleted.
- `frontend/src/components/Layout.tsx`: replaces `ThemeToggle` with `UserMenu`.
- `frontend/src/theme.ts` and `theme.test.ts`: the choice is `light`, `dark` or `system`. System reads `prefers-color-scheme` and follows changes to it. The storage key does not change.
- `frontend/index.html`: the script that runs before the app loads also handles `system`.
- `frontend/src/index.css`: the menu styles, using design tokens only. Removes the toggle styles.
- `frontend/src/testing/harness.tsx`: answers `GET /api/me` by default, so the existing page tests keep working with the menu in the layout.

**Part 3B: User menu in the end-to-end tests**

- `e2e/theme.spec.ts`: changed to use the menu. Tests System following the device with `emulateMedia`, and the choice remembered after a reload.
- `e2e/user-menu.spec.ts` (new): the initials and the email, Sign out returns to the sign-in screen, and the menu closes on Escape and on a click outside.

Depends on 2B's `Layout` change. Parts 3A and 3B start after the phase 2 gate.

### Phase 4: deploy, harness and docs

**Part 4A: Deploy (backend and build)**

- `render.yaml` (new): one Python web service. The build installs the Python packages and builds the frontend. The start command runs `alembic upgrade head` and then starts uvicorn. The Supabase settings are entered in Render, not in the file.
- `backend/app/static.py` (new): serves the built frontend, and sends any path that is not `/api/...` to `index.html`. Unknown `/api` paths keep their JSON 404.
- `backend/app/main.py`: mounts the static files last.
- `backend/tests/test_static.py` (new): the root and a deep link return the page, and an unknown `/api` path returns JSON 404.
- Root `package.json`: a `build` script, if there isn't one.

**Part 4B: Harness and checks**

- `.claude/agents/reviewer.md`: reads `docs/spec.md`, then the area files the change touches.
- `.claude/agents/ui-check.md`: reads the area files for each page, and signs in with the test key the same way the end-to-end tests do. The test sign-in must not touch Supabase.

**Part 4C: Docs**

- `docs/TECH_STACK.md`: Postgres on Supabase, Alembic, PyJWT and supabase-js. Local mode keeps SQLite.
- `docs/specs/*.md`: checked against the build. Any line the build changes is updated in this part.
- `docs/STATUS.md`: what is done, and how to run the app on Supabase.

Parts 4A, 4B and 4C share no files, so they run together. 4A starts after the phase 3 gate.

## Order of work

1. **Phase 1, step 1:** 1A (database, migrations and dependencies) and 1D (frontend dependencies and sign-in screen) start together.
2. **Phase 1, step 2:** 1B (sign-in on the API) and 1E (end-to-end setup) start once 1A has added the dependencies. 1D continues in parallel.
3. **Phase 1, step 3:** 1C (who added and changed) starts once 1A's columns and 1B's `CurrentUser` exist.
4. **Phase 1 gate:** `npm run check` passes with and without `.env`. The sign-in end-to-end tests pass. Signed out, every API route refuses.
5. **Phase 2:** 2A, 2B and 2C start together.
6. **Phase 2 gate:** search tests pass on SQLite. `npm run check` passes.
7. **Phase 3:** 3A (the menu), then 3B (its end-to-end tests).
8. **Phase 3 gate:** all tests pass. `theme.test.ts`, `theme.spec.ts` and `user-menu.spec.ts` cover the three theme choices.
9. **Phase 4:** 4A (deploy) first. 4B and 4C run alongside it.
10. **Finish:** `npm run check`, then `npm test`. Then the reviewer and the ui-check agent run. Then the manual checks under Proof. Then `docs/IMPROVE.md`, and merge.

## Risks and Proof

### Risks

1. **Time zone (decision needed).** `docs/specs/display.md` says date-times are the computer's local time. On Render the server runs in UTC, so a shared Postgres database would store UTC while people read local time. Recommendation: store date-times as `timestamptz` in UTC and show them in each browser's time zone, and change the lines in `display.md` and `architecture.md`. Until this is decided, the build keeps naive local time, which is wrong on Render.
2. **Postgres and SQLite differ in search.** The tests run on SQLite, so they cannot prove the Postgres behaviour. The search code uses `lower()` and an escaped `LIKE`, which both databases treat the same way. The manual checks cover Postgres.
3. **Supabase signing keys.** A Supabase project may use public keys (JWKS) or a shared secret. The build must use the setting the project uses, and it must fail closed when a key cannot be fetched. The first request after a restart needs internet access, which the app already needs.
4. **Local mode reaching the deployed app.** If `RENDER` is not set on Render, the app could start in local mode. Mitigation: `settings.py` refuses to start with `RENDER` set and any setting missing.
5. **Test sign-in reaching the deployed app.** The test key must not be accepted in production. Mitigation: the test key is read only from the test environment, and `settings.py` refuses it when `DATABASE_URL` or `RENDER` is set. `test_settings.py` checks this.
6. **Two people move cards at once.** The renumbering in `deals.py` can give two deals the same position if two moves run together. Mitigation: on Postgres, lock the stage's rows (`SELECT ... FOR UPDATE`) inside the move's transaction. SQLite already serializes writes. A unit test cannot show a race, so the manual check moves two cards at once.
7. **The build sends the wrong Supabase address.** The frontend reads `VITE_` values at build time and the backend reads the same values at run time. If they differ, sign-in fails. Mitigation: set both once in Render, and the end-to-end tests use a placeholder address.
8. **Existing local database.** A developer's `data/accountable.db` may have been made without `alembic_version`. Mitigation: `0001` is stamped on such a file at start-up, then `0002` adds the columns. The sample data can always be rebuilt with `npm run seed`.
9. **Unit tests slow.** Key generation and migrations can push a test past one second. Mitigation: the test key is made once per session, and migration tests share one database.
10. **Unknown `/api` paths.** The static fallback could hide a missing API route behind `index.html`. Mitigation: the fallback skips `/api`, and `test_static.py` checks it.
11. **Free plan and paused project.** Render's free plan sleeps, and a free Supabase project can pause. The first request after either is slow. This is a known limit in `docs/specs/deployment.md` and does not block the build.
12. **Stale agent instructions.** `reviewer.md` and `ui-check.md` read the old single spec. Part 4B fixes them, or the review would skip the area files.

### Proof

Each success criterion in `intent.md` has a test or a manual check:

| Criterion | Proof |
| --- | --- |
| 1. `npm run check` passes and never touches Supabase | Run it with and without `.env`. Check that no test reads `SUPABASE_URL`. |
| 2. Signed out refuses everywhere; signed in works | `test_auth.py`; `sign-in.spec.ts`; the existing end-to-end tests still pass. |
| 3. Every record and activity shows who added it | `test_audit.py`; `records.spec.ts` checks the "Added by" and "Last changed by" lines. |
| 4. Search finds a name in any case | `test_search.py`; `search.spec.ts`; `TopSearch.test.tsx`. |
| 5. The theme choice is remembered; System follows the device | `theme.test.ts`; `theme.spec.ts`; `user-menu.spec.ts`. |
| 6. The built app runs the way Render runs it, signed in against Supabase | Manual, below. |

**Unit tests, backend (pytest):**

- `test_auth.py`: refusals on every route except health, for a missing, bad, expired, wrong-audience, wrong-issuer or `alg: none` token. `/api/me` returns the email in the token.
- `test_audit.py`: each record kind records who added it and who changed it. A body that names someone else is ignored.
- `test_search.py`: part of a name in any case, `%` and `_` as plain text, at most five per group, the detail line, and a token needed.
- `test_static.py`: the root and a deep link return the page, and an unknown `/api` path returns JSON 404.
- `test_schema.py`: the migrations match the models, and the seed guard refuses Postgres.
- `test_settings.py`: local mode with no settings, refusal on `RENDER` with a setting missing, and refusal of the test key when `DATABASE_URL` or `RENDER` is set.
- The existing backend tests pass with the new default token.

**Unit tests, frontend (Vitest):**

- `SignInScreen.test.tsx`: the two fields, the button, and the wrong-password message.
- `AuthGate.test.tsx` and `api.test.ts`: the bearer token is sent, and a 401 signs out.
- `TopSearch.test.tsx`: grouping, arrow keys, Enter, and "No matches for".
- `UserMenu.test.tsx`: initials, email, the three theme choices, Sign out, and closing on Escape and on a click outside.
- `theme.test.ts`: `system` follows `prefers-color-scheme` and its changes.

**End-to-end tests (Playwright, Chrome):**

- `sign-in.spec.ts`: signed out shows only the sign-in screen; a wrong password shows the message; a right one opens the Dashboard; the session holds after a reload.
- `search.spec.ts`: by mouse and keyboard; a click opens the record; the empty message.
- `theme.spec.ts`: the menu's choices; System follows the device; the choice is remembered after a reload.
- `user-menu.spec.ts`: initials and email; Sign out returns to the sign-in screen; closing the menu.
- `records.spec.ts` and the other existing specs pass, with the fixture signing in first.
- Every test still fails on an unexpected console error, and fails if it reaches the placeholder Supabase address.

**Timing:** each unit test finishes in under a second on this computer. Check with `pytest --durations=10` and Vitest's reporter.

**Manual, before merge:**

1. Set `.env` with a real Supabase project, run `npm run build`, and start the backend the way `render.yaml` does. Sign in with a person added in Supabase's dashboard. Create an organization and check the "Added by" line shows that email.
2. Open the app in two browsers as two people. Move two deals at once to the same stage and check the positions stay unique (risk 6).
3. Search for a name with a capital letter and part of it, on Supabase (risk 2).
4. Deploy to Render with the settings entered in its dashboard. Check `GET /api/health`, sign in, and check that a signed-out request to `/api/organizations` returns 401 (risks 4 and 5).
