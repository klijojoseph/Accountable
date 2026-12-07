# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions from questions

- Contrast: WCAG AA. Body text needs 4.5:1 against its background. Large text, and UI parts such as borders and chart labels, need 3:1. spec.md has no contrast rule today, so this change adds one to spec.md.
- Stage colours: in dark mode only the Won colour (Midnight `#073B4C`) changes, to a lighter tint so it stands out on a dark page. The other five stage colours stay the same in both modes.
- Toggle: one control at the foot of the left navigation, so it shows on every page.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
