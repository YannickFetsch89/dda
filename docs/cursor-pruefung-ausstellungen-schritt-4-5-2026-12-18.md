# Cursor-Prüfung: Ausstellungen, Schritt 4 und 5

Geprüft am 18.12.2026 auf `claude/fork-scraper-6874a2`, Commits `d755c8f` (Schritt 4) und `5c5a6cd` (Schritt 5). Schritt 3 ist auf dem Branch enthalten. Plan `docs/plan-ausstellungen-2026-12-10.md`, Umsetzungsnotizen D13–D18. Kein Code geändert.

**Ergebnis:** keine neuen Befunde. pushfähig: ja.

## 1. Kulturportal (D13)

`endDate` wird gelesen, bevor über den Beginn entschieden wird (`kulturportal.py:174–178`, `:186–191`). `json_ld_zeitfelder` lässt einen Beginn ab heute unverändert (Uhrzeit bleibt, kein `ende_offen`) und eine laufende Ausstellung nur mit Ende ab heute stehen: echter Beginn, keine Uhrzeit, `ende_offen` false (`laufzeit.py:154–158`). Fehlt beim Beginn das Jahr (`jahr_fehlt`, `:135`, `:166`), wird die laufende Fassung verworfen (`:189`); ein künftiger Termin ohne Jahr bleibt wie bisher. Die Jahresschätzung nutzt das übergebene `heute` (`:162–164`).

Das Fenster sitzt auf `datum` (`:348–349`). Bei einer laufenden Ausstellung ist das der Beginn, auch in der Vergangenheit; das Ende hinter dem Fenster fällt nicht heraus. Tests: laufend bleibt, vorbei und ohne Ende fallen weg, künftig wie bisher, Text ohne Jahr nicht als Laufzeit (`tests/test_kulturportal_laufzeit.py:22–40`).

## 2. Seitenformat und Nachladen (D15)

`_event_json` probiert zuerst das Vue-Element `<tb-w-event-detail :event='…'>`, dann `data-tb-detail-event`, und nimmt die Fassung mit `datesCache` (`visitduesseldorf_fuehrungen.py:209–233`). Kaputtes JSON wird übersprungen (`:226–227`). Liefert keine Fassung ein Objekt, gibt `_event_lesen` `None` zurück (`:242–245`). Im normalen Zweig bleibt dann der alte Stand, `lastmod` wird nicht auf den neuen Stand gesetzt, und nach `MAX_FEHLVERSUCHE` (2) je `lastmod` ruht die Seite (`:411–424`, `:98`).

`_event_lesen` schreibt `datesCache`, `firstDate`, `lastDate` und `dateIntervals`. Der Schlüssel `firstDate` steht immer, auch wenn der Wert leer ist (`:261–277`). Seiten ohne Termine haben danach ein leeres `datesCache` und den Schlüssel; sie werden nicht noch einmal als „ohne Termine“ erkannt.

Führungen wertet weiter `_event_aufbereiten` aus dem `datesCache` aus (`:315–318`). `ausstellung_ohne_spanne` lässt Führungen aus (`:301`). Eine Führung ohne Termine im alten Stand fällt unter `ohne_termine_gelesen` (`:288–293`) und wird mit den Seiten ohne Termine nachgeladen.

`seiten_laden`: zuerst geänderte Seiten, neueste `lastmod` zuerst, höchstens 200 (`:401–411`). Danach, nur im Rest des Kontingents, Ausstellungen ohne den Schlüssel `firstDate`, danach Seiten ohne Termine (`:433–444`). Ein Erfolg schreibt `roh` und lässt `lastmod` stehen (`:449`). Der Schlüssel verhindert, dass dieselbe Seite jeden Lauf wieder kommt. Ein Fehlschlag lässt den alten Stand und versucht es beim nächsten Lauf erneut (`:447–448`); das ist ein einzelner Platz, kein zweites Vollladen des Speichers. `CACHE_VERSION` bleibt unverändert. Der Test prüft die Reihenfolge neu → Ausstellung → Seite ohne Termine und das stehenbleibende `lastmod` (`tests/test_visit_ausstellungen.py:110–131`).

## 3. VisitDüsseldorf-Regel (D16)

`ist_ausstellung_mit_laufzeit` verlangt Beginn vor Ende, das Wort „ausstellung“ in einer Toubiz-Kategorie, keine Dauerausstellung im Titel und mindestens eine Wochen- oder Tagesregel (`visitduesseldorf.py:95–106`). Abgesagte und geschlossene Regeln zählen nicht (`:89–92`). Theater, Markt und Festival ohne dieses Wort bleiben Tageszeilen; Hamlet im Test auch (`test_visit_ausstellungen.py:79–82`). „Sammlung“ mit echtem Ende bleibt drin (Porzellan, `:74–77`). Führungen sind schon vorher außen vor (`:214–215`).

Das Fenster gilt für den Beginn (`erster <= enddatum`) und das Ende (`letzter >= heute`); der Beginn darf vor heute liegen (`:161–167`). Liegt der Beginn hinter dem Fenster, gibt es keine Spanne (`:84–87`).

Einzeltermine (`type` „none“) mit einer Uhrzeit, die nicht der Beginn einer Wochenregel ist, bleiben eigene Zeilen im Fenster (`:168–178`). Vernissage Rock im Apollo 18:00 bleibt neben der Spanne (`:68–72`). Eine Sonderöffnung zur gleichen Uhrzeit wie die Wochenregel geht in der Spanne auf; die beiden genannten Vernissagen liegen daneben.

`oeffnungszeiten` fasst höchstens drei Regeln zusammen und bricht bei mehr als 60 Zeichen auf „Öffnungszeiten auf der Seite des Hauses“ ab (`:135–152`). Leer wird der Hinweis dabei nicht. Die Spalte lässt höchstens 60 Zeichen zu (`database/uhrzeit_hinweis_2026-11-26.sql:8–9`).

## 4. Kopien im Lauf (D14, D17)

`laufzeit_und_termin` trennt eine Spanne und einen Termin mit Uhrzeit (`deduplication.py:343–352`). Dieselbe Prüfung steht vor dem gewöhnlichen Zusammenführen und in `bester_treffer` (`:647–651`, `:396`). Eine Vernissage gleichen Titels am Beginn-Tag bleibt eine zweite Zeile (`test_visit_ausstellungen.py:167–171`). Zwei Spannen, oder eine Spanne und ein Tag ohne Uhrzeit, fallen weiter zusammen.

`spannen_treffer` nimmt nur eine Haus-Zeile (Rang 1), ohne Uhrzeit, mit dem Tag in der Spanne und dem Titel normalisiert gleich (`:363–384`). `_titel_passt` wird nicht benutzt: „K20 Ausstellungseröffnung: Franz Marc“ bleibt (`:153–155`). Mehrere Spannen oder ein anderes Haus: kein Mix (`:157–161`). VisitDüsseldorf hat Rang 3 und ist kein Ziel (`:163–165`).

Ein Festival oder Markt wird davon nur getroffen, wenn ein Haus ihn als eine Spanne ohne Uhrzeit führt und Rausgegangen denselben normalisierten Titel an einem Tag der Spanne hat. Philara-Tageszeilen derselben Spanne sind mehrere Treffer; die Regel „genau eine“ mischt dann nicht (`:384`). Eine Eröffnung mit eigenem Titel trifft den Vergleich nicht.

Rausgegangen steht in `QUELLEN` zuletzt (`main.py:218–220`). Die Hauszeile liegt im Index, wenn die Kopie an die Reihe kommt (`deduplication.py:638–644`).

## 5. Speichern (D12d, D17)

`_laufzeit_und_termin` lässt die gleiche Quell-Seite nur noch zu, wenn die neue Lieferung die Spanne ist und die gespeicherte Zeile der Eintagstermin (`client.py:199–202`). Umgekehrt, gespeicherte Spanne und Vernissage derselben Visit-Seite, bleibt getrennt (`:196–198`). Der Test legt die zweite Zeile an und lässt die Uhrzeit der Ausstellung leer (`test_visit_ausstellungen.py:219–229`).

`_spannenbestand` lädt einmal je Lauf Zeilen mit `datum_bis` ab heute, nur wenn die Spalte `ende_offen` da ist, und behält sichtbare Laufzeiten ohne Uhrzeit (`client.py:365–390`). Abgelehnte Zeilen fallen weg (`:384`); der Test speichert die Kopie dann neu (`:213–217`). Der Treffer läuft über `spannen_treffer` mit `rang_gespeichert`, vor dem Insert (`:746–754`). Die Anreicherung geht durch `_anreicherungs_update_bauen`, der `redaktion_felder` ausnimmt (`:323–325` im selben Modul, Feldschutz unverändert). Danach wird `uhrzeit` aus dem Update genommen (`:780–781`), der Zähler `kopien` erhöht und am Ende geloggt (`:753–754`, `:829–830`). Preis und andere leere Felder dürfen dazu (`:205–211`).

## 6. SQL (D18)

`database/ausstellungen_visit_tageszeilen_2026-12-18.sql` ist PostgreSQL, wie die anderen Dateien für den Supabase-SQL-Editor: `jsonb_array_elements` auf `events.quellen` (`quellen_spalte_2026-11-24.sql:16`), `regexp_matches`, `UPDATE … RETURNING`, `ON CONFLICT (event_id)`.

Die Spanne muss sichtbar sein, eine Laufzeit ohne Uhrzeit, Ende ab heute, und VisitDüsseldorf in `quellen` haben (`:25–30`). Je Visit-Seite genau eine solche Zeile, sonst nichts (`:32–33`, `:67–68`). Die Tageszeile muss dieselbe `quelle_url`, `quelle_name` VisitDüsseldorf und kein `datum_bis` haben, der Tag in der Spanne (`:76–80`). Eine Uhrzeit fliegt nur weg, wenn sie der Beginn einer Zeit im `uhrzeit_hinweis` ist (`:81–85`); „11–18“ liefert 11, nicht 18. Eine Vernissage um 18:00 bleibt. Ohne konkrete Zeiten im Hinweis bleibt jede Zeile mit Uhrzeit, weil `beginn` leer ist. Zeilen einer anderen Seite haben eine andere URL.

Ziel ist `/event/` plus Kategorie plus Slug (`:77`). Das erfüllt `event_seo_ziel_intern` (`event_seo_ziel_2026-11-05.sql:10–16`). Die Website leitet das mit 301 weiter (`web/proxy.ts:126–128`).

Zweiter Lauf: die Tageszeilen sind schon `abgelehnt` und kommen nicht wieder in die Auswahl. `ON CONFLICT` setzt die Weiterleitung neu. Teil 1 ist nur lesen, Teil 2 eine Anweisung, danach der Kontrollblock mit „ok“-Zeilen (`:94–136`). Ausführen erst nach dem ersten Lauf mit Schritt 5, wie im Kopf der Datei.

## 7. Abnahme Schritt 5

Die Abnahme im Plan (Abschnitt 5) ist erfüllbar, nicht schon mit dem Commit allein.

- Bierbrauer wird eine Zeile 01.10.2026–23.01.2027, ohne Uhrzeit, Hinweis „Di–Fr 11–18 Uhr, Sa 11–17 Uhr“ (`test_visit_ausstellungen.py:60–66`). Der erste Lauf nach dem Deploy legt sie an.
- Die alten Visit-Tageszeilen leiten per 301 auf `/event/<kategorie>/<slug>` der Spanne um, sobald die SQL-Datei nach diesem Lauf ausgeführt ist (`ausstellungen_visit_tageszeilen_2026-12-18.sql:87–92`).
- W7 zählt Tage zwischen `datum` und `datum_bis` einer Hausquelle als abgedeckt (`quellen_kennzahlen.py:38–57`). Die Kunstsammlung ist Rang Haus (`quellen_rang.py:60`). Die K21-Spannen aus Schritt 2 decken die Zwischentage; Rausgegangen-Kopien desselben Titels gehen im Lauf in die Spanne und erzeugen keine eigene Lücke.

## Neue Befunde

Keine.

pushfähig: ja
