import initSqlJs from "sql.js";
import { createEngine } from "@/lib/labs/sql/engine";
import { requestSchema, type WorkerResponse } from "@/lib/labs/sql/protocol";

// Web Worker entry. It runs SQLite (WASM) away from the UI thread, so a slow query cannot freeze
// the page and the page can simply terminate this Worker when a query takes too long.
// The WASM file is served from our own origin (public/vendor/sql.js), never from a CDN.

type WorkerScope = {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: { data: unknown }) => void) | null;
};
const scope = self as unknown as WorkerScope;

async function start(): Promise<void> {
  const SQL = await initSqlJs({ locateFile: () => "/vendor/sql.js/sql-wasm-browser.wasm" });
  const engine = createEngine(SQL);

  scope.onmessage = (event) => {
    const parsed = requestSchema.safeParse(event.data);
    if (!parsed.success) {
      scope.postMessage({ type: "fatal", message: "Neplatný požadavek pro SQL Worker." });
      return;
    }
    const request = parsed.data;
    if (request.type === "reset") {
      engine.reset();
      scope.postMessage({ type: "done", id: request.id, outcome: { status: "reset" } });
      return;
    }
    scope.postMessage({ type: "done", id: request.id, outcome: engine.run(request.sql) });
  };

  scope.postMessage({ type: "ready" });
}

start().catch(() => {
  scope.postMessage({ type: "fatal", message: "SQL engine se nepodařilo načíst." });
});
