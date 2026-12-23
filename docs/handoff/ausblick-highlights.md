# Handoff: Highlights im Ausblick

**Stand:** 19.12.2026 · Sitzung „Highlights“ · live seit 19.12., **Schalter an** · Regeln:
`CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Auf `/ausblick` je Monat zwölf Highlights der Stadt (große Konzerte, Shows, Theater, Sport), persönlich gemischt für
eingeloggte Nutzer mit Einwilligung (8 + 4), Übersicht oder Galerie, Band der Stadtereignisse (Rheinkirmes,
Japan-Tag …). Ausblick zeigt ab heute (nicht erst ab Tag 61), nur Events mit eigenem Bild, große Häuser (L/XL)
zählen als Kandidaten. Die Ausblick-Box der Startseite nimmt die Stadt-Highlights.

## Wichtige Dateien
- Plan `docs/plan-ausblick-highlights-2026-12-18.md` (Entscheidungen E1–E23, Abschnitt 5 „Abweichungen beim Bau“,
  Anhang A = Cursor-Prüfauftrag Umsetzung), Mockup `docs/mockups/ausblick-highlights-2026-12-18.html`
- Recherche `docs/highlights/` (Kapazitäten, Sonderflächen, Stadtereignisse)
- SQL `database/ausblick_highlights_2026-12-18.sql` (Schema) und `database/ausblick_highlights_daten_2026-12-18.sql`
  (Ortsgrößen, drei neue Spielstätten, 45 Stadtereignisse)
- Web: `web/lib/highlights.ts`, `web/lib/highlights-ansicht.ts`, `web/lib/stadtereignisse.ts`, `web/lib/ausblick.ts`,
  `web/lib/spielstaetten-daten.ts`, `web/components/ausblick-highlights.tsx`, `web/app/ausblick/page.tsx`,
  `web/app/api/konto/highlights/route.ts`, Admin `web/app/admin/stadtereignisse`, Felder in Events und Orten
- Python: `pipeline/bekanntheit.py` (Schritt 3a2 in `main.py`), Tests `tests/test_bekanntheit.py`
- Schalter: `HIGHLIGHTS_AKTIV` in `web/lib/schalter.ts` (aus), `HIGHLIGHT_KI_AUS=1` (Notaus der KI-Frage)

## Aktueller Stand
Schritte 0–4, 5, 6, 6b und 7 gebaut und gepusht (19.12.), Schalter `HIGHLIGHTS_AKTIV` aus – die Website verhält sich
wie vorher; 5b (Kalender-Export E19/E21) wartet auf den Kalender-Plan. Cursor-Prüfung der Umsetzung: Befunde 1–8
eingearbeitet (Plan Abweichung 16), Nachprüfung „pushfähig: ja“. Tests nach dem Merge mit dem Hauptbranch grün
(Web 1.295, Python 1.402), Build ok, `/ausblick` mit Schalter an 129,4 kB gzip.

Erledigt 18./19.12.: SQL (Schema, Daten), Ort-Nachtrag, Nachlauf Bekanntheit (2.175 Events, je Serie einheitlich),
Größenziel 150 kB gzip, Sichtung mit echten Daten; d-live-Bilder (.webp) und falsche „kostenlos“-Preise beim
Schauspielhaus an die Scraper-Sitzung übergeben (Branch `claude/fork-scraper-6874a2`, eigene SQL-Dateien).

## Nächste Schritte (in dieser Reihenfolge)
1. 22.12.: Umbau „Ausblick zweigeteilt“ (Plan Abschnitt 7b, U1–U8) live: Sprungleiste (`components/ausblick-sprung.tsx`),
   Highlights immer offen auf dunkler Bühne, Liste mit Überschrift und Filter darunter, Titel „Ausblick & Highlights“.
   Cursor A9/A10 „pushfähig: ja“. Abnahme durch den Auftraggeber auf der Live-Seite.
   23.12.: Feinschliff U9/U10 live (Kopf hellgrau, Mehrfachfilter Kategorien × Monate in `lib/ausblick-filter.ts`,
   Ausblenden per Skript statt CSS-Regeln), Cursor A11/A12 „pushfähig: ja“.
2. Rückweg bei Problemen: `HIGHLIGHTS_AKTIV = false` + Deploy (Seite wie vor den Highlights).
3. Später: Schritt 5b nach Freigabe des Kalender-Plans; KI-Schätzung der Kapazität für neue Spielstätten.

## Offen beim Auftraggeber
- Datenschutzerklärung: zwei neue Sätze (Abschnitt 7 und Konto-Abschnitt, nur mit Schalter an) mit dem Anwalt abstimmen.
- Kalender-Plan Q1/Q2.
- Einzelne Termine der Stadtereignisse sind „Termin folgt“, bis eine Quelle sie nennt (im Admin unter
  „Stadtereignisse“ nachtragen).
