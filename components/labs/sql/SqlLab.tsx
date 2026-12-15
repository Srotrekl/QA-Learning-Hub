"use client";

import { useEffect, useRef, useState } from "react";
import { createSqlWorker, SqlRunner, type RunOutcome } from "@/lib/labs/sql/runner";

// First, deliberately plain version of the SQL Lab UI. It exists to exercise the real runtime
// (Worker, timeout, validation) in a browser. The full layout replaces this component.

export function SqlLab() {
  const runnerRef = useRef<SqlRunner | null>(null);
  const [sql, setSql] = useState("SELECT id, name, city FROM customers;");
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const runner = new SqlRunner({ createWorker: createSqlWorker });
    runnerRef.current = runner;
    void runner.warmUp();
    return () => {
      runner.dispose();
      runnerRef.current = null;
    };
  }, []);

  async function execute() {
    const runner = runnerRef.current;
    if (!runner || running) return;
    setRunning(true);
    setOutcome(await runner.run(sql));
    setRunning(false);
  }

  return (
    <section className="flex flex-col gap-4" aria-label="SQL editor a výsledky">
      <label htmlFor="sql-input" className="text-sm text-[var(--color-text-secondary)]">
        SQL dotaz
      </label>
      <textarea
        id="sql-input"
        value={sql}
        onChange={(event) => setSql(event.target.value)}
        spellCheck={false}
        rows={6}
        className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 font-mono text-sm text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
      />
      <div>
        <button
          type="button"
          onClick={() => void execute()}
          disabled={running}
          className="rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[#0d1117] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-60"
        >
          {running ? "Běží…" : "▶ Spustit"}
        </button>
      </div>
      <div role="status" aria-live="polite" data-testid="sql-output">
        {outcome ? <Outcome outcome={outcome} /> : null}
      </div>
    </section>
  );
}

function Outcome({ outcome }: { outcome: RunOutcome }) {
  if (outcome.status !== "ok") {
    return (
      <p
        data-testid="sql-message"
        data-status={outcome.status}
        className="rounded-md border border-[var(--color-fail)] p-3 text-sm text-[var(--color-fail)]"
      >
        {outcome.message}
      </p>
    );
  }
  const { columns, rows } = outcome.result;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[var(--color-text-secondary)]" data-testid="sql-summary">
        {rows.length} řádků · {outcome.durationMs} ms
        {outcome.truncated ? " · výsledek byl zkrácen" : ""}
      </p>
      <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
        <table className="w-full text-left font-mono text-xs" data-testid="sql-table">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th
                  key={`${column}-${index}`}
                  scope="col"
                  className="border-b border-[var(--color-border)] px-3 py-2"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-1.5">
                    {cell === null ? <span className="opacity-60">NULL</span> : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
