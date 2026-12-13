import { test, expect, type Page } from "@playwright/test";

const root = "http://localhost:8000/api/v1/creator/forms";
async function demo(page: Page, title: string) {
  const list = await (
    await page.request.get(root + "?search=" + encodeURIComponent(title))
  ).json();
  const id = list.items.find((f: { title: string }) => f.title === title).id;
  const { slug } = await (
    await page.request.get(root + "/" + id + "/publication")
  ).json();
  return { id, slug };
}
async function step(page: Page, label: string) {
  await expect(page.locator(".player h1").last()).toContainText(label);
  await expect(page.locator(".slide")).toHaveCount(1);
}
function btn(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).first();
}

test("publish the latest edit, keyboard submission, closed page and unchanged link", async ({
  page,
  context,
}) => {
  const title = "Public survey " + Date.now();
  await page.goto("/");
  await btn(page, "Create form").click();
  await page.getByLabel("Form name").fill(title);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create form" })
    .click();
  await btn(page, "Short Text").click();
  await btn(page, "Publish").click();
  await expect(
    page.getByRole("alert").filter({ hasText: "title" }),
  ).toContainText("title");
  await page.getByLabel("Question title").fill("Name");
  await btn(page, "Add content").click();
  await btn(page, "Yes/No").click();
  await page.getByLabel("Question title").fill("Attending?");
  const grip = btn(page, "Move question 1");
  await grip.focus();
  await page.keyboard.press("Space");
  await expect(grip).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expect(page.locator(".selectQuestion").first()).toContainText(
    "Attending?",
  );
  await page.getByLabel("Question title").fill("Are you attending?");
  await btn(page, "Publish").click();
  const link = page.getByLabel("Public link");
  await expect(link).toBeVisible();
  const url = await link.inputValue();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await btn(page, "Copy link").click();
  await expect(btn(page, "Copied")).toBeVisible();
  const guest = await context.browser()!.newPage();
  await guest.goto(url);
  await step(guest, "Are you attending?");
  await guest.keyboard.press("y");
  await step(guest, "Name");
  await guest.keyboard.type("Asha");
  await guest.keyboard.press("Enter");
  await step(guest, "Thank you");
  await guest.close();
  const id = page.url().split("/")[4];
  expect(
    (await (await page.request.get(root + "/" + id)).json()).response_count,
  ).toBe(1);
  await page.getByRole("link", { name: "Results", exact: true }).click();
  const row = page.locator("tbody tr");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Asha");
  await row.getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Are you attending?");
  await expect(dialog.getByText("Yes", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Asha", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Share", exact: true }).click();
  await btn(page, "Unpublish").click();
  await btn(page, "Close form").click();
  await expect(btn(page, "Republish")).toBeVisible();
  const closed = await context.newPage();
  await closed.goto(url);
  await expect(closed.getByText("This form is closed")).toBeVisible();
  await closed.close();
  await btn(page, "Republish").click();
  await expect(btn(page, "Unpublish")).toBeVisible();
  await expect(link).toHaveValue(url);
});

test("preview uses both widths and stores no answers", async ({ page }) => {
  const { id } = await demo(page, "Customer Feedback");
  const before = await (await page.request.get(root + "/" + id)).json();
  await page.goto("/forms/" + id + "/create");
  await btn(page, "Preview").click();
  await btn(page, "Mobile preview").click();
  await expect(page.locator(".previewFrame")).toHaveClass(/compact/);
  await btn(page, "Desktop preview").click();
  await btn(page, "Start").click();
  await step(page, "your name");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Please answer this question.")).toBeVisible();
  await page.keyboard.type("Sam");
  await page.keyboard.press("Enter");
  await step(page, "email");
  await page.keyboard.type("sam@example.com");
  await page.keyboard.press("Enter");
  await step(page, "rate");
  await page.keyboard.press("4");
  await page.keyboard.press("Enter");
  await step(page, "features");
  await page.keyboard.press("a");
  await page.keyboard.press("b");
  await page.keyboard.press("Enter");
  await step(page, "recommend");
  await page.keyboard.press("n");
  await step(page, "improve");
  await page.keyboard.press("Enter");
  await step(page, "Thank you");
  await expect(page.getByText(/No response was saved/)).toBeVisible();
  expect(
    (await (await page.request.get(root + "/" + id)).json()).response_count,
  ).toBe(before.response_count);
});

test("keyboard dropdown, back, validation, lost response and retry", async ({
  page,
}) => {
  const { id, slug } = await demo(page, "Event Registration");
  const before = await (await page.request.get(root + "/" + id)).json();
  await page.goto("/to/" + slug);
  await expect(btn(page, "Start")).toBeFocused();
  await page.keyboard.press("Enter");
  await step(page, "full name");
  await page.keyboard.type("Neha");
  await page.keyboard.press("Enter");
  await step(page, "confirmation");
  await page.keyboard.type("bad");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("neha@example.com");
  await page.keyboard.press("Enter");
  await step(page, "travelling");
  await page.keyboard.type("Chand");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await step(page, "many");
  await page.keyboard.press("ArrowUp");
  await step(page, "travelling");
  await expect(page.getByRole("combobox")).toHaveValue("Chandigarh");
  await page.keyboard.press("Enter");
  await step(page, "many");
  await page.keyboard.type("0");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Enter at least 1.")).toBeVisible();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("2");
  await page.keyboard.press("Enter");
  await step(page, "sessions");
  await page.keyboard.press("a");
  await page.keyboard.press("ArrowDown");
  await step(page, "assistance");
  await page.keyboard.press("n");
  await step(page, "requirements");
  await page.keyboard.type("Line 1");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("Line 2");
  await page.route(
    "**/responses",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.abort();
    },
    { times: 1 },
  );
  await page.keyboard.press("Enter");
  await expect(btn(page, "Retry")).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("Line 1\nLine 2");
  await btn(page, "Retry").click();
  await step(page, "Thank you");
  expect(
    (await (await page.request.get(root + "/" + id)).json()).response_count,
  ).toBe(before.response_count + 1);
});
