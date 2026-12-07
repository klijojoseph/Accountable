// Runs every check in order, reports each one, and exits 1 if any of them fails.
// `--quick` skips the end-to-end tests. Run it with `npm run check` or `npm run check:quick`.
import { spawnSync } from "node:child_process";

const quick = process.argv.includes("--quick");

const unitTests = [
  ["Backend unit tests and coverage (pytest)", "npm run test:backend"],
  ["Frontend unit tests and coverage (Vitest)", "npm run test:frontend"],
];

const checks = [
  ["Frontend formatting (Prettier)", "npm run format:check -w frontend"],
  ["Frontend lint, with the complexity limit (ESLint)", "npm run lint -w frontend"],
  ["Frontend types (tsc)", "npm run typecheck -w frontend"],
  ["Backend formatting (ruff format)", "uv run ruff format --check backend"],
  ["Backend lint, with the complexity limit (ruff check)", "uv run ruff check backend"],
  ["Backend types (ty)", "uv run ty check backend"],
  ["Secrets in the files of the repo (gitleaks)", "gitleaks dir . --no-banner --config .gitleaks.toml"],
  ["Secrets in the git history (gitleaks)", "gitleaks git . --no-banner --config .gitleaks.toml"],
  ...unitTests,
  ...(quick ? [] : [["End-to-end tests (Playwright)", "npm run test:e2e"]]),
];

const failures = [];
for (const [name, command] of checks) {
  console.log(`\n=== ${name}\n$ ${command}\n`);
  const result = spawnSync(command, { shell: true, stdio: "inherit" });
  if (result.status !== 0) failures.push(name);
}

console.log("\n=== Summary");
for (const [name] of checks) {
  console.log(`${failures.includes(name) ? "FAIL" : "ok  "}  ${name}`);
}
if (failures.length > 0) {
  console.log(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} checks passed.`);
