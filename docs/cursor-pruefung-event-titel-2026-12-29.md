# Cursor-Prüfung: Seitentitel der Eventseiten (Plan Search-Console-Befunde, Schritt 2)

**Stand:** 29.12.2026, Branch `claude/reihen-jsonld` (nur lokal), Worktree `wizardly-panini-3df358`

## Was gebaut wurde

- `web/lib/event-titel.ts` (neu): `seitenTitelEvent(e, heute)` setzt „Titel · Datum · Ort“ nach E3/E4 zusammen. Dazu gehören:
  - `titelDatum`: Jahr- und Zeitraum-Regeln, Ende offen;
  - `titelOrt`: nur das ganze Wort „Düsseldorf“ fällt weg, Online-Orte heißen „Online“, leerer Ort → kein Ort;
  - `ortImTitel`: wortweiser Vergleich, Satzzeichen als Leerzeichen;
  - `versalienUmschreiben`: erst an Leerzeichen trennen; Stücke mit Punkt oder Schrägstrich bleiben ganz; Ziffern,
    römische Zahlen bis XX und eine feste Liste bleiben groß;
  - Länge: höchstens 60 Zeichen ohne Marke; zuerst fällt der Ort weg, dann wird an einer Wortgrenze mit „…“ gekürzt;
    Datum und „Abgesagt:“ bleiben.
- Zusätzlich zum Plan entfernt die Funktion U+00AD, U+200B und U+FEFF aus dem Seitentitel, bis Schritt 1 im Scraper live
  ist. Die Stichprobe fand 11 von 1.000 kommenden Events mit weichem Trennstrich.
- `web/lib/seo.ts`: `seitenMetadaten` hat das neue Feld `socialTitel`. Open Graph, Twitter und der Standard-Alt-Text des
  Bildes nehmen es, wenn es gesetzt ist. Ohne `socialTitel` ist alles wie bisher.
- `web/app/event/[kategorie]/[slug]/page.tsx` → `eventMetaDaten`:
  - `titel = TITEL_VORLAGE_NEU ? seitenTitelEvent(e, heute) : anzeigeTitel(...)`;
  - `socialTitel` ist immer der kurze `anzeigeTitel`;
  - `heute` kommt wie bisher aus dem Pool, unter `cacheLife("seite")`.
- `web/lib/schalter.ts`: `TITEL_VORLAGE_NEU = true`. Rückweg: aus + Deploy.
- Tests: `web/tests/event-titel.test.ts` mit 34 Tests, darunter die Testtabellen aus E3 und E4 des Plans. Volle vitest-Suite
  1.467 grün (vor dem letzten Zusatz), tsc und eslint sauber.

## Stichprobe gegen Live-Daten (nur lesend, 1.000 kommende Events, `heute` = 29.12.2026)

- Kein Titel über 60 Zeichen. Etwa 18 % werden gekürzt, meist lange Touren-Titel („… Stadtführung mit deinem Smartphone“).
- Etwa 26 % waren Versalien-Titel und werden umgeschrieben, z. B. „DER KÖNIG DER LÖWEN“ → „Der König Der Löwen“. Das große
  „Der“ mitten im Titel ist nach E4 hingenommen.
- Bei Terminen im Januar steht vor dem Jahreswechsel „2027“. Nach dem 1.1. fällt das Jahr weg, wenn die Seite neu erzeugt wird.
- Lokal mit `next dev` gegen Live-Daten geprüft:
  `<title>Plastikmüll im Rhein. Die große Reise… · 28.8.2026–4.4.2027 · dies.das.düsseldorf</title>`, `og:title` mit dem
  vollen kurzen Titel.
- **Nicht geändert, bewusst:** Quellentitel, die selbst „Düsseldorf“ enthalten („Escape the City Düsseldorf: …“,
  „Die Krimitour Düsseldorf“). Hier ergänzt nicht der Seitentitel etwas; `anzeigeTitel` entfernt wie bisher nur
  „… in Düsseldorf“ am Ende.

## Prüfauftrag für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Umsetzung von Schritt 2 aus docs/plan-search-console-befunde-2026-12-29.md (Seitentitel der Eventseiten, E3/E4) gegen den
Plan. Geänderte Dateien: web/lib/event-titel.ts (neu), web/tests/event-titel.test.ts (neu), web/lib/seo.ts,
web/lib/schalter.ts, web/app/event/[kategorie]/[slug]/page.tsx. Bericht: docs/cursor-pruefung-event-titel-2026-12-29.md.
Antworte auf Deutsch, Befunde nach Schwere (hoch/mittel/niedrig), am Ende „pushfähig: ja/nein“.

Prüffragen:
1. Entspricht seitenTitelEvent den Regeln aus E3 (Datum, Jahr, Zeitraum, Ende offen, Ort, „Düsseldorf“ im Ortsnamen,
   Online, Abgesagt, Länge) und E4 (Versalien) – auch in Fällen, die die Tests nicht abdecken?
2. Regex-Fallen: DUESSELDORF_WORT mit Lookbehind (Unicode-Flag), ROEMISCH (leerer Treffer, „I“, „V“, „X“ als Wort),
   Stücke mit innerem Punkt (z. B. „ST.“, „DR.“ am Wortende vs. „K.I.Z“), Anführungszeichen, Apostrophe.
3. seo.ts: Ändert socialTitel irgendetwas für Seiten, die es nicht setzen (Open Graph, Twitter, Alt-Text)?
4. Cache: Ist es richtig, dass der Titel unter cacheLife("seite") liegt und das Jahr um den Jahreswechsel bis zur
   Neuerzeugung veraltet sein kann (Plan E3 nimmt das hin)? Wird der Seitentitel bei Admin-Änderungen am Event über die
   vorhandenen Tags neu erzeugt?
5. Bleiben H1, JSON-LD (name), Listen und Social-Folien unverändert?
6. Reicht der Schalter TITEL_VORLAGE_NEU als Rückweg?
```
