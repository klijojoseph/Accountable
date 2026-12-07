import { expect, test } from "./fixtures";

test("an organization can be added, searched, and deleted with its impact shown first", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("E2E Test Co");
  await page.getByRole("button", { name: "Add organization" }).last().click();

  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("e2e test");
  await expect(page.getByRole("row", { name: /E2E Test Co/ })).toHaveCount(1);
  await expect(page.getByRole("row")).toHaveCount(2); // header and one match

  await search.fill("");
  await page.getByRole("row", { name: /Northwind Logistics/ }).getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: /Delete Northwind Logistics/ });
  await expect(dialog).toContainText("will stay, but lose the link to this record");
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByRole("row", { name: /Northwind Logistics/ })).toHaveCount(0);
});

test("the contacts status filter shows only that status", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByRole("row")).toHaveCount(41); // header and 40 sample contacts

  await page.getByRole("button", { name: "Customer" }).click();
  await expect(page.getByRole("row")).toHaveCount(15); // header and 14 customers
  // Status is the fifth column of the contacts table.
  const statuses = await page.locator("tbody tr td:nth-child(5)").allTextContents();
  expect(statuses).toHaveLength(14);
  expect(statuses.every((status) => status.trim() === "customer")).toBe(true);
});

test("a column heading sorts the table, and its state is announced", async ({ page }) => {
  await page.goto("/deals");
  const value = page.getByRole("columnheader", { name: /Value/ });
  await value.getByRole("button").click();
  await expect(value).toHaveAttribute("aria-sort", "descending"); // numbers sort largest first
  await value.getByRole("button").click();
  await expect(value).toHaveAttribute("aria-sort", "ascending");
});

test("a deal can be added with a value in dollars", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("E2E Deal");
  await page.getByLabel("Stage").selectOption("Qualified");
  await page.getByLabel("Value (US dollars)").fill("1200");
  await page.getByRole("button", { name: "Add deal" }).last().click();

  const row = page.getByRole("row", { name: /E2E Deal/ });
  await expect(row).toContainText("$1,200");
  await expect(row).toContainText("Qualified");
});

test("a deal with a bad value shows the message next to the field", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Bad value");
  await page.getByLabel("Value (US dollars)").fill("-5");
  await page.getByRole("button", { name: "Add deal" }).last().click();
  await expect(page.getByText("Enter an amount of zero or more.")).toBeVisible();
});

test("a record shows who added it and who last changed it, and sample data shows no one", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Who Test Co");
  await page.getByRole("button", { name: "Add organization" }).last().click();
  await page.getByRole("link", { name: "Who Test Co" }).click();
  await expect(page.getByText("Added by tester@example.com · Last changed by tester@example.com")).toBeVisible();

  await page.goto("/organizations/1");
  await expect(page.getByText("Added by Sample data · Last changed by Sample data")).toBeVisible();
});
