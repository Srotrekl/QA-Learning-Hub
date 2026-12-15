"use client";

import { useId, useState } from "react";
import { Panel } from "@/components/labs/sql/Panel";
import { SPEC_RULES, START_BALANCE } from "@/lib/labs/bughunt/rules";
import {
  ALL_BUGS,
  formatKc,
  submitTransfer,
  type FieldErrors,
  type TransferResult,
} from "@/lib/labs/bughunt/submit";

const inputClass =
  "w-full rounded-md border bg-[var(--color-bg-base)] px-3 py-2 font-mono text-sm text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

type Props = { onSubmitted?: () => void };

/**
 * The application under test: a bank transfer form with deliberate bugs (lib/labs/bughunt).
 * Everything runs in this component's state; nothing is sent anywhere.
 */
export function BankTransferApp({ onSubmitted }: Props) {
  const id = useId();
  const [balance, setBalance] = useState(START_BALANCE);
  const [account, setAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmation, setConfirmation] = useState<TransferResult["confirmation"]>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = submitTransfer({ account, amount, message }, balance, ALL_BUGS);
    setErrors(result.errors);
    setConfirmation(result.confirmation);
    if (result.ok) {
      setBalance(result.balanceAfter);
      setAccount("");
      setAmount("");
      setMessage("");
    }
    onSubmitted?.();
  }

  function reset() {
    setBalance(START_BALANCE);
    setAccount("");
    setAmount("");
    setMessage("");
    setErrors({});
    setConfirmation(null);
  }

  const field = (
    name: "account" | "amount" | "message",
    label: string,
    value: string,
    set: (value: string) => void,
    hint?: string
  ) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${name}`} className="text-sm text-[var(--color-text-primary)]">
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        value={value}
        onChange={(event) => set(event.target.value)}
        maxLength={200}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
        className={`${inputClass} ${errors[name] ? "border-[var(--color-fail)]" : "border-[var(--color-border)]"}`}
        data-testid={`app-${name}`}
      />
      {hint ? <span className="text-xs text-[var(--color-text-muted)]">{hint}</span> : null}
      {errors[name] ? (
        <p
          id={`${id}-${name}-error`}
          role="alert"
          className="text-xs text-[var(--color-fail)]"
          data-testid={`app-${name}-error`}
        >
          {errors[name]}
        </p>
      ) : null}
    </div>
  );

  return (
    <section
      aria-label="Testovaná aplikace: převod peněz"
      className="flex flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4"
      data-testid="bank-app"
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--color-text-primary)]">
            Banka: převod peněz
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Testovaná aplikace (fiktivní, obsahuje záměrné chyby)
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 font-mono text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        >
          Obnovit aplikaci
        </button>
      </header>

      <Panel title="Zadání formuláře">
        <div className="flex flex-col gap-2 text-xs" data-testid="spec">
          <dl className="flex flex-col gap-2">
            {SPEC_RULES.map((rule) => (
              <div key={rule.field}>
                <dt className="font-semibold text-[var(--color-text-primary)]">{rule.field}</dt>
                <dd className="text-[var(--color-text-secondary)]">{rule.rule}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[var(--color-text-muted)]">
            Chyba je jen to, co se od tohoto zadání odchyluje. Čísla účtů a kódy bank jsou smyšlené.
          </p>
        </div>
      </Panel>

      <p className="text-sm text-[var(--color-text-secondary)]">
        Zůstatek:{" "}
        <strong className="font-mono text-[var(--color-text-primary)]" data-testid="balance">
          {formatKc(balance)}
        </strong>
      </p>

      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {field("account", "Účet příjemce", account, setAccount, "Například 1234567890/0800")}
        {field("amount", "Částka (Kč)", amount, setAmount)}
        {field("message", "Zpráva pro příjemce", message, setMessage, "Nepovinné")}
        <div>
          <button
            type="submit"
            className="rounded-md bg-[var(--color-accent)] px-4 py-2 font-mono text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          >
            Odeslat převod
          </button>
        </div>
      </form>

      <div role="status" aria-live="polite">
        {confirmation ? (
          <div
            className="rounded-md border border-[var(--color-pass)] p-3 text-sm"
            data-testid="app-confirmation"
          >
            <p className="font-semibold text-[var(--color-pass)]">✔ Převod odeslán</p>
            <dl className="mt-1 text-[var(--color-text-primary)]">
              <div className="flex gap-2">
                <dt className="text-[var(--color-text-secondary)]">Příjemce:</dt>
                <dd data-testid="conf-account">{confirmation.account}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-[var(--color-text-secondary)]">Částka:</dt>
                <dd data-testid="conf-amount">{confirmation.amount}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-[var(--color-text-secondary)]">Zpráva:</dt>
                <dd data-testid="conf-message">{confirmation.message}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </section>
  );
}
