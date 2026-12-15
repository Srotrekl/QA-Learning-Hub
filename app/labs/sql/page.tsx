import type { Metadata } from "next";
import { SqlLab } from "@/components/labs/sql/SqlLab";

export const metadata: Metadata = {
  title: "SQL Lab",
  description:
    "Procvičování SQL na smyšlených bankovních datech. Dotazy běží v prohlížeči, bez serveru.",
};

export default function SqlLabPage() {
  return (
    <div className="py-4">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-text-primary)]">SQL Lab</h1>
      <SqlLab />
    </div>
  );
}
