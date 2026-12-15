import { z } from "zod";
import "@/lib/zod-config";
import {
  areaSchema,
  behaviorSchema,
  prioritySchema,
  severitySchema,
} from "@/lib/labs/bughunt/bugs";
import { BUG_IDS } from "@/lib/labs/bughunt/submit";

// A bug report as the learner writes it. Every text field has a length limit: it is user input
// that is stored in localStorage and rendered (as text only) back into the page.

export const LIMITS = {
  title: 120,
  environment: 100,
  preconditions: 300,
  steps: 1500,
  expected: 500,
  actual: 500,
  inputAccount: 40,
  inputAmount: 20,
  inputMessage: 100,
} as const;

/** Reports kept in localStorage, and the total size of the stored JSON. */
export const MAX_REPORTS = 30;
export const MAX_STORED_BYTES = 100_000;

const text = (max: number) => z.string().max(max);

export const reportDraftSchema = z.object({
  title: text(LIMITS.title),
  environment: text(LIMITS.environment),
  preconditions: text(LIMITS.preconditions),
  area: areaSchema,
  behavior: behaviorSchema,
  input: z.object({
    account: text(LIMITS.inputAccount),
    amount: text(LIMITS.inputAmount),
    message: text(LIMITS.inputMessage),
  }),
  steps: text(LIMITS.steps),
  expected: text(LIMITS.expected),
  actual: text(LIMITS.actual),
  severity: severitySchema,
  priority: prioritySchema,
});

export const reportResultSchema = z.object({
  status: z.enum(["accepted", "not-accepted", "no-match"]),
  bugId: z.enum(BUG_IDS).nullable(),
  score: z.number().int().min(0).max(100),
  duplicate: z.boolean(),
});

export const storedReportSchema = reportDraftSchema.extend({
  id: z.string().regex(/^r-[a-z0-9]{6,20}$/),
  createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  result: reportResultSchema,
});

export type ReportDraft = z.infer<typeof reportDraftSchema>;
export type ReportResult = z.infer<typeof reportResultSchema>;
export type StoredReport = z.infer<typeof storedReportSchema>;
