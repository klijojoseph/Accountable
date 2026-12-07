import type { Deal, Pipeline, PipelineColumn, Stage } from "./api";
import { applyMove, columnTotals, expectedCents, openTotals } from "./board";

function deal(id: number, stage: Stage, valueCents: number, probability: number): Deal {
  return {
    id,
    name: `Deal ${id}`,
    stage,
    position: 0,
    organization: null,
    main_contact: null,
    value_cents: valueCents,
    probability,
    expected_cents: expectedCents(valueCents, probability),
    expected_close_date: null,
    actual_close_date: null,
    is_open: stage !== "Won" && stage !== "Lost",
    is_late: false,
  } as Deal;
}

function column(stage: Stage, probability: number, deals: Deal[]): PipelineColumn {
  return { stage, probability, deals, ...columnTotals(stage, deals, probability) };
}

function samplePipeline(): Pipeline {
  const columns = [
    column("New", 10, [deal(1, "New", 100_000, 10), deal(2, "New", 50_000, 10)]),
    column("Qualified", 25, [deal(3, "Qualified", 80_000, 25)]),
    column("Proposal", 50, []),
    column("Negotiation", 75, []),
    column("Won", 100, [deal(4, "Won", 20_000, 100)]),
    column("Lost", 0, []),
  ];
  return { columns, open: openTotals(columns) };
}

describe("expectedCents", () => {
  it("rounds half up to whole cents, as the server does", () => {
    expect(expectedCents(10_001, 50)).toBe(5001);
    expect(expectedCents(100_000, 10)).toBe(10_000);
    expect(expectedCents(0, 75)).toBe(0);
  });
});

describe("columnTotals", () => {
  it("gives an expected value for an open stage", () => {
    const totals = columnTotals("New", [deal(1, "New", 100_000, 10), deal(2, "New", 50_000, 10)], 10);
    expect(totals).toEqual({ count: 2, value_cents: 150_000, expected_cents: 15_000 });
  });

  it("gives no expected value for a closed stage", () => {
    const totals = columnTotals("Won", [deal(4, "Won", 20_000, 100)], 100);
    expect(totals.expected_cents).toBeNull();
    expect(totals.value_cents).toBe(20_000);
  });
});

describe("openTotals", () => {
  it("leaves out Won and Lost", () => {
    expect(openTotals(samplePipeline().columns)).toEqual({
      count: 3,
      value_cents: 230_000,
      expected_cents: 10_000 + 5_000 + 20_000,
    });
  });
});

describe("applyMove", () => {
  it("moves a deal to another stage, at the stage's default probability", () => {
    const next = applyMove(samplePipeline(), 1, "Proposal", 0);
    const proposal = next.columns.find((c) => c.stage === "Proposal")!;
    expect(proposal.deals.map((d) => d.id)).toEqual([1]);
    expect(proposal.deals[0].probability).toBe(50);
    expect(proposal.expected_cents).toBe(50_000);
    expect(next.columns.find((c) => c.stage === "New")!.count).toBe(1);
  });

  it("puts the deal at the position it was dropped on", () => {
    const next = applyMove(samplePipeline(), 3, "New", 0);
    expect(next.columns.find((c) => c.stage === "New")!.deals.map((d) => d.id)).toEqual([3, 1, 2]);
  });

  it("moves a deal into a closed stage with no expected value", () => {
    const next = applyMove(samplePipeline(), 1, "Won", 1);
    const won = next.columns.find((c) => c.stage === "Won")!;
    expect(won.deals.map((d) => d.id)).toEqual([4, 1]);
    expect(won.expected_cents).toBeNull();
    expect(next.open.count).toBe(2);
  });

  it("updates the open totals after the move", () => {
    const before = samplePipeline();
    const after = applyMove(before, 1, "Negotiation", 0);
    expect(after.open.value_cents).toBe(before.open.value_cents);
    // Negotiation: deal 1 at 75% = 75,000. New: deal 2 at 10% = 5,000. Qualified: deal 3 at 25% = 20,000.
    expect(after.open.expected_cents).toBe(75_000 + 5_000 + 20_000);
  });

  it("returns the same pipeline when the deal is not found", () => {
    const before = samplePipeline();
    expect(applyMove(before, 999, "New", 0)).toBe(before);
  });
});
