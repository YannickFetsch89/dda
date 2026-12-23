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

## Nachprüfung

Grundlage: Plan `docs/plan-ausblick-highlights-2026-12-18.md`, Abschnitt 5, Abweichung 16; Diff `git diff 24ddea1..claude/highlights` (Commits `fb03f54`, `2c67da3`). Nichts geändert außer diesem Abschnitt. Nicht gepusht. `HIGHLIGHTS_AKTIV` bleibt `false` (`web/lib/schalter.ts` Z. 68).

Die Oberfläche der Highlights ist bei Schalter aus weiter nicht klickbar. Geprüft an Code, Tests und – für `kernName` – am Live-Bestand der kommenden Events.

### Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npx vitest run` | 103 Dateien, 1295 Tests, grün |
| `npx tsc --noEmit` | grün |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests` | 1378 Tests, OK |

### Befunde 1–8

**1. mittel – eingearbeitet.** Stadt-Highlights der Seite ziehen die Sensibel-Menge vor `highlightsJeMonat` ab (`web/app/ausblick/page.tsx` Z. 47–54, `ohneSensible` in `web/lib/highlights.ts` Z. 315–316). Die Startseiten-Box lädt die Menge nur mit Schalter an und filtert ebenso (`web/components/ausblick-box.tsx` Z. 18–21). Ist die Menge nicht lesbar, lässt die Seite den Abschnitt weg (Z. 49); die Box bleibt die bisherige Ausblick-Auswahl (Z. 19–23). Tests: sensibles Event fehlt im Abschnitt und steht weiter in der Liste; Menge `null` → kein Abschnitt (`web/tests/ausblick-filter.test.tsx` Z. 107–135).

**2. niedrig – eingearbeitet.** `ausblickBox` legt Termine mit Beginn vor `heute` in den aktuellen Monat (`web/lib/ausblick.ts` Z. 113–114). Die Box übergibt `heute` immer, auch bei Schalter aus (Z. 23). Test mit laufender Ausstellung (`web/tests/ausblick-highlights-regeln.test.ts` Z. 131–139).

**3. niedrig – eingearbeitet, mit dokumentierter Abweichung.** GET und PATCH von `/api/konto/highlights` antworten mit Schalter aus 404, bevor etwas gelesen oder gespeichert wird (`web/app/api/konto/highlights/route.ts` Z. 31 und Z. 63; Test Z. 192–198). Ohne Sitzung bleibt es bei 401 aus `kontoRoute` (`web/lib/konto/route.ts` Z. 160–162), gleich bei Schalter an und aus. Der Konto-Export nimmt einen schon gespeicherten Wert weiter auf (`web/app/api/konto/export/route.ts` Z. 60–62 und Z. 113); Abweichung 16 begründet das mit Art. 15. Gespeichert wird nur mit Schalter.

**4. niedrig – eingearbeitet.** `kernName` nimmt den Teil vor Klammer, Schrägstrich oder Gedankenstrich, streicht Ordnungszahl und „Düsseldorf(er)“/„NRW“, und liefert unter 6 Zeichen `null` (`web/lib/stadtereignisse.ts` Z. 108–115). `bandZiel` prüft den vollen Namen und den Kern mit Wortgrenzen (Z. 121–128). Tests: Japan-Tag über den Kern, „Japan-Tagung“ trifft nicht, kurze Kerne `null` (`web/tests/stadtereignisse.test.ts` Z. 40–53).

**5. niedrig – im Repo eingearbeitet.** CSV, Daten-SQL und `database/stadtereignisse_frankreichfest_2026-12-19.sql` setzen das Frankreichfest auf `termin_belegt = false`, `datum_bis` leer. Die Live-Zeile steht noch auf belegt mit Ende 04.07.2027. Das Korrektur-SQL (oder das wiederholbare Daten-SQL) führt der Auftraggeber vor dem Einschalten des Schalters aus. Mit Schalter aus ist das Band unsichtbar.

**6. niedrig – eingearbeitet.** PATCH bei `42703` antwortet 409, sonst 503 (`route.ts` Z. 72–75; Tests Z. 180–189).

**7. niedrig – eingearbeitet.** `.hl { scroll-margin-top: calc(var(--hl-oben, var(--kleben-oben)) - var(--kleben-oben)); }` (`web/app/globals.css` Z. 3188). `html` hält schon `scroll-padding-top: calc(var(--kleben-oben) + 12px)` (Z. 135); zusammen bleibt der Kopf plus die klebende Kategorie-Leiste plus 12 px. Den Handy-Abstand habe ich in diesem Lauf nicht neu gemessen (Schalter aus); die Rechnung passt zu Abweichung 16.

**8. niedrig – eingearbeitet.** Gespeicherte Bekanntheit wird 365 Tage zurück gesucht (`pipeline/bekanntheit.py` Z. 39 und Z. 140, `TAGE_VORAUS`).

### Zusatzprüfungen

**`web/lib/highlights-sensibel.ts`.** `server-only` und `"use cache"` (Z. 5 und Z. 15). Fehlender Dienst-Client, Lesefehler und Ausnahme setzen `FEHLT_NOCH` mit `revalidate: 300` (Z. 10, Z. 18, Z. 27, Z. 35), Erfolg `NORMAL`. Die Funktion gibt `string[] | null` nur an Server-Bausteine. Seite und Box bauen daraus eine Menge und reichen Karten bzw. Event-Karten weiter, keine Sensibel-IDs. `AusblickHighlights` kennt die Menge nicht. Die Konto-Route filtert weiter über `sensibelMenge()` und gibt die IDs nicht aus (bestehender Test).

Ein eigenes `cacheTag` fehlt. Nach einer Änderung an `event_sensibel` kann die Stadt-Auswahl bis `revalidate` 900 s den alten Stand halten. Dieselbe Verzögerung hat der Prozess-Cache von `sensibelMenge()` (10 min). Kein neuer Weg, die IDs nach außen zu geben.

**`ausblickBox` mit `heute` bei Schalter aus.** Die einzige Aufrufstelle ist die Startseiten-Box; sie übergibt `heute` unabhängig vom Schalter. Bei Schalter aus bleibt `nachRang` wahr, die Monatsschlüssel folgen trotzdem dem aktuellen Monat.

**404 der Route bei Schalter aus.** Mit gültiger Sitzung: GET und PATCH 404, kein Update. Ohne Sitzung: 401, weil die Anmeldung vor dem Handler läuft. Das verrät den Schalter nicht.

**`kernName`.** Alle 45 Startnamen: kurze Reste (`boot`, `Art`, `CSD`, `photo`) werden `null`. „Japan-Tag Düsseldorf/NRW“ → `japan tag`, Frankreichfest → `frankreichfest`. „Düsseldorf Festival!“ → `festival`, Weihnachtsmarkt → `weihnachtsmarkt`. Abgleich gegen kommende Events ab 19.12.2026, eingeengt auf Quelle Rang grob Haus/Ticket, `ort_id`, eigenes Bild, nicht `community`: die Kern-Treffer sind die gemeinten Termine (Leuchtende Gärten, Foo Fighters, Die Toten Hosen, KAROL G). „Charity Weihnachtsmarkt“ (Rausgegangen, ohne `ort_id`) und der zakk-Markt (`community`) liegen außerhalb von `bandZiel`. Im Fenster 15.09.–03.10.2027 steht derzeit kein Event-Titel mit dem Wort Festival. Ein späteres Ausblick-Event mit bloßem „Festival“ oder „Weihnachtsmarkt“ im Titel könnte das Band-Ziel vom Guide bzw. von der Website wegziehen. Das Band erscheint erst mit Schalter an.

### Hinweise ohne neuen Befund

- Vor `HIGHLIGHTS_AKTIV` an: `database/stadtereignisse_frankreichfest_2026-12-19.sql` im SQL-Editor ausführen und die Kontrollzeile `ok` prüfen.
- Oberflächen-Abnahme (Chip, Leiste, Galerie, Sprungabstand) bleibt der Lauf mit Schalter an.

### Gesamturteil der Nachprüfung

Befunde 1–8 sind eingearbeitet. Die Zusatzprüfungen zeigen keinen neuen mittleren oder hohen Fehler. Schalter aus, Push nach Rückfrage.

pushfähig: **ja**
