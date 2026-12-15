"use client";

import { useState } from "react";
import { BUGS } from "@/lib/labs/bughunt/bugs";
import type { StoredReport } from "@/lib/labs/bughunt/report";
import { useBugHunt } from "@/lib/labs/bughunt/useBugHunt";
import { BankTransferApp } from "./BankTransferApp";
import { ReportForm } from "./ReportForm";
import { ReportList } from "./ReportList";

type View = "app" | "report" | "list";

const VIEWS: { id: View; label: string }[] = [
  { id: "app", label: "Aplikace" },
  { id: "report", label: "Nový report" },
  { id: "list", label: "Moje reporty" },
];

export function BugHunt() {
  const { reports, found, save } = useBugHunt();
  const [view, setView] = useState<View>("app");
  const total = BUGS.length;

  const onSave = (report: StoredReport): string | null => {
    const problem = save(report);
    if (problem === "too-many-reports") return "too-many-reports";
    if (problem === "too-large") return "too-large";
    return null;
  };

  // On mobile only the chosen view is shown; from 1024 px all parts are visible.
  const show = (id: View) => (view === id ? "block" : "hidden") + " lg:block";

  return (
    <div className="flex flex-col gap-4" data-testid="bug-hunt">
      <div
        role="progressbar"
        aria-label="Nalezené chyby"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={found.size}
        aria-valuetext={`Nalezeno ${found.size} z ${total} chyb`}
        className="flex items-center gap-3"
      >
        <span
          className="font-mono text-xs text-[var(--color-text-secondary)]"
          data-testid="bug-progress"
        >
          Nalezeno {found.size}/{total}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-pass)] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(found.size / total) * 100}%` }}
          />
        </div>
      </div>

      <div role="group" aria-label="Část cvičení" className="flex gap-1 lg:hidden">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            onClick={() => setView(item.id)}
            className={`flex-1 rounded-md border px-2 py-1.5 font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
              view === item.id
                ? "border-[var(--color-accent)] bg-[var(--color-accent-dim)] text-[var(--color-text-primary)]"
                : "border-[var(--color-border)] text-[var(--color-text-secondary)]"
            }`}
          >
            {item.id === "list" ? `${item.label} (${reports.length})` : item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <div className={`${show("app")} min-w-0 lg:col-start-1 lg:row-start-1`}>
          <BankTransferApp />
        </div>
        <div className={`${show("list")} min-w-0 lg:col-start-1 lg:row-start-2`}>
          <ReportList reports={reports} />
        </div>
        <div className={`${show("report")} min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1`}>
          <ReportForm found={found} onSave={onSave} />
        </div>
      </div>
    </div>
  );
}
