import type { Metadata } from "next";
import { LabCards } from "@/components/LabsSection";

export const metadata: Metadata = {
  title: "Labs",
  description: "Interaktivní cvičení: SQL Lab, Bug Hunt a Test Design.",
};

export default function LabsPage() {
  return (
    <div className="py-4">
      <h1 className="mb-6 text-2xl font-bold text-[var(--color-text-primary)]">Labs</h1>
      <LabCards />
    </div>
  );
}
