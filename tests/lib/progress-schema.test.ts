import { describe, expect, it } from "vitest";
import { parseCompleted } from "@/lib/progress-schema";

describe("parseCompleted (localStorage is untrusted)", () => {
  it("returns empty set when nothing is stored", () => {
    expect(parseCompleted(null).size).toBe(0);
  });

  it("accepts a valid list of slugs", () => {
    const result = parseCompleted(JSON.stringify(["playwright", "api-testing"]));
    expect([...result]).toEqual(["playwright", "api-testing"]);
  });

  it("deduplicates slugs", () => {
    expect(parseCompleted(JSON.stringify(["ci-cd", "ci-cd"])).size).toBe(1);
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["empty string", ""],
    ["object instead of array", JSON.stringify({ a: 1 })],
    ["string instead of array", JSON.stringify("playwright")],
    ["null JSON", "null"],
    ["numbers in array", JSON.stringify([1, 2])],
    ["mixed types", JSON.stringify(["playwright", 42])],
    ["HTML in slug", JSON.stringify(["<script>alert(1)</script>"])],
    ["uppercase slug", JSON.stringify(["Playwright"])],
    ["empty slug", JSON.stringify([""])],
    ["overlong slug", JSON.stringify(["a".repeat(65)])],
    ["too many items", JSON.stringify(Array.from({ length: 101 }, (_, i) => `t-${i}`))],
  ])("fails closed (empty set) for %s", (_label, raw) => {
    expect(parseCompleted(raw).size).toBe(0);
  });
});
