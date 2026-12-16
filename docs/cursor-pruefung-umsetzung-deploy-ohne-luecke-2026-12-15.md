# Cursor-Prüfung: Umsetzung V1 Deploy ohne Fehlerlücke (15.12.2026)

Grundlage: Anhang C in `docs/plan-deploy-ohne-luecke-2026-12-12.md` · lokale V1 (Historie
„V1 fertig“, nicht gepusht) · Next 16.4.6 unter `web/node_modules/next`. Geprüft gegen Plan
Abschnitt 3 (Checklisten), E1–E9, F1. Kein Code geändert außer diesem Bericht. Nicht gepusht.

Maßstab: „Umsetzung pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

Trockenläufe (Git Bash, `C:\Claude_DDD`, Node 22 auf PATH):
- `bash web/deploy/ordnerwahl-trockenlauf.sh` → Exit 0, 13/13 + `next-ordner` unverändert
- `bash web/deploy/deploy-trockenlauf.sh` → Exit 0, 10/10 (A–I inkl. E8)

---

## Kurz zu den Prüffragen

### 1. Checkliste `website.sh`

Alle sechs Schritte in `web/deploy/website.sh` (`ordner_erlaubt` Z. 64–68, `ordner_waehlen`
Z. 74–112, `schleife` Z. 175–197):

| Schritt | Beleg |
|---|---|
| 1 `next-ordner` + Allowlist, sonst `.next` | Z. 76–78 |
| 2 `next-baut` einmal; unlesbar / ohne Zahl / veraltet (> 45 min) → Log + ignorieren | Z. 80–90, `NEXT_BAUT_MAX_SEK` Z. 62 |
| 3 Primär mit `BUILD_ID` auch wenn in `next-baut` | Z. 93–96 vor der Ausweich-Schleife |
| 4 Ausweichen A/B → `.next`; nie `baut_ordner` | Z. 98–110 |
| 5 nichts gebaut → „warte 60 s“, kein `next start` | Z. 181–186 |
| 6 `DDA_NEXT_ORDNER` exportieren, Startzeile mit tatsächlichem Ordner; `next-ordner` nie schreiben | Z. 188–190; kein Write auf `NEXT_ORDNER_DATEI` |

Feste Pfade über `BIN=…/bin` (Z. 17, 60–61); `WEBSITE_*` nur Trockenlauf (Z. 15–19). Bash-Eigenheiten
(`[[`, `((`, `printf -v`, `local`) nur hier – Shebang `#!/bin/bash`, wie Plan E7.

### 2. Reihenfolge im Deploy

Website-Block `.github/workflows/deploy.yml` Z. 336–457 gegen die 11 Schritte:

| # | Soll | Code |
|---|---|---|
| 1 | Log-Zeilen merken | Z. 344 |
| 2 | E5 `npm ci` / Skip, `.dda-stand` nur nach Erfolg, Grund im Log | Z. 346–372 |
| 3 | `next-ordner` sicher (`2>/dev/null \|\| true`), Ziel E3; E8-Schutz | Z. 375–389; **kein** S(1) – F1, Historie |
| 4 | Trap + `next-baut` atomar | Z. 393–395 |
| 5 | Build mit `DDA_NEXT_ORDNER=$ZIEL` | Z. 399 |
| 6 | `next-baut` sofort weg | Z. 402 |
| 7 | Exit 0 **und** `BUILD_ID` | Z. 405–408 |
| 8 | Fehlerzeilen / Log gekürzt | Z. 411–418 |
| 9 | `next-ordner` tmp+mv, `website.sh neustart` | Z. 421–424 |
| 10 | E4: 5 s, 6× curl `/` -m 10, Abstand 5 s; Rückfall + Exit 1; „unsicher“ bei `NPM_CI=ja` | Z. 427–456 |
| 11 | S(2) nach E4 | **nicht gebaut** – F1 erfüllt (Historie) |

`command_timeout: 20m` an der SSH-Action: Z. 66.

### 3. `set -e` / POSIX-sh

`set -e` ab Z. 108, Website-Block danach. Regulär ≠0 abgefangen: `cat`/`du` mit `|| true`,
Hash mit `|| true`, `npm run build || BUILD_OK=nein`, `grep -c … \|\| true`, E4 in `if`. Kein
nacktes `cat` auf fehlendes `next-ordner`. Im Block keine `[[`, kein `local`, keine Arrays, kein
`printf -v` – POSIX-sh wie gefordert. (Bash nur in `website.sh`.)

### 4. E6

`web/next.config.ts` Z. 6–14: Allowlist, `distDir`, `tsconfigPath` nur für A/B
(`tsconfig.next-a.json` / `tsconfig.next-b.json`). Kind-Dateien `extends` + nur eigene
`types`/`dev/types`. `@/*` in Basis-`tsconfig.json` Z. 21–22. Turbopack: `impl.js` Z. 66 /
111 übergibt `nextConfig` an `createProject`; `load-jsconfig.js` Z. 106 liest `tsconfigPath`.
Kritische Trennung = Typprüfung (vgl. K1-Bericht); Aliase zusätzlich über Basis-tsconfig sicher.

### 5. E7 Technik + Diagnose

Technik-Route: `aktiverNextOrdner()` aus `DDA_NEXT_ORDNER` (`route.ts` Z. 59–64), gleiche Liste
wie `next.config.ts` (Test `web/tests/next-ordner.test.ts`). `/* turbopackIgnore: true */` an
`process.cwd()` und `path.join(…, nextName)` – nur Bundler-Hinweis gegen Tracing-Warnung,
ändert den Laufzeitwert nicht (Historie V1). Ansicht zeigt `web/{next_name}` (`ansicht.tsx` Z. 71).

Diagnose in `deploy.yml` Z. 77–85 (vor `set -e`) und `diagnose.yml` Z. 28–38: Größen A/B,
`next-ordner`, `next-baut`, Warnung bei Ausweichen. Fehlt `website.log` oder noch keine
Startzeile: `LETZTER_ORDNER` leer → keine falsche Warnung; `diagnose.yml` Z. 35 nennt den
Fallback-Text ausdrücklich.

### 6. Trockenläufe

Beide Skripte decken die Plan-Fälle ab (Ordnerwahl E2 inkl. unlesbar/veraltet/Primär-in-baut;
Deploy E3–E5, E8, E4 Rückfall ok/fail, Fehlerzählung, Log-Kürzung, Paketwechsel „unsicher“).
Zwei Server-Szenarien sind **nicht** als eigener Fall im Trockenlauf (siehe Befund 1) – das
Verhalten steckt aber in `website.sh` / Trap / 45-Min-Regel.

### 7. Erster Deploy (V3-Pfad)

Reihenfolge: `git pull` (Z. 304) → `cp …/website.sh` (Z. 320) **vor** Build → `AKTIV=.next`
(fehlendes `next-ordner`) → `ZIEL=.next-a` → Build neben laufendem `.next` → Umschalten →
`neustart` mit neuer Schleife und `DDA_NEXT_ORDNER=.next-a`. Entspricht Plan V3 / Risiko
„Alte Schleife“.

### 8. Abweichungen Plan ↔ Code außerhalb der Historie

Keine. Variante S fehlt bewusst (F1, Historie). Zeilenangaben im Plan (z. B. Z. 308) sind
Altstand vor V1; Code bei Z. 320 – Plan sagt Aktualisierung nach V3.

---

## Befunde

### 1. Trockenlauf deckt Timeout / Neustart mitten im Build nicht als eigenen Fall ab

- **Schwere:** niedrig
- **Beleg:** `web/deploy/deploy-trockenlauf.sh` (Fälle A–I); Anhang C Frage 6 nennt
  `command_timeout` mitten im Build und `website.sh`-Neustart während `next-baut` steht.
- **Lage:** Bei normalem Abbruch räumt `trap … EXIT` (`deploy.yml` Z. 393) `next-baut` weg;
  der Deploy-Trockenlauf prüft, dass sie bei keinem Neustart liegt. Hard-Kill ohne EXIT:
  Plan E2 (45 Min veraltet). Ordnerwahl-Trockenlauf prüft Ausschluss von `next-baut` beim
  Ausweichen. Kein Widerspruch zum Plan – nur Lücke in der Simulation.
- **Ersatztext** (optional, in `deploy-trockenlauf.sh` nach Fall I), falls Claude nachziehen
  soll:

```sh
# J: next-baut bleibt stehen (Timeout ohne EXIT) – Neustart-Attrappe darf nicht bauen;
#    Ordnerwahl schließt ZIEL aus (hier nur Markierung setzen + website.sh-Logik via
#    ordnerwahl-trockenlauf abgedeckt; ggf. Aufruf ordnerwahl mit next-baut=ZIEL).
# Kein Muss vor Push: Plan E2 + bestehender Ordnerwahl-Lauf reichen für die Abnahme.
```

Kein Fix nötig für Pushfähigkeit.

### 2. `deploy.yml`-Diagnose nennt die letzte Startzeile nicht immer

- **Schwere:** niedrig
- **Beleg:** `deploy.yml` Z. 81–85 warnt nur bei Abweichung; `diagnose.yml` Z. 35 echo’t
  immer `${LETZTER_ORDNER:-– (noch keine Startzeile mit Ordner)}`. Plan E7 verlangt die
  Warnung bei Ausweichen – die ist in beiden Dateien da.
- **Ersatztext** (optional, nach Z. 82 in `deploy.yml`):

```sh
echo "--- Letzte Startzeile nennt: ${LETZTER_ORDNER:-– (noch keine Startzeile mit Ordner)}"
```

### 3. Whitespace in `next-ordner`: `website.sh` strippt, Deploy nicht

- **Schwere:** niedrig
- **Beleg:** `website.sh` Z. 77 `${gewuenscht//[[:space:]]/}` vs. `deploy.yml` Z. 375–378
  ohne Trim. Normalbetrieb schreibt nur `echo "$ZIEL"` (keine Leerzeichen). Risiko nur bei
  Handedit der Datei: Deploy könnte `.next-a ` als unbekannt → `.next` werten und nach
  `.next-a` bauen, während die Website noch aus `.next-a` läuft.
- **Ersatztext** (`deploy.yml` nach dem `cat`):

```sh
AKTIV=$(cat "$BIN/next-ordner" 2>/dev/null || true)
# Leerzeichen/Zeilenumbruch entfernen (wie website.sh), damit Handedit nicht den Live-Ordner trifft
AKTIV=$(printf '%s' "$AKTIV" | tr -d '[:space:]')
case "$AKTIV" in
  .next-a | .next-b) ;;
  *) AKTIV=.next ;;
esac
```

(`tr` ist POSIX; vermeidet Bash `${var//…}` im Deploy-Skript.)

---

## Abgehakt ohne Befund

- E1/E3 Zielwahl, atomares Umschalten, Erfolg = Exit 0 ∧ `BUILD_ID`
- E4 Geduld + Rückfall + Exit 1 in beiden Fällen + „unsicher“ nach Paketwechsel
- E5 Prüfwert per venv-Python, Skip-Logik, Stand nur nach `npm ci`-Erfolg
- E8 nur bei aktivem A/B mit `BUILD_ID`
- E9/S nicht gebaut bei F1 = volle Variante (korrekt)
- `.gitignore` / ESLint-Ignores für `.next-a`/`.next-b`
- Historie V1 stimmt mit dem Code überein (inkl. „S nicht gebaut“, turbopackIgnore)

---

## Umsetzung pushfähig: ja

Kein Befund **hoch** oder **mittel**. Die drei niedrigen Punkte sind optional vor dem Push;
Kern (Checklisten, E4/E5/E8, Trockenläufe, erster Deploy-Pfad) trägt. Offen vor Live nur
noch **F2** (Werktag 10–12 Uhr) laut Plan – nicht Gegenstand dieser Prüfung.
