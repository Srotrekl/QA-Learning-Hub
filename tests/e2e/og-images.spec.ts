import { test, expect } from "@playwright/test";
import { getAllSlugs } from "../../lib/topics";

// Regression guard: a Next.js upgrade made the home OG image throw at render time
// ("Expected <div> to have explicit display: flex") and nothing in CI noticed.
test.describe("Open Graph images", () => {
  const routes = ["/opengraph-image", ...getAllSlugs().map((s) => `/topics/${s}/opengraph-image`)];

  for (const route of routes) {
    test(`${route} renders a PNG`, async ({ request }) => {
      const response = await request.get(route);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("image/png");
      expect((await response.body()).byteLength).toBeGreaterThan(1000);
    });
  }
});
