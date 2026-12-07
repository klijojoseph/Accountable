from collections import Counter
from datetime import timedelta

from app.db import activities, contacts, deals, organizations
from app.seed import STAGE_COUNTS, reset, seed_if_empty
from conftest import TODAY
from sqlalchemy import func, select


def _user_activities(conn):
    return (
        conn.execute(select(activities).where(activities.c.kind != "stage_change"))
        .mappings()
        .all()
    )


def test_sample_data_has_the_medium_size(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        assert (
            conn.execute(select(func.count()).select_from(organizations)).scalar_one()
            == 12
        )
        assert (
            conn.execute(select(func.count()).select_from(contacts)).scalar_one() == 40
        )
        assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == 40
        assert len(_user_activities(conn)) == 80


def test_every_stage_has_deals_in_the_planned_counts(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        stages = Counter(conn.execute(select(deals.c.stage)).scalars().all())
    assert dict(stages) == STAGE_COUNTS


def test_some_open_deals_are_late(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        late = conn.execute(
            select(deals.c.id).where(
                deals.c.stage.in_(["New", "Qualified", "Proposal", "Negotiation"]),
                deals.c.expected_close_date < TODAY,
            )
        ).all()
    assert len(late) == 3


def test_follow_ups_are_overdue_and_coming_up(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        open_follow_ups = [
            a["follow_up_date"]
            for a in _user_activities(conn)
            if a["follow_up_date"] and not a["is_done"]
        ]
    assert any(d < TODAY for d in open_follow_ups), "expected overdue follow-ups"
    assert any(TODAY <= d <= TODAY + timedelta(days=7) for d in open_follow_ups), (
        "expected follow-ups due in 7 days"
    )


def test_won_deals_are_spread_over_the_past_year(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        closed = (
            conn.execute(
                select(deals.c.actual_close_date).where(deals.c.stage == "Won")
            )
            .scalars()
            .all()
        )
    assert all(TODAY - timedelta(days=365) <= d <= TODAY for d in closed)
    assert len({(d.year, d.month) for d in closed}) >= 4


def test_closed_deals_have_stage_history_ending_in_their_stage(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        closed = conn.execute(
            select(deals.c.id, deals.c.stage).where(deals.c.stage.in_(["Won", "Lost"]))
        ).all()
        for deal_id, stage in closed:
            steps = (
                conn.execute(
                    select(activities.c.to_stage)
                    .where(
                        activities.c.deal_id == deal_id,
                        activities.c.kind == "stage_change",
                    )
                    .order_by(activities.c.occurred_at)
                )
                .scalars()
                .all()
            )
            assert steps and steps[-1] == stage


def test_reset_gives_the_same_sample_data_each_time(engine):
    reset(engine, TODAY)
    with engine.connect() as conn:
        first = conn.execute(
            select(deals.c.name, deals.c.stage, deals.c.value_cents)
        ).all()
    reset(engine, TODAY)
    with engine.connect() as conn:
        second = conn.execute(
            select(deals.c.name, deals.c.stage, deals.c.value_cents)
        ).all()
    assert first == second


def test_seed_if_empty_leaves_existing_data_alone(engine):
    reset(engine, TODAY)
    with engine.begin() as conn:
        conn.execute(
            organizations.insert().values(
                name="Extra", created_at=TODAY, updated_at=TODAY, notes=None
            )
        )
    seed_if_empty(engine, TODAY)
    with engine.connect() as conn:
        assert (
            conn.execute(select(func.count()).select_from(organizations)).scalar_one()
            == 13
        )


def test_seed_if_empty_loads_data_into_a_new_database(engine):
    seed_if_empty(engine, TODAY)
    with engine.connect() as conn:
        assert (
            conn.execute(select(func.count()).select_from(organizations)).scalar_one()
            == 12
        )
