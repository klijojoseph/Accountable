"""Dashboard figures: won revenue by month, funnel, follow-ups and recent activity."""

from datetime import date, timedelta

from app.dashboard import follow_up_buckets, funnel_stages, month_window
from app.db import deals
from sqlalchemy import update


def _deal(client, name="Deal", stage="New", value_cents=1_000_00):
    return client.post(
        "/api/deals", json={"name": name, "stage": stage, "value_cents": value_cents}
    ).json()


def _move(client, deal, stage):
    return client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage}).json()


def _close_on(engine, deal, day: date):
    """Set a deal's actual close date directly, to place a win in an earlier month."""
    with engine.begin() as conn:
        conn.execute(
            update(deals).where(deals.c.id == deal["id"]).values(actual_close_date=day)
        )


def _dashboard(client):
    return client.get("/api/dashboard").json()


def _activity(client, follow_up: date | None, done=False, description="Follow up"):
    body = {"kind": "call", "deal_id": None, "description": description}
    deal = _deal(client, name=f"Deal for {description}")
    body["deal_id"] = deal["id"]
    body["follow_up_date"] = follow_up.isoformat() if follow_up else None
    activity = client.post("/api/activities", json=body).json()
    if done:
        client.patch(f"/api/activities/{activity['id']}", json={"is_done": True})
    return activity


def test_month_window_is_the_twelve_months_ending_this_month():
    months = month_window(date(2026, 12, 3))
    assert months[0] == (2026, 1) and months[-1] == (2026, 12)
    assert len(months) == 12
    assert month_window(date(2026, 2, 1))[0] == (2025, 3)


def test_won_by_month_has_twelve_months_with_zeros_and_skips_older_wins(client, engine):
    jan = _deal(client, "January win", stage="Won", value_cents=500_00)
    _close_on(engine, jan, date(2026, 1, 5))
    dec = _deal(client, "December win", stage="Won", value_cents=200_00)
    old = _deal(client, "Last year win", stage="Won", value_cents=900_00)
    _close_on(engine, old, date(2025, 12, 1))

    months = _dashboard(client)["won_by_month"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    assert months[0] == {
        "month": "2026-01",
        "label": "Jan",
        "count": 1,
        "value_cents": 500_00,
    }
    assert months[1]["count"] == 0 and months[1]["value_cents"] == 0
    assert months[11] == {
        "month": "2026-12",
        "label": "Dec",
        "count": 1,
        "value_cents": 200_00,
    }
    assert sum(m["count"] for m in months) == 2
    assert dec["stage"] == "Won"


def test_won_this_year_excludes_earlier_years(client, engine):
    old = _deal(client, "Old win", stage="Won", value_cents=900_00)
    _close_on(engine, old, date(2025, 6, 1))
    _deal(client, "New win", stage="Won", value_cents=300_00)
    won = _dashboard(client)["kpis"]["won_this_year"]
    assert won == {"count": 1, "value_cents": 300_00}


def test_open_pipeline_matches_the_pipeline_totals(client):
    _deal(client, "A", stage="New", value_cents=100_00)
    _deal(client, "B", stage="Negotiation", value_cents=200_00)
    _deal(client, "C", stage="Won", value_cents=50_00)
    open_kpi = _dashboard(client)["kpis"]["open"]
    assert open_kpi == {
        "count": client.get("/api/pipeline").json()["open"]["count"],
        "value_cents": client.get("/api/pipeline").json()["open"]["value_cents"],
        "expected_cents": client.get("/api/pipeline").json()["open"]["expected_cents"],
    }


def test_marking_a_deal_won_moves_the_figures(client):
    deal = _deal(client, value_cents=300_00)
    before = _dashboard(client)["kpis"]
    _move(client, deal, "Won")
    after = _dashboard(client)["kpis"]
    assert after["open"]["count"] == before["open"]["count"] - 1
    assert after["won_this_year"] == {"count": 1, "value_cents": 300_00}


def test_funnel_counts_by_how_far_each_deal_got(client):
    lost = _deal(client, "Lost after proposal", value_cents=100)
    for stage in ("Qualified", "Proposal", "Lost"):
        lost = _move(client, lost, stage)
    _deal(client, "Won", stage="Won", value_cents=1_000)
    _deal(client, "Negotiating", stage="Negotiation", value_cents=10_000)
    reopened = _deal(client, "Reopened", value_cents=100_000)
    reopened = _move(client, reopened, "Won")
    _move(client, reopened, "Negotiation")

    funnel = {bar["stage"]: bar["value_cents"] for bar in _dashboard(client)["funnel"]}
    assert (
        funnel
        == {
            "New": 111_100,
            "Qualified": 111_100,
            "Proposal": 111_100,
            "Negotiation": 111_000,  # the lost deal stopped at Proposal; the reopened one is back in Negotiation
            "Won": 1_000,  # only the deal that is Won
        }
    )


def test_funnel_rules_for_each_kind_of_deal():
    assert funnel_stages("New", set()) == ["New"]
    assert funnel_stages("Negotiation", set()) == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
    ]
    assert funnel_stages("Won", {"New", "Negotiation", "Won"}) == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]
    assert funnel_stages("Lost", {"New", "Qualified", "Lost"}) == ["New", "Qualified"]
    assert (
        funnel_stages("Lost", {"Won", "Lost"}) == []
    )  # Won is not an open stage, so no open stage was reached
    assert funnel_stages("Lost", {"Lost"}) == []


def test_follow_up_boundaries(client, today):
    _activity(client, today - timedelta(days=1), description="yesterday")
    _activity(client, today, description="today")
    _activity(client, today + timedelta(days=7), description="in seven days")
    _activity(client, today + timedelta(days=8), description="in eight days")
    _activity(client, today - timedelta(days=2), done=True, description="done")
    _activity(client, None, description="no follow-up")

    follow_ups = _dashboard(client)["follow_ups"]
    assert [f["description"] for f in follow_ups["overdue"]] == ["yesterday"]
    assert [f["description"] for f in follow_ups["upcoming"]] == [
        "today",
        "in seven days",
    ]


def test_follow_up_buckets_are_sorted_by_date():
    items = [
        {"follow_up_date": date(2026, 12, 6)},
        {"follow_up_date": date(2026, 12, 4)},
        {"follow_up_date": date(2026, 12, 1)},
        {"follow_up_date": date(2026, 11, 20)},
    ]
    overdue, upcoming = follow_up_buckets(items, date(2026, 12, 3))
    assert [f["follow_up_date"] for f in overdue] == [
        date(2026, 11, 20),
        date(2026, 12, 1),
    ]
    assert [f["follow_up_date"] for f in upcoming] == [
        date(2026, 12, 4),
        date(2026, 12, 6),
    ]


def test_recent_activity_is_the_latest_ten_including_stage_changes(client):
    deal = _deal(client, "Busy deal")
    for i in range(12):
        client.post(
            "/api/activities",
            json={
                "kind": "note",
                "deal_id": deal["id"],
                "description": f"Note {i}",
                "occurred_at": f"2026-06-{i + 1:02d}T10:00:00",
            },
        )
    _move(client, deal, "Qualified")

    recent = _dashboard(client)["recent"]
    assert len(recent) == 10
    assert recent[0]["kind"] == "stage_change"
    assert recent[0]["from_stage"] == "New" and recent[0]["to_stage"] == "Qualified"
    assert recent[0]["record"] == {
        "type": "deal",
        "id": deal["id"],
        "name": "Busy deal",
    }
