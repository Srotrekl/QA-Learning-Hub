# Učební deník — Tester Bible

Kontrolní otázky po každé fázi. Odpovídej vlastními slovy, bez kopírování. Odpovědi tady nejsou záměrně.

## Fáze 1a — security baseline

1. Proč se obsah `localStorage` považuje za nedůvěryhodný vstup, i když ho do něj zapisuje naše vlastní aplikace? Co udělá `parseCompleted`, když jsou data poškozená, a proč zvolit „fail closed“?
2. Jaký je rozdíl mezi `Content-Security-Policy` a `Content-Security-Policy-Report-Only`? Proč jsme začali v režimu Report-Only a co by se mohlo rozbít při okamžitém vynucení?
3. Proč se GitHub Actions připínají na celý commit SHA místo na tag typu `@v4` a co tím chráníme? Jaké riziko to naopak nevyřeší?
4. `npm audit` hlásil 2 critical a 10 high. Proč jsme použili `npm audit fix` bez `--force` a proč CI blokuje jen produkční závislosti, kdežto dev závislosti jen reportuje?
5. Jaký je rozdíl mezi unit testem (`progress-schema.test.ts`) a E2E testem hlaviček (`security-headers.spec.ts`)? Co jeden zachytí a druhý ne?
