import { test, expect } from "@playwright/test";
import { getAllSlugs } from "../../lib/topics";

// Routes checked: home, about, a topic page, an unknown route (404 must carry headers too).
const ROUTES = ["/", "/about", "/topics/playwright", "/does-not-exist"];

test.describe("Security headers", () => {
  for (const route of ROUTES) {
    test(`${route} sends baseline security headers`, async ({ request }) => {
      const response = await request.get(route);
      const headers = response.headers();

      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["permissions-policy"]).toContain("microphone=()");
      expect(headers["permissions-policy"]).toContain("geolocation=()");
    });
  }

  test("CSP is Report-Only (not enforcing) and contains the key directives", async ({
    request,
  }) => {
    const response = await request.get("/");
    const headers = response.headers();

    // Phase 1a decision: report-only first. If this assertion fails because enforcement was
    // enabled on purpose, update this test together with docs/THREAT-MODEL.md.
    expect(headers["content-security-policy"]).toBeUndefined();

    const csp = headers["content-security-policy-report-only"];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test("production CSP does not allow unsafe-eval", async ({ request }) => {
    const response = await request.get("/");
    const csp = response.headers()["content-security-policy-report-only"] ?? "";
    expect(csp).not.toContain("'unsafe-eval'");
  });

  test("CSP allows only the documented external hosts", async ({ request }) => {
    const response = await request.get("/");
    const csp = response.headers()["content-security-policy-report-only"] ?? "";
    const hosts = [...csp.matchAll(/https:\/\/[^\s;]+/g)].map((match) => match[0]);
    const allowed = new Set([
      "https://cdn.jsdelivr.net",
      "https://*.codesandbox.io",
      "https://*.csb.app",
    ]);
    for (const host of hosts) {
      expect(allowed.has(host), `unexpected CSP host ${host}`).toBe(true);
    }
  });

  test("every topic page carries the headers", async ({ request }) => {
    for (const slug of getAllSlugs()) {
      const response = await request.get(`/topics/${slug}`);
      expect(response.headers()["x-content-type-options"], slug).toBe("nosniff");
    }
  });
});

test.describe("CSP in a real browser", () => {
  test("home and a topic page raise no CSP violations", async ({ page }) => {
    const violations: string[] = [];
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        (window as unknown as { __csp: string[] }).__csp ??= [];
        (window as unknown as { __csp: string[] }).__csp.push(
          `${event.effectiveDirective} <- ${event.blockedURI}`
        );
      });
    });

    for (const route of ["/", "/topics/playwright"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const found = await page.evaluate(
        () => (window as unknown as { __csp?: string[] }).__csp ?? []
      );
      violations.push(...found.map((entry) => `${route}: ${entry}`));
    }

    expect(violations).toEqual([]);
  });
});
