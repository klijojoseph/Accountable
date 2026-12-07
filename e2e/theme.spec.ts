import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The page background in each mode, from docs/BRAND.md.
const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E

const SECTIONS = ["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"];

function accountMenu(page: Page) {
  return page.getByRole("button", { name: /^Account menu for/ });
}

/** Opens the user menu and picks one of its theme choices, then closes the menu. */
async function chooseTheme(page: Page, choice: "Light" | "Dark" | "System") {
  await accountMenu(page).click();
  await page.getByRole("menuitemradio", { name: choice, exact: true }).click();
  await page.keyboard.press("Escape");
}

async function pageBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

test("a fresh browser opens in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("choosing Dark switches the dashboard to dark mode", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});

test("the dark choice survives a reload and holds on every section", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  for (const label of SECTIONS) {
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await pageBackground(page), label).toBe(DARK_PAGE);
  }

  await accountMenu(page).click();
  await expect(page.getByRole("menuitemradio", { name: "Dark", exact: true })).toHaveAttribute("aria-checked", "true");
});

test("switching back to light is remembered too", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await page.reload();
  await chooseTheme(page, "Light");
  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the Won column takes the dark-mode tint, with Midnight text", async ({ page }) => {
  await page.goto("/pipeline");
  await chooseTheme(page, "Dark");
  const wonHead = page.getByLabel("Won column").locator(".won-head");
  await expect(wonHead).toHaveCSS("background-color", "rgb(142, 211, 230)"); // #8ED3E6
  await expect(wonHead.locator(".pill")).toHaveCSS("color", "rgb(7, 59, 76)"); // Midnight #073B4C
});

test("System follows the device, and changes as soon as the device does", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await chooseTheme(page, "System");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the System choice is remembered after a reload, and still follows the device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await chooseTheme(page, "System");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
});
