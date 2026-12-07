"""Runs the migrations. The app passes its own connection; the alembic command uses the settings."""

from alembic import context
from app.db import make_engine

config = context.config
connection = config.attributes.get("connection")


def run_migrations() -> None:
    if connection is not None:
        _migrate(connection)
        return
    engine = make_engine()
    with engine.begin() as conn:
        _migrate(conn)


def _migrate(conn) -> None:
    context.configure(connection=conn, target_metadata=None)
    with context.begin_transaction():
        context.run_migrations()


run_migrations()
