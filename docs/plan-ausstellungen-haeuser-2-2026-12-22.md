# Plan: Ausstellungen weiterer Häuser (Q1, zweiter Häuser-Schritt) – 22.12.2026

**Stand:** F1–F3 am 23.12.2026 vom Auftraggeber wie vorgeschlagen entschieden; Schritte ausgearbeitet (Abschnitt 3).
Cursor-Prüfung des Plans 23.12. „baufertig: nein“ (7 Befunde, Anhang C), am 29.12. eingearbeitet; **Nachprüfung
29.12. „baufertig: ja“** (Befunde 8–9 niedrig, eingearbeitet). Bau am 29.12. gestartet: **Schritt 1 (GHH) gebaut**,
Cursor-Prüfung „pushfähig: ja“ (`docs/cursor-pruefung-ausstellungen-haeuser-2-schritt1-2026-12-29.md`; Befund niedrig
– Test für `scrape()` – behoben). **Schritt 2 (Goethe) gebaut**, Cursor „pushfähig: ja“
(`docs/cursor-pruefung-ausstellungen-haeuser-2-schritt2-2026-12-29.md`; Befund niedrig – Speichertest – behoben).
**Schritt 3 (Hombroich) gebaut**, Cursor „pushfähig: ja“, live 29.12. **Schritt 4 (SQL von Hand) geschrieben**, Cursor „ausführbar: ja“ (`docs/cursor-pruefung-ausstellungen-haeuser-2-schritt4-2026-12-29.md`; Befund niedrig – `ort_id` – behoben), am 29.12. ausgeführt (Kontrolle 5× ok) und live geprüft
(`docs/cursor-pruefung-ausstellungen-haeuser-2-schritt3-2026-12-29.md`; Befund niedrig – Wiederauflage – behoben).
Bau-Notizen Anhang D. Gebaut wird erst danach; je Haus Tests mit Gegenprobe, Push nur nach Rückfrage
(Push = Deploy).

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

## 2. Entscheidungen (Auftraggeber, 23.12.2026: „so umsetzen wie von dir vorgeschlagen“)

| Nr. | Frage | Entscheidung |
|---|---|---|
| F1 | Welche Häuser bauen? | Gerhart-Hauptmann-Haus, Goethe-Museum, Insel Hombroich (in dieser Reihenfolge) |
| F2 | Oberschlesisches Landesmuseum und LVR Cromford von Hand pflegen? | Ja, als Ausstellungs-Zeilen mit Laufzeit bzw. offenem Ende (E4) |
| F3 | Bilker Bunker und Stadt Ratingen? | Nicht bauen; Ende Januar 2027 zusammen mit Tor 3/Philara erneut ansehen |

### Festlegungen für den Bau

| Nr. | Festlegung | Begründung |
|---|---|---|
| E1 | Je Ausstellung eine Zeile wie bei der Kunstsammlung: `datum` = echter Beginn (auch vor heute), `datum_bis` = Ende, `uhrzeit` = None **immer, auch wenn die Quelle am Beginn eine Eröffnungszeit nennt** (Goethe „19:00 Uhr“, Hombroich „10:00“; Befund 2), `kategorie` = kultur, Felder über `scraper/utils/laufzeit.laufzeit_felder` (Ende vor heute → weg, ohne Beginn → weg und zählen). **Zeitfenster für Laufzeiten: Beginn ≤ Fensterende und Ende ≥ heute** – nicht `heute ≤ datum` wie bei Terminen, sonst fielen laufende Schauen weg (Befund 1). Ort, Adresse und Quelle wie die Termine des Hauses. | Gleiche Regeln wie bei allen Ausstellungen (Pool, „läuft noch“, Tageskopien, ganztägig, Unterkategorie). |
| E2 | Einzeltermine zu einer Ausstellung (Eröffnung, Führung, Finissage) bleiben eigene Termine wie bisher. Nur die Zeiträume, die die Scraper heute verwerfen (`return None`), werden zur Laufzeit-Zeile. Schließzeiten, Bücherbasar u. Ä. bleiben ausgelassen. | Kein neuer Fehltreffer; die Führungen haben Uhrzeiten und bleiben nach D14 getrennt. |
| E3 | Gibt es dieselbe Ausstellung schon als Laufzeit einer anderen Quelle (am 23.12.: VisitDüsseldorf „Ruth Weber: Souvenir – Objekte zu Goethe“, 13.12.2026–07.02.2027), soll die Hauszeile sie übernehmen (Rang HAUS). Beim Bau mit den echten Titeln prüfen, ob `bester_treffer` (gleicher Beginn) greift; sonst einmalige Aufräum-SQL wie `dubletten_ortsname` (ausblenden + 301 auf die Hauszeile). | Keine zweite Zeile derselben Ausstellung. |
| E3b | Tageszeilen anderer Quellen zu derselben Ausstellung (z. B. Rausgegangen „Taras Polataiko“ 04.01.2027, 10:00) bleiben im Bestand stehen, weil Rausgegangen-Kopien nur gemischt werden, solange keine gespeicherte Zeile gefunden ist (Befund 3). Nach dem ersten Lauf mit dem neuen Code erzeugt Claude aus dem Bestand eine Aufräum-SQL `database/ausstellungen_haeuser_tageszeilen_<datum>.sql`: feste IDs, Wächter (Titel unverändert, Laufzeit sichtbar), ausblenden + 301 auf die Laufzeit, Ketten auflösen, ohne temporäre Tabelle. Paarregel wie `spannen_treffer` (Tag in der Laufzeit, gleiche Ausstellung, Ort des Hauses); Teil 1 zeigt jedes Paar. | Abnahme „keine Tageszeilen“ wird erreichbar. |
| E4 | F2 als SQL-Datei `database/ausstellungen_von_hand_2026-12-23.sql` statt Klick im Admin: Im Admin kann man kein Event anlegen (nur Meldungen freigeben, ohne `ende_offen`). Je Ausstellung eine Zeile mit Quelle = Haus (`quelle_name` wie der Scraper, `quelle_url` = Seite der Ausstellung), `unterkategorie` = ausstellungen, `redaktion_felder` = {datum, datum_bis, titel, ende_offen, unterkategorie} (Befund 6), damit kein Lauf sie überschreibt. **Nur anlegen, nie neu schreiben:** `INSERT … WHERE NOT EXISTS` (gleiche `quelle_url` + Titel, auch ausgeblendet); ein zweiter Lauf ändert nichts, eine spätere Korrektur im Admin bleibt (Befund 6). Daten beim Bau neu von den Seiten lesen. LVR „Entgrenzungen“: `ende_offen` = true, `datum_bis` = 31.12.2027 (kein Lauf zieht das Ende nach, Website zeigt „Ende offen“); Wiedervorlage Ende Juni 2027. | Wiederholbar (zweiter Lauf: 0 neue Zeilen), Kontrollblock „genau eine Zeile je Ausstellung“. |
| E5 | Bilder nur von der Website des Hauses (wie bisher je Scraper). | Social-/Bildregeln unverändert. |

## 3. Schritte

1. **Gerhart-Hauptmann-Haus** (`scraper/tier2/gerhart_hauptmann_haus.py`): zusätzlich die Liste `g-h-h.de/ausstellung`
   lesen (eine Anfrage, 2 s Abstand). Je `.news-list-item` mit `dateStart` und `dateEnd` (Fenster nach E1, nicht
   `heute ≤ datum` aus `:143`): nur das Datum aus `datetime`
   (Uhrzeiten sind Platzhalter), Titel aus `h2` (+ Untertitel wie bisher), Link ohne Monatssuffix, Bild der Liste.
   Einträge „Sammlung“/„Archiv“ ohne Laufzeit auslassen. In den Monatsseiten bleibt der Zeitraum-Zweig (`:90–92`)
   übersprungen, damit keine zweite Zeile entsteht. Offene Frage für den Bau: `_NICHT_TERMIN` verwirft heute jeden
   Einzeltermin mit „Ausstellung“ im Titel, also auch Eröffnungen und Führungen „durch die Ausstellung“. Nach E2 sollen
   sie Termine bleiben → das Wort „ausstellung“ aus `_NICHT_TERMIN` nehmen (Zeiträume fallen über `dateEnd` ohnehin
   weg), Test mit Eröffnung als Gegenfall. Fixture `tests/fixtures/ghh_ausstellung_*.html`.
2. **Goethe-Museum** (`scraper/tier2/goethe_museum.py`): statt `return None` bei `date-display-range` (`:76–81`) eine
   Laufzeit-Zeile (Beginn/Ende aus `.date-display-start/-end`, Titel wie bisher, `uhrzeit` None trotz Eröffnungszeit,
   Fenster nach E1 statt `:116`). Bild: `og:image` der Detailseite nur
   für Ausstellungen (≤ 5 Detailseiten je Lauf, je 10 s Crawl-delay); nicht erreichbar → ohne Bild. Abgleich mit der
   Visit-Zeile nach E3. Fixture der Liste vom Bau-Tag.
3. **Insel Hombroich** (`scraper/tier2/insel_hombroich.py`): zusätzliche Abfrage `categories=20` (Ausstellung DE),
   `start_date` = heute − 180 Tage, ohne Ende, höchstens `MAX_SEITEN_AUSSTELLUNG` = 25 Seiten × 2 s. Je Slug (URL
   `/event/<slug>/<datum>/` → `/event/<slug>/`) eine Zeile, `uhrzeit` None: Beginn = Eröffnungsdatum aus der
   Beschreibung („Eröffnung am 1. November, 14 Uhr“, „Eröffnung: 6. September 2026“ – Jahr fehlt → das jüngste solche
   Datum, das nicht nach dem frühesten Öffnungstag liegt; Befund 5), sonst frühester gesehener Öffnungstag; nie später
   als der früheste Öffnungstag. Ende = spätester Öffnungstag. **Öffnungstage vor heute zählen für Beginn und Ende**
   (nicht wie heute `start < heute` verwerfen, `insel_hombroich.py:138`); das E1-Fenster gilt erst für die fertige
   Zeile (Befund 8). Als Eröffnungsdatum zählt nur „Eröffnung am|: <Tag>. <Monat> [<Jahr>]“, nicht jedes Wort
   „Eröffnung“ („Eröffnung des Projektes daylight …“ bei „Was Jetzt Ist“; Befund 9). Englische Fassungen und fremde Orte
   (Skulpturenhalle, Langen Foundation) weiter auslassen; Ort Museum/Raketenstation wie bisher. **Nur vollständige
   Abfragen zählen (Befund 4):** Laufzeit-Zeilen entstehen nur, wenn alle Seiten bis zur letzten (`total_pages` bzw.
   keine `next_rest_url`) fehlerfrei geladen sind. Fehlt eine Seite oder greift die Grenze 25, liefert der Lauf keine
   Ausstellungen von Hombroich und warnt; gespeicherte Zeilen bleiben unverändert (es wird nichts gelöscht), die Termine
   der Kategorien 22/43 laufen unabhängig davon. `database/client.laufzeit_derselben_seite` (Plan Nachlauf E2) hält einen früher
   gespeicherten Beginn. Fixture mit 2 Seiten.
4. **Von Hand** (E4): `database/ausstellungen_von_hand_2026-12-23.sql` mit den Ausstellungen des Oberschlesischen
   Landesmuseums (Stand Schritt 0: Ans Licht!, Da kommst Du nicht drauf!, Kinderausstellung Jesderkusch, Das gemalte
   Staunen; dazu prüfen: „Zerbrechliche Kunstwerke“, Eröffnung 28.02.2027) und LVR „Entgrenzungen“. Teil 1 ansehen,
   Teil 2 ausführen (ohne temporäre Tabelle, Plan Nachlauf D11), Kontrolle mit „ok“-Zeilen.
5. **Nach dem ersten Lauf:** Aufräum-SQL der Tageszeilen (E3b) und ggf. für E3 erzeugen, der Auftraggeber führt sie aus.
6. **Abnahme:** je Haus eine Zeile je laufender/kommender Ausstellung mit echtem Beginn (auch vor dem Lauftag) und
   ohne Uhrzeit; keine sichtbaren Tageszeilen derselben Ausstellung (nach E3b); Unterkategorie „ausstellungen“; keine
   zweite Zeile neben VisitDüsseldorf (E3); Führungen und Eröffnungen weiter als Termine; Zeilen von Hand genau einmal;
   Lauf-Report ohne neue Warnungen außer den gezählten „ohne Beginn“ und ggf. „Hombroich unvollständig“.

**Tests** (je mit Gegenprobe: Fix zurückdrehen → rot; volle Suite grün; Befund 7):
- GHH: laufende Ausstellung mit Beginn vor heute bleibt; Monatsseite mit Zeitraum ergibt keine zweite Zeile; Eröffnung
  „Ausstellung: …“ mit Uhrzeit bleibt Termin.
- Goethe: Spanne mit „19:00 Uhr“ am Beginn → Laufzeit ohne Uhrzeit, Beginn vor heute bleibt; eintägige Führung bleibt
  Termin; Hauszeile „Ruth Weber …“ und Visit-Laufzeit werden in `deduplizieren` eine Zeile (E3) – sonst SQL.
- Hombroich: Laufzeit je Slug aus zwei Seiten; Beginn vor dem Lauftag bleibt (Befund 8); Eröffnungsdatum ohne Jahr,
  Gegenfall „Eröffnung des Projektes daylight“ (Befund 9); fehlende mittlere Seite → keine Ausstellungen;
  Grenze 25 → keine Ausstellungen; fremder Ort und englische Fassung bleiben weg.
- E4/E3b: SQL zweimal hintereinander → zweiter Lauf 0 Zeilen (Kontrolle), geprüft im Plan der SQL (Teil 1 zeigt
  „schon vorhanden“).

Cursor prüft die Umsetzung vor dem Push.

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

## Anhang B: Prüf-Prompt für Cursor (Plan; Nachprüfung siehe Historie)

```
Prüfe den Plan docs/plan-ausstellungen-haeuser-2-2026-12-22.md (Abschnitte 2–3) auf Branch claude/fork-scraper-6874a2.
Kein Code ändern. Vergleiche mit scraper/tier2/{gerhart_hauptmann_haus,goethe_museum,insel_hombroich,kunstsammlung}.py,
scraper/utils/laufzeit.py, pipeline/deduplication.py (deduplizieren, bester_treffer, laufzeit_und_termin) und
database/client.py (laufzeit_derselben_seite, _laufzeit_update).
- Entstehen Doppelte (Hauszeile neben VisitDüsseldorf-Laufzeit, E3; Monatsseite + Ausstellungsliste beim GHH)?
- Fallen Führungen/Eröffnungen weg oder werden sie zur Laufzeit (E2, GHH _NICHT_TERMIN)?
- Hombroich: Beginn/Ende korrekt, Seitengrenze, Kosten (Anfragen je Lauf), robots/Crawl-delay?
- E4: Sind Zeilen von Hand vor Läufen geschützt (redaktion_felder), wiederholbar, ende_offen ohne Nachziehen sinnvoll?
- Fehlt ein Schritt, eine Abnahme oder ein Test?
Bericht nach docs/cursor-pruefung-ausstellungen-haeuser-2-plan-2026-12-23.md, Befunde mit Schwere, am Ende
„baufertig: ja/nein“.
```

## Anhang C: Befunde und Einarbeitung

| Prüfung | Nr. | Schwere | Befund | Einarbeitung |
|---|---|---|---|---|
| P1 Plan (`docs/cursor-pruefung-ausstellungen-haeuser-2-plan-2026-12-23.md`) | 1 | mittel | Leser behalten nur `heute ≤ datum`, laufende Schauen fielen weg | E1: Fenster Beginn ≤ Fensterende, Ende ≥ heute; Schritte 1–2; Tests |
| P1 | 2 | mittel | Goethe/Hombroich liefern Uhrzeit, Schritte setzen sie nicht auf None | E1: `uhrzeit` immer None; Schritte 2–3; Tests |
| P1 | 3 | mittel | Rausgegangen-Tageszeilen bleiben neben der Laufzeit | E3b: Aufräum-SQL nach dem ersten Lauf; Schritt 5; Abnahme |
| P1 | 4 | mittel | Hombroich: abgebrochene Seite → zu frühes Ende bleibt | Schritt 3: nur vollständige Abfragen, sonst keine Ausstellungen; Test |
| P1 | 5 | niedrig | Muster „Eröffnung am TT. Monat JJJJ“ trifft die Live-Texte nicht | Schritt 3: beide Schreibweisen, Jahr erschließen; Test |
| P1 | 6 | niedrig | E4 legt den zweiten Lauf nicht fest; unterkategorie ungeschützt | E4: nur `INSERT … WHERE NOT EXISTS`, unterkategorie in `redaktion_felder` |
| P1 | 7 | niedrig | Tests/Abnahme ohne Gegenfälle | Testliste unter Schritt 6, Abnahme erweitert |
| P2 Nachprüfung (29.12., „baufertig: ja“) | 8 | niedrig | Hombroich: Öffnungstage vor heute fallen im Leser weg, Beginn wird Fensterrand | Schritt 3: vergangene Öffnungstage zählen, Fenster erst für die fertige Zeile; Test |
| P2 | 9 | niedrig | „Eröffnung des Projektes …“ ohne Datum | Schritt 3: nur Form mit Tag und Monat; Gegenfall im Test |

## Anhang D: Bau-Notizen (Abweichungen und Befunde beim Bau)

| Nr. | Schritt | Notiz |
|---|---|---|
| D1 | 1 GHH | Liste `g-h-h.de/ausstellung` am 29.12.: 3 Ausstellungen (Taras Polataiko 20.11.–29.01., Diary. Sammlung neu entdeckt VI. 16.02.–29.03., „Nicht gegeneinander …“ 03.03.–31.03.). Der Titel steht im `header` (`h2`); der Untertitel `h3` ist in der Liste abgeschnitten („Artist Choice: Thomas…“) und wird nicht angehängt – Titel = `h2` wie bei den Terminen. Einträge ohne `dateEnd` oder mit Ende ≤ Beginn werden ausgelassen und gezählt (Plan: „Sammlung/Archiv ohne Laufzeit“). Liste nicht erreichbar → Warnung, nur Termine. |
| D2 | 1 GHH | E2 bestätigt: Monatsseite Februar führt „Ausstellungseröffnung: Diary.“ (15.02., 19:00) – bisher von `_NICHT_TERMIN` verworfen, jetzt Termin. Fixtures `tests/fixtures/ghh_ausstellung_2026-12-29.html`, `ghh_monat_februar_2026-12-29.html` (nur `<main>`). |
| D3 | 1 GHH, E3 | VisitDüsseldorf führt Taras Polataiko als Laufzeit 19.11.–29.01. (Titel „Taras Polataiko«. Auf der Suche nach dem alten Czernowitz“, Ort „Stiftung Gerhart-Hauptmann-Haus“). `deduplizieren`/`bester_treffer` führen sie nicht mit der Hauszeile (Beginn 20.11.) zusammen → nach E3 einmalige Aufräum-SQL in Schritt 5 (Visit-Zeile ausblenden + 301 auf die Hauszeile). Die ausgeblendete Zeile fängt spätere Visit-Läufe ab (Schritt 1 findet sie, blendet nicht ein). Dazu 13 Rausgegangen- und 3 Kulturportal-Tageszeilen (E3b). |
| D4 | 2 Goethe | Liste am 29.12.: 2 Ausstellungen – „Sonderausstellung "Aus dem Schatten"“ 03.06.2026–30.04.2027 (Beginn vor heute, Eröffnung 19:00 → uhrzeit None) und Ruth Weber „SOUVENIR …“ 13.12.2026–07.02.2027; 4 Termine, darunter 2 Führungen „Ruth Weber führt durch ihre Ausstellung …“ (bleiben Termine). Titel wie bisher aus der Liste (mit „Sonderausstellung“ davor). Bild: `og:image` der Detailseite, nur `goethe-museum.de` (E5), höchstens 5 je Lauf; nicht erreichbar → ohne Bild. Fixtures `goethe_museum_kalender_2026-12-29.html`, `goethe_museum_detail_*_2026-12-29.html` (nur `og:image`). |
| D5 | 2 Goethe, E3 | VisitDüsseldorf „Ruth Weber: Souvenir - Objekte zu Goethe“ 13.12.–07.02. (Ort „Goethe-Museum/Schloss Jägerhof“) hat denselben Beginn: `deduplizieren` macht im Lauf eine Zeile (Quelle Goethe-Museum), beim Speichern trifft `bester_treffer` die gespeicherte Visit-Zeile → Hauszeile übernimmt sie (Rang HAUS, Slug bleibt). **Keine E3-SQL für Goethe.** E3b (Rausgegangen-Tageszeile 30.12.) bleibt für Schritt 5. Im Bestand steht außerdem eine Zeile 31.01. 12:00 „Ruth Weber: Souvenir - Objekte zu Goethe“ mit Quelle Goethe-Museum (Führung, deren Visit-Kopie den Titel lieferte) – Termin, unverändert. |
| D6 | 3 Hombroich | Abfrage `categories=20` ab heute − 180 Tage am 29.12.: 512 Öffnungstage, 11 Seiten (≈ 22 s mehr je Lauf), `next_rest_url` fehlt auf der letzten Seite. Ergebnis: „Was Jetzt Ist – 30 Jahre Raketenstation Hombroich“ und „if the balloon went up …“ 06.09.2026–04.04.2027, „Wachhaus #24: Lillith Sachsenhauser“ 10.01.–28.02.2027 (alle Raketenstation, ohne Uhrzeit). Wachhaus #23 endete am 27.12. (fällt weg), „Frauen – 10 Jahre Skulpturenhalle“ ist ein fremdes Haus. **Abweichung:** Wachhaus #22 stand unter zwei Slugs (`…-faessle`, `…-faessle-2`) mit gleichem Titel – gruppiert wird je Slug, danach werden Slugs mit gleichem Titel + Ort zusammengeführt, wenn sich ihre Öffnungstage überschneiden oder höchstens 7 Tage auseinanderliegen (frühester Slug liefert den Link; eine spätere Wiederauflage bleibt eigene Zeile, Cursor Schritt 3), sonst zwei Zeilen mit gleichem Titel, Beginn und Ort (Unique-Schlüssel). `quelle_url` = `/event/<slug>/` (leitet per 302 auf die Serienseite `/de/serien/<slug>/`). Bild `image.url` nur von inselhombroich.de. Im Bestand keine dieser Ausstellungen → kein E3. Ein einzelner Timeout der ersten Seite kam beim Bau einmal vor → in diesem Fall liefert der Lauf keine Ausstellungen (Warnung „Insel Hombroich unvollständig“), die Termine laufen weiter. |
| D7 | 3 Hombroich | Eröffnungsformen am 29.12.: „Eröffnung: 6. September 2026“, „Eröffnung: 6. September“, „Eröffnung am 10. Januar, 16 Uhr“, „Eröffnung am 19. April“ (Vom Sperrgebiet, frühester gesehener Öffnungstag 04.07. → Beginn 19.04.2026). Gegenfälle bei „Was Jetzt Ist“: „Eröffnung des Projektes …“, „Eröffnung von Wachhaus #22 …“, „Eröffnung der Ausstellung …“ – zählen nicht. Weiche Trennstriche (U+00AD) im Text werden vorher entfernt. Fixture `tests/fixtures/insel_hombroich_ausstellungen_s1.json`/`_s2.json` (je Ausstellung erste/letzte zwei Öffnungstage, Beschreibung auf die Eröffnungssätze gekürzt). |
| D8 | 4 von Hand | Seiten am 29.12. gelesen: OSLM „Ans Licht!“ 17.05.2026–19.12.2027, „Da kommst Du nicht drauf!“ 15.11.2026–10.01.2027, „Das gemalte Staunen“ 31.01.–01.08.2027 (Blogbeiträge), „Zerbrechliche Kunstwerke – Oberschlesische Ostereier …“ 28.02.–04.04.2027 (kein Beitrag; Beginn = Ausstellungseröffnung, Ende = Finissage im eigenen Kalender, `quelle_url` = Seite der Eröffnung); LVR „Entgrenzungen“ ab 04.12.2026, `ende_offen`, `datum_bis` 31.12.2027, Preis „Zahl, was Du willst“. Nicht angelegt: „Jesderkusch!“ (Kinderausstellung seit 2024, kein Datum), Dauerausstellungen, Escape Room, „Weiße Kleider“. Bilder aus den Kacheln der Ausstellungsseite (Beiträge haben kein `og:image`, das erste Bild ist das Logo) bzw. der LVR-Seite, nur vom Haus. Kein `uhrzeit_hinweis` „Zeitfenster-Tickets“ bei Entgrenzungen (sonst würden die Kuratorinnenführungen per `spielzeit_treffer` in die Laufzeit gemischt). Gegenprobe: Eröffnungen und Führungen des OSLM treffen die neuen Zeilen weder über `bester_treffer` noch über `laufzeit_derselben_seite`. SQL `database/ausstellungen_von_hand_2026-12-23.sql`. |
| D9 | 5 nach dem Lauf | Lauf 31.12.2026 (Run 52964616287, Stand d7eeb91 enthalten): GHH 3 Ausstellungen, Goethe 2, Hombroich 3 (512 Öffnungstage, vollständig) – alle mit echtem Beginn, ohne Uhrzeit, mit Bild, sichtbar. Ruth Weber hat die Visit-Zeile übernommen (Quellen Visit + Goethe), Taras hat die Rausgegangen-Kopie vom 04.01. **nicht** gemischt (gespeichert vor dem ersten Hauslauf) – Kopien nur noch bei Taras: Visit-Laufzeit ab 19.11., 12 Rausgegangen-Tageszeilen 10:00, 3 Kulturportal → `database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql` Teil A (301 auf die Hauszeile). **Neu:** „Wachhaus #24“ hat die Kategorisierung auf musik gestellt (→ „open-stage“) → Teil B zurück auf kultur/ausstellungen mit `redaktion_felder`. Sonst: keine 23505, keine Titanic-Tageszeilen, keine U+00AD/U+200B/U+FEFF in Titeln, Beschreibungen, Reihen; Dubletten-Suchlauf 0 Paare; LVR-API einmal Timeout (Termine diesmal nicht gelesen, gespeicherte bleiben), Beschreibung „Entgrenzungen“ Timeout (nächster Lauf). |
| D10 | nach 5 | Vom Auftraggeber am 01.01.2027 gewünscht („absichern“): Die Kategorisierung stellt die Kategorie einer **Haus-Ausstellung** nicht mehr um – Kultur, Quellen-Rang HAUS (`pipeline/quellen_rang`), `datum_bis` > `datum`, ohne Uhrzeit (`pipeline/categorizer.ist_haus_ausstellung`). Beschreibung, wiederkehrend und Reisefilter laufen wie bisher; Log „Kategorie bleibt kultur (Ausstellung eines Hauses)“. Termine der Häuser (mit Uhrzeit) und Sammelquellen (Visit, Kulturportal) korrigiert die KI weiter. Bestand 01.01.: außer Wachhaus #24 keine Haus-Laufzeit außerhalb von Kultur, die Apollo-Shows (musik/nightlife) sind nicht betroffen. Tests `tests/test_haus_ausstellung_kategorie.py`. |
| D11 | 6 Abnahme | Befund des Auftraggebers am 01.01.2027 (Screenshot Gerhart-Hauptmann-Haus): Die Ortsseite zeigte **jede** Laufzeit unter „Läuft gerade“, auch „Diary“ (ab 16.02.) und „Nicht gegeneinander …“ (ab 03.03.); ebenso OSLM „Das gemalte Staunen“ (ab 31.01.). Vom Auftraggeber freigegeben („Ja, aufteilen“): `programmTeilen` in `web/lib/spielstaetten.ts` – „Läuft gerade“ nur mit Beginn ≤ heute, „Eröffnet bald“ mit Beginn bis Tag 60 (wie /ausstellungen), spätere Laufzeiten im Ausblick nach Beginn. Test in `web/tests/ortsseiten.test.ts`. |
| D12 | nach Cursor D10/D11 | Cursor `docs/cursor-pruefung-ausstellungen-haeuser-2-d10-d11-2027-01-01.md` („pushfähig: nein“). **Befund mittel** (behoben): Apollo-Spielzeiten kommen ebenfalls als kultur, Rang HAUS, Laufzeit ohne Uhrzeit – D10 hätte die KI-Einordnung neuer Shows (musik, nightlife) verhindert. `ist_haus_ausstellung` nimmt `SPIELZEIT_HAEUSER` (`pipeline/deduplication`) aus, Test „Spielzeit Apollo“. **Befund niedrig** (bewusst so): „Eröffnet bald“ reicht auf der Ortsseite bis Tag 60, auf /ausstellungen bis Tag 30 (`LANDING_TAGE`). Die Ortsseite hat ihre eigene Grenze von 60 Tagen für alle Termine; mit 30 fielen Laufzeiten mit Beginn an Tag 31–60 in eine Lücke oder zwischen die Termine. |
| D13 | 6 Abnahme | Wunsch des Auftraggebers am 01.01.2027 (Screenshot GHH nach D11: unter „Eröffnet bald“ standen Ausstellungen und direkt darunter, ohne Überschrift, einmalige Termine): Die Ortsseite bekommt oben einen eigenen Abschnitt **„Ausstellungen“** (`istAusstellung` wie /ausstellungen, jeder Beginn – auch nach Tag 60), jede Kachel mit zweiter Pille neben der Kategorie: **„Läuft gerade“ grün** (Beginn ≤ heute) oder **„Eröffnet bald“ orange**. Reihenfolge wie /ausstellungen. Darunter **„Nächste Events“** mit allen übrigen Zeilen – auch Spielzeiten (Apollo) und Zweitagesevents (VeggieWorld), bis Tag 60, danach Ausblick; „N Termine“ zählt nur diese. Ersetzt D11 (`programmTeilen` liefert `ausstellungen` mit `status`, `termine`, `ausblick`; `EventKarte`/`KarteAnsicht` Prop `status`, CSS `.pillen`, `.badge--laeuft`, `.badge--bald`). D12 (60 Tage für „Eröffnet bald“) entfällt damit. |

## Historie
- 22.12.2026: Schritt 0 (Abfrage je Haus, robots/Crawl-delay eingehalten, 3–6 Anfragen je Haus); Entwurf mit F1–F3.
- 23.12.2026: F1–F3 vom Auftraggeber wie vorgeschlagen entschieden; E1–E5 und Schritte 1–5 ausgearbeitet; Cursor-Prüfung des Plans offen.
- 29.12.2026: Cursor-Plan-Prüfung (23.12.) „baufertig: nein“, Befunde 1–7 eingearbeitet (Anhang C); Nachprüfung offen.
- 29.12.2026: Cursor-Nachprüfung „baufertig: ja“, Befunde 8–9 (niedrig) eingearbeitet. Bau nach Start durch den Auftraggeber.
- 29.12.2026: Bau gestartet. Schritt 1 (Gerhart-Hauptmann-Haus) gebaut: Liste `/ausstellung`, `_NICHT_TERMIN` ohne „ausstellung“, Tests mit Gegenprobe (Anhang D, D1–D3). Cursor-Prüfung offen.
- 29.12.2026: Cursor-Prüfung Schritt 1 „pushfähig: ja“; Befund (niedrig, `scrape()` ohne Test) mit `ScrapeTest` (Liste erreichbar/nicht erreichbar) behoben.
- 29.12.2026: Schritt 2 (Goethe-Museum) gebaut: Zeiträume werden Laufzeiten (uhrzeit None, Fenster E1), Bild aus `og:image`; E3 Ruth Weber greift über `deduplizieren`/`bester_treffer` (D4–D5). Cursor-Prüfung offen.
- 29.12.2026: Cursor-Prüfung Schritt 2 „pushfähig: ja“; Befund (niedrig, Übernahme der Visit-Zeile nur in `deduplizieren` getestet) mit Speichertest (FakeDb, zwei Läufe) behoben.
- 29.12.2026: Schritt 3 (Insel Hombroich) gebaut: Abfrage Kategorie 20 mit Vollständigkeitsprüfung, Beginn aus „Eröffnung am|: …“, Gruppierung nach Titel + Ort (D6–D7). Cursor-Prüfung offen.
- 29.12.2026: Cursor-Prüfung Schritt 3 „pushfähig: ja“; Befund (niedrig, Wiederauflage mit gleichem Titel würde verbunden) behoben: Slugs werden nur bei überschneidenden Öffnungstagen (Lücke ≤ 7 Tage) zusammengeführt (D6), Test mit Gegenprobe.
- 29.12.2026: Cursor-Gesamtprüfung Schritte 1–3 + Reihen (`docs/cursor-pruefung-gesamt-haeuser-2-und-reihen-2026-12-29.md`) „pushfähig: ja“; Befund (niedrig, Modulkopf Hombroich ohne D6) behoben. Hinweis für Schritt 5: Rausgegangen-Zeile Ruth Weber 30.12. hat anderen `titel_norm` (trifft `_titel_passt`, nicht `spannen_treffer`) – Teil 1 der Aufräum-SQL muss jedes Paar zeigen.
- 29.12.2026: Schritte 1–3 live (Push d7eeb91, Deploy 52545251954 success). Offen: Schritt 4 (SQL von Hand), Schritt 5 nach dem ersten Lauf, Schritt 6 Abnahme.
- 29.12.2026: Schritt 4 (SQL von Hand) geschrieben: 4 Ausstellungen OSLM + LVR „Entgrenzungen“ (D8). Cursor-Prüfung offen, danach führt der Auftraggeber die SQL aus.
- 29.12.2026: Cursor-Prüfung Schritt 4 „ausführbar: ja“; Befund (niedrig, `ort_id` fehlte → OSLM-Ausstellungen nicht auf der Ortsseite) behoben: `ort_id` über `orte.slug` „oberschlesisches-landesmuseum“, Kontrollzeile dazu (5 „ok“-Zeilen).
- 29.12.2026: Eigene Nachprüfung Schritt 4: Kontrollblock hatte `slug` doppelt (Soll-Liste und `e.*`) → „ambiguous“; Soll-Spalte heißt jetzt `soll_slug`.
- 29.12.2026: SQL Schritt 4 vom Auftraggeber ausgeführt, Kontrolle 5× „ok“. Live: alle fünf Eventseiten 200 mit Laufzeit im Titel, Entgrenzungen „Ende offen“, die vier OSLM-Ausstellungen auf der Ortsseite (nach ≈ 9 min Cache).
- 01.01.2027: Lauf 31.12. ausgewertet (D9). Schritt 5: Aufräum-SQL `database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql` (Taras-Kopien 16, Wachhaus #24 Kategorie) geschrieben, Cursor-Prüfung offen.
- 01.01.2027: Cursor-Prüfung Schritt 5 „ausführbar: ja“ (`docs/cursor-pruefung-ausstellungen-haeuser-2-schritt5-2027-01-01.md`; Befund niedrig: A1/A2 prüfen den Titel nicht – hingenommen, Teil 1 zeigte alle 16 Titel unverändert). SQL vom Auftraggeber ausgeführt, Kontrolle 4× ok; live: Visit-Laufzeit und Rausgegangen 04.01. → 301 auf die Hauszeile, Hauszeile 200, Wachhaus #24 /event/musik/… → 308 auf /event/kultur/… (200). Offen: Schritt 6 (Abnahme).
- 01.01.2027: D10 gebaut (Kategorie-Schutz für Haus-Ausstellungen), Suite grün (1.582), Cursor-Prüfung offen. Abnahme: Ortsseite zeigt künftige Ausstellungen unter „Läuft gerade“ (Website, Nachfrage an den Auftraggeber).
- 01.01.2027: D11 gebaut (Ortsseite „Läuft gerade“ / „Eröffnet bald“), Web-Tests grün (1.493), Cursor-Prüfung D10 + D11 offen.
- 01.01.2027: Cursor D10/D11 „nein“ → D12 (Spielzeiten aus D10 ausgenommen, Grenze 60 Tage bewusst), Nachprüfung offen.
- 01.01.2027: Cursor-Nachprüfung D10–D12 „pushfähig: ja“; live (Push df23acf, Deploy 53120392240 success). Live geprüft: GHH „Läuft gerade“ Taras, „Eröffnet bald“ Diary, Ausblick „Nicht gegeneinander …“; OSLM „Läuft gerade“ Ans Licht + Da kommst, „Eröffnet bald“ Das gemalte Staunen + Zerbrechliche Kunstwerke. D10/D12 wirken ab dem nächsten Scraper-Lauf. Offen: Schritt 6 Abnahme durch den Auftraggeber.
- 01.01.2027: D13 gebaut (Ortsseite: Abschnitt „Ausstellungen“ mit Status-Pille, darunter „Nächste Events“), lokal mit Live-Daten angesehen, Web-Tests grün (1.582), Cursor-Prüfung offen.
- 01.01.2027: Cursor-Prüfung D13 (docs/cursor-pruefung-dauerangebote-und-d13-2027-01-01.md) „pushfähig: ja“, zwei Befunde niedrig behoben: Orange der Pille „Eröffnet bald“ #d9730d → #b45309 (Kontrast 3,3 → 5,0 : 1), unter 360 px Breite kleinere Pillen (bei 320 px 10 px Abstand zum Herz, lokal gemessen).
- 01.01.2027: **Schritt 6 Abnahme durch den Auftraggeber:** Ortsseiten (GHH, OSLM, Goethe-Museum, Gegenprobe Apollo) mit „Ausstellungen“ und Pillen „sehr gut so, kann bleiben“. Offen nur noch: Logzeile „Kategorie bleibt kultur (Ausstellung eines Hauses)“ im Lauf 03.01.
