from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, insert, select, update

from app.db import activities, contacts, deals, insert_id, local_now
from app.routes.common import DbConn, SignedIn, fetch_one
from app.schemas import ActivityIn, ActivityPatch

router = APIRouter(prefix="/api", tags=["activities"])


def _activity(conn: Connection, activity_id: int) -> dict:
    return dict(fetch_one(conn, activities, activity_id, "Activity"))


def _editable(conn: Connection, activity_id: int) -> dict:
    activity = _activity(conn, activity_id)
    if activity["kind"] == "stage_change":
        raise HTTPException(
            status_code=409,
            detail={
                "code": "read_only",
                "message": "Stage changes are a record of what happened, so they cannot be changed or deleted.",
            },
        )
    return activity


def _timeline(conn: Connection, column, record_id: int) -> list[dict]:
    rows = conn.execute(
        select(activities)
        .where(column == record_id)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    ).mappings()
    return [dict(row) for row in rows]


@router.post("/activities", status_code=201)
def create_activity(body: ActivityIn, conn: DbConn, user: SignedIn):
    if body.contact_id is not None:
        fetch_one(conn, contacts, body.contact_id, "Contact")
    if body.deal_id is not None:
        fetch_one(conn, deals, body.deal_id, "Deal")
    now = local_now()
    activity_id = insert_id(
        conn,
        insert(activities).values(
            kind=body.kind,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=body.occurred_at or now,
            follow_up_date=body.follow_up_date,
            is_done=False,
            created_at=now,
            updated_at=now,
            created_by=user.email,
            updated_by=user.email,
        ),
    )
    return _activity(conn, activity_id)


@router.patch("/activities/{activity_id}")
def update_activity(
    activity_id: int, body: ActivityPatch, conn: DbConn, user: SignedIn
):
    _editable(conn, activity_id)
    changes = body.model_dump(exclude_unset=True)
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, updated_at=local_now(), updated_by=user.email)
        )
    return _activity(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: DbConn):
    _editable(conn, activity_id)
    conn.execute(activities.delete().where(activities.c.id == activity_id))
    return Response(status_code=204)


@router.get("/contacts/{contact_id}/timeline")
def contact_timeline(contact_id: int, conn: DbConn):
    fetch_one(conn, contacts, contact_id, "Contact")
    return _timeline(conn, activities.c.contact_id, contact_id)


@router.get("/deals/{deal_id}/timeline")
def deal_timeline(deal_id: int, conn: DbConn):
    fetch_one(conn, deals, deal_id, "Deal")
    return _timeline(conn, activities.c.deal_id, deal_id)
