import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { getAllSlugs } from "../../lib/topics";

// Same WCAG 2.x A/AA ruleset as the desktop checks in smoke.spec.ts, on a phone-sized viewport.
test.use({ viewport: { width: 375, height: 667 } });

// Axe measures contrast, so the fade-in animations have to finish first
async function waitForAnimations(page: Page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')].every(
      (element) => element.style.opacity === "1"
    )
  );
}

const ROUTES = ["/", "/about", ...getAllSlugs().map((slug) => `/topics/${slug}`)];

test.describe("A11y — mobile viewport (375×667)", () => {
  for (const route of ROUTES) {
    test(`${route} has no WCAG A/AA violations`, async ({ page }) => {
      await page.goto(route);
      await waitForAnimations(page);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test("home page has no horizontal scroll on mobile", async ({ page }) => {
    await page.goto("/");
    await waitForAnimations(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
