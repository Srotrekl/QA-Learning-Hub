import { expect, test } from "@playwright/test";

// The three labs are visible in the first screen of the home page, with one shared note.

test.describe("Home page: Labs section", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("all three lab cards are inside the first screen (1280x900)", async ({ page }) => {
    await page.goto("/");
    for (const href of ["/labs/sql", "/labs/bug-hunt", "/labs/test-design"]) {
      const card = page.locator(`a[href="${href}"]`);
      await expect(card).toBeVisible();
      const box = await card.boundingBox();
      expect(box, href).not.toBeNull();
      expect(box!.y + box!.height, `${href} bottom edge`).toBeLessThanOrEqual(900);
    }
  });

  test("the labs come before the topics", async ({ page }) => {
    await page.goto("/");
    const labs = await page.locator("#labs").boundingBox();
    const topics = await page.locator("#topics").boundingBox();
    expect(labs!.y).toBeLessThan(topics!.y);
  });

  test("the note about fixed rules appears once, not on every card", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("labs-note")).toHaveCount(1);
    await expect(page.getByTestId("labs-note")).toContainText(/no AI|bez AI/);
    await expect(page.locator("#labs a")).toHaveCount(3);
    for (const card of await page.locator("#labs a").all()) {
      await expect(card).not.toContainText(/no AI|bez AI/);
    }
  });

  test("the lab is told apart from the topic of the same name", async ({ page }) => {
    await page.goto("/labs/test-design");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Design Lab");
    await page.getByRole("link", { name: "Test Design Techniques" }).click();
    await expect(page).toHaveURL(/\/topics\/test-design$/);
  });
});
