# Učební deník — Tester Bible

Kontrolní otázky po každé fázi. Odpovídej vlastními slovy, bez kopírování. Odpovědi tady nejsou záměrně.

## Fáze 1a — security baseline

1. Proč se obsah `localStorage` považuje za nedůvěryhodný vstup, i když ho do něj zapisuje naše vlastní aplikace? Co udělá `parseCompleted`, když jsou data poškozená, a proč zvolit „fail closed“?
2. Jaký je rozdíl mezi `Content-Security-Policy` a `Content-Security-Policy-Report-Only`? Proč jsme začali v režimu Report-Only a co by se mohlo rozbít při okamžitém vynucení?
3. Proč se GitHub Actions připínají na celý commit SHA místo na tag typu `@v4` a co tím chráníme? Jaké riziko to naopak nevyřeší?
4. `npm audit` hlásil 2 critical a 10 high. Proč jsme použili `npm audit fix` bez `--force` a proč CI blokuje jen produkční závislosti, kdežto dev závislosti jen reportuje?
5. Jaký je rozdíl mezi unit testem (`progress-schema.test.ts`) a E2E testem hlaviček (`security-headers.spec.ts`)? Co jeden zachytí a druhý ne?

## Fáze 1b — SQL Lab

1. Validátor dotazů odmítne `DELETE`, `PRAGMA` i `ATTACH`, a přesto je databáze navíc v režimu `query_only`. Proč nestačí jen jedna z těchto vrstev a co znamená „defense in depth“?
2. Dotaz `SELECT length(printf('%900000000s','x'))` projde validátorem, protože je to čistý SELECT. Proč samotný validátor nestačí a k čemu slouží `hard_heap_limit` (a proč je nutné i časové omezení 2 s s ukončením Workeru)?
3. Zpětná vazba u špatného dotazu říká jen, v čem se výsledek liší (počet řádků, sloupce, pořadí, duplicity), ne správná data. Proč se porovnávají výsledky a ne text dotazu, a proč se pořadí řádků kontroluje jen u cvičení s ORDER BY?
4. Progress v `qa-hub:sql-lab` se čte přes Zod a při poškození se vrátí prázdný. Co přesně se stane s neznámým id cvičení nebo s hodnotou `hints` 99 a proč je „fail closed“ lepší než opravit, co jde?
5. V cvičeních 7 a 12 dotaz od AI proběhne bez chyby, a přitom je špatně. Jak bys v praxi poznal, že výsledek odpovídá zadání, a proč je „spustil se bez chyby“ nedostatečný test?
