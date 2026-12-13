import { test, expect } from "@playwright/test";

test("browse, pin, search, filter and summarize the seeded feedback", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: "Results for Customer Feedback" })
    .click();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(10);
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(rows).toHaveCount(5);
  await expect(rows.last()).toContainText("Asha Rao");
  await page.getByLabel("First question column").selectOption({ index: 1 });
  await expect(rows.last().getByRole("button")).toContainText(
    "asha.rao@example.com",
  );
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(rows).toHaveCount(10);
  await page.getByLabel("Search responses").fill("asha.rao");
  await expect(rows).toHaveCount(1);
  await rows.first().getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText(
    "More templates for schools",
  );
  await page.keyboard.press("Escape");
  await page.getByLabel("Response time").selectOption("1");
  await expect(page.getByText("No matching responses")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(10);
  await page.getByRole("button", { name: "Response summary" }).click();
  const features = page
    .getByRole("article")
    .filter({ hasText: "Which features" });
  await expect(features).toContainText("15 answers");
  await expect(features).toContainText("46.67%");
  await expect(page.getByText("3.73", { exact: false })).toBeVisible();
});
test("empty form, retry, and narrow table scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 790 });
  await page.goto("/");
  await page.getByLabel("Results for Employee Engagement Survey").click();
  await expect(page.getByText("No responses yet")).toBeVisible();
  await page.getByRole("link", { name: "Go to Share" }).click();
  await expect(
    page.getByRole("button", { name: "Publish", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Forms", exact: true }).click();
  await page.route("**/responses?page=1", (r) => r.abort(), { times: 1 });
  await page.getByLabel("Results for Event Registration").click();
  await page.getByRole("button", { name: "Retry" }).click();
  const area = page.getByRole("region", { name: "Scrollable responses" });
  await expect(area).toBeVisible();
  expect(
    await area.evaluate((el) => {
      el.scrollLeft = 500;
      return el.scrollLeft;
    }),
  ).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await page.getByRole("button", { name: "Response summary" }).click();
  // Another test can submit an event registration. Compute the expected
  // average from the actual rows so either test can run on its own.
  const id = page.url().split("/")[4];
  const response = await page.request.get(
    "http://localhost:8000/api/v1/creator/forms/" +
      id +
      "/responses?page_size=100",
  );
  const data = await response.json();
  const key = data.columns.find(
    (q: { type: string }) => q.type === "number",
  ).id;
  const numbers: number[] = data.items.map(
    (item: { answers: Record<string, number> }) => item.answers[key],
  );
  const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
  await expect(page.locator(".numericStats dd").first()).toHaveText(
    mean.toFixed(2),
  );
});
