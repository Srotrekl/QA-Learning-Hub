import { START_BALANCE } from "@/lib/labs/bughunt/rules";
import { submitTransfer } from "@/lib/labs/bughunt/submit";
import { EXERCISE_DEFS, type ItemDef } from "@/lib/labs/testdesign/analyze";
import type { ExerciseId, TestCase } from "@/lib/labs/testdesign/schemas";

export type CaseStatus = "counted" | "duplicate" | "no-coverage" | "wrong" | "unfilled";

export type CaseResult = {
  index: number;
  status: CaseStatus;
  /** Labels of the coverage items this case newly or again exercised. */
  covers: string[];
  reason: string;
  /** Set when the expectation was wrong: the result the rule gives. */
  correctLabel: string | null;
};

export type ItemResult = ItemDef & { covered: boolean };

export type EvaluationResult = {
  items: ItemResult[];
  cases: CaseResult[];
  passed: boolean;
  requiredCovered: number;
  requiredTotal: number;
  optionalCovered: number;
  optionalTotal: number;
};

/**
 * Coverage of the learner's cases. A case counts only when its expected result is right;
 * a wrong expectation is explained but covers nothing. Duplicates are noted, never punished.
 */
export function evaluateCases(id: ExerciseId, cases: readonly TestCase[]): EvaluationResult {
  const def = EXERCISE_DEFS[id];
  const labelOf = new Map(def.items.map((item) => [item.id, item.label]));
  const covered = new Set<string>();
  const results: CaseResult[] = [];

  cases.forEach((testCase, index) => {
    if (testCase.expected === "") {
      results.push({
        index,
        status: "unfilled",
        covers: [],
        reason: "Vyber očekávaný výsledek, jinak se případ nepočítá.",
        correctLabel: null,
      });
      return;
    }
    const analysis = def.analyze(testCase);
    const hits = analysis.hits.filter((hit) => labelOf.has(hit));
    const covers = hits.map((hit) => labelOf.get(hit) ?? hit);
    if (!analysis.correct) {
      results.push({
        index,
        status: "wrong",
        covers: [],
        reason: analysis.reason,
        correctLabel: analysis.correctLabel,
      });
      return;
    }
    const fresh = hits.filter((hit) => !covered.has(hit));
    hits.forEach((hit) => covered.add(hit));
    const status: CaseStatus =
      hits.length === 0 ? "no-coverage" : fresh.length === 0 ? "duplicate" : "counted";
    results.push({ index, status, covers, reason: analysis.reason, correctLabel: null });
  });

  const items = def.items.map((item) => ({ ...item, covered: covered.has(item.id) }));
  const required = items.filter((item) => item.required);
  const optional = items.filter((item) => !item.required);
  return {
    items,
    cases: results,
    passed: required.every((item) => item.covered),
    requiredCovered: required.filter((item) => item.covered).length,
    requiredTotal: required.length,
    optionalCovered: optional.filter((item) => item.covered).length,
    optionalTotal: optional.length,
  };
}

const PROBE_ACCOUNT = "1234567890/0100";

/**
 * Link to Bug Hunt: would one of the learner's amounts have exposed BUG-01 (the upper limit
 * rejected although it is allowed)? Decided by running the amount through the real Bug Hunt
 * form logic with and without that bug. Nothing is written to the Bug Hunt progress.
 */
export function revealsBug01(inputs: readonly string[]): boolean {
  return inputs.some((amount) => {
    const input = { account: PROBE_ACCOUNT, amount, message: "" };
    const spec = submitTransfer(input, START_BALANCE);
    const buggy = submitTransfer(input, START_BALANCE, new Set(["BUG-01"]));
    return spec.ok !== buggy.ok;
  });
}
