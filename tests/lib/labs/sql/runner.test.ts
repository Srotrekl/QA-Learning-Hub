import { describe, expect, it } from "vitest";
import { MAX_ROWS } from "@/lib/labs/sql/limits";
import { SqlRunner, type WorkerLike } from "@/lib/labs/sql/runner";
import type { WorkerRequest } from "@/lib/labs/sql/protocol";

type Behavior = "answer" | "hang" | "malformed" | "fatal" | "never-ready" | "wrong-id" | "huge";

class FakeWorker implements WorkerLike {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  terminated = false;
  requests: WorkerRequest[] = [];

  constructor(private readonly behavior: Behavior) {
    FakeWorker.instances.push(this);
    if (behavior !== "never-ready") {
      queueMicrotask(() => this.emit({ type: "ready" }));
    }
  }

  emit(data: unknown) {
    if (!this.terminated) this.onmessage?.({ data });
  }

  postMessage(request: WorkerRequest) {
    this.requests.push(request);
    if (request.type === "reset") {
      setTimeout(
        () => this.emit({ type: "done", id: request.id, outcome: { status: "reset" } }),
        0
      );
      return;
    }
    const okOutcome = {
      status: "ok",
      result: { columns: ["x"], rows: [[1]] },
      truncated: false,
      durationMs: 1,
    };
    setTimeout(() => {
      switch (this.behavior) {
        case "answer":
          return this.emit({ type: "done", id: request.id, outcome: okOutcome });
        case "malformed":
          return this.emit({ nonsense: true });
        case "fatal":
          return this.emit({ type: "fatal", message: "boom" });
        case "wrong-id":
          return this.emit({ type: "done", id: request.id + 100, outcome: okOutcome });
        case "huge":
          return this.emit({
            type: "done",
            id: request.id,
            outcome: {
              ...okOutcome,
              result: { columns: ["x"], rows: Array.from({ length: MAX_ROWS + 1 }, () => [1]) },
            },
          });
        default:
          return undefined; // "hang": never answers
      }
    }, 0);
  }

  terminate() {
    this.terminated = true;
  }
}

function makeRunner(
  behavior: Behavior,
  options: { queryTimeoutMs?: number; initTimeoutMs?: number } = {}
) {
  FakeWorker.instances = [];
  return new SqlRunner({
    createWorker: () => new FakeWorker(behavior),
    queryTimeoutMs: options.queryTimeoutMs ?? 50,
    initTimeoutMs: options.initTimeoutMs ?? 50,
  });
}

describe("SqlRunner", () => {
  it("rejects an invalid query on the page without ever starting the Worker", async () => {
    const runner = makeRunner("answer");
    const outcome = await runner.run("DROP TABLE customers");
    expect(outcome).toMatchObject({ status: "rejected", code: "not-select" });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("starts the Worker lazily and reuses it", async () => {
    const runner = makeRunner("answer");
    expect(FakeWorker.instances).toHaveLength(0);
    const first = await runner.run("SELECT 1");
    const second = await runner.run("SELECT 2");
    expect(first).toMatchObject({ status: "ok", result: { rows: [[1]] } });
    expect(second.status).toBe("ok");
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].requests.map((r) => r.type)).toEqual(["run", "run"]);
  });

  it("terminates the Worker on timeout and uses a fresh one afterwards", async () => {
    const runner = makeRunner("hang");
    const outcome = await runner.run("SELECT 1");
    expect(outcome).toMatchObject({ status: "timeout" });
    expect(FakeWorker.instances[0].terminated).toBe(true);

    await runner.run("SELECT 1");
    expect(FakeWorker.instances).toHaveLength(2); // clean Worker = clean database
  });

  it("reports unavailable (and kills the Worker) when it never becomes ready", async () => {
    const runner = makeRunner("never-ready");
    const outcome = await runner.run("SELECT 1");
    expect(outcome.status).toBe("unavailable");
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });

  it("treats a malformed message from the Worker as a failure", async () => {
    const runner = makeRunner("malformed");
    expect((await runner.run("SELECT 1")).status).toBe("unavailable");
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });

  it("treats a fatal message from the Worker as a failure", async () => {
    const runner = makeRunner("fatal");
    expect((await runner.run("SELECT 1")).status).toBe("unavailable");
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });

  it("ignores answers to a different request id", async () => {
    const runner = makeRunner("wrong-id");
    expect((await runner.run("SELECT 1")).status).toBe("timeout");
  });

  it("rejects an oversized result (cap enforced again on the page side)", async () => {
    const runner = makeRunner("huge");
    expect((await runner.run("SELECT 1")).status).toBe("unavailable");
  });

  it("runs queries one at a time, in order", async () => {
    const runner = makeRunner("answer");
    const [a, b, c] = await Promise.all([
      runner.run("SELECT 1"),
      runner.run("SELECT 2"),
      runner.run("SELECT 3"),
    ]);
    expect([a.status, b.status, c.status]).toEqual(["ok", "ok", "ok"]);
    const ids = FakeWorker.instances[0].requests.map((r) => r.id);
    expect(ids).toEqual([...ids].sort((x, y) => x - y));
    expect(new Set(ids).size).toBe(3);
  });

  it("does not start a Worker just to reset", async () => {
    const runner = makeRunner("answer");
    await runner.reset();
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("sends a reset to a running Worker", async () => {
    const runner = makeRunner("answer");
    await runner.run("SELECT 1");
    await runner.reset();
    expect(FakeWorker.instances[0].requests.map((r) => r.type)).toEqual(["run", "reset"]);
    expect(FakeWorker.instances[0].terminated).toBe(false);
  });

  it("dispose() terminates the Worker", async () => {
    const runner = makeRunner("answer");
    await runner.run("SELECT 1");
    runner.dispose();
    expect(FakeWorker.instances[0].terminated).toBe(true);
  });
});
