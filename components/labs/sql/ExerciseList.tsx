type ListItem = { id: string; order: number; title: string };

type Props = {
  exercises: ListItem[];
  currentId: string;
  solved: ReadonlySet<string>;
  onSelect: (id: string) => void;
};

/** ✔ solved, ▶ current, ○ not solved. State is also spelled out for screen readers. */
export function ExerciseList({ exercises, currentId, solved, onSelect }: Props) {
  return (
    <nav aria-label="Seznam cvičení">
      <ol className="flex flex-col gap-0.5">
        {exercises.map((exercise) => {
          const isCurrent = exercise.id === currentId;
          const isSolved = solved.has(exercise.id);
          const symbol = isCurrent ? "▶" : isSolved ? "✔" : "○";
          const state = isSolved ? "hotovo" : isCurrent ? "aktuální" : "nehotové";
          return (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => onSelect(exercise.id)}
                aria-current={isCurrent ? "step" : undefined}
                data-state={isSolved ? "solved" : isCurrent ? "current" : "todo"}
                className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
                  isCurrent
                    ? "bg-[var(--color-accent-dim)] text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-4 shrink-0 font-mono text-xs ${
                    isSolved ? "text-[var(--color-pass)]" : ""
                  }`}
                >
                  {symbol}
                </span>
                <span>
                  <span
                    className={`font-mono text-xs ${isCurrent ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-muted)]"}`}
                  >
                    {exercise.order}.{" "}
                  </span>
                  {exercise.title}
                  <span className="sr-only"> ({state})</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
