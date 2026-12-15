"use client";

import { useState } from "react";
import { ExerciseList } from "@/components/labs/sql/ExerciseList";
import { EXERCISES } from "@/lib/labs/testdesign/exercises";
import { evaluateCases, revealsBug01, type EvaluationResult } from "@/lib/labs/testdesign/evaluate";
import type { ExerciseId } from "@/lib/labs/testdesign/schemas";
import { useTestDesign } from "@/lib/labs/testdesign/useTestDesign";
import { CaseEditor } from "./CaseEditor";
import { EvaluationView } from "./EvaluationView";

type View = "list" | "task" | "cases" | "result";

const VIEWS: { id: View; label: string }[] = [
  { id: "list", label: "Cvičení" },
  { id: "task", label: "Zadání" },
  { id: "cases", label: "Moje případy" },
  { id: "result", label: "Výsledek" },
];

const INPUT_LABEL: Record<ExerciseId, string> = {
  T1: "Věk",
  T2: "Věk",
  T3: "Částka v Kč",
  T4: "",
  T5: "",
};

const sectionClass =
  "rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4";
const headingClass =
  "mb-2 font-mono text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase";
const primary =
  "rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50";
const secondary =
  "rounded-md border border-[var(--color-border)] px-3 py-2 font-mono text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50";

export function TestDesign() {
  const { solved, getCases, setCases, markPassed } = useTestDesign();
  const [currentId, setCurrentId] = useState<ExerciseId>("T1");
  const [view, setView] = useState<View>("task");
  const [results, setResults] = useState<Partial<Record<ExerciseId, EvaluationResult>>>({});
  const [hintOpen, setHintOpen] = useState(false);

  const index = EXERCISES.findIndex((exercise) => exercise.id === currentId);
  const exercise = EXERCISES[index];
  const cases = getCases(currentId);
  const result = results[currentId];
  const total = EXERCISES.length;

  const select = (id: ExerciseId) => {
    setCurrentId(id);
    setHintOpen(false);
    setView("task");
  };

  const changeCases = (next: typeof cases) => {
    setCases(currentId, next);
    // an old result no longer describes the edited cases
    setResults((current) => ({ ...current, [currentId]: undefined }));
  };

  const evaluate = () => {
    const evaluation = evaluateCases(currentId, cases);
    setResults((current) => ({ ...current, [currentId]: evaluation }));
    if (evaluation.passed) markPassed(currentId);
    setView("result");
  };

  const show = (id: View) => (view === id ? "block" : "hidden") + " lg:block";
  const bugLink =
    currentId === "T3" && result
      ? revealsBug01(
          cases.flatMap((testCase) => (testCase.kind === "value" ? [testCase.input] : []))
        )
      : null;

  return (
    <div className="flex flex-col gap-4" data-testid="test-design">
      <div
        role="progressbar"
        aria-label="Dokončená cvičení"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={solved.size}
        aria-valuetext={`Dokončeno ${solved.size} z ${total} cvičení`}
        className="flex items-center gap-3"
      >
        <span
          className="font-mono text-xs text-[var(--color-text-secondary)]"
          data-testid="td-progress"
        >
          Dokončeno {solved.size}/{total}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-pass)] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(solved.size / total) * 100}%` }}
          />
        </div>
      </div>

      <div role="group" aria-label="Část cvičení" className="grid grid-cols-4 gap-1 lg:hidden">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            onClick={() => setView(item.id)}
            className={`rounded-md border px-1 py-1.5 font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
              view === item.id
                ? "border-[var(--color-accent)] bg-[var(--color-accent-dim)] text-[var(--color-text-primary)]"
                : "border-[var(--color-border)] text-[var(--color-text-secondary)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className={`${show("list")} min-w-0`}>
          <div className={sectionClass}>
            <ExerciseList
              exercises={EXERCISES}
              currentId={currentId}
              solved={solved}
              onSelect={(id) => select(id as ExerciseId)}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section
            aria-labelledby="td-task-heading"
            className={`${sectionClass} ${show("task")}`}
            data-testid="td-task"
          >
            <p className="font-mono text-xs text-[var(--color-accent)]">{exercise.technique}</p>
            <h2
              id="td-task-heading"
              className="mt-1 text-lg font-bold text-[var(--color-text-primary)]"
            >
              {exercise.order}. {exercise.title}
            </h2>
            <h3 className={`${headingClass} mt-3`}>Pravidlo</h3>
            <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--color-text-primary)]">
              {exercise.rule}
            </p>
            <h3 className={`${headingClass} mt-3`}>Úkol</h3>
            <p className="text-sm leading-relaxed text-[var(--color-text-primary)]">
              {exercise.task}
            </p>
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setHintOpen((open) => !open)}
                aria-expanded={hintOpen}
                aria-controls="td-hint"
                className={secondary}
              >
                Nápověda
              </button>
              <p
                id="td-hint"
                hidden={!hintOpen}
                className="mt-2 text-sm text-[var(--color-text-secondary)]"
              >
                {exercise.hint}
              </p>
            </div>
          </section>

          <section
            aria-labelledby="td-cases-heading"
            className={`${sectionClass} ${show("cases")}`}
            data-testid="td-cases"
          >
            <h2 id="td-cases-heading" className={headingClass}>
              Moje testovací případy
            </h2>
            <CaseEditor
              kind={exercise.kind}
              cases={cases}
              onChange={changeCases}
              inputLabel={INPUT_LABEL[currentId]}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={evaluate}
                disabled={cases.length === 0}
                className={primary}
              >
                Vyhodnotit
              </button>
              <button
                type="button"
                onClick={() => changeCases([])}
                disabled={cases.length === 0}
                className={secondary}
              >
                Vymazat případy
              </button>
            </div>
          </section>

          <section
            aria-labelledby="td-result-heading"
            className={`${sectionClass} ${show("result")}`}
            data-testid="td-result-panel"
          >
            <h2 id="td-result-heading" className={headingClass}>
              Výsledek
            </h2>
            {result ? (
              <div className="flex flex-col gap-4">
                <EvaluationView result={result} bugHuntLink={bugLink} />
                <div data-testid="td-explanation">
                  <h3 className={headingClass}>Vysvětlení a doporučená sada</h3>
                  {exercise.explanation.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="mb-2 text-sm leading-relaxed text-[var(--color-text-primary)]"
                    >
                      {paragraph}
                    </p>
                  ))}
                  <ul className="mt-2 list-disc pl-5 text-sm text-[var(--color-text-secondary)]">
                    {exercise.recommended.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-text-secondary)]">
                Přidej případy a klikni na „Vyhodnotit“. Vyhodnocení spočítá, co tvoje případy
                pokrývají (třídy, hranice, kombinace, přechody), ne jestli se shodují s pevnou
                tabulkou. Hodnotí pokrytí, ne kvalitu tvého uvažování.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => select(EXERCISES[index - 1].id)}
                disabled={index === 0}
                className={secondary}
              >
                Předchozí
              </button>
              <button
                type="button"
                onClick={() => select(EXERCISES[index + 1].id)}
                disabled={index === total - 1}
                className={secondary}
              >
                Další
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
