import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Test Design journeys: write test cases, get coverage feedback, keep progress.

const STORAGE_KEY = "qa-hub:test-design";

const addCase = (page: Page) => page.getByRole("button", { name: "+ Přidat případ" }).click();
const evaluate = (page: Page) => page.getByRole("button", { name: "Vyhodnotit" }).click();
const progress = (page: Page) => page.getByTestId("td-progress");
const result = (page: Page) => page.getByTestId("td-result");

async function selectExercise(page: Page, order: number) {
  await page
    .getByRole("navigation", { name: "Seznam cvičení" })
    .getByRole("button", { name: new RegExp(`^${order}\\.`) })
    .click();
}

async function addValue(
  page: Page,
  n: number,
  input: string,
  expected: "valid" | "invalid",
  label: string
) {
  await addCase(page);
  await page.getByRole("textbox", { name: `${label}, případ ${n}` }).fill(input);
  await page.getByLabel(`Očekávaný výsledek, případ ${n}`).selectOption(expected);
}

async function addTransition(
  page: Page,
  n: number,
  from: string,
  to: string,
  expected: "valid" | "invalid"
) {
  await addCase(page);
  await page.getByLabel(`Ze stavu, případ ${n}`).selectOption(from);
  await page.getByLabel(`Do stavu, případ ${n}`).selectOption(to);
  await page.getByLabel(`Očekávaný výsledek, případ ${n}`).selectOption(expected);
}

test.describe("Test Design: journey (desktop)", () => {
  test("T1: cover the required classes, pass, and the progress survives a reload", async ({
    page,
  }) => {
    await page.goto("/labs/test-design");
    await expect(progress(page)).toHaveText("Dokončeno 0/5");

    const cases: [string, "valid" | "invalid"][] = [
      ["10", "invalid"],
      ["40", "valid"],
      ["80", "invalid"],
    ];
    for (const [index, [input, expected]] of cases.entries()) {
      await addValue(page, index + 1, input, expected, "Věk");
    }
    await evaluate(page);
    await expect(result(page)).toHaveAttribute("data-passed", "false");
    await expect(result(page)).toContainText("Záporné číslo");

    await addValue(page, 4, "-5", "invalid", "Věk");
    await evaluate(page);
    await expect(result(page)).toHaveAttribute("data-passed", "true");
    await expect(progress(page)).toHaveText("Dokončeno 1/5");
    await expect(page.getByTestId("td-explanation")).toContainText("samostatná neplatná třída");

    await page.reload();
    await expect(progress(page)).toHaveText("Dokončeno 1/5");
    await expect(page.getByRole("textbox", { name: "Věk, případ 4" })).toHaveValue("-5");
  });

  test("17,5 is right but different: it covers the not-integer class, not the boundary 17", async ({
    page,
  }) => {
    await page.goto("/labs/test-design");
    await addValue(page, 1, "17,5", "invalid", "Věk");
    await evaluate(page);
    await expect(page.locator('[data-item="cls-not-integer"]')).toHaveAttribute(
      "data-covered",
      "true"
    );
    await expect(page.locator('[data-item="cls-below"]')).toHaveAttribute("data-covered", "false");
    await expect(result(page)).toContainText("není celá");

    await selectExercise(page, 2);
    await addValue(page, 1, "17,5", "invalid", "Věk");
    await evaluate(page);
    await expect(page.locator('[data-item="bnd-17"]')).toHaveAttribute("data-covered", "false");
    await expect(page.locator('[data-status="no-coverage"]')).toHaveCount(1);
  });

  test("a wrong expectation is explained and does not count", async ({ page }) => {
    await page.goto("/labs/test-design");
    await selectExercise(page, 2);
    await addValue(page, 1, "18", "invalid", "Věk");
    await evaluate(page);
    const item = page.locator('[data-status="wrong"]');
    await expect(item).toContainText("Podle pravidla má vyjít: Platné");
    await expect(page.locator('[data-item="bnd-18"]')).toHaveAttribute("data-covered", "false");
  });

  test("T3 uses the heller as the step and links to BUG-01 only with 100 000", async ({ page }) => {
    await page.goto("/labs/test-design");
    await selectExercise(page, 3);
    await expect(page.getByTestId("td-task")).toContainText("1,00 Kč do 100 000,00 Kč");
    const boundaries: [string, "valid" | "invalid"][] = [
      ["0,99", "invalid"],
      ["1,00", "valid"],
      ["100000,01", "invalid"],
    ];
    for (const [index, [input, expected]] of boundaries.entries()) {
      await addValue(page, index + 1, input, expected, "Částka v Kč");
    }
    await evaluate(page);
    await expect(page.getByTestId("bug-hunt-link")).toHaveAttribute("data-found", "false");
    await expect(page.getByTestId("bug-hunt-link")).toContainText("Zatím ne");

    await addValue(page, 4, "100000,00", "valid", "Částka v Kč");
    await evaluate(page);
    await expect(page.getByTestId("bug-hunt-link")).toHaveAttribute("data-found", "true");
    await expect(page.getByTestId("bug-hunt-link")).toContainText("BUG-01");
    await expect(page.getByTestId("td-explanation")).toContainText("nejmenší jednotka");
    // the boundaries cover three classes, but not "more than 2 decimal places"
    await expect(result(page)).toHaveAttribute("data-passed", "false");
    await expect(result(page)).toContainText("Chybí: Víc než 2 desetinná místa");

    await addValue(page, 5, "1,005", "invalid", "Částka v Kč");
    await evaluate(page);
    await expect(result(page)).toHaveAttribute("data-passed", "true");
    await expect(page.locator('[data-status="counted"]').nth(4)).toContainText("zaokrouhlit");
  });

  test("T3 does not touch the Bug Hunt progress", async ({ page }) => {
    await page.goto("/labs/test-design");
    await selectExercise(page, 3);
    await addValue(page, 1, "100000", "valid", "Částka v Kč");
    await evaluate(page);
    expect(await page.evaluate(() => localStorage.getItem("qa-hub:bug-hunt"))).toBeNull();
  });

  test("T4: all three rules together are capped at 15 %", async ({ page }) => {
    await page.goto("/labs/test-design");
    await selectExercise(page, 4);
    await addCase(page);
    for (const name of ["Člen klubu", "Objednávka ≥ 1 000 Kč", "Kupón"]) {
      await page.getByRole("checkbox", { name: new RegExp(`^${name}`) }).check();
    }
    await page.getByLabel("Očekávaná sleva, případ 1").selectOption("20");
    await evaluate(page);
    await expect(page.locator('[data-status="wrong"]')).toContainText("omezena na 15 %");
    await page.getByLabel("Očekávaná sleva, případ 1").selectOption("15");
    await evaluate(page);
    await expect(page.locator('[data-item="cmb-yyy"]')).toHaveAttribute("data-covered", "true");
    await expect(page.getByTestId("td-task")).toContainText(
      "objednávka přesně 1 000 Kč slevu dostává"
    );
  });

  test("T5: needs all 5 valid transitions plus a skip and a leave-final-state case", async ({
    page,
  }) => {
    await page.goto("/labs/test-design");
    await selectExercise(page, 5);
    const valid: [string, string][] = [
      ["created", "authorized"],
      ["created", "rejected"],
      ["created", "cancelled"],
      ["authorized", "sent"],
      ["authorized", "cancelled"],
    ];
    for (const [index, [from, to]] of valid.entries()) {
      await addTransition(page, index + 1, from, to, "valid");
    }
    await addTransition(page, 6, "created", "sent", "invalid");
    await evaluate(page);
    await expect(result(page)).toHaveAttribute("data-passed", "false");
    await expect(result(page)).toContainText("odchod z koncového stavu");

    await addTransition(page, 7, "sent", "cancelled", "invalid");
    await evaluate(page);
    await expect(result(page)).toHaveAttribute("data-passed", "true");
    await expect(progress(page)).toHaveText("Dokončeno 1/5");
    await expect(page.locator('[data-status="counted"]').nth(5)).toContainText("autorizac");
  });
});

test.describe("Test Design: untrusted data", () => {
  test("an HTML payload in a case is shown as text and nothing runs", async ({ page }) => {
    let dialog = false;
    page.on("dialog", () => {
      dialog = true;
    });
    await page.goto("/labs/test-design");
    await addValue(page, 1, "<img src=x onerror=alert(1)>", "invalid", "Věk");
    await evaluate(page);
    await expect(page.getByTestId("td-result-panel")).toContainText("<img src=x onerror=alert(1)>");
    await expect(page.getByTestId("td-result-panel").locator("img")).toHaveCount(0);
    expect(dialog).toBe(false);
    await page.reload();
    await expect(page.getByTestId("td-cases").locator("img")).toHaveCount(0);
  });

  for (const [name, value] of [
    ["not JSON", "{oops"],
    ["wrong shape", JSON.stringify({ version: 1, exercises: "x" })],
    [
      "a case of the wrong kind",
      JSON.stringify({
        version: 1,
        exercises: [
          { id: "T4", cases: [{ kind: "value", input: "1", expected: "valid" }], passed: true },
        ],
      }),
    ],
    ["oversize", "x".repeat(70_000)],
  ] as const) {
    test(`corrupted storage (${name}) starts empty without a crash`, async ({ page }) => {
      await page.addInitScript(([key, raw]) => localStorage.setItem(key, raw), [
        STORAGE_KEY,
        value,
      ] as const);
      await page.goto("/labs/test-design");
      await expect(progress(page)).toHaveText("Dokončeno 0/5");
      await expect(page.getByTestId("no-cases")).toBeVisible();
    });
  }
});

test.describe("Test Design: mobile (375x667)", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("segments switch the visible part and nothing overflows sideways", async ({ page }) => {
    await page.goto("/labs/test-design");
    await expect(page.getByTestId("td-task")).toBeVisible();
    await expect(page.getByTestId("td-cases")).toBeHidden();

    await page.getByRole("button", { name: "Moje případy" }).click();
    await expect(page.getByTestId("td-cases")).toBeVisible();
    await addValue(page, 1, "40", "valid", "Věk");
    await evaluate(page);
    await expect(page.getByTestId("td-result-panel")).toBeVisible();
    await expect(page.getByTestId("td-cases")).toBeHidden();

    await page.getByRole("button", { name: "Cvičení" }).click();
    await expect(page.getByRole("navigation", { name: "Seznam cvičení" })).toBeVisible();

    for (const name of ["Cvičení", "Zadání", "Moje případy", "Výsledek"]) {
      await page.getByRole("button", { name, exact: true }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("Test Design: accessibility", () => {
  const scan = async (page: Page) =>
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations;

  for (const viewport of [
    { name: "desktop", width: 1280, height: 900 },
    { name: "mobile", width: 375, height: 667 },
  ]) {
    for (const theme of ["dark", "light"]) {
      test(`no WCAG A/AA violations: ${viewport.name}, ${theme} theme`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.addInitScript((value) => {
          localStorage.setItem("theme", value);
          const style = document.createElement("style");
          style.textContent = "*,*::before,*::after{transition:none!important}";
          document.documentElement.appendChild(style);
        }, theme);
        await page.goto("/labs/test-design");
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important}" });
        expect(await scan(page)).toEqual([]);

        const mobile = viewport.name === "mobile";
        if (mobile) await page.getByRole("button", { name: "Cvičení", exact: true }).click();
        await selectExercise(page, 3);
        if (mobile) await page.getByRole("button", { name: "Moje případy" }).click();
        await addValue(page, 1, "0,99", "invalid", "Částka v Kč");
        await addValue(page, 2, "100000", "valid", "Částka v Kč");
        expect(await scan(page)).toEqual([]);
        await evaluate(page);
        await expect(result(page)).toBeVisible();
        await expect(page.getByTestId("bug-hunt-link")).toBeVisible();
        expect(await scan(page)).toEqual([]);

        // table and transition editors
        if (mobile) await page.getByRole("button", { name: "Cvičení", exact: true }).click();
        await selectExercise(page, 4);
        if (mobile) await page.getByRole("button", { name: "Moje případy" }).click();
        await addCase(page);
        expect(await scan(page)).toEqual([]);
        if (mobile) await page.getByRole("button", { name: "Cvičení", exact: true }).click();
        await selectExercise(page, 5);
        if (mobile) await page.getByRole("button", { name: "Moje případy" }).click();
        await addTransition(page, 1, "created", "sent", "invalid");
        await evaluate(page);
        await expect(result(page)).toBeVisible();
        expect(await scan(page)).toEqual([]);
      });
    }
  }
});

test.describe("Labs entry points", () => {
  test("the labs page and the home page link to Test Design", async ({ page }) => {
    await page.goto("/labs");
    await page.locator('a[href="/labs/test-design"]').click();
    await expect(page).toHaveURL(/\/labs\/test-design$/);
    await page.goto("/");
    await expect(page.locator('a[href="/labs/test-design"]')).toBeVisible();
  });
});
