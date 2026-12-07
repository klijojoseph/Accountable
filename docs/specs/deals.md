# Deals

Part of the Accountable spec. The index is in `docs/spec.md`.

### Deal

A potential sale. Fields: name (required), organization (optional), main contact (optional), stage (required), value in US dollars (required, zero or more), probability of close (0 to 100, whole percent) and expected close date. The actual close date is set by the app. A deal records who added it and who last changed it.

### Deals

A table of deal, organization, stage, value, probability, expected close date and actual close date, with a search box, sortable headings and "Add deal". Late deals are marked. Clicking a name opens the deal page: its details, links to its organization and main contact, and its timeline with "Log activity". The page shows "Added by" and "Last changed by", each with the email address and date.

