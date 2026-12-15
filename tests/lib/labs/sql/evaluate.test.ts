import { describe, expect, it } from "vitest";
import { evaluateResult } from "@/lib/labs/sql/evaluate";
import type { QueryResult } from "@/lib/labs/sql/schemas";

const expected: QueryResult = {
  columns: ["id", "amount"],
  rows: [
    [1, 100],
    [2, 200],
    [3, 300],
  ],
};

const unordered = { ordered: false };
const ordered = { ordered: true };

function failedIds(actual: QueryResult, comparison = unordered): string[] {
  return evaluateResult(actual, expected, comparison)
    .checks.filter((check) => !check.ok)
    .map((check) => check.id);
}

describe("evaluateResult", () => {
  it("passes an identical result", () => {
    expect(evaluateResult(expected, expected, ordered).passed).toBe(true);
  });

  it("ignores row order when the exercise does not require ORDER BY", () => {
    const shuffled: QueryResult = {
      ...expected,
      rows: [expected.rows[2], expected.rows[0], expected.rows[1]],
    };
    expect(evaluateResult(shuffled, expected, unordered).passed).toBe(true);
  });

  it("detects wrong row order when ORDER BY is required", () => {
    const shuffled: QueryResult = {
      ...expected,
      rows: [expected.rows[2], expected.rows[0], expected.rows[1]],
    };
    const result = evaluateResult(shuffled, expected, ordered);
    expect(result.passed).toBe(false);
    expect(failedIds(shuffled, ordered)).toEqual(["order"]);
  });

  it("is case-insensitive for column names", () => {
    const upper: QueryResult = { ...expected, columns: ["ID", "Amount"] };
    expect(evaluateResult(upper, expected, unordered).passed).toBe(true);
  });

  it("detects a different column count", () => {
    const wide: QueryResult = {
      columns: ["id", "amount", "type"],
      rows: expected.rows.map((row) => [...row, "x"]),
    };
    expect(failedIds(wide)).toContain("columns");
    expect(evaluateResult(wide, expected, unordered).passed).toBe(false);
  });

  it("detects different column names", () => {
    const renamed: QueryResult = { ...expected, columns: ["id", "total"] };
    const result = evaluateResult(renamed, expected, unordered);
    expect(result.passed).toBe(false);
    expect(result.checks.find((c) => c.id === "columns")?.message).toContain("Názvy sloupců");
  });

  it("detects columns in a different order", () => {
    const swapped: QueryResult = {
      columns: ["amount", "id"],
      rows: expected.rows.map(([a, b]) => [b, a]),
    };
    const result = evaluateResult(swapped, expected, unordered);
    expect(result.checks.find((c) => c.id === "columns")?.message).toContain("jiném pořadí");
    expect(result.passed).toBe(false);
  });

  it("detects a different row count", () => {
    const fewer: QueryResult = { ...expected, rows: expected.rows.slice(0, 2) };
    expect(failedIds(fewer)).toContain("rows");
  });

  it("detects duplicated rows", () => {
    const duplicated: QueryResult = { ...expected, rows: [...expected.rows, expected.rows[0]] };
    const result = evaluateResult(duplicated, expected, unordered);
    expect(result.checks.map((c) => c.id)).toContain("duplicates");
    expect(result.passed).toBe(false);
  });

  it("detects different values with the same shape", () => {
    const different: QueryResult = {
      ...expected,
      rows: [
        [1, 100],
        [2, 200],
        [3, 999],
      ],
    };
    expect(failedIds(different)).toEqual(["values"]);
  });

  it("tolerates floating point noise in numbers", () => {
    const a: QueryResult = { columns: ["avg"], rows: [[4333.333333333333]] };
    const b: QueryResult = { columns: ["avg"], rows: [[4333.3333333333336]] };
    expect(evaluateResult(a, b, unordered).passed).toBe(true);
  });

  it("treats NULL and 0 as different values", () => {
    const withNull: QueryResult = { columns: ["x"], rows: [[null]] };
    const withZero: QueryResult = { columns: ["x"], rows: [[0]] };
    expect(evaluateResult(withNull, withZero, unordered).passed).toBe(false);
  });

  it("handles an empty result against an empty expectation", () => {
    const empty: QueryResult = { columns: ["id"], rows: [] };
    expect(evaluateResult(empty, empty, unordered).passed).toBe(true);
  });

  it("never leaks expected data into the feedback", () => {
    const secret: QueryResult = {
      columns: ["token"],
      rows: [["SECRET-VALUE-XYZ"], ["ANOTHER-8472"]],
    };
    const wrong: QueryResult = { columns: ["token"], rows: [["nope"]] };
    const text = evaluateResult(wrong, secret, ordered)
      .checks.map((check) => check.message)
      .join(" ");
    expect(text).not.toContain("SECRET-VALUE-XYZ");
    expect(text).not.toContain("ANOTHER-8472");
  });

  it("is deterministic", () => {
    const wrong: QueryResult = { ...expected, rows: [[9, 9]] };
    expect(evaluateResult(wrong, expected, ordered)).toEqual(
      evaluateResult(wrong, expected, ordered)
    );
  });
});
