"""Organizations, contacts and deals over the API: create, read, update, delete, impact."""

from datetime import timedelta

from conftest import TODAY


def _org(client, name="Acme", **extra):
    return client.post("/api/organizations", json={"name": name, **extra}).json()


def _contact(client, name="Dana Okafor", **extra):
    return client.post("/api/contacts", json={"name": name, **extra}).json()


def _deal(client, name="Pilot", stage="New", value_cents=1_000_00, **extra):
    return client.post(
        "/api/deals",
        json={"name": name, "stage": stage, "value_cents": value_cents, **extra},
    ).json()


def test_organization_can_be_created_listed_edited_and_deleted(client):
    org = _org(client, "Acme", industry="Software")
    assert org["name"] == "Acme" and org["industry"] == "Software"

    listed = client.get("/api/organizations").json()
    assert [o["name"] for o in listed] == ["Acme"]
    assert listed[0]["contacts_count"] == 0 and listed[0]["deals_count"] == 0

    updated = client.patch(
        f"/api/organizations/{org['id']}", json={"website": "acme.example"}
    ).json()
    assert updated["website"] == "acme.example" and updated["name"] == "Acme"

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_name_is_required_and_cannot_be_cleared(client):
    response = client.post("/api/organizations", json={"name": ""})
    assert response.status_code == 422
    assert "name" in response.json()["error"]["fields"]

    org = _org(client)
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert response.status_code == 422


def test_deleting_an_organization_unlinks_its_contacts_and_deals(client):
    org = _org(client)
    contact = _contact(client, organization_id=org["id"])
    deal = _deal(client, organization_id=org["id"])

    impact = client.get(f"/api/organizations/{org['id']}/impact").json()
    assert {"record": "contacts", "count": 1} in impact["unlinks"]
    assert {"record": "deals", "count": 1} in impact["unlinks"]

    client.delete(f"/api/organizations/{org['id']}")
    assert (
        client.get(f"/api/contacts/{contact['id']}").json()["organization_id"] is None
    )
    assert client.get(f"/api/deals/{deal['id']}").json()["organization"] is None


def test_contacts_default_to_lead_and_filter_by_status(client):
    _contact(client, "Lead Person")
    _contact(client, "Qualified Person", status="qualified")
    _contact(client, "Customer Person", status="customer")

    assert [
        c["name"]
        for c in client.get("/api/contacts", params={"status": "customer"}).json()
    ] == ["Customer Person"]
    assert [
        c["name"] for c in client.get("/api/contacts", params={"status": "lead"}).json()
    ] == ["Lead Person"]
    assert len(client.get("/api/contacts").json()) == 3
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_contact_page_shows_its_organization_and_deals(client):
    org = _org(client, "Acme")
    contact = _contact(client, organization_id=org["id"])
    _deal(client, "Pilot", main_contact_id=contact["id"])

    page = client.get(f"/api/contacts/{contact['id']}").json()
    assert page["organization_name"] == "Acme"
    assert [d["name"] for d in page["deals"]] == ["Pilot"]


def test_deal_needs_only_a_name_stage_and_value(client):
    deal = _deal(client)
    assert deal["organization"] is None and deal["main_contact"] is None
    assert deal["probability"] == 10  # New's default
    assert deal["expected_cents"] == 100_00  # 10% of $1,000

    response = client.post("/api/deals", json={"name": "No value", "stage": "New"})
    assert response.status_code == 422
    assert "value_cents" in response.json()["error"]["fields"]


def test_deal_probability_can_be_set_by_hand(client):
    deal = _deal(client, probability=35)
    assert deal["probability"] == 35
    assert deal["expected_cents"] == 350_00


def test_open_deal_past_its_expected_close_date_is_late(client, today):
    late = _deal(
        client, "Late", expected_close_date=(today - timedelta(days=3)).isoformat()
    )
    on_time = _deal(
        client, "On time", expected_close_date=(today + timedelta(days=3)).isoformat()
    )
    won = _deal(
        client,
        "Won",
        stage="Won",
        expected_close_date=(today - timedelta(days=3)).isoformat(),
    )
    assert late["is_late"] is True
    assert on_time["is_late"] is False
    assert won["is_late"] is False


def test_won_deal_gets_an_actual_close_date_of_today(client, today):
    won = _deal(client, stage="Won")
    assert won["actual_close_date"] == TODAY.isoformat()
    assert won["probability"] == 100


def test_deal_fields_can_be_edited(client):
    deal = _deal(client, "Pilot")
    updated = client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Renewal", "value_cents": 2_000_00}
    ).json()
    assert updated["name"] == "Renewal" and updated["value_cents"] == 2_000_00


def test_deal_delete_asks_impact_and_removes_its_activities(client):
    deal = _deal(client)
    client.post(
        "/api/activities",
        json={"kind": "note", "deal_id": deal["id"], "description": "Kickoff"},
    )

    impact = client.get(f"/api/deals/{deal['id']}/impact").json()
    assert impact["removes"] == [{"record": "activities", "count": 1}]

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_contact_delete_removes_its_activities_and_unlinks_its_deals(client):
    contact = _contact(client)
    deal = _deal(client, main_contact_id=contact["id"])
    client.post("/api/activities", json={"kind": "call", "contact_id": contact["id"]})

    impact = client.get(f"/api/contacts/{contact['id']}/impact").json()
    assert {"record": "deals", "count": 1} in impact["unlinks"]
    assert {"record": "activities", "count": 1} in impact["removes"]

    client.delete(f"/api/contacts/{contact['id']}")
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact"] is None


def test_errors_use_one_shape(client):
    body = client.get("/api/deals/999").json()
    assert body == {"error": {"code": "not_found", "message": "Deal not found."}}
