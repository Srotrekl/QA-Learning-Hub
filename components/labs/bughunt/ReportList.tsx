"use client";

import { useState } from "react";
import { evaluateReport } from "@/lib/labs/bughunt/evaluate";
import type { StoredReport } from "@/lib/labs/bughunt/report";
import { ReportFeedback } from "./ReportFeedback";

const STATUS_TEXT: Record<StoredReport["result"]["status"], string> = {
  accepted: "přijato",
  "not-accepted": "nepřijato",
  "no-match": "bez shody",
};

/** The learner's saved reports. Opening one recomputes its rubric breakdown (deterministic). */
export function ReportList({ reports }: { reports: StoredReport[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const newestFirst = [...reports].reverse();
  return (
    <section
      aria-label="Moje reporty"
      className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4"
    >
      <h2 className="text-base font-bold text-[var(--color-text-primary)]">
        Moje reporty ({reports.length})
      </h2>
      {reports.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)]" data-testid="reports-empty">
          Zatím žádný report. Vyzkoušej formulář, a když najdeš něco, co neodpovídá zadání, napiš
          report.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5" data-testid="report-list">
          {newestFirst.map((report) => {
            const open = openId === report.id;
            const accepted = report.result.status === "accepted";
            const evaluation = open
              ? {
                  ...evaluateReport(report, { chosenBugId: report.result.bugId ?? undefined }),
                  duplicate: report.result.duplicate,
                }
              : null;
            return (
              <li key={report.id} className="rounded-md border border-[var(--color-border)]">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : report.id)}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                >
                  <span
                    aria-hidden="true"
                    className={accepted ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"}
                  >
                    {accepted ? "✔" : "✖"}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {report.title.trim() || "(bez názvu)"}
                    <span className="block font-mono text-xs text-[var(--color-text-secondary)]">
                      {STATUS_TEXT[report.result.status]}
                      {report.result.duplicate ? " · duplicita" : ""} · {report.result.score}/100 ·{" "}
                      {report.createdAt}
                    </span>
                  </span>
                </button>
                {evaluation ? (
                  <div className="p-2">
                    <ReportFeedback evaluation={evaluation} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
