import { getBug, PRIORITIES, SEVERITIES, type Area, type Bug } from "@/lib/labs/bughunt/bugs";
import type { ReportDraft, ReportResult } from "@/lib/labs/bughunt/report";
import { MAX_MESSAGE_LENGTH, START_BALANCE } from "@/lib/labs/bughunt/rules";
import { ALL_BUGS, submitTransfer, triggeredBugs, type BugId } from "@/lib/labs/bughunt/submit";

// Deterministic evaluation of a bug report (no AI). Two separate questions:
//  1. MATCH: did the report describe a real defect? Decided by running the entered input through
//     the buggy form logic: the input must trigger a bug, in the chosen area, with the chosen
//     behaviour type.
//  2. QUALITY: structure and completeness of the report, scored by a fixed rubric. It does NOT
//     judge whether the text is factually good, only whether the expected parts are there.

export const ACCEPT_THRESHOLD = 70;
export const UNMATCHED_CAP = 50;

export type MatchOutcome =
  | { kind: "matched"; bug: Bug }
  | { kind: "ambiguous"; candidates: Bug[] }
  /** The app behaves as the specification says in the chosen area: not a bug. */
  | { kind: "spec-behavior"; explanation: string }
  /** A deviation exists in the chosen area, but not of the chosen behaviour type. */
  | { kind: "wrong-behavior" }
  /** The form deviates from the specification with this input, but not where the learner looks. */
  | { kind: "other-area" };

export type Criterion = {
  id: string;
  label: string;
  points: number;
  max: number;
  feedback: string;
};

export type Grade = "exact" | "adjacent" | "off";

export type Evaluation = {
  outcome: MatchOutcome;
  criteria: Criterion[];
  score: number;
  status: ReportResult["status"];
  bug: Bug | null;
  duplicate: boolean;
  /** Only for accepted reports: the explanation and the reasoning for the right values. */
  reveal: {
    explanation: string;
    severity: { grade: Grade; correct: string; why: string };
    priority: { grade: Grade; correct: string; why: string };
  } | null;
};

// ---------- text helpers ----------

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const spaceless = (text: string) => normalize(text).replace(/ /g, "");
const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

function jaccard(a: string, b: string): number {
  const setA = new Set(
    normalize(a)
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  );
  const setB = new Set(
    normalize(b)
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  );
  if (setA.size === 0 && setB.size === 0) return 1;
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared += 1;
  return shared / (setA.size + setB.size - shared);
}

const AREA_KEYWORDS: Record<Area, string[]> = {
  account: ["ucet", "uctu", "banka", "banky", "prijemce"],
  amount: ["castk", "limit", "hranic", "minim", "maxim"],
  message: ["zprav", "znak", "delk"],
  submit: ["potvrzen", "odeslan", "zobraz"],
  balance: ["zustat"],
};

const GENERIC_TITLES = new Set([
  "bug",
  "chyba",
  "nefunguje",
  "problem",
  "error",
  "spatne",
  "neco nefunguje",
]);

// ---------- match ----------

function specExplanation(draft: ReportDraft): string {
  const spec = submitTransfer(draft.input, START_BALANCE);
  const { amount, message } = draft.input;
  switch (draft.area) {
    case "account":
      return spec.errors.account
        ? `Podle zadání je tento účet neplatný (${spec.errors.account}), takže ho formulář správně odmítl.`
        : `Účet má správný formát (10 číslic, lomítko) a známý kód banky, takže ho formulář podle zadání správně přijal.`;
    case "amount":
      return spec.errors.amount
        ? `Částka „${amount.trim()}“ je podle zadání neplatná a formulář má zobrazit hlášku „${spec.errors.amount}“. Přesně to udělal.`
        : `Částka „${amount.trim()}“ je podle zadání platná (1 až 100 000 Kč včetně hranic, nejvýše 2 desetinná místa, nepřekračuje zůstatek), takže ji formulář správně přijal.`;
    case "message": {
      const length = Array.from(message.trim()).length;
      return spec.errors.message
        ? `Zpráva má ${length} znaků a limit je ${MAX_MESSAGE_LENGTH}, takže její odmítnutí je podle zadání správně.`
        : `Zpráva má ${length} znaků. Platí 0 až ${MAX_MESSAGE_LENGTH} včetně, takže ji formulář podle zadání správně přijal.`;
    }
    case "submit":
      return spec.ok
        ? "Potvrzení ukázalo účet, částku ve tvaru „50 000 Kč“ a zprávu (prázdnou jako „—“) přesně podle zadání."
        : "S tímto vstupem je převod podle zadání neplatný (některé pole má chybu), proto se nic neodeslalo a potvrzení se správně nezobrazilo.";
    case "balance":
      return spec.ok
        ? "Zůstatek se podle zadání snižuje právě o částku převodu a přesně to formulář udělal."
        : "Převod s tímto vstupem je podle zadání odmítnut, takže se zůstatek správně nemění.";
  }
}

export function matchReport(draft: ReportDraft, chosenBugId?: BugId): MatchOutcome {
  const triggered = triggeredBugs(draft.input, START_BALANCE)
    .map((id) => getBug(id))
    .filter((bug): bug is Bug => bug !== undefined);
  const inArea = triggered.filter((bug) => bug.area === draft.area);
  if (inArea.length === 0) {
    // "Matches the specification" is only true if what the learner can observe in the chosen area
    // really equals the specified behaviour; otherwise another part of the form deviates.
    const observed = submitTransfer(draft.input, START_BALANCE, ALL_BUGS);
    const spec = submitTransfer(draft.input, START_BALANCE);
    const faithful =
      draft.area === "submit" || draft.area === "balance"
        ? observed.ok === spec.ok
        : observed.errors[draft.area] === spec.errors[draft.area];
    return faithful
      ? { kind: "spec-behavior", explanation: specExplanation(draft) }
      : { kind: "other-area" };
  }
  const candidates = inArea.filter((bug) => bug.behavior === draft.behavior);
  if (candidates.length === 0) return { kind: "wrong-behavior" };
  if (candidates.length === 1) return { kind: "matched", bug: candidates[0] };
  const chosen = candidates.find((bug) => bug.id === chosenBugId);
  return chosen ? { kind: "matched", bug: chosen } : { kind: "ambiguous", candidates };
}

// ---------- rubric ----------

const criterion = (
  id: string,
  label: string,
  max: number,
  points: number,
  feedback: string
): Criterion => ({
  id,
  label,
  max,
  points,
  feedback,
});

function gradeOf(scale: readonly string[], given: string, correct: string): Grade {
  const distance = Math.abs(scale.indexOf(given) - scale.indexOf(correct));
  return distance === 0 ? "exact" : distance === 1 ? "adjacent" : "off";
}

function titleCriterion(draft: ReportDraft): Criterion {
  const title = draft.title.trim();
  const words = wordsOf(title).length;
  const normalized = normalize(title);
  const values = Object.values(draft.input).map(spaceless).filter(Boolean);
  const mentions =
    AREA_KEYWORDS[draft.area].some((keyword) => normalized.includes(keyword)) ||
    values.some((value) => spaceless(title).includes(value));
  const specific = mentions && !GENERIC_TITLES.has(normalized);
  const points = (title ? 3 : 0) + (words >= 5 ? 4 : 0) + (specific ? 3 : 0);
  const missing: string[] = [];
  if (!title) missing.push("Název chybí.");
  else if (words < 5) missing.push("Název je moc krátký, napiš aspoň 5 slov.");
  if (title && !specific)
    missing.push("Název má říct, co a kde je špatně (pole nebo hodnota), ne jen „chyba“.");
  return criterion(
    "title",
    "Název",
    10,
    points,
    missing.length
      ? `${missing.join(" ")} Dobrý název: „Částka 100000 je odmítnuta, ač je v limitu“.`
      : "Název je stručný a konkrétní."
  );
}

function stepsCriterion(draft: ReportDraft): Criterion {
  const lines = draft.steps
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const enough = lines.length >= 3;
  const values = Object.values(draft.input).map(spaceless).filter(Boolean);
  const stepsText = spaceless(draft.steps);
  const hasValues = values.length === 0 || values.some((value) => stepsText.includes(value));
  const numbered = enough && lines.filter((line) => /^\d+[.)]/.test(line)).length >= 3;
  const short = lines.length > 0 && lines.every((line) => line.length <= 200);
  const points =
    (enough ? 8 : 0) +
    (hasValues && lines.length > 0 ? 6 : 0) +
    (numbered ? 3 : 0) +
    (short ? 3 : 0);
  const missing: string[] = [];
  if (!enough) missing.push("Napiš aspoň 3 kroky, každý na vlastní řádek.");
  if (!(hasValues && lines.length > 0))
    missing.push("Kroky mají obsahovat přesné zadané hodnoty, ať se dají zopakovat bez hádání.");
  if (enough && !numbered) missing.push("Očísluj kroky (1., 2., 3.).");
  if (lines.length > 0 && !short) missing.push("Některý krok je moc dlouhý, rozděl ho.");
  return criterion(
    "steps",
    "Kroky k reprodukci",
    20,
    points,
    missing.length ? missing.join(" ") : "Kroky jsou zopakovatelné."
  );
}

function expectedActualCriterion(draft: ReportDraft): Criterion {
  const expected = draft.expected.trim();
  const actual = draft.actual.trim();
  const longEnough = (text: string) => wordsOf(text).length >= 5;
  const differ = expected !== "" && actual !== "" && jaccard(expected, actual) < 0.8;
  const points =
    (expected ? 4 : 0) +
    (actual ? 4 : 0) +
    (longEnough(expected) ? 2 : 0) +
    (longEnough(actual) ? 2 : 0) +
    (differ ? 8 : 0);
  const missing: string[] = [];
  if (!expected || !actual) missing.push("Vyplň očekávaný i skutečný výsledek.");
  else {
    if (!longEnough(expected) || !longEnough(actual))
      missing.push("Popiš každý aspoň v 5 slovech.");
    if (!differ)
      missing.push(
        "Očekávaný a skutečný výsledek se nesmí slévat, napiš zvlášť, co mělo být a co se opravdu stalo."
      );
  }
  return criterion(
    "expected-actual",
    "Očekávané vs. skutečné",
    20,
    points,
    missing.length ? missing.join(" ") : "Rozdíl mezi očekávaným a skutečným je jasný."
  );
}

function classificationCriteria(draft: ReportDraft, bug: Bug | null): Criterion[] {
  if (!bug) {
    const note = "Závažnost a priorita se posuzují až u nalezené chyby.";
    return [
      criterion("severity", "Závažnost", 8, 0, note),
      criterion("priority", "Priorita", 7, 0, note),
    ];
  }
  const severity = gradeOf(SEVERITIES, draft.severity, bug.correctSeverity);
  const priority = gradeOf(PRIORITIES, draft.priority, bug.correctPriority);
  const sevPoints = severity === "exact" ? 8 : severity === "adjacent" ? 4 : 0;
  const priPoints = priority === "exact" ? 7 : priority === "adjacent" ? 3 : 0;
  const text = (grade: Grade, thing: string) =>
    grade === "exact"
      ? `${thing} sedí.`
      : grade === "adjacent"
        ? `${thing} je o stupeň vedle.`
        : `${thing} je daleko od rozumné hodnoty.`;
  return [
    criterion("severity", "Závažnost", 8, sevPoints, text(severity, "Závažnost")),
    criterion("priority", "Priorita", 7, priPoints, text(priority, "Priorita")),
  ];
}

export type EvaluateOptions = {
  chosenBugId?: BugId;
  /** Bugs that already have an accepted report (for duplicate detection). */
  found?: ReadonlySet<BugId>;
};

export function evaluateReport(draft: ReportDraft, options: EvaluateOptions = {}): Evaluation {
  const outcome = matchReport(draft, options.chosenBugId);
  const bug = outcome.kind === "matched" ? outcome.bug : null;

  const detection =
    outcome.kind === "matched"
      ? criterion(
          "detection",
          "Shoda s chybou",
          25,
          25,
          "Zadaný vstup vyvolává chybu v této oblasti a typ chování sedí."
        )
      : outcome.kind === "wrong-behavior"
        ? criterion(
            "detection",
            "Shoda s chybou",
            25,
            10,
            "V této oblasti se aplikace od zadání opravdu odchyluje, ale ne tak, jak popisuje zvolený typ chování. Zkontroluj výběr typu chování."
          )
        : criterion(
            "detection",
            "Shoda s chybou",
            25,
            0,
            outcome.kind === "spec-behavior"
              ? `Toto chování odpovídá zadání, nejde o chybu. ${outcome.explanation}`
              : outcome.kind === "other-area"
                ? "S tímto vstupem se formulář od zadání odchyluje jinde, než kde ho sleduješ. Zkontroluj, kterou část formuláře popisuješ."
                : "Vyber, kterou situaci myslíš."
          );

  const criteria: Criterion[] = [
    detection,
    titleCriterion(draft),
    criterion(
      "environment",
      "Prostředí",
      5,
      draft.environment.trim().length >= 3 ? 5 : 0,
      draft.environment.trim().length >= 3
        ? "Prostředí je uvedené."
        : "Uveď prohlížeč a zařízení, např. „Chrome 126, Windows 11“."
    ),
    criterion(
      "preconditions",
      "Předpoklady",
      5,
      draft.preconditions.trim().length >= 5 ? 5 : 0,
      draft.preconditions.trim().length >= 5
        ? "Předpoklady jsou uvedené."
        : "Napiš, co musí platit před začátkem, např. výchozí zůstatek."
    ),
    stepsCriterion(draft),
    expectedActualCriterion(draft),
    ...classificationCriteria(draft, bug),
  ];

  const sum = criteria.reduce((total, item) => total + item.points, 0);
  const score = bug ? sum : Math.min(sum, UNMATCHED_CAP);
  const accepted = bug !== null && score >= ACCEPT_THRESHOLD;
  const status: ReportResult["status"] = accepted ? "accepted" : bug ? "not-accepted" : "no-match";

  const reveal =
    accepted && bug
      ? {
          explanation: bug.explanation,
          severity: {
            grade: gradeOf(SEVERITIES, draft.severity, bug.correctSeverity),
            correct: bug.correctSeverity,
            why: bug.severityWhy,
          },
          priority: {
            grade: gradeOf(PRIORITIES, draft.priority, bug.correctPriority),
            correct: bug.correctPriority,
            why: bug.priorityWhy,
          },
        }
      : null;

  return {
    outcome,
    criteria,
    score,
    status,
    bug,
    duplicate: bug !== null && (options.found?.has(bug.id) ?? false),
    reveal,
  };
}
