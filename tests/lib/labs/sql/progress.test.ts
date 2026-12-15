import { describe, expect, it } from "vitest";
import {
  EMPTY_PROGRESS,
  parseSqlLabProgress,
  serializeSqlLabProgress,
} from "@/lib/labs/sql/progress";

const IDS = ["sql-01-select", "sql-02-where", "sql-03-and-between"];

describe("parseSqlLabProgress", () => {
  it("returns empty progress when nothing is stored", () => {
    expect(parseSqlLabProgress(null, IDS)).toEqual(EMPTY_PROGRESS);
  });

  it("round-trips valid data", () => {
    const progress = {
      version: 1 as const,
      solved: ["sql-01-select"],
      hints: { "sql-02-where": 2 },
    };
    expect(parseSqlLabProgress(serializeSqlLabProgress(progress), IDS)).toEqual(progress);
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["a string", '"hello"'],
    ["an array", '["sql-01-select"]'],
    ["wrong version", '{"version":2,"solved":[],"hints":{}}'],
    ["solved is not an array", '{"version":1,"solved":"sql-01-select","hints":{}}'],
    ["script in an id", '{"version":1,"solved":["<script>alert(1)</script>"],"hints":{}}'],
    ["hint count too high", '{"version":1,"solved":[],"hints":{"sql-01-select":99}}'],
    ["negative hint count", '{"version":1,"solved":[],"hints":{"sql-01-select":-1}}'],
    ["fractional hint count", '{"version":1,"solved":[],"hints":{"sql-01-select":1.5}}'],
    [
      "too many solved ids",
      JSON.stringify({ version: 1, solved: Array(101).fill("sql-01-select"), hints: {} }),
    ],
    ["prototype pollution attempt", '{"version":1,"solved":[],"hints":{"__proto__":{"x":1}}}'],
  ])("fails closed on corrupted data: %s", (_name, raw) => {
    expect(parseSqlLabProgress(raw, IDS)).toEqual(EMPTY_PROGRESS);
  });

  it("drops unknown exercise ids and duplicates instead of trusting them", () => {
    const raw = JSON.stringify({
      version: 1,
      solved: ["sql-01-select", "sql-01-select", "sql-99-unknown"],
      hints: { "sql-99-unknown": 3, "sql-02-where": 1 },
    });
    expect(parseSqlLabProgress(raw, IDS)).toEqual({
      version: 1,
      solved: ["sql-01-select"],
      hints: { "sql-02-where": 1 },
    });
  });
});
