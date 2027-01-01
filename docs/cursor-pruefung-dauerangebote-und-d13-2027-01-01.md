# Cursor-Prüfung: Dauerangebote und Häuser-Plan 2 D13 (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`. Teil A: Commit `3d9a30a`, Plan `docs/plan-dauerangebote-2027-01-01.md` (E1–E9, Q1–Q3, Anhang D1–D6). Teil B: Commit `e2b27b7`, Plan `docs/plan-ausstellungen-haeuser-2-2026-12-22.md` Anhang D D13. HEAD war `3d9a30a` und enthält beide Commits. Kein Code geändert. `tests.test_dauerangebote` lief grün (13 Tests), `web/tests/dauerangebote.test.ts` und `web/tests/ortsseiten.test.ts` zusammen grün (26 Tests). Den Bestand der Rausgegangen-Zeilen mit 00:00 habe ich nur gelesen.

**Teil A:** kein Befund. pushfähig: ja.
**Teil B:** zwei Befunde niedrig. pushfähig: ja.

## Teil A – Dauerangebote (`3d9a30a`)

### Was hält

**„00:00“ und echte Mitternacht.** `_uhrzeit_parsen` liefert weiter `"00:00"`. Danach setzt `_event_aus_karte` die Uhrzeit auf `None` und den Merker `_dauer_kandidat`, außer die Kachel-Kategorie ist nightlife oder musik (`scraper/tier1/rausgegangen.py:286–288`, `:307–308`). Die Ausnahme hängt an der Kategorie vor der KI (`:271–273`, D3). Im gelesenen Bestand stehen 397 Rausgegangen-Zeilen mit 00:00, davon 17 URL-Stämme an mehreren Tagen mit 383 Zeilen, wie im Plan. Die kommenden 19 Zeilen mit 00:00 liegen in stadtfuehrung, outdoor und family. Historisch gibt es auch 00:00 in kultur, food, sport, sonstiges und community; nightlife und musik behalten 00:00. Ein echter Mitternachtstermin außerhalb von nightlife und musik verlöre die Uhrzeit, so wie E1 es festlegt. Zur Dauerzeile wird er erst, wenn derselbe URL-Stamm an einem früheren Tag schon gespeichert ist (`pipeline/dauerangebote.py:64–66`). „Geschlossen“, auch mit Punkt oder Ausrufezeichen, wird übersprungen; „Geschlossene Gesellschaft“ bleibt (`scraper/tier1/rausgegangen.py:111`, `:249`, Test `tests/test_dauerangebote.py:51–53`).

**Umwandlung, Verlängerung, Redaktion, Rückfall.** `passende` nimmt zuerst eine sichtbare Dauerzeile desselben Stamms und Orts, sonst die jüngste frühere Tageszeile ohne `datum_bis` (D1, `pipeline/dauerangebote.py:59–66`). Gleicher Tag zählt nicht als frühere Sichtung (`tests/test_dauerangebote.py:81`). `update_bauen` setzt bei der Umwandlung Hinweis „jederzeit“, Uhrzeit leer und `ende_offen`, außer diese Felder stehen in `redaktion_felder` (`:82–86`). `datum_bis` wandert nur nach hinten (`:87–89`). Titel, Bild, Preis und `quelle_url` kommen von der neuesten Sichtung, außer die Redaktion hat sie gesetzt (`:90–93`). Kategorie, Beschreibung und `datum` der gewählten Zeile bleiben. Scheitert das Laden des Bestands oder das Schreiben, gibt der Schritt `None` zurück, und `events_speichern` geht den normalen Weg als Tageszeile ohne Uhrzeit (`database/client.py:537–541`, `:894–899`). Der Schritt steht vor Schritt 0 (`:894`, `:910`).

**Unique-Key beim Titelwechsel.** Der Schlüssel ist `UNIQUE NULLS NOT DISTINCT (titel, datum, ort, uhrzeit)` (`database/schema.sql:39`). Die Umwandlung behält `datum` der früheren Zeile und kann `titel` auf den neuen Titel setzen (`pipeline/dauerangebote.py:90–93`). Das Update scheitert nur, wenn schon eine andere Zeile denselben neuen Titel, dasselbe Datum, denselben Ort und dieselbe Uhrzeit hat. Dann fängt `events_speichern` den Fehler und legt eine Tageszeile an (`database/client.py:897–899`). Im gelesenen Bestand hat kein Stamm zwei Titel am selben Tag und Ort. Neun der 17 Stämme haben den Titel gewechselt, jeweils an einem späteren Tag. Die neue Sichtung trägt dann ein neues Datum und trifft den alten Schlüssel nicht. Der Test zur Umwandlung prüft den neuen Titel (`tests/test_dauerangebote.py:93`).

**Abfrage `.or_`.** `_dauerbestand` lädt Tageszeilen mit `.is_("datum_bis", "null").or_("uhrzeit.is.null,uhrzeit.eq.00:00:00")` (`database/client.py:514–516`). supabase-py bzw. PostgREST setzt daraus den Parameter `or=(uhrzeit.is.null,uhrzeit.eq.00:00:00)` und verknüpft ihn mit den übrigen Filtern per UND (`postgrest/base_request_builder.py:395–403`). Dieselbe `.or_`-Schreibweise nutzen schon andere Leser, etwa `pipeline/indexnow.py:215`. Die Spalte ist `TIME` (`database/schema.sql:13`), der Vergleichswert `00:00:00` passt. Die zweite Abfrage lädt alle Rausgegangen-Zeilen mit Hinweis „jederzeit“, auch abgelaufene (`database/client.py:512–513`, D2).

**Merker bis zum Speichern.** Der Gebietsfilter reicht dieselben Dicts weiter (`pipeline/gebiet.py:268–269`). Ortszuordnung, Adressen und Stadtteil ändern die Events an Ort und Stelle (`pipeline/ort_zuordnung.py:230–235`, `pipeline/adressen_ergaenzen.py:365`, `pipeline/stadtteil_mapper.py:313–314`). Ohne Dublette bleibt das Rausgegangen-Dict samt Merker. `events_speichern` liest den Merker am Event, bevor die Felder mit `_` aus dem Datensatz fallen (`database/client.py:869–871`, `:894`). Beim Merge kopiert `_events_mergen` nur die Basis (`pipeline/deduplication.py:689`). Rausgegangen läuft zuletzt (`main.py:218–220`) und hat Rang 5. Liefert eine bessere Quelle dasselbe Event, wird sie Basis, und der Merker fällt weg. Im gelesenen Bestand hat keiner der 17 Stämme eine kommende Zeile einer anderen Quelle mit gleichem Titel. Die früheren PRINZ-Zeilen der Kneipentour liegen im Oktober und November 2026.

**Statistik und Lauf-Report.** Umwandlung und Verlängerung zählen als Duplikat und Anreicherung, nicht als neu gespeichert (`database/client.py:900–904`). Die erste Sichtung läuft normal und zählt als gespeichert. „Dauerangebot erkannt“ ist eine Warnung, „Dauerangebot verlängert“ eine Info (`database/client.py:551–556`). Am Ende steht die Summe, sobald der Bestand einmal geladen wurde (`:1100–1102`). Der Lauf-Report übernimmt `duplikate` und `angereichert` (`main.py:316–321`). Eine eigene Kennzahl für Dauerangebote verlangt der Plan nicht (D2: Summe im Log).

**Website und Q2.** `istDauerangebot` verlangt Hinweis „jederzeit“, keine Uhrzeit und `datum_bis` nach `datum` (`web/lib/datum.ts:283–284`). `findetStatt` lässt solche Zeilen nur mit `mitDauerangeboten` zu (`:292–293`). Ohne dieses Flag bleiben sie draußen: Tagesplaner für /heute, /morgen und /tag (`web/components/tagesplaner.tsx:49`), Startseite (`web/lib/startseite.ts:36–44`), Wochenende (`web/lib/ableitungen.ts:360`), Empfehlungen und Highlights (`:384–385`, `:423`), Social (`web/lib/social/auswahl.ts:175`), Magazin (`web/lib/magazin-auswahl.ts:113`), Stadtteile (`web/app/stadtteil/[slug]/page.tsx:31`), Für-dich (`web/lib/fuer-dich.ts:129`) und das lastmod der Tages-, Stadtteil- und Startseiten (`web/lib/sitemap-gruppen.ts:113`, `:122–126`, `:149`, `:158–160`). Gesetzt ist das Flag auf der Kategorieseite, dort hinter den Terminen (`web/lib/landing-listen.ts:16–17`), auf der Unterkategorieseite über dieselbe Liste (`:20–21`) und auf /entdecken nur bei einer Suche (`web/app/entdecken/page.tsx:92–93`). Die Suche setzt den Zeitraum dann auf „alle“, also heute bis Tag 59 (`web/app/entdecken/page.tsx:78`, `web/lib/datum.ts:259–260`); eine laufende Dauerzeile liegt darin. Die Ortsseite lädt über `datum_bis` und zeigt die Zeile unter „Nächste Events“, weil sie keine Ausstellung ist (`web/lib/spielstaetten-daten.ts:208`, `web/lib/spielstaetten.ts:164–170`). Die Eventseite lädt über den Slug und zeigt „Jederzeit“ und „Ende offen“ (`web/app/event/[kategorie]/[slug]/page.tsx:140–145`, `:260–261`). Die Kachel zeigt „jederzeit · Ende offen“ (`web/lib/datum.ts:128–129`). Der Pool enthält laufende Zeilen mit Beginn vor heute (`web/lib/daten.ts:217`) und liest `uhrzeit_hinweis` (`:22`). Die Teil-Sitemap der Eventseiten nimmt eine Zeile auf, solange sie nicht abgelaufen ist und der Beginn vor Tag 60 liegt (`web/lib/sitemap.ts:206`, `:216–217`, `web/lib/abgelaufen.ts:13–14`). Eine Dauerzeile mit Beginn in der Vergangenheit und `datum_bis` ab heute bleibt darin (Q3).

**JSON-LD.** `startDate` ist der gespeicherte Beginn ohne Uhrzeit (`web/lib/json-ld.ts:34–35`, `:139`). Bei der Dauerzeile liegt dieser Tag in der Vergangenheit, sobald die erste Sichtung vorbei ist. `ende_offen` lässt `endDate` weg (`:147–148`), dasselbe Muster wie bei Ausstellungen mit offenem Ende. Die sichtbare Seite nennt den Beginn nicht; das JSON-LD braucht `startDate` trotzdem.

**Tests.** Der Scraper-Test deckt Merker, Party um Mitternacht, echte Uhrzeit und „Geschlossen“ ab (`tests/test_dauerangebote.py:35–53`). Der Baustein prüft Stamm, jüngste frühere Zeile, Verlängerung, Ende nur nach hinten, anderen Ort, ausgeblendete Zeile und Redaktion (`:59–118`). Der Speichertest fährt drei Läufe auf eine Zeile und den Weg ohne Merker (`:133–161`). Die Web-Tests prüfen Erkennung, Tageslisten, Kategorieseite und Kachel (`web/tests/dauerangebote.test.ts:15–40`).

### Befunde

Keine.

### pushfähig: ja

## Teil B – Ortsseite D13 (`e2b27b7`)

### Was hält

**Aufteilung.** `programmTeilen` legt jede geladene Zeile in genau eine Liste (`web/lib/spielstaetten.ts:159–171`). Ausstellung ist `istAusstellung` wie auf /ausstellungen (`web/lib/landing-listen.ts:49–52`): Laufzeit und Unterkategorie „ausstellungen“, oder Kultur-Langläufer außerhalb der Bühnen-Unterkategorien. Jede Ausstellung kommt nach oben, auch mit Beginn nach Tag 60, Status „laeuft“ bei Beginn ≤ heute, sonst „bald“. Reihenfolge wie /ausstellungen: laufende nach Ende, „Ende offen“ dahinter, dann kommende nach Beginn (`web/lib/spielstaetten.ts:160–163`). Alles andere mit Beginn ≤ `grenze` steht unter „Nächste Events“, später im Ausblick. Spielzeiten und Zweitagesevents sind keine Ausstellungen und bleiben bei den Terminen. `grenze` ist Tag 60 (`web/app/orte/[slug]/page.tsx:149`). „N Termine“ zählt Termine plus Ausblick (`:152`, `:169`). Der Test setzt Taras, die heute beginnende Laufzeit und die offene Laufzeit auf „laeuft“, Diary und die Laufzeit ab 03.03. auf „bald“, Vortrag und Spielzeit zu den Terminen, Konzert und Zweitagesevent in den Ausblick (`web/tests/ortsseiten.test.ts:185–201`).

**Andere Karten.** `status` ist optional. Ohne Prop bleibt die bisherige Kategorie-Pille (`web/components/karten.tsx:184–191`). Gesetzt wird `status` nur auf der Ortsseite im Abschnitt „Ausstellungen“ (`web/app/orte/[slug]/page.tsx:162`). Die Terminkarten derselben Seite bleiben ohne Status-Pille (`:184`).

**Import.** `spielstaetten.ts` holt `istAusstellung` aus `landing-listen.ts` (`web/lib/spielstaetten.ts:3`). `landing-listen.ts` importiert `ableitungen`, `datum`, `landing-texte`, `landing` und `typen` (`web/lib/landing-listen.ts:3–7`), nicht `spielstaetten`. Der Ortsseiten-Test lädt `programmTeilen` und damit beide Module.

**Kontrast grün.** Weiß auf `#2e7d32` hat das Kontrastverhältnis 5,13 : 1 (`web/app/globals.css:382`). Das reicht für die 11-px-Schrift der Pille.

**Pillen und Herz ab 360 px.** Die Pillenreihe endet 52 px vor dem rechten Bildrand (`web/app/globals.css:379`). Das Herz sitzt 8 px vom Rand und ist 34 px breit (`:392`). In der Messung mit derselben Pillen-CSS und zweispaltigem Raster blieben „Läuft gerade“ und „Eröffnet bald“ bei 360, 375 und 390 px Breite neben dem Herz. Bei 375 px lag der Abstand bei 26–28 px.

### Befunde

### 1. niedrig – Weiß auf Orange bleibt unter 4,5 : 1

`.badge--bald` setzt weiße Schrift auf `#d9730d` (`web/app/globals.css:381`, `:383`). Das Kontrastverhältnis ist 3,28 : 1. Die Pille ist 11 px und fett (`:369`). Für diese Schriftgröße braucht es 4,5 : 1. „Eröffnet bald“ ist damit schwerer lesbar als „Läuft gerade“ auf Grün (5,13 : 1).

### 2. niedrig – Bei 320 px Breite reicht die Status-Pille bis ans Herz

`.badge` bleibt einzeilig (`white-space: nowrap`, `web/app/globals.css:369`). Auf einer 320 px breiten Fläche mit zwei Spalten ist die Rasterkachel 134 px breit. „Eröffnet bald“ ist breiter als der Platz bis `right: 52px` und läuft in das Herz: gemessen 2 px Überdeckung. „Läuft gerade“ endet an der linken Herzkante. Das Herz liegt mit `z-index: 2` darüber (`:392`) und bleibt tippbar; der Pillentext wird angeschnitten. Ab 360 px Breite trat das in derselben Messung nicht auf.

### pushfähig: ja
