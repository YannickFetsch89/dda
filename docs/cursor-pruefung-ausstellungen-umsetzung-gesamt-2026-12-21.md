# Cursor-Prüfung: Ausstellungen, gesamte Umsetzung

Geprüft am 21.12.2026 auf `claude/fork-scraper-6874a2`, Commit `39028a8`. Gegenstand ist die Umsetzung der Schritte 1–7 aus `docs/plan-ausstellungen-2026-12-10.md` (Abschnitte 4.1–4.8, Q1–Q7, D1–D25), einschließlich der Aufräum-SQL nach der Behebung von Nr. 43 und 44. Kein Code geändert, SQL nicht ausgeführt, Bestand nicht gelesen.

Die Schritte 1–6 sind auf dem Hauptbranch live. Ungepusht sind die SQL-Datei, dieser Prüfstand und die Plan-/Handoff-Notizen zu Schritt 7. Die früheren Berichte bleiben die Einzelprüfungen; hier zählt das Zusammenspiel und der heutige Stand.

**Ergebnis:** Nr. 45 bleibt offen (niedrig). Ein neuer Befund, Nr. 46 niedrig. pushfähig: ja.

## Live am 21.12.2026

`/ausstellungen` antwortet mit 200 und steht in `/sitemaps/seiten.xml`. Die Seite nennt 10 laufende und 3 kommende Ausstellungen. Die vier Kunstsammlung-Ausstellungen stehen unter „Läuft gerade“ mit Haus und „ganztägig · läuft bis …“: Franz Marc bis 24.01. (`/event/kultur/franz-marc-die-suche-nach-einer-besseren-welt-k20-grabbeplatz-2026-09-12`), Playground bis 09.05., Thomas Schütte bis 11.04., Julia Phillips bis 29.08. Die Eventseite von Franz Marc zeigt „Samstag, 12. September bis 24.01.“, K20, ganztägig.

Die alte Laufdatum-Adresse aus dem Plan (`/event/kultur/franz-marc-die-suche-nach-einer-besseren-welt-kunstsammlung-nrw-2026-12-03`) antwortet mit 301, `Cache-Control: no-store`, Ziel `/event/kultur/franz-marc-die-suche-nach-einer-besseren-welt-k20-grabbeplatz-2026-09-12`. Dieselbe Weiterleitung gilt für `/event/kultur/playground-ein-spielplatz-im-museum-von-sonia-kazovsky-kunstsammlung-nrw-2026-12-03` auf die Playground-Ausstellung. Die 104 Weiterleitungen habe ich nicht einzeln aufgerufen.

## Schritte 1–5

`laufzeit_felder` setzt bei fehlendem Ende das rollierende Ende und `ende_offen`, ein Ende vor heute fällt weg (`scraper/utils/laufzeit.py:121–138`). `json_ld_zeitfelder` behält eine laufende Ausstellung mit Ende ab heute, echter Beginn, ohne Uhrzeit (`:154–158`). `laeuft_noch_filter` nimmt Beginn ab heute oder Ende ab heute (`:161–164`).

Die Kunstsammlung liest die Ausstellungsliste immer, die Detailseite für Haus und Spanne, und speichert eine Zeile mit `/de/exhibitions/` (`kunstsammlung.py:304–404`, `:592–616`). Dauerausstellungen fallen weg (`:332–334`). Der Kalender bleibt ein eigener Zweig (`:543–584`). Der Titel der Liste wird mit „. “ verbunden (`:266–275`, D4). Der Test erwartet „Julia Phillips“ ohne Untertitel (`tests/test_kunstsammlung_ausstellungen.py:32`); live steht derselbe Titel.

Stadtbüchereien lesen die HTML-Spanne (`stadtbuechereien.py:249–264`). Kulturportal liest `endDate` vor dem Datumsfilter (`kulturportal.py:174–191`). VisitDüsseldorf fasst eine Ausstellung mit Wochen- oder Tagesregel zu einer Spanne zusammen (`visitduesseldorf.py:155–167`). Ein Einzeltermin mit anderer Uhrzeit bleibt eine eigene Zeile; dieselbe Uhrzeit wie die Wochenregel geht in der Spanne auf (`:168–172`). Das war in der Prüfung von Schritt 4+5 so festgehalten.

Rausgegangen-Tageskopien mischt `spannen_treffer` nur bei normalisiert gleichem Titel, genau einer Haus-Spanne und ohne Übernahme der Uhrzeit (`pipeline/deduplication.py:363–384`, `:565–568`). Der Speicher-Rückfall lädt denselben Spannenbestand (`database/client.py:376–401`, `:758–766`). W7 deckt die Tage der Haus-Spanne ab (`pipeline/quellen_kennzahlen.py:34–61`).

## Schritt 6

`/ausstellungen` nimmt Laufzeit-Ausstellungen, laufend nach Ende, kommend nach Beginn (`web/lib/landing-listen.ts:46–64`, `web/app/ausstellungen/page.tsx:74–93`). Die Sitemap nimmt die Seite ab fünf Einträgen (`web/lib/sitemap-gruppen.ts:121–122`). `metaZeile` schreibt „läuft bis“ oder „Ende offen“, sobald der Beginn vor heute liegt (`web/lib/datum.ts:116–119`). Am Eröffnungstag fehlt das Ende auf der Karte unter „Läuft gerade“. Das ist Befund Nr. 46.

Die behobenen Befunde 41 und 42 sind nicht zurückgefallen: `vergangeneWochenendEvents` lädt `datum_bis ≥ Freitag` (`web/lib/daten.ts:208–209`), `/wochenende` rechnet mit den vergangenen Tagen (`web/app/wochenende/page.tsx:36`, `:52`); `alsEingabe` lässt `ganztaegig: null` (`web/lib/admin/rueckgaengig.ts:37`), `eingabenPruefen` nimmt den leeren Text als `null` (`web/lib/admin/events.ts:117–118`).

## Schritt 7

Die SQL steht nach der Behebung von Nr. 43 und 44. Teil 1, Teil 2, `offen` und `ohne_ziel` verwenden dieselbe Spanne und dieselbe Trefferregel (`database/ausstellungen_aufraeumen_2026-12-21.sql:28–48`, `:59–78`, `:95–124`). Die Titelregel verlangt das Haus oder den Ort „Düsseldorf“ ohne Adresse (`:46–47`, `:76–77`, `:112–113`, `:122–123`). Teil 2 bleibt eine Anweisung: Unterkategorie, Ausblenden, Weiterleitung (`:80–92`). Das Ziel ist `/event/` plus Kategorie plus Slug (`:68`), dieselbe Form wie in `ausstellungen_visit_tageszeilen_2026-12-18.sql:77`. Der Proxy antwortet mit 301 (`web/proxy.ts:125–131`), der Zwischenspeicher gilt 10 Minuten (`web/lib/seo-entscheidungen.ts:72`). Die Unterkategorie lässt `redaktion_felder` stehen (`:83–84`). `nachtragen` füllt nur leere Werte (`pipeline/unterkategorien.py:129–131`).

Die Hausregel ist weiter als das Haus. Das bleibt Nr. 45. Der Kopf der Datei sagt, VisitDüsseldorf und Kulturportal lieferten „Düsseldorf“ ohne Adresse (`:18–19`). Kulturportal tut das beim Rückfall (`kulturportal.py:201–204`, `:243`). VisitDüsseldorf setzt den Ortsnamen oder „Treffpunkt laut Visit Düsseldorf“ (`visitduesseldorf_fuehrungen.py:176–179`). Die 15 Visit-Zeilen vom 21.12. sind schon ausgeblendet.

Nach Anhang D traf die Ausführung vom 21.12. 104 Altzeilen der vier Ausstellungen (`docs/plan-ausstellungen-2026-12-10.md:980–984`). Die neue Kontrolle habe ich nicht ausgeführt. Teil 2 muss nicht erneut laufen.

## Tests

Python `tests.test_kunstsammlung_ausstellungen`, `tests.test_visit_ausstellungen`, `tests.test_laufzeit`, `tests.test_stadtbuechereien_ausstellungen`, `tests.test_kulturportal_laufzeit`: 79 Tests grün. Vitest `ganztaegig-ausstellungen.test.ts`, `ende-offen.test.ts`, `seo-entscheidungen.test.ts`: 43 Tests grün.

## Befunde

**Nr. 45, niedrig, weiter offen.** `Grabbeplatz` und `Ständehaus` stehen als Teilzeichenkette im Muster (`ausstellungen_aufraeumen_2026-12-21.sql:46`, `:76`, `:112`, `:122`). Die Kunsthalle speichert „Grabbeplatz 4, 40213 Düsseldorf“ (`kunsthalle.py:33`, `:218`). Der Zweig „Düsseldorf“ ohne Adresse gilt für jede Quelle (`allevents.py:210–212`, `:237`). Ein gleichnamiger Termin mit bekanntem fremden Ort bleibt draußen. Vorschlag unverändert: die beiden Ortsnamen nur zusammen mit K20, K21 oder Kunstsammlung; den Zweig „Düsseldorf“ auf VisitDüsseldorf und Kulturportal begrenzen.

**Nr. 46, niedrig, „läuft bis“ am Eröffnungstag.** Plan 4.5 verlangt je Karte das Haus und „läuft bis …“ (`docs/plan-ausstellungen-2026-12-10.md:266–267`). „Läuft gerade“ nimmt jede Ausstellung mit `datum <= heute` (`landing-listen.ts:61–62`) und zeichnet `EventKarte` ohne Zusatzzeile (`ausstellungen/page.tsx:78–80`). `metaZeile` setzt „läuft bis“ nur bei `datum < heute` (`datum.ts:116–119`). Am Eröffnungstag steht die Ausstellung unter „Läuft gerade“ mit „Heute · ganztägig“, ohne Ende. „Eröffnet bald“ setzt das Ende als `grund` (`page.tsx:35–36`, `:89`). Die Eventseite zeigt die Spanne (`event/[kategorie]/[slug]/page.tsx:99–101`). Live am 21.12. beginnt keine der laufenden Ausstellungen an diesem Tag; Franz Marc zeigt „läuft bis 24.01.“. Vorschlag: unter „Läuft gerade“ dieselbe Zusatzzeile wie bei „Eröffnet bald“, oder in `metaZeile` das Ende schon bei `datum <= heute`.

## pushfähig: ja
