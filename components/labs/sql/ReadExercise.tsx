"use client";

import type { Exercise } from "@/lib/labs/sql/schemas";
import { ResultTable } from "./ResultTable";

type Props = {
  exercise: Exercise;
  selected: number | null;
  onSelect: (index: number) => void;
  onCheck: () => void;
  disabled: boolean;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** "What does this query return?" Multiple choice; no SQL is executed. */
export function ReadExercise({ exercise, selected, onSelect, onCheck, disabled }: Props) {
  const read = exercise.read;
  if (!read) return null;
  return (
    <div className="flex flex-col gap-3">
      <pre
        className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 font-mono text-sm text-[var(--color-text-primary)]"
        tabIndex={0}
        aria-label="Dotaz k posouzení"
      >
        {read.query}
      </pre>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold text-[var(--color-text-primary)]">
          {read.question}
        </legend>
        {read.options.map((option, index) => (
          <div
            key={index}
            className="rounded-md border border-[var(--color-border)] p-2 has-[:checked]:border-[var(--color-accent)]"
          >
            <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-primary)]">
              <input
                type="radio"
                name={`read-${exercise.id}`}
                checked={selected === index}
                onChange={() => onSelect(index)}
                disabled={disabled}
                className="accent-[var(--color-accent)]"
              />
              Možnost {LETTERS[index]} ({option.rows.length} řádků)
            </label>
            <ResultTable
              result={{ columns: read.columns, rows: option.rows }}
              caption={`Možnost ${LETTERS[index]}`}
            />
          </div>
        ))}
      </fieldset>
      <div>
        <button
          type="button"
          onClick={onCheck}
          disabled={selected === null}
          className="rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-60"
        >
          Zkontrolovat odpověď
        </button>
      </div>
    </div>
  );
}
