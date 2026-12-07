import { screen, within } from "@testing-library/react";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { deal, EMPTY_DASHBOARD, pipelineOf } from "../testing/fixtures";
import type { FollowUp, RecentActivity } from "../api";

function followUp(id: number, overrides: Partial<FollowUp> = {}): FollowUp {
  return {
    id,
    description: `Call ${id}`,
    follow_up_date: "2026-12-01",
    days_from_today: -5,
    record: { type: "deal", id: 7, name: "Website rebuild" },
    ...overrides,
  };
}

describe("Dashboard", () => {
  it("shows the figures, the funnel and the open pipeline", async () => {
    mockApi({
      "GET /api/dashboard": {
        ...EMPTY_DASHBOARD,
        kpis: {
          won_this_year: { count: 2, value_cents: 500_000 },
          open: { count: 3, value_cents: 1_200_000, expected_cents: 300_000 },
          follow_ups: { overdue: 1, upcoming: 2 },
        },
        funnel: [
          { stage: "New", value_cents: 1_000_000 },
          { stage: "Won", value_cents: 500_000 },
        ],
      },
      "GET /api/pipeline": pipelineOf([deal({ value_cents: 1_000_000 })]),
    });
    renderApp("/");
    const kpi = async (label: string) =>
      (await screen.findByText(label, { selector: ".label" })).closest<HTMLElement>(".kpi")!;
    expect(within(await kpi("Won this year")).getByText("$5,000")).toBeInTheDocument();
    expect(within(await kpi("Won this year")).getByText("2 deals won")).toBeInTheDocument();
    expect(within(await kpi("Open pipeline")).getByText("3 open deals")).toBeInTheDocument();
    expect(within(await kpi("Expected revenue")).getByText("$3,000")).toBeInTheDocument();
    expect(within(await kpi("Follow-ups")).getByText("1 overdue")).toBeInTheDocument();
    expect(within(await kpi("Follow-ups")).getByText("2 coming up in the next 7 days")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Open pipeline by stage" })).toBeInTheDocument();
  });

  it("shows a loading message, then a message if the dashboard cannot be loaded", async () => {
    mockApi({ "GET /api/dashboard": apiError(500, "error", "Broken."), "GET /api/pipeline": pipelineOf([]) });
    renderApp("/");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByText("The dashboard could not be loaded.")).toBeInTheDocument();
  });

  it("lists overdue follow-ups first and says how many are not shown", async () => {
    const overdue = [1, 2, 3, 4, 5, 6].map((id) => followUp(id));
    mockApi({
      "GET /api/dashboard": {
        ...EMPTY_DASHBOARD,
        follow_ups: { overdue, upcoming: [followUp(7, { days_from_today: 2 })] },
      },
      "GET /api/pipeline": pipelineOf([]),
    });
    renderApp("/");
    expect(await screen.findByText("Call 1")).toBeInTheDocument();
    expect(screen.getAllByText("Overdue")).toHaveLength(5);
    expect(screen.queryByText("Call 6")).not.toBeInTheDocument();
    expect(screen.getByText("2 more not shown.")).toBeInTheDocument();
  });

  it("links follow-ups and recent activity to their records, and fills in missing names", async () => {
    const recent: RecentActivity[] = [
      {
        id: 1,
        kind: "call",
        description: "",
        occurred_at: "2026-12-02T10:00:00",
        from_stage: null,
        to_stage: null,
        record: { type: "contact", id: 3, name: "Ada Lovelace" },
      },
      {
        id: 2,
        kind: "note",
        description: "No name on this one",
        occurred_at: "2026-12-02T11:00:00",
        from_stage: null,
        to_stage: null,
        record: { type: "deal", id: 9, name: null },
      },
    ];
    mockApi({
      "GET /api/dashboard": {
        ...EMPTY_DASHBOARD,
        follow_ups: {
          overdue: [followUp(1, { description: "", record: { type: "deal", id: 7, name: null } })],
          upcoming: [],
        },
        recent,
      },
      "GET /api/pipeline": pipelineOf([]),
    });
    renderApp("/");
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/3");
    expect(screen.getByText("call")).toBeInTheDocument();
    expect(screen.getByText("No name on this one")).toBeInTheDocument();
    expect(screen.getByText("Follow up")).toBeInTheDocument();
    expect(screen.getAllByText("Unnamed")).toHaveLength(2);
  });

  it("says when there is nothing to follow up or log", async () => {
    mockApi({ "GET /api/dashboard": EMPTY_DASHBOARD, "GET /api/pipeline": pipelineOf([]) });
    renderApp("/");
    expect(await screen.findByText("No follow-ups due.")).toBeInTheDocument();
    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  });

  it("colours the funnel and the stacked bar from the stage tokens", async () => {
    mockApi({
      "GET /api/dashboard": {
        ...EMPTY_DASHBOARD,
        funnel: [
          { stage: "New", value_cents: 1_000_000 },
          { stage: "Won", value_cents: 500_000 },
        ],
      },
      "GET /api/pipeline": pipelineOf([deal({ stage: "New", value_cents: 1_000_000 })]),
    });
    renderApp("/");
    const wonRow = (await screen.findByText("Won", { selector: "span" })).closest<HTMLElement>(".frow")!;
    expect(wonRow.querySelector<HTMLElement>(".track i")!.style.background).toBe("var(--stage-won)");
    const newSegment = await screen.findByTitle(/^New:/);
    expect(newSegment.style.background).toBe("var(--stage-new)");
    expect(newSegment.style.color).toBe("var(--stage-new-text)");
  });

  it("renders in dark mode", async () => {
    document.documentElement.dataset.theme = "dark";
    mockApi({ "GET /api/dashboard": EMPTY_DASHBOARD, "GET /api/pipeline": pipelineOf([]) });
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    delete document.documentElement.dataset.theme;
  });
});
