# QA Learning Hub

> Interactive QA learning portfolio - learn by doing, not just reading.

**Live:** [qa-learning-hub.vercel.app](https://qa-learning-hub.vercel.app)

[![CI](https://github.com/Srotrekl/QA-Learning-Hub/actions/workflows/ci.yml/badge.svg)](https://github.com/Srotrekl/QA-Learning-Hub/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A portfolio web app demonstrating QA skills through interactive topics: each topic has an explanation, live code examples, a runnable sandbox, and a quiz.

**Built for recruiters and hiring managers** to show how I approach QA topics: Playwright, API testing, CI/CD, and AI/LLM security testing. I am a QA tester coming from automotive ECU testing; test automation is something I am learning on my own, not commercial experience.

## Why I built this

I wanted one place to write down testing topics in my own words and check my understanding with quizzes. It also gave me a web application of my own to practise component and end to end testing on.

## Screenshots

Dark mode is the default theme (GitHub-dark inspired); a light theme is also available via the toggle in the header.

| Home                                         | Topic — explanation                                               |
| -------------------------------------------- | ----------------------------------------------------------------- |
| ![Home page, dark mode](screenshot-home.png) | ![Topic explanation, dark mode](screenshot-topic-explanation.png) |

| Topic — live code                                           | Topic — quiz                                        |
| ----------------------------------------------------------- | --------------------------------------------------- |
| ![Topic code sandbox, dark mode](screenshot-topic-code.png) | ![Topic quiz, dark mode](screenshot-topic-quiz.png) |

## Topics covered

| Topic                           | Category     | Difficulty |
| ------------------------------- | ------------ | ---------- |
| Playwright E2E Testing          | automation   | medior     |
| API Testing (pytest + requests) | api          | medior     |
| AI/LLM Security Testing (*)     | ai-testing   | senior     |
| pytest Basics                   | fundamentals | junior     |
| CI/CD for QA (GitHub Actions)   | ci-cd        | medior     |
| Test Design Techniques          | fundamentals | medior     |
| Bug Reporting & Triage          | fundamentals | junior     |

## Stack

- **Next.js 16** (App Router, SSG) + TypeScript
- **Tailwind CSS v4**
- **Sandpack** - live JS/TS code runner in browser
- **Pyodide** - live Python code runner in browser
- **Framer Motion** - subtle animations
- **Zod** - validation of untrusted browser data (localStorage)
- **Vitest** + React Testing Library - component tests
- **Playwright** + axe-core - E2E + accessibility

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command            | Description            |
| ------------------ | ---------------------- |
| `npm run dev`      | Development server     |
| `npm run build`    | Production build       |
| `npm run lint`     | ESLint (zero warnings) |
| `npm run format`   | Prettier format        |
| `npm test`         | Vitest unit tests      |
| `npm run test:e2e` | Playwright E2E tests   |

## Adding a new topic

1. Create `content/topics/your-topic.ts` following the `Topic` type in `lib/types.ts`.
2. No changes to components needed - topics are loaded automatically.

## Known issues (found and fixed via internal QA)

Tracked here as a transparency log rather than hidden in closed issues:

| #   | Issue                                                                                                                                 | Area              | Status                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------- |
| 1   | `TOTAL_TOPICS` constant in `GlobalProgressBar.tsx` hardcoded to 5, but `content/topics/` had grown to 7 — completion % under-reported | Progress tracking | Fixed — now derived from `getAllSlugs().length` |
| 2   | `Quiz.markCompleted` fired on reaching the last question regardless of `score` — a topic could be marked "done" on a failing attempt  | Quiz              | Fixed — requires ≥60% score to mark complete    |

## What I learned

- A hardcoded topic count drifted from the real content (5 instead of 7) and made progress wrong. Deriving the value from the content fixed it.
- Completion rules need to be explicit. The quiz originally marked a topic as done even after a failing score.
- Accessibility checks with axe-core can run inside Playwright tests, but they have to wait for animations to finish. Otherwise they report false contrast problems.

## How I built it

This is a self-study project built with AI assistance (Claude Code). I designed the test scenarios, gave the instructions, and reviewed and verified the results.

## What I'd improve next

- Add end to end tests for the theme and language toggles.
- Run the accessibility checks in the light theme as well.

## Author

Štěpán Rotrekl, QA Tester  
[GitHub profile](https://github.com/Srotrekl) | [LinkedIn](https://www.linkedin.com/in/%C5%A1t%C4%9Bp%C3%A1n-rotrekl-41ba2b252)
