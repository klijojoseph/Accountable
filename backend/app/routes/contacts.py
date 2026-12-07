from fastapi import APIRouter, Response
from sqlalchemy import Connection, insert, select, update

from app.db import activities, contacts, deals, insert_id, local_now, organizations
from app.deals import deal_views
from app.routes.common import (
    DbConn,
    SignedIn,
    Today,
    count_where,
    fetch_one,
    not_found,
)
from app.schemas import ContactIn, ContactPatch, ContactStatus

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def _contact_query():
    return select(
        contacts,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(
            organizations, contacts.c.organization_id == organizations.c.id
        )
    )


def _contact(conn: Connection, contact_id: int) -> dict:
    row = (
        conn.execute(_contact_query().where(contacts.c.id == contact_id))
        .mappings()
        .first()
    )
    if row is None:
        raise not_found("Contact")
    return dict(row)


@router.get("")
def list_contacts(conn: DbConn, status: ContactStatus | None = None):
    statement = _contact_query().order_by(contacts.c.name)
    if status is not None:
        statement = statement.where(contacts.c.status == status)
    return [dict(row) for row in conn.execute(statement).mappings()]


@router.post("", status_code=201)
def create_contact(body: ContactIn, conn: DbConn, user: SignedIn):
    now = local_now()
    contact_id = insert_id(
        conn,
        insert(contacts).values(
            **body.model_dump(),
            created_at=now,
            updated_at=now,
            created_by=user.email,
            updated_by=user.email,
        ),
    )
    return _contact(conn, contact_id)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: DbConn, today: Today):
    contact = _contact(conn, contact_id)
    contact["deals"] = deal_views(
        conn, today, deals.c.main_contact_id == contact_id, order_by=(deals.c.name,)
    )
    return contact


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactPatch, conn: DbConn, user: SignedIn):
    _contact(conn, contact_id)
    changes = body.model_dump(exclude_unset=True)
    if changes:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**changes, updated_at=local_now(), updated_by=user.email)
        )
    return _contact(conn, contact_id)


@router.get("/{contact_id}/impact")
def contact_impact(contact_id: int, conn: DbConn):
    _contact(conn, contact_id)
    return {
        "unlinks": [
            {
                "record": "deals",
                "count": count_where(
                    conn, deals, deals.c.main_contact_id == contact_id
                ),
            },
        ],
        # A contact's own activities go with it: every activity must belong to a record.
        "removes": [
            {
                "record": "activities",
                "count": count_where(
                    conn, activities, activities.c.contact_id == contact_id
                ),
            },
        ],
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: DbConn):
    fetch_one(conn, contacts, contact_id, "Contact")
    conn.execute(contacts.delete().where(contacts.c.id == contact_id))
    return Response(status_code=204)
