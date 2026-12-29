# Cursor-Prüfung: Gesamtprüfung Häuser 2 und Reihen vor dem Live-Push (29.12.2026)

Geprüft am 29.12.2026 auf `claude/fork-scraper-6874a2`, Commit `5153f2d`. `origin/claude/setup-project-structure-5QNOf` (`a3e3d41`) ist Vorfahr von HEAD, Fast-forward ist möglich. Umfang: `git diff origin/claude/setup-project-structure-5QNOf...HEAD` (22 Dateien, 1991 Einfügungen, 19 Löschungen). Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. Die volle Python-Suite lief grün (1.576 Tests). Öffentlich gelesen: robots.txt der drei Häuser, die Detailseiten von Taras Polataiko und Ruth Weber, die Hombroich-Adresse `/event/if-the-balloon-wnet-up/` (leitet auf `/de/serien/if-the-balloon-went-up/`) und die Live-Seiten von diesdas.events zu den Tageszeilen. Den Speicherweg habe ich mit derselben FakeDb wie die Speichertests nachgestellt.

Grundlage: Bauteil 1 (Reihen, Commit `041f949`) und Plan `docs/plan-ausstellungen-haeuser-2-2026-12-22.md` Schritte 1–3 mit Anhang D D1–D7. Die Einzelprüfungen `docs/cursor-pruefung-ausstellungen-haeuser-2-schritt{1,2,3}-2026-12-29.md` endeten jeweils „pushfähig: ja“; die niedrigen Befunde sind in `3703fd5`, `545e392` und `02244a3` behoben und liegen in diesem Diff.

**Ergebnis:** ein Befund, niedrig. pushfähig: ja.

## Was hält

### 1. Unsichtbare Zeichen – Reihen

`reihen_zuordnen` schreibt beim Anlegen `titel` und `ort` durch `ohne_unsichtbare` (`pipeline/reihen_zuordnen.py:146–147`, `pipeline/unsichtbare_zeichen.py:14–20`). Entfernt werden U+00AD, U+200B und U+FEFF. Der Schlüssel entsteht weiter über `_norm`, das U+00AD streicht und Nicht-Wortzeichen wie U+200B und U+FEFF ohnehin fallen lässt (`pipeline/reihen_zuordnen.py:48–51`, `:79–85`). Bestehende Reihen findet der Lauf über `schluessel` (`:128`, `:135–136`); `reihen.schluessel` ist eindeutig (`database/reihen_2026-11-05.sql:14`). Nachgestellt: eine bereits gespeicherte Reihe „Das NEINhorn“ / „Central 1“ wird nicht erneut angelegt; die Schlüssel aus dem Titel mit U+00AD, aus dem Ort mit U+200B und aus dem Titel mit U+FEFF sind derselbe Schlüssel wie nach der Bereinigung.

Die schon ausgeführte SQL `database/unsichtbare_zeichen_reihen_2026-12-29.sql` bereinigt `reihen.titel` und `reihen.ort` und lässt Slug und Schlüssel stehen (`:4–5`, `:25–33`). Das passt zum Code: neue Reihen kommen ohne die drei Zeichen, bestehende Reihen bleiben über den unveränderten Schlüssel auffindbar. `database/dubletten_unsichtbare_zeichen_2026-12-29.sql` räumt Event-Paare nach der Hauptbereinigung auf und ändert die Reihen-Tabelle nicht. Der Test `Reihen.test_neue_reihe_ohne_zeichen` prüft das Anlegen (`tests/test_unsichtbare_zeichen.py:129–140`).

### 2. Häuser-Plan 2, Schritte 1–3

Die drei Scraper liefern je Ausstellung eine Laufzeit-Zeile: `datum` = Beginn auch vor heute, `datum_bis` = Ende, `ende_offen` False, `uhrzeit` None, `kategorie` kultur, `beschreibung` None. `ganztaegig` setzen die Scraper nicht.

**Gerhart-Hauptmann-Haus.** `_ausstellungen_aus_html` liest `dateStart`/`dateEnd`, setzt die Uhrzeit immer auf None und nimmt den Link ohne Monatssuffix (`scraper/tier2/gerhart_hauptmann_haus.py:155–198`). `_NICHT_TERMIN` enthält „ausstellung“ nicht mehr (`:60–62`); Eröffnungen bleiben Termine. `scrape()` holt die Liste mit einer Anfrage und `PAUSE_S` = 2 (`:277`). Ist die Liste nicht erreichbar, warnt der Lauf und behält die Termine (`:278–279`). `ScrapeTest` deckt Liste erreichbar und Liste fehlend (`tests/test_gerhart_hauptmann_haus.py:115–143`). Die Live-Detailseite von Taras Polataiko antwortet mit 200 und nennt die Laufzeit 20.11.2026–29.01.2027.

**Goethe-Museum.** Ein Zeitraum wird Laufzeit ohne Uhrzeit (`scraper/tier2/goethe_museum.py:89`, `:116–118`). `_im_fenster` hält den Beginn vor heute (`:122–127`). Das Bild kommt von der Detailseite, nur von `goethe-museum.de`, höchstens fünfmal je Lauf, mit `CRAWL_DELAY_S` = 10 (`:47–49`, `:130–134`, `:189–193`). `seite_abrufen` liefert bei Fehler None; `_og_bild(None)` lässt die Zeile ohne Bild. Eine Ausnahme beim Bildabruf warnt und behält die übrigen Events (`:190–193`). Der Speichertest übernimmt die Visit-Zeile von Ruth Weber in zwei Läufen (`tests/test_goethe_museum.py:109–134`). Die Live-Detailseite antwortet mit 200.

**Insel Hombroich.** Kategorie 20, Rückblick 180 Tage, höchstens 25 Seiten, 2 s Abstand (`scraper/tier2/insel_hombroich.py:69–72`, `:291–293`). Fehlt eine Seite, ist die Antwort kein JSON oder greift die Grenze, liefert `_ausstellungen_abrufen` None und warnt „Insel Hombroich unvollständig“ (`:294–308`). Gruppiert wird zuerst je Slug, danach führt `_gleiche_schau_zusammen` gleichen Titel und Ort nur zusammen, wenn die Öffnungstage sich überschneiden oder höchstens 7 Tage auseinanderliegen (`:73`, `:214–229`, `:251–260`). Der Test `test_wiederauflage_bleibt_eigene_zeile` hält die spätere Schau getrennt (`tests/test_insel_hombroich.py:157–166`). Die Termine laufen zuerst; die Ausstellungen stehen in einem eigenen `try` (`:343–354`). `quelle_url` ist `/event/<slug>/` (`:80`, `:278`). Live leitet `/event/if-the-balloon-wnet-up/` auf `/de/serien/if-the-balloon-went-up/` um.

Die Fixes der Einzelprüfungen sind im Diff: `ScrapeTest` für GHH, Speichertest für Goethe, Wiederauflage für Hombroich. Die Plan-Historie vermerkt die drei Prüfungen und die Behebungen (`docs/plan-ausstellungen-haeuser-2-2026-12-22.md:208–213`). `docs/handoff/scraper.md:146–150` und `:165–168` nennen Bau, Prüfungen, ausgeführte Reihen-SQL und den noch nicht live stehenden Reihen-Code.

### Speicherpfad der neuen Laufzeiten

Schritt 1 sortiert Treffer derselben Art zuerst (`database/client.py:846–859`). `_laufzeit_und_termin` hält Laufzeit ohne Uhrzeit und Termin mit Uhrzeit auseinander, außer D12d bei derselben Quellseite (`:214–231`). `bester_treffer` lässt Laufzeit und Termin mit Uhrzeit ebenfalls getrennt (`pipeline/deduplication.py:556–558`). `laufzeit_derselben_seite` gilt nur für eine neue Laufzeit ohne Uhrzeit derselben Quelle und derselben `quelle_url` (`database/client.py:476–490`); der Beginn wandert nie nach hinten (`:501–502`). `spielzeit_treffer` gilt nur für die Häuser in `SPIELZEIT_HAEUSER` (`pipeline/deduplication.py:443`, `:472–488`); die drei Häuser stehen dort nicht. Der Unique-Schlüssel ist `(titel, datum, ort, uhrzeit)` mit NULLS NOT DISTINCT (`database/schema.sql:39`).

Nachgestellt mit der FakeDb, jeweils `fehler` 0:

- GHH-Laufzeit Taras am 20.11. neben einer Rausgegangen-Tageszeile desselben Titels, Orts und Tags mit 10:00: zwei Zeilen, die Tageszeile behält 10:00, die Laufzeit ist neu.
- GHH-Laufzeit Diary neben der Eröffnung am Vortag: zwei Zeilen.
- Visit-Laufzeit Taras ab 19.11. neben der Hauszeile ab 20.11.: zwei Zeilen (E3, Schritt 5).
- Goethe-Führung 31.01. 12:00 neben der neuen Ruth-Weber-Laufzeit: zwei Zeilen.
- Hombroich, gespeicherter Beginn 06.09., neuer Lauf mit 20.09. und derselben `quelle_url`: eine Zeile, Beginn bleibt 06.09.
- Hombroich-Laufzeit Wachhaus #24 neben der Führung 10.01. 15:00: zwei Zeilen.

Eine Tageszeile mit Uhrzeit, ein Termin mit Uhrzeit und eine fremde Zeile mit anderem Beginn bleiben stehen. Eine Eintageszeile ohne Uhrzeit am Beginn-Tag mit gleichem Titel und Ort wird über D12 zur Laufzeit (`database/client.py:167–186`); die öffentlichen Tageszeilen von Taras und Ruth Weber tragen 10:00 bzw. 12:00.

### Nachgelagerte Pipeline

`beschreibung_quellen.offene_veranstalter_events` lädt laufende Zeilen über `laeuft_noch_filter` (`pipeline/beschreibung_quellen.py:631`, `scraper/utils/laufzeit.py:161–164`) und die `quelle_url` (`:629`, `:641`). `seite_laden` prüft robots.txt und ruft über `seite_abrufen` (`:102–109`); `seite_abrufen` folgt Weiterleitungen (`scraper/utils/http_client.py:50`). Die Hombroich-Adresse `/event/<slug>/` erreicht damit die Serienseite. GHH `/veranstaltung/<slug>` und die Goethe-Detailseite antworten mit 200 und tragen den Titel. Die Unterkategorie lädt ebenfalls laufende Zeilen und schreibt die Laufzeit in den Prompt (`pipeline/unterkategorien.py:67–74`, `:87–90`, `:170`); lange Kultur-Laufzeiten sollen „ausstellungen“ werden.

`deduplizieren` mischt Rausgegangen-Tageskopien nur bei gleichem `titel_norm` in die Haus-Laufzeit desselben Laufs (`pipeline/deduplication.py:414–436`, `:806–809`); Rausgegangen steht in `QUELLEN` zuletzt (`main.py:218–220`). Gespeicherte Tageszeilen bleiben bis Schritt 5 (E3b). Der Gebietsfilter behält die vier Hausadressen; Neuss 41472 liegt im Bereich 41460–41472 (`pipeline/gebiet.py:40`, `:216–223`). Nachgestellt: `grund_ausserhalb` ist für GHH, Goethe und beide Hombroich-Adressen leer. Eine einzelne Laufzeit hat nur einen Kalendertag und bildet keine Reihe (`pipeline/reihen_zuordnen.py:26`, `:94–95`).

### Laufzeit des Jobs und Wartezeiten

Der Scraper-Job hat `timeout-minutes: 240` (`.github/workflows/scrape.yml:82`). Zusätzlich fallen an: GHH eine Anfrage mit 2 s, Goethe bis zu fünf Detailseiten mit je 10 s, Hombroich heute etwa 11 Seiten mit je 2 s, höchstens 25. Das bleibt weit unter dem Jobrahmen. GHH robots.txt erlaubt `/` ohne Crawl-delay; der Scraper wartet 2 s. Goethe robots.txt nennt Crawl-delay 10; der Scraper wartet 10 s vor Liste und Detailseite (`scraper/tier2/goethe_museum.py:8–9`, `:47`). Hombroich robots.txt sperrt `/wp-admin/` und lässt `/wp-json/` zu; der Scraper wartet 2 s.

### Fehlerwege

Jede neue externe Anfrage läuft über `seite_abrufen`, das bei Fehler None liefert. GHH: Liste None → Warnung, nur Termine. Goethe: Detailseite None → ohne Bild; Ausnahme → Warnung, übrige Events bleiben. Hombroich: unvollständige Abfrage → None und Warnung „Insel Hombroich unvollständig“; Ausnahme im Ausstellungsblock → Warnung, Termine bleiben. `pipeline/lauf_report.py:60–62` zählt WARNING und merkt die letzte Meldung.

### Website

Der Pool lädt `datum ≥ heute` oder `datum_bis ≥ heute` (`web/lib/daten.ts:164`). `/ausstellungen` nimmt laufende Zeilen mit Beginn ≤ heute ≤ Ende (`web/lib/landing-listen.ts:57–63`). Die Karte zeigt bei Beginn vor heute „läuft bis …“ (`web/lib/datum.ts:130–133`). `ganztaegig` fehlt; bei Kultur-Langläufer über 7 Tage und ohne Uhrzeit gilt ganztägig automatisch (`web/lib/datum.ts:84–110`). Die aktuellen Spannen der drei Häuser liegen alle über 7 Tagen. JSON-LD setzt `startDate` aus `datum` und `endDate` aus `datum_bis`, solange `ende_offen` false ist (`web/lib/json-ld.ts:34–35`, `:125–126`, `:139`, `:148`). Die Sitemap nimmt eine laufende Ausstellung mit Beginn vor heute in `events` (`web/tests/sitemap-zuordnung.test.ts:82–83`, `web/lib/sitemap.ts:217`). Der Ausblick folgt derselben Regel wie für die übrigen großen Events (`web/lib/ausblick.ts:55–64`).

### Schritt 5 nach dem ersten Lauf

Die Aufräum-SQL liegt auf diesem Branch noch nicht; Schritt 5 kommt nach dem ersten Lauf (`docs/plan-ausstellungen-haeuser-2-2026-12-22.md:85`). Die öffentliche Seite zeigt die genannten Tageszeilen weiter: Taras Polataiko mit dem Haustitel, Ort „Gerhart Hauptmann Haus“, 10:00, Quelle Rausgegangen (unter anderem 17.12.); Ruth Weber am 30.12. als „Ruth Weber: SOUVENIR. Erinnern - Finden - Erfinden“, Ort „Goethe-Museum“, 12:00. Die Zahlen 13 Rausgegangen, 3 Kulturportal und die Visit-Laufzeit ab 19.11. stehen in D3; ohne Datenbank habe ich sie nicht nachgezählt.

Nach dem ersten Lauf liegt die Haus-Laufzeit mit Beginn und `datum_bis`. Taras-Tageszeilen mit gleichem `titel_norm`, Hausort und Tag in der Spanne erfüllen die Paarregel von `spannen_treffer`. Die Visit-Laufzeit Taras hat anderen Beginn und anderen Titel; `bester_treffer` führt sie nicht zusammen, dafür ist die E3-SQL in Schritt 5 vorgesehen. Die Rausgegangen-Zeile Ruth Weber am 30.12. hat einen anderen `titel_norm` als die Hauszeile; `spannen_treffer` trifft sie deshalb nicht, `_titel_passt` schon (Teilmenge der Kernwörter). E3b verlangt die Paarregel wie `spannen_treffer` und zugleich „gleiche Ausstellung“; Teil 1 der späteren SQL muss jedes Paar zeigen. Die Bestandszeilen sind damit nach dem Lauf auffindbar, die SQL selbst entsteht erst dann.

### Vollständigkeit

Kommentare, Docstrings und Logs der geänderten Scraper und von `reihen_zuordnen` sind deutsch. In den geänderten Python-Dateien stehen keine Secrets. `requirements.txt` und `web/package.json` sind unverändert. Die Tests der drei Schritte haben Gegenproben (Fenster, fehlende Liste, fehlende Seite, fremdes Bild, Wiederauflage). Die Plan-Historie und `docs/handoff/scraper.md` sind auf dem Stand von `5153f2d`.

## Befunde

1. **niedrig** – Der Modulkopf von Hombroich sagt weiter „Je Slug … eine Laufzeit-Zeile“ (`scraper/tier2/insel_hombroich.py:19–20`). Seit `02244a3` gilt D6: zuerst je Slug, danach Zusammenführung bei gleichem Titel und Ort, wenn die Öffnungstage höchstens 7 Tage auseinanderliegen (`:214–229`, `:260`). Der Code und der Test zur Wiederauflage treffen D6; der Kopfsatz ist hinter dem Fix zurückgeblieben.

## Urteil

Code und ausgeführte Reihen-SQL passen zusammen: neue Reihen entstehen ohne U+00AD, U+200B und U+FEFF, bestehende Reihen bleiben über den Schlüssel eindeutig. Die Schritte 1–3 treffen E1, E2, E5 und D1–D7 einschließlich der behobenen Einzelbefunde. Eine neue Laufzeit überschreibt keine Tageszeile mit Uhrzeit, keinen Termin mit Uhrzeit und keine Visit-Laufzeit mit anderem Beginn; ein früher gespeicherter Hombroich-Beginn bleibt. Die zusätzlichen Anfragen passen in den Job und in die Wartezeiten der Scraper. Die Website behandelt die neuen Zeilen wie die übrigen Ausstellungen. Der niedrige Befund hält den Push nicht auf. Schritt 4 (SQL von Hand) und Schritt 5 (Aufräum-SQL nach dem ersten Lauf) bleiben danach.

pushfähig: ja
