import type { Comparison, Exercise, QueryResult, SqlValue } from "@/lib/labs/sql/schemas";

export type CheckId = "columns" | "rows" | "values" | "duplicates" | "order";

export type Check = {
  id: CheckId;
  ok: boolean;
  /** Czech feedback. Never contains the expected data, only how the result differs. */
  message: string;
};

export type Evaluation = {
  passed: boolean;
  checks: Check[];
};

const NUMBER_PRECISION = 1e9;

function normalizeValue(value: SqlValue): SqlValue {
  return typeof value === "number"
    ? Math.round(value * NUMBER_PRECISION) / NUMBER_PRECISION
    : value;
}

function rowKey(row: SqlValue[]): string {
  return JSON.stringify(row.map(normalizeValue));
}

function sortedKeys(rows: SqlValue[][]): string[] {
  return rows.map(rowKey).sort();
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Compares a user's query result with the reference result.
 * Rules are explicit per exercise (`comparison.ordered`): SQL does not guarantee row order
 * without ORDER BY, so order is only checked where the exercise asks for it.
 * Feedback describes HOW the result differs (counts, columns, order, duplicates), not the data.
 */
export function evaluateResult(
  actual: QueryResult,
  expected: QueryResult,
  comparison: Comparison
): Evaluation {
  const checks: Check[] = [];

  // 1. Columns: count, names, order
  const actualColumns = actual.columns.map((name) => name.toLowerCase());
  const expectedColumns = expected.columns.map((name) => name.toLowerCase());
  let columnsOk = true;
  let columnMessage = "Sloupce odpovídají zadání.";
  if (actualColumns.length !== expectedColumns.length) {
    columnsOk = false;
    columnMessage = `Počet sloupců: máš ${actualColumns.length}, zadání čeká ${expectedColumns.length}.`;
  } else if (!sameList(actualColumns, expectedColumns)) {
    columnsOk = false;
    const sameSet = sameList([...actualColumns].sort(), [...expectedColumns].sort());
    columnMessage = sameSet
      ? "Sloupce jsou správné, ale v jiném pořadí, než zadání uvádí."
      : `Názvy sloupců se liší od zadání (máš: ${actual.columns.join(", ")}).`;
  }
  checks.push({ id: "columns", ok: columnsOk, message: columnMessage });

  // 2. Row count
  const rowsOk = actual.rows.length === expected.rows.length;
  checks.push({
    id: "rows",
    ok: rowsOk,
    message: rowsOk
      ? `Počet řádků sedí (${actual.rows.length}).`
      : `Počet řádků: máš ${actual.rows.length}, čekáme ${expected.rows.length}.`,
  });

  // 3. Values (as a multiset, independent of order). Only comparable when widths match.
  const widthsMatch = actualColumns.length === expectedColumns.length;
  const actualKeys = sortedKeys(actual.rows);
  const expectedKeys = sortedKeys(expected.rows);
  const valuesEqual = widthsMatch && sameList(actualKeys, expectedKeys);
  if (valuesEqual) {
    checks.push({ id: "values", ok: true, message: "Hodnoty ve výsledku sedí." });
  } else if (widthsMatch) {
    const distinctActual = new Set(actualKeys);
    const distinctExpected = new Set(expectedKeys);
    const sameDistinct =
      distinctActual.size === distinctExpected.size &&
      [...distinctActual].every((key) => distinctExpected.has(key));
    if (sameDistinct) {
      checks.push({
        id: "duplicates",
        ok: false,
        message:
          actual.rows.length > expected.rows.length
            ? "Výsledek obsahuje duplicitní řádky navíc. Zamysli se, jestli JOIN nebo chybějící DISTINCT řádky nezdvojuje."
            : "Některé řádky se ve výsledku opakují méně často, než zadání čeká.",
      });
    } else {
      checks.push({
        id: "values",
        ok: false,
        message: "Hodnoty ve výsledku se liší od očekávaných (jiné řádky nebo jiné hodnoty).",
      });
    }
  } else {
    checks.push({
      id: "values",
      ok: false,
      message: "Hodnoty nelze porovnat, dokud nesedí počet sloupců.",
    });
  }

  // 4. Order, only if the exercise requires it and the content is otherwise right
  if (comparison.ordered) {
    const orderEqual = widthsMatch && sameList(actual.rows.map(rowKey), expected.rows.map(rowKey));
    if (orderEqual) {
      checks.push({ id: "order", ok: true, message: "Pořadí řádků sedí." });
    } else if (valuesEqual) {
      checks.push({
        id: "order",
        ok: false,
        message:
          "Řádky jsou správné, ale v jiném pořadí. Zadání vyžaduje konkrétní řazení (ORDER BY).",
      });
    } else {
      checks.push({
        id: "order",
        ok: false,
        message: "Pořadí řádků zatím nelze posoudit, výsledek se liší i obsahem.",
      });
    }
  }

  return { passed: checks.every((check) => check.ok), checks };
}

export type ReadEvaluation = { passed: boolean; message: string };

/** Evaluation of a "what does this query return?" exercise (multiple choice, no SQL run). */
export function evaluateReadAnswer(exercise: Exercise, selectedIndex: number): ReadEvaluation {
  if (!exercise.read) throw new Error(`${exercise.id} is not a read exercise`);
  const passed = selectedIndex === exercise.read.correctIndex;
  return {
    passed,
    message: passed
      ? "Správně."
      : "Tohle není výsledek dotazu. Projdi dotaz znovu část po části a zvaž, v jakém pořadí se vyhodnocuje.",
  };
}
