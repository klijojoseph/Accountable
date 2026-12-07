# Plan: dark mode

This plan follows `intent.md` and the Theme section of `spec.md`. It changes the frontend only. The backend and `shared/stages.json` do not change.

Findings from reading the code that shape the plan:

- Colours are already tokens in `frontend/src/index.css`, but `:root` holds only the light values, and there are about 4 hard-coded `#fff` text colours and a few `rgb()` alpha values.
- The stage colours are inline styles from `shared/stages.json`, read in `StagePill.tsx` and `Dashboard.tsx`. The backend reads the same file, so the Won tint must not change the JSON.
- The chart colours are hex values written into `Dashboard.tsx` (grid, tick labels, the line's dot fill). They are not in CSS, so they will not follow a mode switch.
- `Layout.tsx` has the sidebar, where the toggle goes. Nothing in the app reads a theme yet.

## Files that change

Frontend, existing files:

- `frontend/src/index.css`: split the tokens into a light block on `:root` and a dark block on `[data-theme="dark"]`. Add tokens for the on-ink text, the stage colours (with a dark value for Won), the chart grid and tick colours, and the tooltip. Replace the hard-coded `#fff` text with a token. Style the toggle. Light values stay exactly as they are now.
- `frontend/index.html`: an inline script, before the app loads, that sets `data-theme` on `<html>` from storage. This stops a light flash on dark-mode loads. It is not a dependency.
- `frontend/src/components/Layout.tsx`: mounts the toggle at the foot of the sidebar.
- `frontend/src/components/StagePill.tsx`: takes its colour from the stage token, and chooses text colour by mode.
- `frontend/src/stages.ts`: maps each stage name to its token name. The JSON values stay as the source for the backend.
- `frontend/src/pages/Dashboard.tsx`: chart grid, tick, dot and line colours come from tokens. Funnel and pipeline bars use the stage tokens.
- `frontend/src/components/ConfirmDialog.tsx`, `frontend/src/pages/Pipeline.tsx`, `frontend/src/components/ActivityPanel.tsx`: checked for colours that bypass tokens. Expected to need no change; if they do, change only the colour reference.
- `frontend/src/components/StagePill.test.tsx`: the Won expectation changes from `#073B4C` to the token.
- `frontend/src/pages/Dashboard.test.tsx` and any page test that asserts colours: updated only where a colour reference changes.
- `docs/BRAND.md`: add the dark value for the Won tint, so the value is in one documented place.
- `docs/STATUS.md`: updated when the work is done, as AGENTS.md requires.

Frontend, new files:

- `frontend/src/theme.ts`: reads the stored choice (`light` or `dark`, default `light`), writes it, and sets `data-theme` on `<html>`. Handles storage that throws.
- `frontend/src/theme.test.ts`: unit tests for it (see Proof).
- `frontend/src/components/ThemeToggle.tsx`: the toggle button, with its accessible name and pressed state.
- `frontend/src/components/ThemeToggle.test.tsx`
- `frontend/src/contrast.test.ts`: computes the contrast ratio for each text and background pair in both modes, from the values in `index.css`.
- `e2e/theme.spec.ts`: end-to-end tests of the toggle.
- `docs/changes/dark-mode/screenshots`, or screenshot files directly in `docs/changes/dark-mode/`: the dashboard and pipeline in both modes.

Not changing: the backend, `shared/stages.json`, `package.json` (no new dependencies), and the other end-to-end specs.

## Order of work

Each phase ends with `npm run check:quick` passing, and the light-mode screenshots from Phase 0 matching.

**Phase 0: baseline.** Before any code changes, capture light-mode screenshots of all five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), and of one detail page each for a contact, deal and organization, at the same window size. Keep them outside the repo, in the scratchpad. These are the reference for "light mode looks exactly as it does today".

**Phase 1: tokens, no visible change.** Move the light values into the `:root` block as they are, and add a `[data-theme="dark"]` block with the dark values from BRAND.md and the decisions in the intent. Add the new tokens: on-ink text, the Won tint, chart grid and tick colours. Replace the hard-coded `#fff` and hex chart colours with tokens, using the same light values. Add `contrast.test.ts` in this phase, so the dark palette is checked as soon as it exists.

**Phase 2: theme state.** Write `theme.ts` and its unit tests. Add the inline script to `index.html` that applies the stored choice before first paint. The app still has no toggle, so the default is light and nothing visible changes.

**Phase 3: the toggle.** Write `e2e/theme.spec.ts` first, so it fails. Then add `ThemeToggle.tsx`, its unit tests, and mount it in `Layout.tsx` with the sidebar styles. The end-to-end tests should pass, but the dark palette is not yet applied to the stage colours and charts, so they only check the switch and the memory.

**Phase 4: stage colours and charts.** Route stage colours through `stages.ts` and the tokens. Make `textColourFor` depend on the mode, so the Won tint gets Midnight text. Update `StagePill` and the Dashboard charts and bars. Update the affected unit tests.

**Phase 5: review in dark mode.** Go through every section in dark mode. Check the dialog, the error and success messages, the buttons that use `--ink` as a background, the chart tooltip, the focus states and the active nav item. Fix any colour that bypasses a token.

**Phase 6: finish.** Re-run the Phase 0 screenshots in light mode and compare them with the baseline (no differences expected). Save the dashboard and pipeline in both modes to `docs/changes/dark-mode/`. Update `BRAND.md` and `STATUS.md`. Run `npm run check`.

## Risks

- **Light mode drifts.** Moving colours into tokens can change a light pixel by accident. Mitigation: Phase 0 baseline and a pixel comparison in Phase 6. If anything differs, fix it before going on.
- **Text on coloured backgrounds.** Buttons with `--ink` as their background use `#fff` text. In dark mode `--ink` becomes light (Sea Mist), so white text would fail. Mitigation: an on-ink token that flips with the mode, used by every such button.
- **Muted text is translucent.** `--muted` is midnight at 72% alpha. On a dark panel it can drop below 4.5:1. Mitigation: the contrast test composites the alpha over the panel before measuring, and the dark value is raised if it fails.
- **The intent's 3:1 for chart labels is too loose.** Axis tick labels are text, so they need 4.5:1. The plan applies the stricter rule to them.
- **Won tint and text.** The tint is lighter than Midnight, so the pill text must change from white to Midnight. `textColourFor` is keyed on the hex value, so it has to become mode-aware. Any test that asserts white text on Won will change.
- **Panels may not show on the page.** Black cards on `#04232E` with no outline may look flat. The rule against outlines is in BRAND.md. Mitigation: check in Phase 5 screenshots. If the cards blend in, the fix is a token value, not an outline, and that needs the product owner's approval.
- **Recharts does not read CSS variables in SVG attributes.** `stroke="var(--x)"` does not work as a presentation attribute. Mitigation: pass the colour through `style` or read the computed value, and test it.
- **The chart tooltip is white by default.** Recharts renders its own box. Mitigation: style the tooltip wrapper with tokens.
- **Flash on load.** Without the inline script, a dark-mode user sees light first. Mitigation: Phase 2.
- **Storage can fail.** Some browsers block `localStorage`. Mitigation: `theme.ts` catches the error and uses light, and the toggle still works for the session.
- **Screenshots change with the date.** Sample data is relative to the day the database is created, so the screenshots will differ on another day. The screenshots record the day they were taken.
- **Line endings.** On this Windows checkout, the frontend files were reformatted to LF to pass Prettier, and git shows them as modified even though their content matches HEAD. Every file this change touches will show in the diff for the same reason, so review diffs with whitespace ignored.

## Proof

**Unit tests (Vitest):**

- `theme.test.ts`: defaults to light when nothing is stored; reads a stored `dark`; ignores an unknown stored value and uses light; writes the choice; sets `data-theme` on `<html>`; uses light and still works when storage throws.
- `ThemeToggle.test.tsx`: in light mode the button offers dark mode and is not pressed; clicking switches `data-theme` and the pressed state; the accessible name matches the action.
- `contrast.test.ts`: for each pair of text and background tokens, in each mode, the ratio meets WCAG AA: 4.5:1 for body text and for chart labels, and 3:1 for large text and UI parts. The muted colour is composited over the panel first. The pairs include ink on page and panel, muted on panel, link blue on panel, the accent text colours, on-ink on ink, and each stage's pill text on its colour.
- `StagePill.test.tsx`: the Won pill uses the dark-mode token and Midnight text in dark mode; the other five stages keep their colours and text colours in both modes.
- `Dashboard.test.tsx`: the page renders in dark mode without errors, and the chart colour references are tokens.
- The existing unit tests all stay green, since light values do not change.

**End-to-end tests (Playwright, `e2e/theme.spec.ts`):**

- A fresh browser opens in light mode: `data-theme` is light or absent, and the page background is `#F0F4F5`.
- The toggle switches to dark on the Dashboard, and the page background is `#04232E`.
- The choice survives a reload, and it stays dark when moving to each of the five sections, which are checked one by one.
- The choice survives a reload in light mode too, so switching back works.
- The pipeline in dark mode shows the Won column and card with the tint and Midnight text.
- The existing fixture's console-error check runs on every test, so a dark-mode console error fails the test.
- The existing end-to-end specs stay green in light mode, which is the default.

**Screenshots (captured once, not part of the suite):** the dashboard and the pipeline in both modes, saved to `docs/changes/dark-mode/`, and the light-mode comparison against the Phase 0 baseline.

**Checks:** `npm run check` passes, which covers the rest of the suite. Success criteria 1 to 3 in `intent.md` are met by these checks and the screenshots.
