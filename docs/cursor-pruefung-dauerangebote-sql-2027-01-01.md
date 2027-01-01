# Cursor-Prüfung: Dauerangebote Aufräum-SQL (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `24bff5f`. Grundlage: `docs/plan-dauerangebote-2027-01-01.md`, E8, E9, Schritt 5 und Anhang D D1/D6. Kein Code geändert, die Aufräum-SQL nicht ausgeführt. Den Bestand habe ich nur gelesen (3.854 Rausgegangen-Zeilen, die 16 Tour-Stämme, die zwei KIT-Zeilen „Geschlossen“, die einmaligen 00:00-Zeilen, `event_seo_entscheidungen`). Den SQL-Stamm habe ich in Python nachgebaut und mit `pipeline/dauerangebote.url_stamm` verglichen.

**Ergebnis:** kein Befund. ausführbar: ja.

## Was hält

### URL-Stamm

Der Ausdruck in `database/dauerangebote_aufraeumen_2027-01-01.sql:45–46` (gleich in Teil 1, D1, D2, D3, E und der Kontrolle) schneidet Host, Query, Fragment, Schrägstriche am Ende und die Zahl am Ende ab und schreibt klein. `url_stamm` nimmt `urlsplit(…).path.rstrip("/").lower()`, verlangt `/events/` und streicht `-` plus Ziffern am Ende (`pipeline/dauerangebote.py:31–39`, `:28`). Proben mit Schrägstrich am Ende, ohne Schrägstrich, `?query`, `#fragment`, großem Host und einem Stamm auf „-“ (`…/foo--12/` → `/events/foo-`) stimmen überein. Alle 3.854 gespeicherten Rausgegangen-Adressen liefern denselben Stamm; keine hat Query, Fragment oder fehlenden Schrägstrich am Ende. Die 16 Stämme der festen Liste (`:27–43`) treffen alle. Der 17. Stamm mit mehreren Tagen ist `/events/geschlossen` und gehört zu G, nicht zur Liste.

`/events/` und `/events/-5/` weichen ab: Python gibt `None`, der SQL-Ausdruck `/events` bzw. `/events/`. Solche Adressen liegen nicht im Bestand. D1–D3 und die Kontrolle joinen ohnehin auf die feste Liste; E schließt nur diese 16 Stämme aus.

### D1: jüngste Zeile, Wiederholung, Unique-Key, Felder für den nächsten Lauf

`neueste` nimmt je Stamm die sichtbare Tageszeile mit 00:00 und ohne `datum_bis`, sortiert nach `datum DESC`, `erstellt_am DESC`, `id` (`:114–119`). Das ist dieselbe Wahl wie D1 und `passende`: jüngste frühere Tageszeile, bei gleichem Tag die jüngere `erstellt_am` (`pipeline/dauerangebote.py:64–66`). Im gelesenen Bestand hat jeder der 16 Stämme am jüngsten Tag 2027-01-01 genau eine sichtbare Zeile, alle mit Slug, `redaktion_felder` leer. `passende` verlangt zusätzlich denselben Ort. Die jüngste Zeile trägt jeweils die aktuelle Schreibweise (seit 21.11.2026 bzw. bei der Outdoor-Gameshow seit 10.11.2026); die letzten drei Sichtungen je Stamm haben denselben Ort.

Wiederholung: `dauer` erkennt eine sichtbare Zeile mit Hinweis „jederzeit“ und ohne Uhrzeit (`:108–113`). `neueste` lässt solche Stämme aus (`:118`). Nach der Umwandlung hat die Dauerzeile keine Uhrzeit 00:00 mehr, D2 und D3 fassen sie nicht an (`:161`, `:197`). Läuft der Scraper vorher (D6), wandelt er je Stamm die jüngste Zeile um; die SQL sieht die Dauerzeile und wandelt nicht ein zweites Mal. Im Bestand gibt es noch keine Zeile mit Hinweis „jederzeit“.

Unique-Key: `UNIQUE NULLS NOT DISTINCT (titel, datum, ort, uhrzeit)` (`database/schema.sql:39`). D1 setzt `uhrzeit` auf null und überspringt die Zeile, wenn schon eine andere Zeile denselben Titel, Tag und Ort ohne Uhrzeit hat (`:126–127`). Für die 16 jüngsten Zeilen gibt es keinen solchen Zwilling. `redaktion_felder` mit `uhrzeit`, `uhrzeit_hinweis`, `datum_bis` oder `ende_offen` bleiben unberührt (`:125`).

Die Umwandlung setzt `uhrzeit` null, `uhrzeit_hinweis = 'jederzeit'`, `ende_offen = true` und `datum_bis = datum + 14` (`:121–122`). Das ist dasselbe wie `update_bauen` bei der Umwandlung und `laufzeit_ende` (`pipeline/dauerangebote.py:82–89`, `:70–72`, `NACHLAUF_TAGE` 14). `ist_dauerzeile` verlangt Hinweis „jederzeit“ und keine Uhrzeit (`:46–48`). `_dauerbestand` lädt alle Rausgegangen-Zeilen mit diesem Hinweis, ohne Datumsgrenze (`database/client.py:512–513`). `_dauerangebot_speichern` findet die Zeile über `passende` mit Stamm und Ort (`:543`, `pipeline/dauerangebote.py:59–61`) und verlängert sie. Die Dauerzeile behält den Ort der jüngsten Sichtung; der nächste Lauf trifft ihn, solange Rausgegangen dieselbe aktuelle Schreibweise liefert.

### D2/D3: Weiterleitung, Ausblenden, andere Ortsschreibweise

Das Ziel ist `/event/` plus Kategorie plus Slug, `family` wird `familie` (`:153`). Die Website bildet den DB-Wert `family` auf `familie` ab (`web/lib/kategorien.ts:54–56`, `web/lib/daten.ts:85`) und baut `/event/<kategorie>/<slug>` (`web/lib/pfade.ts:5–7`). Die jüngsten Zeilen der 16 Stämme sind `stadtfuehrung`, `family` oder `outdoor`; Questies und drei Escape-Touren sind `family`, das Ziel wird `/event/familie/…`. Ältere Kopien derselben Tour haben teils `kultur`, `sonstiges` oder `nightlife`. Die Website sucht die SEO-Entscheidung nur über den Slug (`web/lib/seo-entscheidungen.ts:9–16`, `:48–54`); `web/proxy.ts:125–131` antwortet mit 301 auf das gespeicherte Ziel. Das Ziel beginnt mit `/event/…` und erfüllt die Prüfung in `database/event_seo_2026-11-05.sql:14` und `zielErlaubt` (`web/lib/seo-entscheidungen.ts:26–32`). Die 381 Tour-Slugs sind eindeutig, auch gegen die übrigen 13.863 Events; für diese Slugs und die 381 IDs steht noch keine SEO-Zeile.

D2 schreibt die 301 für jede übrige sichtbare Tageszeile des Stamms mit 00:00, ohne Uhrzeit und mit Slug (`:158–162`). Der Join läuft nur über den Stamm, nicht über den Ort. Erfasst sind damit die älteren Schreibweisen „Düsseldorf, Bolkerstraße“ (bis 19.11.2026), „Düsseldorf, Königsallee“, „D-Speditionstraße, Düsseldorf“ und „Rheintreppe“ (bis 07.11.2026). D3 blendet nur aus, wenn zu derselben ID eine Weiterleitung mit `aktion = 'weiterleiten'` und `ziel` gleich dem Pfad der Dauerzeile dieses Stamms steht (`:193–197`). Ohne passende Weiterleitung bleibt die Zeile sichtbar. `ON CONFLICT (event_id)` setzt Aktion und Ziel neu (`:162`); ein zweiter Lauf ändert die schon ausgeblendeten Kopien nicht mehr (`abgelehnt = false`).

### G: KIT „Geschlossen“

Die IDs `8e57646b-a056-4db8-87d0-95ee0a7feb7b` und `72ae4f37-1b70-4b02-8e58-b31e63948505` (`:200–202`, `:210–212`) sind die sichtbaren Rausgegangen-Zeilen „Geschlossen“, Ort „KIT - Kunst im Tunnel“, 24.12.2026 und 31.12.2026, 00:00, Slugs `geschlossen-kit-kunst-im-tunnel-2026-12-24` und `…-2026-12-31`, Adressen `geschlossen-80` und `geschlossen-81`. Weitere Rausgegangen-Zeilen mit diesem Titel gibt es nicht. Insert und Ausblenden prüfen ID, Datum und Titel (`:207`, `:216`); der Insert verlangt zusätzlich einen Slug. Zuerst entsteht `gone` ohne Ziel (`:204–208`), danach `abgelehnt = true`. Der Proxy liefert für `gone` 410 (`web/proxy.ts:133–137`). Für die beiden Slugs gibt es noch keine SEO-Zeile. E schließt den Titel „geschlossen“ aus (`:244`) und liefe ohnehin nach G.

### E: einmalige 00:00-Zeilen

E setzt die Uhrzeit nur bei sichtbaren Rausgegangen-Zeilen mit 00:00, ohne `datum_bis`, außerhalb von nightlife und musik, ohne Titel „geschlossen“, außerhalb der 16 Stämme, ohne redaktionelle Uhrzeit und ohne Unique-Zwilling ohne Uhrzeit (`:241–248`). Im Bestand bleiben 14 sichtbare 00:00-Zeilen außerhalb der 16 Stämme und von „Geschlossen“. Jeder dieser 14 Stämme hat genau einen Tag. 13 davon würde E auf null setzen, darunter die neuen Touren vom 01.01. (Oberkassel, Gerresheim, „Immer der Düssel nach“). „My song be like a flower!“ (musik, 21.11.2026) bleibt 00:00; Teil 1 zeigt das (`:72–73`). Die drei sichtbaren Nightlife-Zeilen der Kneipentour gehören zum Stamm der 16 und fallen unter D, nicht unter E. Die 13 E-Zeilen haben keinen Unique-Zwilling ohne Uhrzeit und leere `redaktion_felder`.

E kann keine Zeile treffen, die D noch braucht: die 16 Stämme sind ausgeschlossen (`:245`), und E läuft nach D1–D3. Die Kontrolle verlangt danach kein sichtbares 00:00 außer Musik und Nightlife (`:301–305`). Nach D sind die Nightlife-Kopien der Kneipentour ausgeblendet; übrig bleibt die Musik-Zeile.

### Teil 1, Teil 2, Kontrolle: Syntax und Unabhängigkeit

Teil 1 ist ein `SELECT` mit `WITH`, `UNION ALL` und `ORDER BY 1, 2` (`:26–81`). Der erste Zweig gruppiert (`:65`), die weiteren nicht; in PostgreSQL 15 ist das zulässig. `e.datum || ' · '` (`:67`, `:71`) ist gültig, weil das Literal Text ist; dasselbe Muster steht in der schon ausgeführten Datei `database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql`. Teil 2 läuft in `BEGIN`/`COMMIT` (`:84`, `:250`). Jede schreibende Anweisung hat ihr eigenes `WITH` (D1 `:87`, D2 `:130`, D3 `:165`, G `:200` und `:210`, E `:219`). Es gibt keine temporäre Tabelle. Die Kontrolle hat ihr eigenes `WITH` (`:253–280`). Die erste Prüfung ist ein `SELECT` ohne `FROM` mit Unterabfragen auf `dauer` (`:281–283`); in PostgreSQL ist `SELECT` ohne `FROM` gültig. `(16 - (SELECT count(*) FROM dauer)) || ' Touren…'` und `count(*) || ' noch sichtbar'` sind gültig, weil ein Operand Text ist. `max(d.id::text)` umgeht `max(uuid)`.

Nach dem ersten Lauf: 16 Dauerzeilen, keine sichtbare Tageszeile der Touren mehr, die ausgeblendeten Kopien leiten auf den Pfad der Dauerzeile, beide „Geschlossen“-Zeilen sind ausgeblendet, kein sichtbares 00:00 außer Musik und Nightlife. Ein zweiter Lauf findet die Dauerzeilen, lässt D1 aus, schreibt D2/D3 nicht neu auf schon ausgeblendete Kopien und lässt E ohne 00:00.

## Befunde

Keine.

## ausführbar: ja
