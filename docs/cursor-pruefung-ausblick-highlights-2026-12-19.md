# Cursor-Prüfung: Umsetzung Highlights im Ausblick (19.12.2026)

Grundlage: `docs/plan-ausblick-highlights-2026-12-18.md` (Abschnitt 5 „Abweichungen beim Bau“ 1–15, Historie 18./19.12.), `CLAUDE.md`. Geprüft: lokaler Branch `claude/highlights`, `git diff origin/claude/setup-project-structure-5QNOf...claude/highlights`, Commits `0748b07` bis `24ddea1`. Nichts geändert außer diesem Bericht. Nicht gepusht.

SQL (`database/ausblick_highlights_2026-12-18.sql`, `…_daten_…sql`, Ort-Nachtrag) laut Auftrag in der Live-Datenbank ausgeführt; Code noch nicht live; `HIGHLIGHTS_AKTIV` = `false`. Größenziel `/ausblick` laut Auftraggeber 150 kB gzip (gemessen 130,5 kB). Bewusst nicht gebaut: Schritt 5b (E19/E21) und KI-Schätzung der Kapazität (Abweichung 3 und 12).

Die Oberfläche der Highlights (Chip, Aufklappen, Leiste, Galerie) ist bei Schalter aus im Browser nicht erreichbar. Geprüft an Komponente, CSS, Server-HTML der Tests (`web/tests/ausblick-filter.test.tsx`) und den übrigen Tests. Live-Klick folgt der Abnahme mit Schalter an.

## Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npx vitest run` | 103 Dateien, 1288 Tests, grün |
| `npx tsc --noEmit` | grün |
| `npm run lint` | nur die bekannten Altfehler `components/cookie-banner.tsx` und `deploy/jail-shim.cjs` (3 errors) |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests` | 1378 Tests, OK |

## Abweichungen beim Bau

Die dokumentierten Abweichungen 1–15 sind im Code wiederzufinden und widersprechen dem freigegebenen Rest nicht: Bekanntheit in `pipeline/bekanntheit.py` (3a2), `highlights_ansicht` außerhalb von `PROFIL_SPALTEN`, Kalender zurückgestellt, `FEHLT_NOCH`-Cache, `spaltenFehlt` um die neuen Event-Spalten, E23 ohne Grundstufe 1, `data-bleibt-offen`, `kapazitaet_quelle_url`, Admin-Stadtereignisse mit Service-Schlüssel nach Admin-Prüfung, Startseiten-Box mit `nachRang = false`, Seitengröße 150 kB, Bekanntheit je Serie (oberer Median), `ausblickMonate`, `#highlights` klappt auf.

## Geprüft ohne Befund (Kern)

- **Ausblick ab heute, E18, E23:** `istAusblickEvent` verlangt eigenes Bild, Rang ≤ 2, Ortsseite, `istGross` (Stufe 3 oder L/XL mit Stufe 2 ohne Kleinformat/Szene), kein Stamm. `ausblickLaden` mischt Nah- und Fernpool ohne Beispieldaten. Sitemap übergibt `grosseOrtIdsLaden`; Fehler dort → leere Menge, kein 503. `eventsZuordnen` legt jedes Ausblick-Event nur in `ausblick`. Laufende Termine stehen über `ausblickMonate` im aktuellen Monat. Tests in `ausblick-highlights-regeln.test.ts`.
- **Highlight-Wert und Vielfalt:** XL/L/M/S/unbekannt, Bekanntheit, Quellen, Mehrtägig; Caps 4/6/1 auch für „ja“; „nein“ nie; höchstens 12; 8+4 mit Auffüllen; kein Event doppelt. Tests in `highlights.test.ts`.
- **Route `/api/konto/highlights`:** nur angemeldet, `Cache-Control: private, no-store`, GET ohne Einwilligung ohne Merkliste, mit Einwilligung ohne sensible Events und ohne Werte; PATCH nur die zwei Ansichten bzw. leer. `highlights_ansicht` nicht in `PROFIL_SPALTEN`. GET bei fehlender Spalte 200.
- **Oberfläche:** Chip vor „Alle“, `<details>` ohne `open`, `data-bleibt-offen`, Hash `#highlights`, Ansicht in `localStorage` plus Konto-PATCH, Leiste `top: var(--hl-oben, var(--kleben-oben))`, Texte E5/E6, Galerie-Tabs mit Pfeiltasten, Dunkelmodus-Regeln in `globals.css`. Kalender-UI fehlt wie Abweichung 3.
- **Band:** `wannText` nur mit `termin_belegt` und `datum_von`, sonst „Termin folgt“. Start-CSV: 45 Einträge, belegt immer mit Quelle und Beginn, 14 „Termin folgt“. Admin-Prüfung verlangt Beginn und `quelle_url`. `bandZiel`: Event im Zeitraum, sonst interner Link, sonst https-Website; `javascript:` und `http:` fallen raus.
- **Startseite E17:** mit Schalter an aus `stadtHighlightEintraege`, `ausblickBox(..., nachRang = false)`.
- **Rückfälle:** `spaltenFehlt` kennt `ausblick_highlight|bekanntheit|quellen` (mit Test). `ortKlassenLaden` / `stadtereignisseLaden` bei Fehler leere Liste, Cache ≥ 5 min. Admin-Orte und Event-GET laden ohne Kapazitäts- bzw. Highlight-Spalte weiter.
- **Admin:** Whitelists und Prüfregeln für `ausblick_highlight` und Kapazität; Stadtereignisse `adminRoute` zuerst, dann Service-Schlüssel; Protokoll und `revalidateTag`.
- **Bekanntheit:** Näherung E11, Notaus, Limit 400 in `main.py`, ein KI-Aufruf je Titel+Ort, Übernahme gespeicherter Werte, Median.
- **Datenschutz:** die zwei neuen Sätze nur mit `HIGHLIGHTS_AKTIV`.

## Befunde

### 1. mittel · Plan Abschnitt 4 Z. 90–91 · `web/app/ausblick/page.tsx` Z. 50 · `web/components/ausblick-box.tsx` Z. 17 · `web/lib/highlights.ts` Z. 251

Kandidaten der Highlights schließen sensible Events aus. Die Server-Auswahl der Stadt-Highlights (Seite und Startseiten-Box) ruft `highlightsJeMonat` ohne die Sensibel-Menge auf; gefiltert wird nur, wenn `persoenlich` gesetzt ist. Die Konto-Route filtert (`route.ts` Z. 32–41, Test). Ein als sensibel geführtes großes Event kann so als Stadt-Highlight für alle erscheinen, obwohl „Für dich“ es nie vorschlägt.

Vorschlag: In `highlightsDaten` und in `AusblickStartBox` `sensibelMenge()` laden und als `{ interessen: null, gemerkt: [], sensibel }` übergeben (oder ein eigenes Argument `sensibel`). Schlägt das Laden fehl: Highlights-Abschnitt weglassen bzw. Box wie bisher, nie die IDs nach außen. Test: sensibles Ausblick-Event steht nicht in den Stadt-Highlights.

### 2. niedrig · `web/lib/ausblick.ts` Z. 113 · Abweichung 14

`ausblickMonate` und `highlightMonat` legen laufende Termine in den aktuellen Monat. `ausblickBox` gruppiert weiter nach `e.datum.slice(0, 7)`. Eine seit November laufende Ausstellung kann in der Startseiten-Box unter dem vergangenen Monat landen und die Verteilung über die Monate verzerren.

Vorschlag: In `ausblickBox` denselben Monatsschlüssel wie `highlightMonat(e, heute)` verwenden (`heute` übergeben) und einen Test mit laufendem Termin.

### 3. niedrig · `web/app/api/konto/export/route.ts` Z. 60–62 und Z. 111–112

Datenschutztexte zu `highlights_ansicht` erscheinen nur mit Schalter an. Der Konto-Export nimmt die Spalte unabhängig von `HIGHLIGHTS_AKTIV` auf, sobald sie gesetzt ist. Mit Schalter aus kann die Route trotzdem per PATCH beschrieben werden.

Vorschlag: Export-Feld und PATCH/GET der Ansicht an `HIGHLIGHTS_AKTIV` binden (bei aus: Feld weglassen, PATCH 404 wie andere Schalter-Routen) – oder den Datenschutztext unabhängig vom Schalter führen, analog zu `SOCIAL_PROFILE_VERLINKT`.

### 4. niedrig · `web/lib/stadtereignisse.ts` Z. 107–110 · E12

`bandZiel` verlangt den vollständigen normalisierten Namen als Wortfolge im Event-Titel. Die Startnamen sind lang („Japan-Tag Düsseldorf/NRW“, „25. Düsseldorfer Frankreichfest“, „Uniper Düsseldorf Marathon“). Ein Event „Japan-Tag 2027“ trifft nicht; es bleibt die Website. E12: „gleicher Name im Zeitraum“.

Vorschlag: Zusätzlich auf einen kurzen Kern prüfen (z. B. gespeicherter `name_kurz` oder die erste Phrase vor Klammer/Schrägstrich), mit Wortgrenzen wie bisher. Bis dahin ist der Rückfall auf die Website in Ordnung.

### 5. niedrig · Plan Schritt 1 · `docs/highlights/stadtereignisse-start-2026-12-18.csv` Z. 24

Schritt 1: unsichere Termine (Rheinkirmes-Ende, Frankreichfest, Lichterfest) bis zur Bestätigung „Termin folgt“. Frankreichfest ist `termin_belegt = ja` mit Ende 04.07., das die Notiz selbst als abgeleitet und noch zu prüfen kennzeichnet. Lichterfest und Rheinkirmes sind inzwischen mit Quelle belegt.

Vorschlag: Frankreichfest auf „Termin folgt“ setzen oder das Ende mit einer Quelle belegen, die den 04.07. nennt; Daten-SQL und CSV angleichen.

### 6. niedrig · `web/app/api/konto/highlights/route.ts` Z. 63–66 · Test Z. 173–176

GET bei fehlender Spalte bleibt 200. PATCH antwortet dann mit 503. SQL ist ausgeführt; der Fall betrifft nur einen Deploy vor dem SQL oder einen Rechtefehler.

Vorschlag: Bei fehlender Spalte 200 mit `ansicht` aus dem Body und Hinweis, dass nichts gespeichert wurde – oder 409 statt 503, damit „nicht verfügbar“ nicht die ganze Konto-API meint. Der Test wäre anzupassen.

### 7. niedrig · `web/components/ausblick-highlights.tsx` Z. 289 und Z. 407 · E20

`scrollIntoView` und `html { scroll-padding-top }` kennen `--kleben-oben`, nicht die gemessene Höhe der Kategorie-Leiste (`--hl-oben`). Am Handy kann der aufgeklappte Abschnitt unter Kopf und Kategorie-Leiste rutschen.

Vorschlag: Beim Sprung `scroll-margin-top` am Abschnitt auf `var(--hl-oben, var(--kleben-oben))` setzen.

### 8. niedrig · `pipeline/bekanntheit.py` Z. 140

Gespeicherte Serienwerte werden nur bei Terminen der letzten 60 Tage gesucht. Eine Pause länger als 60 Tage zwischen zwei Terminen derselben Veranstaltung kann die KI erneut fragen und einen abweichenden Wert setzen.

Vorschlag: Fenster auf den Ausblick-Horizont (oder ohne Datumsgrenze, nur gleicher Titel und `ort_id`) erweitern.

## Gesamturteil

pushfähig: **nein**

Offen ist der mittlere Befund 1 (sensible Events in den öffentlichen Stadt-Highlights). Die übrigen Punkte sind Feinschliff. Nach Einarbeitung von 1 und erneutem Testlauf kann der Push mit Schalter aus erfolgen; die Oberflächen-Abnahme bleibt der Lauf mit Schalter an.
