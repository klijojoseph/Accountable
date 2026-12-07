# Deleting

Part of the Accountable spec. The index is in `docs/spec.md`.

## Deleting

Deleting an organization or a contact unlinks its records instead of deleting them. Its deals and contacts stay, and only the link is cleared. Deleting a contact also deletes that contact's own activities, because every activity must belong to a contact or a deal.

Deleting a deal also deletes its activities.

Every delete asks first. The confirm dialog names the record being deleted, and then says, for each kind of record affected, how many will lose their link or be deleted, for example "3 deals will stay, but lose the link to this record." The counts come from the server before the dialog is confirmed. Deleting an activity asks first too.

