"""A stage move locks the deals in the columns it changes, so two moves at once cannot renumber a column together.

A unit test cannot show a race, so the manual check moves two cards at once on Supabase. These tests check the
lock is asked for on Postgres, and that the lock is harmless on SQLite.
"""

from app.deals import _lock_columns
from sqlalchemy.dialects import postgresql


def test_a_move_asks_postgres_to_lock_the_rows_of_both_columns():
    sql = str(_lock_columns("New", "Qualified").compile(dialect=postgresql.dialect()))
    assert "FOR UPDATE" in sql
    assert "IN (" in sql


def test_the_lock_is_harmless_on_sqlite(engine):
    from app.db import local_now
    from app.deals import create_deal
    from conftest import TODAY

    with engine.begin() as conn:
        deal_id = create_deal(
            conn,
            {"name": "Pilot", "stage": "New", "value_cents": 100_00},
            TODAY,
            local_now(),
            "x@example.com",
        )
        conn.execute(_lock_columns("New", "Qualified")).all()
    assert deal_id
