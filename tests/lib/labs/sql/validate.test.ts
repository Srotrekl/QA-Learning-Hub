import { describe, expect, it } from "vitest";
import { MAX_QUERY_LENGTH } from "@/lib/labs/sql/limits";
import { validateQuery, type RejectCode } from "@/lib/labs/sql/validate";

const accepted = (sql: string) => expect(validateQuery(sql), sql).toMatchObject({ ok: true });
const rejected = (sql: string, code: RejectCode) =>
  expect(validateQuery(sql), sql).toMatchObject({ ok: false, code });

describe("validateQuery: accepts normal read-only queries", () => {
  it.each([
    "SELECT * FROM customers",
    "select name, city from customers where city = 'Ostrava';",
    "SELECT 1;;",
    "-- komentář\nSELECT 1",
    "/* komentář */ SELECT 1",
    "SELECT c.name FROM customers c LEFT JOIN accounts a ON a.customer_id = c.id WHERE a.id IS NULL",
    "WITH march AS (SELECT * FROM transactions WHERE booked_at LIKE '2026-03%') SELECT COUNT(*) FROM march",
    "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 10) SELECT n FROM r",
    "SELECT REPLACE(name, 'a', 'b') FROM customers",
    "SELECT 'DROP TABLE customers; DELETE FROM accounts'",
    "SELECT 'it''s; fine; PRAGMA x'",
    'SELECT name AS "insert", city AS "delete" FROM customers',
    "SELECT name AS [update] FROM customers",
    "SELECT 1 -- ; DROP TABLE x",
    "SELECT /* ; DROP TABLE x; */ 1",
    "SELECT * FROM sqlite_master",
    "SELECT COUNT(DISTINCT c.id) FROM customers c",
  ])("accepts %s", (sql) => accepted(sql));
});

describe("validateQuery: rejects writes and schema changes", () => {
  it.each([
    "INSERT INTO customers VALUES (99, 'x', 'y', '2026-01-01')",
    "UPDATE accounts SET balance = 0",
    "DELETE FROM transactions",
    "DROP TABLE customers",
    "ALTER TABLE customers ADD COLUMN x TEXT",
    "CREATE TABLE t (x INTEGER)",
    "CREATE TEMP TABLE t AS SELECT * FROM customers",
    "CREATE VIEW v AS SELECT 1",
    "REPLACE INTO customers VALUES (1, 'x', 'y', '2026-01-01')",
    "VACUUM",
    "VACUUM INTO 'x.db'",
    "REINDEX",
    "ANALYZE",
  ])("rejects %s", (sql) => {
    expect(validateQuery(sql).ok).toBe(false);
  });

  it.each([
    "WITH x AS (SELECT 1) DELETE FROM customers",
    "WITH x AS (SELECT 1) INSERT INTO customers SELECT * FROM customers",
    "WITH x AS (SELECT 1) UPDATE accounts SET balance = 0",
    "WITH x AS (SELECT 1) REPLACE INTO customers SELECT * FROM customers",
    "SELECT 1 WHERE EXISTS (SELECT 1) ; DELETE FROM customers",
  ])("rejects a write hidden behind WITH / a leading SELECT: %s", (sql) => {
    expect(validateQuery(sql).ok).toBe(false);
  });

  it("uses the right reject codes", () => {
    rejected("DROP TABLE customers", "not-select");
    rejected("WITH x AS (SELECT 1) DELETE FROM customers", "forbidden-keyword");
    rejected("WITH x AS (SELECT 1) REPLACE INTO customers SELECT 1", "forbidden-keyword");
  });
});

describe("validateQuery: dangerous statements and PRAGMA", () => {
  it.each([
    "ATTACH DATABASE 'x.db' AS x",
    "DETACH DATABASE x",
    "PRAGMA query_only = OFF",
    "PRAGMA writable_schema = ON",
    "pragma table_info(customers)",
    "BEGIN",
    "COMMIT",
    "ROLLBACK",
    "SAVEPOINT a",
    "RELEASE a",
    "EXPLAIN SELECT 1",
  ])("rejects %s", (sql) => {
    expect(validateQuery(sql).ok).toBe(false);
  });

  it("rejects dangerous keywords hidden inside an otherwise valid SELECT", () => {
    rejected(
      "SELECT 1 FROM customers WHERE 1 = 1 UNION SELECT 1 PRAGMA query_only",
      "forbidden-keyword"
    );
  });

  it.each([
    "SELECT load_extension('evil')",
    "SELECT LOAD_EXTENSION ('evil')",
    "SELECT load_extension/**/('evil')",
    "SELECT \"load_extension\"('evil')",
    "SELECT [load_extension]('evil')",
    "SELECT `load_extension`('evil')",
    "SELECT readfile('/etc/passwd')",
    "SELECT writefile('x', 'y')",
    "SELECT fts3_tokenizer('x')",
    "SELECT zeroblob(1000000000)",
    "SELECT randomblob(1000000000)",
    "SELECT edit('x')",
  ])("rejects forbidden function: %s", (sql) => {
    rejected(sql, "forbidden-function");
  });

  it("allows the same words when they are not function calls (e.g. a column alias or text)", () => {
    accepted("SELECT 'load_extension' AS note");
    accepted('SELECT 1 AS "zeroblob"');
  });
});

describe("validateQuery: multiple statements", () => {
  it.each([
    "SELECT 1; SELECT 2",
    "SELECT 1; DROP TABLE customers",
    "SELECT 1;DELETE FROM customers",
    "SELECT 1; -- comment\nSELECT 2",
    "SELECT 1; SELECT 2",
    "SELECT 1; /* x */ SELECT 2",
  ])("rejects %s", (sql) => {
    rejected(sql, "multiple-statements");
  });

  it("does not split on semicolons inside strings, identifiers or comments", () => {
    accepted("SELECT ';' AS x");
    accepted('SELECT 1 AS "a;b"');
    accepted("SELECT 1 /* ; */");
    accepted("SELECT 1 -- ;");
  });
});

describe("validateQuery: input hygiene", () => {
  it("rejects empty or comment-only queries", () => {
    rejected("", "empty");
    rejected("   \n\t ", "empty");
    rejected("-- jen komentář", "empty");
    rejected("/* nic */", "empty");
    rejected(";", "empty");
  });

  it("rejects queries over the length limit and accepts exactly the limit", () => {
    const base = "SELECT 1 -- ";
    accepted(base + "x".repeat(MAX_QUERY_LENGTH - base.length));
    rejected(base + "x".repeat(MAX_QUERY_LENGTH - base.length + 1), "too-long");
  });

  it("rejects NUL and control characters", () => {
    rejected("SELECT 1\u0000; DROP TABLE customers", "invalid-character");
    rejected("SELECT\u0007 1", "invalid-character");
    rejected("SELECT 1\u007f", "invalid-character");
  });

  it("rejects unterminated strings, identifiers and block comments", () => {
    rejected("SELECT 'abc", "unterminated");
    rejected('SELECT "abc', "unterminated");
    rejected("SELECT [abc", "unterminated");
    rejected("SELECT 1 /* nekonec", "unterminated");
  });

  it("does not let an unterminated string hide a statement", () => {
    rejected("SELECT 'a; DROP TABLE customers", "unterminated");
  });

  it("is case-insensitive and tolerant of odd whitespace for keywords", () => {
    expect(validateQuery("SeLeCt 1\n\t;").ok).toBe(true);
    expect(validateQuery("sElEcT 1; dRoP TABLE x").ok).toBe(false);
    expect(validateQuery("SELECT\n1\nFROM\ncustomers\nWHERE\n1=1\nOR\nid\nIN\n(1)").ok).toBe(true);
  });

  it("is deterministic and pure", () => {
    const sql = "SELECT 1; SELECT 2";
    expect(validateQuery(sql)).toEqual(validateQuery(sql));
  });
});
