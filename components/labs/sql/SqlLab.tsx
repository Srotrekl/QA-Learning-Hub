"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { evaluateReadAnswer, evaluateResult, type Evaluation } from "@/lib/labs/sql/evaluate";
import { EXERCISES } from "@/lib/labs/sql/exercises";
import { classifyEvaluation } from "@/lib/labs/sql/grade";
import { createSqlWorker, SqlRunner, type RunOutcome } from "@/lib/labs/sql/runner";
import type { Exercise, QueryResult } from "@/lib/labs/sql/schemas";
import { useSqlLabProgress } from "@/lib/labs/sql/useSqlLabProgress";
import { ExerciseList } from "./ExerciseList";
import { Feedback } from "./Feedback";
import { Panel } from "./Panel";
import { ReadExercise } from "./ReadExercise";
import { RunResult } from "./RunResult";
import { SchemaPanel } from "./SchemaPanel";
import { SqlEditor } from "./SqlEditor";
import { VerdictStep } from "./VerdictStep";

type EngineState = "loading" | "ready" | "failed";
type Choice = "correct" | "incorrect";

/** Everything the learner did in one exercise during this visit (drafts are not persisted). */
type Session = {
  sql: string;
  outcome: RunOutcome | null;
  evaluation: Evaluation | null;
  /** Run succeeded but nothing is graded yet (AI-review verdict still missing). */
  ungraded: boolean;
  choice: Choice | null;
  verdictOk: boolean;
  selectedOption: number | null;
  readFeedback: { passed: boolean; message: string } | null;
  showReference: boolean;
};

const DIFFICULTY_LABEL: Record<Exercise["difficulty"], string> = {
  easy: "lehká",
  medium: "střední",
  hard: "těžká",
};

const KIND_LABEL: Record<Exercise["kind"], string> = {
  write: "napiš dotaz",
  fix: "oprav dotaz",
  read: "přečti dotaz",
};

function freshSession(exercise: Exercise): Session {
  return {
    sql: exercise.starterQuery ?? "",
    outcome: null,
    evaluation: null,
    ungraded: false,
    choice: null,
    verdictOk: false,
    selectedOption: null,
    readFeedback: null,
    showReference: false,
  };
}

const buttonBase =
  "rounded-md border px-3 py-1.5 font-mono text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50";
const secondaryButton = `${buttonBase} border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]`;

export function SqlLab() {
  const runnerRef = useRef<SqlRunner | null>(null);
  const referenceCache = useRef(new Map<string, QueryResult>());
  const userNavigated = useRef(false);
  const resumed = useRef(false);
  const { progress, loaded, markSolved, setHints } = useSqlLabProgress();

  const [engine, setEngine] = useState<EngineState>("loading");
  const [currentId, setCurrentId] = useState(EXERCISES[0].id);
  const [sessions, setSessions] = useState<Record<string, Session>>({});
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [listOpen, setListOpen] = useState(false);

  const exercise = EXERCISES.find((item) => item.id === currentId) ?? EXERCISES[0];
  const index = EXERCISES.indexOf(exercise);
  const solved = useMemo(() => new Set(progress.solved), [progress.solved]);
  const isSolved = solved.has(exercise.id);
  const session = sessions[exercise.id] ?? freshSession(exercise);
  const hintsOpened = progress.hints[exercise.id] ?? 0;
  const aiReview = exercise.framing === "ai-review";
  const verdictDone = !aiReview || session.verdictOk || isSolved;

  const patch = useCallback((id: string, change: Partial<Session>) => {
    setSessions((previous) => {
      const base = previous[id] ?? freshSession(EXERCISES.find((item) => item.id === id)!);
      return { ...previous, [id]: { ...base, ...change } };
    });
  }, []);

  // Runtime lifecycle: the Worker (and WASM) is created only when the lab is opened.
  const startEngine = useCallback(() => {
    runnerRef.current?.dispose();
    const runner = new SqlRunner({ createWorker: createSqlWorker });
    runnerRef.current = runner;
    setEngine("loading");
    void runner.warmUp().then((ok) => {
      if (runnerRef.current === runner) setEngine(ok ? "ready" : "failed");
    });
  }, []);

  useEffect(() => {
    startEngine();
    return () => {
      runnerRef.current?.dispose();
      runnerRef.current = null;
    };
  }, [startEngine]);

  // Resume at the first unsolved exercise, unless the learner already clicked somewhere.
  useEffect(() => {
    if (!loaded || resumed.current) return;
    resumed.current = true;
    if (userNavigated.current) return;
    const firstOpen = EXERCISES.find((item) => !progress.solved.includes(item.id));
    setCurrentId((firstOpen ?? EXERCISES[0]).id);
  }, [loaded, progress.solved]);

  const loadPreview = useCallback(async (table: string): Promise<QueryResult | null> => {
    const runner = runnerRef.current;
    if (!runner) return null;
    // `table` comes from our own schema.json, never from user input.
    const outcome = await runner.run(`SELECT * FROM ${table} LIMIT 3`);
    return outcome.status === "ok" ? outcome.result : null;
  }, []);

  function select(id: string) {
    userNavigated.current = true;
    setCurrentId(id);
    setNotice("");
    setListOpen(false);
  }

  async function referenceFor(target: Exercise): Promise<QueryResult | null> {
    const cached = referenceCache.current.get(target.id);
    if (cached) return cached;
    const runner = runnerRef.current;
    if (!runner || !target.referenceQuery) return null;
    const outcome = await runner.run(target.referenceQuery);
    if (outcome.status !== "ok") return null;
    referenceCache.current.set(target.id, outcome.result);
    return outcome.result;
  }

  async function execute() {
    const runner = runnerRef.current;
    if (!runner || running || engine !== "ready" || exercise.kind === "read") return;
    const target = exercise;
    const canGrade = !aiReview || session.verdictOk || isSolved;
    setRunning(true);
    setNotice("");
    try {
      const outcome = await runner.run(session.sql);
      if (outcome.status === "ok" && target.comparison) {
        if (!canGrade) {
          patch(target.id, { outcome, evaluation: null, ungraded: true });
          return;
        }
        const expected = await referenceFor(target);
        if (!expected) {
          patch(target.id, { outcome, evaluation: null, ungraded: false });
          setNotice("Referenční výsledek se nepodařilo spočítat, zkus Obnovit databázi.");
          return;
        }
        const evaluation = evaluateResult(outcome.result, expected, target.comparison);
        patch(target.id, { outcome, evaluation, ungraded: false });
        if (evaluation.passed) markSolved(target.id);
      } else {
        patch(target.id, { outcome, evaluation: null, ungraded: false });
      }
      // A timeout ends the Worker; the next run starts a fresh one with a clean database.
    } finally {
      setRunning(false);
    }
  }

  // The editor keeps a stable `onRun`, always pointing at the latest `execute`.
  const executeRef = useRef(execute);
  executeRef.current = execute;
  const onRun = useCallback(() => void executeRef.current(), []);

  async function resetDatabase() {
    if (engine === "failed") {
      startEngine();
      setNotice("Engine se načítá znovu.");
      return;
    }
    await runnerRef.current?.reset();
    patch(exercise.id, { outcome: null, evaluation: null, ungraded: false });
    setNotice("Databáze byla obnovena na výchozí data.");
  }

  function restoreQuery() {
    patch(exercise.id, {
      sql: exercise.starterQuery ?? "",
      outcome: null,
      evaluation: null,
      ungraded: false,
    });
    setNotice("Dotaz byl vrácen do původního stavu.");
  }

  function chooseVerdict(choice: Choice) {
    const ok = choice === exercise.reviewVerdict;
    patch(exercise.id, { choice, verdictOk: ok });
    if (ok && exercise.reviewVerdict === "correct") markSolved(exercise.id);
  }

  function checkReadAnswer() {
    if (session.selectedOption === null) return;
    const result = evaluateReadAnswer(exercise, session.selectedOption);
    patch(exercise.id, { readFeedback: result });
    if (result.passed) markSolved(exercise.id);
  }

  const nextHint = () => setHints(exercise.id, Math.min(3, hintsOpened + 1));
  const referenceUnlocked = exercise.kind !== "read" && (isSolved || hintsOpened >= 3);
  const evaluation = session.evaluation;
  const verdictClass = evaluation ? classifyEvaluation(evaluation) : null;
  const readSolvedMessage = exercise.kind === "read" && (isSolved || session.readFeedback?.passed);

  const total = EXERCISES.length;
  const done = solved.size;

  return (
    <div className="flex flex-col gap-4" data-testid="sql-lab">
      <div
        role="progressbar"
        aria-label="Postup v SQL Labu"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} z ${total} cvičení hotovo`}
        className="flex items-center gap-3"
      >
        <span
          className="font-mono text-xs text-[var(--color-text-secondary)]"
          data-testid="sql-progress"
        >
          {done}/{total}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-pass)] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-3" aria-label="Cvičení a schéma">
          <Panel title="Cvičení" alwaysOpenOnDesktop open={listOpen} onToggle={setListOpen}>
            <ExerciseList
              exercises={EXERCISES}
              currentId={exercise.id}
              solved={solved}
              onSelect={select}
            />
          </Panel>
          <Panel title="Schéma databáze" lazy>
            <SchemaPanel loadPreview={loadPreview} engineReady={engine === "ready"} />
          </Panel>
        </aside>

        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="exercise-title">
          <header>
            <p className="font-mono text-xs text-[var(--color-text-muted)]">
              Cvičení {exercise.order}/{total} · {KIND_LABEL[exercise.kind]} ·{" "}
              <span data-testid="exercise-difficulty">{DIFFICULTY_LABEL[exercise.difficulty]}</span>
              {isSolved ? <span className="text-[var(--color-pass)]"> · ✔ vyřešeno</span> : null}
            </p>
            <h2
              id="exercise-title"
              className="text-xl font-bold text-[var(--color-text-primary)]"
              data-testid="exercise-title"
            >
              {exercise.title}
            </h2>
            <p className="font-mono text-xs text-[var(--color-text-secondary)]">
              {exercise.concept}
            </p>
          </header>

          <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--color-text-primary)]">
            {exercise.task}
          </p>

          {exercise.kind === "read" ? (
            <ReadExercise
              exercise={exercise}
              selected={session.selectedOption}
              onSelect={(option) =>
                patch(exercise.id, { selectedOption: option, readFeedback: null })
              }
              onCheck={checkReadAnswer}
              disabled={false}
            />
          ) : (
            <>
              {aiReview ? (
                <VerdictStep
                  choice={session.choice}
                  decided={verdictDone}
                  wrongChoice={session.choice !== null && !session.verdictOk && !isSolved}
                  expected={exercise.reviewVerdict ?? "incorrect"}
                  onChoose={chooseVerdict}
                />
              ) : null}

              <div className="flex flex-col gap-3">
                <SqlEditor
                  value={session.sql}
                  onChange={(sql) => patch(exercise.id, { sql })}
                  onRun={onRun}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onRun}
                    disabled={running || engine !== "ready"}
                    aria-keyshortcuts="Control+Enter"
                    className="rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-60"
                  >
                    {engine === "loading" ? "Načítám engine…" : running ? "Běží…" : "▶ Spustit"}
                  </button>
                  <span className="hidden text-xs text-[var(--color-text-muted)] sm:inline">
                    Ctrl+Enter
                  </span>
                  <button type="button" onClick={restoreQuery} className={secondaryButton}>
                    Vrátit dotaz
                  </button>
                  <button
                    type="button"
                    onClick={() => void resetDatabase()}
                    className={secondaryButton}
                  >
                    {engine === "failed" ? "Načíst engine znovu" : "Obnovit databázi"}
                  </button>
                  <button
                    type="button"
                    onClick={nextHint}
                    disabled={hintsOpened >= 3}
                    className={secondaryButton}
                    data-testid="hint-button"
                  >
                    Nápověda {Math.min(hintsOpened + 1, 3)}/3
                  </button>
                </div>
              </div>

              <p
                role="status"
                aria-live="polite"
                className="min-h-4 text-xs text-[var(--color-text-secondary)]"
                data-testid="sql-notice"
              >
                {notice}
              </p>

              {engine === "loading" ? (
                <div
                  className="h-24 animate-pulse rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] motion-reduce:animate-none"
                  data-testid="sql-skeleton"
                  role="status"
                  aria-label="Načítám SQL engine"
                />
              ) : null}
              {engine === "failed" ? (
                <p
                  data-testid="sql-message"
                  data-status="unavailable"
                  className="rounded-md border border-[var(--color-fail)] p-3 text-sm text-[var(--color-fail)]"
                >
                  SQL engine se nepodařilo načíst. Zkus tlačítko Načíst engine znovu.
                </p>
              ) : null}

              {session.outcome ? <RunResult outcome={session.outcome} /> : null}
              {session.ungraded ? (
                <p
                  className="text-xs text-[var(--color-text-secondary)]"
                  data-testid="sql-ungraded"
                >
                  Dotaz proběhl. Hodnotit se začne, až rozhodneš v kroku 1, jestli je dotaz od AI
                  správně.
                </p>
              ) : null}
            </>
          )}

          <div aria-live="polite" className="flex flex-col gap-3">
            {evaluation && verdictClass ? (
              <Feedback
                verdict={verdictClass}
                checks={evaluation.checks}
                explanation={exercise.explanation}
              />
            ) : null}
            {exercise.kind === "read" && session.readFeedback ? (
              <div
                data-testid="sql-feedback"
                data-verdict={session.readFeedback.passed ? "success" : "fail"}
                className={`rounded-md border bg-[var(--color-bg-surface)] p-3 text-sm ${
                  session.readFeedback.passed
                    ? "border-[var(--color-pass)]"
                    : "border-[var(--color-fail)]"
                }`}
              >
                <p
                  className={`font-semibold ${
                    session.readFeedback.passed
                      ? "text-[var(--color-pass)]"
                      : "text-[var(--color-fail)]"
                  }`}
                >
                  {session.readFeedback.passed ? "✔ Správně" : "✖ Zatím ne"}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-primary)]">
                  {session.readFeedback.message}
                </p>
                {session.readFeedback.passed ? (
                  <p className="mt-3 border-t border-[var(--color-border)] pt-3 whitespace-pre-line text-[var(--color-text-primary)]">
                    {exercise.explanation}
                  </p>
                ) : null}
              </div>
            ) : null}
            {readSolvedMessage && !session.readFeedback ? (
              <p className="text-xs text-[var(--color-pass)]">✔ Toto cvičení už máš vyřešené.</p>
            ) : null}
          </div>

          {hintsOpened > 0 ? (
            <section aria-label="Nápovědy" data-testid="hints">
              <h3 className="mb-1 text-xs font-semibold text-[var(--color-text-primary)]">
                Nápovědy
              </h3>
              <ol className="list-decimal pl-5 text-sm text-[var(--color-text-secondary)]">
                {exercise.hints.slice(0, hintsOpened).map((hint) => (
                  <li key={hint}>{hint}</li>
                ))}
              </ol>
            </section>
          ) : null}

          {exercise.kind !== "read" ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!referenceUnlocked}
                  onClick={() => patch(exercise.id, { showReference: !session.showReference })}
                  aria-expanded={session.showReference}
                  className={secondaryButton}
                  data-testid="reference-button"
                >
                  {session.showReference ? "Skrýt referenční řešení" : "Zobrazit referenční řešení"}
                </button>
                {!referenceUnlocked ? (
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Dostupné po vyřešení nebo po 3. nápovědě.
                  </span>
                ) : null}
              </div>
              {referenceUnlocked && session.showReference ? (
                <pre
                  className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 font-mono text-xs text-[var(--color-text-primary)]"
                  tabIndex={0}
                  aria-label="Referenční řešení"
                  data-testid="reference-query"
                >
                  {exercise.referenceQuery}
                </pre>
              ) : null}
            </div>
          ) : null}

          <nav
            aria-label="Navigace mezi cvičeními"
            className="flex justify-between border-t border-[var(--color-border)] pt-4"
          >
            <button
              type="button"
              className={secondaryButton}
              disabled={index === 0}
              onClick={() => select(EXERCISES[index - 1].id)}
            >
              ← Předchozí
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={index === total - 1}
              onClick={() => select(EXERCISES[index + 1].id)}
            >
              Další →
            </button>
          </nav>
        </section>
      </div>
    </div>
  );
}
