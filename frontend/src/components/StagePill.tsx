import type { Stage } from "../api";
import { stageFill, stageText } from "../stages";

export function StagePill({ stage }: { stage: Stage }) {
  return (
    <span className="pill" style={{ background: stageFill(stage), color: stageText(stage) }}>
      {stage}
    </span>
  );
}
