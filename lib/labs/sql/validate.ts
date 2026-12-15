import { MAX_QUERY_LENGTH } from "@/lib/labs/sql/limits";

/**
 * Query validator for SQL Lab: allows exactly ONE read-only statement (SELECT or WITH ... SELECT).
 *
 * This is the FIRST layer only. It works on tokens, not on a regular expression over raw text,
 * so keywords inside strings, quoted identifiers and comments are not mistaken for code.
 * It is NOT the security boundary on its own. Further layers (see sql-engine.ts / runner.ts):
 *  - the database is opened with PRAGMA query_only = ON, so writes fail even if validation is bypassed,
 *  - execution happens in a Web Worker that is terminated after a timeout,
 *  - row count and cell size of results are capped.
 */

export type RejectCode =
  | "empty"
  | "too-long"
  | "invalid-character"
  | "unterminated"
  | "multiple-statements"
  | "not-select"
  | "forbidden-keyword"
  | "forbidden-function";

export type ValidationResult =
  { ok: true; sql: string } | { ok: false; code: RejectCode; message: string };

type Token =
  | { type: "word"; value: string }
  | { type: "string" | "ident" | "number" | "punct"; value: string }
  | { type: "semicolon"; value: ";" };

/** Statement keywords that must never appear as code. `REPLACE` is handled separately (function). */
const FORBIDDEN_KEYWORDS = new Set([
  "INSERT",
  "UPDATE",
  "DELETE",
  "DROP",
  "ALTER",
  "CREATE",
  "ATTACH",
  "DETACH",
  "PRAGMA",
  "VACUUM",
  "REINDEX",
  "ANALYZE",
  "BEGIN",
  "COMMIT",
  "ROLLBACK",
  "SAVEPOINT",
  "RELEASE",
]);

/** Functions that touch the file system, load code, or allocate unbounded memory. */
const FORBIDDEN_FUNCTIONS = new Set([
  "LOAD_EXTENSION",
  "FTS3_TOKENIZER",
  "READFILE",
  "WRITEFILE",
  "EDIT",
  "ZEROBLOB",
  "RANDOMBLOB",
]);

class TokenizeError extends Error {
  constructor(
    readonly code: "unterminated" | "invalid-character",
    message: string
  ) {
    super(message);
  }
}

function isWordStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch) || ch.charCodeAt(0) > 127;
}

function isWordPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch) || ch.charCodeAt(0) > 127;
}

function tokenize(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (/\s/.test(ch)) {
      i += 1;
    } else if (ch === "-" && next === "-") {
      const end = sql.indexOf("\n", i);
      i = end === -1 ? sql.length : end + 1;
    } else if (ch === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      if (end === -1) throw new TokenizeError("unterminated", "Neukončený komentář /* ... */.");
      i = end + 2;
    } else if (ch === "'" || ch === '"' || ch === "`") {
      // '...' string, "..." / `...` quoted identifier; a doubled quote is an escaped quote.
      let j = i + 1;
      for (;;) {
        if (j >= sql.length) {
          throw new TokenizeError(
            "unterminated",
            "Neukončený text nebo identifikátor v uvozovkách."
          );
        }
        if (sql[j] === ch) {
          if (sql[j + 1] === ch) {
            j += 2;
            continue;
          }
          break;
        }
        j += 1;
      }
      tokens.push({ type: ch === "'" ? "string" : "ident", value: sql.slice(i + 1, j) });
      i = j + 1;
    } else if (ch === "[") {
      const end = sql.indexOf("]", i + 1);
      if (end === -1) throw new TokenizeError("unterminated", "Neukončený identifikátor [ ... ].");
      tokens.push({ type: "ident", value: sql.slice(i + 1, end) });
      i = end + 1;
    } else if (ch === ";") {
      tokens.push({ type: "semicolon", value: ";" });
      i += 1;
    } else if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /[0-9A-Za-z_.]/.test(sql[j])) j += 1;
      tokens.push({ type: "number", value: sql.slice(i, j) });
      i = j;
    } else if (isWordStart(ch)) {
      let j = i + 1;
      while (j < sql.length && isWordPart(sql[j])) j += 1;
      tokens.push({ type: "word", value: sql.slice(i, j) });
      i = j;
    } else {
      tokens.push({ type: "punct", value: ch });
      i += 1;
    }
  }
  return tokens;
}

function reject(code: RejectCode, message: string): ValidationResult {
  return { ok: false, code, message };
}

export function validateQuery(sql: string): ValidationResult {
  if (sql.length > MAX_QUERY_LENGTH) {
    return reject("too-long", `Dotaz je příliš dlouhý (maximum je ${MAX_QUERY_LENGTH} znaků).`);
  }
  // Control characters (incl. NUL) are never legitimate in a typed query.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(sql)) {
    return reject("invalid-character", "Dotaz obsahuje nepovolený řídicí znak.");
  }

  let tokens: Token[];
  try {
    tokens = tokenize(sql);
  } catch (error) {
    if (error instanceof TokenizeError) return reject(error.code, error.message);
    throw error;
  }

  if (tokens.length === 0 || tokens.every((token) => token.type === "semicolon")) {
    return reject("empty", "Napiš dotaz.");
  }

  // Exactly one statement: only trailing semicolons are tolerated.
  const firstSemicolon = tokens.findIndex((token) => token.type === "semicolon");
  if (firstSemicolon !== -1 && tokens.slice(firstSemicolon).some((t) => t.type !== "semicolon")) {
    return reject(
      "multiple-statements",
      "Povolen je jen jeden příkaz. Odstraň středník a všechno za ním."
    );
  }

  const first = tokens[0];
  if (first.type !== "word" || !["SELECT", "WITH"].includes(first.value.toUpperCase())) {
    return reject("not-select", "V SQL Labu jsou povolené jen dotazy SELECT (a WITH ... SELECT).");
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const upper = token.value.toUpperCase();
    const followedByParen = tokens[index + 1]?.type === "punct" && tokens[index + 1].value === "(";

    // A function can be called through a quoted name too, e.g. "load_extension"('x').
    if (
      followedByParen &&
      (token.type === "word" || token.type === "ident" || token.type === "string") &&
      FORBIDDEN_FUNCTIONS.has(upper)
    ) {
      return reject("forbidden-function", `Funkce ${token.value} není v SQL Labu povolená.`);
    }
    if (token.type !== "word") continue;

    if (FORBIDDEN_KEYWORDS.has(upper)) {
      return reject(
        "forbidden-keyword",
        `Příkaz ${upper} není v SQL Labu povolený (jen čtení dat).`
      );
    }
    // REPLACE(text, from, to) is a harmless function; REPLACE INTO is a write.
    if (upper === "REPLACE" && !followedByParen) {
      return reject(
        "forbidden-keyword",
        "Příkaz REPLACE INTO není v SQL Labu povolený (jen čtení dat)."
      );
    }
  }

  return { ok: true, sql };
}
