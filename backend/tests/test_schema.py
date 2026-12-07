from datetime import datetime

import pytest
from app.db import activities, contacts, deals, organizations
from sqlalchemy import delete, insert, select, update
from sqlalchemy.exc import IntegrityError

NOW = datetime(2026, 12, 3, 9, 0)


def _org(conn, name="Acme"):
    return conn.execute(
        insert(organizations).values(name=name, created_at=NOW, updated_at=NOW)
    ).inserted_primary_key[0]


def _contact(conn, organization_id=None):
    return conn.execute(
        insert(contacts).values(
            name="Dana Okafor",
            organization_id=organization_id,
            status="lead",
            created_at=NOW,
            updated_at=NOW,
        )
    ).inserted_primary_key[0]


def _deal(conn, organization_id=None, main_contact_id=None, stage="New"):
    return conn.execute(
        insert(deals).values(
            name="Pilot",
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            stage=stage,
            position=0,
            value_cents=100_00,
            probability=10,
            created_at=NOW,
            updated_at=NOW,
        )
    ).inserted_primary_key[0]


def _activity(conn, **targets):
    return conn.execute(
        insert(activities).values(
            kind="note",
            description="",
            occurred_at=NOW,
            is_done=False,
            created_at=NOW,
            updated_at=NOW,
            **targets,
        )
    )


def test_activity_must_belong_to_exactly_one_record(engine):
    with engine.begin() as conn:
        contact_id = _contact(conn)
        deal_id = _deal(conn)
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _activity(conn, contact_id=contact_id, deal_id=deal_id)
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _activity(conn)
    with engine.begin() as conn:
        _activity(conn, contact_id=contact_id)


def test_deleting_an_organization_unlinks_its_contacts_and_deals(engine):
    with engine.begin() as conn:
        org_id = _org(conn)
        contact_id = _contact(conn, organization_id=org_id)
        deal_id = _deal(conn, organization_id=org_id)
    with engine.begin() as conn:
        conn.execute(delete(organizations).where(organizations.c.id == org_id))
    with engine.connect() as conn:
        assert (
            conn.execute(
                select(contacts.c.organization_id).where(contacts.c.id == contact_id)
            ).scalar_one()
            is None
        )
        assert (
            conn.execute(
                select(deals.c.organization_id).where(deals.c.id == deal_id)
            ).scalar_one()
            is None
        )


def test_deleting_a_deal_removes_its_activities(engine):
    with engine.begin() as conn:
        deal_id = _deal(conn)
        _activity(conn, deal_id=deal_id)
    with engine.begin() as conn:
        conn.execute(delete(deals).where(deals.c.id == deal_id))
    with engine.connect() as conn:
        assert conn.execute(select(activities.c.id)).all() == []


def test_stage_must_be_one_of_the_six(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _deal(conn, stage="Pending")


def test_probability_must_be_a_percentage(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            update(deals).where(deals.c.id == _deal(conn)).values(probability=120)
        )


def _schema_differences(engine):
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from app.db import metadata

    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        return compare_metadata(context, metadata)


def test_the_migrations_produce_the_tables_the_models_describe(engine):
    assert _schema_differences(engine) == []


def test_an_old_database_is_stamped_then_migrated(tmp_path):
    from alembic import command
    from app.db import _alembic_config, create_schema, make_engine
    from sqlalchemy import inspect

    old = make_engine(tmp_path / "old.db")
    with old.begin() as conn:
        # The schema as it was before migrations: the first migration, with no alembic_version table.
        command.upgrade(_alembic_config(conn), "0001")
        conn.exec_driver_sql("DROP TABLE alembic_version")
    create_schema(old)
    columns = {column["name"] for column in inspect(old).get_columns("deals")}
    assert {"created_by", "updated_by"} <= columns
    assert _schema_differences(old) == []
    old.dispose()


def test_the_seed_refuses_to_run_against_postgres(monkeypatch, capsys):
    from app import seed

    monkeypatch.setenv(
        "DATABASE_URL", "postgresql://user:pass@db.example.test/postgres"
    )
    assert seed.main() == 1
    assert "Supabase" in capsys.readouterr().err
