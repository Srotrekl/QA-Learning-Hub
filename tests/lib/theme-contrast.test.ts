import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 2.x contrast check of the design tokens in app/globals.css, for both themes.
// The tokens are read from the CSS itself, so a color change that breaks contrast fails here
// before it reaches the browser tests.

const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\r\n/g, "\n");

function block(opening: string): string {
  const start = css.indexOf(opening);
  if (start === -1) throw new Error(`block not found: ${opening}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("\n}", open);
  return css.slice(open + 1, close);
}

function tokens(body: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of body.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)) {
    result[match[1]] = match[2].trim();
  }
  return result;
}

const dark = tokens(block("@theme inline"));
const light = tokens(block('[data-theme="light"] {'));
const forceDark = tokens(block('[data-theme="light"] .force-dark'));

type Rgba = [number, number, number, number];

function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(value);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), Number(rgba[4])];
  throw new Error(`unsupported color: ${value}`);
}

function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1) as Rgba;
}

function luminance([r, g, b]: Rgba): number {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function ratio(fg: Rgba, bg: Rgba): number {
  const [x, y] = [luminance(fg), luminance(bg)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// [foreground token, background token, why]
const TEXT_PAIRS: [string, string, string][] = [
  ["text-primary", "bg-base", "body text"],
  ["text-primary", "bg-surface", "text on cards and panels"],
  ["text-primary", "bg-elevated", "text on buttons/toggles"],
  ["text-secondary", "bg-base", "secondary text"],
  ["text-secondary", "bg-surface", "secondary text on panels"],
  ["text-secondary", "bg-elevated", "toggle label"],
  ["text-muted", "bg-base", "muted text"],
  ["text-muted", "bg-surface", "muted text on panels (also SQL comments)"],
  ["accent", "bg-base", "links and headings in accent color"],
  ["accent", "bg-surface", "accent on panels (also SQL keywords)"],
  ["accent-hover", "bg-surface", "SQL numbers"],
  ["pass", "bg-surface", "success text (also SQL strings)"],
  ["pass", "bg-base", "success text"],
  ["fail", "bg-surface", "error text"],
  ["fail", "bg-base", "error text"],
  ["on-accent", "accent", "button label"],
  ["on-accent", "accent-hover", "button label on hover"],
];

function check(theme: Record<string, string>) {
  const get = (name: string) => parse(theme[name]);
  const failures: string[] = [];
  for (const [fg, bg, why] of TEXT_PAIRS) {
    const value = ratio(get(fg), get(bg));
    if (value < 4.5) failures.push(`${fg} on ${bg} (${why}): ${value.toFixed(2)}`);
  }
  // accent-dim is translucent: check text on it laid over each surface it can appear on
  for (const surface of ["bg-base", "bg-surface", "bg-elevated"]) {
    const dim = over(get("accent-dim"), get(surface));
    for (const fg of ["text-primary", "accent"]) {
      const value = ratio(get(fg), dim);
      if (value < 4.5) failures.push(`${fg} on accent-dim over ${surface}: ${value.toFixed(2)}`);
    }
  }
  return failures;
}

describe("design token contrast", () => {
  it("dark theme meets AA for all listed pairs", () => {
    expect(check(dark)).toEqual([]);
  });

  it("light theme meets AA for all listed pairs", () => {
    expect(check({ ...dark, ...light })).toEqual([]);
  });

  it("light theme defines every token the dark theme defines", () => {
    expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort());
  });

  it(".force-dark restores exactly the dark values (code blocks stay dark in light mode)", () => {
    expect(forceDark).toEqual(dark);
  });
});

describe("CodeMirror highlighting", () => {
  it("uses only design tokens, no hard-coded colors, so it follows the theme", () => {
    const source = readFileSync(
      path.join(root, "components/labs/sql/CodeMirrorEditor.tsx"),
      "utf8"
    );
    const start = source.indexOf("HighlightStyle.define");
    const end = source.indexOf("]);", start);
    const highlight = source.slice(start, end);
    expect(highlight).toContain("var(--color-");
    expect(highlight).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    const theme = source.slice(source.indexOf("EditorView.theme"), source.indexOf("type Props"));
    expect(theme).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
