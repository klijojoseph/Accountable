# Contacts

Part of the Accountable spec. The index is in `docs/spec.md`.

### Contact

A person. Fields: name (required), email, phone, job title, organization (optional) and status. Status is one of `lead`, `qualified` or `customer`. A new contact is a lead. There is no separate list of leads. A contact records who added it and who last changed it.

### Contacts

A table of name, organization, job title, email and status, with a search box, sortable headings and "Add contact". A segmented filter above the table shows All, Lead, Qualified or Customer. Clicking a name opens the contact page: its details, its organization link, its deals, and its timeline with a "Log activity" button. The page shows "Added by" and "Last changed by", each with the email address and date.

