"""Shared dependencies and helpers for the route modules."""

from collections.abc import Iterator
from datetime import date
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, Table, func, select

from app.auth import CurrentUser, get_current_user


def get_conn(request: Request) -> Iterator[Connection]:
    """One database transaction per request: committed on success, rolled back on error."""
    with request.app.state.engine.begin() as conn:
        yield conn


def get_today(request: Request) -> date:
    return request.app.state.today()


# The route parameters that every handler gets from the dependencies above.
DbConn = Annotated[Connection, Depends(get_conn)]
Today = Annotated[date, Depends(get_today)]
SignedIn = Annotated[CurrentUser, Depends(get_current_user)]


def not_found(record: str) -> HTTPException:
    return HTTPException(
        status_code=404, detail={"code": "not_found", "message": f"{record} not found."}
    )


def fetch_one(conn: Connection, table: Table, record_id: int, record: str):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise not_found(record)
    return row


def count_where(conn: Connection, table: Table, *where) -> int:
    return conn.execute(
        select(func.count()).select_from(table).where(*where)
    ).scalar_one()
