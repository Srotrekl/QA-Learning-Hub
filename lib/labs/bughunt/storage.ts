import { z } from "zod";
import "@/lib/zod-config";
import {
  MAX_REPORTS,
  MAX_STORED_BYTES,
  storedReportSchema,
  type StoredReport,
} from "@/lib/labs/bughunt/report";
import { BUG_IDS, type BugId } from "@/lib/labs/bughunt/submit";

// Bug Hunt progress in localStorage (`qa-hub:bug-hunt`), including the full text of the reports.
// localStorage is untrusted input: size-capped, Zod-validated, fail closed (any problem = empty).

export const BUG_HUNT_STORAGE_KEY = "qa-hub:bug-hunt";

const storedSchema = z.object({
  version: z.literal(1),
  reports: z.array(storedReportSchema).max(MAX_REPORTS),
});

export type BugHuntProgress = z.infer<typeof storedSchema>;

export const EMPTY_BUG_HUNT: BugHuntProgress = { version: 1, reports: [] };

export function parseBugHunt(raw: string | null): BugHuntProgress {
  if (raw === null || raw.length > MAX_STORED_BYTES) return EMPTY_BUG_HUNT;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_BUG_HUNT;
  }
  const result = storedSchema.safeParse(data);
  return result.success ? result.data : EMPTY_BUG_HUNT;
}

export function serializeBugHunt(progress: BugHuntProgress): string {
  return JSON.stringify(progress);
}

export type AddResult =
  { ok: true; progress: BugHuntProgress } | { ok: false; reason: "too-many-reports" | "too-large" };

/** Adds a report unless a limit would be exceeded. Never mutates the input. */
export function addReport(progress: BugHuntProgress, report: StoredReport): AddResult {
  if (progress.reports.length >= MAX_REPORTS) return { ok: false, reason: "too-many-reports" };
  const next: BugHuntProgress = { version: 1, reports: [...progress.reports, report] };
  if (serializeBugHunt(next).length > MAX_STORED_BYTES) return { ok: false, reason: "too-large" };
  return { ok: true, progress: next };
}

/** Bugs that have at least one accepted report. */
export function foundBugs(progress: BugHuntProgress): Set<BugId> {
  const found = new Set<BugId>();
  for (const report of progress.reports) {
    if (report.result.status === "accepted" && report.result.bugId) found.add(report.result.bugId);
  }
  return found;
}

export const TOTAL_BUGS = BUG_IDS.length;
