# Cursor-Prüfung: d-live-Bilder und Schauspielhaus-Preis

Geprüft am 19.12.2026 auf `claude/fork-scraper-6874a2`, Commit `2860d10` („d-live-Bilder erneuern (webp) und Schauspielhaus-Preis „kostenlos“ nur aus der Vorstellung“). Diff gegen `claude/setup-project-structure-5QNOf`. Kein Code geändert, SQL nicht ausgeführt.

Der Branch enthält davor die bereits geprüften Ausstellungs-Commits. Gegenstand dieser Prüfung ist `2860d10`: `database/client.py`, `scraper/tier2/schauspielhaus.py`, die beiden SQL-Dateien, der Test und der Spielplan-Ausschnitt.

`python -m unittest tests.test_bild_und_preis_2026_12_19`: 9 Tests, OK.

**Ergebnis:** ein Befund, Schwere niedrig. pushfähig: ja.

## 1. Bildadresse der Hauptquelle

`_gleiche_hauptquelle` verlangt gleichen, nicht leeren `quelle_name` und gleiche `quelle_url` (`database/client.py:216–220`). Die Bildschleife ersetzt eine vorhandene Adresse, wenn die neue Lieferung eine andere Adresse mitbringt und diese Prüfung zutrifft (`:288–289`). Eine leere Lieferung löscht nichts (`:286–287`, Test `tests/test_bild_und_preis_2026_12_19.py:54–55`). Eine andere Quelle ersetzt ein vorhandenes Nicht-Rausgegangen-Bild über diesen Zweig nicht (`:284–289`, Test `:41–44`). Eine andere `quelle_url` derselben Quelle ebenfalls nicht (Test `:46–48`).

Die Zeile, die angereichert wird, kommt aus dem Abgleich Titel, Datum, Ort und Uhrzeit (`client.py:696–715`) oder aus den weiteren Schritten. `_gleiche_hauptquelle` vergleicht Titel und Datum nicht; der Abgleich hat die Zeile schon gewählt. Danach schreibt die Schleife die Bildadresse genau dieser Lieferung.

**Wechselnde Bildadressen.** d-live übernimmt `image` aus der API (`scraper/tier2/dlive.py:268`, `:288`). Die SQL-Datei beschreibt gleichen Pfad und gleichen Hash, nur die Endung wechselt (`database/dlive_bilder_webp_2026-12-19.sql:6–8`). In den Scrapern steht kein Zeitstempel und kein Cache-Parameter an der Bildadresse. Liefert dieselbe Hauptquelle später eine andere, noch gültige Adresse desselben Termins, gilt die neue. Das ist die Regel dieses Commits. Eine fremde Adresse eines anderen Termins kommt nur an die Zeile, wenn der Abgleich die Lieferung schon dieser Zeile zugeordnet hat.

**Dieselbe `quelle_url` für mehrere Termine.** Boston Club setzt für jeden Termin die Programmseite (`scraper/tier2/boston_club.py:37`, `:76`). Diese Adresse ist keine eigene Eventseite (`pipeline/deduplication.py:297–307`): Schritt 3 gleicht darüber nicht ab (`:324–334`). Schritt 1 trifft über Titel, Datum und Ort (`client.py:696–715`). Die Party-Termine tragen denselben Titel und unterscheiden sich im Datum (`boston_club.py:138`, `:148`). Die Lieferung eines Termins landet an der Zeile dieses Datums und bringt deren Bild mit. d-live nimmt die Detailadresse und nur ohne sie den Kalender (`dlive.py:263–265`). Zwei Hobbit-Vorstellungen haben verschiedene Adressen (`tests/fixtures/dhaus_tag_2026-12-23.html:20`, `:56`).

**Feldschutz.** Jeder Abgleich lädt `redaktion_felder` (`client.py:67–68`, `:701`, `:519`, `:551`, `:410`). Der Schutz streicht `bild_url` nach der Bildschleife (`:340–342`, Test `:50–52`). Eine Änderung im Admin trägt das Feld ein (`web/lib/admin/events.ts:183`).

**Eigene Fotos.** Der Admin erlaubt `https://` und einen Pfad ab `/` (`events.ts:100`). Beides wird beim Speichern geschützt. Ein Meldungsfoto an einem bestehenden Event ohne Bild setzt `bild_url` und trägt das Feld in `redaktion_felder` ein (`web/app/api/admin/meldungen/route.ts:312–317`). Ein neu angelegtes Meldungs-Event hat die Quelle „Event-Meldung“ (`:43`, `:167`) und Rang Haus (`pipeline/quellen_rang.py:140`). Ein Scraper hat einen anderen `quelle_name`, deshalb greift `_gleiche_hauptquelle` nicht. Der Quellenwechsel ersetzt das Bild nur, wenn der bisherige Rang schlechter als ein Haus ist (`client.py:309–310`).

**Lokale Bilder.** Die Website erkennt eigene Dateien unter `/ort-bilder/…` (`web/lib/bilder.ts:9–12`, `web/app/bild/event/[id]/route.ts:40–42`). Ein solcher Pfad, im Admin gesetzt, steht in `redaktion_felder` und bleibt. Die Pipeline schreibt keinen lokalen Event-Pfad. „Zurücksetzen“ leert `redaktion_felder` (`web/app/api/admin/events/[id]/route.ts:65`); danach darf die Hauptquelle wieder schreiben, so ist der Schalter gemeint.

Ein gutes, geschütztes Bild bleibt. Ein ungeschütztes Bild der Hauptquelle weicht der aktuellen Adresse derselben Quelle und desselben Termins.

## 2. Schauspielhaus-Preis

Mit erkennbarer Vorstellung zählt nur `.performance__priceinfotext` (`scraper/tier2/schauspielhaus.py:303–318`). `_vorstellung` nimmt die Klasse `performance` als ganzes Klassenwort (`:294–300`). `performance__title` ist ein anderes Wort, der Aufstieg endet am `div.performance`.

Im Ausschnitt vom 23.12. hat der Hobbit kein Preisfeld (`tests/fixtures/dhaus_tag_2026-12-23.html:27–32`, `:63–73`). `_preis_der_vorstellung` liefert dann `None` (`schauspielhaus.py:312–314`). „Freies Training“ steht im Text der Freestyle Session (`dhaus_tag_2026-12-23.html:100`), ihr Preisfeld heißt „Frei“ (`:110`). Der volle Feldtext „Frei“, „Eintritt frei“ oder „kostenlos“ wird `kostenlos` (`schauspielhaus.py:316–317`). Der Test prüft jede Hobbit-Zeile vor der Deduplizierung und die Freestyle Session danach (`tests/test_bild_und_preis_2026_12_19.py:75–80`). Ein leerer Preis wird später aufgefüllt (`client.py:293–295`); ein vorhandener Preis bleibt.

`_KOSTENLOS` trifft „kostenlos“, „Eintritt frei“, „Eintritt: frei“ und „Freier Eintritt“ (`schauspielhaus.py:271–272`, `:291`). „Freies Training“ und „Freitag, freigegeben“ ergeben keinen Preis (Test `:83–84`). Das „ab“ im Preis kommt nur noch aus dem Treffer direkt vor der Zahl (`:283–286`, Test `:88–89`).

Die Monatseite wird über Container gelesen (`schauspielhaus.py:716–730`). Der Selektor `[class*='performance']` steht in Strategie 1 (`:603`). Strategie 3, die Listeneinträge, läuft erst, wenn die Selektoren davor leer bleiben (`:598–618`, `:632–643`). Diese Einträge gehen durch `_event_aus_container` und damit durch `_preis_der_vorstellung` (`:535`). Die Link-Auswertung in `_events_aus_links_extrahieren` läuft nur, wenn gar kein Container gefunden wurde (`:718–724`), und auf der Übersichtsseite nur, wenn JSON-LD und Container nichts liefern (`:1160–1176`). Dort bleibt der Preis beim Umgebungstext (`:850`). Der Text ist das Elternelement des einen Links (`:819–821`). Ohne nacktes „frei“ setzt dieser Weg „kostenlos“ nur noch bei einer eindeutigen Angabe. Als letzter Rückfall bleibt er sinnvoll.

Echte Gratis-Termine mit dem Feld „Frei“ bleiben kostenlos. Der Preis einer anderen Vorstellung desselben Tages kommt nicht mehr in den Hobbit.

## 3. Die beiden SQL-Dateien

Beide Dateien sind PostgreSQL, Teil 1 liest nur, Teil 2 ändert, der Kontrollblock endet mit `ok` oder einer Zeilenzahl. `redaktion_felder` ist `TEXT[]` (`database/admin_events_2026-11-23.sql:18`). `'bild_url' = ANY (COALESCE(redaktion_felder, '{}'))` passt dazu.

**d-live** (`database/dlive_bilder_webp_2026-12-19.sql`). Auswahl: `quelle_name = 'd-live'`, `datum >= CURRENT_DATE`, Adresse `https://www.d-live.de/fileadmin/_processed_/…/csm_….jpg|jpeg|png`, Feld nicht geschützt (`:22–24`, `:29–31`). `regexp_replace` mit Flag `i` setzt die Endung auf `.webp` (`:28`). Nach der Umstellung trifft das Muster nicht mehr; ein zweiter Lauf ändert nichts. Die Kontrolle wiederholt dieselbe Auswahl (`:37–40`). Geschützte Zeilen bleiben stehen und zählen in der Kontrolle nicht mit. Vergangene Termine bleiben unverändert. Der Kopf sagt, dass die Datei vor dem Deploy laufen darf (`:2`), und dass der Bild-Proxy die Adresse bis zu einem Tag hält (`:12–13`, `web/app/bild/event/[id]/route.ts:33`). Die Datei nennt 201 von 202 kommenden Terminen, deren API genau die `.webp`-Fassung derselben Adresse nennt (`:8–9`). Die eine abweichende Adresse holt der Lauf nach dem Deploy über die neue Bildregel.

**Schauspielhaus** (`database/schauspielhaus_preis_kostenlos_2026-12-19.sql`). Auswahl: `quelle_name = 'Düsseldorfer Schauspielhaus'` (gleich `QUELLE_NAME` in `schauspielhaus.py:34`), `preis = 'kostenlos'`, kommende Termine, Preis nicht geschützt (`:17–19`, `:24–26`). Teil 2 setzt `preis` auf `NULL`. Ein zweiter Lauf direkt danach findet nichts. Der Kopf verlangt den Lauf nach dem Deploy (`:3–4`), weil ein leerer Preis sonst wieder mit dem alten „kostenlos“ gefüllt wird (`client.py:293–295`). `uhrzeit::text` in Teil 1 ist für die Anzeige (`:16`).

## Befund

**39 – niedrig.** Die Kontrolle der Schauspielhaus-Datei gilt nur direkt nach Teil 2. Sie erwartet null ungeschützte kommende Zeilen mit `preis = 'kostenlos'` (`database/schauspielhaus_preis_kostenlos_2026-12-19.sql:29–34`). Der nächste Lauf setzt „kostenlos“ wieder, sobald das Preisfeld „Frei“ sagt (`schauspielhaus.py:316–317`). Danach meldet dieselbe Kontrolle diese echten Gratis-Termine, und ein erneutes Teil 2 leert sie wieder, bis der folgende Lauf sie füllt. Vorschlag: in den Kopf schreiben, dass die Kontrolle unmittelbar nach Teil 2 gilt und Teil 2 nach dem nächsten Lauf nicht wiederholt wird. Am Code und an der Auswahl ändert das nichts.

## Nicht beanstandet

Die Bildregel, der Feldschutz, die Preislesung der Vorstellung und beide SQL-Dateien tragen den Zweck des Commits. Die Tests dazu sind grün.

pushfähig: ja
