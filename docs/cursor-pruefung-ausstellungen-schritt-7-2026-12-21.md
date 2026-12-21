# Cursor-Prüfung: Ausstellungen, Schritt 7

Geprüft am 21.12.2026 auf `claude/fork-scraper-6874a2`, Commit `0282263`. Gegenstand ist `database/ausstellungen_aufraeumen_2026-12-21.sql`, Plan `docs/plan-ausstellungen-2026-12-10.md`, Abschnitt 4.6, Q5, Anhang D „Schritt 7“, D24 und D25. Kein Code geändert, SQL nicht ausgeführt.

Die Datei war vor dieser Prüfung schon gelaufen. Laut Plan: Kontrolle 4× „ok“, 104 Weiterleitungen, Unterkategorie der vier Ausstellungen „ausstellungen“, 301 live geprüft. Den Bestand habe ich nicht noch einmal gelesen. Die Zahlen 72 + 15 + 15 + 2 stehen in Anhang D (`docs/plan-ausstellungen-2026-12-10.md:978–982`).

**Ergebnis:** zwei Befunde, Nr. 43 mittel und Nr. 44 niedrig. pushfähig: nein.

## 1. Auswahl

Zielzeile ist eine sichtbare Kunstsammlung-Zeile mit `quelle_url` auf `…/de/exhibitions/…` und `datum_bis > datum` (`ausstellungen_aufraeumen_2026-12-21.sql:31–32`, `:58–59`, `:90–91`). `quelle_name` ist derselbe Text wie im Scraper (`kunstsammlung.py:48`). Die vier Detailseiten der Vorlage sind Franz Marc, Playground, Julia Phillips und Thomas Schütte (`tests/fixtures/kunstsammlung_ausstellungen.json`). Gespeichert wird der Titel mit Punkt zwischen den Zeilen, außer Thomas Schütte hat nur eine Zeile (D4; Vorlage: „Franz Marc“ / „Die Suche nach einer besseren Welt“, „Playground“ / „Ein Spielplatz …“, „Julia Phillips“ / „Preisträgerin …“, „Thomas Schütte“).

Eine Altzeile muss sichtbar sein, kein `datum_bis` haben und vor `CURRENT_DATE` liegen (`:38`, `:64`, `:96`). Künftige Termine und Zeilen mit Laufzeit fallen damit heraus. Danach gilt eine von zwei Regeln:

- gleiche `quelle_url` wie die Ausstellung (`:39`, `:65`, `:97`). Der Kalender der Kunstsammlung setzt `/de/events/…` (`kunstsammlung.py:578`), der JSON-Zweig `/de/programm/…` (`:488`). Führungen, Workshops und Eröffnungen des Hauses haben deshalb nicht die Ausstellungsseite. Die 72 Laufdatum-Zeilen aus Anhang C hatten diese Seite.
- oder Tag in der Laufzeit und normalisierter Titel gleich dem ganzen Ausstellungstitel oder dem Teil vor dem ersten Punkt (`:40–41`, `:66–67`, `:98–99`). Rausgegangen speichert die eigene Adresse (`rausgegangen.py:232`), VisitDüsseldorf die eigene (`visitduesseldorf.py:193`). Diese Tageszeilen kommen nur über den Titel.

Führungen in der Kalendervorlage heißen „Ausstellungsführung: Franz Marc“ oder „Kuratorinnenführung: Franz Marc“ (`tests/fixtures/kunstsammlung_kalender.html`). Nach dem Entfernen der Satzzeichen bleibt das nicht „franzmarc“. Die Filmpremiere „ARTE-Filmpremiere: Franz Marc. Zwischen den Zeiten“ ebenso wenig. Die Kurztitel der vier Ausstellungen sind `franzmarc`, `playground`, `juliaphillips` und `thomasschütte`. Untereinander trifft eine Tageszeile nicht zwei dieser vier Titel. `DISTINCT ON (d.id)` behält eine Ausstellung, die gleiche Seite zuerst (`:35`, `:42`, `:62`, `:68`).

Die Titelregel prüft weder Ort noch Haus. Das ist Befund Nr. 43.

Die Eröffnung von Thomas Schütte am 13.11. liegt vor dem Beginn 14.11. Über den Titel greift sie nicht, weil der Tag außerhalb von `BETWEEN` liegt. Über die Seite greift sie nur, wenn ihre `quelle_url` die Ausstellungsseite ist. Der Kalender setzt diese Seite nicht.

## 2. Teil 1, Teil 2, Kontrolle

Teil 1, Teil 2 und die Kontrolle `offen` verwenden dieselbe Spanne und dieselbe Trefferbedingung (`:26–41`, `:53–67`, `:85–99`). Teil 1 liest nur. Teil 2 ist eine Anweisung: Unterkategorie, Ausblenden und Weiterleitung stehen in einem `WITH` (`:53–82`). Scheitert das `INSERT`, fallen die beiden `UPDATE` mit zurück. In PostgreSQL laufen datenändernde CTEs auch dann, wenn die Hauptanweisung sie nicht liest; `uk_neu` wird ausgeführt.

Wiederholbar: die Auswahl verlangt `abgelehnt = false`. Ein zweiter Lauf findet die schon ausgeblendeten Zeilen nicht. `ON CONFLICT (event_id)` setzt Aktion und Ziel neu (`:82`). Die Tabelle hat `event_id` als Schlüssel und `slug` eindeutig (`event_seo_2026-11-05.sql:10–11`).

Die Kontrolle meldet „Altzeilen ausgeblendet“ nur bei null offenen Treffern (`:108–110`) und die Unterkategorie nur, wenn jede ungeschützte Ausstellung „ausstellungen“ trägt (`:116–119`). Die vierte Zeile sagt `ok (n)`, sobald mindestens eine Laufzeit-Ausstellung da ist (`:121–123`). Die Weiterleitungszeile prüft nur ausgeblendete Zeilen mit der Seite einer Ausstellung (`:101–107`). Das ist Befund Nr. 44.

## 3. Weiterleitungen

Das Ziel ist `/event/` plus `kategorie` plus `slug` (`:62`), dieselbe Form wie in `ausstellungen_visit_tageszeilen_2026-12-18.sql:77`. Für diese vier Ausstellungen ist die Kategorie `kultur` (`kunstsammlung.py:50`, `:395`). Die Website bildet `family` auf `familie` ab (`kategorien.ts:55–56`); `kultur` bleibt `kultur`. Der Pfad erfüllt `zielErlaubt` (`seo-entscheidungen.ts:26–32`) und den CHECK `event_seo_ziel_intern` (`event_seo_ziel_2026-11-05.sql:10–16`).

`proxy.ts` liest die Entscheidung und antwortet mit 301 (`proxy.ts:125–131`). Der Matcher enthält `/event/:path*` (`:168`). Die Tabelle hängt am Slug (`seo-entscheidungen.ts:9–16`, `:48–54`). Eine Kette entsteht nur, wenn das Ziel selbst eine Entscheidung hat; der Proxy löst eine Stufe auf, der Browser folgt der nächsten. Ist die Ausstellung später ausgeblendet, liefert die Zielseite 404, weil die Abfrage `abgelehnt = false` verlangt (`pfad-pruefung.ts:182`, `daten.ts:159`). Ist die Ausstellung vorbei, bleibt die Seite online und zeigt den vergangenen Termin (`event/[kategorie]/[slug]/page.tsx:84`). Der Zwischenspeicher gilt 10 Minuten (`seo-entscheidungen.ts:72`, `:99`). Bis dahin kann eine alte Adresse noch die bisherige Antwort liefern.

## 4. Unterkategorie

Teil 2 setzt `ausstellungen` nur, wenn der Wert anders ist und `unterkategorie` nicht in `redaktion_felder` steht (`:71–74`). `nachtragen` lädt nur leere Unterkategorien und lässt geschützte Felder aus (`unterkategorien.py:129–131`). Ein gesetztes „ausstellungen“ füllt er nicht neu.

`vereinheitlichen` schreibt dagegen auch einen schon gesetzten Wert um, wenn ein anderer sichtbarer Termin mit gleicher Kategorie, gleichem Titel und gleichem Ort die Mehrheit hat (`:243–250`, `:197–207`). Geschützt ist nur `redaktion_felder`. Die SQL trägt `unterkategorie` dort nicht ein. Nach dem Ausblenden der Altzeilen bleibt die Ausstellung die sichtbare Zeile dieses Titels, solange kein zweiter sichtbarer Termin denselben Titel am selben Ort hat. Führungen haben andere Titel.

## 5. Syntax

`WITH` mit `UPDATE` und `INSERT` ist in PostgreSQL 15 eine Anweisung. `DISTINCT ON (d.id)` passt zu `ORDER BY d.id, …` (`:35`, `:42`). `regexp_replace(…, '[^a-z0-9äöüß]', '', 'g')` behält die Umlaute nach `lower()` (`:28–29`). `IS DISTINCT FROM` und `= ANY (COALESCE(redaktion_felder, '{}'))` sind gültig (`:73–74`). `CURRENT_DATE` folgt der Zeitzone der Datenbank; um Mitternacht kann „vor heute“ einen Tag von Berlin abweichen.

## Befunde

**Nr. 43, mittel, Titelregel ohne Ort.** Die zweite Regel nimmt jede sichtbare Zeile ohne `datum_bis`, deren Tag in der Laufzeit liegt und deren Titel normalisiert dem ganzen Titel oder dem Kurztitel gleicht (`ausstellungen_aufraeumen_2026-12-21.sql:40–41`). Ort, Haus und Quelle stehen nicht in der Bedingung. „Playground“ und „Franz Marc“ sind die Kurztitel (`:29`; Vorlage der Ausstellungsliste). Ein vergangener Einzeltermin eines anderen Hauses mit genau diesem Titel, im Zeitraum 25.4.2026–9.5.2027 bzw. 12.9.2026–24.1.2027, wird ausgeblendet und auf die Kunstsammlung umgeleitet. Führungen mit längerem Titel trifft die Regel nicht. Ob der Lauf vom 21.12. eine solche fremde Zeile erwischt hat, habe ich nicht am Bestand geprüft; die Simulation in Anhang D nennt nur die 104 Zeilen der vier Ausstellungen. Vorschlag: die Titelregel auf denselben Ort oder dasselbe Haus begrenzen, oder den Kurztitel nur zusammen mit K20, K21 oder Kunstsammlung zulassen. Rückweg für eine falsch getroffene Zeile: `abgelehnt = false` und die Zeile in `event_seo_entscheidungen` zu dieser `event_id` löschen. Die Unterkategorie der Ausstellung bleibt davon unberührt.

**Nr. 44, niedrig, Kontrolle der Weiterleitungen.** „Weiterleitungen vorhanden“ zählt nur ausgeblendete Zeilen ohne `datum_bis`, deren `quelle_url` eine der Ausstellungsseiten ist (`:101–114`). Die Tageszeilen von Rausgegangen, VisitDüsseldorf und Kulturportal haben andere Seiten und fallen aus dieser Prüfung. Nach Teil 2 sind sie trotzdem umgeleitet, weil Ausblenden und `INSERT` eine Anweisung sind (`:77–82`). Fehlt später eine solche Weiterleitung, kann die Kontrolle trotzdem „ok“ sagen. Vorschlag: dieselbe Titel- und Laufzeitregel wie in `offen`, aber auf `abgelehnt = true`, und fehlende Weiterleitung melden.

## Rückweg

Steht im Kopf der Datei (`:23`): `abgelehnt = false`, Eintrag in `event_seo_entscheidungen` löschen, Unterkategorie im Admin. Die Kennungen der 104 Zeilen stehen nach dem Lauf in `event_seo_entscheidungen`, Ziel ist der Pfad der jeweiligen Ausstellung. Eine Zeile, die Nr. 43 treffen konnte, erkennt man daran, dass Titel und Ort nicht zur Kunstsammlung gehören. Die vier Ausstellungen selbst hat Teil 2 nicht ausgeblendet; die Spanne verlangt `datum_bis > datum`, die Altzeile `datum_bis IS NULL`.

## pushfähig: nein
