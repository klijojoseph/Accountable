"""Activities, follow-ups and timelines."""

from conftest import TODAY


def _contact(client, name="Dana Okafor"):
    return client.post("/api/contacts", json={"name": name}).json()


def _deal(client, name="Pilot"):
    return client.post(
        "/api/deals", json={"name": name, "stage": "New", "value_cents": 1_000_00}
    ).json()


def _log(client, **body):
    response = client.post("/api/activities", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_activity_on_a_contact_appears_in_its_timeline_newest_first(client):
    contact = _contact(client)
    _log(
        client,
        kind="note",
        contact_id=contact["id"],
        description="First",
        occurred_at="2026-11-01T09:00:00",
    )
    _log(
        client,
        kind="call",
        contact_id=contact["id"],
        description="Second",
        occurred_at="2026-11-20T09:00:00",
    )
    _log(
        client,
        kind="email",
        contact_id=contact["id"],
        description="Third",
        occurred_at="2026-11-10T09:00:00",
    )

    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert [entry["description"] for entry in timeline] == ["Second", "Third", "First"]


def test_follow_up_date_is_saved_and_can_be_marked_done(client):
    deal = _deal(client)
    activity = _log(
        client,
        kind="call",
        deal_id=deal["id"],
        description="Chase",
        follow_up_date="2026-12-05",
    )
    assert activity["follow_up_date"] == "2026-12-05"
    assert activity["is_done"] is False

    done = client.patch(
        f"/api/activities/{activity['id']}", json={"is_done": True}
    ).json()
    assert done["is_done"] is True


def test_activity_must_belong_to_one_contact_or_one_deal(client):
    contact, deal = _contact(client), _deal(client)
    assert client.post("/api/activities", json={"kind": "note"}).status_code == 422
    both = client.post(
        "/api/activities",
        json={"kind": "note", "contact_id": contact["id"], "deal_id": deal["id"]},
    )
    assert both.status_code == 422


def test_activity_for_an_unknown_record_is_not_found(client):
    response = client.post("/api/activities", json={"kind": "note", "deal_id": 999})
    assert response.status_code == 404


def test_stage_change_cannot_be_created_through_the_api(client):
    deal = _deal(client)
    response = client.post(
        "/api/activities", json={"kind": "stage_change", "deal_id": deal["id"]}
    )
    assert response.status_code == 422


def test_a_note_can_be_edited_and_deleted(client):
    deal = _deal(client)
    note = _log(client, kind="note", deal_id=deal["id"], description="Draft")
    edited = client.patch(
        f"/api/activities/{note['id']}", json={"description": "Final", "kind": "call"}
    ).json()
    assert edited["description"] == "Final" and edited["kind"] == "call"

    assert client.delete(f"/api/activities/{note['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}/timeline").json() == []


def test_a_contact_timeline_does_not_show_its_deals_activities(client):
    contact = _contact(client)
    deal = _deal(client)
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": contact["id"]})
    _log(client, kind="call", deal_id=deal["id"], description="About the deal")
    _log(client, kind="note", contact_id=contact["id"], description="About the person")

    contact_timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    deal_timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["description"] for e in contact_timeline] == ["About the person"]
    assert [e["description"] for e in deal_timeline] == ["About the deal"]


def test_timeline_for_an_unknown_record_is_not_found(client):
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404


def test_occurred_at_defaults_to_now_when_not_given(client):
    deal = _deal(client)
    activity = _log(client, kind="note", deal_id=deal["id"], description="Quick note")
    assert activity["occurred_at"] is not None
    assert activity["occurred_at"][:4] >= TODAY.isoformat()[:4]
