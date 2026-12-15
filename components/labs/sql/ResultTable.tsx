import type { QueryResult } from "@/lib/labs/sql/schemas";

type Props = {
  result: QueryResult;
  caption?: string;
  testId?: string;
};

/** Result grid. Wide results scroll sideways inside their own box (also on mobile). */
export function ResultTable({ result, caption, testId }: Props) {
  return (
    <div
      className="overflow-x-auto rounded-md border border-[var(--color-border)]"
      // Scrollable regions must be reachable by keyboard (WCAG 2.1.1).
      tabIndex={0}
      role="region"
      aria-label={caption ?? "Výsledek dotazu"}
    >
      <table className="w-full text-left font-mono text-xs" data-testid={testId}>
        <thead className="bg-[var(--color-bg-elevated)]">
          <tr>
            {result.columns.map((column, index) => (
              <th
                key={`${column}-${index}`}
                scope="col"
                className="border-b border-[var(--color-border)] px-3 py-2 font-semibold whitespace-nowrap"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-[var(--color-border)] last:border-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-1.5 whitespace-nowrap">
                  {cell === null ? (
                    <span className="text-[var(--color-text-muted)]">NULL</span>
                  ) : (
                    String(cell)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
