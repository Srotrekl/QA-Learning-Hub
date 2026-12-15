import type { Metadata } from "next";
import { BugHunt } from "@/components/labs/bughunt/BugHunt";

export const metadata: Metadata = {
  title: "Bug Hunt",
  description:
    "Najdi záměrné chyby ve formuláři bankovního převodu a napiš o nich bug report. Hodnocení je deterministické, bez AI.",
};

export default function BugHuntPage() {
  return (
    <div className="py-4">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-text-primary)]">Bug Hunt</h1>
      <p className="mb-4 max-w-2xl text-sm text-[var(--color-text-secondary)]">
        Formulář převodu peněz obsahuje záměrné chyby. Porovnej jeho chování se zadáním, najdi
        odchylky a napiš o nich bug report. Kolik chyb je schovaných, říká pruh postupu, ne kde
        jsou.
      </p>
      <BugHunt />
    </div>
  );
}
