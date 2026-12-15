"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";

/** Entry point to the interactive labs on the home page. */
export function LabsSection() {
  const t = useT();
  return (
    <section id="labs" aria-labelledby="labs-heading" className="mt-12">
      <h2
        id="labs-heading"
        className="mb-6 font-mono text-xs font-semibold tracking-widest text-[var(--color-text-muted)] uppercase"
      >
        {t.labs.heading}
      </h2>
      <Link
        href="/labs/sql"
        className="group flex max-w-md flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5 transition-colors hover:border-[var(--color-accent)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
      >
        <span className="font-mono text-xs text-[var(--color-accent)]">{t.labs.sqlMeta}</span>
        <span className="text-base font-semibold text-[var(--color-text-primary)]">
          {t.labs.sqlTitle}
        </span>
        <span className="text-sm text-[var(--color-text-secondary)]">{t.labs.sqlDescription}</span>
      </Link>
    </section>
  );
}
