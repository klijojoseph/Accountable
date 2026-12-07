import { expect, test } from "./fixtures";

const topSearch = (page: import("@playwright/test").Page) => page.getByRole("searchbox", { name: "Search", exact: true });

test("a search by part of an organization's name, in capitals, finds it and a click opens it", async ({ page }) => {
  await page.goto("/");
  await topSearch(page).fill("NORTHWIND");

  const organizations = page.getByRole("region", { name: "Organizations" });
  await expect(organizations.getByRole("link", { name: /Northwind Logistics/ })).toBeVisible();
  await organizations.getByRole("link", { name: /Northwind Logistics/ }).click();

  await expect(page).toHaveURL(/\/organizations\/1$/);
  await expect(page.getByRole("heading", { name: "Northwind Logistics" })).toBeVisible();
  await expect(topSearch(page)).toHaveValue("");
});

test("the keyboard finds a contact and Enter opens the first result", async ({ page }) => {
  await page.goto("/");
  await topSearch(page).fill("okafor");
  await expect(page.getByRole("region", { name: "Contacts" })).toBeVisible();

  await topSearch(page).press("Enter");
  await expect(page).toHaveURL(/\/contacts\/1$/);
  await expect(page.getByRole("heading", { name: "Dana Okafor" })).toBeVisible();
});

test("the arrow keys move to a deal and Enter opens it", async ({ page }) => {
  await page.goto("/");
  await topSearch(page).fill("pilot");
  const deals = page.getByRole("region", { name: "Deals" }).getByRole("link");
  await expect(deals.nth(1)).toBeVisible();

  // Only deals match, so one ArrowDown moves from the first deal to the second.
  await topSearch(page).press("ArrowDown");
  await expect(deals.nth(1)).toHaveAttribute("aria-current", "true");
  const href = await deals.nth(1).getAttribute("href");

  await topSearch(page).press("Enter");
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test("a search with no match says so, with what was typed", async ({ page }) => {
  await page.goto("/");
  await topSearch(page).fill("zzz no such record");
  await expect(page.getByText("No matches for “zzz no such record”")).toBeVisible();
});
