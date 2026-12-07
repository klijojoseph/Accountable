import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Stage } from "../api";
import { StagePill } from "./StagePill";

describe("StagePill", () => {
  it("takes the Won colour and its text from the stage tokens, so dark mode can change them", () => {
    render(<StagePill stage="Won" />);
    const pill = screen.getByText("Won");
    expect(pill.style.background).toBe("var(--stage-won)");
    expect(pill.style.color).toBe("var(--stage-won-text)");
  });

  it.each<Stage>(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"])(
    "gives %s its own colour token and a matching text token",
    (stage) => {
      render(<StagePill stage={stage} />);
      const token = `stage-${stage.toLowerCase()}`;
      expect(screen.getByText(stage).style.background).toBe(`var(--${token})`);
      expect(screen.getByText(stage).style.color).toBe(`var(--${token}-text)`);
    },
  );
});
