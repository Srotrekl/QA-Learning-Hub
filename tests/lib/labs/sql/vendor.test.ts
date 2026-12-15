// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const sha256 = (path: string) =>
  createHash("sha256")
    .update(readFileSync(join(root, path)))
    .digest("hex");

describe("self-hosted sql.js WASM", () => {
  it("public copy is identical to the installed sql.js build (no drift after an upgrade)", () => {
    expect(sha256("public/vendor/sql.js/sql-wasm-browser.wasm")).toBe(
      sha256("node_modules/sql.js/dist/sql-wasm-browser.wasm")
    );
  });

  it("sql.js is pinned to an exact version", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies["sql.js"]).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("ships the sql.js license next to the WASM file", () => {
    expect(readFileSync(join(root, "public/vendor/sql.js/LICENSE"), "utf8")).toContain("MIT");
  });
});
