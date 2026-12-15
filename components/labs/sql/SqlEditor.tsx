"use client";

import dynamic from "next/dynamic";
import { useMediaQuery } from "@/lib/useMediaQuery";

const CodeMirrorEditor = dynamic(() => import("./CodeMirrorEditor"), {
  ssr: false,
  loading: () => (
    <div
      className="h-40 animate-pulse rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] motion-reduce:animate-none"
      aria-hidden="true"
    />
  ),
});

type Props = {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  readOnly?: boolean;
};

const LABEL = "SQL dotaz";
const INPUT_ID = "sql-input";

/**
 * Desktop (>= 1024 px): CodeMirror 6 with SQL highlighting, loaded on demand.
 * Mobile: a plain textarea (simpler, better with on-screen keyboards, no extra download).
 */
export function SqlEditor({ value, onChange, onRun, readOnly }: Props) {
  const desktop = useMediaQuery("(min-width: 1024px)");

  if (desktop) {
    return (
      <CodeMirrorEditor
        value={value}
        onChange={onChange}
        onRun={onRun}
        inputId={INPUT_ID}
        label={LABEL}
        readOnly={readOnly}
      />
    );
  }
  return (
    <textarea
      id={INPUT_ID}
      aria-label={LABEL}
      value={value}
      readOnly={readOnly}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          onRun();
        }
      }}
      spellCheck={false}
      rows={7}
      className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 font-mono text-sm text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
    />
  );
}
