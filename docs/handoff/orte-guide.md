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

## Offene Punkte (Stand 02.01.2027, vom Auftraggeber zum Merken erbeten – bei Gelegenheit erinnern)
1. **Fingerabdruck:** Bericht des ersten täglichen Laufs (02.01., 04:30 UTC) prüfen; dann **S6** – markierte Bilder von
   Hand neu wählen (Admin → Orte → Filter „Foto neu wählen“; Stand nach S3: 158 „lädt nicht mehr“, 39 „nicht mehr unter
   den 10“, 13 Spielplätze „keine Place-ID“). Nach einigen Tagen Website-Log auf „Ort-Foto … HTTP 400“ prüfen.
2. **Instagram-Handles:** Vorschläge für 111 Clubs/Spielstätten/Kneipen im Admin bestätigen (Filter „Instagram prüfen“);
   Welle 2 (Restaurants, Cafés) noch nicht gelaufen.
3. **Fragenliste 08.12.2026** (Antworten nicht vermerkt): Erklärtext zur dies.das-Wertung (UWG), 404 für abgeschaltete
   Spielplätze/Märkte, Restaurant-Plan B5/B7, 11 kurze Restaurant-Texte nie eingespielt, 153 Zeilen `kandidaten.csv`
   ohne Entscheidung, Club-KI-Profile nicht im täglichen Lauf.
4. **Vorgemerkt (nur mit Plan):** Feld `orte.art`; Fehler in der Ortsliste (siehe „Vorgemerkt“ unten).
- **Erledigt 02.01.2027:** Weihnachtsmarkt-Schalter `WEIHNACHTSMAERKTE_VERLINKT` aus, Zeile in `public/llms.txt`
  entfernt; Seiten bleiben erreichbar und in der Sitemap (Plan E10). Nächste Saison: Schalter wieder an, Zeile zurück.
- **Entschieden 02.01.2027:** Die 7 nicht sichtbaren Kneipen/Bars ohne gültiges Titelbild werden dauerhaft ignoriert
  (Score unter 7 → nicht sichtbar, Bild spielt keine Rolle).

## Aktueller Stand
Ortsseiten Schritte 1–3 live (19./20.11.). Kneipen & Bars und Clubs live. Restaurant-Guide: Bilder, Wertung, Texte,
Merkmale, Namen, Floskel-Runden live (bis 02.12.). Weihnachtsmärkte Stufe 1a/1b live.

## Entscheidungen des Auftraggebers (08.12.2026)
- Weihnachtsmärkte: **kein Toubiz-Abgleich** (eigene, geprüfte Daten gehen vor), Areal Böhler 12.12. offen (keine
  Änderung), Schalter `WEIHNACHTSMAERKTE_VERLINKT` **Anfang Januar** aus (erledigt 02.01.2027).
- Prüfauftrag „Google-Bewertungen und Foto-Cache vs. Places-Bedingungen“: **erledigt**, aktuelle Umsetzung ist in Ordnung.

## Befund 08.12.2026 (Fragenliste vorgelegt, Antworten des Auftraggebers stehen aus)
- **Locations §9, Punkte 1–6** sind laut `kandidaten.csv` und Code schon entschieden: Stone geschlossen → Ratinger Hof
  (`pipeline/ortsnamen.py`), Bunker/Schleuse zwei Orte („Bunker“ per `orte_bunker_zusammen_2026-11-20.sql` in „Bilker
  Bunker“ – ob ausgeführt, ist ohne DB-Zugang nicht prüfbar), Theater an der Kö eigene Seite (20.11.), Kunstsammlung-Dachseite
  ja, 22 Säle ja, Arten Rathaus/Alter Bahnhof bestätigt. Offen bleibt nur die 404 für abgeschaltete Spielplätze/Märkte.
- **Erklärtext zur Wertung fehlt** (bestätigt): Detailseite zeigt „dies.das-Wertung x / 10“ ohne Erklärung, keine
  Erklärseite, Meta-Text der Restaurant-Übersicht sagt noch „kuratiert nach Bewertung“, Sortierung heißt „Bewertung“.
- **Admin-Liste „Ambiente prüfen“ fehlt** (bestätigt): ersetzt durch die lokale Auswahlseite
  `scraper/orte/restaurant_bilder_auswahl.py`; deren Daten (`data/restaurant_bilder/`) sind mit der alten Platte verloren.
- **B4/B6 de facto erledigt**, B5 und B7 offen; die 11 kurzen Restaurant-Texte (Fall 2, u. a. Phox, Küppers) wurden nie
  eingespielt.
- `kandidaten.csv`: alle 153 leeren Zeilen sind Häuser; 142 davon mit Vorschlag „keine Seite“/„Guide-Seite vorhanden“,
  nur 11 „neue Ortsseite“ (je 2 Events, meist Art Sonstiges/ohne Adresse).
- Lokale `.env` enthält noch Platzhalter → Live-DB von der Sitzung aus nicht lesbar.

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

## Club-Bilder als eigene Dateien, geschlossene Clubs (Auftrag 23.12.2026)
- Bilder der Clubs, deren Google-Foto abgelaufen ist, als WebP unter `web/public/ort-bilder/clubs/` (rotieren nicht).
  Erst GRAF, Smiley, Diamond (Website des Clubs); SQL `database/orte_clubs_bilder_2026-12-23.sql` nach dem Deploy.
  SQL ausgeführt (3 × ok). Teil 2 (`database/orte_clubs_bilder_2_2026-12-23.sql`, nach dem Deploy): Knight Club,
  Samy's, Mahiki (Urheber laut Auftraggeber der Club selbst), 102 Club (Foto des Inhabers statt Pressefoto) aus Dateien
  des Auftraggebers, dazu The Eight (Website) und Nachtresidenz (Facebook des Inhabers); Google-Fotos per Places-API
  mit Bildvergleich zugeordnet: QUEENZ (KF), Revolution Nachtpalast (Club selbst), Rio Arriba (houzan Taher), R25
  (Alexander Ries) – Google-Fotos nie als Datei.
- Rio Arriba (23.12., nur Recherche): eigene Seite „Bar“, visitduesseldorf „Bar“ (auch Tapas/Restaurant), lifeintown
  „Club-Bar-Lounge“ mit DJ-Clubnights am Wochenende, Mi–So 22–5 Uhr, Tanzkurse; rio-arriba.de nicht erreichbar.
  Eher Bar mit Club-Abenden. Entscheidung: bleibt Club, Bar-Wertung 6,8 (nicht im Bar-Guide; Vermerk
  extras.bar_pruefung, nicht ddd_wertung – die überdeckt im Admin den Club-Score), Text mit Bar-Hinweis (SQL Teil 2).
  Merke: Eine Kneipe/Bar mit Wertung < 7 setzt die Bild-Auswahlseite inaktiv – auch_club-Orte damit nie unter 7 führen.
- `extras.dauerhaft_geschlossen` (Datum): Club-Seite bleibt mit Hinweis (noindex, ohne Score/Stufe/Programm/JSON-LD),
  fehlt in Liste, Karte, Stadtteilseiten, Sitemap, „Ähnliche Clubs“ (`istGeschlossen`, lib/clubs.ts). Erster Fall: QUEENZ.
  Im Admin noch nicht pflegbar (nur per SQL).
  Neue extras-Felder für die Website immer in `EXTRAS_FELDER` (lib/orte.ts) aufnehmen – sonst kommen sie nie an (23.12.).

## Club-Score von Hand, halbe Schritte, kürzere Namen (Auftrag 23.12.2026)
- `extras.club_score_hand` ({programm|szene|profil|beliebtheit: Zahl}) geht der Berechnung vor
  (`score_hand` in scraper/orte/clubs_profil.py) – der Neulauf nach jedem Scraper-Lauf (main.py → scores_neu) hält ihn.
  Erste Werte: R25 Programm 8,5/Profil 7,5; Schleuse Zwei Beliebtheit 7/Szene 7; zakk Szene 7,5; Ratinger Hof
  Szene 5,5; Rudas Szene 6,5. Im Admin noch nicht pflegbar (nur SQL).
- Alle Teilwerte auf ,0/,5 (floor(x*2+0.5)/2), Gesamt aus den gerundeten Teilen; Website zeigt Teilwerte immer mit
  einer Nachkommastelle („7,0“), Gesamt bleibt „9/10“.
- Namen im Club-Guide ohne „Düsseldorf“/„Club“ (außer Diamond Club & Cocktailbar, Samy’s Club, Kö Club), Slugs
  unverändert; `MANUELLE_GENRES` jetzt per Slug. 102 Club bleibt so (Auftraggeber 23.12.).
- „Empfohlen“ sortiert nach dem genauen Wert aus den Teilwerten (`clubScoreGenau`, zwei Nachkommastellen), bei
  Gleichstand Programm, dann Google-Bewertungen; Stufen A/B/C und Anzeige „9/10“ hängen weiter am ganzzahligen Gesamt.
- Handwerte (`database/orte_clubs_handwerte_2026-12-23.sql`): zakk alle vier Teile je 0,5 niedriger; fehlende
  Szene-/Programmwerte von 12 Clubs (B/C) nach Liste des Auftraggebers; Profil unter 3,0 → 3,0, GRAF Profil 5,0.
- Club-Kacheln einheitlich 16:9 (vorher A/B 4:3, „Sonstige“ 16:7). SQL `database/orte_clubs_scores_namen_2026-12-23.sql`.

## Google-Fotos (Auftrag 08.12.2026; Bilder neu gesetzt 09.12., Erneuerungs-Job gebaut, nicht live)
Abgelaufene Foto-Namen → Kartenbilder 404. Probelauf `scraper/orte/google_fotos_pruefen.py`, Bericht
`docs/google-fotos-probelauf-2026-12-08.md`: 839 Bilder geprüft, 536 gültig, 240 eindeutig wiederfindbar, 49 mehrdeutig,
14 nicht gefunden; abgelaufen sind nur automatisch gesetzte Titelbilder (ohne foto_manuell). Vorschlag dort (Eintragen,
Neuwahl-Liste, wöchentlicher Job, Route-Rückfall). Spielplätze ausdrücklich ausgenommen.

Stand 09.12.2026:
- 240 eindeutige Namen eingetragen, 55 Titel vom Auftraggeber gewählt (`google_fotos_auswahl.py`, Port 3651).
  7 nicht sichtbare Kneipen/Bars (Score < 7) ohne gültiges Titelbild: dauerhaft ignoriert (Auftraggeber 02.01.2027).
- Otto's Skybar (8,3), Zum goldenen Fass (7,6), Im Dom (7,0) freigeschaltet, Texte Otto's/Fass neu; Titel Fass und Im Dom
  von der eigenen Website, Essensbilder aller drei über `bilder_nachwahl.py` (Port 3652, Titel/zweites Bild je Ort,
  Website-Bilder, eigene Adresse; Google-Adressen gesperrt).
- (Stand vor S4, ab dem S4-Deploy überholt: täglicher Job, siehe Fingerabdruck S4 oben) Erneuerungs-Job `google_fotos_erneuern.py` + `.github/workflows/google-fotos.yml`: alle 2 Wochen montags ab 14.12.2026,
  Bildvergleich höchstens 1.000 /media je Monat, läuft erst mit GitHub-Variable `GOOGLE_FOTOS_ERNEUERN=1` (nicht gesetzt).
  Markiert unauflösbare Fälle in `extras.foto_neu_waehlen` {datum, grund, name}; Admin zeigt sie (Orte-Liste mit
  Filter „Foto neu wählen“, Hinweis im Bild-Abschnitt, Cockpit-Aufgabe), solange das markierte Foto noch gespeichert ist.
  Cursor-Prüfung `docs/cursor-pruefung-google-fotos-2026-12-09.md`: abnahmefähig hinter dem Schalter, Befunde 2, 3, 6
  eingearbeitet (siehe Probelauf-Bericht, Abschnitt „Cursor-Prüfung“). Deploy nur nach OK des Auftraggebers.
  Live seit 09.12. (a9a7d87). Probe auf GitHub sauber, Stichprobe „Fotograf und Maße“ 12/12 gleiches Bild.
  Variable `GOOGLE_FOTOS_ERNEUERN=1` gesetzt (09.12.). Erster Lauf 14.12.: 674 erneuert, 36 markiert, 130 verschoben.
  15.12.: feste Foto-Kennung (`google_foto.kennung` aus `googleMapsUri`, `scraper/orte/foto_kennung.py`) – Job findet Fotos
  ohne Bildabruf wieder, Werkzeuge und Admin speichern sie mit (SQL `database/orte_foto_kennung_2026-12-15.sql`).
  Cursor-Prüfung abnahmefähig (Befund 1 bewusst gelassen: Google-Foto bleibt Rückfall neben eigenem Titelbild). Live
  seit 16.12. (74f40ac), SQL ausgeführt (4 × ok). Nächster Lauf 28.12.: Kennungen werden nachgetragen; ~240 mehrdeutige
  Bilder brauchen je einen letzten Bildvergleich (bis etwa Ende Januar). Danach Website-Log auf „Ort-Foto … HTTP 400“ prüfen.
- Website-Bilder von Fass und Im Dom laufen über den Bild-Proxy (keine eigene Kopie wie bei `kopie_ablegen`).
- Website `/ort-foto` nutzt dasselbe /media-Kontingent; Zwischenspeicher hängt am Foto-Namen. Abrechnung in der
  Google Cloud prüfen. `google_places.py --aktualisieren` lässt seit 09.12. jedes vorhandene Foto stehen (Google-Foto,
  `foto_manuell`, eigenes Titelbild) und setzt nur bei Orten ohne Bild Googles erstes Foto (`foto_behalten`).

## Fingerabdruck für jedes Google-Foto (Auftrag 29.12.2026)

- Anlass: 88 kaputte Restaurant-Bilder (alle Google-Fotos ohne Kennung), Spielplätze ebenso betroffen. Plan
  `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` (Fassung 6a), Cursor-Bericht
  `docs/cursor-pruefung-google-fotos-fingerabdruck-2026-12-29.md` („baufähig: ja“ nach Fassung 6). F1–F6 entschieden:
  Monatsdeckel weg, täglicher Lauf, Wochenmail und Sofortalarme an hallo@diesdas.events, kein Nachrücken des
  Essensbilds, Abdruck wird gespeichert; Übergangsfrist statt Google-Maps-Scraping (abgelehnt).
- Reihenfolge: S1 → S2 → S7 → S5+S5b → S3 → S4 (direkt nach S3) → S6. Vor Änderungen an `scraper/spielplaetze/*` die
  Spielplatz-Sitzung informieren (F4), vor S7 die Sitemap-Sitzung.
- **S1 gebaut 29.12.** (nicht gepusht, Cursor-Prüfung steht aus): `scraper/orte/foto_abdruck.py` (`abdruck_v2`,
  `abstand`, `abdruck_gueltig`, `google_foto_eintrag` als einziger Bauer), `web/lib/foto-abdruck.ts` (gleiche
  Rechnung, sharp nur zum Dekodieren). Tor-Test: 22 Testbilder in `tests/daten/abdruck_v2/` (eigene Bilder, 400 px,
  4 Hochformate, 2 Panoramen, Graustufe, PNG mit Alpha; neu erzeugen mit `python -m tests.daten.abdruck_v2_erzeugen`),
  Python ↔ TypeScript **0 Bit** Abweichung bei allen. Graustufe ganzzahlig mit 299/587/114, damit die Summen in beiden
  Sprachen exakt gleich sind (Test: gleich wie die Fließkomma-Fassung). ≈ 0,06 s je Bild in Python.
- **Cursor-Prüfung S1** (`docs/cursor-pruefung-fingerabdruck-s1-2026-12-29.md`, „pushfähig: ja“, S1-1–S1-4 niedrig)
  eingearbeitet: Tor verlangt jetzt gleichen Hex-Wert (0 Bit); zwei weitere Testbilder (`23-icc.jpg` mit
  farbänderndem Profil, `24-exif6.jpg` mit EXIF-Drehung, beide als „scharf“ geprüft); CMYK und 16 Bit lehnen beide
  Fassungen ab (Python über den Pillow-Modus; ein 16-Bit-RGB-PNG liest Pillow als 8 Bit, die Website lehnt es ab –
  Google liefert so etwas nicht); neu `google_foto_namenswechsel(alt, foto)` für S4 (neuer Name, Abdruck übernommen,
  nur bei gleicher Kennung).
- **S2 gebaut 29.12.** (nicht gepusht, Cursor-Prüfung steht aus): alle Schreibstellen über `eintrag_laden` bzw.
  im Admin über `abdruckVonGoogle` (Liste und Einzelheiten: Plan, Historie 29.12.). **Vor dem Deploy** muss der
  Auftraggeber `database/orte_foto_abdruck_2026-12-29.sql` ausführen (sonst speichert die alte Funktion den Abdruck
  nicht; danach lehnt sie Google-Bilder ohne Abdruck ab). Lokale Werkzeuge (Bild-Auswahlseite, Nachwahl,
  Spielplatz-Pflege, SQL-Erzeuger) laden das gewählte Foto jetzt einmal mit 400 px – braucht `GOOGLE_PLACES_API_KEY`.
  Schreibstellen-Test `tests/test_foto_schreibstellen.py` meldet jede neue, nicht eingeordnete Schreibstelle.
- **Cursor-Prüfung S2** (`docs/cursor-pruefung-fingerabdruck-s2-2026-12-29.md`, „pushfähig: ja“, S2-1–S2-4 niedrig)
  am 01.01.2027 eingearbeitet (Protokoll ohne Abdruck, Place-ID-Regel in Python gleich streng, Randtests,
  Trockenlauf von `ort_nachladen.py` ohne Fotoabruf).
- **01.01.2027: S1+S2 live** (039a877; SQL `orte_foto_abdruck_2026-12-29.sql` vorher ausgeführt, 6× ok).
- **S7 ausgeführt 01.01.** (SQL 16× ok): `database/sitemap_lastmod_fotos_2027-01-01.sql` –
  Sitemap-lastmod zählt Fotos nur noch bei anderem Foto (Kennung), nicht bei neuem Namen/Abdruck. Muss vor S3
  ausgeführt sein. Sitemap-Sitzung informiert. Danach: S5+S5b (ein Deploy).
  Cursor S7 „ausführbar: ja“, S7-1–S7-3 eingearbeitet (Urheber/Link zählen mit, 16 Kontrollzeilen, Website-Test
  `web/tests/sitemap-zuordnung.test.ts` liest die neue Fassung).
- **S5 + S5b + S5d gebaut 01.01.** (nicht gepusht, Cursor-Prüfung steht aus; kein SQL nötig): Markierung „lädt nicht
  mehr“ blendet das Google-Foto aus (Schalter `FOTO_MARKIERUNG_AUSBLENDEN`), `/ort-foto` merkt sich die Bildadresse je
  Kennung (`FOTO_CACHE_JE_KENNUNG`), Fotonachweise der Detailseiten verlinken das Original bei Google Maps, Admin
  zeigt Art und „sichtbar bis ca.“. Drei Abweichungen vom Plan (Historie 01.01.): Foto-Stand in `bildQuelle` direkt
  aus der DB (sonst erbt der Eintrag den Sammel-Tag `orte`), Link nur aus der Kennung (mit Place-ID zeigt Google kein
  Foto), Wochenmail erst mit S4. Cursor S5 „pushfähig: ja“, S5-1/S5-2 eingearbeitet (Lauf-Test für `GET`,
  Cockpit rot bei ausgeblendeten Bildern). **Live 01.01.** (35e79e2, Deploy ok, live geprüft). Danach: S3.
- **S3 gebaut 01.01.** (nicht ausgeführt, Cursor-Prüfung steht aus): `scraper/orte/google_fotos_abdruck_nachtrag.py`.
  Probe: 1.117 Bilder, 645 sicher über die Kennung, 450 ohne Kennung (107 Fotograf + Maße, 343 Bildvergleich),
  9 Kennung fehlt, 13 ohne Place-ID; höchstens 2.645 /media. Ausführung lokal mit `GOOGLE_FOTOS_ERNEUERN=1` in der
  Umgebung, erst `--nur <2–3 Slugs> --schreiben`, dann alle. Vor dem 11.01. (alter Job) S4 live oder Variable auf 0.
  Cursor S3 „ausführbar: nein“ → S3-1–S3-4 eingearbeitet (vorübergehende Ladefehler markieren nicht, abgebrochener
  Schritt 2 wird beim Neustart ohne Bildabruf nachgeholt, Probe nennt fehlende Kennungen, Tests); Nachprüfung
  „ausführbar: ja“, N3-1/N3-2 eingearbeitet. **Ausgeführt 01.01.** (Fehler in Schritt 2 beim 3-Orte-Lauf gefunden
  und behoben, 8fc04d2): 901 Abdrücke gefunden, 39 mit Abdruck „nicht mehr unter den 10“, 158 „lädt nicht mehr“,
  13 „keine Place-ID“; 1.800 /media; Sitemap ruhig (2 Orte). Markierte Bilder stehen im Admin (Cockpit rot).
  Nächster Schritt: S4, vor dem 11.01. live (sonst `GOOGLE_FOTOS_ERNEUERN` auf 0).
- **S4 gebaut 01.01.** (nicht live, Cursor-Prüfung steht aus): täglicher Job `google_fotos_erneuern.py` (Regeln 1–4,
  Massen-Schutz, Notbremse 3.000, Alarme und Wochenmail an hallo@, Herzschlag `job_herzschlag`), Workflow täglich
  04:30 UTC, `/ort-foto` Fehlschlag 1 Stunde, Admin kennt `weitere:n`, `pflege.py --namen-erneuern` entfallen.
  Live: SQL `database/job_herzschlag_2027-01-01.sql` ausgeführt (01.01., 4× „ok“); Cursor „pushfähig: ja“, **live seit
  01.01.** (e54a16c0). Offen: ersten Schreiblauf von Hand starten, Bericht prüfen; danach S6.

## Instagram-Handles der Häuser (Auftrag 16.12.2026 über die Social-Sitzung)
Plan `docs/plan-orte-instagram-2026-12-16.md` (freigegeben 16.12., F6: eigenes Konto vor übergeordnetem, je Gruppe prüfen): Kandidaten von den Websites der
Häuser sammeln, über Meta Business Discovery abgleichen, im Admin bestätigen → `orte.instagram` (Social nutzt das Feld
schon für @-Erwähnungen, `docs/handoff/social.md`). Bestand: `instagram` überall leer, 135 Orte mit kommenden Events,
42 % der kommenden Events ohne `ort_id`. Stichprobe Websites 9/15 Treffer; Business Discovery noch ungetestet (lokale
`secrets/meta.env` leer, Token nur als GitHub-Secret). Plan zweimal von Cursor geprüft („freigabefähig: ja“).
Schritt 0 gebaut, nicht gepusht: `scraper/orte/instagram_abgleich.py --test` + Workflow „Instagram-Handles“ (nur von
Hand, schreibt nichts); Prüfauftrag `docs/cursor-auftrag-instagram-schritt0-2026-12-16.md`. Nach Push: Workflow starten,
Ergebnis in der Job-Zusammenfassung. **17.12.: live (a2029d5), Schritt 0 erfolgreich** – alle nötigen Rechte da
(kein neuer Token), 5/5 Häuser gelesen. **Schritt 1 gebaut, nicht gepusht** (`scraper/orte/instagram_handles.py
--probe`, Workflow-Aufgabe „probe“, schreibt nichts); wartet auf Cursor (`docs/cursor-auftrag-instagram-schritt1-2026-12-17.md`)
und Push-OK, dann Probelauf auf GitHub und Bericht an den Auftraggeber. **17.12.: live (53087ad), Probe gelaufen**
(`docs/instagram-handles-probe-2026-12-17.md`): 97 von 134 Orten mit Kandidat (58 sicher). Offene Verbesserungen vor
Schritt 2: eigene Unterseiten auf duesseldorf.de zulassen, Wiederholung bei Verbindungsfehlern, Plattform-Konten (@wix …)
ausschließen (siehe Plan, Historie 17.12.). **17.12.: Verbesserungen live (e5dbed9), Probe 2**
(`docs/instagram-handles-probe-2-2026-12-17.md`): 110/134 mit Kandidat, Orte mit ≥ 10 Events 46/53 (87 %).
**Schritte 2+3 gebaut, nicht gepusht** (SQL `database/orte_instagram_2026-12-17.sql` noch nicht ausgeführt, Admin-Abschnitt
„Instagram“, Filter, Cockpit): wartet auf Cursor (`docs/cursor-auftrag-instagram-schritt2-3-2026-12-17.md`), dann SQL
durch den Auftraggeber, dann Push. Danach Schritt 4: Schreiblauf (Workflow-Aufgabe „schreiben“ über
`ort_instagram_kandidaten_setzen`), Bestätigung im Admin. **17.12.: Schritte 2+3 live (7d50355), SQL ausgeführt
(9× ok). Schritt 4 gebaut, nicht gepusht** (`--schreiben`, Workflow-Aufgabe „schreiben“); wartet auf Cursor
(`docs/cursor-auftrag-instagram-schritt4-2026-12-17.md`), dann Push, Schreiblauf starten, Bestätigung im Admin
(Filter „Instagram prüfen“, dabei Filter + Suche einmal prüfen – Cursor 2+3 Befund 4).
**18.12.: Schritt 4 live (1774635), Schreiblauf gelaufen:** Kandidaten für 122 von 155 Orten gespeichert, 0 Fehler
(`docs/instagram-handles-schreiblauf-2026-12-18.md`). Offen: Bestätigung im Admin durch den Auftraggeber, dann Abnahme
(≥ 80 % der Häuser mit ≥ 10 Events mit Handle) und Welle 2 (Guide-Orte, Schritt 5).
**18.12.: Welle 1 vom Auftraggeber bestätigt.** Danach Läufe über alle aktiven Clubs, Spielstätten, Kneipen ohne Handle
(`--typen`, Filter „ohne Instagram“, Spalte „Instagram“ in der Orte-Liste): Vorschläge für 111 von 278 Orten
(Berichte `docs/instagram-handles-{clubs,spielstaetten,kneipen}-2026-12-18.md`). Offen: Bestätigung im Admin; Commit
97ea4a4 (Vorlagen-Hersteller als Plattform-Konten) noch nicht gepusht; Restaurants/Cafés (Welle 2) noch nicht gelaufen.

## Merkposten: Store-Nachtrag beim Livegang des Ausflüge-Guides (von der App-Sitzung, 17.12.2026)
Wenn `/guides/ausfluege` live geht, den Auftraggeber an den Store-Nachtrag erinnern: Der Satz „Ideen für Orte und
Ausflüge in und um Düsseldorf“ wurde am 17.12. für Version 1 der App aus den Store-Texten genommen (Ausflüge noch nicht
live). Nach dem Livegang Texte wieder ergänzen und ein weiteres Store-Bild mit einem Ausflugstipp. Einzelheiten:
`docs/store-auftritt-2026-12-16.md` Abschnitt 12 (App-Sitzung). Keine Arbeit für die Orte-Sitzung außer dem Hinweis.

## Vorgemerkt (Auftraggeber 18.12.2026, über die Hauptsitzung): erst später umsetzen
Nicht jetzt, erst nach der laufenden anderen Umsetzung des Auftraggebers; vorher Plan und Freigabe.
1. **Neues Feld `orte.art`** (nichts löschen): Viele Orte mit `typ = spielstaette` sind keine Bühnen. Vorschlag Werte:
   spielstaette, kino, museum, laden, gastro, buecherei, sport, studio, sonstiges. Startwerte: Prüfdatei
   `docs/highlights/kapazitaet-pruefung-2026-12-18.csv` (Spalte `art`, 241 aktive Spielstätten; am 18.12. nur als lokaler
   Commit im Hauptbranch-Checkout `C:\Claude_DDD`). Ergebnis dort: 77 Spielstätten, 33 Gastro, 35 Studios, 18 Museen,
   15 Sport, 15 Büchereien, 13 Läden, 7 Kinos, 28 Sonstiges. Clubs und Kneipen waren nicht Teil der Prüfung. Wofür `art`
   genutzt wird (Ortsseiten, Auswertungen, Highlights), legt ein eigener Plan fest; der Highlights-Plan
   (`docs/plan-ausblick-highlights-2026-12-18.md`) braucht das Feld nicht zwingend.
2. **Fehler in der Ortsliste korrigieren** (je Fall vorher prüfen):
   - Doppeleintrag „Ghorban Delikatessen Manufaktur“ / „Ghorban Düsseldorf“ (gleiche Adresse und Website)
   - „Coffee Brew Düsseldorf CAFÉ & BAR“: Website gehört einer Agentur (thecodeagency.de)
   - Kulturhaus Süd: veraltete Website (passt zur Instagram-Probe: Konto @kulturhaus.sued)
   - Theater an der Luegallee: Website nicht erreichbar (in beiden Instagram-Proben ohne Treffer)
   - Prüfen: Palais Wittgenstein mit derselben Adresse wie das Marionetten-Theater (Doppeleintrag?); The Craft Studio
     mit derselben Adresse wie Coffee Brew, aber anderer PLZ; Tonhalle „Trautvetter-Brückner-Saal“ ohne Quelle
     (evtl. umbenannter Hentrich-Saal).
