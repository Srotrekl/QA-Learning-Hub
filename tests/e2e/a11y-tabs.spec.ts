import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { getAllSlugs } from "../../lib/topics";

// Axe on every tab of every topic (the default tab is covered by the other a11y specs).
// Only known exception (docs/BACKLOG.md): Sandpack comment color has 3.76:1.

const TABS = ["Explanation", "Code", "Try it", "Quiz"];

async function settle(page: Page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')].every(
      (element) => element.style.opacity === "1"
    )
  );
}

for (const viewport of [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 375, height: 667 },
] as const) {
  test.describe(`A11y of topic tabs: ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const slug of getAllSlugs()) {
      test(`/topics/${slug}: every tab has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(`/topics/${slug}`);
        for (const name of TABS) {
          const tab = page.getByRole("tab", { name });
          await tab.click();
          const tabId = await tab.getAttribute("id");
          await expect(page.locator(`[role="tabpanel"][aria-labelledby="${tabId}"]`)).toBeVisible();
          await settle(page);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa"])
            .exclude(".sp-syntax-comment")
            .analyze();
          expect(results.violations, `${slug} / ${name}`).toEqual([]);
        }
      });
    }

    test("only the active tab declares aria-controls", async ({ page }) => {
      await page.goto("/topics/playwright");
      await page.getByRole("tab", { name: "Code" }).click();
      const controls = await page
        .getByRole("tab")
        .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute("aria-controls")));
      expect(controls.filter(Boolean)).toEqual(["panel-code"]);
    });

    test("code blocks are reachable by keyboard and have a name", async ({ page }) => {
      await page.goto("/topics/playwright");
      await page.getByRole("tab", { name: "Code" }).click();
      const block = page.locator("pre[aria-label^='Code:']").first();
      await expect(block).toBeVisible();
      await block.focus();
      await expect(block).toBeFocused();
    });
  });
}
