import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { SUPABASE_PLACEHOLDER } from "./e2e/fixtures";
import { testKeys } from "./e2e/test-key";

// The end-to-end run uses its own API port, its own database file and its own web port,
// so it never touches the database used by `npm run dev`.
const API_PORT = 8100;
const WEB_PORT = 5180;
const E2E_DB = path.resolve("data", "e2e.db");

export default defineConfig({
  testDir: "e2e",
  // One database file, reseeded before each test, so tests run one after another.
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  // Playwright's option is `webServer`; it takes an array for more than one server.
  webServer: [
    {
      // The backend checks the test key's tokens. The blank Supabase settings keep .env from switching the mode.
      command: `uv run uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      env: {
        ACCOUNTABLE_DB: E2E_DB,
        ACCOUNTABLE_TEST_PUBLIC_KEY: testKeys().publicKeyPem,
        DATABASE_URL: "",
        SUPABASE_URL: "",
        SUPABASE_PUBLISHABLE_KEY: "",
      },
      timeout: 60_000,
    },
    {
      // --bypass-lock lets this server start while `npm run dev` runs for the same project.
      // The Supabase settings point at a placeholder address, so a request that reaches it fails the test.
      command: `npm run dev -w frontend -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      env: {
        ACCOUNTABLE_API_PORT: String(API_PORT),
        VITE_SUPABASE_URL: SUPABASE_PLACEHOLDER,
        VITE_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      },
      timeout: 60_000,
    },
  ],
});
