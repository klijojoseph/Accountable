# Status

## Done

- **Spec** (`docs/spec.md`): what Accountable is and does today.
- **Tech stack** (`docs/TECH_STACK.md`): libraries, self-hosted fonts and prerequisites.
- **Mockups** (`docs/mockups/`): the product owner chose **Mockup A, Ledger**.
- **MVP change** (`docs/changes/mvp/`): `intent.md` (agreed with the product owner, including the Decisions section) and `plan.md` (files, order of work, risks and proof).
- **Build** (phases 0 to 11 of the plan):
  - Backend: FastAPI and SQLite, with organizations, contacts, deals, activities, the pipeline, and the dashboard API. Sample data loads with `npm run seed`.
  - Frontend: dashboard (Mockup A), organizations, contacts and deals lists with search, sort, add, edit and delete, detail pages with timelines, and the drag-and-drop pipeline.
  - End-to-end tests in `e2e/`, using the installed Google Chrome.
- **Dark mode** (`docs/changes/dark-mode/`): a toggle at the foot of the sidebar, remembered in the browser. Colours come from tokens in `index.css`, with a dark block. Only the Won colour changes in dark mode; the other five stage colours stay the same. Charts, dialogs and messages follow the mode. Light mode is pixel-identical to the previous build on every section and detail page, apart from the toggle. Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`, taken on 6 December 2026 with the sample data.
- **Checks:** `npm run check` runs formatting, linting, complexity, type checks, secret scanning, and all the tests, and `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes formatting. Config: `frontend/eslint.config.js`, `frontend/.prettierrc.json`, `pyproject.toml` (ruff, pytest and coverage), `frontend/vite.config.ts` (coverage), `.gitleaks.toml`, and the runner in `scripts/check.mjs`.
- **Multi-user** (`docs/changes/multi-user/`): sign-in with Supabase (email and password), so a team shares one Accountable. Each organization, contact, deal and activity shows who added it and who last changed it. A search box in the top bar finds organizations, contacts and deals. The theme moved from the sidebar toggle into a user menu under the initials (Light, Dark or System, with Sign out). The app deploys to Render as one web service (`render.yaml`), and the backend serves the built frontend.
  - Backend: Postgres on Supabase through SQLAlchemy Core, or SQLite in local mode with no sign-in. Schema changes are Alembic migrations (`backend/migrations/`), and the app runs them when it starts; an older SQLite file is stamped first. Tokens are checked on every request against Supabase's public keys, with PyJWT. Every route except `GET /api/health` refuses a request without a valid token. Settings are checked at start-up (`backend/app/settings.py`), and the test key is refused whenever a database URL or RENDER is set.
  - Deviations from the plan: the end-to-end test key pair is made in `playwright.config.ts` (through `e2e/test-key.ts`), not in a `global-setup`, because the backend must have the public half before it starts. `ui-check` does not sign in: it checks the app in local mode and stops at a sign-in screen. `frontend/vite.config.ts` reads the Supabase values from the root `.env`, under either the `VITE_` or the plain names, so one set of settings serves both sides.
  - Local mode signs in as `local@localhost`, and its menu has no Sign out.
  - Tests: `npm run check` passes all 11 checks with the Supabase settings present and with them blank. Backend 123 tests, frontend 211 unit tests, and 34 end-to-end tests run on SQLite with a placeholder Supabase address that nothing may reach.
- **CI** (`.github/workflows/ci.yml`): one job, `check`, runs on every push to any branch. It installs gitleaks and scans the repo and its git history first, so a leaked secret fails the run at once. Then it installs Node 26 and uv (`astral-sh/setup-uv` pinned to v10.4.2, the latest uv), runs `npm ci` and `npm run check` on the runner's Google Chrome, and uploads `playwright-report/` and `test-results/` if the run fails. It uses no secrets.
- **Tests, last run (before the multi-user change):** `npm run check` passed all 11 checks: 61 backend tests (96% statement coverage), 172 frontend unit tests (88.8% statement coverage, including the contrast check for both modes); 80% is the minimum for both, and 20 end-to-end tests.

## Not done yet

- Phase 12, the by-eye check. Screenshots of the dashboard, pipeline, the three lists, and the contact and deal pages were checked. The keyboard path and the wide-screen layout still need a full manual pass.
- **Multi-user manual check, not run.** It needs the real Supabase project and Render, which were not used here. Before merge: (1) set `.env` with the real project, run `npm run build`, start the backend as `render.yaml` does, sign in with a person added in Supabase's dashboard, and check "Added by" shows that email; (2) open the app as two people and move two deals to the same stage at once, checking the positions stay unique; (3) search a name with a capital letter and part of it on Supabase; (4) deploy to Render and check `GET /api/health`, sign-in, and a signed-out `GET /api/organizations` returning 401.
- **Multi-user, time zone (open).** Dates and times are still stored as local time (see Decisions 1). On Render the server runs in UTC, so a shared database would show times in UTC. The plan recommends storing UTC and showing each browser's time zone. This needs the product owner's decision.
- **Multi-user, the Supabase signing key.** The backend accepts ES256 and RS256 tokens only. A project that signs with a shared HS256 secret would refuse every token. Check the project's setting in the Supabase dashboard before the manual check.
- **Multi-user, no `npm start` and migrations skip `.env`.** `package.json` has no `start` script, so `npm start` does not run the app. The start command in `render.yaml` runs `alembic upgrade head`, and `backend/migrations/env.py` reads only `DATABASE_URL` from the process environment. Only `main.py` and `seed.py` load `.env`, so a local run of that command migrates the SQLite file, not Supabase.
- **Multi-user, reviewer and ui-check, IMPROVE.** Not run in this change. The reviewer and ui-check agents, and `docs/IMPROVE.md` at Deploy, come after the review fixes and before the merge.
- The decisions below are waiting for the product owner.

## Decisions for the product owner

These differ from `docs/spec.md` or are not settled in it. The build follows the choice listed here.

1. **Times are local, not UTC.** Dates and times are stored as the machine's local time. The spec says UTC.
2. **Funnel counts.** An open or won deal counts at every stage up to its current one. A lost deal counts up to the furthest open stage it reached, using its stage history.
3. **Deleting a contact deletes its activities.** The database requires each activity to belong to a contact or a deal. The intent said activities stay.
4. **Stage changes store their from and to stages.** Two columns were added to `activities` so the timeline can show them.
5. **Impact endpoints.** `GET .../impact` tells the delete dialog what will change before it is confirmed.
6. **Dashboard bars.** The Expected revenue and Follow-ups bars show real shares (expected as a share of open value, overdue as a share of follow-ups). Mockup A's bars were decorative.
7. **Chart colour.** The funnel and the won-by-month line use the single Cerulean hue, so no categorical palette is needed there.

## Open issues

- **Contrast shortfalls, for the product owner.** `frontend/src/contrast.test.ts` checks every text colour pair in both modes against WCAG AA (4.5:1). These pairs fail today, and the test lists them rather than changing the palette:
  - Light mode, which is unchanged: link blue on white (3.75:1), error text in Raspberry on white, white on the Raspberry danger button, white on the Cerulean "New" pill and on the Raspberry "Lost" pill, and green tooltip values on white.
  - Dark mode: white on the Raspberry danger button (3.6:1), and white on the Cerulean and Raspberry stage pills.
  The fix is a palette decision: a darker Raspberry or Cerulean for text and buttons, or Midnight text on them. Error text already has a lighter dark-mode tint (`#FF8AA5`). The danger button, the Lost and New pills use the brand colours as they are.
- **Stage colours fail the colour check.** The brand's five colours (Sea Green, Marigold, Coral, Cerulean, Raspberry) fail the palette validator: Marigold is too light, and Marigold and Coral are too close for colour-blind readers. They are used for the stage pills and the stacked pipeline bar, where each segment is also labelled with its stage name. The brand owner should decide whether to darken Marigold and Coral.
- **Node version.** TECH_STACK asks for Node 24 or later. The build was tested on Node 22.20.0 on Windows. Check with `node --version`.
- **TypeScript is 6.0 and not 7.** typescript-eslint only supports TypeScript below 6.1, so the frontend is pinned to 6.0.3 to let ESLint's TypeScript rules run. Move back to 7 once typescript-eslint supports it.
- **ESLint is 9, not 10.** eslint-plugin-jsx-a11y does not yet support ESLint 10.
- **One React Compiler warning.** `DataTable.tsx` warns that TanStack Table's `useReactTable` cannot be memoized. It is a warning, so `npm run check` still passes. It is left as it is.

## How to run

Prerequisites: Node.js (see TECH_STACK) and uv.

- **Mac:** `brew install node uv`
- **Linux:** `curl -LsSf https://astral.sh/uv/install.sh | sh`, and install Node.js from https://nodejs.org
- **Windows:** `winget install OpenJS.NodeJS.LTS astral-sh.uv`

Then, from the project folder:

```
npm install
npm run seed
npm run dev
```

Open the URL the command prints (http://localhost:5173). `npm test` runs all three test suites. `npm run check` also needs gitleaks, installed as AGENTS.md says.
