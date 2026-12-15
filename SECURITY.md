# Security Policy

QA Learning Hub is a personal learning and portfolio project. It is a static website with no user accounts, no database and no server-side user data.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use GitHub private vulnerability reporting:
**Security → Report a vulnerability** in the [QA-Learning-Hub repository](https://github.com/Srotrekl/QA-Learning-Hub/security/advisories/new).

Include:

- what you found and where (URL or file),
- steps to reproduce,
- the impact as you understand it.

I will acknowledge a report within about 7 days. This is a one-person hobby project, so there is no guaranteed fix time or bug bounty.

## Scope

In scope: the deployed site at https://qa-learning-hub.vercel.app and the code in this repository.

Out of scope: third-party services the site loads (Vercel, jsDelivr, CodeSandbox), social engineering, denial-of-service testing, automated scanning that generates heavy traffic.

## Supported versions

Only the current `main` branch / live deployment is supported.

## What is in place

See [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) for the threat model, current mitigations and known remaining risks. Automated checks: `npm audit` in CI, Dependabot, CodeQL and gitleaks.
