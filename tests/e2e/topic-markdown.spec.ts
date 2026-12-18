import { expect, test } from "@playwright/test";
import { getAllSlugs, getTopicBySlug } from "../../lib/topics";
import type { Topic } from "../../lib/types";

// Under the Playwright runner the dynamic import is wrapped once more (CJS interop).
async function loadTopic(slug: string): Promise<Topic> {
  const loaded = (await getTopicBySlug(slug)) as (Topic & { default?: Topic }) | null;
  if (!loaded) throw new Error(`unknown topic ${slug}`);
  return loaded.default ?? loaded;
}

// Topic explanations are markdown. Tables, horizontal rules and code fences must be rendered,
// not shown as raw text.

const HAS_TABLE = /^\s*\|.*\|\s*\n\s*\|[\s:|-]+\|/m;
const HAS_ORDERED_LIST = /^\d+\. /m;
const HAS_FENCE = /^\s*```/m;

// Numbered lines inside a code fence are code, not a list.
function stripFences(source: string): string {
  return source.replace(/^\s*```[\s\S]*?^\s*```/gm, "");
}

for (const lang of ["en", "cs"] as const) {
  for (const slug of getAllSlugs()) {
    test(`/topics/${slug} (${lang}): markdown is rendered, not shown raw`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("lang", l), lang);
      await page.goto(`/topics/${slug}`);

      const topic = await loadTopic(slug);
      const source = (lang === "cs" ? topic.cs?.explanation : undefined) ?? topic.explanation ?? "";

      const panel = page.getByRole("tabpanel");
      await expect(panel.getByRole("heading").first()).toBeVisible();

      const text = await panel.innerText();
      expect(text).not.toContain("|---");
      expect(text).not.toContain("```");
      for (const line of text.split("\n")) {
        expect(line.startsWith("| "), `raw table row: ${line}`).toBe(false);
        expect(line.trim(), "raw horizontal rule").not.toBe("---");
      }

      if (HAS_TABLE.test(source)) {
        await expect(panel.locator("table").first()).toBeVisible();
      } else {
        await expect(panel.locator("table")).toHaveCount(0);
      }
      if (HAS_ORDERED_LIST.test(stripFences(source))) {
        await expect(panel.locator("ol").first()).toBeVisible();
      }
      if (HAS_FENCE.test(source)) {
        await expect(panel.locator("pre").first()).toBeVisible();
      }
    });
  }
}
