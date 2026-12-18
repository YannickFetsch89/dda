# Cursor-Prüfung: Ausstellungen, Schritt 3

Geprüft am 18.12.2026 auf `claude/fork-scraper-6874a2`, Commit `6f11982`, Diff gegen `claude/setup-project-structure-5QNOf` (Schritt 3 isoliert gegen `79f7769`). Plan `docs/plan-ausstellungen-2026-12-10.md`, Abschnitt 4.1 und Umsetzungsnotiz D12. Kein Code geändert.

**Ergebnis:** keine neuen Befunde. pushfähig: ja.

## 1. Stadtbüchereien

`ausstellung_laufzeit` (`stadtbuechereien.py:249–264`) liest die Spanne nur, wenn sie vorn steht und ein `|` folgt (`_SPANNE_VORN`, `:239`). Ausstellung ist die Rubrik „Ausstellung“ oder das Wort im Titel (`:259`). Sonst `{}`: Adventtreff und Einzeltermine laufen den alten Weg. `spanne_parsen` ohne zwei Tage liefert ebenfalls `{}`. `laufzeit_felder` gibt `None`, wenn das Ende vor heute liegt (`laufzeit.py:132`); `_events_aus_html` lässt die Zeile dann weg (`stadtbuechereien.py:318–320`).

Liegt eine Spanne vor, ist `datum` der Beginn, `uhrzeit` bleibt leer, die Kategorie ist `kultur`, `ende_offen` kommt aus der Spanne (`:321–322`, `:329`, `:341`, `:361–362`). Ohne Spanne gelten Datum, Uhrzeit und Kategorie wie bisher (`:323–324`, `:329`, `:341`).

Das Fenster sitzt einmal am Ende von `scrape`, auf `datum` (`:504`). Bei einer Ausstellung ist das der Beginn, auch wenn er in der Vergangenheit liegt; `datum_bis` hinter dem Fenster fällt nicht heraus. Laufende Ausstellungen bleiben, künftige nur mit Beginn bis `vorschau_ende` (120 Tage, `config.py:100–104`).

Die Liste vom 18.12. deckt das ab: vier Spannen, Adventtreff nur vor seinem Beginn als Eintageszeile, Vortrag und Zeichnen unverändert (`tests/test_stadtbuechereien_ausstellungen.py:26–63`).

## 2. JSON-LD, Beginn ab heute

`json_ld_zeitfelder` (`laufzeit.py:141–158`) gibt bei Beginn ab heute `datum`, `datum_bis` und `uhrzeit` unverändert zurück, ohne `ende_offen`. Beginn vor heute ohne Ende ab heute ist `None`. Beginn vor heute mit Ende ab heute behält den echten Beginn, setzt `uhrzeit` auf `None` und `ende_offen` auf `False`.

Kunsthalle (`kunsthalle.py:183–186`, `:226`), Filmmuseum (`filmmuseum.py:187–190`, `:230`), Stadtbüchereien (`stadtbuechereien.py:186–189`, `:229`) und Kunstsammlung (`kunstsammlung.py:199–202`, `:253`) speichern `datum` und `datum_bis` wie bisher und hängen `ende_offen` nur an, wenn der Baustein es setzt. Ein Termin ab heute hat damit dieselbe Uhrzeit, dasselbe Ende und kein `ende_offen`. Der Test „Morgen“ prüft das an allen vier Häusern (`test_stadtbuechereien_ausstellungen.py:78–87`).

## 3. `_laufzeit_update` (D12c)

Die neue Regel (`client.py:148–157`) läuft nur, wenn dieselbe Quelle oder ein strikt besserer Rang liefert (`:142–144`), die neue Lieferung `datum_bis`, den Schlüssel `ende_offen` und eine echte Spanne hat (`:150–151`), und die gespeicherte Zeile noch keine Spanne über den Beginn hinaus ist (`:152–153`). Dann kommen `datum_bis` und `ende_offen` von der Lieferung. Die Uhrzeit wird nur geleert, wenn die Lieferung keine nennt und die Zeile eine hat (`:155–156`).

Dagegen:

- Eine Zeile, die schon eine Spanne ist, bleibt unangetastet, auch ihre Uhrzeit (`:152–153`, Test `:122–124`).
- Ohne `ende_offen` in der Lieferung passiert nichts (`:150`). Messe, Philara, Kulturportal, Kasematten und die anderen Häuser mit `datum_bis` setzen den Schlüssel nicht. Ein Konzert wird nicht zur Laufzeit.
- Schlechtere fremde Quelle: nichts (`:143–144`, Test `:119–120`).
- Schritt 1b verlangt eine neue Uhrzeit (`client.py:465`). Die Ausstellung nennt keine, der Schritt greift nicht.
- Schritt 3, gleiche Quelle: `aehnliches_event` führt fehlende und gesetzte Uhrzeit nicht zusammen (`deduplication.py:249–252`). Eine Führung desselben Hauses mit anderem Titel läuft dort nicht in die Ausstellung.
- Feldschutz steht hinter dem Laufzeit-Update (`client.py:318–325`). Steht `uhrzeit` oder `datum_bis` in `redaktion_felder`, bleibt das Feld.

Eine fremde Quelle besseren Rangs kann eine Eintageszeile nur umschreiben, wenn der Abgleich sie schon als dasselbe Event erkannt hat. Für die Büchereien ist das die eigene Zeile (Rang 1). VisitDüsseldorf hat Rang 3 (`quellen_rang.py:45`, `:71`) und schreibt die Spanne nicht auf eine fremde Zeile.

## 4. `_gleiche_quellseite` (D12d)

Steht die neue Adresse schon als `quelle_url` oder in `quellen`, liefert `_laufzeit_und_termin` nicht mehr die Trennung (`client.py:174–193`). Die Uhrzeit-Regel der Schritte 0, 1 und 2 bleibt (`:350–351`, `:664–666`, `:523–528`): zwei Termine mit verschiedener Uhrzeit fallen weiter auseinander. Weg ist nur der Sonderfall „Spanne ohne Uhrzeit gegen Termin mit Uhrzeit“.

Das hebt die Befunde 35, 36 und 38 für eine Eröffnung mit eigener Seite nicht auf. Die trifft `_gleiche_quellseite` nicht, `_laufzeit_und_termin` bleibt wahr.

Quellen, die für viele Termine dieselbe Adresse setzen:

- Stadtbüchereien, HTML: jede Meldung hat ihre `/newsdetail/`-Adresse (`stadtbuechereien.py:331`). Ausstellung und Vortrag sind zwei Seiten. Dieselbe Adresse haben nur die alte Eintageszeile und die neue Spanne derselben Ausstellung.
- Boston Club (`boston_club.py:76`), KaBARett FLiN (`kabarett_flin.py:117`), Comedy für Freunde (`comedy_fuer_freunde.py:143`), Rudas (`rudas_studios.py:83–86`): eine Programm-Adresse, `datum_bis` leer. Keine Seite ist eine Spanne, die Trennung liefe auch ohne D12d nicht an (`client.py:194–196`).
- Kunsthalle, Filmmuseum, Stadtbüchereien und Kunstsammlung setzen die Listen-Adresse nur, wenn der JSON-LD-Eintrag keine eigene URL hat (`kunsthalle.py:189`, `filmmuseum.py:193`, `stadtbuechereien.py:192`, `kunstsammlung.py:218`). Anhang C: diese Häuser liefern derzeit kein JSON-LD. Der Kalender der Kunstsammlung nimmt den Link der Karte (`kunstsammlung.py:586`), die Ausstellung den Link der Liste.

Eine Führung mit anderem Titel bleibt auch bei gleicher Adresse eine eigene Zeile: Schritt 1 vergleicht den Titel, Schritt 3 gleiche Quelle nicht die Uhrzeit (`deduplication.py:249–252`).

## 5. `_events_mergen` (D12e)

Ist die Basis mehrtägig und ohne Uhrzeit, wird die Uhrzeit der anderen Zeile nicht übernommen (`deduplication.py:512–515`, `:528–531`). Preis und die übrigen leeren Felder weiter (`Test :134–143`).

Das gilt für jede solche Spanne, nicht nur für Ausstellungen. Ein Festival oder Markt mit `datum_bis` und ohne Uhrzeit behält damit keine Uhrzeit, die nur eine Tageszeile am Beginn nennt. Hat die Basis selbst eine Uhrzeit, greift die Regel nicht. Die Messe speichert kein `datum_bis` (`messe.py:217–233`). Die Wirkung ist dieselbe wie bei der Ausstellung: eine Uhrzeit vom ersten Tag gälte sonst für die ganze Spanne. So bleibt es.

## 6. Die drei Bestandszeilen

Fotobuchpreis, Rock im Apollo und „Nicht gegeneinander …“ stehen am ersten Tag, ohne `datum_bis`, mit fremder Uhrzeit. Der nächste Lauf der Büchereien liefert dieselbe Überschrift, denselben Beginn und dieselbe `/newsdetail/`-Adresse, dazu die Spanne und keine Uhrzeit.

Schritt 1 findet die Zeile: die neue Uhrzeit fehlt, die Adresse ist dieselbe, D12d trennt nicht (`client.py:661–667`, `:192–193`). `_laufzeit_update` setzt `datum_bis` und leert die Uhrzeit (`:154–156`). Der Test `test_eintageszeile_des_hauses_wird_laufzeit` geht denselben Weg (`test_uhrzeit_verlegt_2026_12_10.py:290–297`). Nur eine Uhrzeit in `redaktion_felder` bliebe stehen (`client.py:323–325`).

Am Beginn-Tag kann VisitDüsseldorf dieselbe Ausstellung noch einmal liefern (`visitduesseldorf.py:96`, Quelle vor den Büchereien, `main.py:135` und `:159`). Der Lauf mischt sie in die Spanne; die Uhrzeit der Tageszeile geht nicht mit (`deduplication.py:512–515`). Die Visit-Zeilen an den Tagen danach bleiben, bis Schritt 5 sie fasst (D12, „Noch nicht keine Dubletten“). Die drei Bestandszeilen selbst sind danach je eine Spanne ohne Uhrzeit.

## Neue Befunde

Keine.

pushfähig: ja
