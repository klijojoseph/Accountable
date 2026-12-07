"""Deal rules: probability, close dates, pipeline positions and stage history.

Every change to a deal's stage goes through move_deal, so the rules apply the same way
whether the stage changes on the board, in the deal form, or through the API.
"""

from datetime import date, datetime

from sqlalchemy import Connection, func, insert, select, update

from app.db import activities, contacts, deals, insert_id, organizations
from app.stages import CLOSED_STAGE_NAMES, DEFAULT_PROBABILITY, STAGE_NAMES, is_open


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability of close, rounded to the cent."""
    return (value_cents * probability + 50) // 100


def _deal_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("main_contact_name"),
    ).select_from(
        deals.outerjoin(
            organizations, deals.c.organization_id == organizations.c.id
        ).outerjoin(contacts, deals.c.main_contact_id == contacts.c.id)
    )


def _view(row, today: date) -> dict:
    stage = row["stage"]
    late = (
        is_open(stage)
        and row["expected_close_date"] is not None
        and row["expected_close_date"] < today
    )
    return {
        "id": row["id"],
        "name": row["name"],
        "stage": stage,
        "position": row["position"],
        "organization": {"id": row["organization_id"], "name": row["organization_name"]}
        if row["organization_id"] is not None
        else None,
        "main_contact": {"id": row["main_contact_id"], "name": row["main_contact_name"]}
        if row["main_contact_id"] is not None
        else None,
        "value_cents": row["value_cents"],
        "probability": row["probability"],
        "expected_cents": expected_cents(row["value_cents"], row["probability"]),
        "expected_close_date": row["expected_close_date"],
        "actual_close_date": row["actual_close_date"],
        "is_open": is_open(stage),
        "is_late": late,
        "created_by": row["created_by"],
        "updated_by": row["updated_by"],
    }


def deal_views(conn: Connection, today: date, *where, order_by=None) -> list[dict]:
    statement = _deal_select().where(*where).order_by(*(order_by or (deals.c.id,)))
    return [_view(row._mapping, today) for row in conn.execute(statement)]


def create_deal(
    conn: Connection, values: dict, today: date, now: datetime, by: str
) -> int:
    """Add a deal at the end of its stage's column. `by` is the signed-in person's email address."""
    stage = values["stage"]
    position = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.stage == stage)
    ).scalar_one()
    probability = values.get("probability")
    if probability is None:
        probability = DEFAULT_PROBABILITY[stage]
    return insert_id(
        conn,
        insert(deals).values(
            name=values["name"],
            organization_id=values.get("organization_id"),
            main_contact_id=values.get("main_contact_id"),
            stage=stage,
            position=position,
            value_cents=values["value_cents"],
            probability=probability,
            expected_close_date=values.get("expected_close_date"),
            actual_close_date=None if is_open(stage) else today,
            created_at=now,
            updated_at=now,
            created_by=by,
            updated_by=by,
        ),
    )


def _write_column(conn: Connection, deal_ids: list[int], stage: str) -> None:
    for position, deal_id in enumerate(deal_ids):
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(stage=stage, position=position)
        )


def _lock_columns(*stages: str):
    """Lock the deals in the affected columns until the move ends, so two moves at once cannot renumber a column together.

    Rows are locked in id order, so two moves cannot wait on each other. Postgres takes the locks. SQLite ignores
    FOR UPDATE and already runs one write at a time.
    """
    return (
        select(deals.c.id)
        .where(deals.c.stage.in_(set(stages)))
        .order_by(deals.c.id)
        .with_for_update()
    )


def move_deal(
    conn: Connection,
    deal_id: int,
    to_stage: str,
    to_position: int | None,
    today: date,
    now: datetime,
    by: str,
) -> None:
    """Move a deal to a stage and position, then apply the stage rules.

    A position past the end of the column means the bottom. Reordering within a column
    keeps the stage and the probability.
    """
    current = conn.execute(
        select(deals.c.stage, deals.c.actual_close_date).where(deals.c.id == deal_id)
    ).one()
    from_stage = current.stage
    conn.execute(_lock_columns(from_stage, to_stage)).all()

    target_ids = list(
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == to_stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
    )
    index = (
        len(target_ids) if to_position is None else min(to_position, len(target_ids))
    )
    target_ids.insert(index, deal_id)
    _write_column(conn, target_ids, to_stage)

    if from_stage == to_stage:
        return

    source_ids = list(
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == from_stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
    )
    _write_column(conn, source_ids, from_stage)

    actual_close = current.actual_close_date
    if from_stage in CLOSED_STAGE_NAMES:
        actual_close = None  # leaving Won or Lost clears the close date
    if to_stage in CLOSED_STAGE_NAMES and actual_close is None:
        actual_close = today
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            probability=DEFAULT_PROBABILITY[to_stage],
            actual_close_date=actual_close,
            updated_at=now,
            updated_by=by,
        )
    )
    conn.execute(
        insert(activities).values(
            kind="stage_change",
            deal_id=deal_id,
            contact_id=None,
            description=f"Moved from {from_stage} to {to_stage}",
            occurred_at=now,
            follow_up_date=None,
            is_done=False,
            from_stage=from_stage,
            to_stage=to_stage,
            created_at=now,
            updated_at=now,
            created_by=by,
            updated_by=by,
        )
    )


def update_deal(
    conn: Connection,
    deal_id: int,
    changes: dict,
    today: date,
    now: datetime,
    by: str,
) -> None:
    """Apply a partial update. A stage change goes through move_deal, and a probability set here wins over the stage default."""
    stage = changes.pop("stage", None)
    if stage is not None:
        current_stage = conn.execute(
            select(deals.c.stage).where(deals.c.id == deal_id)
        ).scalar_one()
        if stage != current_stage:
            move_deal(conn, deal_id, stage, None, today, now, by)
    if changes:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**changes, updated_at=now, updated_by=by)
        )


def pipeline(conn: Connection, today: date) -> dict:
    """The six columns with their deals and totals. Totals count open deals only."""
    views = deal_views(conn, today, order_by=(deals.c.position, deals.c.id))
    columns = []
    open_value = open_expected = open_count = 0
    for stage in STAGE_NAMES:
        cards = [view for view in views if view["stage"] == stage]
        value = sum(card["value_cents"] for card in cards)
        is_open_column = is_open(stage)
        expected = (
            sum(card["expected_cents"] for card in cards) if is_open_column else None
        )
        columns.append(
            {
                "stage": stage,
                "probability": DEFAULT_PROBABILITY[stage],
                "count": len(cards),
                "value_cents": value,
                "expected_cents": expected,
                "deals": cards,
            }
        )
        if is_open_column:
            open_value += value
            open_expected += (
                expected or 0
            )  # an open column always has its expected total
            open_count += len(cards)
    return {
        "columns": columns,
        "open": {
            "count": open_count,
            "value_cents": open_value,
            "expected_cents": open_expected,
        },
    }
