import type { Deal, Pipeline, PipelineColumn, Stage } from "./api";
import { STAGE_BY_NAME } from "./stages";

/** Same rounding as the server: half up, in whole cents. */
export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

/** Totals for one column, recalculated from its deals. Closed columns have no expected value. */
export function columnTotals(
  stage: Stage,
  deals: Deal[],
  probability: number,
): Omit<PipelineColumn, "stage" | "probability" | "deals"> {
  const value = deals.reduce((sum, d) => sum + d.value_cents, 0);
  const isOpen = STAGE_BY_NAME[stage].isOpen;
  return {
    count: deals.length,
    value_cents: value,
    expected_cents: isOpen ? deals.reduce((sum, d) => sum + expectedCents(d.value_cents, probability), 0) : null,
  };
}

/** Open totals across all open columns. Won and Lost are left out. */
export function openTotals(columns: PipelineColumn[]): Pipeline["open"] {
  return columns
    .filter((c) => STAGE_BY_NAME[c.stage].isOpen)
    .reduce(
      (sum, c) => ({
        count: sum.count + c.count,
        value_cents: sum.value_cents + c.value_cents,
        expected_cents: sum.expected_cents + (c.expected_cents ?? 0),
      }),
      { count: 0, value_cents: 0, expected_cents: 0 },
    );
}

/**
 * The pipeline after a deal moves to `toIndex` in `toStage`. This is shown straight away,
 * before the server replies. The server's answer replaces it when the request settles.
 */
export function applyMove(pipeline: Pipeline, dealId: number, toStage: Stage, toIndex: number): Pipeline {
  let moving: Deal | undefined;
  const stripped = pipeline.columns.map((column) => {
    const found = column.deals.find((d) => d.id === dealId);
    if (found) moving = found;
    return { ...column, deals: column.deals.filter((d) => d.id !== dealId) };
  });
  if (!moving) return pipeline;

  const targetProbability = stripped.find((c) => c.stage === toStage)?.probability ?? moving.probability;
  const placed: Deal = {
    ...moving,
    stage: toStage,
    probability: targetProbability,
    expected_cents: expectedCents(moving.value_cents, targetProbability),
  };

  const columns = stripped.map((column) => {
    const deals = [...column.deals];
    if (column.stage === toStage) deals.splice(Math.min(toIndex, deals.length), 0, placed);
    return { ...column, deals, ...columnTotals(column.stage, deals, column.probability) };
  });
  return { columns, open: openTotals(columns) };
}
