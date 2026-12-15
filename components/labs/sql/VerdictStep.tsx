"use client";

type Props = {
  /** The user's current choice (null = not decided). */
  choice: "correct" | "incorrect" | null;
  decided: boolean;
  wrongChoice: boolean;
  /** What the right verdict is. */
  expected: "correct" | "incorrect";
  onChoose: (choice: "correct" | "incorrect") => void;
};

/** Step 1 of "AI wrote this query - is it correct?" exercises. */
export function VerdictStep({ choice, decided, wrongChoice, expected, onChoose }: Props) {
  const button = (value: "correct" | "incorrect", label: string) => (
    <button
      type="button"
      onClick={() => onChoose(value)}
      aria-pressed={choice === value}
      disabled={decided}
      className={`rounded-md border px-3 py-1.5 font-mono text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
        choice === value
          ? "border-[var(--color-accent)] bg-[var(--color-accent-dim)] text-[var(--color-text-primary)]"
          : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
      }`}
    >
      {label}
    </button>
  );
  return (
    <fieldset
      className="rounded-md border border-[var(--color-border)] p-3"
      data-testid="verdict-step"
    >
      <legend className="px-1 text-sm font-semibold text-[var(--color-text-primary)]">
        Krok 1: Je dotaz od AI správně?
      </legend>
      <div className="flex flex-wrap gap-2">
        {button("correct", "Je správně")}
        {button("incorrect", "Je špatně")}
      </div>
      <div role="status" aria-live="polite">
        {decided ? (
          <p className="mt-2 text-sm text-[var(--color-pass)]" data-testid="verdict-result">
            {expected === "incorrect"
              ? "✔ Správně, dotaz má chybu. Krok 2: oprav ho níže."
              : "✔ Správně, dotaz odpovídá zadání."}
          </p>
        ) : wrongChoice ? (
          <p className="mt-2 text-sm text-[var(--color-fail)]" data-testid="verdict-result">
            ✖ Takhle ne. Spusť dotaz, přečti si znovu zadání a porovnej, co dotaz opravdu počítá.
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
