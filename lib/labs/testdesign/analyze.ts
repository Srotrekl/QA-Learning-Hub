import { checkAmount, MESSAGES } from "@/lib/labs/bughunt/rules";
import type {
  ExerciseId,
  ExerciseKind,
  PaymentState,
  TableCase,
  TestCase,
  TransitionCase,
  ValueCase,
} from "@/lib/labs/testdesign/schemas";

// The reference logic of the exercises. Nothing here is a table of "correct answers": every
// learner case is classified by a small pure function that implements the rule, and the
// coverage is computed from what the cases actually exercise.

export type ItemGroup = "class" | "boundary" | "combination" | "transition" | "invalid-category";

export type ItemDef = {
  id: string;
  group: ItemGroup;
  label: string;
  /** Required items must be covered to pass; optional ones are a bonus. */
  required: boolean;
};

export type Analysis = {
  /** Coverage items this case exercises (ids from the exercise's items). */
  hits: string[];
  /** Is the learner's expected result right according to the rule? */
  correct: boolean;
  /** Human readable correct result, shown when the expectation was wrong. */
  correctLabel: string;
  /** Why the rule gives this result (always shown). */
  reason: string;
};

export type ExerciseDef = {
  kind: ExerciseKind;
  items: ItemDef[];
  analyze: (testCase: TestCase) => Analysis;
};

const VERDICT_LABEL = { valid: "Platné", invalid: "Neplatné" } as const;

/** Unicode minus signs and en dash are what people paste; treat them as a plain minus. */
function cleanNumber(raw: string): string {
  return raw.trim().replace(/[\u2212\u2013]/g, "-");
}

// ---------------------------------------------------------------- T1, T2: age

export type AgeClass =
  "empty" | "not-number" | "not-integer" | "negative" | "below" | "valid" | "above";

export const AGE_MIN = 18;
export const AGE_MAX = 65;

/**
 * Classifies an age input. Spellings of the same value are the same case: " 18 ", "+18" and
 * "18,0" are the integer 18. "17,5" is a different class: it is not a whole number.
 */
export function classifyAge(raw: string): { cls: AgeClass; value: number | null } {
  const text = cleanNumber(raw);
  if (text === "") return { cls: "empty", value: null };
  if (!/^[+-]?\d+([.,]\d+)?$/.test(text)) return { cls: "not-number", value: null };
  const value = Number(text.replace(",", "."));
  if (value < 0) return { cls: "negative", value };
  if (!Number.isInteger(value)) return { cls: "not-integer", value };
  if (value < AGE_MIN) return { cls: "below", value };
  if (value <= AGE_MAX) return { cls: "valid", value };
  return { cls: "above", value };
}

const AGE_CLASS_ITEMS: ItemDef[] = [
  { id: "cls-below", group: "class", label: "Pod 18 let (celé číslo 0 až 17)", required: true },
  { id: "cls-valid", group: "class", label: "18 až 65 let (platný věk)", required: true },
  { id: "cls-above", group: "class", label: "Nad 65 let (66 a víc)", required: true },
  { id: "cls-negative", group: "class", label: "Záporné číslo", required: true },
  { id: "cls-not-integer", group: "class", label: "Neceločíselná hodnota", required: false },
  { id: "cls-not-number", group: "class", label: "Nečíselný vstup (text)", required: false },
  { id: "cls-empty", group: "class", label: "Prázdné pole", required: false },
];

const AGE_BOUNDARIES = [17, 18, 65, 66, 19, 64];
const AGE_BOUNDARY_ITEMS: ItemDef[] = AGE_BOUNDARIES.map((value) => ({
  id: `bnd-${value}`,
  group: "boundary",
  label: `Hranice: ${value} let`,
  required: [17, 18, 65, 66].includes(value),
}));

function ageReason(raw: string, cls: AgeClass): string {
  const shown = raw.trim() === "" ? "Prázdné pole" : raw.trim();
  switch (cls) {
    case "valid":
      return `${shown}: celé číslo v rozsahu 18 až 65 včetně, tedy platný věk.`;
    case "below":
      return `${shown}: celé číslo pod 18. Je to platná hodnota věku, jen nedostatečná, proto se odmítne.`;
    case "above":
      return `${shown}: celé číslo nad 65. Je to platná hodnota věku, jen příliš vysoká, proto se odmítne.`;
    case "negative":
      return `${shown}: záporný věk nedává smysl (hodnota, která v doméně neexistuje), proto je to samostatná neplatná třída, i když je také pod 18.`;
    case "not-integer":
      return `${shown}: pravidlo vyžaduje celé číslo. Hodnota je sice mezi čísly, ale není celá, proto patří do třídy „neceločíselné“ a nepokrývá žádnou celočíselnou hranici.`;
    case "not-number":
      return `${shown}: nečíselný vstup, odmítne se.`;
    case "empty":
      return "Prázdné pole: věk je povinný, odmítne se.";
  }
}

function analyzeAge(testCase: ValueCase, mode: "classes" | "boundaries"): Analysis {
  const { cls, value } = classifyAge(testCase.input);
  const verdict = cls === "valid" ? "valid" : "invalid";
  const hits: string[] = [];
  if (mode === "classes") hits.push(`cls-${cls === "not-integer" ? "not-integer" : cls}`);
  else if (value !== null && cls !== "negative" && cls !== "not-integer") {
    if (AGE_BOUNDARIES.includes(value)) hits.push(`bnd-${value}`);
  }
  return {
    hits,
    correct: testCase.expected === verdict,
    correctLabel: VERDICT_LABEL[verdict],
    reason: ageReason(testCase.input, cls),
  };
}

// ---------------------------------------------------------------- T3: transfer amount

/** Cents of the boundary values: one heller (0,01 Kč) is the step. */
export const AMOUNT_BOUNDARIES: { cents: number; label: string }[] = [
  { cents: 99, label: "0,99 Kč (těsně pod minimem)" },
  { cents: 100, label: "1,00 Kč (minimum)" },
  { cents: 10_000_000, label: "100 000,00 Kč (maximum)" },
  { cents: 10_000_001, label: "100 000,01 Kč (těsně nad maximem)" },
];

const AMOUNT_CLASS_ITEMS: ItemDef[] = [
  { id: "cls-below", group: "class", label: "Pod minimem (méně než 1,00 Kč)", required: true },
  {
    id: "cls-valid",
    group: "class",
    label: "Platná částka (1,00 až 100 000,00 Kč)",
    required: true,
  },
  {
    id: "cls-above",
    group: "class",
    label: "Nad maximem (více než 100 000,00 Kč)",
    required: true,
  },
  { id: "cls-decimals", group: "class", label: "Víc než 2 desetinná místa", required: true },
  { id: "cls-not-number", group: "class", label: "Nečíselný vstup (text)", required: false },
  { id: "cls-empty", group: "class", label: "Prázdné pole", required: false },
];
const AMOUNT_BOUNDARY_ITEMS: ItemDef[] = AMOUNT_BOUNDARIES.map((b) => ({
  id: `bnd-${b.cents}`,
  group: "boundary",
  label: `Hranice: ${b.label}`,
  required: true,
}));

const AMOUNT_CLASS_ID = {
  empty: "cls-empty",
  "not-number": "cls-not-number",
  decimals: "cls-decimals",
  "too-small": "cls-below",
  "too-large": "cls-above",
  valid: "cls-valid",
} as const;

const AMOUNT_REASON = {
  empty: MESSAGES.amountRequired,
  "not-number": `${MESSAGES.amountNotNumber} (mezery uvnitř ani jiné znaky než číslice a čárka/tečka formulář nepřijme).`,
  decimals: `${MESSAGES.amountDecimals}. U plateb je to důležité: platí se v haléřích, takže třetí desetinné místo by se muselo buď zaokrouhlit (částka se tiše změní a při opakování vzniká rozdíl v účetnictví), nebo oříznout (část peněz zmizí). Správně je takový vstup odmítnout, ne potichu upravit.`,
  "too-small": `${MESSAGES.amountMin}.`,
  "too-large": `${MESSAGES.amountMax}.`,
  valid: "Částka je v rozsahu 1,00 až 100 000,00 Kč včetně, tedy platná.",
} as const;

function analyzeAmount(testCase: ValueCase): Analysis {
  const { kind, cents } = checkAmount(testCase.input);
  const verdict = kind === "valid" ? "valid" : "invalid";
  const hits: string[] = [AMOUNT_CLASS_ID[kind]];
  if (
    (kind === "valid" || kind === "too-small" || kind === "too-large") &&
    AMOUNT_BOUNDARIES.some((b) => b.cents === cents)
  ) {
    hits.push(`bnd-${cents}`);
  }
  const shown = testCase.input.trim() === "" ? "Prázdné pole" : testCase.input.trim();
  return {
    hits,
    correct: testCase.expected === verdict,
    correctLabel: VERDICT_LABEL[verdict],
    reason: `${shown}: ${AMOUNT_REASON[kind]}`,
  };
}

// ---------------------------------------------------------------- T4: discount decision table

export function discountPercent(member: boolean, bigOrder: boolean, coupon: boolean): number {
  const sum = (member ? 5 : 0) + (bigOrder ? 5 : 0) + (coupon ? 10 : 0);
  return Math.min(sum, 15);
}

const yn = (value: boolean) => (value ? "ano" : "ne");
export function combinationId(member: boolean, bigOrder: boolean, coupon: boolean): string {
  return `cmb-${member ? "y" : "n"}${bigOrder ? "y" : "n"}${coupon ? "y" : "n"}`;
}

const DISCOUNT_ITEMS: ItemDef[] = [false, true].flatMap((member) =>
  [false, true].flatMap((bigOrder) =>
    [false, true].map<ItemDef>((coupon) => ({
      id: combinationId(member, bigOrder, coupon),
      group: "combination",
      label: `Člen: ${yn(member)} · Objednávka ≥ 1 000 Kč: ${yn(bigOrder)} · Kupón: ${yn(coupon)}`,
      required: true,
    }))
  )
);

function analyzeDiscount(testCase: TableCase): Analysis {
  const { member, bigOrder, coupon } = testCase;
  const raw = (member ? 5 : 0) + (bigOrder ? 5 : 0) + (coupon ? 10 : 0);
  const percent = discountPercent(member, bigOrder, coupon);
  const capped = raw > percent;
  return {
    hits: [combinationId(member, bigOrder, coupon)],
    correct: testCase.expected === String(percent),
    correctLabel: `${percent} %`,
    reason: capped
      ? `Pravidla dávají dohromady ${raw} %, ale celková sleva je omezena na 15 %, proto ${percent} %.`
      : `Součet použitých pravidel je ${percent} %.`,
  };
}

// ---------------------------------------------------------------- T5: payment state transitions

export const STATE_LABEL: Record<PaymentState, string> = {
  created: "vytvořena",
  authorized: "autorizována",
  sent: "odeslána",
  rejected: "zamítnuta",
  cancelled: "zrušena",
};

export const VALID_TRANSITIONS: ReadonlyArray<readonly [PaymentState, PaymentState]> = [
  ["created", "authorized"],
  ["created", "rejected"],
  ["created", "cancelled"],
  ["authorized", "sent"],
  ["authorized", "cancelled"],
];

const TERMINAL: ReadonlySet<PaymentState> = new Set(["sent", "rejected", "cancelled"]);

export function isValidTransition(from: PaymentState, to: PaymentState): boolean {
  return VALID_TRANSITIONS.some(([a, b]) => a === from && b === to);
}

export type InvalidCategory = "skip" | "terminal" | "other";

/** Skipping a state (created -> sent) and leaving a final state are the risky categories. */
export function invalidCategory(from: PaymentState, to: PaymentState): InvalidCategory {
  if (TERMINAL.has(from)) return "terminal";
  if (from === "created" && to === "sent") return "skip";
  return "other";
}

const TRANSITION_ITEMS: ItemDef[] = [
  ...VALID_TRANSITIONS.map<ItemDef>(([from, to]) => ({
    id: `tr-${from}-${to}`,
    group: "transition",
    label: `Platný přechod: ${STATE_LABEL[from]} → ${STATE_LABEL[to]}`,
    required: true,
  })),
  {
    id: "inv-skip",
    group: "invalid-category",
    label: "Neplatný přechod: přeskočení stavu (např. bez autorizace)",
    required: true,
  },
  {
    id: "inv-terminal",
    group: "invalid-category",
    label: "Neplatný přechod: odchod z koncového stavu",
    required: true,
  },
  {
    id: "inv-other",
    group: "invalid-category",
    label: "Jiný neplatný přechod (návrat zpět, setrvání, nepovolený skok)",
    required: false,
  },
];

const CATEGORY_REASON: Record<InvalidCategory, string> = {
  skip: "Přeskočení stavu: platba by se odeslala bez autorizace (souhlasu klienta, kontroly limitů a podvodů). V platebních systémech je to cesta k neoprávněným platbám.",
  terminal:
    "Z koncového stavu nesmí vést cesta ven: odeslanou platbu nejde zrušit (peníze už odešly) a zrušenou nebo zamítnutou nejde oživit. Chyba tady vede k dvojímu odeslání, ke stornu už odeslané platby a k rozdílům v účetnictví.",
  other:
    "Tento přechod model nepovoluje. Stav se vrací jen přes novou platbu, zamítnutí patří do fáze před autorizací.",
};

function analyzeTransition(testCase: TransitionCase): Analysis {
  const { from, to } = testCase;
  const valid = isValidTransition(from, to);
  const pair = `${STATE_LABEL[from]} → ${STATE_LABEL[to]}`;
  const category = valid ? null : invalidCategory(from, to);
  return {
    hits: [valid ? `tr-${from}-${to}` : `inv-${category}`],
    correct: testCase.expected === (valid ? "valid" : "invalid"),
    correctLabel: VERDICT_LABEL[valid ? "valid" : "invalid"],
    reason: valid
      ? `${pair}: přechod je v modelu povolen.`
      : `${pair}: ${CATEGORY_REASON[category ?? "other"]}`,
  };
}

// ---------------------------------------------------------------- registry

function asValue(testCase: TestCase): ValueCase {
  if (testCase.kind !== "value") throw new Error("expected a value case");
  return testCase;
}

export const EXERCISE_DEFS: Record<ExerciseId, ExerciseDef> = {
  T1: {
    kind: "value",
    items: AGE_CLASS_ITEMS,
    analyze: (testCase) => analyzeAge(asValue(testCase), "classes"),
  },
  T2: {
    kind: "value",
    items: AGE_BOUNDARY_ITEMS,
    analyze: (testCase) => analyzeAge(asValue(testCase), "boundaries"),
  },
  T3: {
    kind: "value",
    items: [...AMOUNT_CLASS_ITEMS, ...AMOUNT_BOUNDARY_ITEMS],
    analyze: (testCase) => analyzeAmount(asValue(testCase)),
  },
  T4: {
    kind: "table",
    items: DISCOUNT_ITEMS,
    analyze: (testCase) => {
      if (testCase.kind !== "table") throw new Error("expected a table case");
      return analyzeDiscount(testCase);
    },
  },
  T5: {
    kind: "transition",
    items: TRANSITION_ITEMS,
    analyze: (testCase) => {
      if (testCase.kind !== "transition") throw new Error("expected a transition case");
      return analyzeTransition(testCase);
    },
  },
};
