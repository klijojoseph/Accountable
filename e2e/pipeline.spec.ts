import { allowConsoleError, expect, test } from "./fixtures";

test("a card moves to another stage from its stage menu, and the move survives a reload", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.locator(".card", { hasText: "Summit Dental audit" });
  await expect(page.getByLabel("New column").locator(".card", { hasText: "Summit Dental audit" })).toHaveCount(1);

  await card.hover(); // the stage menu shows on hover or focus
  await card.getByLabel("Move Summit Dental audit to stage").selectOption("Qualified");
  await expect(page.getByLabel("Qualified column").locator(".card", { hasText: "Summit Dental audit" })).toHaveCount(1);

  await page.reload();
  await expect(page.getByLabel("Qualified column").locator(".card", { hasText: "Summit Dental audit" })).toHaveCount(1);
});

test("a card can be dragged to another column", async ({ page }) => {
  // The columns are taller than the default viewport; the drag needs both ends on screen.
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.goto("/pipeline");
  const card = page.locator(".card", { hasText: "Quarry Bank Schools rollout" });
  const target = page.getByLabel("Proposal column");
  // Start on the organization line: the deal name is a link, and clicks on it do not drag.
  const grip = await card.locator(".org").first().boundingBox();
  const to = await target.boundingBox();
  if (!grip || !to) throw new Error("card or column is not on screen");

  await page.mouse.move(grip.x + 10, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + 10, grip.y + grip.height / 2 + 10, { steps: 5 }); // past the drag threshold
  await page.mouse.move(to.x + to.width / 2, to.y + 150, { steps: 25 });
  await page.mouse.up();

  await expect(target.locator(".card", { hasText: "Quarry Bank Schools rollout" })).toHaveCount(1);
});

test("a failed move puts the card back and says so", async ({ page }) => {
  // The move request fails on purpose, so the browser logs that failed request.
  allowConsoleError(page, /status of 500/);
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "server_error", message: "The server is busy." } }),
    }),
  );

  await page.goto("/pipeline");
  const card = page.locator(".card", { hasText: "Summit Dental audit" });
  await card.hover(); // the stage menu shows on hover or focus
  await card.getByLabel("Move Summit Dental audit to stage").selectOption("Proposal");

  await expect(page.getByRole("alert")).toContainText("The deal was not moved.");
  await expect(page.getByLabel("New column").locator(".card", { hasText: "Summit Dental audit" })).toHaveCount(1);
  await expect(page.getByLabel("Proposal column").locator(".card", { hasText: "Summit Dental audit" })).toHaveCount(0);
});
