"""Top-bar search: organizations, contacts and deals whose names contain the text, ignoring case.

The text is matched as plain characters: % and _ in what the person typed are escaped, so they do not act as
wildcards. lower() on both sides makes the match ignore case the same way on SQLite and Postgres.
"""

from sqlalchemy import Connection, func, select

from app.db import contacts, deals, organizations

MAX_RESULTS = 5
MAX_QUERY_LENGTH = 100
_ESCAPE = "\\"


def _like_pattern(text: str) -> str:
    escaped = (
        text.lower()
        .replace(_ESCAPE, _ESCAPE * 2)
        .replace("%", _ESCAPE + "%")
        .replace("_", _ESCAPE + "_")
    )
    return f"%{escaped}%"


def _matching(column, text: str):
    return func.lower(column).like(_like_pattern(text), escape=_ESCAPE)


def _result(row) -> dict:
    return {"id": row["id"], "name": row["name"], "detail": row["detail"]}


def search_records(conn: Connection, text: str) -> dict[str, list[dict]]:
    text = text.strip()
    if not text:
        return {"organizations": [], "contacts": [], "deals": []}

    organization_rows = conn.execute(
        select(
            organizations.c.id,
            organizations.c.name,
            organizations.c.industry.label("detail"),
        )
        .where(_matching(organizations.c.name, text))
        .order_by(organizations.c.name, organizations.c.id)
        .limit(MAX_RESULTS)
    ).mappings()

    contact_rows = conn.execute(
        select(
            contacts.c.id,
            contacts.c.name,
            func.coalesce(
                select(organizations.c.name)
                .where(organizations.c.id == contacts.c.organization_id)
                .scalar_subquery(),
                "",
            ).label("detail"),
        )
        .where(_matching(contacts.c.name, text))
        .order_by(contacts.c.name, contacts.c.id)
        .limit(MAX_RESULTS)
    ).mappings()

    deal_rows = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage.label("detail"))
        .where(_matching(deals.c.name, text))
        .order_by(deals.c.name, deals.c.id)
        .limit(MAX_RESULTS)
    ).mappings()

    return {
        "organizations": [_result(row) for row in organization_rows],
        "contacts": [_result(row) for row in contact_rows],
        "deals": [_result(row) for row in deal_rows],
    }
