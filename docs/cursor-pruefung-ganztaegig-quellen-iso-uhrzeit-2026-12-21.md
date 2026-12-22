# Cursor-Prüfung: „ganztägig“ aus den Scrapern (D27) und ISO-Uhrzeit (D28)

Geprüft am 21.12.2026 auf `claude/fork-scraper-6874a2`, Commit `2591dea`. Der Commit liegt auf dem Hauptbranch. Gegenstand sind D27 und D28 in `docs/plan-ausstellungen-2026-12-10.md`, Anhang D. Kein Code geändert. Die Prüfung ist nachträglich: der Push und der Deploy waren schon durch.

**Ergebnis:** zwei Befunde, Nr. 47 und Nr. 48, beide niedrig. pushfähig: ja.

## D27 Quellen

Vier Häuser setzen `ganztaegig = true`, und nur dann. Keines setzt `false`.

- Insel Hombroich liest Tribe `all_day` (`scraper/utils/wp_tribe.py:46–47`). Der Scraper übernimmt den Wert nur ohne Uhrzeit (`insel_hombroich.py:170–171`). Eine Uhrzeit `00:00` wird vorher zu `None` (`:146–147`), der Rohwert `ganztaegig` bleibt dann falsch, weil `all_day` nicht gesetzt ist. `00:00` wird also nicht zu „ganztägig“. Das entspricht D27.
- Oberschlesisches Landesmuseum: iCal mit reinem Datum hat keine Uhrzeit (`ical.py:38–41`). `termine_aus_ics` setzt `ganztaegig`, wenn die Uhrzeit fehlt (`:135–136`). Der Scraper übernimmt das nur ohne Uhrzeit (`oberschlesisches_landesmuseum.py:148–149`) und lässt `00:00` wieder weg (`:125–126`).
- The Craft Studio: Wix `allDay` setzt die Uhrzeit auf leer (`craft_studio.py:100`) und `ganztaegig` (`:124–125`).
- Robert Schumann Hochschule: `_uhrzeit` liefert bei „ganztägig“ keine Zeit (`rsh_hochschule.py:97–102`). Der Scraper setzt den Wert nur ohne Uhrzeit und nur wenn der Zeittext „ganztägig“ oder „ganztaegig“ enthält (`:200–201`).

EKŌ-Haus ist unverändert. Die Wochenend-Tipps nehmen einen ganztägigen Termin nur als Langläufer (`web/lib/ableitungen.ts:360`). Ein eintägiger Termin mit `ganztaegig = true` erscheint dort nicht zusätzlich. Die Anzeige nimmt eine vorhandene Uhrzeit vor dem Ja/Nein (`web/lib/datum.ts:94–97`).

## D27 Speichern

Neue Zeilen behalten `ganztaegig` nur als `true` und nur wenn die Spalte da ist (`database/client.py:704–706`). Bestehende Zeilen bekommen `true` nur, wenn der gespeicherte Wert `null` ist und die Spalte geladen wurde (`:141–148`, `:357`). Eine Wahl `true` oder `false` bleibt. Der Feldschutz streicht `ganztaegig`, wenn es in `redaktion_felder` steht (`:362–364`). Die Spaltenprobe läuft zu Beginn von `events_speichern` (`:675`). `_abgleich_spalten` lädt die Spalte nur nach dieser Probe (`:97`). `quellen_nachziehen` prüft die Spalte nicht; dort bleibt der gespeicherte Wert unangetastet, weil `_ganztaegig_update` ohne geladenes Feld nichts schreibt (`:146`).

Beim Zusammenführen im Lauf geht `true` nicht verloren (`pipeline/deduplication.py:546–547`).

Im Admin steht ein so gespeicherter Termin auf „ja“, weil die Spalte `true` ist. Die Website zeigt „ganztägig“, solange keine Uhrzeit und kein `uhrzeit_hinweis` davorstehen.

## D28 ISO-Uhrzeit

`iso_uhrzeit` nimmt die Uhrzeit aus `_ortszeit` (`scraper/utils/jsonld_events.py:124–130`). Kunsthalle, Filmmuseum und Stadtbüchereien rufen das vor dem alten Muster auf (`kunsthalle.py:121–123`, `filmmuseum.py:123–125`, `stadtbuechereien.py:124–126`). „2026-12-19T19:30“ liefert `19:30`. „2026-12-19T18:30:00Z“ liefert im Winter `19:30`. Ein Datum ohne Uhrzeit und ein deutscher Zeittext liefern über `iso_uhrzeit` nichts; der alte Parser bleibt zuständig (`tests/test_ganztaegig_quellen.py:103–112`).

Die drei Häuser lesen das Datum weiter mit `_datum_parsen` aus dem Rohtext (`kunsthalle.py:183`, `filmmuseum.py:187`, `stadtbuechereien.py:186`). `_ortszeit` rechnet bei einer Zone auch den Tag um (`jsonld_events.py:111–116`). Die Häuser übernehmen diesen Tag nicht. Das ist Befund Nr. 47.

## Tests

`tests/test_ganztaegig_quellen.py` hat 10 Tests: Tribe, iCal, Zusammenführen, Speichern, Redaktionswahl, ISO-Angaben und die drei Häuser. Zusammen mit `test_ganztaegig`, `test_bausteine` und `test_oberschlesisches_landesmuseum`: 30 Tests grün. Craft Studio und RSH haben in dieser Datei keinen eigenen Fall; der Code setzt den Wert wie oben beschrieben.

## Befunde

**Nr. 47, niedrig, ISO-Zeit mit Zone behält den Roh-Tag.** `_ortszeit('2026-12-19T23:30:00Z')` ergibt den 20.12. und `00:30`. `iso_uhrzeit` gibt nur `00:30` zurück (`jsonld_events.py:130`). Die Kunsthalle speichert dazu das Datum aus `_datum_parsen`, also den 19.12. (`kunsthalle.py:183`, `:187`). Dasselbe gilt für Filmmuseum und Stadtbüchereien. D28 sagt, Angaben mit Zone werden in Ortszeit umgerechnet. Derzeit liefert keines der drei Häuser solche Angaben. Vorschlag: im JSON-LD-Zweig Datum und Uhrzeit gemeinsam aus `_ortszeit` nehmen, wie `jsonld_events._termin` (`:134`).

**Nr. 48, niedrig, Plan 4.7 und Docstring widersprechen D27.** Abschnitt 4.7 sagt weiter „Die Pipeline schreibt die Spalte nie“ (`docs/plan-ausstellungen-2026-12-10.md:285`). `pipeline/ganztaegig.py:5` sagt dasselbe. D27 hebt das auf und steht nur in Anhang D (`:993`). Vorschlag: beide Stellen auf D27 umstellen: die Pipeline setzt `true`, wenn die Quelle den Termin ausdrücklich ganztägig nennt, und lässt eine Wahl der Redaktion stehen.

## pushfähig: ja
