# Dashboard

Part of the Accountable spec. The index is in `docs/spec.md`.

### Dashboard

The landing page. It shows how sales are going this year.

- **Four figure tiles:** won this year (count and value, by actual close date), open pipeline (count and value), expected revenue, and follow-ups (overdue and coming up in the next 7 days).
- **Won revenue by month:** a line chart of the value of deals won in each of the last 12 months, by actual close date. The current month is to date. Months with no wins show zero.
- **Sales funnel:** horizontal bars for New, Qualified, Proposal, Negotiation and Won, each showing the value of deals that have reached that stage. An open or won deal counts at every stage up to its current one. A lost deal counts at each open stage it reached, according to its stage history. A lost deal with no open stage in its history counts nowhere.
- **Pipeline by stage:** one horizontal bar split into the open stages, each segment sized by its value and labelled with its stage and value.
- **Follow-ups:** up to five, overdue first (any follow-up dated before today, not done), then coming up (dated today to seven days ahead, not done). Each links to its contact or deal. An empty list reads "No follow-ups due."
- **Recent activity:** the five latest entries across all contacts and deals, including stage changes. Each links to its record.

### Dashboard calculations

- **Won by month:** deals with an actual close date, grouped by its calendar month, for the 12 months ending this month.
- **Open pipeline:** the count, value and expected revenue of deals in the open stages.
- **Funnel:** for each stage, the value of deals that count at that stage, as described under Dashboard.
- **Late deals:** open deals whose expected close date is before today.
- **Follow-ups:** activities with a follow-up date that are not done and are not stage changes. Overdue if before today; coming up if from today to seven days ahead.

