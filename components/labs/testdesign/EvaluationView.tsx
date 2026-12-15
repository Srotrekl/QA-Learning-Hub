import Link from "next/link";
import type { EvaluationResult } from "@/lib/labs/testdesign/evaluate";

const STATUS_TEXT = {
  counted: "Počítá se",
  duplicate: "Duplicita, nic nového nepokrývá",
  "no-coverage": "Správně, ale nepokrývá žádnou požadovanou položku",
  wrong: "Očekávání nesedí",
  unfilled: "Nevyplněno",
} as const;

const GROUP_TITLE = {
  class: "Třídy ekvivalence",
  boundary: "Hraniční hodnoty",
  combination: "Kombinace v rozhodovací tabulce",
  transition: "Platné přechody",
  "invalid-category": "Neplatné přechody",
} as const;

type Props = {
  result: EvaluationResult;
  /** Test Design exercise 3 only: would the learner's amounts have exposed BUG-01? */
  bugHuntLink?: boolean | null;
};

/** Coverage and per-case feedback. Green/red with the reason; never colour alone. */
export function EvaluationView({ result, bugHuntLink }: Props) {
  const groups = Array.from(new Set(result.items.map((item) => item.group)));
  const missing = result.items.filter((item) => item.required && !item.covered);
  return (
    <div className="flex flex-col gap-3" data-testid="td-result" data-passed={result.passed}>
      <div
        role="status"
        className={`rounded-md border bg-[var(--color-bg-surface)] p-3 text-sm ${
          result.passed ? "border-[var(--color-pass)]" : "border-[var(--color-fail)]"
        }`}
      >
        <p
          className={`font-semibold ${
            result.passed ? "text-[var(--color-pass)]" : "text-[var(--color-fail)]"
          }`}
        >
          <span aria-hidden="true">{result.passed ? "✔ " : "✖ "}</span>
          {result.passed
            ? "Hotovo: všechny povinné položky jsou pokryté"
            : "Zatím nepokryto všechno"}
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Povinné {result.requiredCovered}/{result.requiredTotal}
          {result.optionalTotal > 0
            ? ` · nepovinné ${result.optionalCovered}/${result.optionalTotal}`
            : ""}
        </p>
        {!result.passed ? (
          <p className="mt-2 text-xs text-[var(--color-text-primary)]">
            Chybí: {missing.map((item) => item.label).join("; ")}
          </p>
        ) : null}
      </div>

      {groups.map((group) => (
        <section key={group} aria-label={GROUP_TITLE[group]}>
          <h3 className="mb-1 font-mono text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase">
            {GROUP_TITLE[group]}
          </h3>
          <ul className="flex flex-col gap-1">
            {result.items
              .filter((item) => item.group === group)
              .map((item) => (
                <li
                  key={item.id}
                  data-item={item.id}
                  data-covered={item.covered}
                  className="flex gap-2 text-xs text-[var(--color-text-primary)]"
                >
                  <span
                    aria-hidden="true"
                    className={
                      item.covered ? "text-[var(--color-pass)]" : "text-[var(--color-text-muted)]"
                    }
                  >
                    {item.covered ? "✔" : "○"}
                  </span>
                  <span>
                    <span className="sr-only">{item.covered ? "Pokryto: " : "Nepokryto: "}</span>
                    {item.label}
                    {item.required ? "" : " (nepovinné)"}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}

      {result.cases.length > 0 ? (
        <section aria-label="Zpětná vazba k případům">
          <h3 className="mb-1 font-mono text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase">
            Tvoje případy
          </h3>
          <ol className="flex flex-col gap-2">
            {result.cases.map((item) => {
              const bad = item.status === "wrong" || item.status === "unfilled";
              return (
                <li
                  key={item.index}
                  data-status={item.status}
                  className="rounded-md border border-[var(--color-border)] p-2 text-xs"
                >
                  <p
                    className={`font-semibold ${
                      bad ? "text-[var(--color-fail)]" : "text-[var(--color-text-primary)]"
                    }`}
                  >
                    <span aria-hidden="true">{bad ? "✖ " : "✔ "}</span>
                    Případ {item.index + 1}: {STATUS_TEXT[item.status]}
                  </p>
                  {item.status === "wrong" && item.correctLabel ? (
                    <p className="mt-1 text-[var(--color-text-primary)]">
                      Podle pravidla má vyjít: {item.correctLabel}.
                    </p>
                  ) : null}
                  {item.covers.length > 0 && item.status !== "wrong" ? (
                    <p className="mt-1 text-[var(--color-text-secondary)]">
                      Pokrývá: {item.covers.join("; ")}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[var(--color-text-secondary)]">{item.reason}</p>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {bugHuntLink !== undefined && bugHuntLink !== null ? (
        <section
          aria-label="Navázání na Bug Hunt"
          data-testid="bug-hunt-link"
          data-found={bugHuntLink}
          className="rounded-md border border-[var(--color-accent)] p-3 text-sm text-[var(--color-text-primary)]"
        >
          <p className="font-semibold">Našel bys BUG-01 z Bug Hunt?</p>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {bugHuntLink
              ? "Ano. Zadal jsi horní hranici 100 000,00 Kč. Formulář v Bug Hunt ji kvůli BUG-01 odmítne, i když podle zadání má projít. Přesně tak hraniční hodnoty chyby odhalují."
              : "Zatím ne. Bez hodnoty 100 000 (nebo 100 000,00) bys BUG-01 v Bug Hunt netrefil: formulář odmítá právě horní hranici, ačkoli podle zadání je platná."}{" "}
            <Link
              href="/labs/bug-hunt"
              className="text-[var(--color-accent)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              Otevřít Bug Hunt
            </Link>
          </p>
        </section>
      ) : null}
    </div>
  );
}
