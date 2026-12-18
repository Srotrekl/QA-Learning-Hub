import type { Messages } from "./en";

export const cs: Messages = {
  nav: {
    about: "O mně",
    github: "GitHub",
    labs: "Labs",
  },
  labs: {
    heading: "Labs: procvičování",
    note: "Hodnocení podle pevných pravidel, bez AI.",
    sqlTitle: "SQL Lab",
    sqlDescription:
      "14 cvičení na smyšlených bankovních datech. Dotazy běží v prohlížeči, bez serveru.",
    sqlMeta: "SQL · prakticky",
    bugTitle: "Bug Hunt",
    bugDescription: "Najdi záměrné chyby ve formuláři bankovního převodu a napiš bug report.",
    bugMeta: "Bug reporting · prakticky",
    testTitle: "Test Design Lab",
    testDescription:
      "5 cvičení na třídy ekvivalence, hraniční hodnoty, rozhodovací tabulku a stavové přechody. Vyhodnocuje se pokrytí tvých případů.",
    testMeta: "Návrh testů · prakticky",
  },
  hero: {
    badge: "✓ hledám práci",
    title: "QA Tester",
    subtitle:
      "Playwright · API testování · CI/CD · bezpečnost AI/LLM. Každé téma níže je interaktivní: vysvětlení, živý kód a kvíz.",
    browseTopics: "Procházet témata ↓",
    githubCv: "GitHub / CV →",
  },
  topics: {
    heading: (count: number) => `Témata: ${count} dostupných`,
  },
  tabs: {
    explanation: "Vysvětlení",
    code: "Kód",
    tryIt: "Vyzkoušej",
    quiz: "Kvíz",
    ariaLabel: "Sekce tématu",
  },
  code: {
    copy: "kopírovat",
    copied: "✓ zkopírováno",
    noExamples: "Žádné ukázky kódu pro toto téma.",
    noRunnable: "Žádné spustitelné příklady pro toto téma.",
  },
  quiz: {
    noQuiz: "Pro toto téma zatím není kvíz.",
    progress: (current: number, total: number) => `${current} / ${total}`,
    correct: "✓ Správně",
    incorrect: "✗ Špatně",
    next: "Další →",
    seeResults: "Zobrazit výsledky →",
    tryAgain: "Zkusit znovu",
    allCorrect: "Vše správně. Výborně.",
    noneCorrect: "Žádná správná odpověď. Zkus to znovu.",
    toReview: (n: number) => `${n} k procvičení.`,
  },
  whyItMatters: "Proč je to důležité",
  viewRelatedRepo: "Zobrazit repozitář →",
  footer: {
    name: "Štěpán Rotrekl · QA Tester",
    build: "build: passing",
  },
  notFound: {
    label: "test: FAILED",
    message: "Tato stránka neexistuje. Očekáváno: platná adresa. Získáno: nic.",
    back: "← Zpět na témata",
  },
  about: {
    backToTopics: "← témata",
  },
  breadcrumb: {
    topics: "← témata",
  },
};
