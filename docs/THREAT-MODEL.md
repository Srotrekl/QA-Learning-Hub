# Threat Model (v0.5 — Phase 3: Test Design)

Simple STRIDE-based model. Updated after every implementation phase.
Scope of this version: the current application (static Next.js site, 7 learning topics) plus the Phase 1a security baseline. Later modules (SQL Lab, Bug Hunt, ...) are not modelled yet.

## 1. System overview

- Next.js 16 App Router, pre-rendered static pages (SSG), deployed on Vercel.
- No backend logic, no API routes, no database, no user accounts, no cookies set by the app.
- Browser-side state: `localStorage` keys `qa-hub:completed` (finished topics), `lang`, `theme`.
- Third-party runtime dependencies in the browser:
  - Pyodide (Python in WebAssembly), loaded on demand from `cdn.jsdelivr.net` (`components/CodeRunner.tsx`).
  - Sandpack (JS/TS sandbox), bundler hosted by CodeSandbox. Its network needs are **not verified** (see risks).

## 2. Assets

| Asset                            | Why it matters                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------- |
| Integrity of the live site       | It is a portfolio; defacement or malicious script harms reputation and visitors |
| Visitors' browsers               | Injected script could act in the visitor's session on this origin               |
| Source repository and CI         | Compromise = ability to ship malicious code                                     |
| Dependency supply chain          | npm packages and GitHub Actions run in build and in the browser                 |
| Learning progress (localStorage) | Low value; local to one browser, not an achievement proof                       |

No personal data is collected or stored on a server.

## 3. Entry points

1. HTTP requests to static routes (`/`, `/about`, `/topics/[slug]`, OG image routes).
2. `[slug]` URL segment (only slugs from `generateStaticParams` resolve; others return 404).
3. `localStorage` (editable by the user or any script on the origin).
4. Scripts and WASM fetched from `cdn.jsdelivr.net` (Pyodide).
5. Sandpack iframe/bundler (CodeSandbox).
6. Code the visitor types into the editors (runs only in the visitor's own browser).
7. Repository: pull requests, GitHub Actions, npm dependencies.

## 4. Trust boundaries

- Visitor browser ⇄ Vercel (HTTPS; HSTS is set by Vercel).
- Our origin ⇄ jsDelivr CDN and CodeSandbox (third parties, outside our control).
- Repository ⇄ CI ⇄ npm registry / GitHub Actions marketplace.
- Our JavaScript ⇄ `localStorage` (treated as **untrusted input**).

## 5. Threats (STRIDE)

| #   | STRIDE | Threat                                                                     | Mitigation now                                                                                                                                                     | Residual risk                                                                                                          |
| --- | ------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| T1  | T, E   | Known-vulnerable framework/dependencies shipped                            | Next.js upgraded to 16.5.1; `npm audit` = 0 findings at Phase 1a; audit in CI (blocking for production deps); Dependabot weekly                                    | New advisories appear over time; dev-dependency findings are report-only                                               |
| T2  | T      | Malicious or compromised GitHub Action                                     | Actions pinned to full commit SHAs; `permissions: contents: read` by default; Dependabot updates pins                                                              | Pinned SHA can still be a bad release at pin time                                                                      |
| T3  | I      | Secret committed to the repo                                               | gitleaks in CI (full history); `.env*` gitignored                                                                                                                  | Scan runs after push; leaked secret must still be rotated                                                              |
| T4  | T      | Tampered `localStorage` (`qa-hub:completed`) breaks the UI or injects data | Zod schema validation, fail closed to empty progress (`lib/progress-schema.ts`), unit tests for corrupted data                                                     | Progress is self-reported: it proves nothing about real performance                                                    |
| T5  | T, E   | XSS via injected script                                                    | React escapes by default; no `dangerouslySetInnerHTML`, `eval` or `new Function` found in app code (grep audit) ; CSP (report-only)                                | CSP is **not enforcing** yet; `'unsafe-inline'` still required for Next.js inline scripts                              |
| T6  | T      | CDN compromise or tampering (Pyodide from jsDelivr)                        | CSP restricts script hosts to self + jsDelivr (report-only)                                                                                                        | No Subresource Integrity on the Pyodide script; a CDN compromise would run code on our origin once the user clicks Run |
| T7  | S, T   | Clickjacking (site embedded in a hostile page)                             | CSP `frame-ancestors 'none'` (report-only — header-based framing control is not enforced until CSP is enforced)                                                    | Not enforced yet                                                                                                       |
| T8  | I      | Leaking referrer / browser feature abuse                                   | `Referrer-Policy: strict-origin-when-cross-origin`; `Permissions-Policy` disables camera, microphone, geolocation, payment, USB; `X-Content-Type-Options: nosniff` | Low                                                                                                                    |
| T9  | D      | Resource exhaustion from running user code in the browser                  | Code runs in the visitor's own browser (Pyodide/Sandpack); affects only that visitor                                                                               | A user can freeze their own tab                                                                                        |
| T10 | R      | No audit trail                                                             | Not applicable: no accounts or server actions                                                                                                                      | Accepted                                                                                                               |
| T11 | S      | Misrepresenting identity/achievements                                      | Honest identity wording (QA Tester, automation = self-study); README states AI-assisted development                                                                | Accepted                                                                                                               |

## 6. Attack scenarios (examples)

1. **Corrupted progress.** Attacker (or the user) writes `{"a":1}` or `["<script>"]` into `qa-hub:completed`. Before 1a the value was cast with `as string[]`; now it fails Zod validation and the app starts with empty progress.
2. **Dependency advisory.** A new critical advisory in `next` appears. CI `npm audit --omit=dev --audit-level=high` fails on the next run and Dependabot opens an update PR.
3. **Hostile Action update.** A tag of a third-party Action is moved to malicious code. Because we pin SHAs, our workflows keep running the reviewed commit.

## 7. Content-Security-Policy decision (Phase 1a)

Delivered as `Content-Security-Policy-Report-Only` from `next.config.ts`. Nothing is blocked; violations show up in the browser console only (no report endpoint exists, because there is no backend).

Allowed exceptions and why:

| Directive value                                 | Reason                                                                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `script-src 'unsafe-inline'`                    | Next.js inline bootstrap scripts. Fix later with nonces/hashes (needs dynamic rendering)                                                                                              |
| `script-src 'wasm-unsafe-eval'`                 | Pyodide compiles WebAssembly                                                                                                                                                          |
| `https://cdn.jsdelivr.net`                      | Pyodide runtime (script + WASM + packages)                                                                                                                                            |
| `https://*.codesandbox.io`, `https://*.csb.app` | Sandpack bundler iframe. **Unverified:** in headless Chromium the Sandpack editor made no external requests, so this list is based on Sandpack's documented hosts, not on observation |
| `style-src 'unsafe-inline'`                     | Inline styles from Next.js, Framer Motion and Sandpack                                                                                                                                |
| `'unsafe-eval'`                                 | Only in `next dev`, never in the production header (tested)                                                                                                                           |

Observed in a real browser on the production build: opening all 7 topic pages and running the Pyodide example raised **0** CSP violations.

HSTS is not configured in the app: Vercel sends `Strict-Transport-Security` for the production domain.

## 8. Remaining risks / next steps

- Move CSP from report-only to enforcing after Sandpack is verified in a real browser (backlog).
- Remove `'unsafe-inline'` for scripts (nonces/hashes).
- Add Subresource Integrity or self-host Pyodide (affects bundle size and licensing review).
- Verify branch protection on `main` (to be configured by the repository owner).
- Update this document after every phase.

## 9. SQL Lab runtime (Phase 1b)

The SQL Lab runs user-typed SQL in the visitor's own browser: SQLite compiled to WebAssembly (`sql.js`, MIT), inside a Web Worker, against an in-memory database built from our own fictional seed data. There is no server component and no data leaves the browser.

### Entry points and assets

- Entry point: the SQL text typed by the user (untrusted input). Also: messages between page and Worker, and the exercise JSON (static content).
- Assets: the visitor's browser session (CPU, memory, responsiveness), the integrity of the page, and the integrity of the bundled runtime files.

### Controls (defense in depth, in the order a query meets them)

1. **Validation on the page and again in the Worker** (`lib/labs/sql/validate.ts`): token-based, not a regular expression over raw text. Exactly one statement; it must start with SELECT or WITH; no INSERT, UPDATE, DELETE, REPLACE INTO, DROP, ALTER, CREATE, ATTACH, DETACH, PRAGMA, VACUUM, transactions; no load_extension, readfile, writefile, fts3_tokenizer, zeroblob, randomblob (also when called through a quoted name); control characters, unterminated strings/comments and queries over 2000 characters are rejected. Covered by a corpus of 75 attack and edge-case tests.
2. **Read-only database** (`PRAGMA query_only = ON`): every write fails even if the validator had a bug. Tested with the validator bypassed on purpose.
3. **Memory cap** (`PRAGMA hard_heap_limit` = 64 MiB): a query such as `printf('%900000000s','x')` would otherwise allocate ~900 MB. Now it fails immediately with "out of memory". Found during this phase and covered by unit and browser tests. The `wasmMemory` option of sql.js did not limit memory, so it is not used.
4. **Time limit** (2 s): the page terminates the Worker if a query runs longer (e.g. an endless recursive CTE). The next query starts a new Worker, i.e. a clean database. Tested in a real browser.
5. **Result caps**: at most 500 rows and 300 characters per cell, enforced in the Worker and checked again on the page.
6. **Isolation**: the Worker has no DOM and cannot reach `localStorage` or cookies; the user's SQL cannot execute JavaScript. Messages in both directions are validated with Zod and malformed messages terminate the Worker.
7. **Local hosting**: the WASM file is served from our origin (`public/vendor/sql.js/`), never from a CDN; a unit test fails if it drifts from the installed `sql.js` build. A browser test asserts that no request leaves our origin and that the engine is not downloaded on the home page.

### Threats

| #   | STRIDE | Threat                                                            | Mitigation                                        | Residual risk                                                                                                                                     |
| --- | ------ | ----------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| T12 | T, E   | SQL that writes, changes the schema, attaches files or loads code | Layers 1–2                                        | The validator is not a full SQL parser; layer 2 can be switched off by PRAGMA, which is exactly why layer 1 rejects PRAGMA (documented in a test) |
| T13 | D      | Expensive query freezes the tab                                   | Worker + 2 s termination (layer 4)                | A query can use CPU for up to 2 s                                                                                                                 |
| T14 | D      | Memory bomb                                                       | Heap cap (layer 3), deny-list, query length limit | WASM memory already grown by the Worker is only released when the Worker is terminated                                                            |
| T15 | T      | Compromised or swapped runtime file                               | Self-hosted, pinned version, hash-drift test      | A committed binary must be reviewed on every sql.js upgrade                                                                                       |
| T16 | I      | Learners read the answer key from the bundle                      | Not mitigated by design                           | Reference queries ship to the browser. This is a learning tool, not an exam                                                                       |
| T17 | S, T   | Forged Worker messages                                            | Zod validation of every message, size caps        | Same-origin code that is already compromised could talk to the Worker                                                                             |

### CSP finding from this phase

Zod 4 compiles parsers with `new Function`, which a CSP without `'unsafe-eval'` reports and would block once enforced. It surfaced as 5 report-only violations in the browser test. Fixed by setting Zod to `jitless` globally (`lib/zod-config.ts`); the browser test now asserts that /labs/sql raises no CSP violation. The Worker script and the WASM file load under the current policy (`'self'`, `'wasm-unsafe-eval'`).

### UI layer (Phase 1b, full SQL Lab)

- **Editor:** CodeMirror 6 (MIT, pinned, lazy-loaded only on /labs/sql, desktop only; mobile uses a plain textarea). It is a text input: user SQL is never rendered as HTML and never evaluated as JavaScript. Tab is not bound, so keyboard users are not trapped. It injects inline styles, allowed by the current report-only CSP (backlog: nonce when CSP is enforced).
- **Rendering:** all cells, messages and exercise text are rendered by React as text; no `dangerouslySetInnerHTML`. Result and preview tables only receive data that already passed the Worker response schema (row/cell caps).
- **Progress:** `qa-hub:sql-lab` is untrusted input (T4 applies): Zod schema, unknown ids dropped, hint counts bounded 0–3, fail closed to empty progress. Unit-tested with corrupted and malicious values; a browser test injects an `<img onerror>` id and expects empty progress.
- **Schema preview:** the 3-row previews run `SELECT * FROM <table> LIMIT 3`; table names come from our own `schema.json`, never from user input, and the query goes through the same validator and Worker.
- **Reference answers** ship in the bundle and are shown only after solving or after the 3rd hint (a UX gate, not a security control, see T16).
- **Dependency:** new `@codemirror/lang-sql` 6.10.0; the other CodeMirror packages were already present via Sandpack and are now pinned explicitly with the same versions (no duplicates). `npm audit`: 0 findings.

## 10. Bug Hunt (Phase 2)

The Bug Hunt is a fully client-side exercise: a form with deliberate bugs, a bug report form and a deterministic rubric. No server component, no network request, no AI.

### Entry points and assets

- Entry points: the three fields of the buggy transfer form; the free-text fields of the bug report (title, environment, preconditions, steps, expected, actual, entered input); the stored reports in `localStorage` (`qa-hub:bug-hunt`).
- Assets: integrity of the page (XSS), the visitor's browser storage, honest representation of what the score means.

### Controls

1. **Pure logic, no code execution:** the form behaviour (`lib/labs/bughunt/submit.ts`) and the evaluation are pure functions over strings and numbers. No `eval`, no `new Function`, no dynamic HTML. Regular expressions on user input are linear (anchored, no nested quantifiers), inputs are capped (`maxLength` and Zod).
2. **Text is rendered as text:** all report fields are rendered by React as text; no `dangerouslySetInnerHTML`. A browser test saves a title with an `<img onerror>` payload and asserts that no `<img>` is created and no dialog opens.
3. **Stored data is untrusted:** `parseBugHunt` fails closed (any invalid field, wrong version, oversized payload gives empty progress). Limits: 30 reports, 100 KB total, per-field lengths; unknown bug ids and areas are rejected by the schema. Covered by unit tests with corrupted and oversized data.
4. **No hidden answer key:** the bug list, areas and explanations are bundled with the page (like T16). This is a learning exercise, not an exam; the UI says so. The matching runs the learner's input through the same logic the form uses, so it needs no keyword lists for the match.

### Threats

| #   | STRIDE | Threat                                                                 | Mitigation                                                                                                                                                      | Residual risk                                                                                             |
| --- | ------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| T18 | T, E   | Stored XSS through report text that is saved and rendered again        | React text rendering, no raw HTML, Zod length limits, browser test with a payload                                                                               | Future code that adds raw HTML rendering would break this; the lint/grep audit and the test would flag it |
| T19 | D, T   | Storage exhaustion or poisoned `localStorage`                          | 30 reports / 100 KB cap, Zod, fail closed                                                                                                                       | A user can fill their own storage up to the cap                                                           |
| T20 | D      | Expensive input (regex or text processing)                             | Linear regexes, field length caps, no network                                                                                                                   | Low                                                                                                       |
| T21 | I      | Reading the bug list from the bundle                                   | Not mitigated by design (T16)                                                                                                                                   | Accepted, stated in the UI                                                                                |
| T22 | S      | Gaming the rubric with keyword stuffing or by copying the explanations | The rubric checks structure and completeness only; the UI says it does not judge factual quality; the match requires the learner's own input to trigger the bug | A determined user can obtain a high score without real understanding. Progress is self-reported (T4)      |

## 11. Test Design (Phase 3)

### Entry points and assets

- Entry points: the learner's test cases (free text up to 40 characters, checkbox and select values) and the stored cases in `localStorage` (`qa-hub:test-design`).
- Assets: integrity of the page (XSS), the visitor's browser storage, the consistency of the amount rule with the Bug Hunt form.

### Controls

1. **Text is data:** a case is a small object validated by a strict Zod schema (`lib/labs/testdesign/schemas.ts`): input length 40, fixed enums for expectations and states, max 40 cases per exercise. The reference logic (age classes, discount table, state transitions) is a set of pure functions; user text is only compared and counted, never executed. No `eval`, no `new Function`, no raw HTML.
2. **Rendered as text:** inputs are shown by React as text; a browser test enters an `<img onerror>` payload, evaluates, reloads and asserts that no `<img>` exists and no dialog opens.
3. **Stored data is untrusted:** `parseTestDesign` fails closed. Wrong version or shape, unknown exercise or state, extra keys, duplicate exercises, a case whose kind does not belong to the exercise, over-long input, too many cases and payloads over 60 KB all give empty progress. Covered by unit tests and four browser tests with corrupted storage.
4. **No drift between rules:** the amount rule (`parseAmount`, `checkAmount`) lives once in `lib/labs/bughunt/rules.ts`; Bug Hunt and Test Design both use it, and a parity test runs a table of inputs through the form without bugs and through the shared rule. The link to BUG-01 runs the learner's amounts through the real form logic and writes nothing to the Bug Hunt progress.
5. **No hidden answer key:** exercise texts and the recommended sets are bundled with the page (like T16, T21). The evaluation computes coverage from the cases (classification functions), it does not compare with a stored table.

### Threats

| #   | STRIDE | Threat                                                       | Mitigation                                                                         | Residual risk                                                                                   |
| --- | ------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| T23 | T, E   | Stored XSS through case text that is saved and shown again   | React text rendering, no raw HTML, 40 character limit, browser test with a payload | Future code that adds raw HTML rendering would break this; the lint/grep audit and test flag it |
| T24 | D, T   | Storage exhaustion or poisoned `localStorage`                | 40 cases per exercise, 60 KB cap, strict Zod, fail closed                          | A user can fill their own storage up to the cap                                                 |
| T25 | T      | The amount rule in Test Design drifts from the Bug Hunt form | One shared function and a parity test                                              | A new rule added only in the form code would not be covered until the parity table is extended  |
| T26 | I      | Reading the recommended sets from the bundle                 | Not mitigated by design (T16, T21)                                                 | Accepted: a learning tool, not an exam. Progress is self-reported (T4)                          |
| T27 | D      | Expensive input                                              | Linear regexes, 40 character limit, 40 cases, no network                           | Low                                                                                             |
