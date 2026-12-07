# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a summary of what Accountable is and does today, with an index of the area files. Read this first.
- `docs/specs/<area>.md`: the detail for one product area, such as `docs/specs/deals.md`. Read only the area files that the current change touches, as the index in `docs/spec.md` lists them. When a change alters what an area does, update its area file in the same change. When it adds or removes an area, update the index in `docs/spec.md` too.
- `docs/changes/<branch name>/`: the change on the current git branch, with its `intent.md` (what and why) and `plan.md` (how). Read only the folder for the current branch. Ignore the other folders in `docs/changes/`; they describe finished or other changes.
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy
- `docs/STANDARDS.md`: the coding standards. Follow them when writing code.

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` before you call a piece of work done. It runs every check below, and it runs all of them even when one fails, so you see every problem in one pass. It exits with an error if any check fails.

- Prettier and ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules
- ruff format and ruff check for the backend
- A limit of 15 on cyclomatic complexity per function, using ESLint's `complexity` rule and ruff's `C901` rule
- `tsc` for the frontend and `ty` for the backend
- gitleaks over the files of the repo and over its git history. The git-ignored `.env` is allowed.
- `npm test`, with unit test coverage of at least 80% for the backend and the frontend
- The end-to-end tests in `e2e/`, which `npm run check:quick` leaves out

`npm run format` fixes the formatting. Do not switch off a rule or lower a threshold to get a green run. If a rule does not suit this project, ask the product owner first.

Hooks: `lefthook.yml` sets up a git pre-commit hook (installed by `npm install`). It formats the staged files, then runs lint, types and gitleaks, and skips the tests. `.claude/settings.json` runs `npm run check:quick` when Claude Code finishes a turn and sends a failure back once. It also blocks edits to `.env` (see `.claude/hooks/`).

gitleaks is a program, not an npm package. Install it once: `winget install Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on Mac, or the release from https://github.com/gitleaks/gitleaks/releases on Linux. `npm run check` needs it on the PATH.

## Testing

`npm test` runs the backend unit tests (`uv run pytest`), the frontend unit tests (Vitest), then the end-to-end tests in `e2e/` (Playwright, with the installed Chrome). It exits with an error if any test fails, so a failing suite is never reported as passing. Fix failures before you finish; do not skip or delete a test to get a green run.

New tests go in the matching suite: `backend/tests/`, `frontend/src/**/*.test.ts(x)`, or `e2e/*.spec.ts`. Frontend tests that render the app use the helpers in `frontend/src/testing/`.

## Deploy

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.
