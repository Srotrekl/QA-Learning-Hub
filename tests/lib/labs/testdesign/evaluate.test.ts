import { describe, expect, it } from "vitest";
import { EXERCISES } from "@/lib/labs/testdesign/exercises";
import { evaluateCases, revealsBug01 } from "@/lib/labs/testdesign/evaluate";
import type {
  ExerciseId,
  PaymentState,
  TestCase,
  TransitionCase,
} from "@/lib/labs/testdesign/schemas";

const v = (input: string, expected: "valid" | "invalid"): TestCase => ({
  kind: "value",
  input,
  expected,
});
const t = (
  from: PaymentState,
  to: PaymentState,
  expected: "valid" | "invalid"
): TransitionCase => ({
  kind: "transition",
  from,
  to,
  expected,
});
const row = (
  m: boolean,
  b: boolean,
  c: boolean,
  expected: "0" | "5" | "10" | "15" | "20"
): TestCase => ({
  kind: "table",
  member: m,
  bigOrder: b,
  coupon: c,
  expected,
});

const covered = (id: ExerciseId, cases: TestCase[]) =>
  evaluateCases(id, cases)
    .items.filter((item) => item.covered)
    .map((item) => item.id);

const REFERENCE: Record<ExerciseId, TestCase[]> = {
  T1: [
    v("10", "invalid"),
    v("40", "valid"),
    v("80", "invalid"),
    v("-5", "invalid"),
    v("17,5", "invalid"),
    v("abc", "invalid"),
    v("", "invalid"),
  ],
  T2: [v("17", "invalid"), v("18", "valid"), v("65", "valid"), v("66", "invalid")],
  T3: [
    v("0,99", "invalid"),
    v("1,00", "valid"),
    v("100000,00", "valid"),
    v("100000,01", "invalid"),
    v("5000", "valid"),
    v("10,005", "invalid"),
    v("abc", "invalid"),
    v("", "invalid"),
  ],
  T4: [
    row(false, false, false, "0"),
    row(false, false, true, "10"),
    row(false, true, false, "5"),
    row(false, true, true, "15"),
    row(true, false, false, "5"),
    row(true, false, true, "15"),
    row(true, true, false, "10"),
    row(true, true, true, "15"),
  ],
  T5: [
    t("created", "authorized", "valid"),
    t("created", "rejected", "valid"),
    t("created", "cancelled", "valid"),
    t("authorized", "sent", "valid"),
    t("authorized", "cancelled", "valid"),
    t("created", "sent", "invalid"),
    t("sent", "cancelled", "invalid"),
  ],
};

describe("exercise content", () => {
  it("has the five exercises in order, each with items and a unique id", () => {
    expect(EXERCISES.map((e) => e.id)).toEqual(["T1", "T2", "T3", "T4", "T5"]);
    for (const exercise of EXERCISES) {
      const ids = exercise.items.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(exercise.items.some((item) => item.required)).toBe(true);
    }
  });
});

describe("reference sets pass, and are not a fixed answer table", () => {
  it.each(Object.keys(REFERENCE) as ExerciseId[])("%s", (id) => {
    const result = evaluateCases(id, REFERENCE[id]);
    expect(result.passed).toBe(true);
    expect(result.requiredCovered).toBe(result.requiredTotal);
  });
  it.each(Object.keys(REFERENCE) as ExerciseId[])("%s fails when nothing is entered", (id) => {
    expect(evaluateCases(id, []).passed).toBe(false);
  });
  it("order of cases and different valid representatives do not matter (T1)", () => {
    const other = [v("5", "invalid"), v(" 30 ", "valid"), v("99", "invalid"), v("−1", "invalid")];
    expect(evaluateCases("T1", other).passed).toBe(true);
  });
});

describe("T1: classes", () => {
  it("17,5 covers the not-integer class and NOT the boundary 17 or the class below 18", () => {
    expect(covered("T1", [v("17,5", "invalid")])).toEqual(["cls-not-integer"]);
    expect(covered("T2", [v("17,5", "invalid")])).toEqual([]);
  });
  it("a negative number is its own class, not the class below 18", () => {
    expect(covered("T1", [v("-5", "invalid")])).toEqual(["cls-negative"]);
  });
  it("18,0 and ' 18 ' are the value 18", () => {
    expect(covered("T2", [v("18,0", "valid")])).toEqual(["bnd-18"]);
    expect(covered("T2", [v(" 18 ", "valid")])).toEqual(["bnd-18"]);
  });
  it("without the negative class the exercise is not passed", () => {
    const without = REFERENCE.T1.filter((c) => !(c.kind === "value" && c.input === "-5"));
    expect(evaluateCases("T1", without).passed).toBe(false);
  });
  it("the optional classes do not block passing", () => {
    const required = [v("10", "invalid"), v("40", "valid"), v("80", "invalid"), v("-5", "invalid")];
    expect(evaluateCases("T1", required).passed).toBe(true);
  });
});

describe("wrong expectations", () => {
  it("do not count, and the explanation names the correct result", () => {
    const result = evaluateCases("T2", [v("18", "invalid")]);
    expect(result.passed).toBe(false);
    expect(result.cases[0]).toMatchObject({ status: "wrong", correctLabel: "Platné", covers: [] });
    expect(result.items.some((item) => item.covered)).toBe(false);
  });
  it("an unfilled expectation is not counted", () => {
    const result = evaluateCases("T2", [{ kind: "value", input: "18", expected: "" }]);
    expect(result.cases[0].status).toBe("unfilled");
  });
  it("T4: 20 % for all three rules is wrong because of the 15 % cap", () => {
    const result = evaluateCases("T4", [row(true, true, true, "20")]);
    expect(result.cases[0].status).toBe("wrong");
    expect(result.cases[0].reason).toContain("15 %");
  });
});

describe("duplicates and irrelevant cases", () => {
  it("a repeated case is a duplicate, not an error", () => {
    const result = evaluateCases("T2", [v("18", "valid"), v("18", "valid")]);
    expect(result.cases.map((c) => c.status)).toEqual(["counted", "duplicate"]);
  });
  it("a value that is not on a boundary covers nothing in T2", () => {
    expect(evaluateCases("T2", [v("40", "valid")]).cases[0].status).toBe("no-coverage");
  });
});

describe("T3: more than 2 decimal places is a required class", () => {
  const boundaries = [
    v("0,99", "invalid"),
    v("1,00", "valid"),
    v("100000,00", "valid"),
    v("100000,01", "invalid"),
  ];
  it("the four boundaries alone do not pass", () => {
    const result = evaluateCases("T3", boundaries);
    expect(result.passed).toBe(false);
    expect(result.items.find((item) => item.id === "cls-decimals")).toMatchObject({
      required: true,
      covered: false,
    });
  });
  it("1,005 covers the class and with the boundaries passes", () => {
    expect(evaluateCases("T3", [...boundaries, v("1,005", "invalid")]).passed).toBe(true);
  });
  it("1,005 expected as valid is wrong and the explanation names the payment risk", () => {
    const result = evaluateCases("T3", [v("1,005", "valid")]);
    expect(result.cases[0].status).toBe("wrong");
    expect(result.cases[0].reason).toMatch(/zaokrouhlit/);
    expect(result.cases[0].reason).toMatch(/účetnictví/);
  });
});

describe("T3 boundaries use the heller as the step", () => {
  it.each([
    ["0,99", "invalid", "bnd-99"],
    ["1,00", "valid", "bnd-100"],
    ["1", "valid", "bnd-100"],
    ["100000", "valid", "bnd-10000000"],
    ["100000,0", "valid", "bnd-10000000"],
    ["100000.00", "valid", "bnd-10000000"],
    ["100000,01", "invalid", "bnd-10000001"],
  ] as const)("%s -> %s covers %s", (input, expected, item) => {
    expect(covered("T3", [v(input, expected)])).toContain(item);
  });
  it("0 and 100001 are no boundary of this exercise", () => {
    expect(covered("T3", [v("0", "invalid")]).some((id) => id.startsWith("bnd-"))).toBe(false);
    expect(covered("T3", [v("100001", "invalid")]).some((id) => id.startsWith("bnd-"))).toBe(false);
  });
  it("100 000 with a space is not a number", () => {
    expect(covered("T3", [v("100 000", "invalid")])).toEqual(["cls-not-number"]);
  });
});

describe("T5: required categories", () => {
  const valid = REFERENCE.T5.slice(0, 5);
  it("needs both a skip and a leave-final-state case", () => {
    expect(evaluateCases("T5", [...valid, t("created", "sent", "invalid")]).passed).toBe(false);
    expect(evaluateCases("T5", [...valid, t("sent", "cancelled", "invalid")]).passed).toBe(false);
  });
  it("a rejected -> authorized case also counts as leaving a final state", () => {
    const cases = [
      ...valid,
      t("created", "sent", "invalid"),
      t("rejected", "authorized", "invalid"),
    ];
    expect(evaluateCases("T5", cases).passed).toBe(true);
  });
  it("explains why the two categories are risky", () => {
    const result = evaluateCases("T5", [
      t("created", "sent", "valid"),
      t("sent", "cancelled", "valid"),
    ]);
    expect(result.cases[0].reason).toMatch(/autorizac/i);
    expect(result.cases[1].reason).toMatch(/peníze už odešly/);
  });
});

describe("link to Bug Hunt (BUG-01)", () => {
  it.each(["100000", "100000,00", "100000.0", " 100000 "])("%j exposes BUG-01", (amount) => {
    expect(revealsBug01([amount])).toBe(true);
  });
  it.each(["99999,99", "100000,01", "1", "0,99", "100 000", "abc", ""])("%j does not", (amount) => {
    expect(revealsBug01([amount])).toBe(false);
  });
  it("is true when any one amount of the set exposes it", () => {
    expect(revealsBug01(["1", "100000"])).toBe(true);
    expect(revealsBug01([])).toBe(false);
  });
});
