# QA Learning Hub — Claude Code konvence

## Pravidla pro tento projekt

### Obsah odděleně od kódu

- Témata patří do `content/topics/*.ts` — nikdy do JSX komponent.
- Přidání nového tématu = nový soubor v `/content/topics`, žádný zásah do komponent.

### Accessibility (a11y) — POVINNÉ

- Keyboard navigace na všech interaktivních prvcích (taby, kvíz, tlačítka).
- `aria-*` atributy, správné `role`, focus stavy viditelné.
- Kontrast WCAG AA minimum.

### localStorage

- localStorage používej POUZE v Next.js / Vercel prostředí.
- NIKDY ne v Claude artifact nebo preview verzi.
- Použití: progress témat, theme toggle.

### Design tokeny

- Barvy, spacing a typografie z CSS custom properties v `globals.css`.
- Žádné hardcoded hex hodnoty nebo náhodné px hodnoty v komponentách.

### relatedRepoUrl — povolená repa

Používej pouze tyto ověřené URL, žádné jiné nevymýšlej:

- `https://github.com/Srotrekl/llm-qa-playground`
- `https://github.com/Srotrekl/qa-automation-showcase`
- `https://github.com/Srotrekl/k6-performance-showcase`

### Python kód

- Runnable Python přes Pyodide (lazy-loaded při kliknutí na "Vyzkoušej").
- Pokud Pyodide selže: read-only ukázka s předvyplněným terminálovým výstupem.
- JS/TS vždy runnable přes Sandpack.

### Stack

- Next.js 16.5.1 (App Router, SSG), React 19, TypeScript strict, Tailwind CSS v4 (shadcn/ui se nepoužívá)
- Zod 4 pro validaci nedůvěryhodných dat (localStorage)
- Node 24 LTS (`.nvmrc`, `engines`)
- Vitest + React Testing Library pro unit testy
- Playwright + axe-core pro E2E a11y testy

## Pracovní pravidla — Tester Bible (z `Tester-Bible-prompt.md`)

- Pracuj po fázích a vertikálních řezech: jeden hotový modul (UI, obsah, vyhodnocení, progress, testy, a11y, bezpečnost, docs) před dalším.
- Po každé fázi STOP: report podle sekce 13 promptu a čekej na výslovné schválení. Mlčení není souhlas.
- Nikdy nevyvíjej na `main`; feature větev + PR. **Nikdy sám nemerguj** — merge jen po větě "schváleno, mergni".
- Zprávy, reporty a otázky pro mě česky. Kód, README, commit zprávy a security docs anglicky.
- Cokoli mimo aktuální fázi zapiš do `docs/BACKLOG.md` (hodnota + odhad), neimplementuj.
- Po každé fázi přidej přesně 5 kontrolních otázek do `docs/LEARNING.md` (min. 1 o bezpečnosti, bez odpovědí).
- Nejasnost nebo nejistota = zastav se, shrň a zeptej se. Nehádej.
- Bezpečnost: veškerý vstup (formuláře, localStorage, SQL, locatory, importy) je nedůvěryhodný a validuje se přes Zod; žádné `eval`/`new Function`/`dangerouslySetInnerHTML` pro dynamický vstup; nové závislosti jen s pinnutou verzí a po kontrole; žádné nové high/critical `npm audit` nálezy; `docs/THREAT-MODEL.md` aktualizovat po každé fázi.
- Nic nemaž, nepřepisuj existující obsah, nedělej reset ani force push bez mého souhlasu.
- UI česky, technické pojmy anglicky.
- Nové závislosti přesně pinované; žádné velké upgrady bez schválení.
- Effort: výchozí je medium. Zastav se a požádej mě o přepnutí na high, když: build nebo testy po upgradu padají bez jasné příčiny; nastavuješ nebo ladíš CSP; řešíš bezpečnost SQL Labu (Worker, timeout, blokování zápisů); ladíš flaky testy nebo problémy s CI/prostředím; hodnotíš bezpečnostní nález; měníš architekturu.
- Když stejný problém nevyřešíš na dva pokusy, zastav se a požádej o high, místo dalšího zkoušení.
- Po vyřešení mi napiš, že můžu vrátit effort na medium.
- Vzhled nových modulů (od Fáze 1b): drž stávající design (barvy, typografie, rozestupy, komponenty, tmavý i světlý režim), žádný nový UI framework. Před kódem modulu popiš layout textovým náčrtem a počkej na schválení. Cíl: čistý vývojářský nástroj (zvýrazněný editor, tabulka výsledků, zelená/červená zpětná vazba s vysvětlením, ukazatel postupu). Mobil: aspoň čitelné zadání a výsledky. Animace střídmě, respektuj prefers-reduced-motion. Do reportu fáze přidej screenshoty z Vercel preview (desktop+mobil, světlý+tmavý).
- Neprezentuj simulaci jako skutečné spuštění a nepřeháněj: jsem QA Tester, automatizace je self-study.
