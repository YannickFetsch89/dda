# Cursor-Prüfung: Titelvergleich, Genitiv-s angleichen

Geprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `a4be65f` („Titelvergleich: Genitiv-s angleichen“). Kein Code geändert, kein SQL ausgeführt. Die Datenbank wurde nicht abgefragt; die Zahl 7.981 sichtbare Zeilen ab 01.12. stammt aus dem Handoff und ist hier nicht nachgezählt.

**Ergebnis:** zwei Befunde, beide niedrig. pushfähig: ja.

Der Diff ändert vier Dateien: `pipeline/deduplication.py`, `tests/test_titel_genitiv.py`, `database/dubletten_2026-12-22.sql`, `docs/handoff/scraper.md`.

Anlass lokal nachgerechnet: `titel_kern` von „meet+talk – Dialoge zu Gregor Schneiders Haus u r 2026“ ist `{dialoge, gregor, haus, meet, schneiders, talk}`, der Rausgegangen-Titel `{dialoge, gregor, haus, meet, schneider, talk}` (`pipeline/deduplication.py:117–119`). Schnitt 5, Vereinigung 7, Jaccard 5/7 ≈ 0,714, unter der Schwelle 0,75 (`:213`). Nach `_genitiv_angleichen` sind beide Kerne gleich, `_titel_passt` ist wahr.

## 1. Reichweite der Regel

`_genitiv_angleichen` ersetzt ein Wort durch den Stamm ohne angehängtes „s“, wenn das Wort länger als vier Zeichen ist, auf „s“ endet, der andere Kern genau den Stamm enthält und das volle Wort dort fehlt (`pipeline/deduplication.py:216–224`). Das gilt in beide Richtungen. Die Bedingung „das Wort selbst nicht im anderen Titel“ lässt Paare stehen, in denen beide Seiten dieselbe Form tragen.

Die Regel prüft kein Genitiv-Umfeld. Jedes angehängte „s“ derselben Länge zählt, sobald der Stamm auf der anderen Seite steht. Lokal mit `_titel_passt` wahr:

- „Open Air Talks“ / „Open Air Talk“
- „Jazz Talks Kunsthalle“ / „Jazz Talk Extra Kunsthalle“
- „Konzerts Abend Jazz“ / „Konzert Abend Jazz Extra“
- „Abends Jazz Keller“ / „Abend Jazz Keller Extra“
- „Klaus Abend Konzert“ / „Klau Abend Konzert Extra“

Falsch bleibt „Kinder Workshops“ / „Kinder Workshop Extra“: nach dem Angleichen 2 von 3 Wörtern, Jaccard 0,67 unter 0,75. „Mars Abend Kino“ / „Mar Abend Theater“ bleibt getrennt, weil „mars“ nur vier Zeichen hat (`tests/test_titel_genitiv.py:31–33`, `pipeline/deduplication.py:223`). „Dialoge zu Gregor Schneiders Haus“ / „Dialoge zu Thomas Schütte Haus“ bleibt getrennt, weil der Stamm „schneider“ im anderen Titel fehlt (`tests/test_titel_genitiv.py:26–29`).

Verschiedene Events können damit zusammenfallen, wenn Titel sich nur um ein solches „s“ unterscheiden und der Rest nah genug ist. Die Dublettenwege begrenzen das zusätzlich:

- `aehnliches_event` verlangt denselben Tag und `_ort_passt`, danach Titel oder Bandname, danach die Uhrzeitregel (`pipeline/deduplication.py:257–278`). Verschiedene Quellen: fehlende Uhrzeit oder höchstens 120 Minuten (`:275–277`, `:228`).
- `deduplizieren` vergleicht Ähnlichkeit nur innerhalb desselben Tages (`:682–686`). Aufgerufen in `main.py:294–295`.
- Speichern: `bester_treffer` über den Tagesbestand (`database/client.py:776`, `pipeline/deduplication.py:413–425`).
- `pipeline/dubletten_sql.py:124` und `pipeline/quellen_nachziehen.py:120` nutzen denselben Ähnlichkeitsweg.
- `spannen_treffer` vergleicht `titel_norm` exakt und ausdrücklich nicht `_titel_passt` (`pipeline/deduplication.py:392`, `:404`; `database/client.py:785–788`). Die neue Regel wirkt dort nicht.

Enger ist die Adress-Ergänzung nicht. `adresse_finden` ruft `_titel_passt` direkt auf, nur mit gleichem Datum, ohne Ortsvergleich (`pipeline/adressen_ergaenzen.py:194–198`). Der Titel braucht mindestens zwei Kernwörter (`:194`). Übernommen wird die Adresse nur, wenn alle Titeltreffer dieselbe Straße meinen (`:99–113`, `:199–201`). Ein lockerer Titelvergleich kann damit am selben Tag eine Adresse von einem anderen Ort holen, falls die Adressen nicht widersprechen. Das ist Befund Nr. 1.

„haus“ endet auf „s“, hat aber vier Zeichen und wird nicht gekürzt (`pipeline/deduplication.py:223`). Der Anlass hängt an „schneiders“, nicht an „haus“.

## 2. Wo die Regel greift

`_titel_passt` prüft in dieser Reihenfolge: leere Kerne falsch, gleiche Kerne wahr, bei Trenner `|` oder `·` die Teile, dann „ein Kern enthält den anderen“ ab zwei Wörtern, erst danach `_genitiv_angleichen`, dann Jaccard (`pipeline/deduplication.py:193–213`). Der Aufruf steht nur vor dem Jaccard-Vergleich (`:212`).

Die Teilmengenregel sieht die Rohkerne (`:208–210`). „Gregor Schneider Haus“ steckt nicht in „Führung Ausstellung Gregor Schneiders Haus extra“. Nach dem Angleichen wäre die kurze Menge Teilmenge; Jaccard bleibt 0,50, `_titel_passt` bleibt falsch. Dasselbe Muster: „Sibel Schick Gespraech“ / „Sibel Schicks Gespraech Museum heute extra“ (Jaccard 0,50) und „Jazz Talk“ / „Jazz Talks Abend extra lang titel“ (0,33). „Gregor Schneiders Haus“ / „Gregor Schneider Haus Fuehrung“ wird trotzdem wahr, weil Jaccard nach dem Angleichen genau 0,75 erreicht. Der Anlass selbst hat gleich große Kerne und braucht die Teilmengenregel nicht.

`_teile_passen` vergleicht Teile ohne Angleichen: gleiche Menge, oder die kleinere steckt in der größeren ab zwei Wörtern bzw. als ein Wort ab fünf Zeichen (`pipeline/deduplication.py:142–147`). `_teile_passen({schneiders, haus}, {schneider, haus})` ist falsch. `_titel_passt` von „Extra | Gregor Schneiders Haus“ gegen „Anders | Gregor Schneider. Haus“ bleibt falsch: kein Teil ist gleich, die Teilmengenregel der Rohkerne greift nicht, Jaccard der ganzen Kerne bleibt unter 0,75. „Talk | Gregor Schneiders Haus“ gegen „Talk | Gregor Schneider Haus“ kann schon über den gleichen Teil `{talk}` wahr werden (`:144`, `:205–207`), ohne Genitiv. Fehlt dasselbe Problem dort? Ja, sobald kein anderer Teil schon trägt und Jaccard nach dem Angleichen unter 0,75 bliebe. Das ist Befund Nr. 2.

Der Anlass-Titel hat keinen Trenner. Für die vier Samstagspaare reicht der Jaccard-Weg.

## 3. Bestand

Der Handoff sagt: über den sichtbaren Bestand ab 01.12. ändern sich nur die meet+talk-Paare am 05., 12., 19. und 26.12. (`docs/handoff/scraper.md:130–132`). Die 7.981 Zeilen habe ich nicht nachgezählt.

Öffentlich passen die vier Samstage zum Anlass. Am 05.12., 12.12. und 19.12. stehen weiter beide Seiten: Kunsthalle ohne Uhrzeit, Titel mit „Schneiders“, Kategorie Community; Rausgegangen mit 13:30, Titel mit „Schneider.“, Kategorie Kultur. Beispiel 12.12.: `https://diesdas.events/event/community/meet-talk-dialoge-zu-gregor-schneiders-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-12` und `https://diesdas.events/event/kultur/meet-talk-dialoge-zu-gregor-schneider-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-12` (Bild-ID `33e5a73e-d0ab-4009-a805-2726497e38dc`). Der 22.12. ist ein Dienstag; die Rausgegangen-Reihe nennt als letzten Termin den 19.12. Die Kunsthalle-Termine 02.01., 09.01. und 16.01.2027 stehen ohne Rausgegangen-Gegenstück; der Rausgegangen-Slug vom 02.01. liefert 404.

Dass in einem Bestand dieser Größe nur diese eine wiederkehrende Titelpaarung kippt, ist plausibel: beide Kerne müssen sich nach dem Angleichen zu mindestens 0,75 decken, und der Stamm muss genau auf der anderen Seite stehen. Andere Paare mit Plural-s oder Namen auf -s können trotzdem kippen, siehe Abschnitt 1. Ohne die Datenbank bleibt offen, ob der Handoff solche Paare übersehen hat.

## 4. `database/dubletten_2026-12-22.sql`

Die Datei enthält ein Paar, 26.12. (`database/dubletten_2026-12-22.sql:8–11`). Behalten wird `e456781a-d439-429a-bb94-fc10bbd01b5b` (Kunsthalle, ohne Uhrzeit), ausgeblendet `9ee1b0a8-6466-49f1-924a-25d3c683b15e` (Rausgegangen, 13:30). Die behaltene ID steht live auf der Kunsthalle-Eventseite und auf der Reihenseite. `https://diesdas.events/event/e456781a-d439-429a-bb94-fc10bbd01b5b` zeigt den Kunsthalle-Titel. `https://diesdas.events/event/9ee1b0a8-6466-49f1-924a-25d3c683b15e` liefert 404.

Kunsthalle Düsseldorf hat Rang 1 (`pipeline/quellen_rang.py:69`), Rausgegangen Rang 5 (`:52`). Der Generator sortiert den besseren Rang nach vorn (`pipeline/dubletten_sql.py:120–121`). Die behaltene Zeile hatte keine Uhrzeit, die Dublette 13:30; deshalb setzt das SQL `uhrzeit = d.uhrzeit` (`:172–173`, Datei `:9`). Leere Felder Bild, Beschreibung, Preis und Adresse kommen per `COALESCE` von der Dublette (`pipeline/dubletten_sql.py:171`, Datei `:9`). Danach `abgelehnt = true` für die Dublette (Datei `:10`).

Die Weiterleitung zeigt auf `/event/community/meet-talk-dialoge-zu-gregor-schneiders-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-26` (Datei `:11`). Die behaltene Zeile ist live Kategorie Community; `kategorie_web` lässt `community` stehen (`pipeline/indexnow.py:37–41`, `pipeline/dubletten_sql.py:104–105`). Der Rausgegangen-Slug war Kategorie Kultur; das Ziel folgt der behaltenen Zeile, das ist richtig. Live leitet `/event/kultur/meet-talk-dialoge-zu-gregor-schneider-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-26` bereits auf die Community-Seite der Kunsthalle. Die SEO-Tabelle greift über den Slug (`web/lib/seo-entscheidungen.ts:8–16`, `web/proxy.ts:125–131`).

Wiederholbar im gleichen Sinn wie `database/dubletten_2026-11-27.sql`: eine Transaktion, `ON CONFLICT (event_id)` schreibt Aktion, Ziel und `entschieden_am` neu (Datei `:5`, `:11`, `:14`). Das zweite `UPDATE` setzt `abgelehnt = true` ohne Zusatzbedingung; ein zweiter Lauf ändert daran nichts. Das erste `UPDATE` setzt die Uhrzeit erneut auf den Wert der Dublette. Solange die Dublettenzeile 13:30 trägt, bleibt das Ergebnis gleich.

Der Generator lädt sichtbare Events ab heute (`pipeline/dubletten_sql.py:223`, `:57–59`). Am 22.12. liegt nur der 26.12. in diesem Fenster. Die Paare vom 05., 12. und 19.12. bleiben öffentlich doppelt; das folgt aus dem Generator, nicht aus einem Fehler dieser Datei.

Während der Prüfung zeigte die Reihenseite den 26.12. schon mit 13:30 und Preis 0,00 bis 4,00 €. Die Eventseite derselben ID zeigte noch „Uhrzeit siehe Veranstalter“. Die Reihe liest die Datenbank direkt (`web/lib/reihen.ts:37–47`), die Eventseite zuerst den Pool (`web/lib/daten.ts:329–337`); beide Caches dürfen bis 3600 s alt sein (`web/lib/reihen.ts:28–29`, `web/lib/daten.ts:266–268`). Für die Bewertung der SQL-Datei zählt der Dateiinhalt. Ob das SQL schon ausgeführt wurde, habe ich nicht in der Datenbank geprüft.

## 5. Tests

`tests/test_titel_genitiv.py`: 4 Tests, grün.

- Anlass: `_titel_passt` der beiden meet+talk-Titel (`:18–19`).
- Lauf: `deduplizieren` behält die Kunsthalle-Zeile (`:21–24`).
- Andere Wörter bleiben getrennt: Schneiders/Schütte, Chors/Orchesters (`:26–29`).
- Kurze Wörter: Mars/Mar (`:31–33`).

Gegenprobe ohne Dateiänderung: `_titel_passt` im Speicher ohne den Aufruf von `_genitiv_angleichen`. Dann schlagen `test_meet_talk_passt` und `test_im_lauf_eine_zeile` fehl, die beiden Negativtests bleiben grün. Die volle Suite `python -m unittest discover -s tests`: 1.454 Tests, OK.

Nicht enthalten, und für den Push nicht nötig: Plural Talks/Talk, Name Klaus/Klau, Teilmenge erst nach dem Angleichen, `_teile_passen` mit Genitiv, der Adressweg ohne Ortsvergleich.

## Befunde

**Nr. 1, niedrig, die Regel kürzt jedes lange Wort auf -s, nicht nur den Genitiv.** `_genitiv_angleichen` streicht ein angehängtes „s“ bei mehr als vier Zeichen, sobald der Stamm im anderen Titel steht (`pipeline/deduplication.py:222–223`). „Open Air Talks“ passt damit zu „Open Air Talk“, „Klaus Abend Konzert“ zu „Klau Abend Konzert Extra“, „Abends Jazz Keller“ zu „Abend Jazz Keller Extra“. Die Dubletten brauchen weiter denselben Tag, passenden Ort und die Uhrzeitregel (`pipeline/deduplication.py:265–277`). Die Adress-Ergänzung prüft den Ort nicht (`pipeline/adressen_ergaenzen.py:194–198`). Vorschlag: Negativtests für Talks/Talk und Klaus/Klau ergänzen; falls solche Paare getrennt bleiben sollen, das Angleichen auf den Fall begrenzen, in dem das andere Wort wirklich der Genitivstamm ist, oder den Adressweg zusätzlich an den Ort binden.

**Nr. 2, niedrig, das Angleichen fehlt vor der Teilmengenregel und in `_teile_passen`.** `_genitiv_angleichen` läuft erst nach `klein <= gross` (`pipeline/deduplication.py:208–212`). „Gregor Schneider Haus“ bleibt von „Führung Ausstellung Gregor Schneiders Haus extra“ getrennt, obwohl die angeglichene Menge Teilmenge wäre und Jaccard 0,50 unter der Schwelle liegt. `_teile_passen` gleicht ebenfalls nicht an (`:142–147`); „Extra | Gregor Schneiders Haus“ passt nicht zu „Anders | Gregor Schneider. Haus“. Der Anlass hat gleich große Kerne ohne Trenner und wird über Jaccard geheilt (`:212–213`). Vorschlag: `_genitiv_angleichen` vor der Teilmengenregel und in `_teile_passen` anwenden, plus je einen Test für den längeren Genitiv-Titel und für zwei ungleiche Teile.

## Tests

`python -m unittest tests.test_titel_genitiv`: 4 Tests, OK. Gegenprobe ohne den Aufruf: 2 Fehlschläge. `python -m unittest discover -s tests`: 1.454 Tests, OK.

**pushfähig: ja**
