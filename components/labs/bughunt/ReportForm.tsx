"use client";

import { useId, useState } from "react";
import {
  AREA_LABEL,
  AREAS,
  BEHAVIOR_LABEL,
  BEHAVIORS,
  PRIORITIES,
  PRIORITY_LABEL,
  SEVERITIES,
  SEVERITY_LABEL,
  type Bug,
} from "@/lib/labs/bughunt/bugs";
import { evaluateReport, matchReport, type Evaluation } from "@/lib/labs/bughunt/evaluate";
import {
  LIMITS,
  reportDraftSchema,
  type ReportDraft,
  type StoredReport,
} from "@/lib/labs/bughunt/report";
import type { BugId } from "@/lib/labs/bughunt/submit";
import { ReportFeedback } from "./ReportFeedback";

const control =
  "w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg-base)] px-3 py-2 text-sm text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

type Fields = {
  title: string;
  environment: string;
  preconditions: string;
  area: string;
  behavior: string;
  account: string;
  amount: string;
  message: string;
  steps: string;
  expected: string;
  actual: string;
  severity: string;
  priority: string;
};

const EMPTY: Fields = {
  title: "",
  environment: "",
  preconditions: "",
  area: "",
  behavior: "",
  account: "",
  amount: "",
  message: "",
  steps: "",
  expected: "",
  actual: "",
  severity: "",
  priority: "",
};

type Props = {
  found: ReadonlySet<BugId>;
  /** Stores the report; returns a problem text when a storage limit blocks it. */
  onSave: (report: StoredReport) => string | null;
};

function newId(): string {
  return `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** The structured bug report form and the evaluation that follows submitting it. */
export function ReportForm({ found, onSave }: Props) {
  const uid = useId();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [problems, setProblems] = useState<string[]>([]);
  const [choice, setChoice] = useState<{
    draft: ReportDraft;
    candidates: Bug[];
    picked: BugId | "";
  } | null>(null);
  const [result, setResult] = useState<{
    evaluation: Evaluation;
    saveProblem: string | null;
  } | null>(null);

  const set =
    (name: keyof Fields) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setFields((previous) => ({ ...previous, [name]: event.target.value }));

  function finalize(draft: ReportDraft, chosen?: BugId) {
    const evaluation = evaluateReport(draft, { chosenBugId: chosen, found });
    const stored: StoredReport = {
      ...draft,
      id: newId(),
      createdAt: new Date().toISOString().slice(0, 10),
      result: {
        status: evaluation.status,
        bugId: evaluation.bug?.id ?? null,
        score: evaluation.score,
        duplicate: evaluation.duplicate,
      },
    };
    const reason = onSave(stored);
    setChoice(null);
    setResult({
      evaluation,
      saveProblem: reason
        ? reason === "too-many-reports"
          ? "Report se neuložil: máš uloženo maximum 30 reportů."
          : "Report se neuložil: překročil by limit velikosti uložených dat."
        : null,
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setResult(null);
    const missing: string[] = [];
    if (!fields.area) missing.push("Vyber oblast.");
    if (!fields.behavior) missing.push("Vyber typ chování.");
    if (!fields.severity) missing.push("Vyber závažnost.");
    if (!fields.priority) missing.push("Vyber prioritu.");
    const parsed = reportDraftSchema.safeParse({
      title: fields.title,
      environment: fields.environment,
      preconditions: fields.preconditions,
      area: fields.area,
      behavior: fields.behavior,
      input: { account: fields.account, amount: fields.amount, message: fields.message },
      steps: fields.steps,
      expected: fields.expected,
      actual: fields.actual,
      severity: fields.severity,
      priority: fields.priority,
    });
    if (!parsed.success && missing.length === 0)
      missing.push("Některé pole je delší, než je povoleno.");
    setProblems(missing);
    if (!parsed.success) return;

    const outcome = matchReport(parsed.data);
    if (outcome.kind === "ambiguous") {
      setChoice({ draft: parsed.data, candidates: outcome.candidates, picked: "" });
      return;
    }
    finalize(parsed.data);
  }

  const text = (name: keyof Fields, label: string, max: number, hint?: string) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${uid}-${name}`} className="text-sm text-[var(--color-text-primary)]">
        {label}
      </label>
      <input
        id={`${uid}-${name}`}
        value={fields[name]}
        onChange={set(name)}
        maxLength={max}
        autoComplete="off"
        className={control}
        data-testid={`report-${name}`}
      />
      {hint ? <span className="text-xs text-[var(--color-text-muted)]">{hint}</span> : null}
    </div>
  );

  const area = (name: keyof Fields, label: string, max: number, rows: number, hint?: string) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${uid}-${name}`} className="text-sm text-[var(--color-text-primary)]">
        {label}
      </label>
      <textarea
        id={`${uid}-${name}`}
        value={fields[name]}
        onChange={set(name)}
        maxLength={max}
        rows={rows}
        className={`${control} font-sans`}
        data-testid={`report-${name}`}
      />
      {hint ? <span className="text-xs text-[var(--color-text-muted)]">{hint}</span> : null}
    </div>
  );

  const select = (
    name: keyof Fields,
    label: string,
    options: readonly string[],
    labels: Record<string, string>
  ) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${uid}-${name}`} className="text-sm text-[var(--color-text-primary)]">
        {label}
      </label>
      <select
        id={`${uid}-${name}`}
        value={fields[name]}
        onChange={set(name)}
        className={control}
        data-testid={`report-${name}`}
      >
        <option value="">Vyber…</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <section
      aria-labelledby={`${uid}-heading`}
      className="flex flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4"
    >
      <h2 id={`${uid}-heading`} className="text-base font-bold text-[var(--color-text-primary)]">
        Nový bug report
      </h2>
      <p className="text-xs text-[var(--color-text-secondary)]" data-testid="rubric-note">
        Hodnocení kontroluje strukturu a úplnost reportu (jestli je vyplněno, co má být), ne to,
        jestli je popis věcně dobrý. Nehodnotí ho člověk ani AI, jen pevná pravidla. Seznam chyb i
        pravidla jsou v prohlížeči čitelné, je to cvičení, ne zkouška.
      </p>

      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {text("title", "Název", LIMITS.title)}
        {text("environment", "Prostředí", LIMITS.environment, "Prohlížeč a zařízení")}
        {text("preconditions", "Předpoklady", LIMITS.preconditions)}

        <fieldset className="flex flex-col gap-3 rounded-md border border-[var(--color-border)] p-3">
          <legend className="px-1 text-sm font-semibold text-[var(--color-text-primary)]">
            Kde a s čím se chyba projeví
          </legend>
          {select("area", "Oblast", AREAS, AREA_LABEL)}
          {select("behavior", "Typ chování", BEHAVIORS, BEHAVIOR_LABEL)}
          <div className="grid gap-3 sm:grid-cols-1">
            {text("account", "Zadaný účet", LIMITS.inputAccount, "Přesně tak, jak jsi ho zadal(a)")}
            {text("amount", "Zadaná částka", LIMITS.inputAmount)}
            {text("message", "Zadaná zpráva", LIMITS.inputMessage)}
          </div>
        </fieldset>

        {area(
          "steps",
          "Kroky k reprodukci",
          LIMITS.steps,
          5,
          "Každý krok na vlastní řádek, očísluj je"
        )}
        {area("expected", "Očekávaný výsledek", LIMITS.expected, 3)}
        {area("actual", "Skutečný výsledek", LIMITS.actual, 3)}

        <div className="grid gap-3 sm:grid-cols-2">
          {select("severity", "Závažnost", SEVERITIES, SEVERITY_LABEL)}
          {select("priority", "Priorita", PRIORITIES, PRIORITY_LABEL)}
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          Závažnost říká, jak moc chyba škodí. Priorita říká, jak rychle ji má byznys opravit.
          Nejsou totéž.
        </p>

        {problems.length > 0 ? (
          <ul
            role="alert"
            className="text-xs text-[var(--color-fail)]"
            data-testid="report-problems"
          >
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          >
            Odeslat report
          </button>
          <button
            type="button"
            onClick={() => {
              setFields(EMPTY);
              setProblems([]);
              setResult(null);
              setChoice(null);
            }}
            className="rounded-md border border-[var(--color-border)] px-3 py-2 font-mono text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          >
            Vyčistit formulář
          </button>
        </div>
      </form>

      {choice ? (
        <fieldset
          className="rounded-md border border-[var(--color-accent)] p-3"
          data-testid="report-choice"
        >
          <legend className="px-1 text-sm font-semibold text-[var(--color-text-primary)]">
            Kterou z těchto situací myslíš?
          </legend>
          <p className="mb-2 text-xs text-[var(--color-text-secondary)]">
            Tvůj vstup a výběr sedí na víc situací. Vyber tu, o které je report.
          </p>
          <div className="flex flex-col gap-2">
            {choice.candidates.map((candidate) => (
              <label
                key={candidate.id}
                className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-primary)]"
              >
                <input
                  type="radio"
                  name={`${uid}-choice`}
                  checked={choice.picked === candidate.id}
                  onChange={() => setChoice({ ...choice, picked: candidate.id })}
                  className="accent-[var(--color-accent)]"
                />
                {candidate.neutral}
              </label>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={choice.picked === ""}
              onClick={() => choice.picked && finalize(choice.draft, choice.picked)}
              className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50"
            >
              Potvrdit výběr
            </button>
            <button
              type="button"
              onClick={() => setChoice(null)}
              className="rounded-md border border-[var(--color-border)] px-3 py-1.5 font-mono text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              Zrušit
            </button>
          </div>
        </fieldset>
      ) : null}

      <div aria-live="polite">
        {result ? (
          <ReportFeedback evaluation={result.evaluation} saveProblem={result.saveProblem} />
        ) : null}
      </div>
    </section>
  );
}
