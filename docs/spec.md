# Spec: Accountable

This is the summary of Accountable as it is built today, and the first thing to read. The detail for each product area is in `docs/specs/`. Read only the area files that the current change touches, and the folder for the current branch under `docs/changes/`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system. It is a sales CRM, and it is meant to grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team. The team shares one Accountable on the web. Each person signs in with an email address and a password, and everyone works on the same organizations, contacts and deals.

It has five sections: a Dashboard, Organizations, Contacts, Deals and a Pipeline board. A search box in the top bar finds any organization, contact or deal. A menu under the signed-in person's initials holds the theme and signing out. It has a light mode and a dark mode, and is built for a laptop or desktop screen.

**Out of scope today:** roles and permissions, so everyone can do everything; a sign-up page, since people are added in Supabase's dashboard; signing in with Google, magic links or a password reset; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; moving the data in the local SQLite file to Supabase.

**Users:** a small team. Everyone who has an account can see and change everything. Sign-in and the data are kept by Supabase. Render hosts the app, and Supabase is the only other outside service it uses.

## Records

Every change is saved as it is made and is still there after a browser refresh and after a restart.

Every organization, contact, deal and activity records who added it and who last changed it. The team sees the same records.

## Index

| Area | File | What it covers |
| --- | --- | --- |
| Running it | `docs/specs/running.md` | Setup, settings, commands and where the data is kept |
| Sign-in and user menu | `docs/specs/sign-in.md` | The sign-in screen, signing out, and the menu under the initials |
| Deployment | `docs/specs/deployment.md` | The Render web service, its start-up and its settings |
| Screens and layout | `docs/specs/screens.md` | The top bar, the left navigation and the desktop layout |
| Organizations | `docs/specs/organizations.md` | The organization record and its screen |
| Contacts | `docs/specs/contacts.md` | The contact record and its screen |
| Deals | `docs/specs/deals.md` | The deal record and its screen |
| Activities and timelines | `docs/specs/activities.md` | Activities, timelines and logging |
| Pipeline | `docs/specs/pipeline.md` | Stages, stage rules, expected revenue, late deals and the board |
| Dashboard | `docs/specs/dashboard.md` | The dashboard figures, charts and lists |
| Deleting | `docs/specs/deleting.md` | Delete rules and the confirm dialog |
| Search | `docs/specs/search.md` | The top-bar search, and search, sort and filter in the tables |
| Display, theme and copy | `docs/specs/display.md` | Money, dates, type, colours, theme and copy |
| Sample data | `docs/specs/sample-data.md` | The sample data loaded on first start |
| Architecture and data model | `docs/specs/architecture.md` | The stack, the data model and the shared stage file |
| API | `docs/specs/api.md` | The routes, sign-in on each route, and the error shape |
| Testing | `docs/specs/testing.md` | What each test suite covers |
