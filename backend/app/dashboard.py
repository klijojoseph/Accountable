"""Dashboard figures.

The rules are plain functions that take "today" as an argument, so they can be tested without a clock.
build_dashboard reads the database and applies them.
"""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import Connection, select

from app.db import activities, contacts, deals
from app.deals import expected_cents
from app.stages import OPEN_STAGE_NAMES, STAGE_NAMES, is_open

FUNNEL_STAGES = OPEN_STAGE_NAMES + ("Won",)
MONTH_NAMES = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)
RECENT_LIMIT = 10
UPCOMING_DAYS = 7


def month_window(today: date) -> list[tuple[int, int]]:
    """The twelve (year, month) pairs ending with this month."""
    months = []
    for back in range(11, -1, -1):
        total = today.year * 12 + (today.month - 1) - back
        months.append((total // 12, total % 12 + 1))
    return months


def funnel_stages(current: str, history: set[str]) -> list[str]:
    """The funnel bars a deal counts in.

    An open or Won deal counts at every stage up to its current one, so the bars never shrink
    as they go down. A Lost deal counts up to the furthest open stage in its history. A Lost
    deal with no open stage in its history counts nowhere.
    """
    if current == "Lost":
        reached = [STAGE_NAMES.index(s) for s in history if s in OPEN_STAGE_NAMES]
        if not reached:
            return []
        rank = max(reached)
    else:
        rank = STAGE_NAMES.index(current)
    return [stage for stage in FUNNEL_STAGES if STAGE_NAMES.index(stage) <= rank]


def follow_up_buckets(
    follow_ups: list[dict], today: date
) -> tuple[list[dict], list[dict]]:
    """Split open follow-ups into overdue (before today) and coming up (today to seven days ahead)."""
    horizon = today + timedelta(days=UPCOMING_DAYS)
    overdue = sorted(
        (f for f in follow_ups if f["follow_up_date"] < today),
        key=lambda f: f["follow_up_date"],
    )
    upcoming = sorted(
        (f for f in follow_ups if today <= f["follow_up_date"] <= horizon),
        key=lambda f: f["follow_up_date"],
    )
    return overdue, upcoming


def build_dashboard(conn: Connection, today: date) -> dict:
    deal_rows = conn.execute(select(deals)).mappings().all()
    activity_rows = (
        conn.execute(
            select(activities).order_by(
                activities.c.occurred_at.desc(), activities.c.id.desc()
            )
        )
        .mappings()
        .all()
    )
    contact_names = {
        row["id"]: row["name"]
        for row in conn.execute(select(contacts.c.id, contacts.c.name)).mappings()
    }
    deal_names = {row["id"]: row["name"] for row in deal_rows}

    history: dict[int, set[str]] = defaultdict(set)
    for row in activity_rows:
        if row["kind"] == "stage_change":
            history[row["deal_id"]].update({row["from_stage"], row["to_stage"]})

    def record_of(activity) -> dict:
        if activity["deal_id"] is not None:
            return {
                "type": "deal",
                "id": activity["deal_id"],
                "name": deal_names.get(activity["deal_id"]),
            }
        return {
            "type": "contact",
            "id": activity["contact_id"],
            "name": contact_names.get(activity["contact_id"]),
        }

    won = [
        d
        for d in deal_rows
        if d["stage"] == "Won" and d["actual_close_date"] is not None
    ]
    open_deals = [d for d in deal_rows if is_open(d["stage"])]

    won_by_month = []
    for year, month in month_window(today):
        in_month = [
            d
            for d in won
            if d["actual_close_date"].year == year
            and d["actual_close_date"].month == month
        ]
        won_by_month.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "label": MONTH_NAMES[month - 1],
                "count": len(in_month),
                "value_cents": sum(d["value_cents"] for d in in_month),
            }
        )

    won_this_year = [d for d in won if d["actual_close_date"].year == today.year]

    funnel_totals = {stage: 0 for stage in FUNNEL_STAGES}
    for deal in deal_rows:
        for stage in funnel_stages(deal["stage"], history.get(deal["id"], set())):
            funnel_totals[stage] += deal["value_cents"]

    follow_ups = [
        {
            "id": a["id"],
            "description": a["description"],
            "follow_up_date": a["follow_up_date"],
            "days_from_today": (a["follow_up_date"] - today).days,
            "record": record_of(a),
        }
        for a in activity_rows
        if a["kind"] != "stage_change"
        and a["follow_up_date"] is not None
        and not a["is_done"]
    ]
    overdue, upcoming = follow_up_buckets(follow_ups, today)

    return {
        "kpis": {
            "won_this_year": {
                "count": len(won_this_year),
                "value_cents": sum(d["value_cents"] for d in won_this_year),
            },
            "open": {
                "count": len(open_deals),
                "value_cents": sum(d["value_cents"] for d in open_deals),
                "expected_cents": sum(
                    expected_cents(d["value_cents"], d["probability"])
                    for d in open_deals
                ),
            },
            "follow_ups": {"overdue": len(overdue), "upcoming": len(upcoming)},
        },
        "won_by_month": won_by_month,
        "funnel": [
            {"stage": stage, "value_cents": funnel_totals[stage]}
            for stage in FUNNEL_STAGES
        ],
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent": [
            {
                "id": a["id"],
                "kind": a["kind"],
                "description": a["description"],
                "occurred_at": a["occurred_at"],
                "from_stage": a["from_stage"],
                "to_stage": a["to_stage"],
                "record": record_of(a),
            }
            for a in activity_rows[:RECENT_LIMIT]
        ],
    }
