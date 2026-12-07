import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test as base, type Page } from "@playwright/test";
import { testAccessToken } from "./test-key";

export const E2E_DB = path.resolve("data", "e2e.db");

/** The placeholder Supabase address the end-to-end web server is built with. Nothing may reach it. */
export const SUPABASE_PLACEHOLDER = "http://supabase.test.invalid";
const SUPABASE_STORAGE_KEY = "sb-supabase-auth-token";
export const TEST_EMAIL = "tester@example.com";

const allowed = new WeakMap<Page, RegExp[]>();

/** Load the sample data into the end-to-end database. Settings are blanked so .env cannot point the seed at Supabase. */
export function reseed(): void {
  execFileSync("uv", ["run", "python", "-m", "app.seed"], {
    env: {
      ...process.env,
      ACCOUNTABLE_DB: E2E_DB,
      DATABASE_URL: "",
      SUPABASE_URL: "",
      SUPABASE_PUBLISHABLE_KEY: "",
    },
    stdio: "pipe",
  });
}

/**
 * Lets one test expect a console error, such as a failed request it is testing on purpose.
 * Any other console error still fails the test.
 */
export function allowConsoleError(page: Page, pattern: RegExp): void {
  allowed.set(page, [...(allowed.get(page) ?? []), pattern]);
}

/** A session for a person signed in with the test key, as Supabase returns it. */
export function testSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: testAccessToken(TEST_EMAIL),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: "test-refresh-token",
    user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: TEST_EMAIL },
  };
}

/** The headers that sign an API call made outside the browser as the test person. */
export function signedInHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${testAccessToken(TEST_EMAIL)}` };
}

export interface SignInOptions {
  /** True (the default) starts each test signed in with the test key. False starts it signed out. */
  signedIn: boolean;
}

/**
 * Every test starts from the sample data, and fails if the page logs an unexpected error to the console
 * or sends a request to the placeholder Supabase address. Use `test` and `expect` from this file in the specs.
 */
export const test = base.extend<{ page: Page } & SignInOptions>({
  signedIn: [true, { option: true }],
  page: async ({ page, signedIn }, use) => {
    reseed();
    const problems: string[] = [];
    const reachedSupabase: string[] = [];
    const isAllowed = (text: string) => (allowed.get(page) ?? []).some((pattern) => pattern.test(text));
    page.on("console", (message) => {
      if (message.type() === "error" && !isAllowed(message.text())) problems.push(`console: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
    // A test that stubs a Supabase request registers its own route after this one, and that route answers first.
    await page.route(`${SUPABASE_PLACEHOLDER}/**`, (route) => {
      reachedSupabase.push(route.request().url());
      return route.abort();
    });
    if (signedIn) {
      // Set once, so a test that signs out stays signed out after a reload.
      await page.addInitScript(
        ({ key, session }) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, session);
        },
        { key: SUPABASE_STORAGE_KEY, session: JSON.stringify(testSession()) },
      );
    }
    await use(page);
    expect(problems, "console errors on the page").toEqual([]);
    expect(reachedSupabase, "requests to Supabase").toEqual([]);
  },
});

export { expect };
