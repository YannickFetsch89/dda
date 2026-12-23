# Cursor-Prüfung: Visit-Kopien und Unterkategorie (SQL 22.12.2026)

Geprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `e66f872`. Gegenstand ist `database/ausstellungen_visit_kopien_2026-12-22.sql`, Plan `docs/plan-ausstellungen-2026-12-10.md`, Anhang B Nr. 57–60 und Historie 22.12. Kein Code geändert, SQL nicht ausgeführt. Die Datenbank wurde nicht abgefragt. Die Kennungen, Titel, Tage, Orte und Quellen stammen von den öffentlichen Eventseiten (`/bild/event/<uuid>`).

Die Datei soll nach `database/ausstellungen_visit_tageszeilen_2026-12-18.sql` laufen (`ausstellungen_visit_kopien_2026-12-22.sql:5–8`, Plan `:638`, Handoff `docs/handoff/scraper.md:127–128`). Am 22.12. stehen die Visit-Tageszeilen noch öffentlich: die Reihen GYM, I, etcetera, Reisinger, Seitenwechsel, Bierbrauer und Glück der Zukunft listen weiter einzelne Tage mit Uhrzeit, und die Tagesseite Hexenkessel vom 22.12. (`f8ef1016-…`, BiBaBuZe, 10:00) ist eine andere Zeile als die Laufzeit `720e6f0c-…`.

**Ergebnis:** ein Befund, Nr. 1 niedrig. ausführbar: ja – erst nach der Tageszeilen-SQL, Teil 1 vorher ansehen.

## 1. Teil A: die 13 Paare

Die Liste hat 13 Paare (`:26–39`, dieselbe Liste in Teil 2 `:55–68` und in der Kontrolle `:94–107`). Zwölf Kopien kommen vom Kulturportal, eine von Rausgegangen. Jede Kopie-Kennung, jeder Titel, jedes Datum und die Quelle stehen so auf der öffentlichen Seite. Die Kulturportal-Seiten nennen den Ort „Düsseldorf“, die Beschreibung nur „Ausstellung“, keine Uhrzeit. Das passt zum Scraper: ohne Haus fällt der Ort auf „Düsseldorf“, die Adresse bleibt leer (`kulturportal.py:193–204`, `:243`, Quellenname `:23`).

| Kopie | Tag | Titel | Ausstellung | Laufzeit live |
|---|---|---|---|---|
| `3ed9a9b1-…` | 28.10. | Adolf Bierbrauer: „Das innere Gesicht auf Reisen“ | `d54505e4-…` Maxhaus | 01.10.–23.01. |
| `79927dfb-…` | 15.11. | GYM. Fit mit Kunst | `21ef1cca-…` Kunstpalast | 05.11.–21.02. |
| `4746a253-…` | 15.11. | I, etcetera | `97d38845-…` Kunstverein | 18.09.–17.01. |
| `d8f56ff1-…` | 06.12. | I, etcetera | dieselbe | dieselbe |
| `b8ede020-…` | 20.12. | I, etcetera | dieselbe | dieselbe |
| `e732f25b-…` | 09.12. | In glänzender Gesellschaft – Die Porzellan-Sammlung van Meeteren | `6e25ec12-…` Hetjens | 03.12.–30.05. |
| `39db9925-…` | 15.11. | Julia Reisinger. Iniusta iustitia | `8fef78c2-…` Kunsthalle | 11.09.–17.01. |
| `1213104d-…` | 18.11. | Ruth Janßen: Das Frauencafé Hexenkessel | `720e6f0c-…` BiBaBuZe | 14.11.–09.01. |
| `171440ab-…` | 30.11. | dieselbe | dieselbe | dieselbe |
| `5853dbe7-…` | 03.12. | dieselbe | dieselbe | dieselbe |
| `7e24c373-…` | 17.12. | dieselbe | dieselbe | dieselbe |
| `c3979304-…` | 22.12. | dieselbe | dieselbe | dieselbe |
| `46288d5a-…` | 04.12. | Substantial Changes | `eefc8e1f-…` KAI 10 \| ARTHENA FOUNDATION | 03.12.–13.06. |

Jeder Kopientag liegt in der Laufzeit der zugeordneten Ausstellung. Die Spannen sind sichtbare Visit-Laufzeiten ohne Uhrzeit, Kategorie `kultur` (Pfad `/event/kultur/…`). Die Rausgegangen-Kopie hat denselben Titel, Ort „KAI 10“, Adresse Kaistraße 10, 00:00; die Ausstellung nennt „KAI 10 | ARTHENA FOUNDATION“ und dieselbe Adresse. Das ist dasselbe Haus. Die Visit-Tageszeile desselben Tages (`9bc49ec8-…`, 11:00, Ort mit ARTHENA) steht nicht in der Liste; die räumt die Tageszeilen-SQL.

Teil 2 nimmt eine Kopie nur, wenn sie sichtbar ist, kein `datum_bis` hat, von Kulturportal oder Rausgegangen kommt und ihr Tag zwischen Beginn und Ende der sichtbaren Spanne liegt (`:70–76`). Titel und Ort prüft Teil 2 nicht noch einmal. Das ist Befund Nr. 1.

Eigene Veranstaltungen mit anderem Titel bleiben draußen, weil die Liste fest ist und Teil 2 nur diese Kennungen liest: meet+talk zu Gregor Schneider (Rausgegangen, 12.12., 13:30), AfterWorkOut im Kunstpalast (eigener Titel, 18:00), TRAUM AUS GLAS von Klara Virnich (Rausgegangen, anderer Titel als die Laufzeit „Klara Virnich: Traum aus Glas“). „ATELIERFENSTER 1 Julia Reisinger“ und „Führung durch die Sonderausstellung Seitenwechsel“ habe ich auf der Live-Seite unter genau diesem Titel nicht gefunden; die Visit-Tageszeilen von Reisinger und Seitenwechsel tragen den Ausstellungstitel und gehören zur Tageszeilen-SQL, nicht in diese Liste. Der Kopf nennt sie zu Recht als eigene Termine (`:15–18`).

Eine weitere öffentliche Kulturportal-Seite mit demselben Titel habe ich an Stichprobentagen nicht gefunden (Bierbrauer 15.11., I, etcetera 22.11. und 22.12., GYM nur der 15.11. in der Liste, Porzellan 18.12., Reisinger 15.12., Hexenkessel 10.12., 21.12. und 23.12.). Eine zweite Rausgegangen-Seite „Substantial Changes“ am 05.12. mit Ort „KAI 10“ gibt es nicht. PRINZ-Kopien dieser Titel habe ich öffentlich nicht gefunden. Den Bestand selbst habe ich nicht gelesen; eine unsichtbare oder anders geslugte Kopie kann ich so nicht ausschließen. Die drei Rausgegangen-Kopien, die der Lauf vom 22.12. gemischt hat (Plan `:635`, D33 `:1097`), sind keine eigenen Zeilen mehr.

Das 301-Ziel ist `'/event/' || s.kategorie || '/' || s.slug` (`:71`), dieselbe Form wie in `ausstellungen_aufraeumen_2026-12-21.sql:69`. `kultur` bleibt `kultur`. Der Pfad erfüllt `zielErlaubt` (`web/lib/seo-entscheidungen.ts:26–32`) und den CHECK `event_seo_ziel_intern` (`database/event_seo_ziel_2026-11-05.sql:10–16`). `ON CONFLICT (event_id) DO UPDATE SET aktion, ziel, entschieden_am` (`:84`) ist dieselbe Klausel wie in der Aufräum-SQL vom 21.12. (`:93–94`). `event_id` ist der Schlüssel, `slug` eindeutig (`event_seo_2026-11-05.sql:10–11`); der Slug der Kopie ist eindeutig (`schema.sql:78–79`). `slug` selbst setzt das `DO UPDATE` nicht neu, wie am 21.12.

Teil 1 zeigt die Paare ohne die Wächter von Teil 2 (`:41–43`). Für die Ausführung zählt Teil 2. Wer Teil 1 liest, sieht Quelle, Tag und beide Titel, nicht den Ort.

## 2. Teil B: Unterkategorie

Die Bedingung steht gleich in Teil 1, Teil 2 und der Kontrolle (`:47–51`, `:87–91`, `:118–122`): sichtbar, `kultur`, keine Uhrzeit, `datum_bis > datum`, Ende ab heute, Unterkategorie `lesungen` oder `keine`, VisitDüsseldorf in `quellen`, `unterkategorie` nicht in `redaktion_felder`. `quellen` ist JSONB (`quellen_spalte_2026-11-24.sql:16`). `@> '[{"name": "VisitDüsseldorf"}]'` trifft ein Array, dessen Element diesen Namen trägt, auch wenn URL und Rang daneben stehen. `redaktion_felder` ist `TEXT[]` (`admin_events_2026-11-23.sql:18`); `= ANY (COALESCE(…, '{}'))` ist dafür der richtige Test.

Die fünf genannten Zeilen sind live Laufzeiten von VisitDüsseldorf, Kategorie Kultur, ohne Uhrzeit, mit Öffnungshinweis:

- Adolf Bierbrauer, Maxhaus, 01.10.–23.01., `d54505e4-…`
- Das Glück der Zukunft, Johanna Ey Foundation, 29.11.–22.01., `9f602fd4-…`
- Motoko Aoki und Susanne Troesser, Treffpunkt Ackerstraße 39, 18.12.–13.03., `7b5a23f1-…`
- Ruth Janßen, BiBaBuZe, 14.11.–09.01., `720e6f0c-…`
- Seitenwechsel, Heinrich-Heine-Institut, 26.09.–10.01., `acb613c9-…`

Die Unterkategorie steht nicht auf der öffentlichen Seite. Ob genau diese fünf heute `lesungen` oder `keine` tragen, sagt der Plan (`:638`) und der SQL-Kopf (`:20–22`); den Wert in der Datenbank habe ich nicht gelesen. `/ausstellungen` zeigt die fünf trotzdem, weil `istAusstellung` jeden Kultur-Langläufer nimmt, der nicht Theater, Oper, Film oder Comedy ist (`web/lib/landing-listen.ts:46–49`, `web/lib/datum.ts:89`). `lesungen` und `keine` bleiben dort sichtbar. Kippt eine Zeile auf `film`, fiele sie von der Liste.

Die Bedingung nennt keine Titel. Sie trifft jede sichtbare Visit-Laufzeit in Kultur ohne Uhrzeit mit `lesungen` oder `keine`, nicht nur die fünf. Weitere Laufzeiten derselben Art stehen live auf `/ausstellungen` (GYM, I, etcetera, Reisinger, Porzellan, Substantial Changes, Gregor Schneider, Ruth Weber, Dirck Schey, Fotobuchpreis, dazu Bücherei-Zeilen, falls Visit in `quellen` steht). Ob eine davon heute noch `lesungen` oder `keine` trägt, sehe ich ohne Bestand nicht. Eine solche weitere Ausstellung wäre derselbe Fehler wie Nr. 60, kein fremder Termin. Tageszeilen fallen durch `datum_bis > datum` heraus. Führungen und Abende mit Uhrzeit fallen durch `uhrzeit IS NULL` heraus. Kunstsammlung und Büchereien ohne Visit in `quellen` fallen durch das Containment heraus.

`nachtragen` füllt nur leere Unterkategorien (`pipeline/unterkategorien.py:166`, `:153–154`). Ein gesetztes `ausstellungen` schreibt es nicht neu. `vereinheitlichen` lädt sichtbare Zeilen mit Unterkategorie, die noch laufen (`:260–266`, Filter `datum >= heute OR datum_bis >= heute`, `scraper/utils/laufzeit.py:161–164`). Die Gruppe ist Kategorie, normalisierter Titel und normalisierter Ort (`:223–235`). Die klare Mehrheit gewinnt (`:240–244`). Der Aufruf steht nach `nachtragen` im Lauf (`main.py:389–392`).

Solange die Tageszeilen sichtbar sind, haben sie denselben Titel und denselben Ort wie die Ausstellung (Hexenkessel heute: Titel gleich, Ort BiBaBuZe, 10:00). Viele Zeilen mit `lesungen` überstimmen die eine Laufzeit. Deshalb muss die Tageszeilen-SQL zuerst laufen (`:5–8`). Danach sind diese Tageszeilen `abgelehnt` und fallen aus der Ladung. Die Kulturportal-Kopien haben den Ort „Düsseldorf“, nicht Maxhaus oder BiBaBuZe; sie bilden eine andere Gruppe und ziehen die Ausstellung nicht mit. Die Rausgegangen-Kopie von Substantial Changes hat den Ort „KAI 10“, die Ausstellung „KAI 10 | ARTHENA FOUNDATION“; auch das sind zwei Gruppen, und Substantial Changes gehört nicht zu den fünf.

Was nach der Tageszeilen-SQL sichtbar bleibt, sind laut Plan 14 Einzeltermine mit eigener Uhrzeit (Plan `:635`). Tragen die einen anderen Titel, entsteht keine Mehrheit gegen die Ausstellung. Bleiben zwei oder mehr sichtbare Zeilen mit demselben Titel und demselben Ort und mit `lesungen`, kann `vereinheitlichen` die Laufzeit wieder zurücksetzen. Die 14 Titel habe ich nicht einzeln gesehen. Fehlen würde dann das Ausblenden genau dieser gleichnamigen Restzeilen, nicht eine weitere Klausel in Teil B. Die SQL trägt `unterkategorie` nicht in `redaktion_felder` ein; ein späterer Mehrheitslauf darf den Wert wieder ändern, wie bei der Aufräum-SQL vom 21.12.

Läuft diese Datei vor der Tageszeilen-SQL, setzt Teil B die Unterkategorie, und der nächste Lauf kippt sie zurück. Die Kontrolle meldet das über die Schwelle 20, siehe Abschnitt 3.

## 3. Teil 2, Wiederholung, Kontrolle

Teil 2 ist eine Anweisung (`:54–91`). Die CTE `ausgeblendet` ändert die Kopien, die äußere `UPDATE` die Ausstellungen. In PostgreSQL laufen datenändernde CTEs genau einmal und vollständig, auch wenn die Hauptanweisung ihre Ausgabe nicht liest. `weiterleitung` liest `ausgeblendet` und `treffer`; die Hauptanweisung muss die CTEs dafür nicht nennen. Alle Teile sehen denselben Schnappschuss. `weiterleitung` braucht die `RETURNING`-Zeilen, nicht den neuen Stand von `events`.

Dieselbe Zeile darf in einer Anweisung nicht zweimal geändert werden. Die Kopien haben `datum_bis IS NULL` (`:73`), die Ausstellungen `datum_bis > datum` (`:88`). Die Mengen sind disjunkt. Eine Kennung, die in beiden Rollen stünde, würde die Anweisung nicht eindeutig machen; in der Liste ist keine Kopie zugleich Spanne.

Wiederholbar: der zweite Lauf findet die Kopien mit `abgelehnt = false` nicht mehr (`:73`). Die Weiterleitung bleibt. Die Unterkategorie steht dann auf `ausstellungen` und fällt aus `IN ('lesungen', 'keine')` (`:89`). `ON CONFLICT` setzt eine vorhandene Entscheidung derselben `event_id` erneut auf weiterleiten und dasselbe Ziel.

Die Kontrolle hat vier Zeilen (`:131–146`). „Kopien ausgeblendet“ zählt Paare, deren Kopie noch sichtbar ist und deren Spanne sichtbar ist (`:109–111`). „Weiterleitungen vorhanden“ zählt ausgeblendete Kopien der Liste ohne Weiterleitung (`:113–115`). „Unterkategorie der Ausstellungen“ wiederholt die Bedingung von Teil B (`:117–122`, `:139–141`). Nach einem vollständigen Teil 2 sind die drei `ok`.

„Tageszeilen-SQL vorher gelaufen“ zählt sichtbare Visit-Tageszeilen derselben `quelle_url` in der Laufzeit einer sichtbaren Visit-Ausstellung (`:124–129`). Die Tageszeilen-SQL selbst nimmt die URL aus `quellen` (`ausstellungen_visit_tageszeilen_2026-12-18.sql:26–30`, `:48`). Solange die Hauptquelle Visit ist, ist `quelle_url` dieselbe Seite. Die Zählung nimmt jede übrig gebliebene Tageszeile, auch Einzeltermine, die die Tageszeilen-SQL stehen lässt. Vor der Tageszeilen-SQL sind das die noch öffentlichen Tageszeilen der Visit-Ausstellungen; GYM allein hat 52 kommende Tage, dazu die vergangenen Tage in der Laufzeit. Die Schwelle 20 liegt darüber. Nach der Tageszeilen-SQL nennt der Plan 14 Einzeltermine (`:635`). 14 ist höchstens 20, die Zeile sagt dann `ok` und nennt die Zahl (`:144–145`). Titanic bleibt Tageszeilen ohne eigene Laufzeit (Plan `:635`); ohne Spanne zählt die Kontrolle diese Tage nicht. 20 trennt für diesen Lauf die beiden Zustände. Mehr als 20 übrig gebliebene Einzeltermine nach der Tageszeilen-SQL würden die Zeile zu Unrecht als „noch nicht gelaufen“ lesen; der Plan nennt 14.

## 4. Syntax

Im SQL stehen keine f-String-Reste. Die Kennungen sind `uuid`-Literale. Teil 1 castet das Datum nach `text`, die zweite Hälfte ebenso (`:42`, `:45`); beide Zweige von `UNION ALL` haben sechs Textspalten. `ORDER BY 1, 4, 3` steht nach dem `UNION ALL` und gilt für das ganze Ergebnis (`:52`). Das jsonb-Containment ist gültig (`:50`, `:90`, `:121`). `quellen` darf NULL sein: `NULL @> …` ist nicht wahr, die Zeile fällt heraus. `CURRENT_DATE` folgt der Zeitzone der Datenbank.

## Befunde

**Nr. 1, niedrig, Teil 2 ohne Titel und Ort.** `treffer` verbindet die festen Kennungen und prüft Sichtbarkeit, fehlendes `datum_bis`, Quelle Kulturportal oder Rausgegangen, sichtbare Spanne und den Tag in der Laufzeit (`ausstellungen_visit_kopien_2026-12-22.sql:70–76`). Gleicher Titel und Kulturportal ohne Ort bzw. Rausgegangen am selben Haus stehen nur im Kommentar (`:13–15`). Die 13 Paare auf der Live-Seite erfüllen das. Eine vertauschte Kennung, die dieselben groben Wächter erfüllt, würde Teil 2 trotzdem ausblenden und umleiten. Teil 1 zeigt beide Titel (`:41–43`), nicht den Ort. Vorschlag vor dem Ausführen: in Teil 1 Ort und Titelgleichheit mit ausgeben, oder in Teil 2 `k.titel = s.titel` verlangen und den Ort wie im Kopf. Die jetzige Liste muss dafür nicht neu erzeugt werden.

## ausführbar: ja

Zuerst `database/ausstellungen_visit_tageszeilen_2026-12-18.sql`, Kontrolle dort abwarten, dann diese Datei: Teil 1 allein, Teil 2, Kontrolle. Die vier Kontrollzeilen sollen `ok` sagen. Am 22.12. ist die Tageszeilen-SQL noch nicht gelaufen; die Kontrolle dieser Datei würde das an der vierten Zeile zeigen. Nach dem nächsten Scraper-Lauf prüfen, ob die fünf Unterkategorien auf `ausstellungen` bleiben.
