import type { Evaluation } from "@/lib/labs/sql/evaluate";
import type { RunOutcome } from "@/lib/labs/sql/runner";

export type Verdict = "success" | "partial" | "fail";

/** success = everything matches, partial = some checks pass, fail = none passes. */
export function classifyEvaluation(evaluation: Evaluation): Verdict {
  if (evaluation.passed) return "success";
  return evaluation.checks.some((check) => check.ok) ? "partial" : "fail";
}

export type ProblemKind = "sql-error" | "blocked" | "timeout" | "memory" | "unavailable";

/** Maps a non-successful run to one of the UI problem states (each has its own explanation). */
export function classifyProblem(outcome: RunOutcome): ProblemKind | null {
  switch (outcome.status) {
    case "ok":
      return null;
    case "rejected":
      return "blocked";
    case "timeout":
      return "timeout";
    case "unavailable":
      return "unavailable";
    case "error":
      return /out of memory|too big|nomem/i.test(outcome.message) ? "memory" : "sql-error";
  }
}

export const PROBLEM_TITLES: Record<ProblemKind, string> = {
  "sql-error": "Chyba v SQL",
  blocked: "Dotaz je zablokovaný",
  timeout: "Dotaz trval příliš dlouho",
  memory: "Dotaz potřebuje příliš mnoho paměti",
  unavailable: "SQL engine není dostupný",
};

export const PROBLEM_HINTS: Record<ProblemKind, string> = {
  "sql-error": "SQLite dotaz nepřijal. Zkontroluj názvy sloupců a tabulek a syntaxi.",
  blocked: "V SQL Labu jsou povolené jen čtecí dotazy (jeden SELECT nebo WITH ... SELECT).",
  timeout: "Dotaz byl po 2 s ukončen. Zkus ho zjednodušit, třeba zkontroluj podmínku JOIN.",
  memory: "Dotaz byl zastaven, aby nezahltil prohlížeč. Zkus vytvářet menší výsledky.",
  unavailable: "Zkus stránku obnovit nebo tlačítko Obnovit databázi.",
};
