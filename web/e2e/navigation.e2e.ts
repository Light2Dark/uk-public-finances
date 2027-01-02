import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  // Keep test traffic out of production analytics.
  await context.route("https://**/*", (route) => route.abort());
});

async function openAccount(page: Page) {
  await page.goto("/#/spending?view=list");
  const opener = page.getByRole("button", { name: /^Social protection/ });
  await opener.press("Enter");
  await expect(page.getByRole("dialog", { name: "Social protection" })).toBeVisible();
  return opener;
}

test("Back restores account scroll and Close returns focus to the list", async ({ page }) => {
  const opener = await openAccount(page);
  const dialog = page.getByRole("dialog");
  const panel = dialog.locator(".overflow-y-auto");
  await panel.evaluate((element) => {
    element.scrollTop = 160;
  });
  const child = dialog.getByRole("button", { name: /Old age; of which: pensions/ });
  await child.tap();
  await expect(dialog).toHaveAccessibleName(/Old age/);
  await expect(panel).toHaveJSProperty("scrollTop", 0);
  await page.goBack();
  await expect(dialog).toHaveAccessibleName("Social protection");
  await expect(panel).toHaveJSProperty("scrollTop", 160);
  await dialog.getByLabel("Close details").click();
  await expect(opener).toBeFocused();
});

test("a shared account closes to the Explorer even after drilling down", async ({
  page,
  context,
}) => {
  await openAccount(page);
  const shared = await context.newPage();
  await shared.goto(page.url());
  const dialog = shared.getByRole("dialog");
  await dialog.getByRole("button", { name: /Old age; of which: pensions/ }).tap();
  await expect(dialog).toHaveAccessibleName(/Old age/);
  await dialog.getByLabel("Close details").tap();
  await expect(dialog).toHaveCount(0);
  await expect(shared.getByRole("button", { name: "List", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(shared).not.toHaveURL(/details=/);
});

test("keyboard stays in details and Escape closes a nested menu first", async ({ page }) => {
  const opener = await openAccount(page);
  const dialog = page.getByRole("dialog");
  await page.keyboard.press("Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await dialog.getByLabel("Breakdown by").click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("source row navigation preserves the selected presentation", async ({ page }) => {
  await page.goto("/#/sources/cra?cell=S10956");
  await page.getByText("Show table").click();
  await page.getByLabel("Next row").click();
  await expect(page.getByText("Row 10957", { exact: true })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByText("Show record").click();
  await page.getByLabel("Previous row").click();
  await expect(page.getByText("Row 10956", { exact: true })).toBeVisible();
  await expect(page.getByText("Show table")).toBeVisible();
});

test("the desktop sidebar replaces the modal at 1024px", async ({ page }) => {
  await openAccount(page);
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("complementary").getByRole("heading", { name: "Social protection" }),
  ).toBeVisible();
  await expect(page.locator(".flow-canvas")).toBeVisible();
  await page.setViewportSize({ width: 1023, height: 800 });
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("closing nested details restores the panned diagram", async ({ page }) => {
  await page.goto("/#/spending");
  await page.locator('.flow-branch[aria-label^="Social protection"] text').tap();
  const peek = page.locator('.account-sheet[data-size="peek"]');
  await expect(peek).toBeVisible();
  const canvas = page.locator(".flow-canvas");
  await canvas.evaluate((element) => element.scrollTo(175, 90));
  const position = () => canvas.evaluate((element) => [element.scrollLeft, element.scrollTop]);
  const original = await position();
  await peek.getByRole("button", { name: /Social protection/ }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Old age; of which: pensions/ }).tap();
  await expect(dialog).toHaveAccessibleName(/Old age/);
  await dialog.getByLabel("Close details").tap();
  await expect(peek).toBeVisible();
  await expect.poll(position).toEqual(original);
});

test("opening evidence releases the dialog and Back restores the account", async ({ page }) => {
  await openAccount(page);
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("link", { name: /contributing records/i })
    .first()
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Filter rows")).toBeEditable();
  await page.goBack();
  await expect(dialog).toHaveAccessibleName("Social protection");
  await dialog.getByLabel("Close details").click();
  await expect(dialog).toHaveCount(0);
});

test("tapping a chart branch on mobile opens details without expanding it", async ({ page }) => {
  await page.goto("/#/spending");
  const branch = page.locator('.flow-branch[aria-label^="Health "]');
  await branch.locator("text").tap();
  await expect(page.locator('.account-sheet[data-size="peek"]')).toBeVisible();
  await expect(branch).toHaveAttribute("aria-expanded", "false");
  await expect(page).not.toHaveURL(/open=/);
});

test("leaving the explorer closes an open search popover", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/sources");
  await page.getByRole("link", { name: "Explorer", exact: true }).click();
  const input = page.locator('input[placeholder="Find a line or series"]');
  await input.fill("pension");
  const suggestions = page.locator('[aria-label="Account suggestions"]');
  await expect(suggestions).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Sources", exact: true })).toBeVisible();
  await expect(suggestions).toHaveCount(0);
});

test("the verification prompt stays sized across hidden resizes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/methodology");
  const field = page.getByLabel("Verification prompt");
  await expect(field).toBeVisible();
  expect((await field.boundingBox())?.height ?? 0).toBeGreaterThan(100);
  await page.evaluate(() => {
    location.hash = "#/sources";
  });
  await expect(page.getByRole("heading", { name: "Sources", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    location.hash = "#/methodology";
  });
  await expect(field).toBeVisible();
  await expect.poll(async () => (await field.boundingBox())?.height ?? 0).toBeGreaterThan(100);
  await expect
    .poll(async () => field.evaluate((el) => Math.abs(el.scrollHeight - el.clientHeight)))
    .toBeLessThanOrEqual(1);
});
