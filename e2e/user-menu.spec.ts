import { expect, SUPABASE_PLACEHOLDER, test, TEST_EMAIL } from "./fixtures";

function accountMenu(page: import("@playwright/test").Page) {
  return page.getByRole("button", { name: `Account menu for ${TEST_EMAIL}` });
}

test("the button shows the initials, and the menu shows the email", async ({ page }) => {
  await page.goto("/");
  await expect(accountMenu(page)).toHaveText("TE");
  await accountMenu(page).click();
  await expect(page.getByRole("menu", { name: "Account" })).toContainText(TEST_EMAIL);
});

test("Sign out returns to the sign-in screen", async ({ page }) => {
  // Signing out tells Supabase, which the tests never reach: the stub answers as Supabase would.
  await page.route(`${SUPABASE_PLACEHOLDER}/auth/v1/logout**`, (route) => route.fulfill({ status: 204, body: "" }));
  await page.goto("/contacts");
  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("link", { name: "Contacts", exact: true })).toHaveCount(0);
});

test("the menu closes on Escape", async ({ page }) => {
  await page.goto("/");
  await accountMenu(page).click();
  await expect(page.getByRole("menu", { name: "Account" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu", { name: "Account" })).toHaveCount(0);
});

test("the menu closes on a click outside it", async ({ page }) => {
  await page.goto("/");
  await accountMenu(page).click();
  await expect(page.getByRole("menu", { name: "Account" })).toBeVisible();
  await page.mouse.click(5, 500); // the page margin, outside the menu
  await expect(page.getByRole("menu", { name: "Account" })).toHaveCount(0);
});
