import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// User journeys of the SQL Lab UI (real browser, real Worker + SQLite WASM).

const STORAGE_KEY = "qa-hub:sql-lab";
const run = (page: Page) => page.getByRole("button", { name: /Spustit/ });
const feedback = (page: Page) => page.getByTestId("sql-feedback");

async function openLab(page: Page) {
  await page.goto("/labs/sql");
  await expect(run(page)).toBeEnabled({ timeout: 20_000 });
}

async function typeAndRun(page: Page, sql: string) {
  await page.locator("#sql-input").fill(sql);
  await run(page).click();
}

async function openExercise(page: Page, order: number, title: RegExp) {
  const list = page.getByRole("navigation", { name: "Seznam cvičení" });
  if (!(await list.isVisible())) {
    await page.getByRole("button", { name: /^Cvičení/ }).click();
  }
  await list.getByRole("button", { name: title }).click();
  await expect(page.getByTestId("exercise-title")).toBeVisible();
  void order;
}

test.describe("SQL Lab: journey (desktop)", () => {
  test("wrong query -> explanatory feedback, right query -> success and saved progress", async ({
    page,
  }) => {
    await openLab(page);
    await expect(page.getByTestId("exercise-title")).toHaveText("Seznam klientů");
    await expect(page.getByTestId("sql-progress")).toHaveText("0/14");

    await typeAndRun(page, "SELECT name FROM customers");
    await expect(feedback(page)).toHaveAttribute("data-verdict", /partial|fail/);
    await expect(feedback(page)).toContainText("Počet sloupců");
    // the feedback never reveals the correct data or the reference query
    await expect(page.getByTestId("reference-query")).toHaveCount(0);

    await typeAndRun(page, "SELECT name, city FROM customers");
    await expect(feedback(page)).toHaveAttribute("data-verdict", "success");
    await expect(feedback(page)).toContainText("SELECT určuje");
    await expect(page.getByTestId("sql-progress")).toHaveText("1/14");

    await page.reload();
    await expect(page.getByTestId("sql-progress")).toHaveText("1/14");
    // resumes at the first unsolved exercise
    await expect(page.getByTestId("exercise-title")).toHaveText("Spořicí účty");
    await expect(
      page.getByRole("navigation", { name: "Seznam cvičení" }).locator('[data-state="solved"]')
    ).toHaveCount(1);
  });

  test("reports order and duplicate problems without showing correct data", async ({ page }) => {
    await openLab(page);
    await openExercise(page, 4, /Pět největších plateb/);
    await typeAndRun(page, "SELECT id, amount FROM transactions");
    await expect(feedback(page)).toHaveAttribute("data-verdict", /partial|fail/);
    await expect(feedback(page)).toContainText(/Počet řádků|Hodnoty/);
  });

  test("hints open step by step and unlock the reference solution after the 3rd", async ({
    page,
  }) => {
    await openLab(page);
    const reference = page.getByTestId("reference-button");
    await expect(reference).toBeDisabled();
    const hint = page.getByTestId("hint-button");
    await expect(hint).toHaveText("Nápověda 1/3");
    await hint.click();
    await expect(hint).toHaveText("Nápověda 2/3");
    await hint.click();
    await hint.click();
    await expect(hint).toBeDisabled();
    await expect(page.getByTestId("hints").getByRole("listitem")).toHaveCount(3);
    await expect(reference).toBeEnabled();
    await reference.click();
    await expect(page.getByTestId("reference-query")).toContainText("SELECT name, city");
  });

  test("shows blocked, SQL error and timeout as distinct states", async ({ page }) => {
    await openLab(page);
    const message = page.getByTestId("sql-message");
    await typeAndRun(page, "DELETE FROM customers");
    await expect(message).toHaveAttribute("data-problem", "blocked");
    await typeAndRun(page, "SELECT nope FROM customers");
    await expect(message).toHaveAttribute("data-problem", "sql-error");
    await typeAndRun(page, "SELECT length(printf('%900000000s', 'x'))");
    await expect(message).toHaveAttribute("data-problem", "memory");
    await typeAndRun(
      page,
      "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT COUNT(*) FROM r"
    );
    await expect(message).toHaveAttribute("data-problem", "timeout", { timeout: 10_000 });
    await expect(run(page)).toBeEnabled({ timeout: 20_000 });
  });

  test("Ctrl+Enter runs the query, 'Vrátit dotaz' restores the starter, Tab leaves the editor", async ({
    page,
  }) => {
    await openLab(page);
    const editor = page.locator("#sql-input");
    await editor.fill("SELECT 1 AS one");
    await editor.press("Control+Enter");
    await expect(page.getByTestId("sql-table")).toBeVisible();

    await page.getByRole("button", { name: "Vrátit dotaz" }).click();
    await expect(editor).toContainText("Sem napiš dotaz");

    await editor.focus();
    await page.keyboard.press("Tab");
    await expect(editor).not.toBeFocused();
  });

  test("'Obnovit databázi' keeps the lab usable", async ({ page }) => {
    await openLab(page);
    await page.getByRole("button", { name: "Obnovit databázi" }).click();
    await expect(page.getByTestId("sql-notice")).toContainText("Databáze byla obnovena");
    await typeAndRun(page, "SELECT COUNT(*) AS n FROM customers");
    await expect(page.getByTestId("sql-table").getByRole("cell", { name: "12" })).toBeVisible();
  });

  test("schema panel shows relations, conventions and a 3-row live preview", async ({ page }) => {
    await openLab(page);
    await page.getByRole("button", { name: /Schéma databáze/ }).click();
    const panel = page.getByTestId("schema-panel");
    await expect(panel).toContainText("accounts.customer_id → customers.id");
    await expect(panel).toContainText("transactions.account_id → accounts.id");
    await expect(panel).toContainText("type");
    const preview = panel.getByRole("region", { name: "Náhled tabulky customers, 3 řádky" });
    await expect(preview.locator("tbody tr")).toHaveCount(3);
  });

  test("exercise 6 (read) is multiple choice, no SQL is run", async ({ page }) => {
    await openLab(page);
    await openExercise(page, 6, /Co tento dotaz vrátí/);
    await expect(page.locator("#sql-input")).toHaveCount(0);
    const radios = page.getByRole("radio");
    await radios.nth(0).check();
    await page.getByRole("button", { name: "Zkontrolovat odpověď" }).click();
    await expect(feedback(page)).toHaveAttribute("data-verdict", "fail");
    await radios.nth(2).check();
    await page.getByRole("button", { name: "Zkontrolovat odpověď" }).click();
    await expect(feedback(page)).toHaveAttribute("data-verdict", "success");
    await expect(page.getByTestId("sql-progress")).toHaveText("1/14");
  });

  test("exercise 7 (AI review): verdict first, then the corrected query", async ({ page }) => {
    await openLab(page);
    await openExercise(page, 7, /AI dotaz: průměrný výběr/);
    await page.getByRole("button", { name: "Je správně" }).click();
    await expect(page.getByTestId("verdict-result")).toContainText("Takhle ne");
    await page.getByRole("button", { name: "Je špatně" }).click();
    await expect(page.getByTestId("verdict-result")).toContainText("má chybu");

    await typeAndRun(
      page,
      "SELECT AVG(amount) AS avg_withdrawal FROM transactions WHERE type = 'withdrawal' AND booked_at BETWEEN '2026-03-01' AND '2026-03-31'"
    );
    await expect(feedback(page)).toHaveAttribute("data-verdict", "success");
  });

  test("corrupted localStorage fails closed to empty progress", async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(
        key,
        '{"version":1,"solved":["<img src=x onerror=alert(1)>"],"hints":{}}'
      );
    }, STORAGE_KEY);
    await page.goto("/labs/sql");
    await expect(page.getByTestId("sql-progress")).toHaveText("0/14");
    await expect(page.getByTestId("exercise-title")).toHaveText("Seznam klientů");
  });

  test("home page links to the lab (card and header link)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /SQL Lab/ })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Labs" }).click();
    await expect(page).toHaveURL(/\/labs\/sql$/);
  });

  test("has no WCAG A/AA violations (idle, with feedback and with schema open)", async ({
    page,
  }) => {
    await openLab(page);
    const scan = async () =>
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations;
    expect(await scan()).toEqual([]);
    await page.getByRole("button", { name: /Schéma databáze/ }).click();
    await expect(page.getByTestId("schema-panel").locator("tbody tr").first()).toBeVisible();
    expect(await scan()).toEqual([]);
    await typeAndRun(page, "SELECT name FROM customers");
    await expect(feedback(page)).toBeVisible();
    expect(await scan()).toEqual([]);
    await typeAndRun(page, "SELECT name, city FROM customers");
    await expect(feedback(page)).toHaveAttribute("data-verdict", "success");
    expect(await scan()).toEqual([]);
  });
});

test.describe("SQL Lab: mobile (375x667)", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("panels collapse, textarea editor, results scroll inside their box, no page overflow", async ({
    page,
  }) => {
    await openLab(page);
    await expect(page.locator("textarea#sql-input")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Seznam cvičení" })).toBeHidden();

    await page.getByRole("button", { name: /^Cvičení/ }).click();
    await expect(page.getByRole("navigation", { name: "Seznam cvičení" })).toBeVisible();
    await page.getByRole("button", { name: /Spořicí účty/ }).click();
    await expect(page.getByTestId("exercise-title")).toHaveText("Spořicí účty");
    // picking an exercise closes the panel again
    await expect(page.getByRole("navigation", { name: "Seznam cvičení" })).toBeHidden();

    await typeAndRun(page, "SELECT * FROM transactions");
    await expect(page.getByTestId("sql-table")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("has no WCAG A/AA violations on mobile", async ({ page }) => {
    await openLab(page);
    const scan = async () =>
      (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations;
    expect(await scan()).toEqual([]);
    await page.getByRole("button", { name: /^Cvičení/ }).click();
    await page.getByRole("button", { name: /Schéma databáze/ }).click();
    await expect(page.getByTestId("schema-panel").locator("tbody tr").first()).toBeVisible();
    // an open schema panel with wide preview tables must not widen the page
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await scan()).toEqual([]);
    await typeAndRun(page, "SELECT * FROM transactions");
    await expect(page.getByTestId("sql-table")).toBeVisible();
    expect(await scan()).toEqual([]);
  });
});
