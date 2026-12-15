import { expect, test, type Page } from "@playwright/test";

// These tests exercise the REAL runtime in a browser: Web Worker, SQLite WASM served from our own
// origin, query validation, timeout and result caps.

async function runQuery(page: Page, sql: string) {
  await page.locator("#sql-input").fill(sql);
  await page.getByRole("button", { name: /Spustit/ }).click();
}

const message = (page: Page) => page.getByTestId("sql-message");

test.describe("SQL runtime (browser)", () => {
  test("runs a SELECT inside a Web Worker and shows the rows", async ({ page }) => {
    await page.goto("/labs/sql");
    await runQuery(page, "SELECT COUNT(*) AS n FROM customers");
    await expect(page.getByTestId("sql-table")).toBeVisible();
    await expect(page.getByTestId("sql-table").getByRole("cell", { name: "12" })).toBeVisible();
    expect(page.workers().length).toBeGreaterThanOrEqual(1);
  });

  test("rejects writes, multiple statements, PRAGMA and ATTACH, and keeps the data intact", async ({
    page,
  }) => {
    await page.goto("/labs/sql");
    const blocked = [
      "DELETE FROM customers",
      "SELECT 1; DELETE FROM customers",
      "PRAGMA query_only = OFF",
      "ATTACH DATABASE ':memory:' AS x",
      "WITH x AS (SELECT 1) DELETE FROM customers",
      "SELECT load_extension('x')",
    ];
    for (const sql of blocked) {
      await runQuery(page, sql);
      await expect(message(page), sql).toHaveAttribute("data-status", "rejected");
    }
    await runQuery(page, "SELECT COUNT(*) AS n FROM customers");
    await expect(page.getByTestId("sql-table").getByRole("cell", { name: "12" })).toBeVisible();
  });

  test("shows a SQLite error as text", async ({ page }) => {
    await page.goto("/labs/sql");
    await runQuery(page, "SELECT missing_column FROM customers");
    await expect(message(page)).toHaveAttribute("data-status", "error");
    await expect(message(page)).toContainText("missing_column");
  });

  test("terminates a runaway query and recovers with a fresh Worker", async ({ page }) => {
    await page.goto("/labs/sql");
    await runQuery(
      page,
      "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT COUNT(*) FROM r"
    );
    await expect(message(page)).toHaveAttribute("data-status", "timeout", { timeout: 10_000 });

    await runQuery(page, "SELECT COUNT(*) AS n FROM customers");
    await expect(page.getByTestId("sql-table").getByRole("cell", { name: "12" })).toBeVisible({
      timeout: 15_000,
    });
  });

  test("a memory bomb fails fast with an error and the lab stays usable", async ({ page }) => {
    await page.goto("/labs/sql");
    await runQuery(page, "SELECT length(printf('%900000000s', 'x'))");
    await expect(message(page)).toHaveAttribute("data-status", "error");
    await expect(message(page)).toContainText(/out of memory/i);

    await runQuery(page, "SELECT COUNT(*) AS n FROM customers");
    await expect(page.getByTestId("sql-table").getByRole("cell", { name: "12" })).toBeVisible();
  });

  test("caps large results and says so", async ({ page }) => {
    await page.goto("/labs/sql");
    await runQuery(
      page,
      "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 5000) SELECT n FROM r"
    );
    await expect(page.getByTestId("sql-summary")).toContainText("500 řádků");
    await expect(page.getByTestId("sql-summary")).toContainText("zkrácen");
  });

  test("loads everything from our own origin and raises no CSP violations", async ({ page }) => {
    const requests: string[] = [];
    const cspMessages: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    page.on("console", (msg) => {
      if (/Content Security Policy|Content-Security-Policy/i.test(msg.text())) {
        cspMessages.push(msg.text());
      }
    });

    await page.goto("/labs/sql");
    await runQuery(page, "SELECT 1 AS one");
    await expect(page.getByTestId("sql-table")).toBeVisible();

    const origin = new URL(page.url()).origin;
    const foreign = requests.filter(
      (url) => !url.startsWith(origin) && !url.startsWith("data:") && !url.startsWith("blob:")
    );
    expect(foreign).toEqual([]);
    expect(requests.some((url) => url.includes("/vendor/sql.js/sql-wasm-browser.wasm"))).toBe(true);
    expect(cspMessages).toEqual([]);
  });

  test("the SQL engine is not downloaded on the home page", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(requests.filter((url) => url.includes("sql-wasm"))).toEqual([]);
  });
});
