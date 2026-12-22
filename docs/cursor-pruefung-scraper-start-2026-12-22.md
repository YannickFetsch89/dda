# Cursor-Prüfung: Handstart des Scraper-Laufs

Geprüft am 22.12.2026 auf dem Hauptbranch `claude/setup-project-structure-5QNOf`, Stand `cc7bd6f` (live). Kein Code geändert, kein Lauf gestartet. Die Datenbank wurde nicht abgefragt. Die genannten Ausstellungsdaten stammen aus dem Plan, dem Handoff und der Fixture `tests/fixtures/visitduesseldorf_ausstellungen_2026-12-18.json`.

**Ergebnis:** keine Befunde. startbereit: ja.

Offen bleiben die schon bekannten Punkte Nr. 58 und Nr. 60. Die räumt die geplante SQL nach dem Lauf, nicht der Lauf selbst.

## 1. Workflow

Ein manueller Start setzt `laufen=true` und beendet den Job `rhythmus` sofort (`.github/workflows/scrape.yml:38–39`). Der Job `pipeline` läuft nur bei diesem Wert (`:74–75`). `python main.py --jetzt` umgeht den Drei-Tage-Takt in `main.py` (`main.py:473`, `:479–480`).

Der letzte echte Pipeline-Lauf war am 20.12.2026, Job `pipeline` von 10:14 bis 13:18 UTC (Lauf 50612029119). Am 21.12. lief nur `rhythmus`, `pipeline` wurde übersprungen (Lauf 50795482304). Am 22.12. steht in der Lauf-Liste noch kein Anstoß; der Cron ist `17 4 * * *` (`scrape.yml:11`), GitHub verzögert solche Anstöße oft (`:7–8`).

`rhythmus` zählt Kalendertage UTC vom `started_at` des letzten Pipeline-Jobs mit success, failure oder timed_out. Übersprungene Jobs zählen nicht (`scrape.yml:41–49`, `:64–70`). Ein Handstart am 22.12. setzt diesen Zeitpunkt auf den 22.12. Der Anstoß am 23.12. hat dann Abstand 1 und lässt `pipeline` aus. Der nächste geplante Lauf ist der 25.12. (Abstand 3). Zwei Pipeline-Läufe kurz hintereinander entstehen dadurch nicht.

Kommt der verzögerte Anstoß vom 22.12. noch, während der Handlauf läuft, stellt `concurrency` ihn hinten an und bricht den laufenden Job nicht ab (`scrape.yml:15–17`). Danach sieht der wartende Lauf den Pipeline-Start vom 22.12. und überspringt. Startet der verzögerte Anstoß vor dem Handstart, ist der Abstand zum 20.12. erst 2 Tage; auch dann wird übersprungen.

Der Zwischenspeicher `data/visitduesseldorf` wird über `restore-keys: vd-fuehrungen-` geholt und unter einem Schlüssel je `run_id` gesichert (`scrape.yml:90–95`). Der Lauf vom 20.12. hat den Cache geschrieben (Post-Schritt erfolgreich) und 331 Seiten im Speicher gemeldet. `cancel-in-progress: false` verhindert, dass ein zweiter Anstoß den laufenden Cache-Schreibvorgang abbricht.

Das Limit ist 240 Minuten (`scrape.yml:82`). Der Pipeline-Schritt am 20.12. dauerte von 10:15 bis 13:18 UTC, rund 183 Minuten. Der Handlauf vom 17.12. dauerte rund 203 Minuten. D29 lädt höchstens 30 Seiten vorweg (`scraper/tier1/visitduesseldorf_fuehrungen.py:374`, `:432`), laut Plan etwa 2 Minuten. Der Abstand zum Limit bleibt. Reißt das Limit trotzdem, zählt der fehlgeschlagene Pipeline-Job als letzter Lauf; ein sofortiger zweiter Start wäre dann ein neuer Handstart, der geplante Takt bliebe drei Tage weg.

## 2. D29 und die 19 Seiten

`seiten_laden` baut die Nachlade-Liste aus dem Zwischenspeicher: zuerst Ausstellungen ohne `firstDate`, dann Seiten ohne Termine (`visitduesseldorf_fuehrungen.py:408–411`). Bis zu 30 dieser Seiten lädt es vor den geänderten Seiten (`:432`, `NACHLADEN_VORRANG = 30` in `:374`). 19 liegt unter 30. Eine nachgeladene Seite übernimmt den `lastmod` und wird in derselben Runde nicht noch einmal geladen (`:426–427`, `:437–438`). Schlägt der Abruf fehl, bleibt der alte Stand, der nächste Lauf versucht es erneut (`:424–425`).

Das Log vom 20.12. sagt: „VisitDüsseldorf: 0 von 19 Seiten nachgeladen“ und „200 Seiten neu geladen, 331 im Zwischenspeicher“. Damals fehlte der Vorrang. In diesem Lauf muss dieselbe Zeile „19 von 19“ zeigen, sofern der Cache vom 20.12. wiederhergestellt wird und alle 19 Abrufe lesbares JSON liefern. Die Zeile zählt nur Seiten, deren neuer Rohstand weder `ausstellung_ohne_spanne` noch `ohne_termine_gelesen` ist (`:468–472`).

Ohne wiederhergestellten Cache ist die Nachlade-Liste leer, weil sie nur Cache-Einträge kennt (`:408–411`, leerer Cache in `:101–109`). Dann gelten alle Sitemap-Seiten als neu, das Kontingent 200 lädt die neuesten `lastmod` zuerst (`:435–443`), und die 19 sind nicht sicher dabei. Der Schritt „Zwischenspeicher Visit-Düsseldorf-Führungen“ muss den Cache treffen. Das steht im Job-Log, bevor die Pipeline läuft.

`visitduesseldorf.scrape` ruft dasselbe `seiten_laden` (`scraper/tier1/visitduesseldorf.py:249`). Der Führungs-Scraper danach nutzt den schon geladenen Stand (`visitduesseldorf_fuehrungen.py:376–377`).

## 3. Speicherpfad der Laufzeit-Zeile

`ist_ausstellung_mit_laufzeit` verlangt Beginn vor Ende, Kategorie Ausstellung und wiederkehrende Öffnungsregeln (`visitduesseldorf.py:95–106`). `_ausstellung_events` setzt `datum` auf `firstDate`, `datum_bis` auf `lastDate`, `uhrzeit` auf `None` und `uhrzeit_hinweis` auf die Öffnungszeiten (`:155–167`). Liegt `lastDate` vor heute, entsteht keine Zeile (`:162–163`). Liegt nur der Beginn vor heute, bleibt er stehen (`:157–158`, `:165–167`).

Weder `main.py` noch der Gebietsfilter verwerfen ein Datum vor heute. `main.py` reicht die Scraper-Liste an `gebiet_filtern` und `events_speichern` (`main.py:276–278`, `:309–311`). `gebiet_filtern` prüft Ort und Adresse, nicht das Datum (`pipeline/gebiet.py`).

### a) Porzellan, Beginn auf einer Tageszeile

Die Fixture nennt `firstDate` 03.12.2026, 12:00 (`tests/fixtures/visitduesseldorf_ausstellungen_2026-12-18.json:194–197`). Die neue Zeile hat dasselbe Datum, keine Uhrzeit, dieselbe Visit-Seite.

`events_speichern` sucht zuerst Titel, Datum und Ort (`database/client.py:724–741`). Fehlt die neue Uhrzeit, passt eine gespeicherte Uhrzeit. `_laufzeit_und_termin` hält die gespeicherte Eintageszeile und die neue Laufzeit derselben Quellseite nicht auseinander (`:208–223`). Danach setzt `_laufzeit_update` `datum_bis` und `ende_offen`, und es löscht die Uhrzeit, weil die neue Zeile keine hat (`:161–181`). `uhrzeit_hinweis` wird ergänzt, wenn das Feld leer ist (`:49`, `:299–316`). Dieselbe Quelle darf das (`:166–167`). Ergebnis: die Tageszeile vom 03.12. wird zur Laufzeit, ohne Uhrzeit, mit Hinweis.

Findet Schritt 1 die Zeile nicht, etwa weil der Ort anders geschrieben ist, prüft `_slug_pruefen` den Slug aus Titel, Ort und Datum (`:552–600`, `pipeline/slug_generator.py:102–108`). Der Ähnlichkeitsabgleich lädt den Bestand genau dieses Datums, auch wenn es vor heute liegt (`database/client.py:426–433`, `:776`).

### b) Bierbrauer, Beginn ohne Zeile

`firstDate` 01.10.2026 liegt in der Vergangenheit (Fixture, `:50` in `tests/test_visit_ausstellungen.py`). Gibt es an diesem Tag keine Zeile mit gleichem Titel und Ort, legt `events_speichern` eine neue Zeile an (`database/client.py:794–801`). Der Beginn vor heute wird dabei nicht verworfen.

### c) Zweite Laufzeit-Zeile

Eine zweite Zeile derselben Seite entsteht, wenn weder Titel+Datum+Ort noch Slug noch Ähnlichkeit die alte Zeile treffen. Dann bleiben zwei sichtbare Laufzeiten derselben Visit-URL. Die Tageszeilen-SQL nimmt eine Seite nur, wenn genau eine Laufzeit-Zeile diese URL in `quellen` hat (`database/ausstellungen_visit_tageszeilen_2026-12-18.sql:32–33`, `:67–68`). Bei zwei Treffern bleibt die Seite unberührt.

Zwei Visit-Seiten mit verschiedenem Titel, etwa Titanic und „I, etcetera“, sind zwei URLs und zwei Ausstellungen. Das ist keine Dublette derselben Seite. `events_aus_cache` liefert je Seite eine Laufzeit (`visitduesseldorf.py:216–217`).

Im Lauf trennt `deduplizieren` Laufzeit und Termin mit Uhrzeit (`pipeline/deduplication.py:356–365`, `:664–667`). Die alten Tageszeilen stehen nur in der Datenbank, nicht in der Scraper-Liste dieses Laufs. Der Scraper liefert für diese Seiten keine neuen Tageszeilen mehr (`visitduesseldorf.py:216–218`).

### d) Unterkategorie, Beschreibung, Bild

Wird die Tageszeile zur Laufzeit, bleiben Beschreibung, Bild und Unterkategorie stehen, soweit die Anreicherung nur leere Felder füllt (`database/client.py:299–316`). Die Unterkategorie steht nicht in `_ANREICHERBARE_FELDER` (`:40–50`) und wird nicht neu gesetzt. `nachtragen` lädt nur Zeilen ohne Unterkategorie (`pipeline/unterkategorien.py:166`). Eine geerbte Unterkategorie „film“ oder „keine“ bleibt. `/ausstellungen` nimmt eine Kultur-Laufzeit nicht, wenn die Unterkategorie in `BUEHNE_UNTERKATEGORIEN` liegt (`web/lib/landing-listen.ts:46–49`, `web/lib/datum.ts:89`). Das ist der bekannte Punkt Nr. 60.

„ganztägig“ zeigt die Karte nicht, sobald `uhrzeit_hinweis` gesetzt ist (`web/lib/datum.ts:117–118`). `ganztaegigAutomatisch` schließt Musik und Kultur mit Bühnen-Unterkategorie aus (`:95–98`). Eine geerbte Unterkategorie „film“ verhindert das automatische „ganztägig“, auch wenn der Hinweis fehlte. Der Scraper setzt den Hinweis immer, notfalls auf „Öffnungszeiten auf der Seite des Hauses“ (`visitduesseldorf.py:135–152`).

Eine neu angelegte Zeile (Bierbrauer) hat noch keine Unterkategorie. `nachtragen` sieht sie über `laeuft_noch_filter` (`pipeline/unterkategorien.py:170`). Der Laufzeit-Hinweis im Prompt gilt nur bei Kultur (`:87–90`).

## 4. D33 und der Titelvergleich

`spannen_treffer` nimmt nur Rausgegangen-Kopien. Die Laufzeit muss ohne Uhrzeit sein, Rang höchstens Portal, Titel normalisiert gleich, Tag in der Spanne, dasselbe Haus, genau eine passende Spanne (`pipeline/deduplication.py:376–398`). Portal sind VisitDüsseldorf, Kulturportal, Meetup und Resident Advisor; Ticketmaster ist Ticketverkauf und liegt darunter (`pipeline/quellen_rang.py:29–32`, `:42–48`). Sammelquellen und Rausgegangen selbst fallen raus (`rang(k) > PORTAL`, `:391`).

Im Lauf greift das nur für Rausgegangen, und Rausgegangen steht in `QUELLEN` zuletzt (`pipeline/deduplication.py:657–658`). Beim Speichern derselbe Rückfall (`database/client.py:784–791`). Die Uhrzeit der Kopie kommt nicht an die Laufzeit (`:817–818`).

Ein Markt oder Festival wird nur getroffen, wenn eine Rausgegangen-Zeile denselben normalisierten Titel trägt, am selben Haus liegt und der Tag in genau einer Laufzeit ohne Uhrzeit liegt. `_titel_passt` und `_ORTS_WOERTER` gelten hier nicht; der Vergleich ist `titel_norm` (`pipeline/deduplication.py:380`, `:392`). Die Ortswort-Liste steht in `:130–132` und speist `_titel_teile` (`:135–139`). Sie wirkt auf Dubletten und die Adress-Ergänzung, nicht auf `spannen_treffer`.

Eine falsche Zusammenführung in diesem Lauf bräuchte diese enge Gleichheit. Märkte ohne gleichen Titel und ohne dasselbe Haus bleiben getrennt. Mehrere passende Spannen ergeben keinen Treffer (`:398`).

## 5. Pipeline nach dem Speichern

Die Kategorisierung lädt zuerst `status = neu` ohne Beschreibung ab heute, höchstens 600 (`pipeline/categorizer.py:226–237`, `main.py:125`, `:382`). Danach kommen laufende Zeilen mit Beginn vor heute und `datum_bis` ab heute, im selben Kontingent (`categorizer.py:246–268`). Eine neue Bierbrauer-Zeile wird gesehen, aber erst nach den Terminen ab heute. Ist das Kontingent schon voll, bleibt sie bis zum nächsten Lauf ohne Kategorie. Das ist eine Verzögerung, kein Verwerfen.

Unterkategorien, Beschreibungen der Veranstalter, Adress-Ergänzung und die Ort-Vorschläge nutzen `laeuft_noch_filter` (`pipeline/unterkategorien.py:170`, `pipeline/beschreibung_quellen.py:630`, `pipeline/adressen_ergaenzen.py:410`, `pipeline/vorschlaege.py:272`). Die Bekanntheit lädt `datum` ab heute oder `datum_bis` ab heute (`pipeline/bekanntheit.py:209`). Club-Scores in Schritt 3c brauchen keine KI (`main.py:423–428`).

Zusätzliche KI-Kosten entstehen für neu angelegte Laufzeit-Zeilen: einmal Kategorie und Beschreibung, einmal Unterkategorie, dazu der Veranstaltertext. Umgestellte Tageszeilen haben Beschreibung und Unterkategorie schon. Die alten Tageszeilen bleiben bis zur SQL sichtbar und werden nicht erneut kategorisiert, solange ihre Beschreibung steht. Das Kontingent 600 und die Zeitbudgets begrenzen den Lauf (`main.py:382`, `:417–419`).

## 6. Website vor der Tageszeilen-SQL

Der Pool lädt alles mit `datum` ab heute oder `datum_bis` ab heute (`web/lib/daten.ts:163`). Die Laufzeit-Zeile und die noch sichtbaren Tageszeilen stehen beide im Pool.

`/ausstellungen` zeigt nur `istAusstellung`, also Zeilen mit `datum_bis` (`web/lib/landing-listen.ts:46–49`, `:57–59`). Die Tageszeilen haben kein `datum_bis` und erscheinen dort nicht. Fehlt die Laufzeit auf der Liste, liegt das an Nr. 60, nicht an einer Doppelung.

Tageslisten ohne Langläufer zeigen einen Langläufer nur am Starttag (`web/lib/datum.ts:277–278`). Liegt der Start vor heute, steht die Laufzeit heute nicht in der Tagesliste. Die Tageszeile des heutigen Öffnungstags steht dort weiter, bis die SQL sie ausblendet.

Startseite, Wochenend-Tipps und Social-Auswahl laden mit Langläufern (`web/lib/ableitungen.ts:353`, `:802`, `web/lib/social/auswahl.ts:175`). Dort kann die Laufzeit neben der Tageszeile desselben Tages stehen. Die Wochenend-Tipps nehmen Termine mit Uhrzeit zuerst; ein ganztägiger Langläufer kommt nur auf einen freien Platz (`ableitungen.ts:354–362`).

Das ist der im Plan beschriebene Zwischenstand: die SQL läuft nach dem ersten Lauf mit Schritt 5 (`docs/plan-ausstellungen-2026-12-10.md:397–403`). Vertretbar ist er bis zur SQL am selben Tag, nach der Log-Prüfung. Über Nacht blieben die Tageszeilen in den Tageslisten und die Laufzeit daneben in den Ansichten mit Langläufern.

## 7. Tageszeilen-SQL

Die SQL nimmt sichtbare Laufzeiten mit `datum_bis` nach `datum`, ohne Uhrzeit, Ende ab heute, VisitDüsseldorf in `quellen` (`database/ausstellungen_visit_tageszeilen_2026-12-18.sql:25–30`, `:60–65`). Je URL genau eine solche Zeile (`:32–33`). Tageszeilen derselben `quelle_url`, ohne `datum_bis`, Tag in der Laufzeit, werden ausgeblendet, wenn die Uhrzeit fehlt oder einem Öffnungsbeginn aus dem Hinweis entspricht (`:41–48`, `:76–85`). Der Hinweis „Di–Fr 11–18 Uhr“ liefert den Beginn 11; die gespeicherte Uhrzeit 11:00 wird zu `11` (`:44–47`).

Übrig bleiben:

- Seiten mit mehr als drei Öffnungsregeln oder einem Hinweis über 60 Zeichen. Der Scraper setzt dann „Öffnungszeiten auf der Seite des Hauses“ (`visitduesseldorf.py:141–152`). Die SQL findet darin keine Beginn-Zeit. Tageszeilen mit Uhrzeit bleiben. Das ist Nr. 58.
- Einzeltermine mit eigener Uhrzeit, die kein Öffnungsbeginn ist, etwa eine Vernissage. Die sollen bleiben (`sql:17–18`).
- Tageszeilen anderer Quellen. Die SQL filtert `quelle_name = VisitDüsseldorf` (`:48`, `:79`). Ebenfalls Nr. 58.
- Seiten ohne eindeutige Laufzeit-Zeile, siehe 3c.
- Laufzeiten, deren `quellen` die Visit-URL nicht enthalten. Die Anreicherung vereinigt die Quellenliste (`database/client.py:349–353`); die umgestellte Visit-Zeile behält ihre URL.

Welche der genannten Ausstellungen mehr als drei Regeln haben, steht erst nach dem Lauf im Feld `uhrzeit_hinweis`. Teil 1 der SQL zeigt das vor dem Schreiben (`sql:5–6`, `:51–57`).

## 8. Was nach dem Start noch geht

Ohne zweiten Lauf korrigierbar: Tageszeilen per SQL, Unterkategorie per SQL (Nr. 60), ein Fehltreffer der Sensibel-Prüfung an der einen Laufzeit-Zeile (Plan 4.6).

Nur mit einem weiteren Lauf oder von Hand: eine Seite, deren Nachladen fehlschlug, bleibt ohne `firstDate` im Cache. Eine zweite Laufzeit-Zeile derselben URL verhindert die SQL, bis eine der beiden Zeilen weg ist. Ein abgebrochener Lauf kann einen Teil der Zeilen schon geschrieben haben; der Cache wird erst am Ende des Jobs gesichert (`scrape.yml:90–95`). Dann den Cache-Stand und die Laufzeit-Zeilen prüfen, bevor die SQL läuft.

Vor der SQL im Log prüfen: Cache wiederhergestellt, „19 von 19 Seiten nachgeladen“ oder eine kleinere Zahl mit Grund, „Ausstellungs-Zeilen mit Laufzeit“, und in der Datenbank `datum_bis` bei den genannten Titeln. Die SQL nicht starten, solange diese Zeilen fehlen (`sql:3–4`).

Der Handstart am 22.12. lässt den geplanten Lauf am 23.12. aus. Das ist die Folge des Drei-Tage-Abstands, kein zweiter Lauf.

**startbereit: ja**
