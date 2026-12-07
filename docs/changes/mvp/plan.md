# Plan: the Accountable MVP

This plan turns `docs/spec.md` into the files to write and the order to write them in. It is a plan only; no code is written yet. Requirement IDs (R-…) and success criteria (SC-…) refer to the spec and the intent.

The repo is greenfield for the app: there is no `package.json`, `pyproject.toml`, `backend/` or `frontend/` yet. Only the docs, `assets/`, `course/` and `community_contributions/` exist.

## Files that change

Paths are relative to the repo root. "New" means the file does not exist yet.

The layout is flat on purpose. Each area of the app (organizations, contacts, deals, activities, dashboard) gets one route file, one page and one test file. Only the places with real rules get a separate domain module. When a new area arrives, such as an ERP module, it follows the same pattern and touches nothing else.

### Repo root

- `package.json` (new): npm workspace for `frontend/`, and the scripts `dev`, `test`, `seed` (spec, Commands).
- `pyproject.toml` and `uv.lock` (new): Python 3.12, FastAPI, SQLAlchemy, Pydantic, uvicorn, pytest.
- `.gitignore` (edit): add `node_modules/`, `.venv/`, `data/`, `frontend/dist/`, `test-results/`, `playwright-report/`.
- `playwright.config.ts` (new): starts the app on its own ports, with its own database file, and uses installed Chrome.
- `shared/stages.json` (new): the six stages with order, default probability and colour. The backend and the frontend both read this one file, so they cannot drift (spec, Data model).
- `README.md`: not changed (TECH_STACK says leave it alone).
- `docs/STATUS.md` (edit): "How to run" with the install lines for Mac, Linux and Windows, plus the manual by-eye check result (SC-8).

### Backend (`backend/`, all new)

- `app/main.py`: the FastAPI app, mounts the route files, JSON error shape `{ "error": { "code", "message" } }`, health route.
- `app/db.py`: the database path (from an environment variable, default `data/accountable.db`, so tests use their own file), the SQLAlchemy Core engine with foreign keys switched on, and every table definition from the spec's Data model, including the activity check constraint and the foreign-key rules.
- `app/schemas.py`: all Pydantic request and response models.
- `app/deals.py`: the one place with stage rules. Loads `shared/stages.json`; holds the move rules, reindexing, `stage_change` writes and expected revenue (R-8 to R-11, R-14).
- `app/dashboard.py`: the dashboard calculations as plain functions that take "today" as an argument (R-19 to R-23).
- `app/seed.py`: sample data from a fixed seed, with dates relative to a supplied "today". Run with `python -m app.seed`; also used on first start (R-29, R-30).
- `app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`: the HTTP routes. Each holds its own delete-impact count, since three small counts do not justify a shared module (R-5, R-6). The deals route includes the move and the pipeline board. The activities route enforces that `stage_change` entries are read-only (R-16).
- `tests/conftest.py`: a fresh database per test, and an injectable "today".
- `tests/test_schema.py`, `test_seed.py`, `test_api_records.py`, `test_deals.py`, `test_activities.py`, `test_dashboard.py`.

### Frontend (`frontend/`, all new)

- `package.json`, `vite.config.ts` (proxies `/api` to the backend in dev), `tsconfig.json`, `index.html`.
- `src/main.tsx`, `src/App.tsx`: the router and the query client.
- `src/api.ts`: the fetch wrapper and the TypeScript types for the API.
- `src/format.ts`: money (`$12,500`, `$1.2M`) and dates (`Dec 3, 2026`).
- `src/board.ts`: column totals and open totals, used by the board and its tests (R-13).
- `src/index.css`: the brand tokens from `docs/BRAND.md` and the decisions in the spec (Concerns 5, 9; Brand application), the page background, the white rounded panels, pills and table styles.
- `src/fonts/`: the self-hosted font files and `fonts.css`, copied from `docs/mockups/fonts/` (spec Concern 8).
- `src/components/Layout.tsx`: the sidebar and page shell from Mockup A.
- `src/components/DataTable.tsx`: search, sortable headings, and the row actions. Every table uses it (R-25, R-26).
- `src/components/ConfirmDialog.tsx`: the delete confirm, showing the impact from the API (R-5, R-6).
- `src/components/Charts.tsx`: the line chart, the funnel bars and the pipeline bar (R-24).
- `src/components/Timeline.tsx`: the newest-first list of activities, with done toggles.
- `src/forms.tsx`: the add and edit forms for organizations, contacts, deals and activities.
- `src/pages/Dashboard.tsx`, `Organizations.tsx`, `OrganizationPage.tsx`, `Contacts.tsx`, `ContactPage.tsx`, `Deals.tsx`, `DealPage.tsx`, `Pipeline.tsx`. The pipeline page uses dnd-kit with its keyboard sensor, and updates the board optimistically with a rollback on failure.
- `src/*.test.ts(x)`: Vitest tests next to the code: `format.test.ts`, `board.test.ts`, `DataTable.test.tsx`.

### End to end (`e2e/`, all new)

- `e2e/fixtures.ts`: starts each test from a fresh database and records console errors (Phase 11).
- `e2e/records.spec.ts` (SC-1, SC-2, SC-3), `pipeline.spec.ts` (SC-4), `activities.spec.ts` (SC-5, SC-6), `reset.spec.ts` (SC-2, SC-8 console check).

### Files that do not change

- `docs/intent.md`, `docs/spec.md`, `docs/BRAND.md`: the spec and intent stay as agreed. If the build finds a gap, it goes back to the spec as a new concern, not a silent change.
- `docs/mockups/`: kept as the reference for the look of Mockup A.
- `course/`, `community_contributions/`, `assets/`: not touched.
- `.claude/` and `.mcp.json`: untracked, not committed.

## Order of work

Each phase ends with its tests passing. Later phases build on earlier ones, so no phase starts until the one before it is green.

**Phase 0: Skeleton.** Workspaces, `pyproject.toml`, `.gitignore`, `shared/stages.json`, an empty FastAPI app and an empty Vite app. `npm run dev` starts both and prints the URL. `npm test` runs with placeholder tests that pass.
Done when: `npm run dev` serves a health route and a blank page, and `npm test` is green (R-32).

**Phase 1: Data layer and sample data.** Tables, constraints, foreign keys, the seed generator, `npm run seed`, first-start seeding. The stage rules read the shared file.
Done when: the seed creates the medium sample set, every stage has deals, there are late deals, overdue and upcoming follow-ups, and won deals across the past year (R-29, R-30, R-31).

**Phase 2: Records API.** Organizations, contacts and deals: list, detail, create, update, delete. Unlink-on-delete. The delete impact endpoint (`GET /api/{type}/{id}/impact`). Validation and the error shape. The contact status filter (R-1 to R-3, R-5, R-27).
Done when: the API tests for each record pass, including the unlink rules and the impact counts.

**Phase 3: Stage moves and the pipeline.** The move endpoint in one transaction, probability and close-date rules, reindexing of the source and target columns, `stage_change` entries, `GET /api/pipeline` with per-column totals (R-7 to R-14).
Done when: the move tests pass, including a same-column reorder and a reopen from Won.

**Phase 4: Activities and timelines.** Create, edit, delete, the done flag, `stage_change` read-only, timelines for contacts and deals, newest first (R-4, R-15 to R-18).
Done when: activity tests pass, and the timeline for a contact excludes its deals' activities (Concern 1).

**Phase 5: Dashboard API.** Won months with zero months, open pipeline, funnel from stage history, late deals, follow-ups overdue and coming up with the boundary days, recent activity (R-19 to R-23). The API returns the "late" and "overdue" flags, so the browser never computes "today" itself.
Done when: dashboard tests pass with an injected "today".

**Phase 6: Frontend shell and brand.** Tokens, self-hosted fonts, the layout shell, money and date formatting, the stage list read from the shared file. The layout matches Mockup A's shell.
Done when: the app shows the layout with the fonts loaded from the app's own files, and the format tests pass.

**Phase 7: Tables and record forms.** `DataTable` with search and sort. Organizations, Contacts (with the status filter), Deals lists. Add, edit and delete on each row. `ConfirmDialog` shows the impact from Phase 2 (SC-2, SC-3).
Done when: each table can be searched, sorted, added to, edited and deleted from, and a delete shows the impact before it goes.

**Phase 8: Detail pages and activities.** Organization, contact and deal pages with their linked records, the timeline, and the log-activity form with follow-up dates. Edit and delete on activities (SC-3, SC-5).
Done when: a logged follow-up shows in the timeline and the timelines match the API.

**Phase 9: Pipeline board.** Six columns, card drag across and within columns, keyboard dragging, the add-deal form in a column, optimistic update with rollback, totals that change as soon as a card moves (SC-4).
Done when: the drag tests pass, and a card stays where it is dropped after a reload.

**Phase 10: Dashboard UI.** Mockup A's layout with Recharts for the line chart and the funnel bars, the pipeline bar, follow-ups and recent activity (SC-6, SC-7). The chart styling matches the mockup, not Recharts' defaults.
Done when: the screen matches the mockup, and the figures match the API.

**Phase 11: End-to-end tests and reset.** Every end-to-end test in the Proof section, the reset path, and the console-error check on every screen.
Done when: `npm test` runs all tests and is green.

**Phase 12: Manual pass and docs.** Someone runs the app in a browser and checks each screen by eye, with the browser console open (SC-8). `docs/STATUS.md` gets the install lines and the result of the manual pass.
Done when: the manual pass is recorded and the STATUS entry says the MVP is done.

## Risks and Proof

### Risks

1. **Funnel as the bar chart is unconfirmed.** Mockup A uses horizontal funnel bars as its bar chart, and the spec asks for a bar chart (Decisions still needed, item 2). *Mitigation:* confirm before Phase 10. If the answer is no, add a vertical bar chart to Phase 10; this costs about a day.
2. **The delete confirm needs counts before the delete, but the spec only returns them after.** *Mitigation:* the impact endpoint in Phase 2 answers before the user confirms. This is a small addition to the spec; it is in this plan, not yet in `spec.md`.
3. **"Today" in two places.** The backend computes overdue and late flags, and the browser might compute the same thing, so the two could disagree near midnight or across time zones. *Mitigation:* the backend supplies the flags (Phase 5), and the browser only displays them.
4. **Relative sample dates make tests flaky.** Tests that read the wall clock break at midnight and on different days. *Mitigation:* an injectable "today" in the seed, the dashboard module and the tests (Phase 1 and conftest). End-to-end tests read expected figures from the API, not from fixed numbers.
5. **Drag and drop is the hardest UI.** Within-column reorder, cross-column moves, keyboard dragging and optimistic updates can race when two moves land quickly. *Mitigation:* the move is one transaction on the server (Phase 3), and the browser rolls back to the server's answer on failure. Phase 9 has its own tests for quick successive moves.
6. **Charts will drift from the mockup.** Mockup A uses hand-drawn SVG; Recharts has its own look. *Mitigation:* theme Recharts with the tokens, not its defaults, and compare each chart with the screenshot in Phase 10. Budget extra time there.
7. **SQLite locking on Windows.** The seed must refuse to run while the app holds the database, and a running dev server can keep a lock on the file. *Mitigation:* the seed checks for a lock and says so (spec, Commands). Tests always use a separate file.
8. **Stage history from stage-change entries (Concern 2).** The funnel depends on entries nothing else writes, so a bug in the move code would quietly change the funnel. *Mitigation:* a test for the funnel with a Lost deal and a reopened deal (Phase 5).
9. **Tests share ports with the dev server.** `npm test` starts its own app, so a running `npm run dev` on the same port would clash. *Mitigation:* the test config uses its own ports.
10. **Install on a non-technical machine.** Node and uv must be installed first (Concern 10). *Mitigation:* the install lines in `docs/STATUS.md` and a clear error from `npm run dev` if either is missing.
11. **Scope creep.** Sign-in, phone layouts, dark mode and import or export are out of scope. *Mitigation:* anything not in the spec goes back to the spec as a concern before the build touches it.
12. **Open Proposed items.** The spec's Proposed markers are still in the text. The product owner said "all fine" to the concerns, but the markers stay until the spec is updated. *Mitigation:* update `spec.md` at the start of Phase 1.

### Proof

Proof is the set of tests that must pass before the MVP is called done, plus the manual pass. Each test is tied to the requirement or success criterion it checks.

#### Unit tests: backend (pytest)

- **Schema:** the check constraint rejects an activity with both or neither of contact and deal (R-4); foreign keys set null on contact and deal deletes, and cascade on activity deletes (R-5).
- **Seed:** the seed creates about 12 organizations, 40 contacts, 40 deals and 80 activities; every stage has deals; there are late deals, overdue and upcoming follow-ups, and won deals across the past 12 months (R-29, SC-1).
- **Deal moves:** the new stage sets the new default probability; Won and Lost set the actual close date only when none is set; moving out of Won or Lost clears it and resets the probability; a same-column reorder keeps the stage and the probability (R-8, R-9, R-10, Concern 13).
- **Positions:** after a move, the source and target columns have positions 0 to n-1 with no gaps, including a drop at the top, the middle and the bottom (R-10).
- **Add to column:** a deal created in a column starts at that stage with that stage's default probability (R-11).
- **Expected revenue:** value times probability divided by 100, rounded to the cent, for each stage default and for a hand-set probability (R-14).
- **Activities:** `stage_change` entries cannot be edited or deleted (R-16); a follow-up done flag removes it from overdue and coming up (R-17); timelines are newest first and exclude the other record's activities (R-18, Concern 1).
- **Dashboard:** won months with zero months included; the 12-month window; open pipeline totals; the funnel for a deal that was Lost after Proposal counts at New, Qualified and Proposal but not Negotiation; late deals; overdue before today and coming up for today to today plus 7, with the boundary days; recent activity includes `stage_change` and is the latest 10 (R-19 to R-23).
- **Delete impact:** the impact counts for an organization with contacts and deals, and for a deal with activities; the delete then unlinks or removes exactly those records (R-5, R-6).
- **API:** the error shape, and 422 with field messages for bad input; `GET /api/contacts?status=` filters correctly (R-27).

#### Unit tests: frontend (Vitest)

- **Money:** `$12,500`, `$999,999`, `$1.0M` at exactly one million, `$1.2M`, and zero (spec, Money and dates).
- **Dates:** `Dec 3, 2026`, and the date-time form `Dec 3, 2026, 2:15 PM`.
- **DataTable:** search matches the main text fields only; sort ascending, then descending on a second click, for text, numbers and dates (R-25, R-26).
- **Board totals:** a column's total and expected revenue, and the open totals, for a set of deals including Won and Lost (SC-4).

#### End-to-end tests (Playwright, installed Chrome)

Each test starts from a fresh database, and every test records console errors and fails on any.

- **E2E-1, start (SC-1):** `npm run dev` starts the app; the browser opens on the dashboard with sample data on the figures; each of the five sections shows data.
- **E2E-2, organizations (SC-2):** add an organization; search for it; sort by name; edit it; delete it, with the confirm dialog showing the impact; reload and check the list; restart the app and check again.
- **E2E-3, contacts (SC-3):** add a lead, a qualified contact and a customer; filter by each status; the contact page shows its organization and its deals with links.
- **E2E-4, deals (SC-4):** add a deal with no organization and no contact (intent, Decisions: required links are optional); a late deal shows the marker in the table and on its card; the deal page shows its details and timeline.
- **E2E-5, drag across columns (SC-4):** drag a deal from Proposal to Negotiation; its probability changes to 75% and the deals table shows both; the column totals and the board header change at once; reload and check.
- **E2E-6, drag within a column (SC-4):** drop a card at the top, the middle and the bottom of its own column; reload and check it stays; restart the app and check again.
- **E2E-7, add to a column (SC-4):** add a deal from a column; it starts at that column's stage and probability.
- **E2E-8, activities (SC-5):** log a note, a call and an email with a follow-up on a contact and on a deal; the timelines show them newest first; a stage change shows as an entry; the follow-up appears on the dashboard; mark it done and it leaves the dashboard.
- **E2E-9, dashboard matches the data (SC-6):** mark a deal Won; the won figure, the won month bar and the recent activity change; a new follow-up appears; each figure equals the value the API returns for the same data.
- **E2E-10, reset (SC-2):** change data, run `npm run seed`, reload and check the sample data is back; also check that a change survives a restart.
- **E2E-11, console (SC-8, automated part):** every screen is visited in one run, with no console errors or warnings.

#### Manual check (SC-7, SC-8)

A person uses the app in a real browser, the way a salesperson would: every section and action in E2E-1 to E2E-10, each screen checked by eye against Mockup A, with the browser console open. The result goes into `docs/STATUS.md`. Passing tests is necessary but not enough.
