# Cursor-Prüfung: Dubletten, Wort als Ende eines Kompositums (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `70dd580`. Anlass: VisitDüsseldorf „Flingern kulinarisch – Die Food Tour“ und PRINZ „XFood Tour – Flingern kulinarisch | Adventure World Tours“, täglich 15:00 am Bahnhof Flingern, blieben getrennt („food“ ≠ „xfood“). Kein Code geändert. Tests, SQL, Pipeline und Datenbank habe ich nicht ausgeführt. Öffentlich gelesen: die zehn Event-Seiten der Paare 02.–06.01., die Visit-Seiten 01.01. und 07.01., die PRINZ-Adressen derselben Tage (404) und `/entdecken?q=XFood&datum=alle`.

**Ergebnis:** ein Befund mittel, zwei niedrig. pushfähig: nein. SQL ausführbar: ja.

## Was hält

### `_wort_enthalten` und der Flingern-Fall

`_titel_ohne_ort_passt` streicht weiter die Ortskerne beider Zeilen und Städte/Stadtteile, verlangt je Titel mindestens zwei Kernwörter und prüft danach jedes Wort der kleineren Menge gegen die größere (`pipeline/deduplication.py:228–234`). Statt `klein <= gross` gilt `_wort_enthalten`: das Wort steht in der Menge, oder es hat mindestens vier Zeichen und ist das Ende eines längeren Worts (`:237–250`).

Für die echten Titel bleibt nach dem Streichen von „Flingern“ (Stadtteil) und dem Füllwort „Tour“ bei Visit `{kulinarisch, food}`, bei PRINZ `{xfood, kulinarisch, adventure, world, tours}`. Die kleinere Menge ist Visit; „food“ ist das Ende von „xfood“. Die Mengen sind verschieden groß, deshalb hängt der Treffer nicht von der Argumentreihenfolge ab. „Tour“ zählt nicht mit (`:101–104`). „bar“ in „weinbar“ fällt unter die Vier-Zeichen-Grenze. „food“ in „foodtruck“ trifft nicht, weil nur das Wortende zählt (`:250`).

`aehnliches_event` verlangt weiter denselben Tag, passenden Ort und die Uhrzeitregeln (`:297–318`). Dieselbe Quelle mit anderer Uhrzeit bleibt ein weiterer Termin. Verschiedene Quellen dürfen bis 120 Minuten auseinanderliegen oder eine Uhrzeit fehlen (`:268`, `:315–317`).

### Wege von `aehnliches_event` und `_titel_passt`

`_wort_enthalten` steht nur in `_titel_ohne_ort_passt` (`:234`). Diese Funktion geht in `aehnliches_event` ein (`:310`). Darüber laufen `bester_treffer` (`:578`), `deduplizieren` im Lauf (`:838`), das Speichern in `database/client.py` (`:977`), der Generator `pipeline/dubletten_sql.py` über `bester_treffer` (`:124`) und `pipeline/quellen_nachziehen.py` (`:121`). `pipeline/rausgegangen_nachziehen.py` ruft `quellen_nachziehen` auf (`:13`). Zusätzlich nutzt `spielzeit_treffer` `_titel_ohne_ort_passt` direkt (`pipeline/deduplication.py:502`).

`_titel_passt` ist unverändert: Gleichheit, Titelteile, echte Teilmenge ab zwei Wörtern, Jaccard 0,75 (`:195–216`). Die Adress-Ergänzung liest nur `_titel_passt` (`pipeline/adressen_ergaenzen.py:197`). `laufzeit_derselben_seite` ebenfalls (`database/client.py:487`).

### Falsche Dubletten: Wortregel und die übrigen Schranken

„kunst“ ist das Ende von „volkskunst“, „markt“ von „weihnachtsmarkt“, „nacht“ von „museumsnacht“. Die Wortregel allein trifft diese Paare; der Test hält „markt“ ⊂ „weihnachtsmarkt“ sogar fest (`tests/test_dubletten_kompositum.py:23`). Ein Titel aus nur einem dieser Wörter scheitert an der Zwei-Wort-Grenze (`pipeline/deduplication.py:231–232`). Zwei Titel mit je mindestens zwei Kernwörtern, gleichem Tag, passendem Ort und passender Uhrzeit können zusammenfallen, wenn jedes Wort der kleineren Menge gleich ist oder als Ende eines längeren Worts vorkommt. Beispiel derselben Bauart: „Kunst Abend“ und „Volkskunst Abend“ am selben Ort zur selben Zeit.

Die Gegenprobe im Handoff (5.108 Events ab 01.01., nur die fünf Flingern-Paare 02.–06.01. neu, `docs/handoff/scraper.md:150–151`) habe ich nicht nachgezählt. Öffentlich zeigt die Suche nach „XFood“ die PRINZ-Zeilen nur an diesen fünf Tagen, jeweils neben der Visit-Zeile 15:00. Am 01.01. und 07.01. steht die Visit-Tour, die geratene PRINZ-Adresse antwortet mit 404.

### SQL: IDs, Slugs, Ziele, Rang

`database/dubletten_flingern_2027-01-01.sql` folgt dem Generator (`pipeline/dubletten_sql.py:134–211`): eine Transaktion, behaltene Zeile ergänzen, Dublette `abgelehnt = true`, 301 in `event_seo_entscheidungen`. VisitDüsseldorf hat Rang Portal, PRINZ Rang Aggregator (`pipeline/quellen_rang.py:45–49`); behalten wird Visit.

Die öffentlichen Seiten tragen dieselben IDs wie die SQL, Kategorie `stadtfuehrung`, 15:00, und die Slugs der INSERT-Zeilen. Die Ziele sind die Visit-Pfade derselben Tage.

| Tag | behalten (Visit) | ausblenden (PRINZ) | 301-Ziel |
|---|---|---|---|
| 02.01. | `ac417c06-bd4b-48c4-a5cf-5e305e4bc1c3` | `0624d800-d5b3-45b4-b7b7-4f7a13dbae12` | `/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-02` |
| 03.01. | `22978910-0bb1-49b9-b46b-ebde03bd5408` | `d69b8c4f-3c1b-4d4f-ae7f-e7338a3981c6` | `…-2027-01-03` |
| 04.01. | `026cdb9b-2ebf-4718-bd10-efba58da65e2` | `8cf75988-6ba0-46bc-bb0d-e5537e4c734c` | `…-2027-01-04` |
| 05.01. | `1843bae7-5cfe-4ec0-bd7b-c90421a4263f` | `752433b8-d2f3-4ef5-89f0-c6696f68123e` | `…-2027-01-05` |
| 06.01. | `a9eb3bc7-2443-4a3a-875c-082a37326dce` | `35c2f5db-7d76-4468-b2da-cdcd9513f938` | `…-2027-01-06` |

Die Ergänzung setzt Bild, Beschreibung, Preis und Adresse nur, wo die Visit-Zeile leer ist (`COALESCE(NULLIF(…))`, SQL `:9` und die folgenden Paare). Live hat Visit Preis 44 € und eine eigene Beschreibung; die PRINZ-Zeile zeigt „Preis siehe Veranstalter“. `kategorie_web` lässt `stadtfuehrung` unverändert (`pipeline/indexnow.py:37–42`).

### Test

`tests/test_dubletten_kompositum.py` prüft das Flingern-Paar in beiden Reihenfolgen (`:17–19`), die Wortregel inkl. zu kurzem „bar“ und Präfix „foodtruck“ (`:21–25`), anderen Tag und andere Uhrzeit (`:27–29`) und eine andere Tour am selben Treffpunkt (`:31–33`). Die Datei habe ich gelesen, nicht ausgeführt.

## Befunde

### 1. mittel – Bei gleich großen Kernmengen hängt der Treffer von der Reihenfolge ab

`sorted((titel_a, titel_b), key=len)` ist stabil. Sind beide Kernmengen gleich groß, wird `titel_a` zu `klein` und `titel_b` zu `gross` (`pipeline/deduplication.py:233–234`). `_wort_enthalten` prüft nur, ob das kürzere Wort das Ende des längeren ist (`:250`).

„Kulinarisch Food Abend“ und „Kulinarisch XFood Abend“ haben nach den Füllwörtern je drei Kernwörter. `_titel_ohne_ort_passt(Food, XFood)` ist wahr, `_titel_ohne_ort_passt(XFood, Food)` falsch. Die bisherige Prüfung `klein <= gross` war bei gleicher Größe in beiden Richtungen falsch, sobald die Mengen verschieden waren.

`aehnliches_event` ruft `_titel_ohne_ort_passt` einmal auf (`:310`). `bester_treffer` übergibt die schon vorhandene Zeile zuerst (`:578`). Liegt die Kompositum-Zeile schon im Tagesbestand und kommt die kürzere Schreibweise dazu, bleibt das Paar bei gleicher Kerngröße getrennt. Der Flingern-Fall ist davon frei, weil Visit zwei und PRINZ fünf Kernwörter behält. Der Test prüft beide Reihenfolgen nur an diesem ungleichen Paar (`tests/test_dubletten_kompositum.py:17–19`).

Dieselbe Grenze gilt, wenn die kleinere Menge das längere Wort trägt: „XFood kulinarisch“ gegen „Food kulinarisch Abend Spaziergang“. „xfood“ ist kein Ende von „food“.

### 2. niedrig – Der Docstring von `_titel_ohne_ort_passt` nennt noch nur Gleichheit oder Teilmenge

Zeile `:224` sagt „es gilt nur Gleichheit oder Teilmenge“. Die Rückgabe nutzt seit diesem Commit `_wort_enthalten` (`:234`).

### 3. niedrig – Die SQL-Kontrolle listet alle Weiterleitungen des Tages

Die Kontrolle liest jede Zeile `aktion = 'weiterleiten'` mit `entschieden_am` von heute (`database/dubletten_flingern_2027-01-01.sql:32–33`). Am 01.01.2027 lief bereits die Dauerangebote-SQL mit eigenen 301ern (`docs/handoff/scraper.md:157–159`). Die fünf Flingern-Ziele stehen in der Liste, dazwischen die früheren Weiterleitungen desselben Tages. Dasselbe Kontrollmuster erzeugt der Generator (`pipeline/dubletten_sql.py:209–210`). Die fünf UPDATE- und INSERT-Blöcke selbst treffen die geprüften IDs.

## pushfähig: nein

## SQL ausführbar: ja

## Nachprüfung

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `515ff8d`, gegen die Befunde 1–3 oben. Kein Code geändert. Tests, SQL, Pipeline und Datenbank habe ich nicht ausgeführt. Die Live-Seiten habe ich in dieser Nachprüfung nicht erneut gelesen.

**Befund 1 ist behoben.** `_titel_ohne_ort_passt` streicht weiter dieselben Orts- und Stadtwörter und verlangt je Titel mindestens zwei Kernwörter (`pipeline/deduplication.py:230–234`). Bei gleich vielen Kernwörtern gilt `gedeckt(titel_a, titel_b) or gedeckt(titel_b, titel_a)` (`:235–239`). Bei verschieden vielen gilt weiter nur die kleinere Menge gegen die größere (`:240–241`). `gedeckt` ist `all(_wort_enthalten(…))` (`:235–236`). `_wort_enthalten` selbst ist unverändert (`:248–257`).

`_titel_ohne_ort_passt` ist damit symmetrisch. Die Ortsmenge ist die Vereinigung beider Ortskerne (`:230`), unabhängig von der Reihenfolge. Die Zwei-Wort-Grenze gilt für beide Mengen. Bei gleicher Größe deckt das `or` beide Richtungen; der Aufruf mit vertauschten Argumenten vertauscht nur die beiden `gedeckt`-Aufrufe. Bei verschiedener Größe wählt `sorted(…, key=len)` immer dieselbe kleinere Menge.

`aehnliches_event` ist damit ebenfalls symmetrisch. Datum, `_ort_passt`, `_titel_passt` und `_bandname_enthalten` waren schon unabhängig von der Reihenfolge (`:312–317`, `:180–192`, `:195–216`, `:335–348`). Die Uhrzeitregeln vergleichen Gleichheit, den Betrag des Abstands oder das Fehlen einer Uhrzeit (`:319–325`). `_titel_ohne_ort_passt` war der Teil, der bei gleich großen Kernmengen von der Reihenfolge abhing. `bester_treffer` übergibt weiter die vorhandene Zeile zuerst (`:585`); das Ergebnis hängt davon nicht mehr ab. `spielzeit_treffer` ruft `_titel_ohne_ort_passt` weiter direkt auf (`:509`).

Der neue Test nimmt „Kulinarisch Food Abend“ und „Kulinarisch XFood Abend“ (`tests/test_dubletten_kompositum.py:31–38`). Nach den Füllwörtern bleiben je drei Kernwörter. Er verlangt `_titel_ohne_ort_passt` und `aehnliches_event` in beiden Reihenfolgen. Die Datei habe ich gelesen, nicht ausgeführt.

Neue Risiken der beiden Richtungen: Die Wortregel und die übrigen Schranken (Tag, Ort, Uhrzeit, zwei Kernwörter) sind dieselben. Ein Paar mit gleich vielen Kernwörtern, das bisher nur traf, wenn die kürzere Schreibweise zuerst kam, trifft jetzt in beiden Reihenfolgen. Das ist die behobene Lücke, keine neue Wortregel. Die Restklasse aus der ersten Prüfung bleibt: „Kunst Abend“ und „Volkskunst Abend“ am selben Ort zur selben Zeit können zusammenfallen, jetzt unabhängig davon, welche Zeile schon gespeichert ist. Unverändert bleibt auch die Grenze bei verschieden vielen Kernwörtern: die kleinere Menge muss in der größeren gedeckt sein. „XFood kulinarisch“ gegen „Food kulinarisch Abend Spaziergang“ trifft weiter nicht, weil „xfood“ kein Ende von „food“ ist.

**Befund 2 ist behoben.** Der Docstring nennt jetzt `_wort_enthalten` und bei gleich vielen Kernwörtern eine der beiden Richtungen (`pipeline/deduplication.py:224–226`).

**Befund 3 bleibt bewusst.** Die SQL ist laut Handoff ausgeführt (`docs/handoff/scraper.md:152–153`). Die Kontrolle in `database/dubletten_flingern_2027-01-01.sql:32–33` ist unverändert.

Kein neuer Befund.

**pushfähig: ja**
