import { describe, expect, it } from "vitest";
import { BUGS } from "@/lib/labs/bughunt/bugs";
import { MAX_REPORTS, MAX_STORED_BYTES, type StoredReport } from "@/lib/labs/bughunt/report";
import {
  addReport,
  EMPTY_BUG_HUNT,
  foundBugs,
  parseBugHunt,
  serializeBugHunt,
} from "@/lib/labs/bughunt/storage";

const report = (patch: Partial<StoredReport> = {}): StoredReport => ({
  id: "r-abc12345",
  createdAt: "2026-12-15",
  title: "Částka 100000 je odmítnuta",
  environment: "Chrome",
  preconditions: "Zůstatek 120 000 Kč",
  area: "amount",
  behavior: "rejected-valid",
  input: { account: "1234567890/0800", amount: "100000", message: "" },
  steps: "1. a\n2. b\n3. c",
  expected: "projde",
  actual: "neprojde",
  severity: "major",
  priority: "medium",
  result: { status: "accepted", bugId: "BUG-01", score: 100, duplicate: false },
  ...patch,
});

describe("bug hunt storage", () => {
  it("round-trips valid data", () => {
    const progress = { version: 1 as const, reports: [report()] };
    expect(parseBugHunt(serializeBugHunt(progress))).toEqual(progress);
  });

  it("returns empty progress for nothing stored", () => {
    expect(parseBugHunt(null)).toEqual(EMPTY_BUG_HUNT);
  });

  const good = report();
  it.each([
    ["invalid JSON", "{nope"],
    ["wrong version", JSON.stringify({ version: 2, reports: [] })],
    ["reports is not an array", JSON.stringify({ version: 1, reports: "x" })],
    [
      "unknown bug id",
      JSON.stringify({
        version: 1,
        reports: [{ ...good, result: { ...good.result, bugId: "BUG-99" } }],
      }),
    ],
    ["bad area", JSON.stringify({ version: 1, reports: [{ ...good, area: "<script>" }] })],
    [
      "score out of range",
      JSON.stringify({
        version: 1,
        reports: [{ ...good, result: { ...good.result, score: 999 } }],
      }),
    ],
    [
      "title over the limit",
      JSON.stringify({ version: 1, reports: [{ ...good, title: "x".repeat(121) }] }),
    ],
    ["bad id", JSON.stringify({ version: 1, reports: [{ ...good, id: "<img onerror=x>" }] })],
    [
      "too many reports",
      JSON.stringify({ version: 1, reports: Array(MAX_REPORTS + 1).fill(good) }),
    ],
    [
      "one corrupted report spoils everything (fail closed)",
      JSON.stringify({ version: 1, reports: [good, { ...good, severity: "huge" }] }),
    ],
    ["oversized payload", "x".repeat(MAX_STORED_BYTES + 1)],
  ])("fails closed on: %s", (_name, raw) => {
    expect(parseBugHunt(raw)).toEqual(EMPTY_BUG_HUNT);
  });

  it("keeps markup in text fields as plain text (it is only ever rendered as text)", () => {
    const text = '<img src=x onerror="alert(1)">';
    const parsed = parseBugHunt(
      serializeBugHunt({ version: 1, reports: [report({ title: text })] })
    );
    expect(parsed.reports[0].title).toBe(text);
  });

  it("limits the number of reports and the total size", () => {
    let progress = EMPTY_BUG_HUNT;
    for (let i = 0; i < MAX_REPORTS; i += 1) {
      const added = addReport(progress, report({ id: `r-abc${String(i).padStart(5, "0")}` }));
      expect(added.ok).toBe(true);
      if (added.ok) progress = added.progress;
    }
    expect(addReport(progress, report())).toEqual({ ok: false, reason: "too-many-reports" });

    const big = report({
      steps: "x".repeat(1500),
      expected: "y".repeat(500),
      actual: "z".repeat(500),
      preconditions: "p".repeat(300),
    });
    let filled = EMPTY_BUG_HUNT;
    let rejected = false;
    for (let i = 0; i < MAX_REPORTS && !rejected; i += 1) {
      const added = addReport(filled, { ...big, id: `r-big${String(i).padStart(5, "0")}` });
      if (added.ok) filled = added.progress;
      else rejected = added.reason === "too-large";
    }
    expect(JSON.stringify(filled).length).toBeLessThanOrEqual(MAX_STORED_BYTES);
  });

  it("counts a bug as found only for accepted reports", () => {
    const progress = {
      version: 1 as const,
      reports: [
        report({
          result: { status: "not-accepted", bugId: "BUG-02", score: 60, duplicate: false },
        }),
        report({ result: { status: "no-match", bugId: null, score: 40, duplicate: false } }),
        report(),
        report({ result: { status: "accepted", bugId: "BUG-01", score: 90, duplicate: true } }),
      ],
    };
    expect([...foundBugs(progress)]).toEqual(["BUG-01"]);
  });
});

describe("bug content", () => {
  it("has 7 bugs with neutral descriptions that do not give the defect away", () => {
    expect(BUGS).toHaveLength(7);
    for (const bug of BUGS) {
      expect(bug.neutral.toLowerCase()).not.toMatch(/chyb|bug|špatn|odmítn|undefined/);
    }
  });
  it("every severity/priority has a reason", () => {
    for (const bug of BUGS) {
      expect(bug.severityWhy.length).toBeGreaterThan(20);
      expect(bug.priorityWhy.length).toBeGreaterThan(20);
    }
  });
});
