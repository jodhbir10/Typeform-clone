import { test, expect, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).first();
}
async function create(page: Page, title: string) {
  await page.goto("/");
  await button(page, "Create form").click();
  await page.getByLabel("Form name").fill(title);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create form" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Add form elements" }),
  ).toBeVisible();
}
async function saved(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}
async function drag(page: Page, label: string) {
  const handle = button(page, label);
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(handle).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
}

test("workspace, editing, order, theme and deletion", async ({ page }) => {
  const name = "Draft " + Date.now();
  await create(page, name);
  await button(page, "Multiple Choice").click();
  await page.getByLabel("Question title").fill("Select a city");
  await page.getByLabel("Choice 1", { exact: true }).fill("Delhi");
  await button(page, "Add choice").click();
  await page.getByLabel("Choice 2", { exact: true }).fill("Jaipur");
  await page.getByRole("switch", { name: "Multiple selections" }).click();
  await drag(page, "Move choice 1");
  await expect(page.getByLabel("Choice 1", { exact: true })).toHaveValue(
    "Jaipur",
  );
  await button(page, "Add content").click();
  await button(page, "Email").click();
  await page.getByLabel("Question title").fill("Contact email");
  await page.getByLabel("Maximum length").fill("100");
  await page.getByRole("switch", { name: "Required" }).click();
  await drag(page, "Move question 1");
  await expect(page.locator(".selectQuestion").first()).toContainText(
    "Contact email",
  );
  await button(page, "Actions for question 1").click();
  await button(page, "Duplicate").click();
  await expect(page.locator(".selectQuestion")).toHaveCount(3);
  await button(page, "Actions for question 2").click();
  await button(page, "Delete").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await button(page, "Add Welcome Screen").click();
  await page.getByLabel("Screen title").fill("Hi there");
  await button(page, "Thank-you screen").click();
  await page.getByLabel("Screen title").fill("Thanks!");
  await button(page, "Design").click();
  await page.getByText("Classic blue").click();
  await button(page, "Custom theme").click();
  await page.getByLabel("Font").selectOption("Georgia");
  await button(page, "Close").click();
  await saved(page);
  await page.reload();
  await expect(page.getByLabel("Question title")).toHaveValue("Contact email");
  await expect(page.getByRole("switch", { name: "Required" })).toBeChecked();
  await expect(page.locator(".paper")).toHaveCSS("font-family", /Georgia/);
  await page.locator(".selectQuestion").last().click();
  await expect(page.getByLabel("Choice 1", { exact: true })).toHaveValue(
    "Jaipur",
  );
  await button(page, "Welcome Screen").click();
  await expect(page.getByLabel("Screen title")).toHaveValue("Hi there");
  await button(page, "Thank-you screen").click();
  await expect(page.getByLabel("Screen title")).toHaveValue("Thanks!");
  await page.getByLabel("Form title").fill(name + " changed");
  await button(page, "Forms").click();
  await page.getByLabel("Search forms").fill(name);
  await button(page, "Grid").click();
  await button(page, "Actions for " + name + " changed").click();
  await button(page, "Rename").click();
  await page.getByLabel("Form name").fill(name);
  await button(page, "Rename form").click();
  await button(page, "Actions for " + name).click();
  await button(page, "Duplicate").click();
  await button(page, "List").click();
  for (const title of [name + " (copy)", name]) {
    await button(page, "Actions for " + title).click();
    await button(page, "Delete").click();
    await button(page, "Delete form").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByText("No matching forms")).toBeVisible();
});
test("rapid typing, a delayed write, retry and recovery after reload", async ({
  page,
}) => {
  await create(page, "Recovery " + Date.now());
  await button(page, "Short Text").click();
  const title = page.getByLabel("Question title");
  await title.fill("First");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/draft?*",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await page.waitForRequest("**/draft?*");
  await title.pressSequentially(" and second");
  release();
  await saved(page);
  await page.reload();
  await expect(title).toHaveValue("First and second");
  await page.route("**/draft?*", (route) => route.abort());
  await title.fill("Keep me");
  await expect(page.getByText("Failed", { exact: true })).toBeVisible();
  await page.unroute("**/draft?*");
  await button(page, "Retry").click();
  await saved(page);
  await title.fill("Recover me");
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  await button(page, "Restore local copy").click();
  await saved(page);
  await page.reload();
  await expect(title).toHaveValue("Recover me");
});

test("pointer dragging, number bounds, scale and stale tabs", async ({
  page,
  context,
}) => {
  await create(page, "Order " + Date.now());
  await button(page, "Number").click();
  await page.getByLabel("Question title").fill("How many?");
  await page.getByLabel("Minimum").fill("5");
  await page.getByLabel("Maximum").fill("2");
  await expect(page.getByText("Failed", { exact: true })).toBeVisible();
  await page.getByLabel("Maximum").fill("20");
  await button(page, "Add content").click();
  await button(page, "Rating").click();
  await page.getByLabel("Rating scale").fill("7");
  await page.getByLabel("Question title").fill("Your rating");
  const first = button(page, "Move question 1");
  const second = button(page, "Move question 2");
  await first.hover();
  await page.mouse.down();
  const box = (await second.boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + box.height / 2, { steps: 20 });
  await page.mouse.up();
  await expect(page.locator(".selectQuestion").first()).toContainText(
    "Your rating",
  );
  await saved(page);
  const tab = await context.newPage();
  await tab.goto(page.url());
  await expect(tab.getByLabel("Rating scale")).toHaveValue("7");
  await tab.getByLabel("Question title").fill("Other tab");
  await saved(tab);
  await page.getByLabel("Question title").fill("My version");
  await expect(page.getByText("Failed", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Question title")).toHaveValue("My version");
  await tab.reload();
  await expect(tab.getByLabel("Question title")).toHaveValue("Other tab");
});

for (const width of [375, 768]) {
  test("compact controls at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await create(page, "Compact " + width + " " + Date.now());
    await button(page, "Dropdown").click();
    await page.getByLabel("Question title").fill("Select one");
    await button(page, "Open settings").click();
    await page.getByRole("switch", { name: "Required" }).click();
    await button(page, "Close").click();
    await button(page, "Open pages").click();
    await button(page, "Add Welcome Screen").click();
    await expect(page.getByLabel("Screen title")).toBeVisible();
    await saved(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  });
}
