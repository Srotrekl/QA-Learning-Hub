// @vitest-environment node
import initSqlJs, { type SqlJsStatic } from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createEngine,
  createHardenedDatabaseForTests,
  executeUnchecked,
} from "@/lib/labs/sql/engine";
import { MAX_CELL_LENGTH, MAX_ROWS } from "@/lib/labs/sql/limits";

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

describe("engine: normal use", () => {
  it("runs a SELECT and returns columns and rows", () => {
    const engine = createEngine(SQL);
    const outcome = engine.run("SELECT id, name FROM customers ORDER BY id LIMIT 2");
    expect(outcome).toMatchObject({ status: "ok", truncated: false });
    if (outcome.status !== "ok") return;
    expect(outcome.result.columns).toEqual(["id", "name"]);
    expect(outcome.result.rows).toEqual([
      [1, "Jan Novák"],
      [2, "Petra Svobodová"],
    ]);
  });

  it("returns an empty result with column names when no row matches", () => {
    const outcome = createEngine(SQL).run("SELECT id FROM customers WHERE id < 0");
    expect(outcome).toMatchObject({ status: "ok", result: { columns: ["id"], rows: [] } });
  });

  it("keeps NULL as null and shows BLOBs as a placeholder", () => {
    const outcome = createEngine(SQL).run("SELECT NULL AS a, x'0102' AS b");
    expect(outcome).toMatchObject({ status: "ok", result: { rows: [[null, "[BLOB 2 B]"]] } });
  });

  it("reports SQLite errors as text instead of throwing", () => {
    const engine = createEngine(SQL);
    expect(engine.run("SELECT nope FROM customers")).toMatchObject({ status: "error" });
    expect(engine.run("SELEC 1")).toMatchObject({ status: "rejected", code: "not-select" });
    expect(engine.run("SELECT * FROM")).toMatchObject({ status: "error" });
    expect(engine.run("SELECT * FROM does_not_exist")).toMatchObject({ status: "error" });
  });
});

describe("engine layer 1: validation runs before execution", () => {
  it.each([
    "DELETE FROM customers",
    "SELECT 1; DELETE FROM customers",
    "ATTACH DATABASE ':memory:' AS x",
    "PRAGMA query_only = OFF",
    "WITH x AS (SELECT 1) DELETE FROM customers",
    "SELECT load_extension('x')",
  ])("rejects %s without touching the database", (sql) => {
    const engine = createEngine(SQL);
    expect(engine.run(sql).status).toBe("rejected");
    // data is intact
    expect(engine.run("SELECT COUNT(*) FROM customers")).toMatchObject({
      result: { rows: [[12]] },
    });
  });
});

describe("engine layer 2: the database itself is read-only (validator bypassed on purpose)", () => {
  it.each([
    "DELETE FROM customers",
    "UPDATE accounts SET balance = 0",
    "INSERT INTO customers VALUES (99, 'x', 'y', '2026-01-01')",
    "DROP TABLE customers",
    "CREATE TABLE evil (x INTEGER)",
    "CREATE TEMP TABLE evil (x INTEGER)",
    "ALTER TABLE customers ADD COLUMN x TEXT",
  ])("refuses %s even without validation", (sql) => {
    const db = createHardenedDatabaseForTests(SQL);
    const outcome = executeUnchecked(db, sql);
    expect(outcome.status, sql).toBe("error");
    expect(executeUnchecked(db, "SELECT COUNT(*) FROM customers")).toMatchObject({
      result: { rows: [[12]] },
    });
  });

  it("documents the limit of layer 2: PRAGMA can switch it off, which is why layer 1 rejects PRAGMA", () => {
    const db = createHardenedDatabaseForTests(SQL);
    executeUnchecked(db, "PRAGMA query_only = OFF");
    expect(executeUnchecked(db, "DELETE FROM customers").status).toBe("ok");
    // ...and through the engine the same PRAGMA never reaches the database:
    const engine = createEngine(SQL);
    expect(engine.run("PRAGMA query_only = OFF").status).toBe("rejected");
  });
});

describe("engine layer 3: memory cap", () => {
  it.each([
    "SELECT length(printf('%900000000s', 'x'))",
    "SELECT length(hex(printf('%200000000s', 'x')))",
    "WITH RECURSIVE r(s) AS (SELECT 'xxxxxxxxxx' UNION ALL SELECT s || s FROM r WHERE length(s) < 900000000) SELECT length(s) FROM r ORDER BY 1 DESC LIMIT 1",
  ])("fails fast with an error instead of allocating huge memory: %s", (sql) => {
    const engine = createEngine(SQL);
    const started = Date.now();
    const outcome = engine.run(sql);
    expect(outcome).toMatchObject({ status: "error" });
    if (outcome.status === "error") expect(outcome.message).toMatch(/out of memory/i);
    expect(Date.now() - started).toBeLessThan(1500);
    // the engine is still usable afterwards
    expect(engine.run("SELECT COUNT(*) FROM customers")).toMatchObject({
      result: { rows: [[12]] },
    });
  });

  it("a user query cannot raise the limit (PRAGMA is rejected)", () => {
    expect(createEngine(SQL).run("PRAGMA hard_heap_limit = 0").status).toBe("rejected");
  });
});

describe("engine layer 4: result caps", () => {
  it("caps the number of rows and flags truncation", () => {
    const outcome = createEngine(SQL).run(
      "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 5000) SELECT n FROM r"
    );
    expect(outcome.status).toBe("ok");
    if (outcome.status !== "ok") return;
    expect(outcome.result.rows).toHaveLength(MAX_ROWS);
    expect(outcome.truncated).toBe(true);
  });

  it("does not flag truncation when the result has exactly MAX_ROWS rows", () => {
    const outcome = createEngine(SQL).run(
      `WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < ${MAX_ROWS}) SELECT n FROM r`
    );
    expect(outcome).toMatchObject({ status: "ok", truncated: false });
    if (outcome.status === "ok") expect(outcome.result.rows).toHaveLength(MAX_ROWS);
  });

  it("caps long text cells and flags truncation", () => {
    const outcome = createEngine(SQL).run("SELECT printf('%2000s', 'x') AS big");
    expect(outcome.status).toBe("ok");
    if (outcome.status !== "ok") return;
    const cell = outcome.result.rows[0][0] as string;
    expect(cell.length).toBe(MAX_CELL_LENGTH + 1);
    expect(outcome.truncated).toBe(true);
  });
});

describe("engine: reset", () => {
  it("restores a clean database and keeps it read-only afterwards", () => {
    const engine = createEngine(SQL);
    engine.reset();
    expect(engine.run("SELECT COUNT(*) FROM transactions")).toMatchObject({
      result: { rows: [[46]] },
    });
    expect(engine.run("DELETE FROM transactions").status).toBe("rejected");
    engine.close();
  });
});
