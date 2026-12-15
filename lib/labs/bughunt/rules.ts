// The specification of the practice form. It is the single source of truth for what counts as a
// defect in the Bug Hunt: behaviour that differs from these rules is a bug, nothing else is.
// All numbers, bank codes and account numbers are fictional.

export const START_BALANCE = 120_000;
export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 100_000;
export const MAX_MESSAGE_LENGTH = 35;
export const BANK_CODES = ["0100", "0300", "0800", "2010", "5500"] as const;

/** Czech messages the form must show (spec). */
export const MESSAGES = {
  accountRequired: "Účet příjemce je povinný",
  accountFormat: "Neplatný formát účtu (10 číslic, lomítko, kód banky)",
  bankUnknown: "Neznámý kód banky",
  amountRequired: "Částka je povinná",
  amountNotNumber: "Částka musí být číslo",
  amountDecimals: "Částka může mít nejvýše 2 desetinná místa",
  amountMin: "Minimální částka je 1 Kč",
  amountMax: "Maximální částka je 100 000 Kč",
  insufficientFunds: "Nedostatek prostředků na účtu",
  messageTooLong: "Zpráva může mít nejvýše 35 znaků",
} as const;

/** The rules as shown to the learner in the "Zadání formuláře" panel. */
export const SPEC_RULES: { field: string; rule: string }[] = [
  {
    field: "Účet příjemce",
    rule: "Povinný. Formát NNNNNNNNNN/KKKK: přesně 10 číslic, lomítko a 4místný kód banky z této množiny: 0100, 0300, 0800, 2010, 5500. Okolní mezery se ignorují. Formát je pro cvičení zjednodušený: skutečný český formát má volitelné předčíslí a kontrolu modulo 11.",
  },
  {
    field: "Částka (Kč)",
    rule: "Povinná, číslo s nejvýše 2 desetinnými místy (desetinná čárka nebo tečka). Minimum 1,00 Kč a maximum 100 000,00 Kč, obě hranice včetně. Částka nesmí překročit zůstatek (na začátku 120 000 Kč).",
  },
  {
    field: "Zpráva pro příjemce",
    rule: "Nepovinná, 0 až 35 znaků včetně (po oříznutí mezer na okrajích). Diakritika je povolena.",
  },
  {
    field: "Odeslání a potvrzení",
    rule: "Při chybě se nic neodešle a u pole se zobrazí hláška. Při úspěchu se zobrazí potvrzení s účtem, částkou ve tvaru „50 000 Kč“ a zprávou (prázdná zpráva se zobrazí jako „—“), zůstatek se sníží právě o částku a formulář se vyčistí.",
  },
];

export type TransferInput = { account: string; amount: string; message: string };
