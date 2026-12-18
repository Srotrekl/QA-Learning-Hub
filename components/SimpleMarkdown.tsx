import type { ReactNode } from "react";

// Small markdown renderer without external dependencies. Supported blocks: headings (## ###),
// "- " list items, numbered lists (1. ), GFM tables, horizontal rules (---) and fenced code blocks. Inline: **bold**, `code`.

const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function isTableRow(line: string): boolean {
  return line.trim().startsWith("|");
}

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function Table({ header, rows }: { header: string[]; rows: string[][] }) {
  return (
    <div
      // a scrollable region must be reachable and named for keyboard users
      tabIndex={0}
      role="region"
      aria-label={`Table: ${header.join(", ")}`}
      className="overflow-x-auto rounded-md border border-[var(--color-border)]"
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[var(--color-bg-elevated)]">
          <tr>
            {header.map((cell, i) => (
              <th
                key={i}
                scope="col"
                className="border-b border-[var(--color-border)] px-3 py-2 font-semibold text-[var(--color-text-primary)]"
              >
                <InlineMarkdown text={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b border-[var(--color-border)] last:border-b-0">
              {row.map((cell, c) => (
                <td
                  key={c}
                  className="px-3 py-2 leading-relaxed text-[var(--color-text-secondary)]"
                >
                  <InlineMarkdown text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SimpleMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const key = blocks.length;

    if (line.trimStart().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      blocks.push(
        <pre
          key={key}
          // scrollable regions must be reachable and named for keyboard users
          tabIndex={0}
          aria-label="Code block"
          className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 text-sm leading-relaxed text-[var(--color-text-primary)]"
        >
          <code>{code.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && TABLE_SEPARATOR.test(lines[i + 1])) {
      const header = splitCells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitCells(lines[i]));
        i++;
      }
      i--;
      blocks.push(<Table key={key} header={header} rows={rows} />);
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\. /, ""));
        i++;
      }
      i--;
      blocks.push(
        <ol key={key} className="ml-4 list-decimal">
          {items.map((item, n) => (
            <li key={n} className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
              <InlineMarkdown text={item} />
            </li>
          ))}
        </ol>
      );
      continue;
    }

    if (/^---+\s*$/.test(line)) {
      blocks.push(<hr key={key} className="my-2 border-[var(--color-border)]" />);
    } else if (line.startsWith("### ")) {
      blocks.push(
        <h3
          key={key}
          className="mt-4 text-sm font-semibold text-[var(--color-text-primary)] first:mt-0"
        >
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={key} className="mt-2 text-base font-bold text-[var(--color-text-primary)]">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("- ")) {
      blocks.push(
        <ul key={key} className="ml-4 list-disc">
          <li className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
            <InlineMarkdown text={line.slice(2)} />
          </li>
        </ul>
      );
    } else if (line.trim() === "") {
      blocks.push(<div key={key} className="h-1" />);
    } else {
      blocks.push(
        <p key={key} className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
          <InlineMarkdown text={line} />
        </p>
      );
    }
  }

  return <div className="flex flex-col gap-2">{blocks}</div>;
}

export function InlineMarkdown({ text }: { text: string }) {
  // Handle **bold** and `code`
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-semibold text-[var(--color-text-primary)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={i}
              className="rounded bg-[var(--color-bg-elevated)] px-1 py-0.5 font-mono text-xs text-[var(--color-accent)]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
