# Backlog

Ideas deliberately kept out of the current phase. Each item has value and a rough effort estimate. Estimates are planning guesses, not commitments.

## Theme

- **Theme flash and default mode.** The page is always rendered dark and `ThemeToggle` applies the stored theme only after hydration, so light-theme users see a dark flash on load. Also: when the user has chosen nothing, the default should follow `prefers-color-scheme`. The usual fix is a tiny inline script in `<head>` that sets `data-theme` before first paint. With the current CSP that needs either `'unsafe-inline'` (already allowed in report-only mode) or, once CSP is enforced without it, a script hash or a nonce (nonces need dynamic rendering). _Effort: 1–2 h, plus CSP work if enforced._

## Optional modules

### AI Tutor (formerly Phase 4) — optional, not planned

Server-side `/api/ai` route giving progressive hints, bug-report feedback and interview simulation. Static hints would always remain available.

- **Value:** nice demo for AI/LLM topics; least important for recruiters.
- **Effort:** 15–24 h plus ongoing maintenance.
- **Cost (estimate, must be re-verified before any work):** AI disabled = effectively zero extra cost on the current free hosting. AI enabled needs a shared rate-limit/budget store (e.g. a Redis service) and paid model usage; a small demo can stay in single-digit EUR per month only if hard spending limits are set at the provider.
- **Risks:**
  - Denial-of-wallet: needs per-user and global daily limits in a shared store, not process memory.
  - An environment-variable flag alone may not shut AI off immediately (a redeploy can be required); a remote runtime flag would be needed for a real kill switch.
  - Prompt injection, system-prompt and solution extraction; model output must never be rendered as raw HTML.
  - Privacy: user messages go to an external provider; needs a `/privacy` page and no message logging.
  - Bot protection (Turnstile / BotID) may add cost or a new third party.
- **Decision (2026-12-15):** moved here from the plan. Revisit only after the mandatory modules and portfolio release.

### Security Lab, CI/CD & Git Lab, Interview Mode — optional, later

Scope as described in the original prompt. Not scheduled.

## Bug Hunt extensions

- Second scenario: shopping cart (planned as optional in the original scope). _Effort: 6–8 h incl. bugs, rubric data and tests._
- Edit or delete saved reports, export reports as Markdown for a portfolio. _Effort: 2–3 h._
- More bugs per scenario (e.g. double submit, focus handling, keyboard behaviour). _Effort: 2–4 h._
- The Bug Hunt UI is Czech only (like the SQL Lab). _Effort: 2–3 h._

## Test Design extensions

- Link the Test Design lab with the existing topic "Test Design Techniques" (`/topics/test-design`): the two have similar names, so a link in both directions would help. _Effort: 0.5 h._
- Three-value boundary analysis as a required mode, pairwise testing and a cause-effect exercise. _Effort: 4–6 h._
- Run the learner's cases against a deliberately buggy implementation of the rule ("would your set catch this mutant?"), like the BUG-01 link but for every exercise. _Effort: 4–6 h._
- Export the learner's test cases as a Markdown table for a portfolio. _Effort: 1–2 h._
- Test Design UI is Czech only (like the other labs). _Effort: 2–3 h._

## SQL Lab extensions

- Subqueries (scalar, IN / NOT IN, EXISTS) as a follow-up exercise set. Deliberately left out of the first 14 exercises so that no exercise needs a concept taught later. The grader already accepts a NOT IN / NOT EXISTS solution for exercises 13 and 14, because it compares results, not query text. _Value: completes the learning outcomes list; effort: 4–6 h for 3–4 exercises plus tests._
- More exercises on NULL handling, CASE and date functions. _Effort: 4–6 h._

- SQL Lab UI is Czech only; the EN toggle does not translate it. _Effort: 2–3 h._
- CodeMirror injects inline styles. Fine under the current report-only CSP (`style-src 'unsafe-inline'`); once CSP is enforced with nonces, the editor needs `EditorView.cspNonce`. _Effort: 0.5 h._

## Security / supply chain

- Enforce CSP (move from Report-Only) after verifying Sandpack in a real browser. _Effort: 2–4 h._
- Remove `'unsafe-inline'` from `script-src` using nonces or hashes. _Effort: 4–8 h; needs dynamic rendering or hash generation._
- Self-host Pyodide or add Subresource Integrity. _Effort: 3–5 h._
- Test that fails when a secret or a non-`NEXT_PUBLIC_` env var appears in the client bundle. _Effort: 2–3 h._
- OWASP ZAP baseline scan (passive) against the Vercel preview, non-blocking first. _Effort: 3–4 h._
- gitleaks as a local pre-commit hook. Trade-off: catches secrets before they reach history, but adds a local tool install and slows commits; CI scan stays as the safety net. _Effort: 1 h._
- Branch protection for `main` (to be set by the repository owner): require the CI, CodeQL and gitleaks checks, require pull requests, block force pushes and deletions.

## Quality / existing issues found during the audit

- ~~**A11y: Sandpack comment color.** The `comment` color `#6e7681` of the Sandpack theme in `components/CodeRunner.tsx` has 3.76:1 on its `#161b22` background (AA needs 4.5:1). Same in both themes, so it was not touched by the light-theme fix (it would change the dark theme). It is the only exception left in the axe tests (`.exclude(".sp-syntax-comment")`). A lighter comment color, e.g. `#8b949e`, passes. _Effort: 0.5 h._~~ **Done** (portfolio release, step 1).
- ~~**Task: `.gitattributes`.** Many tracked files show as modified only because of CRLF/LF differences. Add `* text=auto eol=lf` and renormalize in its own commit. Not part of Phase 1b. _Effort: 0.5 h._~~ **Done** (portfolio release, step 1).

- Unused import `SandpackPreview` in `components/CodeRunner.tsx` (found in an older lint run; current `main` lints clean).
- Sandpack "Try it" panels showed no console output and loaded no iframe in headless Chromium. Needs a manual check in a real browser to confirm the examples actually execute. _Effort: 1–2 h._
- README says shadcn/ui is used but no shadcn dependency exists in `package.json`. Claim removed from README and CLAUDE.md in Phase 1a.
- ~~The home OG image shows a missing-glyph box instead of the check mark in the "available for hire" badge (default OG font lacks U+2713). Present before Phase 1a. _Effort: 0.5 h._~~ **Done** (portfolio release, step 1).
- ~~Windows line endings: with `core.autocrlf=true`, `npm run format:check` fails locally on every tracked file while CI (Linux) passes. A `.gitattributes` with `* text=auto eol=lf` would make it consistent. _Effort: 0.5 h._~~ **Done** (portfolio release, step 1).
- Lighthouse and bundle-size baseline were not part of the code change (see Phase 1a report).
- `npm audit` (2026-12-16) reports 1 moderate advisory in dev dependencies only: `semver` 6.0.0 to 6.3.1 (ReDoS, GHSA-rfgr-cjwv-66j6), nested under Babel and ESLint plugins. Production audit: 0 findings, CI blocks only production dependencies. Fix with a reviewed `npm audit fix` or wait for the parent packages. _Effort: 0.5 h._
