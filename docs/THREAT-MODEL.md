# Threat Model (v0.1 — Phase 1a)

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
