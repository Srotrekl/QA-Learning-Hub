import type { Evaluation } from "@/lib/labs/sql/evaluate";
import { classifyEvaluation, type Verdict } from "@/lib/labs/sql/grade";

const TITLES: Record<Verdict, string> = {
  success: "Správně",
  partial: "Částečně správně",
  fail: "Zatím ne",
};

type Props = {
  verdict: Verdict;
  checks: Evaluation["checks"];
  /** Shown only after success. */
  explanation?: string;
};

/**
 * Green/red feedback that always says why. On a mistake it describes only HOW the result
 * differs (rows, columns, order, duplicates), never the correct data.
 */
export function Feedback({ verdict, checks, explanation }: Props) {
  const ok = verdict === "success";
  return (
    <div
      data-testid="sql-feedback"
      data-verdict={verdict}
      className={`rounded-md border bg-[var(--color-bg-surface)] p-3 text-sm ${
        ok ? "border-[var(--color-pass)]" : "border-[var(--color-fail)]"
      }`}
    >
      <p
        className={`font-semibold ${ok ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"}`}
      >
        <span aria-hidden="true">{ok ? "✔ " : "✖ "}</span>
        {TITLES[verdict]}
      </p>
      <ul className="mt-2 flex flex-col gap-1">
        {checks.map((check) => (
          <li key={check.id} className="flex gap-2 text-xs text-[var(--color-text-primary)]">
            <span
              aria-hidden="true"
              className={check.ok ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"}
            >
              {check.ok ? "✔" : "✖"}
            </span>
            <span>
              <span className="sr-only">{check.ok ? "V pořádku: " : "Problém: "}</span>
              {check.message}
            </span>
          </li>
        ))}
      </ul>
      {ok && explanation ? (
        <p className="mt-3 border-t border-[var(--color-border)] pt-3 text-sm leading-relaxed whitespace-pre-line text-[var(--color-text-primary)]">
          {explanation}
        </p>
      ) : null}
    </div>
  );
}

export { classifyEvaluation };
