// PreToolUse hook: blocks edits to the git-ignored .env file, which holds local settings and secrets.
// The .env.example file is allowed. For Bash, it is a heuristic: a command that names .env and writes files.
import { readFileSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const toolInput = input.tool_input ?? {};
const MESSAGE = "Blocked: .env holds local settings and secrets. Change it by hand, outside Claude Code.";

function isEnvFile(filePath) {
  // Accept both / and \ as separators, so a Windows path is read the same way.
  const name = path.basename(String(filePath).split("\\").join("/"));
  return (name === ".env" || name.startsWith(".env.")) && name !== ".env.example";
}

const filePaths = [toolInput.file_path, toolInput.path, toolInput.notebook_path].filter(Boolean);
if (filePaths.some(isEnvFile)) {
  console.error(MESSAGE);
  process.exit(2);
}

if (input.tool_name === "Bash" && typeof toolInput.command === "string") {
  const command = toolInput.command;
  const namesEnv = /(^|[\s/"'=])\.env(\.[\w.-]+)?(?![\w.-])/.test(command) && !/\.env\.example/.test(command);
  // Stream redirects such as 2>&1 and 2>/dev/null do not write a file, so they are removed first.
  const withoutStreamRedirects = command.replace(/\d*>&\d+/g, "").replace(/\d*>\s*\/dev\/null/g, "");
  const writes = /(>|\btee\b|\bsed\s+-i|\bcp\b|\bmv\b|\brm\b|\btruncate\b|\bdd\b)/.test(withoutStreamRedirects);
  if (namesEnv && writes) {
    console.error(MESSAGE);
    process.exit(2);
  }
}
process.exit(0);
