"use client";

import { useId, useState } from "react";

type Props = {
  title: string;
  children: React.ReactNode;
  /** Desktop (>= 1024 px) always shows the content and hides the toggle. */
  alwaysOpenOnDesktop?: boolean;
  /** Children are mounted only after the first opening (lazy work such as DB previews). */
  lazy?: boolean;
  onToggle?: (open: boolean) => void;
  open?: boolean;
};

/** Collapsible panel: a disclosure button controlling a region. Keyboard and screen-reader friendly. */
export function Panel({
  title,
  children,
  alwaysOpenOnDesktop,
  lazy,
  onToggle,
  open: controlled,
}: Props) {
  const id = useId();
  const [internal, setInternal] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const open = controlled ?? internal;

  function toggle() {
    const next = !open;
    setInternal(next);
    if (next) setEverOpened(true);
    onToggle?.(next);
  }

  const mount = !lazy || everOpened || open;

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={id}
        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left font-mono text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
          alwaysOpenOnDesktop ? "lg:hidden" : ""
        }`}
      >
        <span>{title}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {alwaysOpenOnDesktop ? (
        <h2 className="hidden px-3 pt-3 font-mono text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase lg:block">
          {title}
        </h2>
      ) : null}
      <div
        id={id}
        className={`px-3 pt-1 pb-3 ${open ? "block" : "hidden"} ${
          alwaysOpenOnDesktop ? "lg:block" : ""
        }`}
      >
        {mount ? children : null}
      </div>
    </div>
  );
}
