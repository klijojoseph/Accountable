"""Database engine and table definitions. Queries are built with SQLAlchemy Core.

Schema changes are Alembic migrations in backend/migrations. The table definitions below
describe the same schema, and a test checks that the two agree.
"""

import os
from datetime import datetime
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Insert,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    inspect,
)

from app.stages import STAGE_NAMES

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = ROOT / "data" / "accountable.db"
ALEMBIC_INI = ROOT / "backend" / "alembic.ini"
# The first migration. A database made before migrations existed is stamped with it.
FIRST_REVISION = "0001"
CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_KINDS = ("note", "call", "email", "stage_change")


def local_now() -> datetime:
    """The computer's local time, to the second. The app is for one person on one computer, so
    local time is what they read, and it is stored as-is in SQLite."""
    return datetime.now().replace(microsecond=0)


def postgres_url(database_url: str) -> str:
    """The SQLAlchemy form of a Postgres address, using the psycopg driver."""
    for prefix in ("postgresql://", "postgres://"):
        if database_url.startswith(prefix):
            return "postgresql+psycopg://" + database_url[len(prefix) :]
    return database_url


def make_engine(path: Path | str | None = None) -> Engine:
    """The engine for the database. An explicit path is always a SQLite file.

    Otherwise DATABASE_URL picks Postgres (Supabase), and ACCOUNTABLE_DB or the default file
    picks SQLite for local mode.
    """
    if path is None and os.environ.get("DATABASE_URL"):
        return _postgres_engine(postgres_url(os.environ["DATABASE_URL"]))
    db_path = Path(path or os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB_PATH)
    return _sqlite_engine(db_path)


def _postgres_engine(url: str) -> Engine:
    # Supabase's pooler does not support server-side prepared statements.
    return create_engine(
        url, pool_pre_ping=True, connect_args={"prepare_threshold": None}
    )


def _sqlite_engine(db_path: Path) -> Engine:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{db_path.as_posix()}", connect_args={"timeout": 5}
    )

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()

    return engine


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def _who_columns() -> tuple[Column, Column]:
    """Who added a record and who last changed it: the signed-in email address, or empty for sample data."""
    return (Column("created_by", String), Column("updated_by", String))


metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_who_columns(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")
    ),
    Column("status", String, nullable=False),
    CheckConstraint(_in_list("status", CONTACT_STATUSES), name="contact_status_valid"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_who_columns(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")
    ),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String, nullable=False),
    CheckConstraint(_in_list("stage", STAGE_NAMES), name="deal_stage_valid"),
    Column("position", Integer, nullable=False),
    Column("value_cents", Integer, nullable=False),
    CheckConstraint("value_cents >= 0", name="deal_value_not_negative"),
    Column("probability", Integer, nullable=False),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability_range"),
    Column("expected_close_date", Date),
    Column("actual_close_date", Date),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    Index("ix_deals_stage_position", "stage", "position"),
    *_who_columns(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String, nullable=False),
    CheckConstraint(_in_list("kind", ACTIVITY_KINDS), name="activity_kind_valid"),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    # Exactly one of contact and deal, so an activity always belongs to a record.
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)", name="activity_one_target"
    ),
    Column("description", Text, nullable=False, default=""),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("is_done", Boolean, nullable=False, default=False),
    # Only stage_change entries use these two columns.
    Column("from_stage", String),
    Column("to_stage", String),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_who_columns(),
)


def insert_id(conn: Connection, statement: Insert) -> int:
    """Run an insert and return the new row's integer id."""
    key = conn.execute(statement).inserted_primary_key
    if key is None or key[0] is None:
        raise RuntimeError("The insert did not return an id.")
    return key[0]


def _alembic_config(connection: Connection | None = None) -> Config:
    config = Config(str(ALEMBIC_INI))
    if connection is not None:
        config.attributes["connection"] = connection
    return config


def create_schema(engine: Engine) -> None:
    """Bring the database up to the latest migration. A database that predates migrations is stamped first."""
    with engine.begin() as conn:
        tables = inspect(conn).get_table_names()
        config = _alembic_config(conn)
        if "organizations" in tables and "alembic_version" not in tables:
            command.stamp(config, FIRST_REVISION)
        command.upgrade(config, "head")
