import { z } from "zod";
import "@/lib/zod-config";
import { MAX_CELL_LENGTH, MAX_QUERY_LENGTH, MAX_ROWS } from "@/lib/labs/sql/limits";

// Messages between the page and the SQL Worker. Both sides validate what they receive:
// data crossing a thread boundary is treated as untrusted input.

export const requestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("run"),
    id: z.number().int().nonnegative(),
    sql: z.string().max(MAX_QUERY_LENGTH),
  }),
  z.object({ type: z.literal("reset"), id: z.number().int().nonnegative() }),
]);

const cellSchema = z.union([z.string().max(MAX_CELL_LENGTH + 1), z.number(), z.null()]);

export const rejectCodeSchema = z.enum([
  "empty",
  "too-long",
  "invalid-character",
  "unterminated",
  "multiple-statements",
  "not-select",
  "forbidden-keyword",
  "forbidden-function",
]);

export const engineOutcomeSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    result: z.object({
      columns: z.array(z.string().max(200)).max(100),
      rows: z.array(z.array(cellSchema).max(100)).max(MAX_ROWS),
    }),
    truncated: z.boolean(),
    durationMs: z.number().nonnegative(),
  }),
  z.object({
    status: z.literal("rejected"),
    code: rejectCodeSchema,
    message: z.string().max(500),
  }),
  z.object({ status: z.literal("error"), message: z.string().max(1000) }),
]);

export const responseSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({
    type: z.literal("done"),
    id: z.number().int().nonnegative(),
    outcome: z.union([engineOutcomeSchema, z.object({ status: z.literal("reset") })]),
  }),
  z.object({ type: z.literal("fatal"), message: z.string().max(500) }),
]);

export type WorkerRequest = z.infer<typeof requestSchema>;
export type WorkerResponse = z.infer<typeof responseSchema>;
export type EngineOutcomeMessage = z.infer<typeof engineOutcomeSchema>;
