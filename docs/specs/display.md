# Display, theme and copy

Part of the Accountable spec. The index is in `docs/spec.md`.

## Display

- **Money:** US dollars, in whole dollars with a `$` sign, such as `$12,500`. Totals of one million or more show one decimal place and an M, such as `$1.2M`. Stored as whole cents.
- **Dates:** US style, such as `Dec 3, 2026`. Date-times, such as `Dec 3, 2026, 2:15 PM`.
- **Time:** the computer's local time. Dates and times are stored in local time, not UTC. Follow-up dates are dates, not times.
- **Type and colour:** Instrument Sans for headings and body, Instrument Serif for the dashboard subtitle, and JetBrains Mono for figures, dates and identifiers. All three are self-hosted.
- **Theme:** the app has a light mode and a dark mode. The choice is made in the user menu in the top bar, as Light, Dark or System. Light is the default. System follows the device's own light or dark setting, and changes as soon as the device's setting changes. The choice is remembered in the browser, so it holds after a reload. Charts, dialogs and messages follow the chosen mode.
- **Light mode:** page background `#F0F4F5`, white panels and cards, Midnight `#073B4C` text.
- **Dark mode:** page background `#04232E`, black panels and cards, Sea Mist `#CDD8DB` text. Won is shown in a lighter tint of Midnight, so it stands out on the dark page. The other five stage colours are the same in both modes.
- **Accent text:** Sea Green and Marigold are too bright for small text. They are darkened for headings and body copy in light mode and lightened in dark mode.
- **Contrast:** in both modes, body text meets WCAG AA contrast of 4.5:1 against its background. Large text, and UI parts such as borders and chart labels, meet 3:1.
- **Colours from one place:** all colours come from one set of design tokens. Neither mode uses overrides scattered through the components.
- **Copy:** plain business English, with short labels and no exclamation marks. Empty states say what to do next.

