# Cursor-Prüfung: Schauspielhaus-Müllzeilen

Geprüft am 19.12.2026 auf `claude/fork-scraper-6874a2`, Commits `cd37231` und `17836c2`. Diff gegen `claude/setup-project-structure-5QNOf`. Kein Code geändert, SQL nicht ausgeführt.

Gegenstand sind die beiden Commits: `scraper/tier2/schauspielhaus.py`, `database/schauspielhaus_muellzeilen_2026-12-19.sql`, die Tests und die Vorlage `tests/fixtures/dhaus_auszug_2027-01.html`.

`python -m unittest tests.test_bild_und_preis_2026_12_19 tests.test_schauspielhaus`: 15 Tests, OK. Zusätzlich die Januar-Vorlage einmal durch `_monatlichen_spielplan_scrapen` geschickt, weil der neue Test diesen Weg nicht nimmt.

**Ergebnis:** Befund 40, Schwere hoch. pushfähig: nein.

## 1. Selektor `.performance`

`.performance` steht vor den übrigen Selektoren (`scraper/tier2/schauspielhaus.py:617`). CSS nimmt damit nur das Klassenwort `performance`. `performance__infotext`, `performance__area` und `schedule__performance-wrapper` fallen heraus. Die Januar-Vorlage liefert 4 Container, alle `div.performance`. Die Telefonnummer im Touchtour-Hinweis (`tests/fixtures/dhaus_auszug_2027-01.html:57`) wird kein eigener Termin.

Die Dezember-Vorlage behält alle vier Vorstellungen, darunter Central Brücke und Kleines Haus (`tests/fixtures/dhaus_tag_2026-12-23.html:94`, `:127`). „Die Tür“ im Central bleibt (`dhaus_auszug_2027-01.html:118–121`). HALBZEIT im Foyer und die Fortbildung ohne Ortszeile bleiben als `div.performance` erhalten (`:16`, `:86–90`). Sonderformen tragen dieselbe Klasse: `performance--is-veranstaltung`, Gebärdensprache, Audiodeskription (`dhaus_tag_2026-12-23.html:80`, `:39`; `dhaus_auszug_2027-01.html:34`).

Fehlt `.performance`, laufen die weiteren Selektoren, danach Strategie 2 bis 4 (`schauspielhaus.py:618–684`). Eine Liste mit Termin-Link wird über Strategie 3 zum Container; `_event_aus_container` nimmt den Termin-Link und behält den Termin. Ein Rückfall-Container ohne Termin-Link und ohne die Klasse `performance` liefert `None` (`:400–405`). Auf den vorliegenden Spielplan-Vorlagen greift dieser Rückfall nicht, weil `.performance` trifft.

## 2. Termin-Link und Monatsseite

`_TERMINSEITE` erlaubt die Termin-Seite mit Monat und ohne Monat (`schauspielhaus.py:294–300`). `17836c2` hat das Monatssegment optional gemacht. Die November-Vorlage nutzt Adressen ohne Monat (`tests/fixtures/schauspielhaus_spielplan.html:21`, `:60`); `tests/test_schauspielhaus.py` bleibt grün.

Nur ein Link auf eine solche Seite wird `quelle_url` (`schauspielhaus.py:395–399`). Startseite, `tel:` und `mailto:` fallen weg. Eine Vorstellung ohne eigene Seite bekommt die Monatsseite, ohne Jahr und Monat die Spielplan-Übersicht (`:400–403`). HALBZEIT ohne Kontext `0, 0` erhält `https://www.dhaus.de/programm/spielplan/`. Jeder andere Container ohne Termin-Link wird verworfen (`:404–405`).

HALBZEIT und VOM RAUM ZUM SPIEL haben keinen Termin-Link (`dhaus_auszug_2027-01.html:18–19`, `:89–94`). Mit Kontext Januar 2027 wird die Monatsseite gesetzt. „Die Tür“ behält `/die-tuer/3216/` (`:121`). Die Touchtour behält den Link ihrer Vorstellung (`:51`). Ein fremder Link wird damit nicht zur `quelle_url`.

`select_one` nimmt den ersten Link mit `/programm/spielplan/` (`:395`). Ist dieser erste Link keine Termin-Seite, wird `link_el` verworfen (`:396–397`), auch wenn danach ein Termin-Link folgt. In den drei Vorlagen ist der Titel-Link der erste Treffer.

## 3. Deduplizierung und Speichern

`_deduplizieren` fasst über die Adresse nur noch Termin-Seiten zusammen (`schauspielhaus.py:1108`). Termine mit der Monatsseite bleiben getrennt, solange Titel, Datum oder Uhrzeit sich unterscheiden (`:1110`). HALBZEIT am 12.01. und VOM RAUM ZUM SPIEL am 28.01. bleiben so beide erhalten. Das ist richtig.

Der Monatslauf geht diesen Weg nicht zu Ende. `_monatlichen_spielplan_scrapen` überspringt jede schon gesehene `quelle_url` (`:753–756`) und gibt die Liste zurück, ohne `_deduplizieren` (`:762`). Mit der Januar-Vorlage bleiben 3 Termine: HALBZEIT, die Touchtour und „Die Tür“. VOM RAUM ZUM SPIEL fehlt, weil HALBZEIT dieselbe Monatsseite schon belegt hat. Dieselbe Vorlage über Container, `_event_aus_container` und `_deduplizieren` liefert alle 4 Termine. `scrape()` ruft den Monatslauf (`:1162–1165`) und dedupliziert erst danach (`:1203`). Der fehlende Termin kommt dort nicht mehr an.

Beim Speichern trifft Schritt 1 über Titel, Datum und Ort (`database/client.py:696–715`). Zwei Termine mit derselben Monatsseite und verschiedenem Titel bleiben zwei Zeilen. Die Monatsseite ist keine eigene Eventseite (`pipeline/deduplication.py:297–307`); Schritt 3 legt darüber keine fremden Titel zusammen. `_gleiche_hauptquelle` verlangt gleichen Namen und gleiche `quelle_url` (`client.py:216–220`). Die Bildregel gilt nur für die schon getroffene Zeile. Der Schauspielhaus-Scraper liefert kein Bild. `quelle_url` wechselt bei gleicher Quelle nicht; der Quellenwechsel setzt sie nur bei strikt besserem Rang (`:304–313`). Die Quellenliste übernimmt einen neuen Link desselben Namens (`pipeline/quellen_rang.py:224–226`). Deshalb richtet die SQL-Datei die gespeicherte `quelle_url`.

## 4. SQL

`database/schauspielhaus_muellzeilen_2026-12-19.sql` ist PostgreSQL. Teil 1 liest nur (`:15–21`). Teil 2a blendet Schauspielhaus-Zeilen mit `tel:` oder `mailto:` und einem Titel ohne drei Buchstaben aus und schreibt `gone` (`:24–32`). `gone` mit leerem Ziel erfüllt die Tabelle (`database/event_seo_2026-11-05.sql:12–17`). Die Website antwortet darauf mit 410 (`web/proxy.ts:132–137`). `ON CONFLICT (event_id)` macht den Eintrag wiederholbar. Ein zweiter Lauf trifft `abgelehnt = false` nicht mehr (`:28`).

Teil 2b setzt die zwei benannten Termine auf die Januar-Monatsseite, aber nur solange `quelle_url` noch die alte Adresse ist (`:53–54`). Die jsonb-Ausdrücke nehmen die alte Schauspielhaus-Adresse aus `quellen` und hängen die Monatsseite nur an, wenn sie fehlt (`:44–51`). `quellen` ist JSONB (`database/quellen_spalte_2026-11-24.sql:16`). Ein zweiter Lauf ändert nichts, weil die `WHERE`-Bedingung die alte Adresse verlangt. Ein Lauf nach der Korrektur, der die Monatsseite schon in `quellen` geschrieben hat, legt keinen zweiten Eintrag an.

Die Kontrolle prüft sichtbare Müllzeilen und die zwei Monats-Links (`:57–70`). Sie verlangt genau zwei Treffer. `quellen` prüft sie nicht.

Teil 2a hängt nicht am Titel „0211. 36 99 11“, sondern an `tel:`/`mailto:` und dem fehlenden Wort. Teil 1 zeigt jede `tel:`/`mailto:`-Zeile, auch mit Wort im Titel. Eine solche Zeile mit Titel bliebe sichtbar, und die Kontrolle meldete trotzdem `ok`. Die bekannte Müllzeile hat die Telefonnummer als Titel.

## 5. Tests

`SchauspielhausMuellTest` liest die Januar-Vorlage über Container, `_event_aus_container` und `_deduplizieren` (`tests/test_bild_und_preis_2026_12_19.py:97–102`). Er prüft: keine Telefonnummer, Links unter der Januar-Spielplanadresse, Monatsseite für HALBZEIT und VOM RAUM ZUM SPIEL, eigener Link für „Die Tür“, und `_ist_terminseite` mit und ohne Monat (`:104–123`).

`tests/test_schauspielhaus.py` ruft `_monatlichen_spielplan_scrapen` mit der November-Vorlage (`:17–18`). Dort hat jede Vorstellung eine eigene Termin-Seite, deshalb bleibt der Lauf grün.

Nicht abgedeckt: der Monatslauf mit zwei Terminen auf derselben Monatsseite, der Rückfall ohne `.performance`, und der Aufruf ohne Jahr und Monat. Der Monatslauf verliert VOM RAUM ZUM SPIEL, der Test sieht das nicht.

## Befund

**40 – hoch.** Der Monatslauf verwirft den zweiten Termin mit derselben Monatsseite. `_monatlichen_spielplan_scrapen` merkt sich jede `quelle_url` (`scraper/tier2/schauspielhaus.py:753–756`). HALBZEIT und VOM RAUM ZUM SPIEL bekommen beide `https://www.dhaus.de/programm/spielplan/2027-01/` (`:400–403`). In der Januar-Vorlage steht HALBZEIT zuerst (`tests/fixtures/dhaus_auszug_2027-01.html:2`), VOM RAUM ZUM SPIEL danach (`:73`). Der Lauf liefert VOM RAUM ZUM SPIEL nicht. `_deduplizieren` würde beide behalten (`schauspielhaus.py:1108–1110`), der Monatslauf ruft es nicht auf (`:762`). Vorschlag: im Monatslauf dieselbe Regel wie in `_deduplizieren` verwenden, also nur Termin-Seiten über die Adresse zusammenfassen, und den Januar-Auszug über `_monatlichen_spielplan_scrapen` prüfen.

## Was trägt

`.performance` lässt die Vorstellungen der Vorlagen stehen, einschließlich Central, Kleinem Haus, Foyer und der Termine ohne eigenen Link. `_ist_terminseite` erkennt Termin-Seiten mit und ohne Monat. Die SQL-Datei ist wiederholbar und setzt `gone` für die Müllzeile. Der Monatslauf muss die zweite Vorstellung mit der Monatsseite noch behalten.

pushfähig: nein

## Nachprüfung

Geprüft am 19.12.2026, Commit `ce23f46`, Diff gegen `17836c2`. Kein Code geändert. `python -m unittest tests.test_bild_und_preis_2026_12_19 tests.test_schauspielhaus`: 16 Tests, OK.

**Befund 40: behoben.**

`_monatlichen_spielplan_scrapen` sammelt jeden Container und übergibt die Liste an `_deduplizieren` (`scraper/tier2/schauspielhaus.py:745–753`). Die alte Schleife, die jede schon gesehene `quelle_url` verwarf, ist weg. `_deduplizieren` fasst über die Adresse nur Termin-Seiten zusammen (`:1104`). Die Monatsseite zählt dort nicht als Dublette. Gleicher Titel, gleiches Datum und gleiche Uhrzeit fallen weiter zusammen (`:1106–1107`).

Mit der Januar-Vorlage liefert der Monatslauf 4 Termine: HALBZEIT und VOM RAUM ZUM SPIEL mit `https://www.dhaus.de/programm/spielplan/2027-01/`, die Touchtour und „Die Tür“ mit ihren Termin-Seiten. Steht „Die Tür“ ein zweites Mal in derselben Vorlage, bleibt es bei diesen 4 Terminen. Zwei Einträge mit derselben Termin-Seite `/die-tuer/3216/` werden in `_deduplizieren` zu einem.

Die Dezember-Vorlage liefert weiter die vier Vorstellungen vom 23.12.: Hobbit 15:30 und 18:00, Freestyle Session Space, BLUTBUCH. Die November-Vorlage liefert weiter ihre vier Termine mit Adressen ohne Monat. Gegenüber `17836c2` kommt im Januar-Auszug VOM RAUM ZUM SPIEL dazu. Die Telefonnummer bleibt draußen, „Die Tür“ bleibt drin. Weitere Titel der beiden Vorlagen ändern sich durch diesen Commit nicht.

`test_monatslauf_behaelt_beide_termine_ohne_eigene_seite` ruft `_monatlichen_spielplan_scrapen` mit der Januar-Vorlage auf (`tests/test_bild_und_preis_2026_12_19.py:119–128`). Er verlangt HALBZEIT, VOM RAUM ZUM SPIEL und „Die Tür“ und schließt einen Titel mit „0211“ aus. Damit fällt der alte Monatslauf durch. Die Touchtour und die genaue Zahl der Termine prüft er nicht; der Lauf selbst liefert beide.

Keine neuen Befunde.

pushfähig: ja
