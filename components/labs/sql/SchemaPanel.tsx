"use client";

import { useEffect, useState } from "react";
import { SCHEMA_INFO } from "@/lib/labs/sql/exercises";
import type { QueryResult } from "@/lib/labs/sql/schemas";
import { ResultTable } from "./ResultTable";

type Props = {
  /** Runs a trusted preview query against the live database. */
  loadPreview: (table: string) => Promise<QueryResult | null>;
  /** True once the SQL engine can answer. */
  engineReady: boolean;
};

/** Schema reference: columns, relations, conventions and a 3-row preview from the live DB. */
export function SchemaPanel({ loadPreview, engineReady }: Props) {
  const [previews, setPreviews] = useState<Record<string, QueryResult | null>>({});

  useEffect(() => {
    if (!engineReady) return;
    let cancelled = false;
    void (async () => {
      for (const table of SCHEMA_INFO.tables) {
        const result = await loadPreview(table.name);
        if (cancelled) return;
        setPreviews((previous) => ({ ...previous, [table.name]: result }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [engineReady, loadPreview]);

  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="schema-panel">
      {SCHEMA_INFO.tables.map((table) => (
        <section key={table.name} aria-label={`Tabulka ${table.name}`}>
          <h3 className="font-mono text-sm font-semibold text-[var(--color-accent)]">
            {table.name}
          </h3>
          <p className="mb-1 text-xs text-[var(--color-text-secondary)]">{table.description}</p>
          <ul className="flex flex-col gap-0.5 text-xs">
            {table.columns.map((column) => (
              <li key={column.name}>
                <code className="font-mono text-[var(--color-text-primary)]">{column.name}</code>{" "}
                <span className="text-[var(--color-text-muted)]">
                  {column.type}
                  {column.key ? ` · ${column.key}` : ""}
                </span>{" "}
                <span className="text-[var(--color-text-secondary)]">{column.description}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2">
            {previews[table.name] ? (
              <ResultTable
                result={previews[table.name]!}
                caption={`Náhled tabulky ${table.name}, 3 řádky`}
              />
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">
                {engineReady ? "Náhled se načítá…" : "Náhled bude k dispozici po načtení enginu."}
              </p>
            )}
          </div>
        </section>
      ))}

      <section aria-label="Vazby mezi tabulkami">
        <h3 className="text-xs font-semibold text-[var(--color-text-primary)]">Vazby</h3>
        <ul className="font-mono text-xs text-[var(--color-text-secondary)]">
          {SCHEMA_INFO.relations.map((relation) => (
            <li key={relation.from}>
              {relation.from} → {relation.to}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Konvence dat">
        <h3 className="text-xs font-semibold text-[var(--color-text-primary)]">Konvence</h3>
        <ul className="list-disc pl-4 text-xs text-[var(--color-text-secondary)]">
          {SCHEMA_INFO.conventions.map((convention) => (
            <li key={convention}>{convention}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
