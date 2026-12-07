/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The API port can change for end-to-end tests, so it comes from the environment.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";

export default defineConfig(({ mode }) => {
  // The Supabase settings live in the root .env, next to the backend's. They reach the browser at build time,
  // under the names the frontend reads. Tests always run in local mode, so they never see them.
  const env = mode === "test" ? {} : loadEnv(mode, fileURLToPath(new URL("..", import.meta.url)), "");
  const supabaseUrl = env.VITE_SUPABASE_URL ?? env.SUPABASE_URL ?? "";
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.SUPABASE_PUBLISHABLE_KEY ?? "";

  return {
    plugins: [react()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publishableKey),
    },
    server: {
      proxy: {
        "/api": `http://127.0.0.1:${apiPort}`,
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test-setup.ts"],
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        // Test files, test helpers, the entry point and the font files are not measured.
        exclude: ["src/**/*.test.{ts,tsx}", "src/testing/**", "src/test-setup.ts", "src/main.tsx", "src/fonts/**"],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  };
});
