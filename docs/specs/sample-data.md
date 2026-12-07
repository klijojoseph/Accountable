# Sample data

Part of the Accountable spec. The index is in `docs/spec.md`.

## Sample data

The sample data is generated from a fixed random seed, so the same structure appears each time. Its dates are relative to the day the database is created, so the sample always has won deals in past months, follow-ups due soon and overdue, and some late deals.

- 12 organizations across several industries.
- 40 contacts: 12 leads, 14 qualified and 14 customers. A few have no organization.
- 40 deals across all six stages: 6 New, 7 Qualified, 7 Proposal, 6 Negotiation, 8 Won and 6 Lost. Won and Lost deals are spread over the past 12 months. Three open deals are late.
- 80 activities: notes, calls and emails, some with follow-ups due in the next seven days, some overdue, some done. Each deal also has stage-change entries that record its path to its current stage.

The sample records show "Sample data" as who added them and who last changed them, because no signed-in person made them. On Supabase, the sample data loads on the first start only, when the database is empty. `npm run seed` never runs against Supabase.

