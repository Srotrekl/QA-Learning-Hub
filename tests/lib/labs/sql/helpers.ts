import initSqlJs, { type Database } from "sql.js";
import { ORPHAN_TRANSACTION_IDS, SCHEMA_SQL, SEED_SQL } from "@/content/labs/sql/seed";
import type { QueryResult, SqlValue } from "@/lib/labs/sql/schemas";

// TEST HELPER ONLY. It runs trusted reference queries from our own content files in Node.
// It is NOT the browser runtime and has none of its safety controls (those come separately).

let sqlPromise: ReturnType<typeof initSqlJs> | undefined;

export async function createDb(options: { withoutOrphans?: boolean } = {}): Promise<Database> {
  sqlPromise ??= initSqlJs();
  const SQL = await sqlPromise;
  const db = new SQL.Database();
  db.run(SCHEMA_SQL);
  db.run(SEED_SQL);
  if (options.withoutOrphans) {
    db.run(`DELETE FROM transactions WHERE id IN (${ORPHAN_TRANSACTION_IDS.join(",")})`);
  }
  return db;
}

export function runQuery(db: Database, sql: string): QueryResult {
  const statement = db.prepare(sql);
  try {
    const columns = statement.getColumnNames();
    const rows: SqlValue[][] = [];
    while (statement.step()) {
      rows.push(statement.get() as SqlValue[]);
    }
    return { columns, rows };
  } finally {
    statement.free();
  }
}
