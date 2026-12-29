# Plan: Ausstellungen weiterer Häuser (Q1, zweiter Häuser-Schritt) – 22.12.2026

**Stand:** Entwurf, Schritt 0 erledigt (22.12.2026). Gebaut wird erst nach Freigabe durch den Auftraggeber (F1–F3) und
Cursor-Prüfung; je Haus Tests mit Gegenprobe, Push nur nach Rückfrage (Push = Deploy).

Herkunft: `docs/plan-ausstellungen-2026-12-10.md` (1.2, Q1 ausgelassen) und `docs/plan-scraper-nachlauf-2026-12-22.md`
(Befund N4, E7: eigener Plan, dort nur Schritt 0). Ziel wie bei der Kunstsammlung (`scraper/tier2/kunstsammlung.py`):
je Ausstellung **eine** Zeile mit `datum` = echter Beginn (auch vor heute), `datum_bis` = Ende, offenes Ende als
`ende_offen`; die Regeln der Ausstellungen (Pool, „läuft noch“, Tageskopien, ganztägig) gelten dann von selbst.

## 1. Ergebnis Schritt 0 (Kurzfassung)

| Haus | Laufzeit maschinenlesbar? | Vorschlag |
|---|---|---|
| Gerhart-Hauptmann-Haus | ja: `<time itemprop="dateStart/dateEnd">` auf `g-h-h.de/ausstellung` (Stichprobe von Claude bestätigt) | **bauen** (klein, eine Anfrage mehr je Lauf) |
| Goethe-Museum | ja: `.date-display-start/-end` in der Liste, die der Scraper schon lädt | **bauen** (klein, keine Anfrage mehr) |
| Insel Hombroich | indirekt: Tribe-API je Öffnungstag, Laufzeit = frühester bis spätester Tag je Slug | **bauen** (mittel; Beginn aus „Eröffnung am …“ oder Rückblättern) |
| Oberschlesisches Landesmuseum | nein: nur Freitext in Blogbeiträgen, wechselnde Formate | **von Hand im Admin** (≈ 4 im Jahr) |
| Bilker Bunker | nein: kommende Ausstellung nur im Laufband ohne Jahr | **nicht bauen** (wenige, kurze Ausstellungen) |
| LVR Cromford | nein: eine befristete Ausstellung mit offenem Ende | **einmal von Hand** (`ende_offen`) |
| Stadt Ratingen | nein: Kalender nennt keine Laufzeiten | **nicht bauen** |

## 2. Fragen an den Auftraggeber

| Nr. | Frage | Vorschlag |
|---|---|---|
| F1 | Welche Häuser bauen? | Gerhart-Hauptmann-Haus, Goethe-Museum, Insel Hombroich (in dieser Reihenfolge) |
| F2 | Oberschlesisches Landesmuseum und LVR Cromford von Hand im Admin pflegen? | Ja, als Ausstellungs-Zeilen mit Laufzeit bzw. offenem Ende |
| F3 | Bilker Bunker und Stadt Ratingen? | Nicht bauen; Ende Januar zusammen mit Tor 3/Philara erneut ansehen |

## 3. Schritte (nach Freigabe ausarbeiten)

1. Gerhart-Hauptmann-Haus: Liste `/ausstellung` lesen, nur Datum aus `datetime` (die Uhrzeiten sind Platzhalter),
   Sammlung/Archiv auslassen, Bild und Link; `_NICHT_TERMIN`/`dateEnd`-Zweig (`gerhart_hauptmann_haus.py:52, 90–92`)
   durch Laufzeit-Zeile ersetzen. Fixture der Liste.
2. Goethe-Museum: `return None` bei `date-display-range` (`goethe_museum.py:76–81`) → Laufzeit-Zeile; Bild per
   `og:image` nur, wenn das Fenster es erlaubt (Crawl-delay 10).
3. Insel Hombroich: Kategorie 20 je Slug zusammenfassen; Beginn aus dem Text „Eröffnung am …“ oder vorläufig wie bei
   Titanic (E2 im Speicherpfad schiebt nie nach hinten); fremde Orte (Skulpturenhalle) weiter auslassen.
4. Abnahme: je Haus nach dem Lauf eine Zeile je Ausstellung, keine Tageszeilen, Unterkategorie „ausstellungen“.

## Anhang A: Messung Schritt 0 (22.12.2026, nur gelesen)

Vorbild: `scraper/tier2/kunstsammlung.py:304–311` (eine Zeile je Ausstellung, `datum` = Beginn auch in der Vergangenheit,
`datum_bis` = Ende, ohne Ende `ende_offen`, Ende vor heute → weglassen).
Abrufe mit `seite_abrufen` (Browser-User-Agent, 2 s bzw. 10 s Abstand), 3–6 Anfragen je Haus. Nichts im Repo geändert.

| Haus | Quelle der Ausstellungen (URL/API) | Format Beginn/Ende | Anzahl aktuell/kommend | robots/Crawl-delay | Urteil + Begründung |
|---|---|---|---|---|---|
| Goethe-Museum | dieselbe Liste, die der Scraper schon liest: `goethe-museum.de/de/veranstaltung/veranstaltungskalender` (Zeilen mit `.date-display-range`), Detailseite `/de/veranstaltung/<slug>` | HTML-Struktur fest: `.date-display-start` / `.date-display-end` mit `TT.MM.JJJJ` (dazu Wochentag und Uhrzeit der Eröffnung bzw. des Endes, für uns ohne Bedeutung) | 2 aktuell, 0 weitere kommend | Crawl-delay 10; `/de/veranstaltung/` erlaubt | **baubar (Aufwand klein).** Die Daten liegen schon in der Liste, die der Scraper ohnehin lädt. Statt `return None` (Z. 81) entsteht eine Laufzeit-Zeile. Zusätzliche Anfragen sind nicht nötig. Die Liste hat keine Bilder, die Detailseite hat nur ein `og:image`. |
| Oberschlesisches Landesmuseum | **nicht** im iCal (der hat nur Eröffnungen und Führungen als Einzeltermine). Die Ausstellungen stehen auf `/startseite-oslm/ausstellungen/` als Kacheln, jede verlinkt auf einen Blogbeitrag (`/blog/JJJJ/MM/TT/<slug>/`, auch über `/wp-json/wp/v2/posts`) | **nur Freitext** im Beitrag, das Format wechselt: „15. November 2026 – 10. Januar 2027“, „Ausstellungsdauer: …“, „(31.01.–01.08.2027)“, „17. Mai 2026 – 19. Dezember 2027“. Die Kacheln haben kein Datum, nur bei der kommenden steht „ab 31.01.2027“ | aktuell 3 (Ans Licht!, Da kommst Du nicht drauf!, Kinderausstellung Jesderkusch) plus Dauerausstellung, kommend 1 (Das gemalte Staunen) | kein Crawl-delay; Seiten und `/wp-json/` erlaubt | **nur Freitext (riskant), Aufwand mittel.** Bild und Link je Ausstellung gibt es. Die Laufzeit müsste aber aus dem Fließtext gelesen werden, und das Format wechselt von Beitrag zu Beitrag. Der Beginn wäre aus der iCal-„Ausstellungseröffnung“ zu holen, ein Ende gibt es dort nicht. Bei rund 4 Ausstellungen im Jahr ist Pflege von Hand im Admin wohl günstiger. |
| Insel Hombroich | Tribe-API, die der Scraper schon nutzt: `/wp-json/tribe/events/v1/events?categories=20` (Kategorie „Ausstellung“ DE). Jede Ausstellung ist dort ein **täglicher Eintrag je Öffnungstag** (z. B. 10–18 Uhr), URL `/event/<slug>/<JJJJ-MM-TT>/` | API-Feld `start_date` je Öffnungstag. Eine Laufzeit muss man bilden: frühester bis spätester Öffnungstag je Slug. Ein Laufzeit-Feld gibt es nicht; Kategorie „Dauerausstellung“ (593) hat keine künftigen Einträge | eigene Ausstellungen: 3 aktuell (Wachhaus #23, if the balloon went up …, Was Jetzt Ist – 30 Jahre Raketenstation), 1 kommend (Wachhaus #24 ab 10.01.2027). Dazu 1 im fremden Haus (Skulpturenhalle, wird ohnehin ausgelassen) | kein Crawl-delay; `/wp-json/` erlaubt | **baubar (Aufwand mittel).** Strukturiert, mit Bild (`image.url`) und Link je Eintrag. Die API gibt höchstens 50 Einträge je Seite zurück: ab heute 194 Einträge (4 Seiten), seit 01.09.2025 846 (17 Seiten). Das **Ende** ergibt sich aus allen Seiten ab heute. Für den echten **Beginn** muss man in die Vergangenheit blättern (≈ 17 Seiten × 2 s) oder „Eröffnung am …“ aus dem Text lesen. Fremde Orte müssen weiter ausgelassen werden. |
| Gerhart-Hauptmann-Haus | eigene Liste `g-h-h.de/ausstellung` (TYPO3 news) und Detailseiten `/ausstellung/<slug>`. Die Monatsseiten des Scrapers enthalten die laufende Ausstellung ebenfalls | **maschinenlesbar**: `<time itemprop="dateStart" datetime="2026-11-20T…">` und `<time itemprop="dateEnd" datetime="2027-01-29T…">`. Die Uhrzeiten sind Platzhalter (z. B. 14:11), maßgeblich ist nur das Datum | 1 aktuell, 2 kommend | `Allow: /`, kein Crawl-delay | **baubar (Aufwand klein).** Eine zusätzliche Anfrage je Lauf (`/ausstellung`), Liste mit Bild und Link. Der Fließtext sagt „bis Ende Januar 2027“, `dateEnd` = 29.01.2027, das reicht. Es gibt keinen Fall mit offenem Ende. |
| LVR-Industriemuseum Cromford | Seiten `lvr.de/industriemuseum/textilfabrik-cromford/ausstellungen/` und je Ausstellung eine Unterseite. Die Elasticsearch-API des Scrapers liefert derzeit **keine** Einträge mit „Ausstellung“ oder „Zeitfenster“ (11 Treffer, nur Führungen und Workshops) | **Freitext** in einem Inhaltsblock (`<h3>Laufzeit</h3><p>Ab 4. Dezember 2026</p>`) nur bei „Entgrenzungen“. Dauerausstellung und „Weiße Kleider“ (Ausstellungswerkstatt) haben kein Datum | 3: Dauerausstellung (Hohe Fabrik wegen Umbau „bis Frühjahr 2027 geschlossen“), Weiße Kleider (dauerhaft), Entgrenzungen (ab 04.12.2026, offenes Ende) | kein Crawl-delay; `/industriemuseum/` erlaubt | **nicht sinnvoll.** Nur eine befristete Ausstellung, und die nur mit offenem Ende im Freitext. Die anderen beiden sind dauerhaft. Für „Entgrenzungen“ einmal von Hand eine Zeile mit `ende_offen` anlegen ist billiger als ein Scraper. |
| Bilker Bunker | `bilkerbunker.de/ausstellungen` (Drupal): die **laufende** Ausstellung steht als Textabschnitt ohne eigenen Link, das **Archiv** als Liste mit Links `/ausstellungen/<slug>` | Laufende Ausstellung (Matter Matters): **nur Freitext** im Laufband „15. - 17. Januar“, ohne Jahr. Archiv: festes Format `<p class="fifty-fifty__archive-description">TT.MM.JJJJ – TT.MM.JJJJ</p>`, Detailseite ebenso im `<h1>`. Kein `<time>`, kein JSON-LD | aktuell 0 (Max Frintrop endete am 06.12.2026), kommend 1 (Matter Matters, 15.–17.01., 3 Tage) | kein Crawl-delay; `/ausstellungen` erlaubt | **nur Freitext (riskant).** Das feste Format gibt es nur für schon gelistete oder vergangene Ausstellungen. Die kommende steht als Laufband-Text ohne Jahr und ohne Link da. Ob sie später eine Detailseite bekommt, ist nicht geprüft. Es gibt wenige und kurze Ausstellungen (3–6 Wochen, hier 3 Tage). |
| Stadt Ratingen | Veranstaltungskalender. Der Filter `category_id=2670` („Ausstellungen“) **funktioniert auch per GET** (ohne cHash, Antwort 200) | Kein Laufzeit-Feld. Eine „Ausstellung“ ist eine Reihe mit Einzelterminen `TT.MM.JJ HH:MM - HH:MM Uhr` (Öffnungstage). Die Ausstellungen des Museums Ratingen (Elger Esser, 750 Jahre) erscheinen **nur** über Führungen und Finissage | Filterseite 1: 1 echte Ausstellung (Immendorff & Gefährten, Galerie ART-LIMITED, 2 Öffnungstage 09./10.01.2027), der Rest sind Führungen. Seite 2 des Filters nicht geladen. Auf Seite 1 der Gesamtliste greift die Regel „> 10 Öffnungstage“ derzeit bei keiner Reihe | Crawl-delay 10; Kalender erlaubt | **nicht sinnvoll.** Die Laufzeit der Museumsausstellungen steht nicht im Kalender. Kurze Galerie-Ausstellungen kommen schon heute als Einzeltermine durch (≤ 10 Termine). Eine Laufzeit aus Öffnungstagen zu bilden wäre möglich, aber dafür gibt es derzeit keinen Bestand, und jede Seite kostet 10 s. |

### Belege je Haus

**1. Goethe-Museum**
- Liste vom 22.12.: „Aus dem Schatten“ (Sonderausstellung), `.date-display-start` 03.06.2026 – `.date-display-end` 30.04.2027, Link `/de/veranstaltung/sonderausstellung-aus-dem-schatten`. Ruth Weber „SOUVENIR“ 13.12.2026 – 07.02.2027.
- Scraper: `scraper/tier2/goethe_museum.py:14` (Docstring), `:76–81` (`ende_el` ≠ Beginn → `return None   # mehrtägiger Zeitraum = Ausstellung`).
- Detailseite: Text „03.06.2026, Mittwoch, 19:00 Uhr bis 30.04.2027“, kein JSON-LD, kein `<img>` im Inhalt, `og:image` vorhanden. 3 Anfragen (robots, Liste, 1 Detail) mit 10 s Abstand.

**2. Oberschlesisches Landesmuseum**
- iCal (330 VEVENTs): Einträge der Kategorie „Ausstellung“ sind eintägige Eröffnungen (z. B. 17.05.2026 „Internationaler Museumstag 2026: Ausstellungseröffnung …“). Dazu kommt „Permanent Exhibition“ mit DTSTART 1970-01-01. Es gibt keinen VEVENT mit Laufzeit.
- Blogbeitrag „Da kommst Du nicht drauf!“: „Ausstellungsdauer: 15. November 2026 – 10. Januar 2027“. „Das gemalte Staunen“: „(31.01.–01.08.2027)“. „Ans Licht!“: „17. Mai 2026 – 19. Dezember 2027“.
- Scraper: `scraper/tier2/oberschlesisches_landesmuseum.py:17`, `:47` (`_NUR_AUSSTELLUNG`), `:121` (Auslassen nur bei reinen Ausstellungs-Kategorien). 6 Anfragen: robots, iCal, Sitemap, Seitensuche, Ausstellungsseite, 1 Posts-Abfrage für 3 Beiträge.

**3. Insel Hombroich**
- API `categories=20` ab 22.12.: 194 Einträge, z. B. „Wachhaus #23: Sumin Shin“ täglich 10–18 Uhr bis 27.12. (Seite 1), „Wachhaus #24: Lillith Sachsenhauser“ ab 2027-01-10, Bild `…/uploads/2026/10/Sumin-scaled.jpg`. Laut Text „Eröffnung am 21. September 2025“ bei Wachhaus #16, nur im Fließtext.
- `per_page=500` wird auf 50 gekürzt (total 846 seit 01.09.2025, 17 Seiten).
- Scraper: `scraper/tier2/insel_hombroich.py:53` (`SLUGS_AUSSTELLUNG`), `:72–75` (`_nur_ausstellung`), `:125` (Auslassen). 5 Anfragen.

**4. Gerhart-Hauptmann-Haus**
- `/ausstellung`: Taras Polataiko 20.11.2026 – 29.01.2027 (Detail: „Laufzeit der Ausstellung: 20. November 2026 bis Ende Januar 2027“), „Diary. Sammlung neu entdeckt VI“ 16.02. – 29.03.2027, „Nicht gegeneinander, sondern miteinander – 35 Jahre deutsch-polnischer Nachbarschaftsvertrag“ 03.03. – 31.03.2027. Jeweils mit `<img>` und Link.
- Scraper: `scraper/tier2/gerhart_hauptmann_haus.py:52` (`_NICHT_TERMIN` mit „ausstellung“), `:90–92` (`dateEnd` ≠ Beginn → `return None`), `:103`. 4 Anfragen.

**5. LVR-Industriemuseum Cromford**
- `/ausstellungen/entgrenzungen/`: `<h3>Laufzeit</h3> <p>Ab 4. Dezember 2026</p>`, im Text „das Haus am 4. Dezember 2026 in Teilen wiederzueröffnen“. Besuch nur in Zeitfenstern Sa/So/Feiertag (Ticketshop).
- `/ausstellungen/weisse-kleider/`: kein Datum. Startseite: „Das Gebäude ist deshalb bis Frühjahr 2027 geschlossen“ (Hohe Fabrik, Dauerausstellung wird erneuert).
- Scraper: `scraper/tier2/lvr_cromford.py:54` (`_KEIN_TERMIN`), `:95`. API (wie `api_url()`): `number_of_hits` 11, keiner mit Ausstellung oder Zeitfenster. 6 Anfragen.

**6. Bilker Bunker**
- `/ausstellungen`: Abschnitt „MATTER MATTERS“ (Kooperation HSD) ohne Link, Termin nur im Laufband `<div class="marquee">15. - 17. Januar +++ …`. Archiv: `<a href="/ausstellungen/max-frintrop">MAX FRINTROP</a> <p class="fifty-fifty__archive-description"> 06.11.2026 – 06.12.2026</p>`, ältere Einträge ebenso.
- Detailseite `/ausstellungen/max-frintrop`: `<h1>MAX FRINTROP 06.11.2026 – 06.12.2026</h1>`, Eröffnung und Begleitprogramm im Fließtext, kein `og:image`.
- Scraper: `scraper/tier2/bilker_bunker.py:12` („/ausstellungen enthält nur Fließtext … wird nicht gelesen“). 4 Anfragen; robots.txt wurde versehentlich zweimal geladen.

**7. Stadt Ratingen**
- GET `…/veranstaltungskalender?tx_citkoevents3_list[action]=list&…[controller]=Events&…[category_id]=2670` gibt die gefilterte Liste zurück: „Ausstellung "Immendorff & Gefährten"“ (Galerie ART-LIMITED) 09.01.27 und 10.01.27 je 13:00–18:00, Sonntagsführung „Führung durch die Ausstellung „750 Jahre …““ 17.01.2027, „Finissage der Ausstellung "Elger Esser …"“ 24.01.2027. Ein Laufzeit-Feld gibt es nicht.
- Scraper: `scraper/tier2/stadt_ratingen.py:55–56` (`_AUSSTELLUNG`, `MAX_TERMINE_AUSSTELLUNG = 10`), `:216` (Auslassen ab > 10 Terminen im Fenster). 3 Anfragen mit 10 s Abstand.

### Nicht geprüft
- Hombroich: Ende und Beginn der laufenden Ausstellungen nicht ermittelt; geladen ist nur Seite 1 ab heute bzw. ab 01.09.2025.
- OSLM: Laufzeit der Kinderausstellung „Jesderkusch“ nicht gelesen (Beitrag von 2024).
- Bilker Bunker: ob es für „Matter Matters“ eine Detailseite gibt und ob der Termin auch in der Liste `/schleuse-zwei` steht.
- Stadt Ratingen: Seite 2 der gefilterten Liste und die Seiten 2–9 der Gesamtliste.

## Historie
- 22.12.2026: Schritt 0 (Abfrage je Haus, robots/Crawl-delay eingehalten, 3–6 Anfragen je Haus); Entwurf mit F1–F3.
