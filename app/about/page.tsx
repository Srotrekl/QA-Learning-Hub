import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "Štěpán Rotrekl — QA Tester learning test automation (Playwright, API testing, CI/CD) and AI/LLM security testing.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--color-text-primary)]">About</h1>

      <div className="flex flex-col gap-6 text-sm leading-relaxed text-[var(--color-text-secondary)]">
        <p>
          I&apos;m Štěpán Rotrekl, a QA tester with almost three years of experience testing
          automotive ECU software, mostly manually. I am moving into software testing and teaching
          myself Playwright, pytest, REST API testing, and GitHub Actions CI/CD. The automation work
          shown here is self-study, not commercial experience.
        </p>
        <p>
          I am also learning to test{" "}
          <span className="light:text-purple-700 text-purple-400">AI and LLM systems</span> for
          security problems — prompt injection, PII leakage, jailbreaks.
        </p>

        <div className="flex flex-col gap-2 pt-2">
          <a
            href="https://github.com/Srotrekl/QA-Learning-Hub"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-xs text-[var(--color-accent)] hover:underline"
          >
            github.com/Srotrekl/QA-Learning-Hub →
          </a>
        </div>
      </div>
    </div>
  );
}
