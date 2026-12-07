import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type Dashboard as DashboardData, type FollowUp, type Pipeline, type RecentActivity } from "../api";
import { date, money, moneyShort, shortDate } from "../format";
import { STAGE_BY_NAME, stageFill, stageText } from "../stages";

const LIST_LIMIT = 5;

function recordPath(record: { type: "deal" | "contact"; id: number }): string {
  return record.type === "deal" ? `/deals/${record.id}` : `/contacts/${record.id}`;
}

function percentOf(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function FollowUpRow({ item, overdue }: { item: FollowUp; overdue: boolean }) {
  return (
    <div className="row">
      <div>
        <div className="title">{item.description || "Follow up"}</div>
        <div className="meta">
          <Link to={recordPath(item.record)}>{item.record.name ?? "Unnamed"}</Link> · due {date(item.follow_up_date)}
        </div>
      </div>
      <span className={`pill ${overdue ? "rasp" : "blue"}`}>{overdue ? "Overdue" : "Coming up"}</span>
    </div>
  );
}

function RecentRow({ item }: { item: RecentActivity }) {
  return (
    <div className="row">
      <div>
        <div className="title">{item.description || item.kind}</div>
        <div className="meta">
          {item.record.name ? <Link to={recordPath(item.record)}>{item.record.name}</Link> : "Unnamed"}
        </div>
      </div>
      <span className="num meta">{shortDate(item.occurred_at)}</span>
    </div>
  );
}

export function Dashboard() {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<DashboardData>("/api/dashboard") });
  const pipeline = useQuery({ queryKey: ["pipeline"], queryFn: () => api.get<Pipeline>("/api/pipeline") });

  if (dashboard.isError) return <p className="empty">The dashboard could not be loaded.</p>;
  if (!dashboard.data) return <p className="empty">Loading…</p>;
  const data = dashboard.data;
  const { kpis } = data;

  const today = new Date();
  const todayLabel = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const thisMonth = today.toLocaleDateString("en-US", { month: "long" });

  const maxFunnel = Math.max(1, ...data.funnel.map((f) => f.value_cents));
  const openColumns = (pipeline.data?.columns ?? []).filter((c) => STAGE_BY_NAME[c.stage].isOpen);
  const expected = kpis.open.expected_cents;
  const followTotal = kpis.follow_ups.overdue + kpis.follow_ups.upcoming;

  const followUps = [
    ...data.follow_ups.overdue.map((f) => ({ f, overdue: true })),
    ...data.follow_ups.upcoming.map((f) => ({ f, overdue: false })),
  ];

  return (
    <section className="section">
      <div className="head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">How sales are going this year.</p>
        </div>
        <div className="date">{todayLabel}</div>
      </div>

      <div className="kpis">
        <div className="panel kpi">
          <div className="label">Won this year</div>
          <div className="value num">{money(kpis.won_this_year.value_cents)}</div>
          <div className="note">
            {kpis.won_this_year.count} {kpis.won_this_year.count === 1 ? "deal" : "deals"} won
          </div>
          <div className="bar">
            <i
              style={{
                width: `${percentOf(kpis.won_this_year.value_cents, kpis.won_this_year.value_cents + kpis.open.value_cents)}%`,
                background: "var(--green)",
              }}
            />
          </div>
        </div>
        <div className="panel kpi">
          <div className="label">Open pipeline</div>
          <div className="value num">{money(kpis.open.value_cents)}</div>
          <div className="note">
            {kpis.open.count} open {kpis.open.count === 1 ? "deal" : "deals"}
          </div>
          <div className="bar">
            <i style={{ width: "100%", background: "var(--blue)" }} />
          </div>
        </div>
        <div className="panel kpi">
          <div className="label">Expected revenue</div>
          <div className="value num">{money(expected)}</div>
          <div className="note">Value times probability of close</div>
          <div className="bar">
            <i style={{ width: `${percentOf(expected, kpis.open.value_cents)}%`, background: "var(--gold)" }} />
          </div>
        </div>
        <div className="panel kpi">
          <div className="label">Follow-ups</div>
          <div className="value num">{kpis.follow_ups.overdue} overdue</div>
          <div className="note">{kpis.follow_ups.upcoming} coming up in the next 7 days</div>
          <div className="bar">
            <i style={{ width: `${percentOf(kpis.follow_ups.overdue, followTotal)}%`, background: "var(--rasp)" }} />
          </div>
        </div>
      </div>

      <div className="grid-21">
        <div className="panel">
          <h2>Won revenue by month</h2>
          <p className="hint">Last 12 months, by close date. {thisMonth} is to date.</p>
          <div className="trend-chart" style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.won_by_month} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v: number) => moneyShort(v)}
                />
                <Tooltip
                  formatter={(value) => money(Number(value))}
                  contentStyle={{
                    backgroundColor: "var(--panel)",
                    border: "1px solid var(--tooltip-border)",
                    color: "var(--ink)",
                  }}
                  itemStyle={{ color: "var(--green)" }}
                />
                <Area
                  type="monotone"
                  dataKey="value_cents"
                  name="Won"
                  strokeWidth={2}
                  fillOpacity={0.15}
                  dot={{ r: 4, strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <h2>Sales funnel</h2>
          <p className="hint">Value that has reached each stage</p>
          <div className="funnel">
            {data.funnel.map((step) => (
              <div key={step.stage} className="frow">
                <span>{step.stage}</span>
                <div className="track">
                  <i
                    style={{
                      width: `${Math.round((step.value_cents / maxFunnel) * 100)}%`,
                      background: stageFill(step.stage),
                    }}
                  />
                </div>
                <span className="value-cell num">{money(step.value_cents)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>Pipeline by stage</h2>
        <p className="hint">Open deals, sized by value</p>
        <div className="stack" role="img" aria-label="Open pipeline by stage">
          {openColumns
            .filter((c) => c.value_cents > 0)
            .map((c) => (
              <div
                key={c.stage}
                style={{
                  flexGrow: c.value_cents,
                  background: stageFill(c.stage),
                  color: stageText(c.stage),
                }}
                title={`${c.stage}: ${money(c.value_cents)}`}
              >
                {c.stage} {money(c.value_cents)}
              </div>
            ))}
        </div>
        <div className="stack-legend">
          <span>New to Negotiation: {money(kpis.open.value_cents)} open</span>
          <span>Expected revenue: {money(expected)}</span>
        </div>
      </div>

      <div className="grid-11">
        <div className="panel">
          <h2>Follow-ups</h2>
          <p className="hint">Overdue first, then the next 7 days</p>
          <div className="list">
            {followUps.slice(0, LIST_LIMIT).map(({ f, overdue }) => (
              <FollowUpRow key={`${f.id}-${overdue}`} item={f} overdue={overdue} />
            ))}
            {followUps.length === 0 ? <p className="empty">No follow-ups due.</p> : null}
            {followUps.length > LIST_LIMIT ? (
              <p className="hint">{followUps.length - LIST_LIMIT} more not shown.</p>
            ) : null}
          </div>
        </div>
        <div className="panel">
          <h2>Recent activity</h2>
          <p className="hint">Calls, emails, notes and stage changes</p>
          <div className="list">
            {data.recent.slice(0, LIST_LIMIT).map((item) => (
              <RecentRow key={item.id} item={item} />
            ))}
            {data.recent.length === 0 ? <p className="empty">Nothing logged yet.</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
