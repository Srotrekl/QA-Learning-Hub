// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "sql.js";
import { EXERCISES, SCHEMA_INFO, getExercise } from "@/lib/labs/sql/exercises";
import { evaluateReadAnswer, evaluateResult } from "@/lib/labs/sql/evaluate";
import { exerciseListSchema } from "@/lib/labs/sql/schemas";
import { createDb, runQuery } from "./helpers";

let db: Database;
let dbClean: Database; // same data without the 2 intentional orphan transactions

beforeAll(async () => {
  db = await createDb();
  dbClean = await createDb({ withoutOrphans: true });
});

const exercise = (id: string) => {
  const found = getExercise(id);
  if (!found) throw new Error(`missing exercise ${id}`);
  return found;
};

const sqlExercises = () => EXERCISES.filter((e) => e.kind !== "read");

describe("exercise content", () => {
  it("has 14 exercises with unique ids and contiguous order", () => {
    expect(EXERCISES).toHaveLength(14);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(14);
    expect(EXERCISES.map((e) => e.order)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
  });

  it("has at least 4 'read and fix' exercises", () => {
    expect(
      EXERCISES.filter((e) => e.kind === "read" || e.kind === "fix").length
    ).toBeGreaterThanOrEqual(4);
  });

  it("has two AI-review exercises that expect the verdict 'incorrect'", () => {
    const ai = EXERCISES.filter((e) => e.framing === "ai-review");
    expect(ai.map((e) => e.id)).toEqual(["sql-07-fix-missing-where", "sql-12-fix-join-duplicates"]);
    expect(ai.every((e) => e.reviewVerdict === "incorrect")).toBe(true);
  });

  it("rejects malformed content (schema is enforced)", () => {
    const broken = [{ ...EXERCISES[0], hints: ["only one"] }];
    expect(exerciseListSchema.safeParse(broken).success).toBe(false);
    const noReference = [{ ...EXERCISES[0], referenceQuery: undefined }];
    expect(exerciseListSchema.safeParse(noReference).success).toBe(false);
  });

  it("never gives the full reference query as a hint", () => {
    for (const e of sqlExercises()) {
      const normalize = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
      for (const hint of e.hints) {
        expect(normalize(hint)).not.toContain(normalize(e.referenceQuery!));
      }
    }
  });

  it("schema panel info matches the real database tables and columns", () => {
    for (const table of SCHEMA_INFO.tables) {
      const info = runQuery(db, `PRAGMA table_info(${table.name})`);
      const realColumns = info.rows.map((row) => row[1]);
      expect(table.columns.map((c) => c.name)).toEqual(realColumns);
    }
  });

  it("documents the conventions that make the tasks unambiguous", () => {
    const text = SCHEMA_INFO.conventions.join(" ");
    expect(text).toContain("Kč");
    expect(text).toContain("payment");
    expect(text).toContain("withdrawal");
    expect(text).toContain("deposit");
    expect(text).toContain("ISO");
    const typeColumn = SCHEMA_INFO.tables
      .find((t) => t.name === "transactions")!
      .columns.find((c) => c.name === "type")!;
    expect(typeColumn.description).toMatch(/deposit.*payment.*withdrawal/);
    expect(SCHEMA_INFO.relations).toContainEqual({
      from: "accounts.customer_id",
      to: "customers.id",
    });
    expect(SCHEMA_INFO.relations).toContainEqual({
      from: "transactions.account_id",
      to: "accounts.id",
    });
  });

  it("uses ISO dates everywhere in the seed data", () => {
    const bad = runQuery(
      db,
      `SELECT COUNT(*) FROM transactions WHERE booked_at NOT GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`
    );
    expect(bad.rows[0][0]).toBe(0);
  });
});

describe("reference solutions", () => {
  it("every reference query runs, returns rows and matches expectedColumns", () => {
    for (const e of sqlExercises()) {
      const result = runQuery(db, e.referenceQuery!);
      expect(result.rows.length, e.id).toBeGreaterThan(0);
      expect(
        result.columns.map((c) => c.toLowerCase()),
        e.id
      ).toEqual(e.expectedColumns!.map((c) => c.toLowerCase()));
    }
  });

  it("every reference query passes its own evaluation", () => {
    for (const e of sqlExercises()) {
      const expected = runQuery(db, e.referenceQuery!);
      expect(
        evaluateResult(runQuery(db, e.referenceQuery!), expected, e.comparison!).passed,
        e.id
      ).toBe(true);
    }
  });

  it("pins the expected result sizes (guards the dataset against accidental edits)", () => {
    const rowCount = (id: string) => runQuery(db, exercise(id).referenceQuery!).rows.length;
    expect(rowCount("sql-01-select")).toBe(12);
    expect(rowCount("sql-02-where")).toBe(4);
    expect(rowCount("sql-03-and-between")).toBe(7);
    expect(rowCount("sql-04-order-limit")).toBe(5);
    expect(rowCount("sql-05-aggregates")).toBe(1);
    expect(rowCount("sql-07-fix-missing-where")).toBe(1);
    expect(rowCount("sql-08-group-by")).toBe(9);
    expect(rowCount("sql-09-fix-group-by")).toBe(3);
    expect(rowCount("sql-10-having")).toBe(2);
    expect(rowCount("sql-11-join")).toBe(4);
    expect(rowCount("sql-12-fix-join-duplicates")).toBe(1);
    expect(rowCount("sql-13-left-join")).toBe(2);
    expect(rowCount("sql-14-orphans")).toBe(2);
  });

  it("exercise 12 returns 9 customers (the buggy query returns the number of payments)", () => {
    const e = exercise("sql-12-fix-join-duplicates");
    expect(runQuery(db, e.referenceQuery!).rows[0][0]).toBe(9);
    expect(runQuery(db, e.starterQuery!).rows[0][0]).toBe(20);
  });

  it("ordered exercises have no ties at the LIMIT boundary or in the sort key", () => {
    const sixth = runQuery(
      db,
      "SELECT amount FROM transactions WHERE type = 'payment' ORDER BY amount DESC LIMIT 1 OFFSET 5"
    );
    const fifth = runQuery(
      db,
      "SELECT amount FROM transactions WHERE type = 'payment' ORDER BY amount DESC LIMIT 1 OFFSET 4"
    );
    expect(sixth.rows[0][0]).not.toBe(fifth.rows[0][0]);

    const totals = runQuery(db, exercise("sql-08-group-by").referenceQuery!).rows.map((r) => r[2]);
    expect(new Set(totals).size).toBe(totals.length);
  });
});

describe("typical wrong solutions fail", () => {
  const wrong: Record<string, string[]> = {
    "sql-01-select": ["SELECT * FROM customers;", "SELECT city, name FROM customers;"],
    "sql-02-where": [
      "SELECT account_number, balance FROM accounts;",
      "SELECT account_number, balance FROM accounts WHERE balance > 100000;",
    ],
    "sql-03-and-between": [
      "SELECT id, account_id, booked_at, amount FROM transactions WHERE type = 'payment' AND booked_at BETWEEN '2026-03-01' AND '2026-03-31' AND amount >= 5000;",
      "SELECT id, account_id, booked_at, amount FROM transactions WHERE booked_at BETWEEN '2026-03-01' AND '2026-03-31' AND amount > 5000;",
    ],
    "sql-04-order-limit": [
      "SELECT id, amount FROM transactions WHERE type = 'payment' ORDER BY amount ASC LIMIT 5;",
      "SELECT id, amount FROM transactions WHERE type = 'payment' LIMIT 5;",
    ],
    "sql-05-aggregates": [
      "SELECT COUNT(*) AS payments_count, SUM(amount) AS total, AVG(amount) AS avg_amount, MIN(amount) AS min_amount, MAX(amount) AS max_amount FROM transactions;",
    ],
    "sql-07-fix-missing-where": [
      "SELECT AVG(amount) AS avg_withdrawal FROM transactions WHERE type = 'withdrawal';",
    ],
    "sql-08-group-by": [
      "SELECT account_id, COUNT(*) AS payments_count, SUM(amount) AS total FROM transactions WHERE type = 'payment' AND booked_at BETWEEN '2026-03-01' AND '2026-03-31' GROUP BY account_id;",
      "SELECT account_id, COUNT(*) AS payments_count, SUM(amount) AS total FROM transactions WHERE booked_at BETWEEN '2026-03-01' AND '2026-03-31' GROUP BY account_id ORDER BY total DESC;",
    ],
    "sql-09-fix-group-by": [
      "SELECT type, AVG(amount) AS avg_amount FROM transactions GROUP BY type;",
    ],
    "sql-10-having": [
      "SELECT account_id, SUM(amount) AS total_withdrawn FROM transactions WHERE type = 'withdrawal' AND booked_at BETWEEN '2026-03-01' AND '2026-03-31' GROUP BY account_id HAVING SUM(amount) > 3500;",
      "SELECT account_id, SUM(amount) AS total_withdrawn FROM transactions WHERE type = 'withdrawal' GROUP BY account_id HAVING SUM(amount) > 10000;",
    ],
    "sql-11-join": [
      "SELECT c.name, a.account_number FROM customers c JOIN accounts a ON a.customer_id = c.id ORDER BY c.name;",
      "SELECT c.name, a.account_number FROM customers c JOIN accounts a ON a.customer_id = c.id WHERE a.account_type = 'savings';",
    ],
    "sql-12-fix-join-duplicates": [
      "SELECT COUNT(DISTINCT t.id) AS paying_customers FROM customers c JOIN accounts a ON a.customer_id = c.id JOIN transactions t ON t.account_id = a.id WHERE t.type = 'payment' AND t.booked_at BETWEEN '2026-03-01' AND '2026-03-31';",
    ],
    "sql-13-left-join": [
      "SELECT c.id, c.name FROM customers c JOIN accounts a ON a.customer_id = c.id WHERE a.id IS NULL;",
      "SELECT c.id, c.name FROM customers c LEFT JOIN accounts a ON a.customer_id = c.id WHERE a.id = NULL;",
    ],
    "sql-14-orphans": [
      "SELECT t.id, t.account_id, t.booked_at, t.amount FROM transactions t JOIN accounts a ON a.id = t.account_id WHERE a.id IS NULL;",
      "SELECT t.id, t.account_id, t.booked_at, t.amount FROM transactions t;",
    ],
  };

  for (const [id, queries] of Object.entries(wrong)) {
    it(`${id}: wrong queries are rejected`, () => {
      const e = exercise(id);
      const expected = runQuery(db, e.referenceQuery!);
      for (const query of queries) {
        expect(evaluateResult(runQuery(db, query), expected, e.comparison!).passed, query).toBe(
          false
        );
      }
    });
  }

  it("every fix exercise starts with a query that does NOT pass", () => {
    for (const e of EXERCISES.filter((x) => x.kind === "fix")) {
      const expected = runQuery(db, e.referenceQuery!);
      expect(
        evaluateResult(runQuery(db, e.starterQuery!), expected, e.comparison!).passed,
        e.id
      ).toBe(false);
    }
  });
});

describe("alternative correct solutions pass (grading is by result, not by text)", () => {
  const alternatives: Record<string, string[]> = {
    "sql-02-where": ["select account_number, balance from accounts where account_type = 'savings'"],
    "sql-03-and-between": [
      "SELECT id, account_id, booked_at, amount FROM transactions WHERE type = 'payment' AND booked_at >= '2026-03-01' AND booked_at <= '2026-03-31' AND amount > 5000",
    ],
    "sql-13-left-join": [
      "SELECT id, name FROM customers WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE accounts.customer_id = customers.id)",
      "SELECT c.id, c.name FROM customers AS c LEFT OUTER JOIN accounts AS a ON c.id = a.customer_id WHERE a.customer_id IS NULL",
    ],
    "sql-14-orphans": [
      "SELECT id, account_id, booked_at, amount FROM transactions WHERE account_id NOT IN (SELECT id FROM accounts)",
    ],
  };
  for (const [id, queries] of Object.entries(alternatives)) {
    it(`${id}: valid alternatives pass`, () => {
      const e = exercise(id);
      const expected = runQuery(db, e.referenceQuery!);
      for (const query of queries) {
        expect(evaluateResult(runQuery(db, query), expected, e.comparison!).passed, query).toBe(
          true
        );
      }
    });
  }
});

describe("orphan transactions (exercise 14 only)", () => {
  it("exercise 14 finds exactly the two orphaned transactions", () => {
    const result = runQuery(db, exercise("sql-14-orphans").referenceQuery!);
    expect(result.rows.map((r) => r[0]).sort()).toEqual([45, 46]);
    expect(runQuery(dbClean, exercise("sql-14-orphans").referenceQuery!).rows).toHaveLength(0);
  });

  it("exercises 1-13 give identical results with and without the orphans", () => {
    for (const e of EXERCISES.filter((x) => x.order <= 13)) {
      const queries =
        e.kind === "read"
          ? [e.read!.query]
          : [e.referenceQuery!, ...(e.kind === "fix" ? [e.starterQuery!] : [])];
      for (const query of queries) {
        expect(runQuery(db, query), `${e.id}: ${query}`).toEqual(runQuery(dbClean, query));
      }
    }
  });
});

describe("exercise 6 (read: what does this query return)", () => {
  const e = exercise("sql-06-read-and-or");

  it("the marked option equals the real result; the others do not", () => {
    const actual = runQuery(db, e.read!.query);
    expect(actual.columns).toEqual(e.read!.columns);
    e.read!.options.forEach((option, index) => {
      const same = JSON.stringify(option.rows) === JSON.stringify(actual.rows);
      expect(same, `option ${index}`).toBe(index === e.read!.correctIndex);
    });
  });

  it("evaluates the selected option", () => {
    expect(evaluateReadAnswer(e, e.read!.correctIndex).passed).toBe(true);
    expect(evaluateReadAnswer(e, 0).passed).toBe(false);
  });
});

describe("explanations stay consistent with the data", () => {
  it("exercise 13: INNER JOIN returns 15 rows, LEFT JOIN 17 (as the explanation says)", () => {
    const inner = runQuery(
      db,
      "SELECT c.id FROM customers c JOIN accounts a ON a.customer_id = c.id"
    );
    const left = runQuery(
      db,
      "SELECT c.id FROM customers c LEFT JOIN accounts a ON a.customer_id = c.id"
    );
    expect(inner.rows).toHaveLength(15);
    expect(left.rows).toHaveLength(17);
    const text = exercise("sql-13-left-join").explanation;
    expect(text).toContain("15 řádků");
    expect(text).toContain("17 řádků");
  });

  it("exercise 9 explains the PostgreSQL vs SQLite difference", () => {
    const text = exercise("sql-09-fix-group-by").explanation;
    expect(text).toContain("PostgreSQL");
    expect(text).toContain("SQLite");
  });
});
