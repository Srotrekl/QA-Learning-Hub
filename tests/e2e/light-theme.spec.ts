import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { getAllSlugs } from "../../lib/topics";

// Same WCAG 2.x A/AA ruleset as the dark-theme checks, with the light theme selected the way a
// user does it (localStorage "theme" = "light", applied by ThemeToggle after load).

const ROUTES = ["/", "/about", ...getAllSlugs().map((slug) => `/topics/${slug}`)];
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 375, height: 667 },
] as const;

// Fade-in animations (framer-motion, inline opacity) must be finished before axe measures contrast.
async function settle(page: Page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')].every(
      (element) => element.style.opacity === "1"
    )
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );
}

async function openLight(page: Page, route: string) {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "light");
    // axe measures contrast, so the 0.2 s color transition of the theme switch must not run
    const style = document.createElement("style");
    style.textContent = "*,*::before,*::after{transition:none!important}";
    document.documentElement.appendChild(style);
  });
  await page.goto(route);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  // React may drop the node added before hydration; adding it again also snaps any running
  // transition to its final value.
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important}" });
  await settle(page);
}

// Code blocks (.force-dark) are dark in both themes, so they are not part of the light-theme
// check. Known issue there, present in the dark theme too (docs/BACKLOG.md): Sandpack comment
// color #6e7681 on #161b22 has 3.76:1.
async function violations(page: Page) {
  return (
    await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude(".force-dark").analyze()
  ).violations;
}

for (const viewport of VIEWPORTS) {
  test.describe(`Light theme a11y: ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const route of ROUTES) {
      test(`${route} has no WCAG A/AA violations`, async ({ page }) => {
        await openLight(page, route);
        expect(await violations(page)).toEqual([]);
      });
    }

    test("topic tabs (Code, Try it, Quiz) have no violations", async ({ page }) => {
      await openLight(page, "/topics/playwright");
      for (const name of ["Code", "Try it", "Quiz"]) {
        const tab = page.getByRole("tab", { name });
        await tab.click();
        // the old panel fades out before the new one fades in: wait for the new one first
        const tabId = await tab.getAttribute("id");
        await expect(page.locator(`[role="tabpanel"][aria-labelledby="${tabId}"]`)).toBeVisible();
        await settle(page);
        // Two known issues that exist in the dark theme too and are not about colors
        // (docs/BACKLOG.md): aria-controls pointing to an unmounted panel, and the scrollable
        // <pre> in the Code tab not being keyboard focusable. Only color rules decide here.
        const known = ["aria-valid-attr-value", "scrollable-region-focusable"];
        const found = (await violations(page)).filter((v) => !known.includes(v.id));
        expect(found, name).toEqual([]);
      }
    });

    test("SQL Lab has no violations: idle, schema open, failure, success", async ({ page }) => {
      await openLight(page, "/labs/sql");
      const run = page.getByRole("button", { name: /Spustit/ });
      await expect(run).toBeEnabled({ timeout: 20_000 });
      expect(await violations(page)).toEqual([]);

      await page.getByRole("button", { name: /Schéma databáze/ }).click();
      await expect(
        page
          .getByRole("region", { name: "Náhled tabulky transactions, 3 řádky" })
          .locator("tbody tr")
      ).toHaveCount(3);
      expect(await violations(page)).toEqual([]);

      await page.locator("#sql-input").fill("SELECT name FROM customers");
      await run.click();
      await expect(page.getByTestId("sql-feedback")).toHaveAttribute(
        "data-verdict",
        /partial|fail/
      );
      expect(await violations(page)).toEqual([]);

      await page.locator("#sql-input").fill("SELECT name, city FROM customers");
      await run.click();
      await expect(page.getByTestId("sql-feedback")).toHaveAttribute("data-verdict", "success");
      expect(await violations(page)).toEqual([]);

      await page.locator("#sql-input").fill("DELETE FROM customers");
      await run.click();
      await expect(page.getByTestId("sql-message")).toHaveAttribute("data-problem", "blocked");
      expect(await violations(page)).toEqual([]);
    });
  });
}

test.describe("Light theme: surfaces really switch", () => {
  test("cards, panels and the editor are light, code blocks stay dark", async ({ page }) => {
    await openLight(page, "/labs/sql");
    const surface = await page
      .locator("aside > div")
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(surface).toBe("rgb(246, 248, 250)");

    await openLight(page, "/topics/playwright");
    await page.getByRole("tab", { name: "Try it" }).click();
    const block = page.locator(".force-dark").first();
    await expect(block).toHaveCount(1);
    const darkText = await block
      .locator("*")
      .first()
      .evaluate((element) => getComputedStyle(element).getPropertyValue("--color-bg-surface"));
    expect(darkText.trim()).toBe("#161b22");
  });
});
