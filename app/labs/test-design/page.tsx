import type { Metadata } from "next";
import Link from "next/link";
import { TestDesign } from "@/components/labs/testdesign/TestDesign";

export const metadata: Metadata = {
  title: "Test Design Lab",
  description:
    "Navrhuj testovací případy technikami ekvivalenčních tříd, hraničních hodnot, rozhodovací tabulky a stavových přechodů. Pokrytí se počítá, ne porovnává s tabulkou.",
};

export default function TestDesignPage() {
  return (
    <div className="py-4">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-text-primary)]">Test Design Lab</h1>
      <p className="mb-4 max-w-2xl text-sm text-[var(--color-text-secondary)]">
        Pět cvičení na techniky návrhu testů. Zapiš si vlastní testovací případy a očekávané
        výsledky. Aplikace spočítá, jaké třídy, hranice, kombinace nebo přechody tvoje případy
        pokrývají, a vysvětlí, co chybí.
      </p>
      <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
        Teorie k technikám je v tématu{" "}
        <Link
          href="/topics/test-design"
          className="text-[var(--color-accent)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        >
          Test Design Techniques
        </Link>
        .
      </p>
      <TestDesign />
    </div>
  );
}
