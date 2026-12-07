# Activities and timelines

Part of the Accountable spec. The index is in `docs/spec.md`.

### Activity

Something that happened, or needs to happen, with one contact or one deal. Fields: kind, description, when it occurred (defaults to now), an optional follow-up date, and a done flag. Kinds:

- `note`, `call` and `email`: logged by the user. They can be edited and deleted, and a follow-up can be marked done.
- `stage_change`: written by the app whenever a deal changes stage, with the text "Moved from Proposal to Negotiation". It cannot be edited or deleted. A change to a deal's stage, however it is made, always writes one.

An activity belongs to exactly one contact or one deal. It records who logged it and who last changed it. A stage change records the person who moved the deal.

### Timelines and activities

A timeline lists a contact's or a deal's activities, newest first, each with its kind, description, date and follow-up status. A follow-up shows "Overdue" once its date has passed while it is not done. Each activity has Mark done (or Reopen), Edit and Delete. Stage changes show their kind as "Stage change" and have no Edit or Delete. Each entry shows "Logged by" with the email address and date, and "Last changed by" once it has been edited.

A contact's timeline lists only activities logged on that contact. A deal's timeline lists only activities logged on that deal. Neither includes the other's activities.

"Log activity" opens a form with: type (note, call or email), when (defaults to now), description, and an optional follow-up date.

