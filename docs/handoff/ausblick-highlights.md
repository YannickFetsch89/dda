# Handoff: Highlights im Ausblick

**Stand:** 19.12.2026 · Sitzung „Highlights“ · Branch `claude/highlights` (lokal, **nicht gepusht**) · Regeln:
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
Schritte 0–4, 5, 6, 6b und 7 gebaut und lokal committet; 5b (Kalender-Export E19/E21) wartet auf den Kalender-Plan.
Tests grün (Web 1.287, Python 1.377), Build ok. Ohne SQL läuft alles wie bisher (Rückfälle für fehlende Spalten und
Tabelle).

Erledigt 18./19.12.: SQL (Schema, Daten), Ort-Nachtrag, Nachlauf Bekanntheit (2.175 Events, je Serie einheitlich),
Größenziel vom Auftraggeber auf 150 kB gzip angehoben (gemessen 130,5 kB), Sichtung mit echten Daten.

## Nächste Schritte (in dieser Reihenfolge)
1. d-live-Bilder: alle kommenden d-live-Termine haben tote Bildadressen (404 beim Anbieter) – Scraper-Sitzung.
2. Hobbit im Schauspielhaus: eine Zeile (dhaus 2859) hat Preis „kostenlos“ – Scraper-Sitzung prüfen lassen.
3. Cursor-Prüfung der Umsetzung (Plan Anhang A), Befunde einarbeiten.
4. Push nach Rückfrage (mit Schalter aus), lokal mit Schalter an abnehmen (Plan Abschnitt 6), Seitengröße `/ausblick`
   neu messen (Ziel ≤ 150 kB gzip), dann Schalter an.
5. Später: Schritt 5b nach Freigabe des Kalender-Plans; KI-Schätzung der Kapazität für neue Spielstätten.

## Offen beim Auftraggeber
- Datenschutzerklärung: zwei neue Sätze (Abschnitt 7 und Konto-Abschnitt, nur mit Schalter an) mit dem Anwalt abstimmen.
- Kalender-Plan Q1/Q2.
- Einzelne Termine der Stadtereignisse sind „Termin folgt“, bis eine Quelle sie nennt (im Admin unter
  „Stadtereignisse“ nachtragen).
