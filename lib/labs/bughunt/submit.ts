import {
  BANK_CODES,
  MAX_AMOUNT,
  MAX_MESSAGE_LENGTH,
  MESSAGES,
  MIN_AMOUNT,
  type TransferInput,
} from "@/lib/labs/bughunt/rules";

// The practice "bank transfer" logic. `submitTransfer` implements the specification in rules.ts;
// each bug is an independent switch that deviates from it in one place. No network, no
// eval: this is a pure function, which is what makes the bugs unit-testable.

export const BUG_IDS = [
  "BUG-01",
  "BUG-02",
  "BUG-03",
  "BUG-04",
  "BUG-05",
  "BUG-06",
  "BUG-07",
] as const;
export type BugId = (typeof BUG_IDS)[number];

export type FieldErrors = { account?: string; amount?: string; message?: string };

export type TransferResult = {
  ok: boolean;
  errors: FieldErrors;
  /** Present only when the transfer was accepted. */
  confirmation: { account: string; amount: string; message: string } | null;
  balanceAfter: number;
};

export function formatKc(value: number): string {
  const [integer, decimals] = value.toFixed(2).split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${grouped}${decimals === "00" ? "" : `,${decimals}`} Kč`;
}

function parseAmount(raw: string): {
  kind: "empty" | "not-number" | "decimals" | "ok";
  value: number;
} {
  const text = raw.trim();
  if (text === "") return { kind: "empty", value: 0 };
  if (!/^-?\d+([.,]\d+)?$/.test(text)) return { kind: "not-number", value: 0 };
  const decimals = text.split(/[.,]/)[1];
  if (decimals && decimals.length > 2) return { kind: "decimals", value: 0 };
  return { kind: "ok", value: Number(text.replace(",", ".")) };
}

export function submitTransfer(
  input: TransferInput,
  balance: number,
  bugs: ReadonlySet<BugId> = new Set()
): TransferResult {
  const errors: FieldErrors = {};

  // Account
  const account = input.account.trim();
  const accountMatch = /^(\d{10})\/(\d{4})$/.exec(account);
  if (account === "") errors.account = MESSAGES.accountRequired;
  else if (!accountMatch) errors.account = MESSAGES.accountFormat;
  else if (!bugs.has("BUG-04") && !(BANK_CODES as readonly string[]).includes(accountMatch[2])) {
    // BUG-04: the bank code is not checked against the list of known banks
    errors.account = MESSAGES.bankUnknown;
  }

  // Amount
  const amount = parseAmount(input.amount);
  if (amount.kind === "empty") errors.amount = MESSAGES.amountRequired;
  else if (amount.kind === "not-number") errors.amount = MESSAGES.amountNotNumber;
  else if (amount.kind === "decimals") errors.amount = MESSAGES.amountDecimals;
  else if (amount.value < MIN_AMOUNT) {
    // BUG-03: 0 <= amount < 1 shows the wrong message
    errors.amount =
      bugs.has("BUG-03") && amount.value >= 0 ? MESSAGES.amountNotNumber : MESSAGES.amountMin;
  } else if (bugs.has("BUG-01") ? amount.value >= MAX_AMOUNT : amount.value > MAX_AMOUNT) {
    // BUG-01: the upper limit is compared with >= instead of >
    errors.amount = MESSAGES.amountMax;
  } else if (amount.value > balance) errors.amount = MESSAGES.insufficientFunds;

  // Message
  const message = input.message.trim();
  const length = Array.from(message).length;
  // BUG-02: a message of exactly 35 characters is rejected
  if (bugs.has("BUG-02") ? length >= MAX_MESSAGE_LENGTH : length > MAX_MESSAGE_LENGTH) {
    errors.message = MESSAGES.messageTooLong;
  }

  if (errors.account || errors.amount || errors.message) {
    return { ok: false, errors, confirmation: null, balanceAfter: balance };
  }

  // BUG-05: the balance is reduced by twice the amount
  const balanceAfter = balance - amount.value * (bugs.has("BUG-05") ? 2 : 1);
  return {
    ok: true,
    errors,
    confirmation: {
      account,
      // BUG-07: no thousands separator and no space before "Kč"
      amount: bugs.has("BUG-07") ? `${amount.value}Kč` : formatKc(amount.value),
      // BUG-06: an empty message is shown as "undefined"
      message: message === "" ? (bugs.has("BUG-06") ? "undefined" : "—") : message,
    },
    balanceAfter,
  };
}

export const ALL_BUGS: ReadonlySet<BugId> = new Set(BUG_IDS);

/**
 * Which bugs does the learner SEE with this input in the real (fully buggy) form? A bug is visible
 * when removing just that bug from the app changes the result. This handles masking: with an
 * amount of 100 000 the transfer is rejected (BUG-01), so the balance bug (BUG-05) is not visible.
 */
export function triggeredBugs(input: TransferInput, balance: number): BugId[] {
  const observed = JSON.stringify(submitTransfer(input, balance, ALL_BUGS));
  return BUG_IDS.filter((id) => {
    const without = new Set(BUG_IDS.filter((other) => other !== id));
    return JSON.stringify(submitTransfer(input, balance, without)) !== observed;
  });
}
