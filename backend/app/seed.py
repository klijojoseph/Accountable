"""Sample data. `npm run seed` resets the database to it; an empty database gets it on first start.

Dates are generated relative to a given "today", so won deals fall in past months and follow-ups are
due soon or overdue whenever the data is made. A fixed random seed keeps the structure the same each time.
"""

import os
import random
import sys
from datetime import date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import Connection, Engine, delete, func, insert, select
from sqlalchemy.exc import OperationalError

from app.db import (
    activities,
    contacts,
    create_schema,
    deals,
    insert_id,
    local_now,
    make_engine,
    organizations,
)
from app.settings import load_env_file
from app.stages import DEFAULT_PROBABILITY, OPEN_STAGE_NAMES, STAGE_NAMES

SEED = 42

ORGANIZATIONS = [
    ("Northwind Logistics", "Logistics"),
    ("Helix Foods", "Food and drink"),
    ("Harbor Lane Hotels", "Hospitality"),
    ("Brightline Studio", "Media"),
    ("Cobalt Energy", "Energy"),
    ("Marlow Textiles", "Manufacturing"),
    ("Atlas Retail", "Retail"),
    ("Greyfield Legal", "Legal"),
    ("Bluewater Health", "Healthcare"),
    ("Ironbridge Systems", "Software"),
    ("Summit Dental", "Healthcare"),
    ("Quarry Bank Schools", "Education"),
]

FIRST_NAMES = [
    "Dana",
    "Marcus",
    "Priya",
    "Tom",
    "Elena",
    "Sam",
    "Aisha",
    "Kevin",
    "Lena",
    "Omar",
    "Grace",
    "Felix",
    "Maya",
    "Ravi",
    "Irene",
    "Diego",
    "Chloe",
    "Hugo",
    "Nadia",
    "Peter",
    "Sofia",
    "Ben",
    "Leila",
    "Jonas",
    "Hannah",
    "Ken",
    "Rosa",
    "Ivan",
    "Mia",
    "Oscar",
    "Zara",
    "Liam",
    "Noor",
    "Theo",
    "Ana",
    "Jack",
    "Imani",
    "Ruben",
    "Ella",
    "Sami",
]
LAST_NAMES = [
    "Okafor",
    "Lee",
    "Raman",
    "Brooks",
    "Novak",
    "Haddad",
    "Chen",
    "Murphy",
    "Berg",
    "Ahmed",
    "Silva",
    "Fischer",
    "Park",
    "Costa",
    "Iyer",
    "Moreau",
    "Kowalski",
    "Reyes",
    "Nguyen",
    "Walsh",
    "Rossi",
    "Schmidt",
    "Khan",
    "Larsen",
    "Adeyemi",
    "Tanaka",
    "Lopez",
    "Petrov",
    "Quinn",
    "Hughes",
    "Mendes",
    "Olsen",
    "Bauer",
    "Dubois",
    "Kim",
    "Patel",
    "Ortiz",
    "Stone",
    "Varga",
    "Holt",
]
JOB_TITLES = [
    "Operations Manager",
    "Head of Procurement",
    "Finance Director",
    "Sales Lead",
    "IT Manager",
    "Founder",
    "Office Manager",
    "Marketing Director",
    "Chief Operating Officer",
    "Project Manager",
]
DEAL_SUFFIXES = [
    "pilot",
    "renewal",
    "rollout",
    "expansion",
    "audit",
    "licence",
    "upgrade",
    "trial",
]
ACTIVITY_NOTES = [
    "Walked through the proposal by phone",
    "Left a voicemail about timing",
    "Sent the pricing sheet",
    "Agreed next steps for the review",
    "Asked for budget sign-off",
    "Reviewed the contract redlines",
    "Confirmed the start date",
    "Shared the case study they asked for",
]
# Deals per stage: 40 in total, with 3 of the open ones made late.
STAGE_COUNTS = {
    "New": 6,
    "Qualified": 7,
    "Proposal": 7,
    "Negotiation": 6,
    "Won": 8,
    "Lost": 6,
}
LATE_DEAL_COUNT = 3
ACTIVITY_COUNT = 80


def _add(conn: Connection, table, **values) -> int:
    return insert_id(conn, insert(table).values(**values))


def _at(day: date, rng: random.Random, hours: tuple[int, int] = (9, 17)) -> datetime:
    return datetime.combine(day, time(rng.randint(*hours), rng.randint(0, 59)))


def _history_path(stage: str, rng: random.Random) -> list[str]:
    """The stages a deal moved through to reach its current stage, starting at New."""
    if stage in OPEN_STAGE_NAMES:
        return list(OPEN_STAGE_NAMES[: OPEN_STAGE_NAMES.index(stage) + 1])
    if stage == "Lost":
        depth = rng.randint(0, 3)
        return list(OPEN_STAGE_NAMES[: depth + 1]) + ["Lost"]
    return list(OPEN_STAGE_NAMES) + [stage]


def populate(conn: Connection, today: date) -> None:
    """Insert the sample data into empty tables."""
    rng = random.Random(SEED)
    now = local_now()

    org_ids = []
    for name, industry in ORGANIZATIONS:
        slug = name.lower().replace(" ", "-")
        org_ids.append(
            _add(
                conn,
                organizations,
                name=name,
                industry=industry,
                website=f"{slug}.example",
                notes=None,
                created_at=now,
                updated_at=now,
            )
        )

    statuses = ["lead"] * 12 + ["qualified"] * 14 + ["customer"] * 14
    rng.shuffle(statuses)
    contact_ids, contact_names = [], []
    for i, (first, last) in enumerate(zip(FIRST_NAMES, LAST_NAMES)):
        # Five contacts have no organization, such as freelancers.
        organization_id = rng.choice(org_ids) if i % 8 != 7 else None
        contact_ids.append(
            _add(
                conn,
                contacts,
                name=f"{first} {last}",
                email=f"{first.lower()}.{last.lower()}@example.com",
                phone=f"555-01{i:02d}",
                job_title=rng.choice(JOB_TITLES),
                organization_id=organization_id,
                status=statuses[i],
                created_at=now,
                updated_at=now,
            )
        )
        contact_names.append(last)

    stage_plan = [stage for stage, count in STAGE_COUNTS.items() for _ in range(count)]
    rng.shuffle(stage_plan)
    open_indexes = [
        i for i, stage in enumerate(stage_plan) if stage in OPEN_STAGE_NAMES
    ]
    late_indexes = set(open_indexes[:LATE_DEAL_COUNT])
    positions = {stage: 0 for stage in STAGE_NAMES}
    deal_ids = []

    for i, stage in enumerate(stage_plan):
        org_index = rng.randrange(len(ORGANIZATIONS))
        organization_id = org_ids[org_index] if i % 10 != 9 else None
        main_contact_id = (
            contact_ids[rng.randrange(len(contact_ids))] if i % 4 != 3 else None
        )
        suffix = rng.choice(DEAL_SUFFIXES)
        base = (
            ORGANIZATIONS[org_index][0]
            if organization_id
            else contact_names[i % len(contact_names)]
        )
        name = f"{base} {suffix}"
        value_cents = rng.randrange(15_000, 180_001, 500) * 100

        if stage in ("Won", "Lost"):
            actual_close = today - timedelta(days=rng.randint(1, 340))
            expected_close = actual_close
            history_end = actual_close
        else:
            actual_close = None
            if i in late_indexes:  # open, but the expected close date has passed
                expected_close = today - timedelta(days=rng.randint(5, 40))
            else:
                expected_close = today + timedelta(days=rng.randint(3, 150))
            history_end = today - timedelta(days=rng.randint(3, 60))
        history_start = history_end - timedelta(days=rng.randint(20, 70))

        position = positions[stage]
        positions[stage] += 1
        deal_id = _add(
            conn,
            deals,
            name=name,
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            stage=stage,
            position=position,
            value_cents=value_cents,
            probability=DEFAULT_PROBABILITY[stage],
            expected_close_date=expected_close,
            actual_close_date=actual_close,
            created_at=now,
            updated_at=now,
        )
        deal_ids.append(deal_id)

        path = _history_path(stage, rng)
        steps = list(pairwise(path))
        span = (history_end - history_start).days
        for k, (from_stage, to_stage) in enumerate(steps):
            day = history_start + timedelta(days=span * (k + 1) // len(steps))
            _add(
                conn,
                activities,
                kind="stage_change",
                deal_id=deal_id,
                contact_id=None,
                description=f"Moved from {from_stage} to {to_stage}",
                occurred_at=_at(day, rng),
                follow_up_date=None,
                is_done=False,
                from_stage=from_stage,
                to_stage=to_stage,
                created_at=now,
                updated_at=now,
            )

    for i in range(ACTIVITY_COUNT):
        on_deal = rng.random() < 0.5
        if i < 6:  # overdue follow-ups
            follow_up, done = today - timedelta(days=rng.randint(1, 15)), False
        elif i < 12:  # coming up in the next seven days
            follow_up, done = today + timedelta(days=rng.randint(0, 7)), False
        elif i < 16:  # done follow-ups
            follow_up, done = today - timedelta(days=rng.randint(2, 20)), True
        elif i < 22:  # later follow-ups
            follow_up, done = today + timedelta(days=rng.randint(8, 60)), False
        else:
            follow_up, done = None, False
        _add(
            conn,
            activities,
            kind=rng.choice(["note", "call", "email"]),
            deal_id=rng.choice(deal_ids) if on_deal else None,
            contact_id=None if on_deal else rng.choice(contact_ids),
            description=rng.choice(ACTIVITY_NOTES),
            occurred_at=_at(today - timedelta(days=rng.randint(0, 60)), rng, (8, 17)),
            follow_up_date=follow_up,
            is_done=done,
            from_stage=None,
            to_stage=None,
            created_at=now,
            updated_at=now,
        )


def reset(engine: Engine, today: date) -> None:
    """Delete every record and load the sample data."""
    with engine.begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))
        populate(conn, today)


def seed_if_empty(engine: Engine, today: date) -> None:
    """Create the schema, and load sample data if there are no organizations yet."""
    create_schema(engine)
    with engine.connect() as conn:
        count = conn.execute(
            select(func.count()).select_from(organizations)
        ).scalar_one()
    if count == 0:
        reset(engine, today)


def main() -> int:
    load_env_file()
    if os.environ.get("DATABASE_URL"):
        print(
            "npm run seed erases the local database, and DATABASE_URL points at the shared Supabase database. "
            "It will not run against it.",
            file=sys.stderr,
        )
        return 1
    engine = make_engine()
    create_schema(engine)
    try:
        reset(engine, date.today())
    except OperationalError as error:
        if "locked" in str(error).lower():
            print(
                "The database is in use. Stop Accountable (npm run dev), then run npm run seed again.",
                file=sys.stderr,
            )
            return 1
        raise
    print(f"Sample data loaded into {engine.url.database}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
