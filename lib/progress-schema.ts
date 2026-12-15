import { z } from "zod";
import "@/lib/zod-config";

// Zod schema = popis tvaru dat, který se za běhu ověří (TypeScript typy za běhu neexistují).
// localStorage může kdokoli upravit v DevTools, proto je to nedůvěryhodný vstup.

const MAX_TOPICS = 100;

export const completedSchema = z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).max(MAX_TOPICS);

/**
 * Parses the raw localStorage value of `qa-hub:completed`.
 * Fails closed: any malformed value (invalid JSON, wrong type, bad slug,
 * too many items) results in an empty set instead of partial trust.
 */
export function parseCompleted(raw: string | null): Set<string> {
  if (raw === null) return new Set();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return new Set();
  }
  const result = completedSchema.safeParse(data);
  return result.success ? new Set(result.data) : new Set();
}
