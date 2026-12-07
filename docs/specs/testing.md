# Testing

Part of the Accountable spec. The index is in `docs/spec.md`.

## Testing

- **Backend (pytest):** stage moves and their rules, expected revenue, the dashboard calculations, delete impact and unlinking, the read-only stage changes, the seed data, the API, sign-in refusal on every route except health, who-added and who-changed on each record, and search on both SQLite and Postgres rules.
- **Frontend (Vitest):** search and sort in the tables, the top-bar search, money and date formatting, the board totals, and the theme choice including System.
- **End to end (Playwright, Chrome):** the main paths through the app: signing in and out, the sign-in screen when signed out, adding records, searching in the tables and the top bar, sorting, filtering, the delete dialog, logging and completing activities, moving pipeline cards by menu and by drag, a failed move, the dashboard figures, the user menu's theme choice and its memory after a reload, System following the device, the "Added by" and "Last changed by" lines, and the reset. Each test starts from a fresh database and fails on any browser console error.
- **Every unit test runs in under a second** on this computer, so CI on a slower machine stays within its limits.
- **Without internet or Supabase:** `npm run check` and `npm test` pass with or without the settings in `.env`. The end-to-end tests sign in with a test account and never reach Supabase.

