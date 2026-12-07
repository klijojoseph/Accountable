import { allowConsoleError, expect, SUPABASE_PLACEHOLDER, test, TEST_EMAIL, testSession } from "./fixtures";

const TOKEN_ENDPOINT = `${SUPABASE_PLACEHOLDER}/auth/v1/token**`;
const DASHBOARD_LINK = { name: "Dashboard", exact: true };

test.describe("when signed out", () => {
  test.use({ signedIn: false });

  test("every page shows only the sign-in screen", async ({ page }) => {
    await page.goto("/contacts");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Contacts", exact: true })).toHaveCount(0);
    await expect(page.getByRole("searchbox")).toHaveCount(0);
  });

  test("a wrong password shows the message", async ({ page }) => {
    // Supabase answers a wrong password with 400, and Chrome logs that failed request.
    allowConsoleError(page, /Failed to load resource/);
    await page.route(TOKEN_ENDPOINT, (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }),
      }),
    );
    await page.goto("/");
    await page.getByLabel("Email").fill(TEST_EMAIL);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Email or password is not right.")).toBeVisible();
    await expect(page.getByRole("link", DASHBOARD_LINK)).toHaveCount(0);
  });

  test("a right password opens the Dashboard, and the session holds after a reload", async ({ page }) => {
    await page.route(TOKEN_ENDPOINT, (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(testSession()) }),
    );
    await page.goto("/");
    await page.getByLabel("Email").fill(TEST_EMAIL);
    await page.getByLabel("Password").fill("the-right-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("link", DASHBOARD_LINK)).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("link", DASHBOARD_LINK)).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveCount(0);
  });
});
