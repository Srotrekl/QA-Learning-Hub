import { INIT_TIMEOUT_MS, QUERY_TIMEOUT_MS } from "@/lib/labs/sql/limits";
import {
  responseSchema,
  type EngineOutcomeMessage,
  type WorkerRequest,
  type WorkerResponse,
} from "@/lib/labs/sql/protocol";
import { validateQuery } from "@/lib/labs/sql/validate";

/**
 * Page-side controller of the SQL Worker.
 *  - validates the query BEFORE it is sent (fast feedback, Worker is not even started for junk),
 *  - starts the Worker lazily (the WASM is only loaded when the SQL Lab is used),
 *  - terminates the Worker when a query exceeds the timeout; the next query gets a fresh
 *    Worker and therefore a clean database,
 *  - treats every message from the Worker as untrusted and validates it.
 */

export type WorkerLike = {
  postMessage(message: WorkerRequest): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
};

export type RunOutcome =
  | EngineOutcomeMessage
  | { status: "timeout"; message: string }
  | { status: "unavailable"; message: string };

type Exchange =
  | { kind: "message"; message: WorkerResponse }
  | { kind: "timeout" }
  | { kind: "failed"; message: string };

export type RunnerOptions = {
  createWorker: () => WorkerLike;
  queryTimeoutMs?: number;
  initTimeoutMs?: number;
};

export class SqlRunner {
  private worker: WorkerLike | null = null;
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly createWorker: () => WorkerLike;
  private readonly queryTimeoutMs: number;
  private readonly initTimeoutMs: number;

  constructor(options: RunnerOptions) {
    this.createWorker = options.createWorker;
    this.queryTimeoutMs = options.queryTimeoutMs ?? QUERY_TIMEOUT_MS;
    this.initTimeoutMs = options.initTimeoutMs ?? INIT_TIMEOUT_MS;
  }

  /** Runs one read-only query. Never rejects; all problems are returned as an outcome. */
  run(sql: string): Promise<RunOutcome> {
    const validation = validateQuery(sql);
    if (!validation.ok) {
      return Promise.resolve({
        status: "rejected",
        code: validation.code,
        message: validation.message,
      });
    }
    return this.enqueue(() => this.execute(validation.sql));
  }

  /** Starts the Worker and loads the SQL engine in advance (called when the SQL Lab opens). */
  warmUp(): Promise<boolean> {
    return this.enqueue(async () => (await this.ensureWorker()) !== null);
  }

  /** Restores a clean database. Without a running Worker there is nothing to restore. */
  reset(): Promise<void> {
    return this.enqueue(async () => {
      const worker = this.worker;
      if (!worker) return;
      const id = this.nextId++;
      const exchange = await this.exchange(
        worker,
        () => worker.postMessage({ type: "reset", id }),
        (message) => message.type === "done" && message.id === id,
        this.queryTimeoutMs
      );
      // If the reset itself fails, dropping the Worker also yields a clean database.
      if (exchange.kind !== "message") this.kill();
    });
  }

  dispose(): void {
    this.kill();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task, task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private kill(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private async ensureWorker(): Promise<WorkerLike | null> {
    if (this.worker) return this.worker;
    let worker: WorkerLike;
    try {
      worker = this.createWorker();
    } catch {
      return null;
    }
    this.worker = worker;
    const exchange = await this.exchange(
      worker,
      null,
      (m) => m.type === "ready",
      this.initTimeoutMs
    );
    if (exchange.kind !== "message") {
      this.kill();
      return null;
    }
    return worker;
  }

  private async execute(sql: string): Promise<RunOutcome> {
    const worker = await this.ensureWorker();
    if (!worker) {
      return {
        status: "unavailable",
        message: "SQL engine se nepodařilo načíst. Zkus stránku obnovit.",
      };
    }
    const id = this.nextId++;
    const exchange = await this.exchange(
      worker,
      () => worker.postMessage({ type: "run", id, sql }),
      (message) => message.type === "done" && message.id === id,
      this.queryTimeoutMs
    );

    if (exchange.kind === "timeout") {
      this.kill(); // hard stop: the only reliable way to end a runaway query
      return {
        status: "timeout",
        message: `Dotaz běžel déle než ${this.queryTimeoutMs / 1000} s a byl ukončen. Databáze byla obnovena.`,
      };
    }
    if (exchange.kind === "failed") {
      this.kill();
      return { status: "unavailable", message: "SQL engine selhal. Zkus dotaz spustit znovu." };
    }
    const message = exchange.message;
    if (message.type !== "done" || message.outcome.status === "reset") {
      this.kill();
      return { status: "unavailable", message: "SQL engine vrátil neočekávanou odpověď." };
    }
    return message.outcome;
  }

  /** Sends one request and waits for the matching response, a failure, or the timeout. */
  private exchange(
    worker: WorkerLike,
    send: (() => void) | null,
    match: (message: WorkerResponse) => boolean,
    timeoutMs: number
  ): Promise<Exchange> {
    return new Promise((resolve) => {
      const finish = (result: Exchange) => {
        clearTimeout(timer);
        worker.onmessage = null;
        worker.onerror = null;
        resolve(result);
      };
      const timer = setTimeout(() => finish({ kind: "timeout" }), timeoutMs);
      worker.onmessage = (event) => {
        const parsed = responseSchema.safeParse(event.data);
        if (!parsed.success) {
          finish({ kind: "failed", message: "Neplatná odpověď z Workeru." });
        } else if (parsed.data.type === "fatal") {
          finish({ kind: "failed", message: parsed.data.message });
        } else if (match(parsed.data)) {
          finish({ kind: "message", message: parsed.data });
        }
      };
      worker.onerror = () => finish({ kind: "failed", message: "Worker selhal." });
      send?.();
    });
  }
}

/** Creates the real Worker. Kept separate so unit tests can inject a fake one. */
export function createSqlWorker(): WorkerLike {
  return new Worker(new URL("./sql.worker.ts", import.meta.url)) as unknown as WorkerLike;
}
