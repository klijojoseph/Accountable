"""Stage moves, probability and close-date rules, positions, expected revenue and pipeline totals."""

from app.deals import expected_cents
from conftest import TODAY


def _deal(client, name="Pilot", stage="New", value_cents=1_000_00, **extra):
    return client.post(
        "/api/deals",
        json={"name": name, "stage": stage, "value_cents": value_cents, **extra},
    ).json()


def _move(client, deal, stage, position=None):
    body = {"stage": stage}
    if position is not None:
        body["position"] = position
    response = client.post(f"/api/deals/{deal['id']}/move", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def _column(client, stage):
    columns = client.get("/api/pipeline").json()["columns"]
    return next(c for c in columns if c["stage"] == stage)


def _names(client, stage):
    return [d["name"] for d in _column(client, stage)["deals"]]


def _history(client, deal):
    return [
        e
        for e in client.get(f"/api/deals/{deal['id']}/timeline").json()
        if e["kind"] == "stage_change"
    ]


def test_moving_to_a_stage_sets_its_default_probability(client):
    deal = _deal(client, probability=35)
    moved = _move(client, deal, "Proposal")
    assert moved["stage"] == "Proposal"
    assert moved["probability"] == 50


def test_moving_into_won_sets_the_close_date_to_today(client):
    deal = _deal(client)
    won = _move(client, deal, "Won")
    assert won["actual_close_date"] == TODAY.isoformat()
    assert won["probability"] == 100


def test_moving_from_won_to_lost_sets_the_close_date_again(client):
    won = _move(client, _deal(client), "Won")
    lost = _move(client, won, "Lost")
    assert lost["stage"] == "Lost"
    assert lost["actual_close_date"] == TODAY.isoformat()
    assert lost["probability"] == 0


def test_reopening_a_closed_deal_clears_its_close_date_and_resets_its_probability(
    client,
):
    deal = _move(client, _deal(client), "Lost")
    assert deal["probability"] == 0
    reopened = _move(client, deal, "Negotiation")
    assert reopened["actual_close_date"] is None
    assert reopened["probability"] == 75


def test_reordering_within_a_column_keeps_stage_and_probability(client):
    deal = _deal(client, probability=35)
    _deal(client, "Second")
    _deal(client, "Third")
    moved = _move(client, deal, "New", position=2)
    assert moved["stage"] == "New"
    assert moved["probability"] == 35
    assert _history(client, deal) == []


def test_a_card_can_be_dropped_at_the_top_middle_and_bottom(client):
    a, b, _, d = (_deal(client, name) for name in ("A", "B", "C", "D"))
    _move(client, d, "New", position=0)
    assert _names(client, "New") == ["D", "A", "B", "C"]
    _move(client, a, "New", position=2)
    assert _names(client, "New") == ["D", "B", "A", "C"]
    _move(client, b, "New", position=99)
    assert _names(client, "New") == ["D", "A", "C", "B"]


def test_positions_have_no_gaps_after_a_move_between_columns(client):
    a, b, _ = (_deal(client, name) for name in ("A", "B", "C"))
    _move(client, b, "Qualified")
    _move(client, a, "Qualified", position=0)
    columns = client.get("/api/pipeline").json()["columns"]
    for column in columns:
        assert [d["position"] for d in column["deals"]] == list(
            range(len(column["deals"]))
        )
    assert _names(client, "New") == ["C"]
    assert _names(client, "Qualified") == ["A", "B"]


def test_a_deal_added_to_a_column_starts_at_that_stage(client):
    deal = _deal(client, "Added", stage="Negotiation")
    assert deal["stage"] == "Negotiation"
    assert deal["probability"] == 75
    assert deal["position"] == 0
    assert _history(client, deal) == []


def test_patching_the_stage_follows_the_same_rules(client):
    deal = _deal(client)
    patched = client.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"}).json()
    assert patched["probability"] == 100
    assert patched["actual_close_date"] == TODAY.isoformat()
    assert len(_history(client, deal)) == 1


def test_each_stage_change_writes_one_history_entry_with_from_and_to(client):
    deal = _deal(client)
    _move(client, deal, "Qualified")
    _move(client, deal, "Proposal")
    entries = _history(client, deal)
    assert len(entries) == 2
    assert {(e["from_stage"], e["to_stage"]) for e in entries} == {
        ("New", "Qualified"),
        ("Qualified", "Proposal"),
    }
    assert {e["description"] for e in entries} == {
        "Moved from New to Qualified",
        "Moved from Qualified to Proposal",
    }


def test_stage_history_entries_cannot_be_edited_or_deleted(client):
    deal = _deal(client)
    _move(client, deal, "Qualified")
    entry = _history(client, deal)[0]
    assert (
        client.patch(
            f"/api/activities/{entry['id']}", json={"description": "x"}
        ).status_code
        == 409
    )
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409


def test_expected_revenue_is_value_times_probability_rounded_to_the_cent():
    assert expected_cents(10_001, 25) == 2_500  # 2500.25 rounds down
    assert expected_cents(1, 50) == 1  # 0.5 rounds up
    assert expected_cents(3, 50) == 2  # 1.5 rounds up
    assert expected_cents(1_000_00, 75) == 750_00


def test_pipeline_totals_count_open_deals_only(client):
    _deal(client, "A", value_cents=100_00)  # New, 10%
    _deal(client, "B", stage="Negotiation", value_cents=200_00)  # 75%
    _deal(client, "C", stage="Won", value_cents=50_00)
    _deal(client, "D", stage="Lost", value_cents=70_00)

    board = client.get("/api/pipeline").json()
    assert board["open"] == {
        "count": 2,
        "value_cents": 300_00,
        "expected_cents": 10_00 + 150_00,
    }
    assert _column(client, "Won")["value_cents"] == 50_00
    assert _column(client, "Won")["expected_cents"] is None
    assert _column(client, "Lost")["expected_cents"] is None
    assert _column(client, "Negotiation")["expected_cents"] == 150_00


def test_moving_an_unknown_deal_or_to_an_unknown_stage_fails(client):
    assert client.post("/api/deals/999/move", json={"stage": "New"}).status_code == 404
    deal = _deal(client)
    assert (
        client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": "Pending"}
        ).status_code
        == 422
    )
