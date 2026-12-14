# Cursor-Prüfung 3: Plan Deploy ohne Lücke – Ergänzungen S1–S10 (12.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md` (nach Claude-Nachprüfung S1–S10),
`docs/cursor-nachpruefung-deploy-ohne-luecke-2026-12-12.md`, `.github/workflows/deploy.yml`,
`web/deploy/website.sh`, `web/vitest.config.mts` (Plan nennt fälschlich `.ts`), Next 16.4.6
`web/node_modules/next/dist/build/index.js` (Z. 625–632, 1720), `write-build-id.js`,
`shared/lib/constants.js` (`BUILD_ID_FILE = 'BUILD_ID'`), `server/config-shared.js`
(`cleanDistDir: true`). Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## Kurz zu den Prüffragen

1. **E9 Leeren:** Stimmt – bei `cleanDistDir` (Default `true`) löscht `next build` den Inhalt von
   `distDir` außer `cache`, `dev`, `diagnostics`, `lock`, `trace`
   (`build/index.js` Z. 625–632). **BUILD_ID:** Dateiname `BUILD_ID` direkt in `<distDir>/`
   (`constants.js`; Schreiben in `write-build-id.js`). Wird **mitten** im Build geschrieben
   (`build/index.js` Z. 1720, lange vor dem Build-Ende) – allein kein Erfolgsbeweis; mit
   **Exit 0** (E3) taugt sie. Für `website.sh` (E2) an einem **nicht** gerade überschriebenen
   Ordner ebenfalls sinnvoll. **Platz:** Dauer ≈ zwei volle Ordner mit Cache; F1 mit 3× als
   Reserve ist konservativ und stimmig zu E9.
2. **E4 6×5 s:** Sinnvoll (heute ein Versuch nach 5 s, `curl -m 10` in `deploy.yml` Z. 328–329);
   Worst-Case grob unter zwei Minuten – unkritisch für den Deploy. Rückfall nach `npm ci`
   richtig benannt; Restlücke bewusst akzeptiert.
3. **E8 / Variante S:** E8 trifft nur `.next` und nur wenn aktiv `.next-a`/`.next-b` mit
   `BUILD_ID` – nicht aktiv, nicht Rückfall-A/B. S löscht bewusst den **inaktiven** Ordner vor
   dem Build bzw. dessen Cache nach dem Wechsel – siehe Befund 2 zur Reihenfolge vor E4.
4. **E2 → `.next`:** Nach E8 gefährlich – Befund 1.
5. **E7:** Mit dem Hinweis auf `log_rotieren` (`website.sh` Z. 67–76, Schwelle 20 MB) ausreichend
   relativiert.
6. **Alte Schleife:** Bash-Begründung stimmig – laufender `_schleife`-Prozess hat `schleife()`
   bereits geladen; Überschreiben von `~/bin/website.sh` (`deploy.yml` Z. 308) ändert den
   laufenden Funktionskörper nicht. Beim ersten Umstell-Deploy bleibt `.next` die Startquelle der
   alten Schleife und unberührt.
7. **Gesamt:** Ein mittlerer Widerspruch E2↔E8; sonst F1/F2 als offene Auftraggeber-Fragen wie
   behauptet. Statuszeile „Cursor-geprüft“ war für S1–S10 verfrüht (diese Prüfung).

## Befunde

### 1. mittel · Plan E2 Z. 42 / E8 Z. 48 · Fallback auf `.next` ohne `BUILD_ID` kann nach E8 schlechter sein als heute

E2: fehlt `<ordner>/BUILD_ID`, nimmt `website.sh` **`.next`**. E8: ab dem zweiten Deploy im neuen
Ablauf wird `.next` gelöscht. Danach führt derselbe Fallback (kaputtes/fehlendes `BUILD_ID` im
aktiven A/B-Ordner, falscher Name in `next-ordner`, Disk-Glitch) zu wiederholten Starts gegen einen
**nicht existierenden** Ordner – Crash-Schleife alle 3 s (`website.sh` Z. 119–126), ohne dass ein
brauchbarer A/B-Rückfall versucht wird. Heute existiert `.next` praktisch immer als Ziel.

**Ersatz** für den BUILD_ID-Teil in E2 (Z. 42), statt „nimmt `.next`“:

```text
Zusätzlich prüft `website.sh`, ob `<ordner>/BUILD_ID` existiert. Fehlt sie: Warnung ins Log.
Startversuch dann in dieser Reihenfolge (nur Ordner mit vorhandener `BUILD_ID`): (1) der in
`next-ordner` genannte Ordner entfällt; (2) der andere A/B-Ordner (`.next-a` ↔ `.next-b`);
(3) `.next`. Fehlt überall `BUILD_ID`: **nicht** alle 3 s `next start` gegen einen leeren Pfad –
stattdessen Logzeile, `sleep 60`, erneut prüfen (Deploy/Diagnose müssen reparieren).
`~/bin/next-ordner` wird dabei **nicht** umgeschrieben (Quelle der Wahrheit bleibt der Deploy).
Die Startzeile im Log nennt den tatsächlich genutzten Ordner: „Website wird gestartet (Ordner …)“.
```

### 2. mittel · Plan E9 Variante S Z. 49 · Cache-Löschen „nach dem Umschalten“ muss nach erfolgreicher Prüfung liegen

„nach dem Umschalten den `cache` des nun inaktiven Ordners löschen“ – steht nicht ausdrücklich
**nach** bestandener curl-Prüfung (E4-Geduld). Löschen sofort nach `neustart`/Schreiben von
`next-ordner`, bevor E4 greift, schwächt den Rückfall-Ordner (ohne Cache laut Plan startbar, aber
unnötig riskant bei ohnehin knapper Lage). Außerdem fehlt der Satz, dass nie der Ordner aus
`next-ordner` und nie mehr als dessen `cache` (nach Erfolg) bzw. der **inaktive** Ganzordner (vor
Build) gelöscht wird.

**Ersatz** für den S-Absatz in E9 (Z. 49):

```text
**Abgespeckte Variante (S):** (1) **Vor** dem Build: den **inaktiven** Ordner ganz löschen
(inkl. `cache`) – inaktiv nach derselben Regel wie E3; nie den Ordner in `next-ordner`, nie einen
Ordner ohne klare Inaktiv-Zuordnung. (2) **Nach** Umschalten **und** erfolgreicher Prüfung der
neuen Version (E4-Schleife, HTTP ok): nur das Verzeichnis `cache` des nun inaktiven
(vorher aktiven) Ordners löschen – nicht früher, nicht den ganzen Ordner. Dann liegt nur ein
Ordner mit Cache auf der Platte; der Rückfall-Ordner startet auch ohne Cache. Preis: längerer
Build und neu aufzubauender Bild-Cache nach jedem Wechsel. Scheitert E4, wird kein Cache des
Rückfall-Ordners gelöscht.
```

### 3. niedrig · Plan E3 Z. 43 / BUILD_ID · Schreibzeitpunkt mitdenken

`writeBuildId` läuft bei Z. 1720 von `build/index.js`, also bevor Finalisierung/Optimierung zu
Ende sind. E3 verlangt Exit 0 **und** `BUILD_ID` – das bleibt richtig. Ein Satz verhindert, dass
die Umsetzung `BUILD_ID` allein (z. B. parallel zum noch laufenden Build) als Umschalt-Signal
nutzt.

**Ersatz** (Ergänzung E3): `BUILD_ID` allein reicht nicht (wird mitten im Build geschrieben,
`build/index.js` Z. 1720); Umschalten nur wenn `npm run build` mit Exit 0 **endet** und danach
`BUILD_ID` liegt.`

### 4. niedrig · Plan E4 Z. 44 · 6×5 s vs. `curl -m 10`

Sinnvoll gegen Kaltstart-Fehlalarme. Gesamtwartezeit mit Timeout kann Richtung ~1–1,5 min gehen –
für den Deploy ok. Kurz festnageln verhindert Missverständnisse bei der Umsetzung.

**Ersatz** (Satz zur Prüfung mit Geduld): `Bis zu 6 Versuche: jeweils `curl -sf -m 10` auf `/`,
bei Misserfolg `sleep 5`, dann nächster Versuch; erst danach Rückfall. (Erster Versuch darf sofort
nach kurzem Initial-Sleep wie heute 5 s nach `neustart` kommen.)`

### 5. niedrig · Plan Historie Z. 150–151 · Dateiname `vitest.config.ts`

Die Datei heißt `web/vitest.config.mts`. Kein Sachfehler an S1–S10, nur der Verweis.

**Ersatz:** `vitest.config.mts`.

### 6. niedrig · Plan Status Z. 3 · „Cursor-geprüft“ vor Prüfung 3

Status behauptet Cursor-Prüfung inkl. Freigabereife nach Nachprüfung; S1–S10 waren noch nicht
durch diese Prüfung. Nach Einarbeiten der Befunde 1–2 anpassen.

**Ersatz:** `Status: Prüfung 3 (S1–S10) eingearbeitet, wartet auf F1 (Platz) und Freigabe` – bzw.
nach Befundfix wie zutreffend.

## Nicht beanstandet (sachlich ok)

- E8-Löschschutz (aktiv a/b + `BUILD_ID`) und Löschen von `.next` **vor** dem Build des zweiten
  Deploys.
- E7 Fehlerzählung inkl. Hinweis bei Log-Kürzung.
- Risiko „alte Schleife“ / Supabase-Wächter / Paketwechsel-Log.
- V0 misst `web/.next` als F1-Maßzahl; V1 Schritte 8–9 / V2 Anhang C; Abnahme 4 mit Startzeile.
- Offene Auftraggeber-Fragen weiterhin nur F1 und F2 (plus die Planlücken oben, keine neuen F-Fragen).

## Plan umsetzungsreif: nein

Offen: Befunde 1 und 2 (mittel). Nach Schärfung von E2-Fallback und Variante-S-Reihenfolge erneut
kurz prüfbar; dann bei F1-OK freigabefähig.
