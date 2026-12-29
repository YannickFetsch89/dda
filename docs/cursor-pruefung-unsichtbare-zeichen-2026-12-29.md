# Cursor-Prüfung: Search-Console-Plan Schritt 1, unsichtbare Zeichen (29.12.2026)

Geprüft am 29.12.2026 auf `claude/fork-scraper-6874a2`, Commit `5804b5b`. Grundlage: `docs/plan-search-console-befunde-2026-12-29.md` auf `claude/reihen-jsonld`, Commit `e92522a`, Abschnitt „Schritt 1“. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. `tests.test_unsichtbare_zeichen` lief grün (6 Tests), dazu `tests.test_redaktion_feldschutz` und `tests.test_uhrzeit_verlegt_2026_12_10` (zusammen 38 Tests). Öffentlich gelesen: der Spielplan von dhaus.de; „Das NEIN­horn“ trägt dort weiter U+00AD (fünf Stellen im abgerufenen Text).

**Ergebnis:** vier Befunde, einer mittel, drei niedrig. pushfähig: nein.

## Zeichen und Hilfe

`UNSICHTBARE_ZEICHEN` ist U+00AD, U+200B und U+FEFF (`pipeline/unsichtbare_zeichen.py:14`). `ohne_unsichtbare` entfernt genau diese drei und lässt `None` stehen (`:18–20`). U+200C und U+200D bleiben, der Docstring nennt den Nullbreite-Verbinder in Emoji-Folgen (`:8`). Der Test hält „Das NEINhorn“ nach den drei Zeichen und die Folge 👨‍👩 (`tests/test_unsichtbare_zeichen.py:22–28`). Das trifft Schritt 1 (`docs/plan-search-console-befunde-2026-12-29.md:215–216`).

## Speichern

`_unsichtbare_entfernen` steht als erste Anweisung der Schleife in `events_speichern` (`database/client.py:787–791`). Danach entstehen `datensatz` und die lokalen Werte `titel`, `datum`, `ort` (`:793–815`). Schritt 0 liest den schon bereinigten Titel (`:821–822`), Schritt 1 filtert `.eq("titel", titel)` mit demselben Wert (`:827–833`). Schritt 1b vergleicht `_titel_norm` (`:857–858`, `:637`). Der Slug entsteht aus dem bereinigten Event (`:863–865`). Der Tagesabgleich bekommt `datensatz` (`:883–884`). Insert und Update schreiben `datensatz` bzw. die Anreicherung daraus (`:927`, `:942–960`). Im Titel fallen doppelte Leerzeichen weg; eine Beschreibung behält ihre Absätze (`:557–568`). `_ANREICHERBARE_FELDER` enthält `titel` nicht (`:46–56`); ein Treffer schreibt den gespeicherten Titel nicht zurück.

Die beiden Schreibstellen in `beschreibung_quellen` setzen `ohne_unsichtbare` (`pipeline/beschreibung_quellen.py:528`, `:775`). `categorizer` schreibt als Beschreibung den leeren String (`pipeline/categorizer.py:142`, `:321–322`). `quellen_nachziehen` kann eine leere Beschreibung aus dem frisch gescrapten Event füllen (`pipeline/quellen_nachziehen.py:123–131`, `:151–153`); das ist Befund 3. Der Admin speichert Titel und Beschreibung mit `trim` (`web/lib/admin/events.ts:50–55`); das Formular schickt nur geänderte Felder (`web/app/admin/events/[id]/bearbeiten.tsx:108–115`). Beim ersten Ändern von Titel, Datum, Uhrzeit oder Ort wird der bisherige Titel nach `abgleich_titel` kopiert (`web/lib/admin/events.ts:198–202`).

Ohne Redaktionsänderung findet der Lauf eine noch unbereinigte Zeile über den Slug: `slug_erzeugen` wirft U+00AD schon weg, der Slug von „Das NEIN­horn“ und „Das NEINhorn“ ist gleich. Mit der FakeDb blieb eine solche Zeile eine Zeile, der gespeicherte Titel behielt das Zeichen. Das Fenster zwischen Deploy und SQL bleibt für unveränderte Zeilen bei einer Zeile.

## Schritt 0 und `abgleich_titel`

Schritt 0 sucht `.eq("abgleich_titel", titel)` (`database/client.py:384–388`). Nach der Bereinigung ist `titel` ohne U+00AD. `abgleich_titel` bleibt der Wert vom Zeitpunkt der Redaktionsänderung. Die SQL setzt nur `events.titel` und `events.beschreibung` (`database/unsichtbare_zeichen_2026-12-29.sql:54`, `:63`).

Nachgestellt mit derselben FakeDb wie die Speichertests, Adresse `https://www.dhaus.de/programm/spielplan/das-neinhorn/2985/` (vierstellige Kennnummer, `url_ist_eigen` bleibt wahr):

- Redaktion hat nur den Titel geändert, Uhrzeit gleich, `abgleich_titel` noch mit U+00AD: eine Zeile. Der Slug trifft.
- Redaktion hat nur die Uhrzeit geändert: eine Zeile. Schritt 1b trifft über `_titel_norm`.
- Redaktion hat den Ort geändert, Slug unverändert: eine Zeile. Der Slug trifft.
- Redaktion hat das Datum geändert, Slug unverändert: eine Zeile. Der Slug trifft.
- Redaktion hat Titel und Uhrzeit geändert, `abgleich_titel` noch mit U+00AD: zwei Zeilen. Die neue Zeile trägt den bereinigten Titel, die Uhrzeit der Quelle und den Slug mit `-b`. Dieselbe Lage mit schon bereinigtem `abgleich_titel` bleibt eine Zeile, Schritt 0 trifft.

Schritt 1 verlangt denselben Anzeigetitel. Schritt 1b verlangt denselben normalisierten Anzeigetitel. Schritt 2 verlangt dieselbe Uhrzeit oder eine fehlende (`database/client.py:693`). Schritt 3 verlangt bei derselben Quelle dieselbe Uhrzeit (`pipeline/deduplication.py:296–302`). Wenn Titel und Uhrzeit beide von der Quelle abweichen, trägt nur Schritt 0. Das ist Befund 1.

## Normalisierer

Die im Plan genannten Stellen rufen `ohne_unsichtbare` vor der Zerlegung: `deduplication._woerter` (`pipeline/deduplication.py:110`), `titel_norm` (`:410`), `client._titel_norm` (`database/client.py:554`), `beschreibung_quellen._woerter` (`pipeline/beschreibung_quellen.py:68`), `ortsnamen.schluessel` (`pipeline/ortsnamen.py:111–112`), `ort_zuordnung.woerter` (`pipeline/ort_zuordnung.py:60–61`). `titel_kern` läuft über `_woerter` (`deduplication.py:121`). Der Test vergleicht alle sieben mit „Das NEINhorn“ (`tests/test_unsichtbare_zeichen.py:10–17`, `:32–36`). `clubs_profil._woerter` bleibt ohne die Hilfe (`scraper/orte/clubs_profil.py:466–467`), wie Schritt 1 es ausnimmt (`docs/plan-search-console-befunde-2026-12-29.md:227–228`). `comedy_club` nutzt `[a-z0-9]+` für den Host einer Supabase-Adresse (`scraper/tier2/comedy_club.py:38`).

Im Scraper-Lauf zerlegen weitere Stellen mit derselben Zeichenklasse, ohne die Hilfe. `deduplication._url_woerter` teilt mit `[^a-z0-9]+` (`pipeline/deduplication.py:341–342`); das ist Befund 2. `ort_zuordnung.schluessel` und `beschreibung_quellen.ort_website` streichen bzw. ersetzen Nicht-ASCII bzw. alles außer `[a-z0-9]` (`pipeline/ort_zuordnung.py:91–94`, `pipeline/beschreibung_quellen.py:143`); U+00AD fällt dort schon weg. `adressen_ergaenzen._namens_woerter` nutzt `[a-zäöüß0-9]+` (`pipeline/adressen_ergaenzen.py:244`) und liegt außerhalb der Planliste. `deduplication._normalisiere_schluessel` streicht Zeichen, die nicht `\w` sind (`pipeline/deduplication.py:645–648`); U+00AD fällt weg, die beiden Titelhälften bleiben ein Wort. `quellen_nachziehen` nutzt diesen Schlüssel (`pipeline/quellen_nachziehen.py:113–114`). `dubletten_sql` vergleicht über `bester_treffer` (`pipeline/dubletten_sql.py:31–34`), also über die bereinigten Wortlisten.

## SQL

`database/unsichtbare_zeichen_2026-12-29.sql` ist wiederholbar: ein zweiter Lauf findet nur Zeilen, deren bereinigter Titel mit einer anderen Zeile kollidiert, und lässt sie stehen (`:8–9`, `:54–60`). Es gibt keine temporäre Tabelle. Die Reihenfolge steht im Kopf: Deploy, dann diese Datei, dann `python -m pipeline.dubletten_sql` (`:5–6`). Slugs kommen in keinem `UPDATE` vor (`:54`, `:63`).

Die Titelbereinigung entfernt die drei Zeichen, zieht Mehrfachleerzeichen zusammen und schneidet Ränder (`:20`, `:46`). Die Beschreibung verliert nur die drei Zeichen (`:63`). `U&'\00AD\200B\FEFF'` ist die PostgreSQL-Schreibweise mit vier Hex-Ziffern je Zeichen.

Der Wächter gegen `events_titel_datum_ort_uhrzeit_key` vergleicht Ort und Uhrzeit mit `IS NOT DISTINCT FROM` (`:57–60`). Zwei leere Uhrzeiten gelten dabei als gleich, passend zu `UNIQUE NULLS NOT DISTINCT` (`database/mehrere_uhrzeiten_2026-11-05.sql:34`). Zwei Schreibweisen desselben bereinigten Titels am selben Termin: `row_number` behält eine Zeile, sichtbar vor ausgeblendet, dann `erstellt_am`, dann `id` (`:47–50`, `:56`). `PARTITION BY` legt leere Uhrzeiten in dieselbe Gruppe. Ein leerer Resttitel wird übersprungen (`:56`).

Teil 1 zählt als Kollision nur eine andere Zeile, deren heutiger Titel schon dem bereinigten Titel gleicht (`:27–30`). Zwei noch unbereinigte Schreibweisen desselben Termins erscheinen dort mit Kollision 0. Teil 2 bereinigt trotzdem nur eine davon. Die Kontrolle zählt kommende sichtbare Titel und Beschreibungen und alle übrigen Zeilen (`:69–85`). Bleibt eine Kollision, steht sie in der dritten Zeile. `abgleich_titel` prüft die Kontrolle nicht; das gehört zu Befund 1.

Stand 29.12. im Kopf (106 Titel, 4 Beschreibungen, keine Kollision) habe ich in der Datenbank nicht nachgezählt (`:12–13`).

## Tests und Abnahme

Die sechs Tests decken die Hilfe, die sieben Normalisierer, das Zusammenlegen von Schauspielhaus und Rausgegangen im Lauf und zwei Speicherfälle (`tests/test_unsichtbare_zeichen.py:21–66`). Der Speichertest findet die schon bereinigte Zeile und schreibt kein Zeichen zurück; die neue Zeile heißt „K21 Sammlung“, die Beschreibung behält den Absatz. `speichern` setzt den Tagesbestand auf leer (`tests/test_uhrzeit_verlegt_2026_12_10.py:101–105`); der Treffer läuft über Schritt 1 oder den Slug. Schritt 0 mit unbereinigtem `abgleich_titel` fehlt. Das ist Befund 4.

Die Abnahme von Schritt 1 verlangt nach SQL und Nachlauf: kein kommendes Event mit den drei Zeichen in Titel oder Beschreibung, Seitentitel der Reihe ohne das Zeichen, Meldung des Nachlaufs, grüne Python-Tests (`docs/plan-search-console-befunde-2026-12-29.md:240–242`). Die SQL-Kontrolle deckt die erste Forderung für sichtbare kommende Zeilen (`database/unsichtbare_zeichen_2026-12-29.sql:69–79`). Die Reihenseite liest `reihe.titel` (`web/app/reihe/[slug]/page.tsx:23`); der Wert wird erst mit der SQL sauber. Die Python-Tests sind grün. Den Nachlauf und die Live-Abnahme habe ich nicht ausgeführt.

## Befunde

**Nr. 1, mittel, Schritt 0 findet eine redaktionell geänderte Zeile nicht, solange `abgleich_titel` das Zeichen trägt.** Die Schleife bereinigt den eingehenden Titel vor Schritt 0 (`database/client.py:791`, `:821–822`). Schritt 0 vergleicht ihn unverändert mit `abgleich_titel` (`:387`). Die SQL bereinigt `abgleich_titel` nicht (`database/unsichtbare_zeichen_2026-12-29.sql:54`). Hat die Redaktion Titel und Uhrzeit geändert, treffen Schritt 1, 1b, der Slug und der Tagesabgleich die Zeile nicht. Der Lauf legt eine zweite sichtbare Zeile an. Nachgestellt mit der FakeDb: aus einer Zeile werden zwei; mit bereinigtem `abgleich_titel` bleibt eine. Eine reine Titeländerung bei gleicher Uhrzeit fängt der Slug noch ab. Vorschlag: `abgleich_titel` in derselben SQL mitbereinigen, oder Schritt 0 den gespeicherten Wert vor dem Vergleich bereinigen; den Fall Titel plus Uhrzeit in den Speichertest aufnehmen.

**Nr. 2, niedrig, `_url_woerter` zerlegt weiter am unsichtbaren Zeichen.** `url_ist_eigen` hält eine Adresse für die eigene Seite, wenn sie eine Kennnummer mit mindestens vier Ziffern trägt oder ein Titelwort von mindestens vier Buchstaben (`pipeline/deduplication.py:346–356`). `_url_woerter` teilt mit `[^a-z0-9]+` und ruft `ohne_unsichtbare` nicht (`:341–342`). „Das NEIN­horn“ und die Adresse `…/das-neinhorn/` ohne Kennnummer ergeben keinen gemeinsamen Wortteil; dieselbe Adresse mit `/2985/` gilt wegen der Ziffern als eigene Seite. Die Spielplan-Adressen in der Fixture tragen solche Nummern (`tests/fixtures/schauspielhaus_spielplan.html:21`). `_lauf_zeiten` liest die Titel vor der Bereinigung in der Schleife (`database/client.py:782–791`). Vorschlag: `_url_woerter` über `ohne_unsichtbare` führen.

**Nr. 3, niedrig, `quellen_nachziehen` kann eine unbereinigte Beschreibung schreiben.** Das Werkzeug scrapt die Quellen selbst, legt `events_speichern` nicht dazwischen und füllt eine leere Beschreibung aus dem Treffer (`pipeline/quellen_nachziehen.py:123–131`, `:151–153`, `:199`). `beschreibung_quellen` bereinigt seine beiden Schreibstellen (`pipeline/beschreibung_quellen.py:528`, `:775`). Vorschlag: dieselbe Hilfe in `_neu_aus_treffer` oder vor dem Schreiben.

**Nr. 4, niedrig, der Speichertest lässt Schritt 0 aus.** `BeimSpeichern` prüft eine schon bereinigte Zeile und eine neue Zeile (`tests/test_unsichtbare_zeichen.py:51–66`). Der Fall aus Befund 1 fehlt. Vorschlag: eine Zeile mit geändertem Titel und geänderter Uhrzeit, `abgleich_titel` mit U+00AD, und die Zusicherung, dass eine Zeile bleibt.

## Was trägt

Die Hilfe entfernt die drei geplanten Zeichen und lässt U+200D stehen. Die Bereinigung steht vor Schritt 0, Schritt 1, Slug, Tagesabgleich und dem Schreiben. Die genannten `[a-z0-9]+`-Normalisierer und die beiden Schreibstellen von `beschreibung_quellen` nutzen dieselbe Hilfe. `clubs_profil` bleibt ausgenommen. Die SQL ist wiederholbar, lässt Slugs stehen, fängt die Kollision mit leerer Uhrzeit und zwei Schreibweisen ab und hat Kontrolle und Reihenfolgehinweis. Die sechs neuen Tests sind grün.

**pushfähig: nein**
