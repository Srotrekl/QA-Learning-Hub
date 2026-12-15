"use client";

import { STATE_LABEL } from "@/lib/labs/testdesign/analyze";
import {
  MAX_CASES,
  MAX_INPUT_LENGTH,
  PAYMENT_STATES,
  type ExerciseKind,
  type PaymentState,
  type TestCase,
} from "@/lib/labs/testdesign/schemas";

const control =
  "rounded-md border border-[var(--color-border)] bg-[var(--color-bg-base)] px-2 py-1.5 text-sm text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

const buttonSecondary =
  "rounded-md border border-[var(--color-border)] px-3 py-1.5 font-mono text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-50";

export function emptyCase(kind: ExerciseKind): TestCase {
  if (kind === "value") return { kind, input: "", expected: "" };
  if (kind === "table") {
    return { kind, member: false, bigOrder: false, coupon: false, expected: "" };
  }
  return { kind, from: "created", to: "authorized", expected: "" };
}

type Props = {
  kind: ExerciseKind;
  cases: TestCase[];
  onChange: (cases: TestCase[]) => void;
  /** What the first column holds, for value exercises. */
  inputLabel: string;
};

function VerdictSelect({
  value,
  label,
  onChange,
}: {
  value: "" | "valid" | "invalid";
  label: string;
  onChange: (value: "" | "valid" | "invalid") => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as "" | "valid" | "invalid")}
      className={control}
    >
      <option value="">— vyber —</option>
      <option value="valid">Platné (přijmout)</option>
      <option value="invalid">Neplatné (odmítnout)</option>
    </select>
  );
}

/** Editable list of the learner's test cases. All values are plain text and length-limited. */
export function CaseEditor({ kind, cases, onChange, inputLabel }: Props) {
  const update = (index: number, next: TestCase) =>
    onChange(cases.map((item, i) => (i === index ? next : item)));
  const remove = (index: number) => onChange(cases.filter((_, i) => i !== index));
  const full = cases.length >= MAX_CASES;

  return (
    <div className="flex flex-col gap-3">
      {cases.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)]" data-testid="no-cases">
          Zatím žádný případ. Přidej první a vyber, co od něj očekáváš.
        </p>
      ) : (
        <ol className="flex flex-col gap-2" data-testid="case-list">
          {cases.map((item, index) => {
            const n = index + 1;
            return (
              <li
                key={index}
                className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--color-border)] p-2"
              >
                <span className="w-6 font-mono text-xs text-[var(--color-text-muted)]">{n}.</span>
                {item.kind === "value" && (
                  <>
                    <input
                      type="text"
                      aria-label={`${inputLabel}, případ ${n}`}
                      placeholder={`${inputLabel} (prázdné = prázdné pole)`}
                      maxLength={MAX_INPUT_LENGTH}
                      autoComplete="off"
                      value={item.input}
                      onChange={(event) => update(index, { ...item, input: event.target.value })}
                      className={`${control} min-w-0 flex-1 basis-40`}
                    />
                    <VerdictSelect
                      value={item.expected}
                      label={`Očekávaný výsledek, případ ${n}`}
                      onChange={(expected) => update(index, { ...item, expected })}
                    />
                  </>
                )}
                {item.kind === "table" && (
                  <>
                    {(
                      [
                        ["member", "Člen klubu"],
                        ["bigOrder", "Objednávka ≥ 1 000 Kč"],
                        ["coupon", "Kupón"],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-1.5 text-sm text-[var(--color-text-primary)]"
                      >
                        <input
                          type="checkbox"
                          checked={item[key]}
                          onChange={(event) =>
                            update(index, { ...item, [key]: event.target.checked })
                          }
                          className="accent-[var(--color-accent)]"
                        />
                        <span>
                          {label}
                          <span className="sr-only">, případ {n}</span>
                        </span>
                      </label>
                    ))}
                    <select
                      aria-label={`Očekávaná sleva, případ ${n}`}
                      value={item.expected}
                      onChange={(event) =>
                        update(index, {
                          ...item,
                          expected: event.target.value as typeof item.expected,
                        })
                      }
                      className={control}
                    >
                      <option value="">— sleva —</option>
                      {["0", "5", "10", "15", "20"].map((percent) => (
                        <option key={percent} value={percent}>
                          {percent} %
                        </option>
                      ))}
                    </select>
                  </>
                )}
                {item.kind === "transition" && (
                  <>
                    {(["from", "to"] as const).map((key) => (
                      <select
                        key={key}
                        aria-label={`${key === "from" ? "Ze stavu" : "Do stavu"}, případ ${n}`}
                        value={item[key]}
                        onChange={(event) =>
                          update(index, { ...item, [key]: event.target.value as PaymentState })
                        }
                        className={control}
                      >
                        {PAYMENT_STATES.map((state) => (
                          <option key={state} value={state}>
                            {key === "from" ? "ze: " : "do: "}
                            {STATE_LABEL[state]}
                          </option>
                        ))}
                      </select>
                    ))}
                    <VerdictSelect
                      value={item.expected}
                      label={`Očekávaný výsledek, případ ${n}`}
                      onChange={(expected) => update(index, { ...item, expected })}
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`Odebrat případ ${n}`}
                  className={`${buttonSecondary} ml-auto`}
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onChange([...cases, emptyCase(kind)])}
          disabled={full}
          className={buttonSecondary}
        >
          + Přidat případ
        </button>
        {full ? (
          <span className="text-xs text-[var(--color-text-muted)]" role="status">
            Maximum je {MAX_CASES} případů.
          </span>
        ) : null}
      </div>
    </div>
  );
}
