import { expect, test } from "./fixtures";

test("the dashboard shows the four figures, the charts, and the follow-ups", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  for (const label of ["Won this year", "Open pipeline", "Expected revenue", "Follow-ups"]) {
    await expect(page.locator(".kpi .label", { hasText: label })).toBeVisible();
  }
  await expect(page.locator(".recharts-wrapper")).toBeVisible();
  await expect(page.locator(".frow")).toHaveCount(5); // New, Qualified, Proposal, Negotiation, then Won
  await expect(page.locator(".list .row").first()).toBeVisible(); // the seeded follow-ups
});

test("the dashboard figures match the pipeline page's open total", async ({ page }) => {
  await page.goto("/");
  const openValue = await page.locator(".kpi", { hasText: "Open pipeline" }).locator(".value").textContent();
  await page.goto("/pipeline");
  await expect(page.locator(".board-totals .stat", { hasText: "Open pipeline" }).locator(".value")).toHaveText(openValue ?? "");
});
