import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// House style for texts shown to users: no em dash (U+2014) and no en dash (U+2013).
// Use a period, a colon, a comma or the word "to" instead.
// Exception: the glyph "—" that the Bug Hunt form shows for an empty message is data
// (it is part of that exercise's specification), not punctuation.

const ROOT = process.cwd();
const dash = /[\u2013\u2014]/;

function filesIn(dir: string, extension: RegExp): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesIn(join(dir, entry.name), extension)
      : extension.test(entry.name)
        ? [join(dir, entry.name)]
        : []
  );
}

const userFacing = [
  ...filesIn("messages", /\.ts$/),
  ...filesIn("content/topics", /\.ts$/),
  ...filesIn("content/labs", /\.json$/),
  "app/about/page.tsx",
  "components/Quiz.tsx",
  "components/CodeRunner.tsx",
  "README.md",
];

describe("user-facing texts contain no em or en dashes", () => {
  it.each(userFacing)("%s", (file) => {
    const text = readFileSync(join(ROOT, file), "utf8").replaceAll("\u201e\u2014\u201c", "");
    const lines = text
      .split(/\r?\n/)
      // code comments are not user-facing
      .filter((line) => !/^\s*(\/\/|\/\*|\*|\{\/\*)/.test(line));
    const bad = lines.filter((line) => dash.test(line));
    expect(bad).toEqual([]);
  });
});
