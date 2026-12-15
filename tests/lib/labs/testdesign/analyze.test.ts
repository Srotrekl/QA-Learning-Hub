import { describe, expect, it } from "vitest";
import { MESSAGES, checkAmount } from "@/lib/labs/bughunt/rules";
import { submitTransfer } from "@/lib/labs/bughunt/submit";
import {
  classifyAge,
  discountPercent,
  invalidCategory,
  isValidTransition,
  VALID_TRANSITIONS,
} from "@/lib/labs/testdesign/analyze";
import { PAYMENT_STATES } from "@/lib/labs/testdesign/schemas";

describe("classifyAge", () => {
  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["abc", "not-number"],
    ["1e2", "not-number"],
    ["18 let", "not-number"],
    ["-5", "negative"],
    ["\u22125", "negative"],
    ["-5,5", "negative"],
    ["17,5", "not-integer"],
    ["17.5", "not-integer"],
    ["0", "below"],
    ["17", "below"],
    ["18", "valid"],
    [" 18 ", "valid"],
    ["+18", "valid"],
    ["18,0", "valid"],
    ["65", "valid"],
    ["65,0", "valid"],
    ["66", "above"],
    ["200", "above"],
  ])("%j is %s", (input, expected) => {
    expect(classifyAge(input).cls).toBe(expected);
  });
});

describe("discount decision table", () => {
  const rows: [boolean, boolean, boolean, number][] = [
    [false, false, false, 0],
    [false, false, true, 10],
    [false, true, false, 5],
    [false, true, true, 15],
    [true, false, false, 5],
    [true, false, true, 15],
    [true, true, false, 10],
    [true, true, true, 15],
  ];
  it.each(rows)("member=%s big=%s coupon=%s gives %i %%", (m, b, c, expected) => {
    expect(discountPercent(m, b, c)).toBe(expected);
  });
  it("all rules together exceed the cap (20 % would be wrong)", () => {
    expect(discountPercent(true, true, true)).not.toBe(20);
  });
});

describe("payment state transitions", () => {
  const pairs = PAYMENT_STATES.flatMap((from) => PAYMENT_STATES.map((to) => [from, to] as const));
  it("has 5 valid and 20 invalid pairs out of 25", () => {
    expect(pairs).toHaveLength(25);
    expect(pairs.filter(([a, b]) => isValidTransition(a, b))).toHaveLength(5);
    expect(VALID_TRANSITIONS).toHaveLength(5);
  });
  it("splits the invalid ones into skip (1), terminal (15) and other (4)", () => {
    const invalid = pairs.filter(([a, b]) => !isValidTransition(a, b));
    const count = (category: string) =>
      invalid.filter(([a, b]) => invalidCategory(a, b) === category).length;
    expect(count("skip")).toBe(1);
    expect(count("terminal")).toBe(15);
    expect(count("other")).toBe(4);
  });
  it("created -> sent is the skip and sent -> cancelled leaves a final state", () => {
    expect(invalidCategory("created", "sent")).toBe("skip");
    expect(invalidCategory("sent", "cancelled")).toBe("terminal");
  });
});

// The amount rule of the Test Design lab and the Bug Hunt form must never drift apart.
describe("amount rule parity with the Bug Hunt form", () => {
  const inputs = [
    "",
    " ",
    "abc",
    "1e3",
    "1 000",
    "0",
    "0,99",
    "0.99",
    ".99",
    "0,990",
    "1",
    "1,0",
    "1,00",
    "1,000",
    "50000",
    "99999,99",
    "100000",
    "100000,0",
    "100000,00",
    "100 000",
    "100000,01",
    "100000.01",
    "100000,001",
    "100001",
    "-5",
    "-0,01",
    "-1000000",
    "5,5",
    "12345678901234567890",
  ];
  const messageOf = {
    empty: MESSAGES.amountRequired,
    "not-number": MESSAGES.amountNotNumber,
    decimals: MESSAGES.amountDecimals,
    "too-small": MESSAGES.amountMin,
    "too-large": MESSAGES.amountMax,
  } as const;

  it.each(inputs)("%j: shared rule equals the form without bugs", (amount) => {
    // a balance far above the limit so that only the amount rule can reject
    const result = submitTransfer({ account: "1234567890/0100", amount, message: "" }, 1e30);
    const { kind } = checkAmount(amount);
    if (kind === "valid") {
      expect(result.ok).toBe(true);
    } else {
      expect(result.ok).toBe(false);
      expect(result.errors.amount).toBe(messageOf[kind]);
    }
  });

  it("uses the heller as the step: 0,99 and 100000,01 are the neighbours of the limits", () => {
    expect(checkAmount("0,99").kind).toBe("too-small");
    expect(checkAmount("1,00").kind).toBe("valid");
    expect(checkAmount("100000,00").kind).toBe("valid");
    expect(checkAmount("100000,01").kind).toBe("too-large");
  });
});
