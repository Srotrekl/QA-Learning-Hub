import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Bug Hunt journeys: use the buggy app, write a report, get the rubric feedback, keep progress.

const STORAGE_KEY = "qa-hub:bug-hunt";
const ACCOUNT = "1234567890/0800";

async function useApp(page: Page, input: { account?: string; amount: string; message?: string }) {
  await page.getByTestId("app-account").fill(input.account ?? ACCOUNT);
  await page.getByTestId("app-amount").fill(input.amount);
  await page.getByTestId("app-message").fill(input.message ?? "");
  await page.getByRole("button", { name: "Odeslat převod" }).click();
}

type Report = Partial<{
  title: string;
  environment: string;
  preconditions: string;
  area: string;
  behavior: string;
  account: string;
  amount: string;
  message: string;
  steps: string;
  expected: string;
  actual: string;
  severity: string;
  priority: string;
}>;

const B1: Report = {
  title: "Částka 100000 je odmítnuta, ač je v limitu",
  environment: "Chrome 126, Windows 11",
  preconditions: "Zůstatek 120 000 Kč, formulář je prázdný",
  area: "amount",
  behavior: "rejected-valid",
  account: ACCOUNT,
  amount: "100000",
  message: "",
  steps:
    "1. Otevři formulář převodu\n2. Zadej účet 1234567890/0800\n3. Zadej částku 100000\n4. Klikni na Odeslat převod",
  expected: "Převod se provede, protože 100 000 Kč je platná horní hranice",
  actual: "Formulář zobrazí hlášku Maximální částka je 100 000 Kč",
  severity: "major",
  priority: "medium",
};

async function writeReport(page: Page, report: Report) {
  for (const name of [
    "title",
    "environment",
    "preconditions",
    "account",
    "amount",
    "message",
    "steps",
    "expected",
    "actual",
  ] as const) {
    await page.getByTestId(`report-${name}`).fill(report[name] ?? "");
  }
  for (const name of ["area", "behavior", "severity", "priority"] as const) {
    if (report[name]) await page.getByTestId(`report-${name}`).selectOption(report[name]!);
  }
  await page.getByRole("button", { name: "Odeslat report" }).click();
}

const feedback = (page: Page) => page.getByTestId("report-feedback");
const progress = (page: Page) => page.getByTestId("bug-progress");

test.describe("Bug Hunt: journey (desktop)", () => {
  test("find a bug, report it, get 100 points, progress is saved", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    await expect(progress(page)).toHaveText("Nalezeno 0/7");

    await useApp(page, { amount: "100000" });
    await expect(page.getByTestId("app-amount-error")).toHaveText("Maximální částka je 100 000 Kč");

    await writeReport(page, B1);
    await expect(feedback(page)).toHaveAttribute("data-status", "accepted");
    await expect(page.getByTestId("report-score")).toHaveText("100/100");
    await expect(page.getByTestId("report-explanation")).toContainText("o jedničku");
    await expect(page.getByTestId("reveal-severity")).toContainText("sedí přesně");
    await expect(progress(page)).toHaveText("Nalezeno 1/7");

    await page.reload();
    await expect(progress(page)).toHaveText("Nalezeno 1/7");
    await expect(page.getByTestId("report-list").getByRole("listitem")).toHaveCount(1);
    await page.getByTestId("report-list").getByRole("button").click();
    await expect(page.getByTestId("report-feedback")).toHaveAttribute("data-status", "accepted");
  });

  test("a one-step-off severity still shows the reasoning for the right value", async ({
    page,
  }) => {
    await page.goto("/labs/bug-hunt");
    await writeReport(page, { ...B1, severity: "minor" });
    await expect(feedback(page)).toHaveAttribute("data-status", "accepted");
    await expect(page.getByTestId("reveal-severity")).toContainText("o stupeň vedle");
    await expect(page.getByTestId("reveal-severity")).toContainText("Major");
    await expect(page.getByTestId("reveal-priority")).toContainText("Medium");
  });

  test("a false report gets 'this matches the specification' and the reason", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    await writeReport(page, { ...B1, amount: "5000", title: "Částka 5000 se nepřijme správně" });
    await expect(feedback(page)).toHaveAttribute("data-status", "no-match");
    await expect(feedback(page)).toContainText("Toto chování odpovídá zadání, nejde o chybu.");
    await expect(feedback(page)).toContainText("5000");
    await expect(progress(page)).toHaveText("Nalezeno 0/7");
  });

  test("overlapping bugs: the learner picks the situation, with neutral wording", async ({
    page,
  }) => {
    await page.goto("/labs/bug-hunt");
    await writeReport(page, {
      ...B1,
      title: "Potvrzení převodu ukazuje divný text u zprávy",
      area: "submit",
      behavior: "wrong-display",
      amount: "5000",
      message: "",
      severity: "minor",
      priority: "low",
    });
    const choice = page.getByTestId("report-choice");
    await expect(choice).toBeVisible();
    await expect(choice).toContainText("Kterou z těchto situací myslíš?");
    await expect(choice.getByRole("radio")).toHaveCount(2);
    await expect(choice).not.toContainText(/undefined|chyba/i);
    await expect(feedback(page)).toHaveCount(0);

    await choice.getByRole("radio", { name: "Řádek se zprávou v potvrzení převodu" }).check();
    await choice.getByRole("button", { name: "Potvrdit výběr" }).click();
    await expect(feedback(page)).toHaveAttribute("data-status", /accepted|not-accepted/);
    await expect(feedback(page)).toContainText("undefined");
  });

  test("the app shows the display bugs and the balance bug to a tester who looks", async ({
    page,
  }) => {
    await page.goto("/labs/bug-hunt");
    await expect(page.getByTestId("balance")).toHaveText(/120\s000\sKč/);
    await useApp(page, { amount: "1000" });
    await expect(page.getByTestId("conf-message")).toHaveText("undefined");
    await expect(page.getByTestId("conf-amount")).toHaveText("1000Kč");
    await expect(page.getByTestId("balance")).toHaveText(/118\s000\sKč/);
  });

  test("the specification can be opened and says the account format is simplified", async ({
    page,
  }) => {
    await page.goto("/labs/bug-hunt");
    await page.getByRole("button", { name: /Zadání formuláře/ }).click();
    await expect(page.getByTestId("spec")).toContainText("zjednodušený");
    await expect(page.getByTestId("spec")).toContainText("modulo 11");
  });

  test("the rubric note is honest about what is graded", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    await expect(page.getByTestId("rubric-note")).toContainText("strukturu a úplnost");
    await expect(page.getByTestId("rubric-note")).toContainText(
      "ne to, jestli je popis věcně dobrý"
    );
  });

  test("report text is rendered as text, never as HTML", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    await writeReport(page, { ...B1, title: '<img src=x onerror="alert(1)"> hranice' });
    await expect(feedback(page)).toBeVisible();
    await expect(page.getByTestId("report-list")).toContainText('<img src=x onerror="alert(1)">');
    await expect(page.getByTestId("report-list").locator("img")).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });

  test("corrupted or oversized storage fails closed to empty progress", async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          reports: [{ id: "<script>", area: "x", title: "y".repeat(500) }],
        })
      );
    }, STORAGE_KEY);
    await page.goto("/labs/bug-hunt");
    await expect(progress(page)).toHaveText("Nalezeno 0/7");
    await expect(page.getByTestId("reports-empty")).toBeVisible();
  });

  test("required selections are checked before evaluating", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    await page.getByRole("button", { name: "Odeslat report" }).click();
    await expect(page.getByTestId("report-problems")).toContainText("Vyber oblast");
    await expect(feedback(page)).toHaveCount(0);
  });
});

test.describe("Bug Hunt: accessibility", () => {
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
        await page.goto("/labs/bug-hunt");
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important}" });
        expect(await scan(page)).toEqual([]);

        const mobile = viewport.name === "mobile";
        // app with errors, spec open and a confirmation
        await page.getByRole("button", { name: /Zadání formuláře/ }).click();
        await useApp(page, { amount: "0.5" });
        await expect(page.getByTestId("app-amount-error")).toBeVisible();
        expect(await scan(page)).toEqual([]);
        await useApp(page, { amount: "1000" });
        await expect(page.getByTestId("app-confirmation")).toBeVisible();
        expect(await scan(page)).toEqual([]);

        // report form, choice and feedback
        if (mobile) await page.getByRole("button", { name: "Nový report" }).click();
        await writeReport(page, {
          ...B1,
          area: "submit",
          behavior: "wrong-display",
          amount: "5000",
          message: "",
          title: "Potvrzení převodu ukazuje divný text",
        });
        await expect(page.getByTestId("report-choice")).toBeVisible();
        expect(await scan(page)).toEqual([]);
        await page.getByTestId("report-choice").getByRole("radio").first().check();
        await page.getByRole("button", { name: "Potvrdit výběr" }).click();
        await expect(page.getByTestId("report-feedback")).toBeVisible();
        expect(await scan(page)).toEqual([]);

        if (mobile) await page.getByRole("button", { name: /^Moje reporty/ }).click();
        await page.getByTestId("report-list").getByRole("button").first().click();
        expect(await scan(page)).toEqual([]);
      });
    }
  }
});

test.describe("Bug Hunt: mobile (375x667)", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("segments switch the visible part and nothing overflows sideways", async ({ page }) => {
    await page.goto("/labs/bug-hunt");
    await expect(page.getByTestId("bank-app")).toBeVisible();
    await expect(page.getByTestId("report-title")).toBeHidden();

    await page.getByRole("button", { name: "Nový report" }).click();
    await expect(page.getByTestId("report-title")).toBeVisible();
    await expect(page.getByTestId("bank-app")).toBeHidden();

    await page.getByRole("button", { name: /^Moje reporty/ }).click();
    await expect(page.getByTestId("reports-empty")).toBeVisible();

    for (const name of ["Aplikace", "Nový report", /^Moje reporty/]) {
      await page.getByRole("button", { name }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("Labs entry points", () => {
  test("header link, labs page and home cards lead to both labs", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "Labs" }).click();
    await expect(page).toHaveURL(/\/labs$/);
    await page.getByRole("link", { name: /Bug Hunt/ }).click();
    await expect(page).toHaveURL(/\/labs\/bug-hunt$/);
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Bug Hunt/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /SQL Lab/ })).toBeVisible();
  });
});
