"""Who added each record and who last changed it. The signed-in person is taken from the token only."""

from contextlib import ExitStack

import pytest
from app.seed import reset
from conftest import TODAY, sign_token
from fastapi.testclient import TestClient

ADA = "ada@example.com"
GRACE = "grace@example.com"


@pytest.fixture
def as_user(app, signing_key):
    """Returns a client for a signed-in person, so one test can act as two people."""
    with ExitStack() as stack:

        def make(email: str) -> TestClient:
            token = sign_token(signing_key, email=email)
            return stack.enter_context(
                TestClient(app, headers={"Authorization": f"Bearer {token}"})
            )

        yield make


@pytest.fixture
def ada(as_user) -> TestClient:
    return as_user(ADA)


@pytest.fixture
def grace(as_user) -> TestClient:
    return as_user(GRACE)


def _assert_who(record, added_by, changed_by):
    assert record["created_by"] == added_by
    assert record["updated_by"] == changed_by


def test_an_organization_shows_who_added_it_and_who_changed_it(ada, grace):
    organization = ada.post("/api/organizations", json={"name": "Acme"}).json()
    _assert_who(organization, ADA, ADA)

    changed = grace.patch(
        f"/api/organizations/{organization['id']}", json={"industry": "Retail"}
    ).json()
    _assert_who(changed, ADA, GRACE)


def test_a_contact_shows_who_added_it_and_who_changed_it(ada, grace):
    contact = ada.post("/api/contacts", json={"name": "Dana Okafor"}).json()
    _assert_who(contact, ADA, ADA)

    changed = grace.patch(
        f"/api/contacts/{contact['id']}", json={"status": "customer"}
    ).json()
    _assert_who(changed, ADA, GRACE)


def test_a_deal_shows_who_added_it_and_who_changed_it(ada, grace):
    deal = ada.post("/api/deals", json={"name": "Pilot", "value_cents": 100_00}).json()
    _assert_who(deal, ADA, ADA)

    changed = grace.patch(
        f"/api/deals/{deal['id']}", json={"value_cents": 200_00}
    ).json()
    _assert_who(changed, ADA, GRACE)


def test_a_stage_move_records_the_mover_on_the_deal_and_on_its_stage_change(ada, grace):
    deal = ada.post("/api/deals", json={"name": "Pilot", "value_cents": 100_00}).json()
    moved = grace.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "Qualified"}
    ).json()
    _assert_who(moved, ADA, GRACE)

    timeline = ada.get(f"/api/deals/{deal['id']}/timeline").json()
    stage_change = next(item for item in timeline if item["kind"] == "stage_change")
    _assert_who(stage_change, GRACE, GRACE)


def test_a_stage_change_through_a_patch_records_the_changer(ada, grace):
    deal = ada.post("/api/deals", json={"name": "Pilot", "value_cents": 100_00}).json()
    grace.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    timeline = ada.get(f"/api/deals/{deal['id']}/timeline").json()
    stage_change = next(item for item in timeline if item["kind"] == "stage_change")
    _assert_who(stage_change, GRACE, GRACE)


def test_an_activity_shows_who_added_it_and_who_changed_it(ada, grace):
    contact = ada.post("/api/contacts", json={"name": "Dana Okafor"}).json()
    activity = ada.post(
        "/api/activities",
        json={"kind": "call", "contact_id": contact["id"], "description": "Called"},
    ).json()
    _assert_who(activity, ADA, ADA)

    changed = grace.patch(
        f"/api/activities/{activity['id']}", json={"is_done": True}
    ).json()
    _assert_who(changed, ADA, GRACE)


def test_a_deal_view_carries_who_added_and_changed_it(ada, grace):
    deal = ada.post("/api/deals", json={"name": "Pilot", "value_cents": 100_00}).json()
    grace.patch(f"/api/deals/{deal['id']}", json={"value_cents": 150_00})
    listed = next(
        item for item in ada.get("/api/deals").json() if item["id"] == deal["id"]
    )
    _assert_who(listed, ADA, GRACE)


def test_a_body_that_names_someone_else_is_ignored(ada):
    organization = ada.post(
        "/api/organizations",
        json={"name": "Acme", "created_by": GRACE, "updated_by": GRACE},
    ).json()
    _assert_who(organization, ADA, ADA)

    changed = ada.patch(
        f"/api/organizations/{organization['id']}",
        json={"notes": "Met", "created_by": GRACE, "updated_by": GRACE},
    ).json()
    _assert_who(changed, ADA, ADA)


def test_sample_data_shows_no_one(engine, ada):
    reset(engine, TODAY)
    organizations = ada.get("/api/organizations").json()
    assert organizations
    assert all(
        item["created_by"] is None and item["updated_by"] is None
        for item in organizations
    )
