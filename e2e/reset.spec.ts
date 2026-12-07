import { expect, reseed, test } from "./fixtures";

test("reseeding puts the sample data back after an edit", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("row", { name: /Northwind Logistics/ }).getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit organization" });
  await dialog.getByLabel("Name").fill("Changed Name Ltd");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Changed Name Ltd/ })).toHaveCount(1);

  reseed();
  await page.reload();
  await expect(page.getByRole("row", { name: /Northwind Logistics/ })).toHaveCount(1);
  await expect(page.getByRole("row", { name: /Changed Name Ltd/ })).toHaveCount(0);
});
