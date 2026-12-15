import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/labs/sql/evaluate";
import { classifyEvaluation, classifyProblem } from "@/lib/labs/sql/grade";

const check = (ok: boolean) => ({ id: "rows" as const, ok, message: "" });

describe("classifyEvaluation", () => {
  it("success when everything passes", () => {
    const evaluation: Evaluation = { passed: true, checks: [check(true), check(true)] };
    expect(classifyEvaluation(evaluation)).toBe("success");
  });
  it("partial when some checks pass", () => {
    const evaluation: Evaluation = { passed: false, checks: [check(true), check(false)] };
    expect(classifyEvaluation(evaluation)).toBe("partial");
  });
  it("fail when nothing passes", () => {
    const evaluation: Evaluation = { passed: false, checks: [check(false), check(false)] };
    expect(classifyEvaluation(evaluation)).toBe("fail");
  });
});

describe("classifyProblem", () => {
  it("maps every non-ok outcome to a UI state", () => {
    expect(classifyProblem({ status: "rejected", code: "not-select", message: "x" })).toBe(
      "blocked"
    );
    expect(classifyProblem({ status: "timeout", message: "x" })).toBe("timeout");
    expect(classifyProblem({ status: "unavailable", message: "x" })).toBe("unavailable");
    expect(classifyProblem({ status: "error", message: "no such column: x" })).toBe("sql-error");
    expect(classifyProblem({ status: "error", message: "out of memory" })).toBe("memory");
    expect(
      classifyProblem({
        status: "ok",
        result: { columns: [], rows: [] },
        truncated: false,
        durationMs: 1,
      })
    ).toBeNull();
  });
});
