import { describe, expect, it } from "vitest";
import { evaluateReport, matchReport } from "@/lib/labs/bughunt/evaluate";
import type { ReportDraft } from "@/lib/labs/bughunt/report";

const goodB1: ReportDraft = {
  title: "Částka 100000 je odmítnuta, ač je v limitu",
  environment: "Chrome 126, Windows 11",
  preconditions: "Zůstatek 120 000 Kč, formulář je prázdný",
  area: "amount",
  behavior: "rejected-valid",
  input: { account: "1234567890/0800", amount: "100000", message: "" },
  steps:
    "1. Otevři formulář převodu\n2. Zadej účet 1234567890/0800\n3. Zadej částku 100000\n4. Klikni na Odeslat převod",
  expected: "Převod se provede, protože 100 000 Kč je platná horní hranice",
  actual: "Formulář zobrazí hlášku Maximální částka je 100 000 Kč",
  severity: "major",
  priority: "medium",
};

const draft = (patch: Partial<ReportDraft>): ReportDraft => ({ ...goodB1, ...patch });
const points = (evaluation: ReturnType<typeof evaluateReport>, id: string) =>
  evaluation.criteria.find((c) => c.id === id)?.points;

describe("matching a report to a bug", () => {
  it("matches only when input, area and behaviour type all fit", () => {
    expect(matchReport(goodB1)).toMatchObject({ kind: "matched", bug: { id: "BUG-01" } });
    expect(matchReport(draft({ behavior: "wrong-message" })).kind).toBe("wrong-behavior");
  });

  it("says the behaviour matches the specification and why (valid amount)", () => {
    const outcome = matchReport(draft({ input: { ...goodB1.input, amount: "5000" } }));
    expect(outcome.kind).toBe("spec-behavior");
    if (outcome.kind === "spec-behavior") {
      expect(outcome.explanation).toContain("5000");
      expect(outcome.explanation).toContain("platná");
    }
  });

  it("says why a correct rejection is not a bug", () => {
    const outcome = matchReport(
      draft({ input: { ...goodB1.input, amount: "abc" }, behavior: "rejected-valid" })
    );
    expect(outcome.kind).toBe("spec-behavior");
    if (outcome.kind === "spec-behavior")
      expect(outcome.explanation).toContain("Částka musí být číslo");
  });

  it.each([
    ["account", "1234567890/0800", "správný formát"],
    ["message", "", "0 až 35"],
  ] as const)("spec explanation for area %s", (area, _v, snippet) => {
    const outcome = matchReport(
      draft({
        area,
        behavior: "accepted-invalid",
        input: { account: "1234567890/0800", amount: "1000", message: "" },
      })
    );
    expect(outcome.kind).toBe("spec-behavior");
    if (outcome.kind === "spec-behavior") expect(outcome.explanation).toContain(snippet);
  });

  it("does not call it correct behaviour when another part of the form deviates", () => {
    // amount 100000 is rejected by BUG-01, so claiming a balance problem is looking in the wrong place
    expect(matchReport(draft({ area: "balance", behavior: "wrong-state" })).kind).toBe(
      "other-area"
    );
  });

  it("a rejected transfer is no balance bug", () => {
    const outcome = matchReport(
      draft({
        area: "balance",
        behavior: "wrong-state",
        input: { account: "123", amount: "1000", message: "" },
      })
    );
    expect(outcome.kind).toBe("spec-behavior");
    if (outcome.kind === "spec-behavior") expect(outcome.explanation).toContain("odmítnut");
  });
});

describe("overlapping bugs: a valid transfer with an empty message and amount >= 1000", () => {
  const valid = { account: "1234567890/0800", amount: "5000", message: "" };

  it("balance bug is unambiguous (own area)", () => {
    expect(
      matchReport(draft({ input: valid, area: "balance", behavior: "wrong-state" }))
    ).toMatchObject({
      kind: "matched",
      bug: { id: "BUG-05" },
    });
  });

  it("confirmation display fits two bugs, so the learner must choose", () => {
    const outcome = matchReport(draft({ input: valid, area: "submit", behavior: "wrong-display" }));
    expect(outcome.kind).toBe("ambiguous");
    if (outcome.kind === "ambiguous") {
      expect(outcome.candidates.map((b) => b.id)).toEqual(["BUG-06", "BUG-07"]);
    }
  });

  it("the choice resolves the ambiguity, an invalid choice does not", () => {
    const base = draft({ input: valid, area: "submit", behavior: "wrong-display" });
    expect(matchReport(base, "BUG-06")).toMatchObject({ kind: "matched", bug: { id: "BUG-06" } });
    expect(matchReport(base, "BUG-07")).toMatchObject({ kind: "matched", bug: { id: "BUG-07" } });
    expect(matchReport(base, "BUG-05").kind).toBe("ambiguous");
  });

  it("with a message only the amount display fits, no choice needed", () => {
    const outcome = matchReport(
      draft({ input: { ...valid, message: "Nájem" }, area: "submit", behavior: "wrong-display" })
    );
    expect(outcome).toMatchObject({ kind: "matched", bug: { id: "BUG-07" } });
  });

  it("wrong behaviour type in an area with several bugs is reported as such", () => {
    expect(matchReport(draft({ input: valid, area: "submit", behavior: "wrong-state" })).kind).toBe(
      "wrong-behavior"
    );
  });
});

describe("rubric", () => {
  it("a complete, well-formed report earns 100 and is accepted", () => {
    const evaluation = evaluateReport(goodB1);
    expect(evaluation.score).toBe(100);
    expect(evaluation.status).toBe("accepted");
    expect(evaluation.reveal?.explanation).toContain("o jedničku");
  });

  it("severity and priority: exact, one step off, far off", () => {
    expect(points(evaluateReport(draft({ severity: "minor" })), "severity")).toBe(4);
    expect(points(evaluateReport(draft({ severity: "critical" })), "severity")).toBe(4);
    expect(points(evaluateReport(draft({ severity: "trivial" })), "severity")).toBe(0);
    expect(points(evaluateReport(draft({ priority: "high" })), "priority")).toBe(3);
    expect(points(evaluateReport(draft({ priority: "low" })), "priority")).toBe(3);
  });

  it("shows the reasoning for the right severity and priority even when one step off", () => {
    const evaluation = evaluateReport(draft({ severity: "minor", priority: "high" }));
    expect(evaluation.status).toBe("accepted");
    expect(evaluation.reveal?.severity).toMatchObject({ grade: "adjacent", correct: "major" });
    expect(evaluation.reveal?.severity.why).toContain("Major");
    expect(evaluation.reveal?.priority).toMatchObject({ grade: "adjacent", correct: "medium" });
    expect(evaluation.reveal?.priority.why.length).toBeGreaterThan(10);
  });

  it("an unmatched report is capped at 50 and never accepted", () => {
    const evaluation = evaluateReport(draft({ input: { ...goodB1.input, amount: "5000" } }));
    expect(evaluation.status).toBe("no-match");
    expect(evaluation.score).toBe(50);
    expect(evaluation.bug).toBeNull();
    expect(evaluation.reveal).toBeNull();
    expect(evaluation.criteria.find((c) => c.id === "detection")?.feedback).toContain(
      "Toto chování odpovídá zadání, nejde o chybu."
    );
  });

  it("a matched but weak report is not accepted (below 70) and reveals nothing", () => {
    const evaluation = evaluateReport(draft({ steps: "", expected: "", actual: "", title: "" }));
    expect(evaluation.status).toBe("not-accepted");
    expect(evaluation.score).toBeLessThan(70);
    expect(evaluation.bug?.id).toBe("BUG-01");
    expect(evaluation.reveal).toBeNull();
  });

  it("an empty-text report gets points only for the match and the selections", () => {
    const evaluation = evaluateReport(
      draft({ title: "", environment: "", preconditions: "", steps: "", expected: "", actual: "" })
    );
    expect(evaluation.score).toBe(25 + 8 + 7);
  });

  it("flags duplicates of an already found bug", () => {
    expect(evaluateReport(goodB1, { found: new Set(["BUG-01"]) }).duplicate).toBe(true);
    expect(evaluateReport(goodB1, { found: new Set(["BUG-02"]) }).duplicate).toBe(false);
  });

  it("title: generic titles and short titles lose points", () => {
    expect(points(evaluateReport(draft({ title: "Chyba" })), "title")).toBe(3);
    expect(
      points(evaluateReport(draft({ title: "Něco se stalo s tím formulářem dneska" })), "title")
    ).toBe(7);
  });

  it("steps: need 3 lines, the entered values, numbering and short lines", () => {
    expect(points(evaluateReport(draft({ steps: "Zadat 100000" })), "steps")).toBe(6 + 3);
    expect(points(evaluateReport(draft({ steps: "Otevřít\nZadat\nOdeslat" })), "steps")).toBe(
      8 + 3
    );
    expect(
      points(evaluateReport(draft({ steps: `1. ${"x".repeat(250)}\n2. b\n3. c 100000` })), "steps")
    ).toBe(8 + 6 + 3);
  });

  it("steps: the amount is recognised with or without spaces", () => {
    const steps = "1. Otevři\n2. Zadej částku 100 000\n3. Odešli";
    expect(points(evaluateReport(draft({ steps })), "steps")).toBe(20);
  });

  it("expected and actual must differ and be described", () => {
    const same = "Formulář přijme převod na hranici limitu v pořádku";
    expect(points(evaluateReport(draft({ expected: same, actual: same })), "expected-actual")).toBe(
      12
    );
    expect(
      points(evaluateReport(draft({ expected: "Projde", actual: "Chyba" })), "expected-actual")
    ).toBe(16);
    expect(points(evaluateReport(draft({ expected: "", actual: "" })), "expected-actual")).toBe(0);
  });

  it("feedback explains how to improve", () => {
    const evaluation = evaluateReport(draft({ steps: "Zadat" }));
    const steps = evaluation.criteria.find((c) => c.id === "steps");
    expect(steps?.feedback).toContain("aspoň 3 kroky");
  });
});
