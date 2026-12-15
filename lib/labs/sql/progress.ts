import { z } from "zod";
import "@/lib/zod-config";

// Progress of the SQL Lab in localStorage (`qa-hub:sql-lab`). localStorage is untrusted input
// (anyone can edit it in DevTools), so it is validated and fails closed, like lib/progress-schema.ts.
// Progress is self-reported and proves nothing about real skill.

export const SQL_LAB_STORAGE_KEY = "qa-hub:sql-lab";

const MAX_EXERCISES = 100;
const exerciseId = z.string().regex(/^sql-\d{2}-[a-z0-9-]{1,48}$/);

export const sqlLabProgressSchema = z.object({
  version: z.literal(1),
  solved: z.array(exerciseId).max(MAX_EXERCISES),
  /** How many of the 3 hints were opened per exercise. */
  hints: z.record(exerciseId, z.number().int().min(0).max(3)),
});

export type SqlLabProgress = z.infer<typeof sqlLabProgressSchema>;

export const EMPTY_PROGRESS: SqlLabProgress = { version: 1, solved: [], hints: {} };

/**
 * Parses the raw localStorage value. Any malformed value (invalid JSON, wrong shape, bad id,
 * out-of-range number) yields empty progress instead of partial trust.
 * Ids that are not known exercises are dropped, so tampered ids cannot inflate the counter.
 */
export function parseSqlLabProgress(
  raw: string | null,
  knownIds: readonly string[]
): SqlLabProgress {
  if (raw === null) return EMPTY_PROGRESS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_PROGRESS;
  }
  const result = sqlLabProgressSchema.safeParse(data);
  if (!result.success) return EMPTY_PROGRESS;
  const known = new Set(knownIds);
  return {
    version: 1,
    solved: [...new Set(result.data.solved)].filter((id) => known.has(id)),
    hints: Object.fromEntries(Object.entries(result.data.hints).filter(([id]) => known.has(id))),
  };
}

export function serializeSqlLabProgress(progress: SqlLabProgress): string {
  return JSON.stringify(progress);
}
