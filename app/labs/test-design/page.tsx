import type { Metadata } from "next";
import { TestDesign } from "@/components/labs/testdesign/TestDesign";

export const metadata: Metadata = {
  title: "Test Design",
  description:
    "Navrhuj testovací případy technikami ekvivalenčních tříd, hraničních hodnot, rozhodovací tabulky a stavových přechodů. Pokrytí se počítá, ne porovnává s tabulkou.",
};

export default function TestDesignPage() {
  return (
    <div className="py-4">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-text-primary)]">Test Design</h1>
      <p className="mb-4 max-w-2xl text-sm text-[var(--color-text-secondary)]">
        Pět cvičení na techniky návrhu testů. Zapiš si vlastní testovací případy a očekávané
        výsledky. Aplikace spočítá, jaké třídy, hranice, kombinace nebo přechody tvoje případy
        pokrývají, a vysvětlí, co chybí.
      </p>
      <TestDesign />
    </div>
  );
}
