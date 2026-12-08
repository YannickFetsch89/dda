# Handoff: Orte-Guide (Ortsseiten, Restaurants & Cafés, Kneipen & Bars, Clubs, Weihnachtsmärkte)

**Stand:** 08.12.2026 · Bereichs-Sitzung „Orte-Guide“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Eigene Ortsseiten `/orte/<slug>` für Spielstätten mit Programm (`events.ort_id`) und kuratierte Guides mit eigener
dies.das-Wertung und Texten in eigener Stimme: Restaurants & Cafés (inkl. Imbisse, Kindercafés), Kneipen & Bars, Clubs,
Weihnachtsmärkte (Saison).

## Wichtige Dateien
- `docs/plan-locations-2026-11-18.md` (Schritte §4, offene Entscheidungen §9), `docs/plan-restaurantguide-2026-11-26.md`
  (Wertung A2, Bilder B, Texte C), `docs/plan-kneipen-bars-2026-11-07.md`, `docs/plan-clubs-2026-11-11.md`,
  `docs/plan-weihnachtsmaerkte-2026-11-17.md`, `docs/texte-floskeln-2026-12-02.md`, `docs/namen-kuerzen-2026-11-30.md`
- `scraper/orte/` – Kandidaten, Profile, Bilder (`restaurant_bilder.py`, `restaurant_bilder_auswahl.py`), Texte, Floskeln
- `scraper/weihnachtsmaerkte/` – `toubiz_lesen.py`, `import_maerkte.py`, `bilder.py`
- `data/spielstaetten/*.csv`, `data/weihnachtsmaerkte/*.csv`
- `web/app/orte/…`, `web/app/guides/{clubs,kneipen-bars,restaurants-cafes,weihnachtsmaerkte}`, `web/app/admin/orte`,
  `web/lib/schalter.ts` (`WEIHNACHTSMAERKTE_VERLINKT`)

## Aktueller Stand
Ortsseiten Schritte 1–3 live (19./20.11.). Kneipen & Bars und Clubs live. Restaurant-Guide: Bilder, Wertung, Texte,
Merkmale, Namen, Floskel-Runden live (bis 02.12.). Weihnachtsmärkte Stufe 1a/1b live.

## Entscheidungen des Auftraggebers (08.12.2026)
- Weihnachtsmärkte: **kein Toubiz-Abgleich** (eigene, geprüfte Daten gehen vor), Areal Böhler 12.12. offen (keine
  Änderung), Schalter `WEIHNACHTSMAERKTE_VERLINKT` **Anfang Januar** aus (dann melden).
- Prüfauftrag „Google-Bewertungen und Foto-Cache vs. Places-Bedingungen“: **erledigt**, aktuelle Umsetzung ist in Ordnung.

## Aufgabe für diese Sitzung: offene Fragen listen
Der Auftraggeber möchte **alle offenen Fragen als Liste** bekommen und beantwortet sie dann. Bitte zuerst die Pläne lesen und
eine nummerierte Liste mit kurzer Erklärung und Empfehlung je Frage vorlegen – nichts bauen, bevor er geantwortet hat:
- **Locations-Plan §9** (sieben offene Entscheidungen): Stone im Ratinger Hof; Bilker Bunker/Schleuse Zwei (SQL
  `database/orte_bunker_zusammen_2026-11-20.sql` existiert – Stand prüfen); Theater an der Kö; Dachseite Kunstsammlung NRW;
  Saalseiten; Arten für Rathaus und Alter Bahnhof; abgeschaltete Spielplätze/Weihnachtsmärkte enden heute als 404.
- **Restaurant-Plan B4–B7** (u. a. Anwaltsfrage zu Website-Fotos, Mail-Vorlage an Betriebe, Feinschmecker-Frage Phox).
- **Erklärtext zur dies.das-Wertung (A2, UWG § 5)** fehlt womöglich auf der Website (vermutet, rechtliches Risiko) – prüfen und
  als Frage aufnehmen; ebenso die Admin-Liste „Ambiente prüfen“.
- `data/spielstaetten/kandidaten.csv`: 153 von 409 Zeilen ohne `entscheidung` – gewollt?
- Clubs: KI-Profile laufen nicht im täglichen Lauf (Plan Z. 80) – gewollt?
