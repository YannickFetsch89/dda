# Cursor-Prüfung: Titelvergleich ohne reine Ortsangaben

Geprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `3537180` („Titelvergleich: reine Ortsangaben als Titelteil ignorieren“), Diff gegen `7941ad7`. Kein Code geändert. Der Bestand in der Datenbank wurde nicht abgefragt; die Zahlen 825 / 10 / keine neuen Paare stammen aus dem Handoff und sind hier nicht nachgezählt.

**Ergebnis:** ein Befund, Nr. 1, niedrig. pushfähig: ja.

Der Diff ändert drei Dateien: `pipeline/deduplication.py`, `tests/test_titel_ortsangabe.py`, `docs/handoff/scraper.md`.

## 1. `_ORTS_WOERTER`

Die Menge nimmt die Städte Düsseldorf (beide Schreibweisen), Neuss, Ratingen und NRW plus jedes Wort länger als zwei Buchstaben aus den Werten von `PLZ_STADTTEIL` (`pipeline/deduplication.py:130–131`, `pipeline/stadtteil_mapper.py:168–206`). Das ergibt 33 Wörter: `altstadt`, `benrath`, `bilk`, `derendorf`, `duesseldorf`, `duesseltal`, `dusseldorf`, `eller`, `flingern`, `friedrichstadt`, `garath`, `gerresheim`, `golzheim`, `grafenberg`, `hafen`, `hassels`, `heerdt`, `holthausen`, `kaiserswerth`, `lierenfeld`, `loerick`, `moersenbroich`, `neuss`, `nrw`, `oberbilk`, `oberkassel`, `pempelfort`, `rath`, `ratingen`, `stadtmitte`, `unterbilk`, `vennhausen`, `wersten`.

Zu weit ist die Liste für die heutigen Stadtteilnamen nicht: jeder Wert in `PLZ_STADTTEIL` ist ein einzelnes Wort, es rutscht kein Füllwort wie „stadt“ oder „am“ hinein. `titel_kern` wirft Füllwörter und Ziffern schon vorher weg (`pipeline/deduplication.py:117–119`). Ein Teil fällt nur weg, wenn jedes verbliebene Wort in der Menge liegt (`:138`). „Hafen Open“ bliebe stehen.

Zu eng ist die Liste. `PLZ_STADTTEIL` kennt 28 Düsseldorfer Stadtteile. Dieselbe Datei ordnet Venues und Quellen außerdem Stockum, Niederkassel und Reisholz zu (`pipeline/stadtteil_mapper.py:33–38`, `:93–94`, `:136–147`). Diese drei Namen fehlen in `_ORTS_WOERTER`. Weitere Düsseldorfer Stadtteile ohne PLZ-Zeile fehlen ebenfalls, darunter Angermund, Carlstadt, Hamm, Unterbach, Wittlaer, Kalkum. Das Gebiet umfasst Düsseldorf, Neuss und Ratingen (`pipeline/gebiet.py:3`); Ortsteile von Neuss und Ratingen stehen nicht in der Menge, die Stadtnamen schon (`pipeline/deduplication.py:130`).

Folge derselben Fehlerklasse wie beim Anlass: `_teile_passen` lässt ein einzelnes Wort ab fünf Buchstaben zu (`pipeline/deduplication.py:141–146`). „Titanic | Stockum“ passt weiter zu „Adventsbrunch Stockum“, „Titanic | Niederkassel“ zu „Lesung Niederkassel“, „Führung | Carlstadt“ zu „Rundgang Carlstadt“. „Titanic | Hamm“ passt nicht zu „Führung Hamm“, weil „hamm“ vier Buchstaben hat und die Teilmengenregel dann nicht greift; als ganzer gleicher Teil würde „Hamm | …“ trotzdem treffen, sobald beide Seiten genau `{hamm}` haben. Das ist Befund Nr. 1.

Ein Titel nur aus solchen Wörtern ohne Trenner bleibt unberührt: `_titel_teile` liefert dann die leere Liste, weil kein `|` oder `·` vorkommt (`pipeline/deduplication.py:137–138`). „Kaiserswerth“ und „Kaiserswerth“ passen weiter über die Kern-Gleichheit (`:197–198`). Dasselbe gilt für „Hafen“.

Mit Trenner und ohne weiteres Kennwort fällt der Ortsteil weg. „Kaiserswerth“ und „Führung | Kaiserswerth“ passten vorher über den Teil „Kaiserswerth“ und passen jetzt nicht mehr. „Hafen“ und „Konzert | Hafen“ ebenso. „Weihnachtsmarkt | Kaiserswerth“ und „Weihnachtsmarkt Kaiserswerth“ passen weiter, weil der Teil „Weihnachtsmarkt“ bleibt. Die Adress-Ergänzung verlangt ohnehin mindestens zwei Kernwörter (`pipeline/adressen_ergaenzen.py:194`); ein Einwort-Titel wie „Kaiserswerth“ holt dort keine Adresse über den Titel. Die verlorenen Paare hatten als gemeinsames Signal nur den Ortsnamen. Das ist dieselbe schwache Passung, die der Fix abstellen soll.

## 2. `_titel_teile(mit_ort=…)` und „getrennt“

`_titel_teile` zerlegt nur, wenn der Trenner vorkommt (`pipeline/deduplication.py:137–138`). Leere Kerne fallen immer weg. Mit `mit_ort=True` bleiben reine Ortsangaben stehen, sonst fallen sie weg (`:138`).

`getrennt` zählt genau diese nicht leeren Teile vor dem Wegfall der Ortsangaben (`:204`). In den geprüften Titeln war das dieselbe Schwelle wie die alte Bedingung `len(teile_a) > 1 or len(teile_b) > 1` vor diesem Commit. „Weihnachtsmarkt | 2026“ hat nach dem Kern nur einen nicht leeren Teil, weil die Jahreszahl wegfällt; `getrennt` bleibt falsch (`tests/test_titel_ortsangabe.py:31–33`). „BACKROOMS | Düsseldorf“ hat vor dem Wegfall zwei Teile, danach einen; `getrennt` bleibt wahr, der Teil „BACKROOMS“ wird weiter verglichen (`pipeline/deduplication.py:202–205`, Test `:37`).

Wenn nach dem Wegfall kein Teil bleibt, setzt `_titel_passt` wie bisher den ganzen Kern ein (`:200–201`). Deshalb passt „Düsseldorf | Altstadt“ weiter zu „Düsseldorf Altstadt Führung“: der Kern `{duesseldorf, altstadt}` steckt im längeren Kern, zwei Wörter (`:208–210`).

Lockerer als vorher: in den Paaren aus Abschnitt 1 und 2, in den bestehenden Titeltests und in einer Stichprobe aus Ortsteil-Titeln gegen fremde Titel mit denselben Ortswörtern kam kein Paar vor, das erst nach dem Fix passt. Die Zählung vor dem Wegfall verhindert, dass „BACKROOMS | Düsseldorf“ den Teilvergleich verliert; sie schaltet keinen neuen Vergleich ein, den die alte Länge nicht schon hatte. Entfernte Ortsteile können nur Treffer streichen. Der Handoff sagt dasselbe für den Bestand ab 01.12.: keine neuen Paare (`docs/handoff/scraper.md:32–33`).

## 3. Import von `pipeline.stadtteil_mapper`

`deduplication.py` importiert nur `PLZ_STADTTEIL` (`pipeline/deduplication.py:21`). `stadtteil_mapper.py` importiert `logging` und `re` (`pipeline/stadtteil_mapper.py:6–7`) und lädt `pipeline.deduplication` nicht. Nach `import pipeline.stadtteil_mapper` liegt `pipeline.deduplication` nicht in `sys.modules`. Ein Zirkel entsteht nicht.

`ortsnamen` und `quellen_rang`, die `deduplication` ebenfalls lädt, ziehen den Mapper nicht nach. Die PLZ-Tabelle hat 37 Zeilen. Der zusätzliche Import ist für den Scraper-Lauf unerheblich.

## 4. Aufrufer von `_titel_passt`

Direkt ruft nur `adresse_finden` `_titel_passt` auf (`pipeline/adressen_ergaenzen.py:197`). Die Dubletten laufen über `aehnliches_event` (`pipeline/deduplication.py:257`), das `bester_treffer` nutzt (`:411`).

- Lauf im Speicher: `deduplizieren` (`pipeline/deduplication.py:671`).
- Speichern / Laufzeit-Abgleich: `database/client.py:776` Schritt 3 über `bester_treffer`. Schritt 0 vergleicht den gespeicherten Abgleichstitel exakt (`database/client.py:381`). Schritt 4 und die Rausgegangen-Tageskopie nutzen `spannen_treffer` mit `titel_norm`, ausdrücklich nicht `_titel_passt` (`pipeline/deduplication.py:378–379`, `database/client.py:784–787`).
- Rausgegangen-Kopien im Lauf: derselbe Weg über `bester_treffer` in `deduplizieren`. `pipeline/rausgegangen_nachziehen.py` ist der dünne Aufruf von `quellen_nachziehen` (`:13–14`).
- `quellen_nachziehen._passt`: nach Schlüssel und Slug `aehnliches_event` (`pipeline/quellen_nachziehen.py:120`).
- `pipeline/dubletten_sql.py:124`: `bester_treffer`.

Eine bisher richtige Zusammenführung geht verloren, wenn das einzige gemeinsame Titelsignal der Ortsname war (Abschnitt 1). Paare mit eigenem Titelteil bleiben: Titanic zu „Titanic: Eine Immersive Reise“, „BACKROOMS | Düsseldorf“ zu „BACKROOMS (Extended Cut)“, Ronja über den Mittelpunkt-Teil (`tests/test_titel_ortsangabe.py:35–38`). Die bestehenden Tests `test_rausgegangen_vorrang`, `test_dedup_aehnlich`, `test_dedup_toleranz`, `test_lauf_2026_11_25_fixes` und `test_ortsnamen` sind grün (zusammen mit der neuen Datei 67 Tests).

Die Adress-Ergänzung übernimmt die Adresse des Treffers am selben Tag (`pipeline/adressen_ergaenzen.py:194–201`). Der Fehlalarm Story Hall / „Rather Kreuzweg 106“ ist im neuen Test abgedeckt (`tests/test_titel_ortsangabe.py:42–46`). Ob im Bestand eine richtige Adresse jetzt fehlt, weil zwei Quellen denselben Termin nur über den Ortsnamen im Titel fanden, ist ohne die Datenbank nicht zu sehen. Nach der Regel in `:194` braucht der Titel mindestens zwei Kernwörter; ein Treffer nur über „Düsseldorf“ oder „Altstadt“ war schon vorher die schwache Passung.

Die Bestandszahlen im Handoff (`docs/handoff/scraper.md:32–33`) habe ich nicht nachgerechnet.

## 5. Tests

`tests/test_titel_ortsangabe.py`: 5 Tests, alle grün.

- Fehlerfall: Titanic-Titel gegen Krimi-Trail, Dating-Schatzsuche, Queer Writers, Adventsbrunch, Adventsschatzsuche (`:10–16`, `:24–26`).
- Stadtteil als Teil: „Lichterzauber · Altstadt“ gegen die Schatzsuche mit „Altstadt“ (`:28–29`).
- Gegenfall echter Teile: Titanic zu „Titanic: Eine Immersive Reise“, „BACKROOMS | Düsseldorf“, Ronja (`:35–38`).
- „Weihnachtsmarkt | 2026“ wird nicht lockerer (`:31–33`).
- Adress-Ergänzung: keine Story-Hall-Adresse für die fremden Titel (`:41–46`). Das Adressbuch ist leer, der Ort „Altstadt Düsseldorf“ liefert hier keine Adresse; geprüft wird der Titelweg.

Es fehlt kein Fall aus dem Prüfauftrag. Nicht enthalten, und für den Push nicht nötig: der Gegenfall der Adresse (dasselbe Titanic-Event darf die Story-Hall-Adresse weiter bekommen); ein Titel nur aus Ortswörtern („Kaiserswerth“, „Hafen“); die Lücke Stockum / Niederkassel / Reisholz.

## Befunde

**Nr. 1, niedrig, Ortsliste lässt Stadtteile ohne PLZ-Zeile stehen.** `_ORTS_WOERTER` speist sich aus den Städten und aus `PLZ_STADTTEIL` (`pipeline/deduplication.py:130–131`). Stockum, Niederkassel und Reisholz stehen in `stadtteil_mapper.py` als Stadtteil (`:37–38`, `:93`, `:147`), fehlen aber in der PLZ-Tabelle (`:168–206`) und damit in der Menge. „Titanic | Stockum“ passt weiter zu „Adventsbrunch Stockum“, weil „stockum“ als einzelnes Wort mit sieben Buchstaben über `_teile_passen` geht (`pipeline/deduplication.py:141–146`). Dieselbe Lücke gilt für Carlstadt, Unterbach und andere Stadtteile ohne PLZ-Zeile sowie für Ortsteile von Neuss und Ratingen. Der Anlass-Titel trug „Düsseldorf“; der ist abgedeckt. Vorschlag: die fehlenden Stadtteilnamen in `_ORTS_WOERTER` aufnehmen, mindestens Stockum, Niederkassel und Reisholz, und einen Test „Titel | Stockum“ gegen einen fremden Titel mit „Stockum“ ergänzen.

## Tests

`python -m unittest tests.test_titel_ortsangabe`: 5 Tests, OK. Dazu die genannten Dedup-Dateien: 67 Tests, OK.

**pushfähig: ja**
