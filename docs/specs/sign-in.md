# Sign-in and user menu

Part of the Accountable spec. The index is in `docs/spec.md`.

## Sign-in

Sign-in uses Supabase Auth with an email address and a password. The browser holds only the Supabase publishable key. The backend checks the token on every request and takes the signed-in person from the token, never from the request.

- **Signed out:** every page shows the sign-in screen and nothing else. The screen has an Email field, a Password field and a "Sign in" button. A wrong email or password shows "Email or password is not right."
- **There is no sign-up page and no password reset.** People are added in Supabase's dashboard.
- **Signed in:** the app opens on the Dashboard. It stays signed in after a reload until the person signs out or the session expires.
- **Every API route refuses** a request without a valid token, except `GET /api/health`, which returns only a status and no data (see `docs/specs/api.md`).
- **Everyone can do everything.** There are no roles.

## User menu

A round button with the signed-in person's initials sits at the right of the top bar. The initials are taken from the email address. Clicking it opens a menu with:

- The signed-in email address at the top.
- **Theme:** Light, Dark or System, with the current choice marked. See `docs/specs/display.md`.
- **Sign out:** signs the person out and returns to the sign-in screen. In local mode there is no sign-in, so the menu has no Sign out.

The menu closes when the person clicks outside it or presses Escape.

## Local mode

When the Supabase settings are missing, the app runs in local mode, with no sign-in (see `docs/specs/running.md`). It is for working on this computer only. It never runs on the deployed app.

## Tests

The end-to-end tests and ui-check sign in with a test key that is not a real person's password, and they never reach Supabase. CI needs no secrets. The test key is refused when `DATABASE_URL` or `RENDER` is set, so it cannot sign in to a real database or to the deployed app.
