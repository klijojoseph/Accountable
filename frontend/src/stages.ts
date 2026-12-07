import stageData from "../../shared/stages.json";
import type { Stage } from "./api";

export interface StageInfo {
  name: Stage;
  order: number;
  probability: number;
  colour: string;
  isOpen: boolean;
}

/** The six stages in pipeline order, read from shared/stages.json. */
export const STAGES: StageInfo[] = [
  ...stageData.open.map((s) => ({ ...s, isOpen: true })),
  ...stageData.closed.map((s) => ({ ...s, isOpen: false })),
].sort((a, b) => a.order - b.order) as StageInfo[];

export const STAGE_BY_NAME = Object.fromEntries(STAGES.map((s) => [s.name, s])) as Record<Stage, StageInfo>;

/** The CSS token for each stage's colour in index.css. The colours in shared/stages.json are for the backend. */
const STAGE_TOKEN: Record<Stage, string> = {
  New: "stage-new",
  Qualified: "stage-qualified",
  Proposal: "stage-proposal",
  Negotiation: "stage-negotiation",
  Won: "stage-won",
  Lost: "stage-lost",
};

/** The stage's fill, as a CSS value that follows the mode. */
export function stageFill(stage: Stage): string {
  return `var(--${STAGE_TOKEN[stage]})`;
}

/** The text on the stage's fill, as a CSS value that follows the mode. */
export function stageText(stage: Stage): string {
  return `var(--${STAGE_TOKEN[stage]}-text)`;
}
