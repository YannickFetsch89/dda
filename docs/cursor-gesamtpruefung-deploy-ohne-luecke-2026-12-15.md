# Cursor-Gesamtprüfung: Plan Deploy ohne Lücke (15.12.2026)

Eigenständige kritische Prüfung des gesamten Plans gegen den aktuellen Code – Anschluss an
Schlussblick (`docs/cursor-schlussblick-deploy-ohne-luecke-2026-12-12.md`, „umsetzungsreif: ja“) und
alle vorigen Cursor-Berichte zu diesem Plan.

**Geprüft:** `docs/plan-deploy-ohne-luecke-2026-12-12.md` (Stand 14.12.2026),
`.github/workflows/deploy.yml`, `.github/workflows/waechter.yml`, `.github/workflows/diagnose.yml`,
`web/deploy/website.sh`, `web/next.config.ts`, `web/tsconfig.json`, `web/.gitignore`,
`web/eslint.config.mjs`, `web/package.json`, Next 16.4.6 unter `web/node_modules/next`
(insb. `dist/build/index.js` Z. 625–632 / 1720, `write-build-id.js`, `config-shared.js`),
`docs/plan-server-ausfallsicherheit-2026-12-11.md` Z. 282 (Debian 12).

**Nicht geändert:** nur dieser Bericht.

**Maßstab:** Freigabe nach F1 ist vertretbar, wenn kein Befund **hoch** oder **mittel** offen bleibt.
„Bulletproof“ (Null Restlücke) ist kein Ziel des Plans und wird hier nicht verlangt.

---

## Gesamturteil

| Frage | Antwort |
|---|---|
| Blockiert etwas die Freigabe nach F1? | **Nein** – kein Befund hoch/mittel. |
| Ist der Plan „bulletproof“? | **Nein** – bewusst nicht (kein Zero-Downtime; Restlücke bei `npm ci`; Neustart-Fenster). |
| Kernansatz (A/B-`distDir`, `next-baut`, E4, E5, E8/S) gegen den Code? | **Trägt.** |
| Vor Umsetzung noch einarbeiten? | Ja: Befunde 1–7 (niedrig) und die offenen Auftraggeber-Fragen F1/F2. |

**Plan freigabefähig nach F1: ja** (mit den niedrigen Nachziehern unten, idealerweise vor oder in V1).

---

## Was gegen den Code trägt (kein Befund)

1. **Anlass / heutige Lücke:** `deploy.yml` Z. 324–328 macht genau `npm ci` → `npm run build` →
   `website.sh neustart` → kurzer `curl`. Die laufende Website liest währenddessen
   `node_modules`/`.next` – Erklärung im Plan stimmt.
2. **`website.sh` heute:** `schleife()` Z. 114–127 startet `./node_modules/.bin/next start` ohne
   `DDA_NEXT_ORDNER` / ohne `BUILD_ID`-Prüfung – A/B muss dort und in `next.config.ts` erst gebaut
   werden; der Plan beschreibt das.
3. **Concurrency:** Deploy und Wächter teilen `website-server` (`deploy.yml` Z. 9–11,
   `waechter.yml` Z. 16–18) – kein paralleles Neustarten während des Deploys.
4. **Social-Takt:** `takt_abwarten` vor `neustart` (`website.sh` Z. 143–146) bleibt; A/B ändert das
   nicht.
5. **Next 16.4.6:** `cleanDistDir` (Default `true`) leert `distDir` außer `cache`/`dev`/
   `diagnostics`/`lock`/`trace` (`build/index.js` Z. 625–632). `BUILD_ID` liegt als Datei
   `BUILD_ID` in `<distDir>/`, wird aber mitten im Build geschrieben (Z. 1720) – Exit 0 + Datei
   (E3) und `next-baut` (E2) sind die richtige Antwort.
6. **Bash/`printf '%(%s)T'`:** Server Debian 12 → Bash 5.2
   (`plan-server-ausfallsicherheit-2026-12-11.md` Z. 282); `%(…)T` ab 4.2 – Zeitstempel in
   `next-baut` trägt.
7. **Kartendatei** `public/karte/region.pmtiles` liegt außerhalb von `distDir` (`deploy.yml`
   Z. 330–336) – von A/B unberührt.

---

## Bewusst akzeptierte Restlücken (kein Planfehler)

Diese Punkte sind im Plan benannt und bleiben nach Umsetzung bestehen. Claude soll sie **nicht**
„wegoptimieren“, außer der Auftraggeber ändert das Ziel.

| Restlücke | Stelle im Plan | Bedeutung |
|---|---|---|
| `npm ci` unter laufender Website | E5 | Bei geändertem Lockfile/`node -v` bleibt die alte Fehlerklasse für **einen** Deploy. |
| Neustart-Fenster | Ziel / Nicht-Ziel | Prozess killen → neu starten; plus ggf. bis 120 s Social-Takt (`website.sh` Z. 82–96). Kein zweiter Port/nginx. |
| Rückfall nach Paketwechsel | E4 | Alter Build gegen neue `node_modules` kann scheitern – wird geloggt, Exit 1. |
| Platz unbekannt | E9 / F1 | Ohne Timme-Ablesung kein V3. |

---

## Befunde (einzuarbeiten)

### 1. niedrig · Plan Status Z. 3 / Schlussblick · Status und Schlussblick-Sätze veraltet

Der Schlussblick (`docs/cursor-schlussblick-deploy-ohne-luecke-2026-12-12.md`) endete mit
„Plan umsetzungsreif: ja“ und zwei **niedrigen** Ersatztexten (kaputter `next-baut`-Inhalt;
Deploy-Reihenfolge als eine Zeile). Der Plan-Status lautet weiter „Schlussblick (Anhang F) offen“
und enthält diese Sätze noch nicht.

**Ersatz** für die Statuszeile (Z. 3):

```text
**Stand:** 15.12.2026 · **Status:** Cursor-Gesamtprüfung 15.12. eingearbeitet, wartet auf F1 (Platz)
und Freigabe · **Bereich:** Server/Deploy …
```

**Ersatz** (in E2 Bau-Markierung ergänzen, Schlussblick Befund 1):

```text
Ist die Datei leer, fehlt die Zahl oder ist die zweite Spalte nicht nur Ziffern: wie „veraltet“
behandeln (Logzeile „Bau-Markierung unlesbar – ignoriert“), Ordner nicht vom Ausweichen
ausschließen.
```

**Ersatz** (eine Zeile an E2 oder E3, Schlussblick Befund 2):

```text
Deploy-Reihenfolge Website-Block: Trap → `next-baut` schreiben → Build → `next-baut` löschen →
`BUILD_ID` prüfen → `next-ordner` schreiben → `neustart` → E4; Variante S: Cache des Vorigen erst
nach E4 ok. (E8: `.next` ggf. vor dem Build löschen, nach Schutzregel.)
```

Historie: Eintrag 15.12.2026 zu dieser Gesamtprüfung und Einarbeitung der Schlussblick-Niedrigpunkte.

---

### 2. niedrig · Plan E2 Z. 42 · `$HOME` vs. absolute Pfade in `website.sh`

`website.sh` nutzt durchgängig absolute Pfade (`DIR`, `NODE_PFAD_DATEI`, Z. 15–31). Die
Bau-Markierung im Plan mischt `~/bin/next-baut` und `"$HOME/bin/next-baut"`. Unter Cron/Wächter
ist `HOME` üblicherweise gesetzt, aber das Skript vermeidet die Abhängigkeit sonst bewusst.
Uneinheitlichkeit erhöht das Umsetzungsrisiko (falsche Datei, leerer `HOME`).

**Ersatz** (in E2 und Trap-Beispiel):

```text
Pfad fest: `/home/dies_das_duesseldorfadmin/bin/next-baut` (wie `node-pfad`, nicht `$HOME`/`~`).
Trap: `trap 'rm -f /home/dies_das_duesseldorfadmin/bin/next-baut' EXIT`
Gleiches für `next-ordner`: `/home/dies_das_duesseldorfadmin/bin/next-ordner`.
```

---

### 3. niedrig · Plan E4 Z. 44 / `website.sh` Z. 54–57 · Health-Check `/` vs. `/robots.txt`

E4 (und heute `deploy.yml` Z. 328) prüft `http://127.0.0.1:3847/`. Der Wächter in `website.sh`
(`laeuft`, Z. 54–57) und Teile der Deploy-Diagnose prüfen `/robots.txt`. Mit
`cacheComponents: true` (`next.config.ts` Z. 4) kann der erste Treffer auf `/` nach Kaltstart
deutlich schwerer sein als `/robots.txt`. Die 6×5-s-Schleife mildert das; die Abweichung sollte
bewusst sein.

**Ersatz** (Satz in E4):

```text
Prüf-URL bleibt `/` (wie bisher im Deploy), nicht `/robots.txt` (Wächter): Absicht, die echte
Startseite unter Last zu sehen. Timeout und Wiederholungen (6×, `curl -m 10`) sind deshalb Pflicht.
Alternativ einheitlich `/robots.txt` – dann im Plan und in `deploy.yml` gleich ziehen und in der
Historie begründen.
```

(Auftraggeber/Claude: eine Variante wählen; Default-Empfehlung Cursor: **bei `/` bleiben**, Satz oben
reicht.)

---

### 4. niedrig · `deploy.yml` (kein `command_timeout`) · SSH-Timeout bei längerem Lauf

`appleboy/ssh-action` in `deploy.yml` setzt kein `command_timeout` (Default der Action oft
10 Minuten). Heutige Läufe passen meist; mit Erst-Build in leeren A/B-Ordner (wenig Cache),
`takt_abwarten` (bis 120 s) und E4 (~1,5 min) wird es enger. Bricht die SSH-Session ab, kann
`next-baut` liegen bleiben (45-min-Regel fängt das ab) – unschön.

**Ersatz** (in E7 oder als Umsetzungshinweis unter V3 / Historie):

```text
In `deploy.yml` am SSH-Step `command_timeout: 30m` setzen (oder mindestens 20m), damit Build +
E4 + Social-Takt-Warten nicht an der Action-Default-Grenze scheitern.
```

---

### 5. niedrig · Plan Verweise auf `deploy.yml` Z. 308 / 324 / 328 · Zeilennummern veralten

Der Plan zitiert konkrete Zeilen des heutigen `deploy.yml`. Nach dem Umbau des Website-Blocks
stimmen sie nicht mehr. Umsetzung und spätere Prüfungen sollen sich an **Schritten** orientieren,
nicht an eingefrorenen Nummern.

**Ersatz** (Konvention im Plan, z. B. unter Abschnitt 4 oder Historie):

```text
Zeilenangaben zu `deploy.yml` / `website.sh` beziehen sich auf den Stand vor der Umsetzung; nach
V3 in der Historie einmal aktualisieren oder durch Anker ersetzen („Block Website bauen und neu
starten“, „nach `cd web`“).
```

---

### 6. niedrig · Plan V1 Z. 67 / Anhang C · Server-Logik lokal nur teilweise testbar

V1 sagt „Umsetzung E1–E7“. E8, E9/S, Trap/`next-baut` im SSH-Block, E4-Geduld und
`command_timeout` leben vor allem in `deploy.yml`. V1 Schritt 5/7 decken Trockenläufe ab; ein
voller Server-Pfad entsteht erst mit V3. Anhang C (V1 Schritt 9) muss den Deploy-Block scharf
prüfen.

**Ersatz** (V1 ergänzen):

```text
V1 setzt E1–E7 lokal um und prüft die Deploy-Logik (E3–E5, E8, E4, `next-baut`-Trap) als
extrahierbare Shell-Schnipsel / Trockenlauf (Schritt 5 und 7). E8/E9/S und `command_timeout`
werden in Anhang C (Umsetzungsprüfung) und Abnahme V4 gegen den echten `deploy.yml`-Block
abgenommen – nicht nur lokal.
```

---

### 7. niedrig · `git pull` vs. `public/` · A/B heilt nur den Build-Ordner

`deploy.yml` macht `git pull` (Z. 292) **bevor** Website-Skript kopiert und gebaut wird. Die
laufende Next-Instanz dient aus dem alten `.next` (bzw. später A/B), liest aber weiterhin
`web/public/` vom Disk. Ein Pull kann `public/` unter der laufenden Site ändern – **bestehendes**
Risiko, durch A/B nicht gelöst. Kein Widerspruch zum Planziel, aber ehrlich benennen.

**Ersatz** (Risiken Abschnitt 6):

```text
- **`git pull` und `public/`:** A/B schützt nur den Next-Build-Ordner. Dateien unter `web/public/`
  (und Quelltext auf Disk) können sich während der noch laufenden alten Instanz schon durch
  `git pull` ändern – wie heute. Bewusst akzeptiert; kein zweiter Public-Ordner.
```

---

### 8. niedrig · Plan E2 · Lesbarkeit

E2 ist ein sehr langer Tabellenzellen-Absatz (Ordnerdatei, Allowlist, `BUILD_ID`, Ausweichen,
`next-baut`, Trap, 45 min, 60 s Warten, Logzeile). Umsetzungsfehler durch Überlesen sind
wahrscheinlich.

**Ersatz:** Inhalt belassen, aber unter der Tabelle oder in E2 eine **nummerierte Checkliste**
„website.sh je Start“ und „Deploy Website-Block“ (siehe Befund 1 Reihenfolge) – keine
Sachänderung.

---

## Keine neuen offenen Fragen an den Auftraggeber

Weiterhin nur:

| Nr. | Thema |
|---|---|
| **F1** | Freier Platz (Maßzahl `du -sh web/.next`, Regel 3× + 1 GB oder Variante S). |
| **F2** | Push-Zeitfenster Werktag 10–12 Uhr. |

Keine neue F-Frage aus dieser Prüfung. Befund 3 (URL `/` vs. `/robots.txt`) kann Claude mit der
Default-Empfehlung „bei `/` bleiben + Satz“ ohne Rückfrage erledigen.

---

## Was Claude konkret tun soll

1. Befunde **1–8** (alle niedrig) in den Plan einarbeiten; Historie 15.12.2026.
2. Status auf „Gesamtprüfung eingearbeitet, wartet auf F1 und Freigabe“ setzen.
3. **Nicht** am Ziel „kein zweiter Port / nginx“ oder an der bewussten `npm ci`-Restlücke drehen.
4. Nach F1-OK: V0-Werte/Historie, dann Freigabe durch Auftraggeber, dann V1 wie geplant.
5. Anhang C (Umsetzung) muss explizit prüfen: absolute Pfade, `next-baut` unlesbar/veraltet,
   Löschen vor Umschalten, E4-Schleife, `command_timeout`, E8-Schutz, Variante S nur nach E4 ok.

---

## Plan umsetzungsreif / freigabefähig

**Freigabefähig nach F1: ja**

Kein Befund mit Schwere hoch oder mittel. Der Plan ist **nicht** bulletproof, aber gegen den
aktuellen Code schlüssig und nach Einarbeitung der niedrigen Punkte umsetzungsreif.
