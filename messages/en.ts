export type Messages = {
  nav: { about: string; github: string; labs: string };
  labs: {
    heading: string;
    note: string;
    sqlTitle: string;
    sqlDescription: string;
    sqlMeta: string;
    bugTitle: string;
    bugDescription: string;
    bugMeta: string;
    testTitle: string;
    testDescription: string;
    testMeta: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    browseTopics: string;
    githubCv: string;
  };
  topics: { heading: (count: number) => string };
  tabs: {
    explanation: string;
    code: string;
    tryIt: string;
    quiz: string;
    ariaLabel: string;
  };
  code: {
    copy: string;
    copied: string;
    noExamples: string;
    noRunnable: string;
  };
  quiz: {
    noQuiz: string;
    progress: (current: number, total: number) => string;
    correct: string;
    incorrect: string;
    next: string;
    seeResults: string;
    tryAgain: string;
    allCorrect: string;
    noneCorrect: string;
    toReview: (n: number) => string;
  };
  whyItMatters: string;
  viewRelatedRepo: string;
  footer: { name: string; build: string };
  notFound: { label: string; message: string; back: string };
  about: { backToTopics: string };
  breadcrumb: { topics: string };
};

export const en: Messages = {
  nav: {
    about: "About",
    github: "GitHub",
    labs: "Labs",
  },
  labs: {
    heading: "Labs: practice",
    note: "Scoring uses fixed rules, no AI.",
    sqlTitle: "SQL Lab",
    sqlDescription:
      "14 exercises on fictional bank data. Queries run in your browser, no server. (Exercise text is in Czech.)",
    sqlMeta: "SQL · hands-on",
    bugTitle: "Bug Hunt",
    bugDescription:
      "Find deliberate bugs in a bank transfer form and write a bug report. (Exercise text is in Czech.)",
    bugMeta: "Bug reporting · hands-on",
    testTitle: "Test Design Lab",
    testDescription:
      "5 exercises on equivalence classes, boundary values, a decision table and state transitions. Scores the coverage of your cases. (Exercise text is in Czech.)",
    testMeta: "Test design · hands-on",
  },
  hero: {
    badge: "✓ available for hire",
    title: "QA Tester",
    subtitle:
      "Playwright · API testing · CI/CD · AI/LLM security — each topic below is interactive: explanation, live code, and a quiz.",
    browseTopics: "Browse topics ↓",
    githubCv: "GitHub / CV →",
  },
  topics: {
    heading: (count: number) => `Topics — ${count} available`,
  },
  tabs: {
    explanation: "Explanation",
    code: "Code",
    tryIt: "Try it",
    quiz: "Quiz",
    ariaLabel: "Topic sections",
  },
  code: {
    copy: "copy",
    copied: "✓ copied",
    noExamples: "No code examples for this topic.",
    noRunnable: "No runnable examples for this topic.",
  },
  quiz: {
    noQuiz: "No quiz for this topic yet.",
    progress: (current: number, total: number) => `${current} / ${total}`,
    correct: "✓ Correct",
    incorrect: "✗ Incorrect",
    next: "Next →",
    seeResults: "See results →",
    tryAgain: "Try again",
    allCorrect: "All correct — nice work.",
    noneCorrect: "No correct answers — give it another go.",
    toReview: (n: number) => `${n} to review.`,
  },
  whyItMatters: "Why it matters",
  viewRelatedRepo: "View related repo →",
  footer: {
    name: "Štěpán Rotrekl · QA Tester",
    build: "build: passing",
  },
  notFound: {
    label: "test: FAILED",
    message: "This page does not exist. Expected: a valid route. Got: nothing.",
    back: "← Back to topics",
  },
  about: {
    backToTopics: "← topics",
  },
  breadcrumb: {
    topics: "← topics",
  },
};
