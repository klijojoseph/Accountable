# Search, sort and filter

Part of the Accountable spec. The index is in `docs/spec.md`.

## Top-bar search

A search box sits in the top bar on every signed-in page, with the placeholder "Search".

- It finds organizations, contacts and deals by part of their names. It ignores case, so "acme" finds "Acme Corp".
- Results appear as you type. They are grouped under Organizations, Contacts and Deals, and each group shows up to five results.
- Each result shows its name and a short line of detail: an organization's industry, a contact's organization, or a deal's stage.
- Clicking a result opens its page. Enter opens the first result. The arrow keys move through the results.
- When nothing matches, the list reads "No matches for" followed by what was typed. An empty box shows no results.
- The search runs on the server, and gives the same results on SQLite and on Postgres.

## Table search, sort and filter

Every table has a search box. It matches the main text fields of that table's records, and the list narrows as you type. Search and sort run in the browser. Clicking a column heading sorts by that column. Clicking it again reverses the order, and a third click turns sorting off. Contacts can also be filtered by status.
