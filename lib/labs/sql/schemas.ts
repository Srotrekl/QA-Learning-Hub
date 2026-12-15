import { z } from "zod";
import "@/lib/zod-config";

// Exercise content is data (content/labs/sql/*.json) validated here at load time.
// NOTE: the content ships to the browser, so reference queries are NOT secret. This is a
// learning tool, not an exam (see docs/THREAT-MODEL.md).

const sqlValue = z.union([z.string(), z.number(), z.null()]);

export const comparisonSchema = z.object({
  /** true = row order matters (exercise requires ORDER BY); false = compare as multiset */
  ordered: z.boolean(),
});

const readSchema = z.object({
  query: z.string().min(1),
  question: z.string().min(1),
  columns: z.array(z.string().min(1)).min(1),
  options: z
    .array(z.object({ rows: z.array(z.array(sqlValue)) }))
    .min(2)
    .max(6),
  correctIndex: z.number().int().min(0),
});

export const exerciseSchema = z
  .object({
    id: z.string().regex(/^sql-\d{2}-[a-z0-9-]+$/),
    order: z.number().int().min(1),
    title: z.string().min(1),
    concept: z.string().min(1),
    kind: z.enum(["write", "fix", "read"]),
    /** ai-review = the task is framed as "this query was written by an AI, is it correct?" */
    framing: z.enum(["ai-review"]).optional(),
    difficulty: z.enum(["easy", "medium", "hard"]),
    tables: z.array(z.enum(["customers", "accounts", "transactions"])).min(1),
    task: z.string().min(1),
    expectedColumns: z.array(z.string().min(1)).optional(),
    starterQuery: z.string().optional(),
    referenceQuery: z.string().optional(),
    reviewVerdict: z.enum(["correct", "incorrect"]).optional(),
    comparison: comparisonSchema.optional(),
    read: readSchema.optional(),
    hints: z.array(z.string().min(1)).length(3),
    explanation: z.string().min(1),
  })
  .superRefine((exercise, ctx) => {
    const need = (ok: boolean, message: string) => {
      if (!ok) ctx.addIssue({ code: "custom", message: `${exercise.id}: ${message}` });
    };
    if (exercise.kind === "read") {
      need(exercise.read !== undefined, "read exercise needs `read`");
      need(exercise.referenceQuery === undefined, "read exercise must not have referenceQuery");
      if (exercise.read) {
        need(
          exercise.read.correctIndex < exercise.read.options.length,
          "correctIndex out of range"
        );
        for (const option of exercise.read.options) {
          need(
            option.rows.every((row) => row.length === exercise.read!.columns.length),
            "option row width must match columns"
          );
        }
      }
    } else {
      need(exercise.referenceQuery !== undefined, "write/fix exercise needs referenceQuery");
      need(exercise.comparison !== undefined, "write/fix exercise needs comparison");
      need(exercise.starterQuery !== undefined, "write/fix exercise needs starterQuery");
      need(exercise.read === undefined, "only read exercises have `read`");
      need(exercise.expectedColumns !== undefined, "write/fix exercise lists expectedColumns");
    }
    if (exercise.framing === "ai-review") {
      need(exercise.reviewVerdict !== undefined, "ai-review exercise needs reviewVerdict");
    }
  });

export const exerciseListSchema = z
  .array(exerciseSchema)
  .min(1)
  .superRefine((list, ctx) => {
    const ids = new Set<string>();
    list.forEach((exercise, index) => {
      if (ids.has(exercise.id)) {
        ctx.addIssue({ code: "custom", message: `duplicate id ${exercise.id}` });
      }
      ids.add(exercise.id);
      if (exercise.order !== index + 1) {
        ctx.addIssue({ code: "custom", message: `${exercise.id}: order must be ${index + 1}` });
      }
    });
  });

export const schemaInfoSchema = z.object({
  tables: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      columns: z.array(
        z.object({
          name: z.string(),
          type: z.string(),
          key: z.enum(["PK", "FK"]).optional(),
          description: z.string(),
        })
      ),
    })
  ),
  relations: z.array(z.object({ from: z.string(), to: z.string() })),
  conventions: z.array(z.string()),
});

export type SqlValue = z.infer<typeof sqlValue>;
export type Exercise = z.infer<typeof exerciseSchema>;
export type SchemaInfo = z.infer<typeof schemaInfoSchema>;
export type Comparison = z.infer<typeof comparisonSchema>;

/** Result of running a query: column names plus rows (array of arrays). */
export type QueryResult = {
  columns: string[];
  rows: SqlValue[][];
};
