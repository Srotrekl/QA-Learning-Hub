"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";

const cardClass =
  "group flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5 transition-colors hover:border-[var(--color-accent)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

/** The interactive labs as cards. Used on the home page and on /labs. */
export function LabCards() {
  const t = useT();
  const labs = [
    {
      href: "/labs/sql",
      meta: t.labs.sqlMeta,
      title: t.labs.sqlTitle,
      text: t.labs.sqlDescription,
    },
    {
      href: "/labs/bug-hunt",
      meta: t.labs.bugMeta,
      title: t.labs.bugTitle,
      text: t.labs.bugDescription,
    },
    {
      href: "/labs/test-design",
      meta: t.labs.testMeta,
      title: t.labs.testTitle,
      text: t.labs.testDescription,
    },
  ];
  return (
    <>
      <p className="mb-4 text-sm text-[var(--color-text-secondary)]" data-testid="labs-note">
        {t.labs.note}
      </p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {labs.map((lab) => (
          <Link key={lab.href} href={lab.href} className={cardClass}>
            <span className="font-mono text-xs text-[var(--color-accent)]">{lab.meta}</span>
            <span className="text-base font-semibold text-[var(--color-text-primary)]">
              {lab.title}
            </span>
            <span className="text-sm text-[var(--color-text-secondary)]">{lab.text}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

/** Entry point to the interactive labs on the home page. */
export function LabsSection() {
  const t = useT();
  return (
    <section id="labs" aria-labelledby="labs-heading" className="mt-2">
      <h2
        id="labs-heading"
        className="mb-2 font-mono text-xs font-semibold tracking-widest text-[var(--color-text-muted)] uppercase"
      >
        {t.labs.heading}
      </h2>
      <LabCards />
    </section>
  );
}
