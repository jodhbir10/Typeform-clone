import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map((v) => ({
      rule: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}

const root = "http://localhost:8000/api/v1/creator/forms";

test("workspace names, modal focus return and live contrast correction", async ({
  page,
}) => {
  await page.goto("/");
  const create = page.getByRole("button", { name: "Create form", exact: true });
  await expect(page.getByText("Customer Feedback").first()).toBeVisible();
  await audit(page);
  await create.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Form name")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(create).toBeFocused();
  await page
    .getByRole("link", { name: "Employee Engagement Survey", exact: true })
    .click();
  const design = page.getByRole("button", { name: "Design", exact: true });
  await expect(design).toBeVisible();
  await audit(page);
  await design.click();
  await page.getByRole("button", { name: "Custom theme" }).click();
  await page.getByLabel("text colour").fill("#fafafa");
  await page.getByRole("button", { name: "Improve contrast" }).click();
  await expect(page.getByLabel("text colour")).toHaveValue("#000000");
  await page.getByRole("button", { name: "Reset theme" }).click();
  await page.keyboard.press("Escape");
  await expect(design).toBeFocused();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
});

test("reduced motion, labelled validation and dropdown cancellation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 740 });
  const forms = await (
    await page.request.get(root + "?search=Event%20Registration")
  ).json();
  const publication = await (
    await page.request.get(root + "/" + forms.items[0].id + "/publication")
  ).json();
  await page.goto("/to/" + publication.slug);
  await expect(page.getByRole("button", { name: "Start" })).toBeFocused();
  await page.keyboard.press("Enter");
  const name = page.getByRole("textbox", { name: /full name/i });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-required", "true");
  await page.keyboard.press("Enter");
  await expect(name).toHaveAccessibleDescription(/Please answer/);
  await expect(page.locator(".slide")).toHaveCount(1);
  await expect(page.locator(".slide")).toHaveCSS("transform", "none");
  await audit(page);
  await name.fill("Ria");
  await page.keyboard.press("Enter");
  await page
    .getByRole("textbox", { name: /confirmation/i })
    .fill("ria@example.com");
  await page.keyboard.press("Enter");
  const city = page.getByRole("combobox");
  await expect(city).toBeFocused();
  await city.fill("Chand");
  await expect(page.getByRole("option", { name: "Chandigarh" })).toBeVisible();
  await audit(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: /many/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(city).toHaveValue("Chandigarh");
  await city.fill("Delhi");
  await page.keyboard.press("Escape");
  await expect(city).toHaveValue("Chandigarh");
  await expect(city).toHaveAttribute("aria-expanded", "false");
});

test("results table and response summary have accessible labels", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Results for Customer Feedback").click();
  await expect(page.getByRole("table")).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: "Response summary" }).click();
  await expect(page.locator(".breakdown").first()).toBeVisible();
  await audit(page);
});

test("menu keyboard navigation and cancellation preserve focus", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Actions for Customer Feedback",
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await expect(
    page.getByRole("button", { name: "Delete", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("button", { name: "Results", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test.describe("Touch controls", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 760 },
    reducedMotion: "reduce",
  });
  test("searchable choices fit a shortened viewport", async ({ page }) => {
    const forms = await (
      await page.request.get(root + "?search=Event%20Registration")
    ).json();
    const { slug } = await (
      await page.request.get(root + "/" + forms.items[0].id + "/publication")
    ).json();
    await page.goto("/to/" + slug);
    await page.getByRole("button", { name: "Start" }).tap();
    await page.setViewportSize({ width: 375, height: 340 });
    for (const value of ["Ari", "ari@example.com"]) {
      await page.getByRole("textbox").fill(value);
      await page.getByRole("button", { name: "OK", exact: true }).tap();
    }
    const box = page.getByRole("combobox");
    await box.tap();
    await box.fill("Chand");
    const option = page.getByRole("option", { name: "Chandigarh" });
    await expect(option).toBeInViewport();
    await option.tap();
    await expect(page.getByRole("textbox", { name: /many/ })).toBeVisible();
    await page.getByRole("button", { name: "Previous question" }).tap();
    await expect(box).toHaveValue("Chandigarh");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  });
});
