import type { RunOutcome } from "@/lib/labs/sql/runner";
import { classifyProblem, PROBLEM_HINTS, PROBLEM_TITLES } from "@/lib/labs/sql/grade";
import { ResultTable } from "./ResultTable";

/** What the query returned (rows + time), or why it did not run. Never shows expected data. */
export function RunResult({ outcome }: { outcome: RunOutcome }) {
  const problem = classifyProblem(outcome);
  if (outcome.status !== "ok" && problem) {
    return (
      <div
        data-testid="sql-message"
        data-status={outcome.status}
        data-problem={problem}
        className="rounded-md border border-[var(--color-fail)] bg-[var(--color-bg-surface)] p-3 text-sm"
      >
        <p className="font-semibold text-[var(--color-fail)]">
          <span aria-hidden="true">✖ </span>
          {PROBLEM_TITLES[problem]}
        </p>
        <p className="mt-1 font-mono text-xs break-words text-[var(--color-text-primary)]">
          {outcome.message}
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{PROBLEM_HINTS[problem]}</p>
      </div>
    );
  }
  if (outcome.status !== "ok") return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[var(--color-text-secondary)]" data-testid="sql-summary">
        {outcome.result.rows.length} řádků · {outcome.durationMs} ms
        {outcome.truncated ? " · výsledek byl zkrácen" : ""}
      </p>
      <ResultTable result={outcome.result} testId="sql-table" />
    </div>
  );
}
