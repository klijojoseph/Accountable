from collections import Counter

from fastapi import APIRouter, Response
from sqlalchemy import Connection, insert, select, update

from app.db import contacts, deals, insert_id, local_now, organizations
from app.deals import deal_views
from app.routes.common import DbConn, SignedIn, Today, count_where, fetch_one
from app.schemas import OrganizationIn, OrganizationPatch

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _organization(conn: Connection, organization_id: int) -> dict:
    return dict(fetch_one(conn, organizations, organization_id, "Organization"))


@router.get("")
def list_organizations(conn: DbConn):
    rows = (
        conn.execute(select(organizations).order_by(organizations.c.name))
        .mappings()
        .all()
    )
    contact_counts = Counter(
        conn.execute(
            select(contacts.c.organization_id).where(
                contacts.c.organization_id.is_not(None)
            )
        ).scalars()
    )
    deal_counts = Counter(
        conn.execute(
            select(deals.c.organization_id).where(deals.c.organization_id.is_not(None))
        ).scalars()
    )
    return [
        {
            **row,
            "contacts_count": contact_counts[row["id"]],
            "deals_count": deal_counts[row["id"]],
        }
        for row in rows
    ]


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, conn: DbConn, user: SignedIn):
    now = local_now()
    organization_id = insert_id(
        conn,
        insert(organizations).values(
            **body.model_dump(),
            created_at=now,
            updated_at=now,
            created_by=user.email,
            updated_by=user.email,
        ),
    )
    return _organization(conn, organization_id)


@router.get("/{organization_id}")
def get_organization(organization_id: int, conn: DbConn, today: Today):
    organization = _organization(conn, organization_id)
    organization["contacts"] = [
        dict(row)
        for row in conn.execute(
            select(
                contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status
            )
            .where(contacts.c.organization_id == organization_id)
            .order_by(contacts.c.name)
        ).mappings()
    ]
    organization["deals"] = deal_views(
        conn,
        today,
        deals.c.organization_id == organization_id,
        order_by=(deals.c.name,),
    )
    return organization


@router.patch("/{organization_id}")
def update_organization(
    organization_id: int, body: OrganizationPatch, conn: DbConn, user: SignedIn
):
    _organization(conn, organization_id)
    changes = body.model_dump(exclude_unset=True)
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=local_now(), updated_by=user.email)
        )
    return _organization(conn, organization_id)


@router.get("/{organization_id}/impact")
def organization_impact(organization_id: int, conn: DbConn):
    _organization(conn, organization_id)
    return {
        "unlinks": [
            {
                "record": "contacts",
                "count": count_where(
                    conn, contacts, contacts.c.organization_id == organization_id
                ),
            },
            {
                "record": "deals",
                "count": count_where(
                    conn, deals, deals.c.organization_id == organization_id
                ),
            },
        ],
        "removes": [],
    }


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: DbConn):
    _organization(conn, organization_id)
    conn.execute(organizations.delete().where(organizations.c.id == organization_id))
    return Response(status_code=204)
