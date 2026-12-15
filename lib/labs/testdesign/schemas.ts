import { z } from "zod";
import "@/lib/zod-config";

// Test Design: the learner's test cases are untrusted input. Every case is a small,
// length-limited value validated here, in the form and again when read back from localStorage.

export const EXERCISE_IDS = ["T1", "T2", "T3", "T4", "T5"] as const;
export type ExerciseId = (typeof EXERCISE_IDS)[number];

export const MAX_CASES = 40;
export const MAX_INPUT_LENGTH = 40;
export const MAX_STORED_BYTES = 60_000;

export const PAYMENT_STATES = ["created", "authorized", "sent", "rejected", "cancelled"] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];

const verdict = z.enum(["", "valid", "invalid"]);

export const valueCaseSchema = z.strictObject({
  kind: z.literal("value"),
  input: z.string().max(MAX_INPUT_LENGTH),
  expected: verdict,
});

export const tableCaseSchema = z.strictObject({
  kind: z.literal("table"),
  member: z.boolean(),
  bigOrder: z.boolean(),
  coupon: z.boolean(),
  expected: z.enum(["", "0", "5", "10", "15", "20"]),
});

export const transitionCaseSchema = z.strictObject({
  kind: z.literal("transition"),
  from: z.enum(PAYMENT_STATES),
  to: z.enum(PAYMENT_STATES),
  expected: verdict,
});

export const testCaseSchema = z.discriminatedUnion("kind", [
  valueCaseSchema,
  tableCaseSchema,
  transitionCaseSchema,
]);

export type ValueCase = z.infer<typeof valueCaseSchema>;
export type TableCase = z.infer<typeof tableCaseSchema>;
export type TransitionCase = z.infer<typeof transitionCaseSchema>;
export type TestCase = z.infer<typeof testCaseSchema>;
export type ExerciseKind = TestCase["kind"];

const text = z.string().min(1).max(2000);

/** Exercise texts (content/labs/test-design/exercises.json). The logic lives in analyze.ts. */
export const exerciseTextSchema = z.strictObject({
  id: z.enum(EXERCISE_IDS),
  order: z.number().int().min(1).max(EXERCISE_IDS.length),
  title: text,
  technique: text,
  rule: text,
  task: text,
  hint: text,
  explanation: z.array(text).min(1),
  recommended: z.array(text).min(1),
});
export type ExerciseText = z.infer<typeof exerciseTextSchema>;

export const exercisesContentSchema = z
  .strictObject({ exercises: z.array(exerciseTextSchema).length(EXERCISE_IDS.length) })
  .refine((data) => new Set(data.exercises.map((e) => e.id)).size === EXERCISE_IDS.length, {
    message: "exercise ids must be unique",
  });
