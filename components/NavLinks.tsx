"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";

export function NavLinks() {
  const t = useT();
  return (
    <>
      <Link
        href="/labs/sql"
        className="rounded-sm text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
      >
        {t.nav.labs}
      </Link>
      <a
        href="/about"
        className="rounded-sm text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
      >
        {t.nav.about}
      </a>
      <a
        href="https://github.com/Srotrekl/QA-Learning-Hub"
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-sm text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
      >
        {t.nav.github}
      </a>
    </>
  );
}
