# Cursor-Prüfung: Ausstellungen Häuser 2, Schritt 2 Goethe-Museum (29.12.2026)

Geprüft am 29.12.2026 auf `claude/fork-scraper-6874a2`, Commit `e733410`. Grundlage: `docs/plan-ausstellungen-haeuser-2-2026-12-22.md`, E1, E2, E3, E5, Schritt 2, Testliste und Anhang D D4–D5. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. `tests.test_goethe_museum` und `tests.test_laufzeit_seite` liefen grün (26 Tests), die volle Python-Suite ebenfalls (1.558 Tests). Öffentlich gelesen: der Veranstaltungskalender, die beiden Ausstellungs-Detailseiten und die Visit-Seite „Ruth Weber: Souvenir - Objekte zu Goethe“. Den Speicherweg habe ich mit derselben FakeDb wie die Speichertests nachgestellt.

**Ergebnis:** ein Befund, niedrig. pushfähig: ja.

## Was hält

### Zeitraum wird Laufzeit

`_termin_aus_zeile` liest Beginn aus `.date-display-start` und Ende aus `.date-display-end` (`scraper/tier2/goethe_museum.py:83–88`). Ein Ende an einem anderen Tag wird `datum_bis`; die Zeile setzt `ende_offen` False und `uhrzeit` None, auch wenn der Beginn „19:00 Uhr“ nennt (`:89`, `:116–118`). Das trifft E1. Titel und Link bleiben wie bisher (`:91`, `:98–99`). Ein eintägiger Eintrag behält seine Uhrzeit.

`_im_fenster` lässt einen Termin nur mit heute ≤ datum ≤ Fensterende durch. Eine Laufzeit bleibt, wenn der Beginn ≤ Fensterende ist und `laufzeit_felder` das Ende nicht vor heute verwirft (`:122–127`, `scraper/utils/laufzeit.py:121–138`). Ein Beginn vor heute bleibt damit erhalten.

Die Live-Liste am 29.12. liefert dieselben sechs Zeilen wie die Fixture: „Sonderausstellung "Aus dem Schatten"“ 03.06.2026–30.04.2027 und Ruth Weber 13.12.2026–07.02.2027, beide ohne Uhrzeit, dazu vier Termine mit Uhrzeit, darunter die Führungen am 23.01. 15:00 und 31.01. 12:00. Das ist D4.

### Bild von der Detailseite

`_og_bild` nimmt `og:image` nur, wenn die Adresse mit `https://www.goethe-museum.de/` beginnt (`:130–134`). Eine fremde Adresse und eine fehlende Seite ergeben None. `scrape()` holt die Detailseite nur für Laufzeiten mit eigener Adresse, höchstens `MAX_DETAIL` = 5, jeweils mit `CRAWL_DELAY_S` = 10 (`:47–49`, `:189–191`). `seite_abrufen` gibt bei einem Fehler None zurück; `_og_bild(None)` lässt die Zeile ohne Bild. Eine Ausnahme beim Bild bricht die übrigen Events nicht ab (`:192–193`). Termine lösen keine Detailanfrage aus. Die Live-Detailseiten liefern dieselben `og:image`-Adressen wie die Fixtures, beide auf `www.goethe-museum.de`.

### E3 und D5: Visit-Zeile beim Speichern

Die Visit-Seite führt am 29.12. Titel „Ruth Weber: Souvenir - Objekte zu Goethe“, `firstDate` 13.12.2026, `lastDate` 07.02.2027 und Ort „Goethe-Museum/Schloss Jägerhof“. Die Hauszeile beginnt am selben Tag, heißt länger und hat den Ort „Goethe-Museum“. `_titel_passt` und `_ort_passt` sind wahr; `aehnliches_event` ebenfalls, weil der Beginn gleich ist und beide Zeilen ohne Uhrzeit sind (`pipeline/deduplication.py:289–301`).

Im Lauf macht `deduplizieren` daraus eine Zeile. Visit steht vor dem Haus (`main.py:135`, `:173`); der bessere Rang setzt die Hausquelle (`pipeline/deduplication.py:679–687`, `pipeline/quellen_rang.py:85`). `main.py` dedupliziert die gesammelte Liste und speichert danach (`:294–311`).

Schritt 1 findet die gespeicherte Visit-Zeile nicht: Titel und Ort unterscheiden sich (`database/client.py:837–843`). Die Slugs unterscheiden sich ebenfalls (`ruth-weber-souvenir-objekte-zu-goethe-goethe-museum-schloss-jae-2026-12-13` gegen `ruth-weber-souvenir-erinnern-finden-erfinden-objekte-zu-goet-goethe-museum-2026-12-13`). `bester_treffer` trifft die Visit-Zeile im Tagesbestand (`:887–896`, `pipeline/deduplication.py:550–562`). Der Rang HAUS wechselt Quelle und Link; Slug, Titel und Ort der gespeicherten Zeile bleiben (`client.py:331–340`, `:759`).

Nachgestellt mit der FakeDb, Spalte `ende_offen` vorhanden, Tagesbestand nicht abgeschaltet:

- Gespeicherte Visit-Zeile, danach die Hauszeile: eine Zeile, Quelle Goethe-Museum, Slug unverändert, `fehler` 0. Ein zweiter Lauf derselben Hauszeile legt keine weitere Zeile an.
- Derselbe Weg nach `deduplizieren` von Visit- und Hauszeile: wieder eine Zeile, dieselbe Übernahme.
- Der Unique-Schlüssel `(titel, datum, ort, uhrzeit)` und der eindeutige Slug (`database/schema.sql:39`, `:79`) werden nicht berührt, weil keine zweite Zeile entsteht. Titel und Ort der gespeicherten Zeile bleiben die der Visit-Zeile, der Schlüssel bleibt derselbe.

Eine E3-SQL für Goethe ist danach nicht nötig. Das ist D5.

### Führungen bleiben Termine

Die Führungen sind eintägig und haben eine Uhrzeit. `laufzeit_und_termin` hält Laufzeit und Termin mit Uhrzeit auseinander (`pipeline/deduplication.py:393–402`); `bester_treffer` nimmt eine solche Paarung nicht (`:556–558`). Beim Speichern gilt dieselbe Trennung (`client.py:214–231`, `:857`). Die Führungen liegen am 23.01. und 31.01., die Laufzeit beginnt am 13.12.; der Tagesbestand ist je Tag (`:510–518`).

Nachgestellt: nach der Übernahme der Visit-Zeile speichert der Lauf die beiden Führungen als eigene Termine. Die Laufzeit bleibt eine Zeile ohne Uhrzeit. Eine Führung mit Uhrzeit am Beginn-Tag 13.12. bleibt neben der Laufzeit eine zweite Zeile.

D5 nennt außerdem eine gespeicherte Führung am 31.01. mit dem Visit-Titel. `_titel_passt` ist für den Haus-Führungstitel und diesen Visit-Titel wahr, weil der kürzere Kern im längeren steckt. Das betrifft den Abgleich der Führung mit ihrer eigenen Tageszeile, nicht die Laufzeit am 13.12. Die Prüfung hat den Bestand nicht gelesen.

### Tests

`GoetheMuseumTest` trennt die Laufzeiten der alten November-Fixture von den Terminen (`tests/test_goethe_museum.py:17–19`). Die vier Termine, Pflichtfelder und das leere Terminfenster ab 14.12. bleiben geprüft (`:22–46`). Die zwei Zeiträume der alten Fixture zählen jetzt als Laufzeiten (`:23`).

`AusstellungenTest` deckt die Goethe-Fälle der Testliste: Spanne mit „19:00 Uhr“ wird Laufzeit ohne Uhrzeit, Beginn 03.06. bleibt, die Führung bleibt Termin, Hauszeile und Visit-Laufzeit werden in `deduplizieren` eine Zeile (`:66–81`, `:97–107`). Dazu kommen das E1-Fenster und `_og_bild` (`:83–95`). `ScrapeTest` prüft das Bild der erreichbaren Detailseite, die fehlende Detailseite ohne Bild, drei Abrufe und kein Bild an Terminen (`:110–134`).

## Befunde

1. **niedrig** – Die Übernahme der gespeicherten Visit-Zeile ist im Code und in der Nachstellung mit der FakeDb tragfähig, der neue Test prüft aber nur `deduplizieren` (`tests/test_goethe_museum.py:97–107`). Die Testliste verlangt genau diesen Lauf-Abgleich. Der Speicherweg mit `bester_treffer` und Rang HAUS bleibt ohne eigenen Test.

## Urteil

Die Umsetzung trifft E1, E2, E5, Schritt 2 und D4–D5. Die Hauszeile übernimmt die Visit-Zeile beim Speichern, ohne zweite Zeile und ohne Konflikt mit dem Unique-Schlüssel. Die Führungen bleiben Termine. Der niedrige Befund hält den Push nicht auf.

pushfähig: ja
