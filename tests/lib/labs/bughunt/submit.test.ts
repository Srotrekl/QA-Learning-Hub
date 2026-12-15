import { describe, expect, it } from "vitest";
import { START_BALANCE, type TransferInput } from "@/lib/labs/bughunt/rules";
import { ALL_BUGS, submitTransfer, triggeredBugs, type BugId } from "@/lib/labs/bughunt/submit";

const ACCOUNT = "1234567890/0800";
const input = (patch: Partial<TransferInput> = {}): TransferInput => ({
  account: ACCOUNT,
  amount: "1000",
  message: "Nájem",
  ...patch,
});
const spec = (patch: Partial<TransferInput> = {}) => submitTransfer(input(patch), START_BALANCE);
const only = (id: BugId, patch: Partial<TransferInput> = {}) =>
  submitTransfer(input(patch), START_BALANCE, new Set([id]));
const NBSP = " ";

describe("specification", () => {
  it("accepts a valid transfer, formats the confirmation and reduces the balance by the amount", () => {
    const result = spec({ amount: "50000", message: "" });
    expect(result.ok).toBe(true);
    expect(result.confirmation).toEqual({
      account: ACCOUNT,
      amount: `50${NBSP}000${NBSP}Kč`,
      message: "—",
    });
    expect(result.balanceAfter).toBe(START_BALANCE - 50_000);
  });

  it("formats decimals with a comma", () => {
    expect(spec({ amount: "1234.5" }).confirmation?.amount).toBe(`1${NBSP}234,50${NBSP}Kč`);
  });

  it.each([
    ["1", true],
    ["0.99", false],
    ["0", false],
    ["-5", false],
    ["100000", true],
    ["100000.00", true],
    ["100000.01", false],
    ["99999,99", true],
  ])("amount %s is accepted: %s (limits are inclusive)", (amount, accepted) => {
    expect(spec({ amount }).errors.amount === undefined).toBe(accepted);
  });

  it.each([
    ["34 chars", 34, true],
    ["35 chars", 35, true],
    ["36 chars", 36, false],
  ])("message with %s", (_name, length, accepted) => {
    expect(spec({ message: "a".repeat(length) }).errors.message === undefined).toBe(accepted);
  });

  it("reports the specified message for each invalid amount", () => {
    expect(spec({ amount: "" }).errors.amount).toBe("Částka je povinná");
    expect(spec({ amount: "abc" }).errors.amount).toBe("Částka musí být číslo");
    expect(spec({ amount: "10.999" }).errors.amount).toBe(
      "Částka může mít nejvýše 2 desetinná místa"
    );
    expect(spec({ amount: "0.5" }).errors.amount).toBe("Minimální částka je 1 Kč");
    expect(spec({ amount: "100001" }).errors.amount).toBe("Maximální částka je 100 000 Kč");
  });

  it("rejects an amount above the balance", () => {
    const result = submitTransfer(input({ amount: "5000" }), 3000);
    expect(result.errors.amount).toBe("Nedostatek prostředků na účtu");
  });

  it("validates the account: required, format, known bank", () => {
    expect(spec({ account: "" }).errors.account).toBe("Účet příjemce je povinný");
    expect(spec({ account: "123/0800" }).errors.account).toContain("Neplatný formát");
    expect(spec({ account: "12345A7890/0800" }).errors.account).toContain("Neplatný formát");
    expect(spec({ account: "1234567890/9999" }).errors.account).toBe("Neznámý kód banky");
    expect(spec({ account: `  ${ACCOUNT}  ` }).ok).toBe(true);
  });

  it("does not change the balance when the transfer is rejected", () => {
    expect(spec({ amount: "0" }).balanceAfter).toBe(START_BALANCE);
  });
});

describe("each bug deviates from the specification in exactly its own place", () => {
  it("BUG-01: 100 000 is rejected, 99 999,99 is not", () => {
    expect(only("BUG-01", { amount: "100000" }).errors.amount).toBe(
      "Maximální částka je 100 000 Kč"
    );
    expect(only("BUG-01", { amount: "99999.99" }).errors.amount).toBeUndefined();
  });
  it("BUG-02: a 35 character message is rejected, 34 is not", () => {
    expect(only("BUG-02", { message: "a".repeat(35) }).errors.message).toBeDefined();
    expect(only("BUG-02", { message: "a".repeat(34) }).errors.message).toBeUndefined();
  });
  it("BUG-03: amounts from 0 to 0,99 get the wrong message", () => {
    expect(only("BUG-03", { amount: "0.5" }).errors.amount).toBe("Částka musí být číslo");
    expect(only("BUG-03", { amount: "0" }).errors.amount).toBe("Částka musí být číslo");
    expect(only("BUG-03", { amount: "-5" }).errors.amount).toBe("Minimální částka je 1 Kč");
  });
  it("BUG-04: an unknown bank code is accepted", () => {
    expect(only("BUG-04", { account: "1234567890/9999" }).ok).toBe(true);
  });
  it("BUG-05: the balance drops by twice the amount", () => {
    expect(only("BUG-05").balanceAfter).toBe(START_BALANCE - 2000);
  });
  it("BUG-06: an empty message is shown as undefined", () => {
    expect(only("BUG-06", { message: "" }).confirmation?.message).toBe("undefined");
    expect(only("BUG-06").confirmation?.message).toBe("Nájem");
  });
  it("BUG-07: the amount has no separator and no space", () => {
    expect(only("BUG-07", { amount: "50000" }).confirmation?.amount).toBe("50000Kč");
  });
});

describe("which bugs the learner can see", () => {
  const long = (length: number) => "a".repeat(length);
  const cases: [string, Partial<TransferInput>, BugId[]][] = [
    ["valid transfer with a message", {}, ["BUG-05", "BUG-07"]],
    [
      "valid transfer, empty message, amount >= 1000",
      { message: "" },
      ["BUG-05", "BUG-06", "BUG-07"],
    ],
    [
      "valid transfer, empty message, amount < 1000",
      { amount: "500", message: "" },
      ["BUG-05", "BUG-06", "BUG-07"],
    ],
    ["amount at the upper limit hides the balance bug", { amount: "100000" }, ["BUG-01"]],
    ["amount just below the limit", { amount: "99999.99" }, ["BUG-05", "BUG-07"]],
    ["message of 35 characters", { message: long(35) }, ["BUG-02"]],
    ["message of 34 characters", { message: long(34) }, ["BUG-05", "BUG-07"]],
    ["message of 36 characters is correctly rejected", { message: long(36) }, []],
    ["amount 0,50", { amount: "0.5" }, ["BUG-03"]],
    ["amount 0", { amount: "0" }, ["BUG-03"]],
    ["negative amount is correct", { amount: "-5" }, []],
    [
      "unknown bank, other fields valid",
      { account: "1234567890/9999" },
      ["BUG-04", "BUG-05", "BUG-07"],
    ],
    [
      "unknown bank and empty message",
      { account: "1234567890/9999", message: "" },
      ["BUG-04", "BUG-05", "BUG-06", "BUG-07"],
    ],
    [
      "unknown bank and amount 0,50",
      { account: "1234567890/9999", amount: "0.5" },
      ["BUG-03", "BUG-04"],
    ],
    [
      "limit amount and 35 character message",
      { amount: "100000", message: long(35) },
      ["BUG-01", "BUG-02"],
    ],
    ["wrong account format (correct rejection)", { account: "123" }, []],
    ["everything empty", { account: "", amount: "", message: "" }, []],
  ];
  it.each(cases)("%s", (_name, patch, expected) => {
    expect(triggeredBugs(input(patch), START_BALANCE)).toEqual(expected);
  });

  it("every bug is visible with at least one input", () => {
    const seen = new Set(cases.flatMap(([, , bugs]) => bugs));
    expect([...seen].sort()).toEqual([...ALL_BUGS].sort());
  });
});
