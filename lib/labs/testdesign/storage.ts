import { z } from "zod";
import "@/lib/zod-config";
import { EXERCISE_DEFS } from "@/lib/labs/testdesign/analyze";
import {
  EXERCISE_IDS,
  MAX_CASES,
  MAX_STORED_BYTES,
  testCaseSchema,
  type ExerciseId,
  type TestCase,
} from "@/lib/labs/testdesign/schemas";

// Test Design progress in localStorage (`qa-hub:test-design`): the learner's cases per exercise
// and which exercises are solved. localStorage is untrusted: size-capped, Zod-validated, and any
// problem means "start empty" (fail closed).

export const TEST_DESIGN_STORAGE_KEY = "qa-hub:test-design";

const entrySchema = z.strictObject({
  id: z.enum(EXERCISE_IDS),
  cases: z.array(testCaseSchema).max(MAX_CASES),
  passed: z.boolean(),
});

const storedSchema = z.strictObject({
  version: z.literal(1),
  exercises: z.array(entrySchema).max(EXERCISE_IDS.length),
});

export type TestDesignEntry = z.infer<typeof entrySchema>;
export type TestDesignProgress = z.infer<typeof storedSchema>;

export const EMPTY_TEST_DESIGN: TestDesignProgress = { version: 1, exercises: [] };

export function parseTestDesign(raw: string | null): TestDesignProgress {
  if (raw === null || raw.length > MAX_STORED_BYTES) return EMPTY_TEST_DESIGN;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_TEST_DESIGN;
  }
  const result = storedSchema.safeParse(data);
  if (!result.success) return EMPTY_TEST_DESIGN;
  const ids = new Set(result.data.exercises.map((entry) => entry.id));
  if (ids.size !== result.data.exercises.length) return EMPTY_TEST_DESIGN;
  // every case must belong to the kind of its exercise
  for (const entry of result.data.exercises) {
    if (entry.cases.some((testCase) => testCase.kind !== EXERCISE_DEFS[entry.id].kind)) {
      return EMPTY_TEST_DESIGN;
    }
  }
  return result.data;
}

export function serializeTestDesign(progress: TestDesignProgress): string {
  return JSON.stringify(progress);
}

export function casesOf(progress: TestDesignProgress, id: ExerciseId): TestCase[] {
  return progress.exercises.find((entry) => entry.id === id)?.cases ?? [];
}

export function solvedSet(progress: TestDesignProgress): Set<ExerciseId> {
  return new Set(progress.exercises.filter((entry) => entry.passed).map((entry) => entry.id));
}

/** Replaces the cases of one exercise (never mutates). Keeps the solved flag. */
export function withCases(
  progress: TestDesignProgress,
  id: ExerciseId,
  cases: TestCase[]
): TestDesignProgress {
  const rest = progress.exercises.filter((entry) => entry.id !== id);
  const passed = progress.exercises.find((entry) => entry.id === id)?.passed ?? false;
  return { version: 1, exercises: [...rest, { id, cases: cases.slice(0, MAX_CASES), passed }] };
}

export function withPassed(progress: TestDesignProgress, id: ExerciseId): TestDesignProgress {
  const rest = progress.exercises.filter((entry) => entry.id !== id);
  const cases = progress.exercises.find((entry) => entry.id === id)?.cases ?? [];
  return { version: 1, exercises: [...rest, { id, cases, passed: true }] };
}
