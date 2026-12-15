import type { Database, SqlJsStatic } from "sql.js";
import { SCHEMA_SQL, SEED_SQL } from "@/content/labs/sql/seed";
import { MAX_CELL_LENGTH, MAX_HEAP_BYTES, MAX_ROWS } from "@/lib/labs/sql/limits";
import type { QueryResult, SqlValue } from "@/lib/labs/sql/schemas";
import { validateQuery, type RejectCode } from "@/lib/labs/sql/validate";

/**
 * Query engine that runs INSIDE the Web Worker (it has no DOM or network access there).
 * Defense in depth, in the order a query meets the layers:
 *  1. validateQuery(): one read-only statement, no dangerous keywords/functions
 *  2. PRAGMA query_only = ON: the database refuses every write, even if layer 1 had a bug.
 *     (User queries cannot switch it off: PRAGMA is rejected by layer 1.)
 *  3. PRAGMA hard_heap_limit: SQLite cannot allocate more than MAX_HEAP_BYTES (memory bombs fail fast)
 *  4. result caps: at most MAX_ROWS rows and MAX_CELL_LENGTH characters per cell
 *  5. the Worker itself is terminated by the caller after a timeout (see runner.ts)
 * The database is an in-memory copy built from our own seed; nothing is persisted or fetched.
 */

export type EngineOutcome =
  | { status: "ok"; result: QueryResult; truncated: boolean; durationMs: number }
  | { status: "rejected"; code: RejectCode; message: string }
  | { status: "error"; message: string };

export type SqlEngine = {
  run(sql: string): EngineOutcome;
  /** Restores a clean database from the seed. */
  reset(): void;
  close(): void;
};

function buildDatabase(SQL: SqlJsStatic): Database {
  const db = new SQL.Database();
  db.run(`PRAGMA hard_heap_limit = ${MAX_HEAP_BYTES}`);
  db.run(SCHEMA_SQL);
  db.run(SEED_SQL);
  db.run("PRAGMA query_only = ON");
  return db;
}

function clampValue(value: unknown): { value: SqlValue; clipped: boolean } {
  if (value === null || typeof value === "number") return { value, clipped: false };
  if (typeof value === "string") {
    return value.length > MAX_CELL_LENGTH
      ? { value: `${value.slice(0, MAX_CELL_LENGTH)}…`, clipped: true }
      : { value, clipped: false };
  }
  if (value instanceof Uint8Array) return { value: `[BLOB ${value.length} B]`, clipped: false };
  return { value: String(value), clipped: false };
}

/** Runs a query on an existing database WITHOUT validation. Exposed for tests of layer 2/3 only. */
export function executeUnchecked(db: Database, sql: string): EngineOutcome {
  const started = performance.now();
  let statement: ReturnType<Database["prepare"]> | undefined;
  try {
    statement = db.prepare(sql);
    const columns = statement.getColumnNames();
    const rows: SqlValue[][] = [];
    let truncated = false;
    while (statement.step()) {
      if (rows.length >= MAX_ROWS) {
        truncated = true;
        break;
      }
      const row = statement.get().map((cell) => {
        const clamped = clampValue(cell);
        if (clamped.clipped) truncated = true;
        return clamped.value;
      });
      rows.push(row);
    }
    return {
      status: "ok",
      result: { columns, rows },
      truncated,
      durationMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Neznámá chyba SQL.",
    };
  } finally {
    statement?.free();
  }
}

export function createEngine(SQL: SqlJsStatic): SqlEngine {
  let db = buildDatabase(SQL);

  return {
    run(sql: string): EngineOutcome {
      const validation = validateQuery(sql);
      if (!validation.ok) {
        return { status: "rejected", code: validation.code, message: validation.message };
      }
      return executeUnchecked(db, validation.sql);
    },
    reset() {
      const fresh = buildDatabase(SQL);
      db.close();
      db = fresh;
    },
    close() {
      db.close();
    },
  };
}

/** Test hook: a raw database with the same hardening as the engine (query_only on). */
export function createHardenedDatabaseForTests(SQL: SqlJsStatic): Database {
  return buildDatabase(SQL);
}
