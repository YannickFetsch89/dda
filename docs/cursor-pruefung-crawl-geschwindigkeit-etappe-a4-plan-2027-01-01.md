# Cursor-Prüfung: Plan Etappe A4, Index für die Pool-Abfrage (01.01.2027)

Grundlage: `CLAUDE.md` (SQL-Regeln), Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Abschnitt 10 A3, Abschnitt 11 A4, Historie ab „01.01.2027 – Datenbank-Statistik“, Anhang AC), `web/lib/daten.ts` (`ausSupabaseLaden`, `vergangeneWochenendEvents`), `web/lib/spielstaetten-daten.ts` (Programm und Zählung über `ort_id`), `web/lib/reihen.ts`, Admin-Abfragen in `web/app/api/admin/events/route.ts` und `web/app/api/admin/orte/[id]/route.ts`, `database/client.py`, Abfragen mit `quelle_name` in `pipeline/` und `scraper/`, `scraper/utils/laufzeit.py` (`laeuft_noch_filter`), Index-Definitionen in `database/*.sql`, RLS in `database/auth_rollen.sql`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `4510c1f`. Code und Plan unverändert. Nicht committet.

Der Rohtext von `explain (analyze, buffers)` und die Anweisungstexte aus `pg_stat_statements` liegen nicht im Repo. Die Deutung stützt sich auf die Zusammenfassung im Plan. Es lief kein erneuter Explain und keine Messung an der Live-Datenbank. Die Indexliste ist die aus den SQL-Dateien im Repo; ein von Hand angelegter Index in der Live-Datenbank wäre darin nicht sichtbar.

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offene Befunde hoch oder mittel.

## Was an den Annahmen stimmt

Die Pool-Abfrage in `ausSupabaseLaden` filtert `abgelehnt = false`, für den nahen Pool `datum >= heute OR datum_bis >= heute`, dazu `datum <= heute+60`, Sortierung `datum`, `id`, Seiten zu 1.000. Dieselbe ODER-Bedingung steht in `vergangeneWochenendEvents`, in `programmLaden` und `kommendeJeOrt` (`ort_id`), in `reihen.ts`, in der Admin-Eventliste und in mehreren Pipeline-Lesern über `laeuft_noch_filter`. Der Fernpool nutzt `datum >= heute` ohne das ODER und braucht den neuen Index auf `datum_bis` nicht.

In `database/*.sql` gibt es auf `events` Indizes für `datum`, `status`, `kategorie`, `abgelehnt`, Slug, `(kategorie, unterkategorie)`, `reihe_id`, `ort_id` (partiell) und `(abgleich_datum, abgleich_titel)`. Ein Index auf `datum_bis` und ein Index auf `quelle_name` fehlen. Die Policy „Events lesen“ gilt für `anon` und `authenticated` mit `abgelehnt = FALSE OR ist_admin()`. Die Website setzt `abgelehnt = false` schon in der Abfrage.

Die Zahlen 10.373 gelesen, 9.370 verworfen, 1.003 behalten passen zur ersten Seite: Sortierung nach `datum` aufsteigend beginnt bei den ältesten Zeilen; beendete Events fallen am Filter durch; der Scan liest die Vergangenheit und so viele aktuelle Zeilen, bis die erste Seite voll ist. 10.373 liegt unter den 15.087 Tabellenzeilen und entspricht dem Schnitt `datum <= heute+60`, nicht der ganzen Tabelle. `idx_events_datum` kann `datum <= heute+60` als Indexbedingung tragen. `datum >= heute` kann den Scan nicht beginnen, weil eine Zeile mit früherem `datum` über `datum_bis >= heute` noch treffen darf. Deshalb bleibt das ODER ein Filter. Alles war Speichertreffer; die 1,64 s kommen vom Lesen und Filtern dieser Zeilen, nicht von der Platte. Die Folgerung aus dem 29.12. („Daten nicht im Speicher“) ist damit für den Editor-Lauf überholt. Jeder weitere Tag Vergangenheit vergrößert genau diesen Scan.

`CREATE INDEX` ohne `CONCURRENTLY` nimmt eine Sperre, die Schreiben auf `events` anhält und Lesen zulässt. Mehrere Anweisungen in einer Abfragezeichenkette führt PostgreSQL als einen Transaktionsblock aus; `CREATE INDEX CONCURRENTLY` scheitert darin. Die SQL-Datei soll laut Plan Index, `ANALYZE` und Kontrollblock enthalten und wird vom Auftraggeber im SQL-Editor als ein Skript ausgeführt. Für diesen Ablauf ist der Verzicht auf `concurrently` der gangbare Weg. `if not exists`, `ANALYZE` und ein Kontrollblock entsprechen den SQL-Regeln. Der Rückweg über `drop index` ändert keinen Code.

In PostgreSQL ignoriert `GREATEST` NULL-Argumente. `greatest(datum, datum_bis)` liefert bei leerem `datum_bis` das `datum`. Die Skizze in E28 ist auf PostgreSQL in diesem Punkt tragfähig. Sie bleibt zu Recht außerhalb dieser Freigabe, weil der heutige ODER-Filter einen Ausdrucksindex auf `greatest(...)` nicht von selbst nutzt.

## Prüffragen

### 1. Abfrageplan, BitmapOr, PostgREST, bessere Stufe 1

Die Deutung des Editor-Plans ist richtig: Index nur mit der Obergrenze, ODER als Filter, Vergangenheit bis zum Fenster-Ende gelesen.

Mit `events_datum_bis_idx` **kann** PostgreSQL das ODER als `BitmapOr` lesen: `idx_events_datum` für `datum >= heute` (die Obergrenze `datum <= heute+60` lässt sich mit derselben Spalte verbinden) und der neue Index für `datum_bis >= heute`. Der Teilindex `WHERE datum_bis IS NOT NULL` ist dafür verwendbar, weil `datum_bis >= heute` `datum_bis IS NOT NULL` einschließt. Ein Bitmap-Scan liefert die Zeilen nicht in der Sortierung `datum`, `id`; danach bleibt eine Sortierung. Das ist bei rund 3.000 Treffern im Pool billig.

Gesichert ist dieser Plan nicht. E27 sagt „kann“. Schritt 2 schickt denselben Plan wie oben, und der bisherige Lauf war der SQL-Editor, nicht die Website. PostgREST setzt Parameter, `LIMIT`/`OFFSET` und die Sortierung. Nach einigen Ausführungen kann PostgreSQL einen generischen Plan wählen, dessen Schätzung für `datum >= $1` vom konkreten Datum abweicht. `ORDER BY datum, id` mit `LIMIT 1000` macht den heutigen geordneten Index-Scan attraktiv, weil der Planer hofft, früh 1.000 Treffer zu finden; genau diese Hoffnung ist heute falsch, weil die ersten Zeilen die Vergangenheit sind. Ob der Planer nach dem neuen Index umschwenkt, zeigt erst der Plan derselben Abfrageform. Die Rolle `anon` ergänzt die Policy mit `ist_admin()`. Datumsvergleiche sind leakproof, ein Indexzugriff bleibt unter RLS möglich; der Editor-Lauf als Eigentümer umgeht RLS trotzdem. Die späteren Seiten mit `OFFSET` 1.000 und 2.000 wiederholen heute den Scan der Vergangenheit und gehören in dieselbe Prüfung.

Eine bessere Stufe 1 ohne Code ist nicht erkennbar. Ein Ausdrucksindex oder die erzeugte Spalte aus E28 verlangt eine andere Abfrage. Die Spalte `abgelehnt` in den neuen Index aufzunehmen würde Pipeline-Leser ausschließen, die `datum_bis >= heute` ohne diesen Filter nutzen (`_laufzeitbestand` in `database/client.py`). Der partielle Index auf `datum_bis` ist der passende erste SQL-Schritt. Er greift nur, wenn der Planer ihn wählt; das muss die Abnahme an der Website-Abfrage zeigen (AE1).

### 2. Index `(quelle_name, datum)`

`(quelle_name, datum)` passt zu einer Gleichheit auf `quelle_name`, mit oder ohne untere Grenze auf `datum`. Im Code stehen solche Gleichheiten nur an drei Stellen: `scraper/tier2/stadtbuechereien.py` (zweimal, einmal mit `datum >=`) und `pipeline/meldung_mail.py`. `database/client.py` filtert beim Speichern nicht nach `quelle_name`; die Nachschlagen laufen über `datum`, Titel+Datum+Ort, die Abgleichsspalten oder `datum_bis >= heute`. `_termin_index_laden` lädt sichtbare Events ab einem Datum und gruppiert `quelle_name` erst in Python.

Die Historie vom 01.01. spricht von „Abfragen mit Filter auf `quelle_name`“, Mittel 1,0–1,3 s, Höchstwert 5,3 s. Abschnitt 11 und E27 machen daraus `quelle_name = …` mit `datum >= …`. Der Anweisungstext aus `pg_stat_statements` steht nicht im Plan. Mehrere Leser filtern `quelle_name` mit `ILIKE` und führendem Platzhalter (`pipeline/beschreibung_quellen.py`, `pipeline/rausgegangen_nachziehen.py`); ein B-Baum auf `(quelle_name, datum)` trägt `ILIKE '%…%'` nicht. Der Admin-Filter auf die Quelle ist ebenfalls `ILIKE '%…%'`.

Weitere Abfragen auf `events`: Der Index auf `datum_bis` kann allen ODER-Abfragen und `_laufzeitbestand` helfen, sobald der Planer ihn nimmt. Unverändert bleiben der Fernpool, die Einzelabfrage über Slug oder ID, der Tagesbestand, der Abgleich über Titel+Datum+Ort und die seitenweisen Leser ohne Datumsgrenze (`vorschlaege.py`). Schreiben wird etwas teurer, weil jede neue oder geänderte Zeile zwei weitere Indizes pflegt; bei 15.087 Zeilen bleibt das klein. Ob die gemessenen langsamen Anweisungen den neuen Index überhaupt nutzen können, ist offen (AE2).

### 3. Ohne concurrently, Schreibsperre

Für die vorgesehene Datei im SQL-Editor ist „ohne concurrently“ richtig: Indexaufbau, `ANALYZE` und Kontrollblock in einem Lauf bilden einen Block, in dem `CONCURRENTLY` scheitert. Ein einzelnes `CREATE INDEX CONCURRENTLY` kann im heutigen Editor gelingen, seit der Editor die Anweisung nicht mehr über `statement_timeout` in eine Transaktion legt; das gilt nur für genau diese eine Anweisung, allein ausgeführt. Der Plan muss diesen Unterschied nicht zum Bauweg machen. Die Tabelle hat 35 MB; der Aufbau eines schmalen B-Baums ist dort kurz. „Unter einer Sekunde“ ist eine Schätzung, keine Messung. Die Sperre beginnt erst, wenn keine offene Schreibtransaktion mehr auf `events` liegt. Läuft der Scraper, wartet der Indexaufbau, und neue Schreibvorgänge stellen sich dahinter. Die Regel, nur ohne Scraper-Lauf auszuführen, trägt das Risiko. Lesen der Website bleibt möglich. `ANALYZE` sperrt weder Lesen noch Schreiben (AE3).

### 4. E28, E29, Abnahme, Messung

E29 reicht für Stufe 1: beide Indexnamen stehen in E27, der Code bleibt, `drop index if exists` im Kopf der späteren SQL-Datei ist der Rückweg. Die Datei selbst ist Schritt 1 nach dieser Prüfung; ihr Fehlen ist kein Planfehler.

E28 nennt den Auslöser klar (Planer wählt den `BitmapOr` nicht, oder die Abfrage bleibt über 0,5 s) und die eigene Freigabe. Die Formel ist auf PostgreSQL brauchbar. Offen bleiben die übrigen Leser derselben ODER-Bedingung und der Hinweis auf `GREATEST` (AE6). Das blockiert Stufe 1 nicht.

Die Abnahme trägt die Editor-Zeit unter 300 ms und die Messung von außen nach Pause unter 0,5 s. Die warme erste Seite lag am 29.12. schon bei 0,18–0,45 s; die Pause ist deshalb der richtige Vergleich. Schritt 3 wiederholt die Messung vom 29.12. einschließlich 15 gleichzeitiger Pools. Die Abnahmezeile nennt die Last und die späteren Seiten nicht, obwohl das Ziel „auch unter Last“ lautet. „Rows Removed by Filter klein“ hat keine Zahl; heute sind es 9.370. Der zweite Index und die `ort_id`-Abfrage (Mittel 316 ms) kommen in der Abnahme nicht vor. „Diagnose nach einigen Tagen ohne ‚Events konnten nicht geladen‘“ ist schärfer als A3: ein zweiter Versuch darf scheitern, und eine einzelne Restzeile würde die Abnahme reißen, auch wenn der Index greift (AE4).

## Befunde

### AE1 – mittel

**Fundstelle:** Plan Abschnitt 11, Anlass und E27; Schritt 2; Abnahme. `web/lib/daten.ts` `ausSupabaseLaden`. `database/auth_rollen.sql` Policy „Events lesen“.

**Begründung:** Der Editor-Plan erklärt die 1,64 s. E27 beschreibt den `BitmapOr` als Möglichkeit. Ob PostgreSQL ihn für die Website-Abfrage wählt, ist damit nicht gezeigt. PostgREST bringt Parameter, die Rolle `anon` mit RLS, `LIMIT`/`OFFSET` und `ORDER BY datum, id`. Der geordnete Scan auf `idx_events_datum` kann trotz des neuen Index bleiben, besonders bei einem generischen Plan oder weil `LIMIT` einen frühen Abbruch verspricht. Schritt 2 verlangt denselben Plan wie oben, also wieder den Editor. Die Messung von außen prüft die Zeit, nicht den Plan. Bleibt der alte Scan und ist die Maschine warm, kann die Zeit trotzdem unter 0,5 s liegen, während die Vergangenheit weiter mitgelesen wird und unter Last die 3-s-Grenze wieder nah ist.

**Vorschlag:** In Schritt 2 und in der Abnahme den Plan der Abfrage verlangen, die die Website wirklich schickt: gleiche Filter, `abgelehnt = false`, Sortierung, `LIMIT 1000`, erste Seite und eine spätere Seite mit `OFFSET`. Rolle `anon` bzw. dieselbe Abfrage über den Lese-Schlüssel, nicht nur der Editor als Eigentümer. Erfolg ist der neue Index im Plan und eine gelesene Zeilenzahl in der Größenordnung der Treffer, nicht der 10.373. Bleibt der alte Scan, gilt Stufe 1 als nicht wirksam, auch wenn der Index existiert. Dann E28.

### AE2 – mittel

**Fundstelle:** Plan Abschnitt 11, Anlass („Scraper-Abfragen mit `quelle_name = …`“) und E27 (`events_quelle_name_datum_idx`); Historie „01.01.2027 – Datenbank-Statistik“ („Filter auf `quelle_name`“). Code: `database/client.py`, `scraper/tier2/stadtbuechereien.py`, `pipeline/meldung_mail.py`, `pipeline/beschreibung_quellen.py`.

**Begründung:** Die Statistik nennt einen Filter auf `quelle_name`, keinen Gleichheitsvergleich. Im Code sind Gleichheiten selten; die häufigen Scraper-Lesen in `client.py` nutzen `quelle_name` nicht als Filter. `ILIKE` mit führendem Platzhalter kann den B-Baum nicht verwenden. E27 legt den Index trotzdem für „die Scraper-Abfragen“ an. Die Abnahme misst diese Anweisungen nicht. Der Index kann entstehen, ungenutzt bleiben, und die Pool-Abnahme trotzdem grün sein, während die 1,0–1,3 s unverändert sind.

**Vorschlag:** Vor dem Anlegen die Zeilen aus `pg_stat_statements` mit `quelle_name` im Text übernehmen: Aufrufe, Mittel, Höchstwert, Anweisungstext. `(quelle_name, datum)` nur anlegen, wenn diese Anweisungen `quelle_name = …` nutzen. `ILIKE '%…%'` braucht einen anderen Weg und gehört nicht in Stufe 1. Nach dem Anlegen dieselben Anweisungen erneut messen. Bleibt der Text unbekannt, den zweiten Index aus Stufe 1 nehmen; der Pool-Index hängt nicht an ihm.

### AE3 – niedrig

**Fundstelle:** Plan Abschnitt 11, E27, Absatz „Ohne `concurrently`“.

**Begründung:** Der Verzicht auf `concurrently` passt zum Lauf der ganzen SQL-Datei. Die Begründung „im SQL-Editor geht `create index concurrently` nicht“ gilt für dieses Skript aus mehreren Anweisungen. Eine einzelne Anweisung kann im Editor anders laufen. „Unter einer Sekunde“ ist plausibel bei 35 MB, aber ungemessen. Die Sperre wartet auf offene Schreiber; die Regel „kein Scraper-Lauf“ ist der wirksame Schutz und steht schon im Plan.

**Vorschlag:** Die Begründung auf das Skript aus mehreren Anweisungen beziehen. Die Dauer als Schätzung kennzeichnen. Die Ausführungsregel beibehalten: kein Scraper-Lauf, keine andere schreibende SQL-Arbeit auf `events`. Nach dem Lauf im Kontrollblock prüfen, dass beide Indizes gültig sind.

### AE4 – mittel

**Fundstelle:** Plan Abschnitt 11, Ziel, Schritte 3 und 4, Abnahme. Messung 29.12. in der Historie „Untersuchung der Pool-Zeitüberschreitungen“. A3-Abnahme in Abschnitt 10.

**Begründung:** Das Ziel verlangt die erste Seite unter 0,5 s auch unter Last und nennt die Scraper-Abfragen. Die Abnahme prüft den Editor-Plan, die Editor-Zeit, die erste Seite von außen nach Pause und die Diagnose. Die 15 gleichzeitigen Pools aus Schritt 3 fehlen in der Abnahme. Die Seiten 2 und 3 fehlen. Die `ort_id`-Abfrage aus dem Anlass fehlt. Der zweite Index fehlt. „Rows Removed by Filter klein“ ist ohne Vergleichszahl nicht prüfbar. „Ohne ‚Events konnten nicht geladen‘“ kann scheitern, obwohl der Scan kürzer ist, weil A3 einen gescheiterten zweiten Versuch weiter als Fehler schreibt. Umgekehrt kann die Pause-Messung grün sein, während der Plan die Vergangenheit weiter liest (AE1).

**Vorschlag:** Abnahme an das Ziel binden: von außen nach Pause und bei 15 gleichzeitigen Pools, erste Seite und die weiteren Pool-Seiten; dazu dieselbe Messung für die `ort_id`-Abfrage. Im Plan: gelesene Zeilen und „Rows Removed by Filter“ gegen den heutigen Lauf (10.373 / 9.370) stellen, mit einer klaren Obergrenze in der Größenordnung der Treffer. Für den zweiten Index die Messung aus AE2. Diagnose: Zahl der Lade-Fehler und der zweiten Versuche mit den Tagen vor dem Index vergleichen, statt null Fehlerzeilen zu verlangen. A3 bleibt der Fang für eine einzelne Zeitüberschreitung.

### AE5 – niedrig

**Fundstelle:** Plan Abschnitt 11, Anlass (1.003 behalten) und E27 („≈ 4.500 Zeilen“). A3 nennt 3.019 Pool-Events am 29.12.

**Begründung:** 1.003 behalten passt zur ersten Seite mit Limit um 1.000, nicht zum ganzen Pool. Die späteren Seiten hat dieser Explain nicht gezeigt. Die 4.500 zu sortierenden Zeilen sind im Plan nicht hergeleitet. Der Pool lag zuletzt bei etwa 3.000. Ein `BitmapOr` aus `datum >= heute` ohne Obergrenze und `datum_bis >= heute` kann zuerst alle künftigen Zeilen hinter dem 60-Tage-Fenster holen und die Obergrenze danach filtern. Dann liegt die Sortiermenge über dem Pool, bleibt aber weit unter den heutigen 10.373 gelesenen Zeilen.

**Vorschlag:** Im Plan die 1.003 als erste Seite kennzeichnen und die Trefferzahl des ganzen Pools sowie die Zeilen mit `datum >= heute` oder `datum_bis >= heute` einmal zählen. Die erwartete Sortiermenge an diese Zählung binden.

### AE6 – niedrig

**Fundstelle:** Plan Abschnitt 11, E28.

**Begründung:** E28 beschreibt Spalte, Index und Filter für den Fall, dass Stufe 1 scheitert. Dieselbe ODER-Bedingung steht auch in der `ort_id`-Abfrage, in `reihen.ts`, in der Wochenend-Abfrage, in der Admin-Liste und in `laeuft_noch_filter`. Die Skizze sagt nicht, dass `GREATEST` in PostgreSQL NULL übergeht. Stufe 2 ist nicht Teil dieser Freigabe; die Lücke wird erst beim späteren Entwurf zum Baufehler.

**Vorschlag:** In E28 festhalten: PostgreSQL-`GREATEST` liefert bei leerem `datum_bis` das `datum`; die spätere Freigabe nennt alle Leser, die heute das ODER nutzen, und die Spalten-Rückfallregel je Leser.

### AE7 – niedrig

**Fundstelle:** Plan Abschnitt 11, E27; Historie „Abfrageplan und Etappe A4 entworfen“. `database/schema.sql` und die späteren `database/*.sql`.

**Begründung:** Der Plan schließt aus dem Repo-Stand, dass `datum_bis` und `quelle_name` keinen Index haben. Die Live-Liste der Indizes auf `events` steht nicht in der Historie. Ein vorhandener Index unter anderem Namen würde durch `if not exists` auf dem neuen Namen nicht erkannt; es entstünde ein zweiter, gleich wirkender Index.

**Vorschlag:** Vor dem `CREATE` im SQL-Editor `pg_indexes` für `public.events` lesen und das Ergebnis in die Historie schreiben. Nur anlegen, was dort fehlt.

## Urteil

AE1, AE2 und AE4 sind vor der Freigabe von Stufe 1 zu klären: der Plan der Website-Abfrage einschließlich PostgREST, der tatsächliche Text der langsamen `quelle_name`-Abfragen, und eine Abnahme, die Last, weitere Seiten, die `ort_id`-Abfrage und den zweiten Index mitprüft. Die Deutung des bisherigen Editor-Plans trägt. Der partielle Index auf `datum_bis` ist der richtige erste Versuch ohne Code, sobald die Abnahme zeigt, dass der Planer ihn auf dem Website-Weg nimmt.

Plan baubar: nein
