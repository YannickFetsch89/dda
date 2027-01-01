# Cursor-Prüfung: Ausstellungen Häuser 2, Schritt 3 Insel Hombroich (29.12.2026)

Geprüft am 29.12.2026 auf `claude/fork-scraper-6874a2`, Commit `0404a45`. Grundlage: `docs/plan-ausstellungen-haeuser-2-2026-12-22.md`, E1, E5, Schritt 3, Befunde 4/5/8/9, Testliste und Anhang D D6–D7. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. `tests.test_insel_hombroich` und `tests.test_laufzeit_seite` liefen grün (41 Tests), die volle Python-Suite ebenfalls (1.575 Tests). Öffentlich gelesen: die Tribe-API `categories=20` ab 02.07.2026 (11 Seiten, 512 Einträge) und `categories=22,43` vom 29.12.2026 bis 28.04.2027. Das Speichern habe ich mit derselben FakeDb wie die Speichertests nachgestellt.

**Ergebnis:** ein Befund, niedrig. pushfähig: ja.

## Was hält

### Abfrage nur vollständig

`_ausstellungen_abrufen` fragt `categories=20`, `start_date` = übergebenes Datum, ohne `end_date`, höchstens 25 Seiten (`scraper/tier2/insel_hombroich.py:70–72`, `:269–275`). `seite_abrufen` wartet `WARTEZEIT` = 2 s (`:67`). Fehlt eine Seite, ist die Antwort kein JSON oder ist nach 25 Seiten noch eine Folgeseite da, liefert die Funktion None und warnt (`:277–292`). Schluss ist `total_pages` oder eine fehlende `next_rest_url` (`:288–289`). Die Live-API am 29.12. führt beides parallel: Seiten 1–10 mit `total_pages` 11 und Folgeseite, Seite 11 ohne `next_rest_url`, zusammen 512 Einträge. Das ist D6 und Befund 4.

### Laufzeit aus den Öffnungstagen

`_ausstellungen_aus_api` verwirft englische Einträge und fremde Orte (`:219`, `:225–227`). Vergangene Öffnungstage bleiben in der Gruppe; ein Filter `start < heute` fehlt (`:228–236`). Beginn ist das Eröffnungsdatum, sonst der früheste Öffnungstag, nie später als dieser Tag (`:245–246`). Ende ist der späteste Öffnungstag. `laufzeit_felder` und das E1-Fenster gelten erst für die fertige Zeile (`:247–248`, `scraper/utils/laufzeit.py:121–138`). `uhrzeit` ist None (`:254`). Das Bild gilt nur für `inselhombroich.de` (`:129–134`). `quelle_url` ist `/event/<slug>/` des frühesten Öffnungstags (`:237–238`, `:261`).

Die Live-Abfrage ergibt dieselben drei Zeilen wie D6: „Was Jetzt Ist – 30 Jahre Raketenstation Hombroich“ und „if the balloon went up …“ 06.09.2026–04.04.2027, „Wachhaus #24: Lillith Sachsenhauser“ 10.01.–28.02.2027, alle Raketenstation, ohne Uhrzeit, Bild auf `www.inselhombroich.de`. Wachhaus #23 endete am 27.12. und fällt weg. Die Skulpturenhalle bleibt draußen.

### Eröffnung

`_eroeffnung` entfernt U+00AD und nimmt nur „Eröffnung am“ oder „Eröffnung:“ mit Tag und Monat, Jahr optional (`:197–210`, `:76–78`). Ohne Jahr gilt das jüngste solche Datum, das nicht nach dem frühesten Öffnungstag liegt (`:207–208`). Live liefern die Beschreibungen unter anderem „Eröffnung: 6. September 2026“, „Eröffnung: 6. September“, „Eröffnung am 10. Januar, 16 Uhr“ und „Eröffnung am 19. April“; die Texte enthalten U+00AD. „Was Jetzt Ist“ nennt weiter „Eröffnung des Projektes …“, „Eröffnung von Wachhaus #22 …“ und „Eröffnung der Ausstellung …“; der Beginn bleibt der 06.09.2026. Das sind Befund 5, Befund 9 und D7.

### scrape()

Die Termine der Kategorien 22/43 laufen zuerst (`:322–326`). Die Ausstellungen folgen in einem eigenen `try`; None oder eine Ausnahme lassen die Termine stehen (`:330–337`). Der Test dazu bleibt grün.

### Speichern

Die drei Live-Laufzeiten haben je einen Slug, die `quelle_url` bleibt `/event/<slug>/`. Nachgestellt: eine gespeicherte Laufzeit mit Beginn 06.09. und dieselbe `quelle_url`, neuer Lauf mit Beginn 20.09. `laufzeit_derselben_seite` findet die Zeile (`database/client.py:466–490`, `:914–916`); der Beginn bleibt 06.09. (`:501–502`).

Die Live-Termine der Kategorien 22/43 sind vier Führungen „Führungen im Thomas Kling Archiv“ mit Uhrzeit 15:00. Ihre Adressen tragen das Datum (`/event/fuehrungen-im-thomas-kling-archiv-3-2/2027-01-10/`), die Laufzeiten nicht. Titel und Slugs überschneiden sich nicht. `laufzeit_und_termin` hält Laufzeit und Termin mit Uhrzeit auseinander (`pipeline/deduplication.py:393–402`, `database/client.py:214–231`). Nachgestellt am 10.01.2027: die Führung bleibt eine eigene Zeile, Wachhaus #24 wird eine neue Laufzeit, `fehler` 0.

### Tests

`AusstellungenTest` deckt die Hombroich-Fälle der Testliste: Laufzeit aus zwei Seiten, Beginn vor dem Lauftag, Eröffnung ohne Jahr, Gegenfall „Eröffnung des Projektes daylight“, fremder Ort, englische Fassung (`tests/test_insel_hombroich.py:96–103`, `:113–150`). Dazu kommen die Formen aus D7, der Beginn nie nach dem ersten Öffnungstag, die zwei Slugs von Wachhaus #22 und das Fenster (`:123–132`, `:139–159`). `AusstellungenAbrufTest` prüft die vollständige Abfrage ohne `end_date`, die fehlende mittlere Seite, kein JSON, die Grenze 25 und `scrape()` mit und ohne Ausstellungen (`:178–244`).

## Befunde

1. **niedrig** – D6 gruppiert nach Titel + Ort (`scraper/tier2/insel_hombroich.py:232–233`). Das ist für den Live-Stand tragfähig: der einzige Titel mit zwei Slugs ist Wachhaus #22, dieselbe Schau vom 06.09. bis 25.10.2026. Eine spätere Schau mit gleichem Titel und gleichem Ort wird mit der früheren zu einer Zeile, solange beide Öffnungstage in der Abfrage ab heute − 180 Tage liegen. Nachgestellt mit Wachhaus #24 und einem zweiten Slug ab Juni 2027: eine Laufzeit 10.01.–28.07.2027. Im Live-Fenster vom 29.12. gibt es keine solche Wiederauflage. Die Gruppierung je Slug aus Schritt 3 hätte zwei Zeilen ergeben; D6 hat sie wegen des Unique-Schlüssels verlassen.

## Urteil

Die Umsetzung trifft E1, E5, Schritt 3, die Befunde 4/5/8/9 und D6–D7 für die Schauen, die am 29.12. in der API stehen. Unvollständige Abfragen liefern keine Ausstellungen und lassen die Termine stehen. Der niedrige Befund hält den Push nicht auf.

pushfähig: ja
