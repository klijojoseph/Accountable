// Stop hook: when Claude finishes a turn, runs `npm run check:quick`. A failure is sent back to Claude once.
// Claude Code sets `stop_hook_active` when it is already continuing because of a block, so the second
// stop is always allowed. That means this hook blocks at most once per turn and cannot loop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const TAIL_LINES = 200;
const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

// STOP_CHECK_COMMAND exists so the hook can be tested with a command that fails on purpose.
const command = process.env.STOP_CHECK_COMMAND ?? "npm run check:quick";
const result = spawnSync(command, { shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (result.status === 0) process.exit(0);

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
const tail = output.trimEnd().split("\n").slice(-TAIL_LINES).join("\n");
console.log(
  JSON.stringify({
    decision: "block",
    reason: `\`${command}\` failed. Fix these failures, then finish again. Output (last ${TAIL_LINES} lines):\n\n${tail}`,
  }),
);
