import { describe, expect, it } from "vitest";
import {
  casesOf,
  EMPTY_TEST_DESIGN,
  parseTestDesign,
  serializeTestDesign,
  solvedSet,
  withCases,
  withPassed,
} from "@/lib/labs/testdesign/storage";
import { MAX_CASES, MAX_INPUT_LENGTH, MAX_STORED_BYTES } from "@/lib/labs/testdesign/schemas";

const valueCase = { kind: "value", input: "18", expected: "valid" } as const;

describe("test design storage (untrusted localStorage, fail closed)", () => {
  it("round-trips progress", () => {
    const progress = withPassed(withCases(EMPTY_TEST_DESIGN, "T2", [valueCase]), "T2");
    const back = parseTestDesign(serializeTestDesign(progress));
    expect(casesOf(back, "T2")).toEqual([valueCase]);
    expect([...solvedSet(back)]).toEqual(["T2"]);
  });

  it.each([
    ["null", null],
    ["not JSON", "{oops"],
    ["wrong shape", JSON.stringify({ version: 1, exercises: "x" })],
    ["wrong version", JSON.stringify({ version: 2, exercises: [] })],
    [
      "unknown exercise",
      JSON.stringify({ version: 1, exercises: [{ id: "T9", cases: [], passed: false }] }),
    ],
    ["extra key", JSON.stringify({ version: 1, exercises: [], extra: 1 })],
    [
      "duplicate exercise",
      JSON.stringify({
        version: 1,
        exercises: [
          { id: "T1", cases: [], passed: false },
          { id: "T1", cases: [], passed: true },
        ],
      }),
    ],
    [
      "case kind that does not belong to the exercise",
      JSON.stringify({
        version: 1,
        exercises: [{ id: "T4", cases: [valueCase], passed: false }],
      }),
    ],
    [
      "too long input",
      JSON.stringify({
        version: 1,
        exercises: [
          {
            id: "T1",
            cases: [{ kind: "value", input: "9".repeat(MAX_INPUT_LENGTH + 1), expected: "valid" }],
            passed: false,
          },
        ],
      }),
    ],
    [
      "too many cases",
      JSON.stringify({
        version: 1,
        exercises: [{ id: "T1", cases: Array(MAX_CASES + 1).fill(valueCase), passed: false }],
      }),
    ],
    [
      "invalid state name",
      JSON.stringify({
        version: 1,
        exercises: [
          {
            id: "T5",
            cases: [{ kind: "transition", from: "x", to: "sent", expected: "valid" }],
            passed: false,
          },
        ],
      }),
    ],
    ["oversize payload", " ".repeat(MAX_STORED_BYTES + 1)],
  ])("%s starts empty", (_name, raw) => {
    expect(parseTestDesign(raw)).toEqual(EMPTY_TEST_DESIGN);
  });

  it("withCases never exceeds the limit and keeps the solved flag", () => {
    const solved = withPassed(EMPTY_TEST_DESIGN, "T1");
    const many = withCases(solved, "T1", Array(MAX_CASES + 10).fill(valueCase));
    expect(casesOf(many, "T1")).toHaveLength(MAX_CASES);
    expect(solvedSet(many).has("T1")).toBe(true);
  });

  it("keeps hostile text as plain data", () => {
    const evil = {
      kind: "value",
      input: "<img src=x onerror=alert(1)>",
      expected: "invalid",
    } as const;
    const back = parseTestDesign(serializeTestDesign(withCases(EMPTY_TEST_DESIGN, "T1", [evil])));
    expect(casesOf(back, "T1")[0]).toEqual(evil);
  });
});
