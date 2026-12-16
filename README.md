# QA Learning Hub

Interactive QA portfolio: seven topics with live code and quizzes, and three hands-on labs for SQL, bug reporting and test design.

**Live:** [qa-learning-hub.vercel.app](https://qa-learning-hub.vercel.app)

[![CI](https://github.com/Srotrekl/QA-Learning-Hub/actions/workflows/ci.yml/badge.svg)](https://github.com/Srotrekl/QA-Learning-Hub/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## What this is

A static web app (Next.js, no backend, no accounts) that I use to practise testing topics and to show how I work. It contains:

- **7 topics**, each with an explanation, a runnable code example (JavaScript and TypeScript in Sandpack, Python in Pyodide) and a quiz.
- **SQL Lab**: 14 exercises on fictional bank data. Queries run in the browser (sql.js in a Web Worker).
- **Bug Hunt**: a bank transfer form with 7 planted bugs. You find them, write a structured bug report and get a score from a fixed rubric.
- **Test Design**: 5 exercises on equivalence classes, boundary values, a decision table and state transitions. You write test cases and the app computes what they cover.

The scoring in the labs uses fixed rules. The app contains no AI.

## About me and how this was built

- I am a QA tester. I am at a medior level in manual testing and a junior in test automation. I tested ECUs in automotive for almost 3 years (HTEC, 03/2023 to 02/2026). I have no commercial experience with test automation; I am learning it on my own.
- This project was built with AI. Claude Code wrote the code, the tests and the topic texts from my instructions. I set the requirements and directed the work: I approved each design before it was coded, reviewed every pull request, checked the results in the browser and decided when to merge.
- The work went in phases. Each phase has its own pull request, an update of the [threat model](docs/THREAT-MODEL.md), items deferred to the [backlog](docs/BACKLOG.md) and five review questions for myself in [docs/LEARNING.md](docs/LEARNING.md).

## Screenshots

Dark theme is the default. A light theme is available in the header.

| Lab         | Dark                                                   | Light                                                    |
| ----------- | ------------------------------------------------------ | -------------------------------------------------------- |
| SQL Lab     | ![SQL Lab, dark](docs/assets/sql-lab-dark.png)         | ![SQL Lab, light](docs/assets/sql-lab-light.png)         |
| Bug Hunt    | ![Bug Hunt, dark](docs/assets/bug-hunt-dark.png)       | ![Bug Hunt, light](docs/assets/bug-hunt-light.png)       |
| Test Design | ![Test Design, dark](docs/assets/test-design-dark.png) | ![Test Design, light](docs/assets/test-design-light.png) |

| Home, dark                                    | Home, light                                     |
| --------------------------------------------- | ----------------------------------------------- |
| ![Home page, dark](docs/assets/home-dark.png) | ![Home page, light](docs/assets/home-light.png) |

| Topic: explanation                                                 | Topic: live code                                             | Topic: quiz                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------- |
| ![Topic explanation, dark](docs/assets/topic-explanation-dark.png) | ![Topic code sandbox, dark](docs/assets/topic-code-dark.png) | ![Topic quiz, dark](docs/assets/topic-quiz-dark.png) |

## What the project contains

- **Tests:** unit tests with Vitest and React Testing Library; end-to-end and accessibility tests with Playwright and axe-core, in the dark and light theme and on desktop and mobile widths.
- **CI (GitHub Actions):** lint with zero warnings, format check, type check, unit tests, build, end-to-end tests, `npm audit` for production dependencies, CodeQL and gitleaks.
- **Security:** a [threat model](docs/THREAT-MODEL.md) updated after every phase. Data read from the browser (localStorage, lab input) is validated with Zod and an invalid value gives an empty state. The SQL Lab accepts only read queries, runs them in a Web Worker on a read-only database and limits memory and time. The Content-Security-Policy is delivered in report-only mode for now.
- **Accessibility:** keyboard navigation, ARIA roles, and axe checks without exceptions. Colour contrast is covered by unit tests for both themes.
- **Content kept apart from code:** topics are files in `content/topics`, lab exercises are JSON in `content/labs`.

## Limits

- The labs score structure and coverage, not the quality of your reasoning. The bug report rubric and the test design coverage are heuristics.
- The answers are part of the page bundle, so the labs are for practice, not for an exam.
- Progress is stored only in your browser (localStorage).
- The lab exercises are in Czech only. The site header and the home page have Czech and English versions.
- Open items are in [docs/BACKLOG.md](docs/BACKLOG.md), for example the theme flash on load.

## Topics

| Topic                           | Category     | Difficulty of the topic |
| ------------------------------- | ------------ | ----------------------- |
| Playwright E2E Testing          | automation   | medior                  |
| API Testing (pytest + requests) | api          | medior                  |
| AI/LLM Security Testing         | ai-testing   | senior                  |
| pytest Basics                   | fundamentals | junior                  |
| CI/CD for QA (GitHub Actions)   | ci-cd        | medior                  |
| Test Design Techniques          | fundamentals | medior                  |
| Bug Reporting & Triage          | fundamentals | junior                  |

The difficulty describes the topic, not my own level.

## Related projects

| Repository                                                                         | What it is                                                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [Firefly-III-QA-Automation](https://github.com/Srotrekl/Firefly-III-QA-Automation) | End-to-end test automation for Firefly III: Playwright and TypeScript, REST API, PostgreSQL validation, CI         |
| [QA_automation_showcase](https://github.com/Srotrekl/QA_automation_showcase)       | UI and API test automation with pytest, Playwright, Allure and CI/CD                                               |
| [llm_qa_playground](https://github.com/Srotrekl/llm_qa_playground)                 | pytest suite testing LLM behaviour against selected OWASP LLM Top 10 risks, with Ollama, Allure and Docker Compose |
| [Security-test-suite](https://github.com/Srotrekl/Security-test-suite)             | Automated security tests for OWASP Juice Shop with pytest, httpx and Playwright                                    |
| [k6-performance-showcase](https://github.com/Srotrekl/k6-performance-showcase)     | k6 load, stress and spike tests with thresholds, custom metrics and CI reporting                                   |

These projects were built the same way as this one, with Claude Code from my instructions.

## Stack

- **Next.js 16** (App Router, static generation) and TypeScript
- **Tailwind CSS v4**
- **Sandpack** for JS/TS code in the browser, **Pyodide** for Python in the browser
- **sql.js** (SQLite in WebAssembly) and **CodeMirror 6** in the SQL Lab
- **Framer Motion** for subtle animations
- **Zod** for validating untrusted browser data
- **Vitest** and React Testing Library, **Playwright** and axe-core

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command                | Description                      |
| ---------------------- | -------------------------------- |
| `npm run dev`          | Development server               |
| `npm run build`        | Production build                 |
| `npm run lint`         | ESLint (zero warnings)           |
| `npm run format`       | Prettier format                  |
| `npm run format:check` | Prettier check                   |
| `npm test`             | Vitest unit tests                |
| `npm run test:e2e`     | Playwright E2E and accessibility |

## Adding a new topic

1. Create `content/topics/your-topic.ts` following the `Topic` type in `lib/types.ts`.
2. No changes to components are needed. Topics are loaded automatically.

## Known issues found by internal QA

Kept here as a log instead of being hidden in closed issues:

| #   | Issue                                                                                                                                 | Area              | Status                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------ |
| 1   | `TOTAL_TOPICS` in `GlobalProgressBar.tsx` was hardcoded to 5, but `content/topics/` had 7 topics, so completion was under-reported    | Progress tracking | Fixed: derived from `getAllSlugs().length` |
| 2   | `Quiz.markCompleted` ran on reaching the last question regardless of `score`, so a topic could be marked done after a failing attempt | Quiz              | Fixed: a score of at least 60% is required |

## What I learned

- A hardcoded topic count drifted from the real content and made progress wrong. Deriving the value from the content fixed it.
- Completion rules have to be explicit. The quiz first marked a topic as done even after a failing score.
- axe-core checks can run inside Playwright tests, but they have to wait for animations to finish, otherwise they report false contrast problems.
- A planted bug is only useful if a test can tell whether the learner really saw it. Bug Hunt decides this by running the learner's input through the same form logic, not by matching keywords.

## Author

Štěpán Rotrekl, QA tester

- LinkedIn: [www.linkedin.com/in/štěpán-rotrekl-41ba2b252](https://www.linkedin.com/in/%C5%A1t%C4%9Bp%C3%A1n-rotrekl-41ba2b252)
- GitHub: [Srotrekl](https://github.com/Srotrekl)
