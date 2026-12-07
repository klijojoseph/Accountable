from datetime import date

from fastapi import APIRouter, Response
from sqlalchemy import Connection

from app.db import activities, deals, local_now
from app.deals import create_deal, deal_views, move_deal, pipeline, update_deal
from app.routes.common import (
    DbConn,
    SignedIn,
    Today,
    count_where,
    fetch_one,
    not_found,
)
from app.schemas import DealIn, DealPatch, MoveIn

router = APIRouter(prefix="/api", tags=["deals"])


def _deal(conn: Connection, deal_id: int, today: date) -> dict:
    views = deal_views(conn, today, deals.c.id == deal_id)
    if not views:
        raise not_found("Deal")
    return views[0]


@router.get("/deals")
def list_deals(conn: DbConn, today: Today):
    return deal_views(conn, today)


@router.post("/deals", status_code=201)
def create_deal_route(body: DealIn, conn: DbConn, today: Today, user: SignedIn):
    deal_id = create_deal(conn, body.model_dump(), today, local_now(), user.email)
    return _deal(conn, deal_id, today)


@router.get("/deals/{deal_id}")
def get_deal(deal_id: int, conn: DbConn, today: Today):
    return _deal(conn, deal_id, today)


@router.patch("/deals/{deal_id}")
def update_deal_route(
    deal_id: int, body: DealPatch, conn: DbConn, today: Today, user: SignedIn
):
    fetch_one(conn, deals, deal_id, "Deal")
    update_deal(
        conn,
        deal_id,
        body.model_dump(exclude_unset=True),
        today,
        local_now(),
        user.email,
    )
    return _deal(conn, deal_id, today)


@router.post("/deals/{deal_id}/move")
def move_deal_route(
    deal_id: int, body: MoveIn, conn: DbConn, today: Today, user: SignedIn
):
    fetch_one(conn, deals, deal_id, "Deal")
    move_deal(conn, deal_id, body.stage, body.position, today, local_now(), user.email)
    return _deal(conn, deal_id, today)


@router.get("/deals/{deal_id}/impact")
def deal_impact(deal_id: int, conn: DbConn):
    fetch_one(conn, deals, deal_id, "Deal")
    return {
        "unlinks": [],
        "removes": [
            {
                "record": "activities",
                "count": count_where(conn, activities, activities.c.deal_id == deal_id),
            }
        ],
    }


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: DbConn):
    fetch_one(conn, deals, deal_id, "Deal")
    conn.execute(deals.delete().where(deals.c.id == deal_id))
    return Response(status_code=204)


@router.get("/pipeline")
def get_pipeline(conn: DbConn, today: Today):
    return pipeline(conn, today)
