import {
  PRIORITY_LABEL,
  SEVERITY_LABEL,
  type Priority,
  type Severity,
} from "@/lib/labs/bughunt/bugs";
import type { Evaluation } from "@/lib/labs/bughunt/evaluate";

const HEADLINE: Record<Evaluation["status"], string> = {
  accepted: "Report přijat: našel(a) jsi chybu",
  "not-accepted": "Chybu jsi našel(a), ale report zatím nestačí",
  "no-match": "Report se nepodařilo přiřadit k chybě",
};

const GRADE_TEXT = {
  exact: "sedí přesně",
  adjacent: "je o stupeň vedle",
  off: "je daleko vedle",
} as const;

type Props = { evaluation: Evaluation; saveProblem?: string | null };

/** Rubric breakdown: points per criterion with a sentence on how to improve. */
export function ReportFeedback({ evaluation, saveProblem }: Props) {
  const ok = evaluation.status === "accepted";
  return (
    <div
      data-testid="report-feedback"
      data-status={evaluation.status}
      className={`rounded-md border bg-[var(--color-bg-surface)] p-3 text-sm ${
        ok ? "border-[var(--color-pass)]" : "border-[var(--color-fail)]"
      }`}
    >
      <p
        className={`font-semibold ${ok ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"}`}
      >
        <span aria-hidden="true">{ok ? "✔ " : "✖ "}</span>
        {HEADLINE[evaluation.status]}
        <span className="ml-2 font-mono text-xs" data-testid="report-score">
          {evaluation.score}/100
        </span>
      </p>
      {evaluation.duplicate ? (
        <p
          className="mt-1 text-xs text-[var(--color-text-secondary)]"
          data-testid="report-duplicate"
        >
          Tuhle chybu už máš nahlášenou. Report je ohodnocený, ale postup se nezvýšil.
        </p>
      ) : null}
      {evaluation.status === "no-match" ? (
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Bez shody s chybou se skóre zastropuje na 50 a report se nepočítá do postupu.
        </p>
      ) : null}
      {evaluation.status === "not-accepted" ? (
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Pro přijetí je potřeba aspoň 70 bodů. Oprav, co je níže označeno, a odešli report znovu.
        </p>
      ) : null}
      {saveProblem ? (
        <p className="mt-1 text-xs text-[var(--color-fail)]" data-testid="report-save-problem">
          {saveProblem}
        </p>
      ) : null}

      <ul className="mt-2 flex flex-col gap-1.5">
        {evaluation.criteria.map((criterion) => {
          const full = criterion.points === criterion.max;
          return (
            <li key={criterion.id} className="flex gap-2 text-xs text-[var(--color-text-primary)]">
              <span
                aria-hidden="true"
                className={full ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"}
              >
                {full ? "✔" : "✖"}
              </span>
              <span>
                <strong className="font-semibold">{criterion.label}</strong>{" "}
                <span className="font-mono">
                  {criterion.points}/{criterion.max}
                </span>
                <span className="sr-only">{full ? " (v pořádku)" : " (chybí body)"}</span>
                {": "}
                {criterion.feedback}
              </span>
            </li>
          );
        })}
      </ul>

      {evaluation.reveal ? (
        <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-primary)]">
          <p className="leading-relaxed whitespace-pre-line" data-testid="report-explanation">
            {evaluation.reveal.explanation}
          </p>
          <p data-testid="reveal-severity">
            <strong>Závažnost:</strong> tvoje hodnota {GRADE_TEXT[evaluation.reveal.severity.grade]}
            . Správně je {SEVERITY_LABEL[evaluation.reveal.severity.correct as Severity]}.{" "}
            {evaluation.reveal.severity.why}
          </p>
          <p data-testid="reveal-priority">
            <strong>Priorita:</strong> tvoje hodnota {GRADE_TEXT[evaluation.reveal.priority.grade]}.
            Správně je {PRIORITY_LABEL[evaluation.reveal.priority.correct as Priority]}.{" "}
            {evaluation.reveal.priority.why}
          </p>
        </div>
      ) : null}
    </div>
  );
}
