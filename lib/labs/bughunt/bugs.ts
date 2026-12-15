import { z } from "zod";
import "@/lib/zod-config";
import bugsJson from "@/content/labs/bug-hunt/bugs.json";
import { BUG_IDS } from "@/lib/labs/bughunt/submit";

// Content note: this data ships to the browser, so the "answer key" is NOT secret. The Bug Hunt
// is a learning exercise, not an exam (see docs/THREAT-MODEL.md).

export const AREAS = ["account", "amount", "message", "submit", "balance"] as const;
export const BEHAVIORS = [
  "accepted-invalid",
  "rejected-valid",
  "wrong-message",
  "wrong-state",
  "wrong-display",
] as const;
export const SEVERITIES = ["trivial", "minor", "major", "critical"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export const areaSchema = z.enum(AREAS);
export const behaviorSchema = z.enum(BEHAVIORS);
export const severitySchema = z.enum(SEVERITIES);
export const prioritySchema = z.enum(PRIORITIES);

export const bugSchema = z.object({
  id: z.enum(BUG_IDS),
  area: areaSchema,
  behavior: behaviorSchema,
  /** Neutral wording used when two bugs match; must not name or describe the defect. */
  neutral: z.string().min(1),
  explanation: z.string().min(1),
  correctSeverity: severitySchema,
  correctPriority: prioritySchema,
  severityWhy: z.string().min(1),
  priorityWhy: z.string().min(1),
});

export const bugListSchema = z
  .array(bugSchema)
  .refine(
    (list) => list.length === BUG_IDS.length && new Set(list.map((b) => b.id)).size === list.length,
    {
      message: "every bug id must appear exactly once",
    }
  );

export type Area = z.infer<typeof areaSchema>;
export type Behavior = z.infer<typeof behaviorSchema>;
export type Severity = z.infer<typeof severitySchema>;
export type Priority = z.infer<typeof prioritySchema>;
export type Bug = z.infer<typeof bugSchema>;

export const BUGS: Bug[] = bugListSchema.parse(bugsJson);

export const AREA_LABEL: Record<Area, string> = {
  account: "Účet příjemce",
  amount: "Částka",
  message: "Zpráva pro příjemce",
  submit: "Odeslání a potvrzení",
  balance: "Zůstatek po převodu",
};

export const BEHAVIOR_LABEL: Record<Behavior, string> = {
  "accepted-invalid": "Přijato, co mělo být odmítnuto",
  "rejected-valid": "Odmítnuto, co mělo projít",
  "wrong-message": "Špatná chybová hláška",
  "wrong-state": "Špatný stav nebo zůstatek",
  "wrong-display": "Špatné zobrazení",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  trivial: "Trivial (vzhled)",
  minor: "Minor (jde obejít)",
  major: "Major (porušené pravidlo)",
  critical: "Critical (peníze/data, nejde obejít)",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function getBug(id: string): Bug | undefined {
  return BUGS.find((bug) => bug.id === id);
}
