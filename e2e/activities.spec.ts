import { expect, signedInHeaders, test } from "./fixtures";

test("an activity is logged on a contact and appears at the top of the timeline", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Type").selectOption("call");
  await dialog.getByLabel("Description").fill("E2E call note");
  await dialog.getByRole("button", { name: "Log activity" }).click();

  const newest = page.locator(".timeline-item").first();
  await expect(newest).toContainText("E2E call note");
  await expect(newest).toContainText("Call");
});

test("a follow-up in the past shows as overdue, and Mark done clears it", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Description").fill("E2E follow-up");
  await dialog.getByLabel("Follow-up date").fill("2020-01-01");
  await dialog.getByRole("button", { name: "Log activity" }).click();

  const item = page.locator(".timeline-item", { hasText: "E2E follow-up" });
  await expect(item.getByText("Overdue")).toBeVisible();
  await item.getByRole("button", { name: "Mark done" }).click();
  await expect(item).toContainText("· done");
  await expect(item.getByText("Overdue")).toHaveCount(0);
});

test("an activity can be edited, then deleted after the confirm dialog", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Description").fill("E2E before edit");
  await dialog.getByRole("button", { name: "Log activity" }).click();

  const item = page.locator(".timeline-item", { hasText: "E2E before edit" });
  await item.getByRole("button", { name: "Edit" }).click();
  const editor = page.getByRole("dialog", { name: "Edit activity" });
  await editor.getByLabel("Description").fill("E2E after edit");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".timeline-item", { hasText: "E2E after edit" })).toHaveCount(1);

  await page.locator(".timeline-item", { hasText: "E2E after edit" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete this activity?" }).getByRole("button", { name: "Delete activity" }).click();
  await expect(page.locator(".timeline-item", { hasText: "E2E after edit" })).toHaveCount(0);
});

test("a stage change is recorded on the deal and cannot be edited", async ({ page, request }) => {
  const moved = await request.post("/api/deals/1/move", {
    data: { stage: "Proposal", position: 0 },
    headers: signedInHeaders(),
  });
  expect(moved.ok()).toBe(true);

  await page.goto("/deals/1");
  const entry = page.locator(".timeline-item.stage").first();
  await expect(entry).toContainText("Stage change");
  await expect(entry).toContainText("Moved from");
  await expect(entry.getByRole("button", { name: "Edit" })).toHaveCount(0);
  await expect(entry.getByRole("button", { name: "Delete" })).toHaveCount(0);
});
