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

## Fáze 2 — Bug Hunt

1. Jaký je rozdíl mezi závažností (severity) a prioritou (priority) bug reportu? Najdi v cvičení jednu chybu s vysokou závažností a jednu s nízkou prioritou a vysvětli, proč se u nich ty dvě hodnoty liší.
2. Pole Částka platí od 1 do 100 000 Kč včetně hranic a zpráva má 0 až 35 znaků. Které hodnoty bys vyzkoušel podle analýzy hraničních hodnot a jaký typ programátorské chyby („o jedničku“) tyhle testy odhalí?
3. Proč má dobrý bug report přesně zadané hodnoty v krocích a odděleně očekávaný a skutečný výsledek? Co je špatně na reportu „Převod nefunguje“ a co by s ním musel udělat vývojář?
4. Texty bug reportů se ukládají do localStorage a pak se znovu zobrazují na stránce. Proč se vykreslují jako obyčejný text, co by se stalo se zprávou `<img src=x onerror=...>`, kdyby se vložila jako HTML, a proč se při uložení kontroluje délka i celková velikost a při poškozených datech se vrací prázdný stav?
5. Aplikace pozná nalezenou chybu tak, že zadaný vstup spustí přes stejnou logiku jako chybný formulář, a ne hledáním klíčových slov v textu. Jaké jsou výhody a nevýhody? A co rubrika záměrně neposuzuje a proč nelze tvrdit, že seznam chyb v takové veřejné aplikaci je utajený?

## Fáze 3 — Test Design

1. Věk 18 až 65: proč je „záporné číslo“ samostatná neplatná třída ekvivalence, i když je také pod 18? Čím se liší věk 10 od věku −5 z pohledu toho, co aplikace s hodnotou dělá?
2. Částka je 1,00 až 100 000,00 Kč včetně a má nejvýše 2 desetinná místa. Jaké hodnoty zvolíš podle analýzy hraničních hodnot a proč je krok hranice 0,01 Kč, a ne 1 Kč? Proč nestačí otestovat 100 001?
3. V rozhodovací tabulce slev (člen, objednávka od 1 000 Kč, kupón, strop 15 %) je 8 kombinací. Která kombinace je nejzajímavější a proč? Co se stane s testy, když zapomeneš na kombinaci, kde se uplatní všechna pravidla najednou?
4. U stavů platby se testují neplatné přechody podle kategorií. Proč jsou v platebních systémech rizikové právě „přeskočení stavu“ a „odchod z koncového stavu“, a co by mohla taková chyba způsobit?
5. Texty, které zadáš do případů (např. `<img src=x onerror=alert(1)>`), se ukládají do localStorage a znovu zobrazují. Proč se vykreslují jako text, proč se při čtení z úložiště kontroluje tvar (typ případu patřící k cvičení, délka, počet) a proč se při poškození začne s prázdným stavem? Proč se pravidlo pro částku nekopíruje, ale sdílí s formulářem v Bug Hunt?
