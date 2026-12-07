from typing import Annotated

from fastapi import APIRouter, Query

from app.routes.common import DbConn
from app.search import MAX_QUERY_LENGTH, search_records

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search")
def search(
    conn: DbConn,
    q: Annotated[str, Query(max_length=MAX_QUERY_LENGTH)] = "",
):
    return search_records(conn, q)
