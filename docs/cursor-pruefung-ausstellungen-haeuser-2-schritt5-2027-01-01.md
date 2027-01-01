# Cursor-Prüfung: Ausstellungen Häuser 2, Schritt 5 Aufräum-SQL (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `913b868`. Grundlage: `docs/plan-ausstellungen-haeuser-2-2026-12-22.md`, E3, E3b, Schritt 5 und Anhang D D9. Kein Code geändert, die Aufräum-SQL nicht ausgeführt. Den Bestand habe ich nur gelesen (die 16 Kopien, Hauszeile `726db048`, Eröffnung `8058f0fb`, Wachhaus `f16b4054`, weitere Zeilen mit Polataiko oder Wachhaus im Titel, `event_seo_entscheidungen`). Öffentlich gelesen: g-h-h.de/ausstellung, diesdas.events (`/ausstellungen`, Hauszeile, Eröffnung, Suche Polataiko) und die HTTP-Status der alten und neuen Adressen.

**Ergebnis:** ein Befund, niedrig. ausführbar: ja.

Während der Prüfung war der Bestand zuerst noch der Stand vor der SQL (um 09:32 Uhr zeigte `/event/musik/wachhaus-24-…` 200, die Kultur-Adresse leitete dorthin). Um 09:48 Uhr waren die 16 Kopien ausgeblendet, ihre Adressen antworteten mit 301 auf die Hauszeile, die Eröffnung blieb 200, und `/event/musik/wachhaus-24-…` leitete mit 308 auf `/event/kultur/wachhaus-24-…`. Diese Prüfung hat die SQL nicht ausgeführt.

## Was hält

### Teil A: die 16 IDs sind Kopien von Taras Polataiko

Die Hauszeile `726db048` ist die Ausstellung des Gerhart-Hauptmann-Hauses, 20.11.2026–29.01.2027, ohne Uhrzeit, Quelle „Gerhart Hauptmann Haus“, sichtbar, Slug `…-2026-11-20-b`. Die Hausseite nennt dieselbe Laufzeit. Die 16 IDs in `database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql:29–46` gehören zu derselben Schau:

- VisitDüsseldorf `6518706b`: Laufzeit 19.11.2026–29.01.2027, Titel „Taras Polataiko«. Auf der Suche nach dem alten Czernowitz“, Ort „Stiftung Gerhart-Hauptmann-Haus“, ohne Uhrzeit. Anderer Beginn als die Hauszeile, deshalb keine Zusammenführung (D3, E3).
- 12 Rausgegangen-Zeilen an den Tagen 20.11., 25.11., 27.11., 30.11., 03.12., 07.12., 09.12., 14.12., 17.12., 21.12., 22.12.2026 und 04.01.2027, jeweils 10:00, Ort „Gerhart Hauptmann Haus“, Titel wie die Hauszeile, ohne `datum_bis`. Das sind die Tageszeilen aus E3b und D9, nicht die Eröffnung.
- 3 Kulturportal-Zeilen am 20.11., 17.12. und 22.12.2026, Titel wie die Visit-Zeile, Ort „Düsseldorf“, ohne Uhrzeit.

Weitere Zeilen mit Polataiko im Titel gibt es nicht. Sichtbar bleiben genau zwei: die Hauszeile und die Eröffnung.

Die Eröffnung `8058f0fb` steht nicht in der Liste (`:17`). Sie ist „Ausstellungseröffnung: »Taras Polataiko …«“, 19.11.2026, 19:00, Quelle Rausgegangen, sichtbar. Die Live-Seite antwortet mit 200 und zeigt 19:00. Die Kontrolle verlangt beide IDs sichtbar (`:157–160`).

### Wächter, Reihenfolge, Ziel, Tabelle

Teil 1 und Teil 2 nehmen eine Kopie nur, wenn sie noch sichtbar ist, Tag und Quelle zur festen Liste passen und die Hauszeile sichtbar ist (`:51`, `:92`, `:122`). Teil 1 zeigt Quelle, Tag, Ende, Uhrzeit, Ort, Titel und die Hauszeile (`:47–48`). Zuerst schreibt A1 die Weiterleitung (`:69–96`), danach blendet A2 nur Zeilen aus, deren Eintrag `weiterleiten` auf genau diese Hausadresse zeigt (`:117–122`). Das Ziel ist dieselbe Formel wie in `database/visit_sonderoeffnung_2026-12-29.sql:34`: `/event/` plus Kategorie der Hauszeile (`family` wird `familie`) plus Slug (`:88`, `:121`). Die Hauszeile ist `kultur`, der Slug endet auf `-b`; die Live-301 der Visit-Adresse und der Rausgegangen-Adresse vom 04.01. zeigen auf `/event/kultur/taras-polataiko-ein-kuenstler-als-archaeologe-auf-der-suche-gerhart-hauptmann-haus-2026-11-20-b`.

`event_seo_entscheidungen.event_id` ist PRIMARY KEY, `slug` ist UNIQUE (`database/event_seo_2026-11-05.sql:10–11`). A1 schreibt `event_id` und den Slug der Kopie und aktualisiert bei Konflikt nur Aktion, Ziel und Zeitpunkt (`:94–96`). Kein anderer Eintrag zeigte auf einen der 16 Kopien-Slugs.

### Ausgeblendete Visit-Zeile und spätere Läufe

Schritt 1 sucht gleichen Titel, Tag und Ort und filtert `abgelehnt` nicht (`database/client.py:837–843`). Die Visit-Zeile behält Titel, 19.11. und „Stiftung Gerhart-Hauptmann-Haus“. Ein späterer Visit-Lauf mit denselben Werten trifft `6518706b`. `_anreicherungs_update_bauen` schreibt `abgelehnt` nicht (`database/client.py:46–56`, `:266–370`); die Felderliste enthält das Feld nicht, und `events_speichern` setzt es beim Update nicht. Die Zeile bleibt ausgeblendet. `_laufzeitbestand` lässt ausgeblendete Laufzeiten weg (`database/client.py:423`), deshalb greift `laufzeit_derselben_seite` die verborgene Visit-Zeile nicht; der Fang hängt an Schritt 1 mit unverändertem Titel, Tag und Ort. Die Slug-Prüfung liest ebenfalls ohne `abgelehnt`-Filter (`database/client.py:674–681`). Der Unique-Schlüssel `(titel, datum, ort, uhrzeit)` bleibt durch die ausgeblendete Zeile belegt.

### Teil B: Wachhaus #24

`f16b4054` ist „Wachhaus #24: Lillith Sachsenhauser“, 10.01.–28.02.2027, Raketenstation Hombroich, Quelle Insel Hombroich. Vor der SQL stand die Zeile unter `/event/musik/…`. Teil B setzt `kultur` und `ausstellungen` und ergänzt `kategorie` und `unterkategorie` in `redaktion_felder`, nur solange die Kategorie noch `musik` ist (`:125–128`). `redaktion_felder` ist `TEXT[] NOT NULL DEFAULT '{}'` (`database/admin_events_2026-11-23.sql:18`), das Anhängen wird dadurch nicht NULL.

Die Kategorisierung lädt `redaktion_felder` und schreibt `kategorie` nicht, wenn das Feld geschützt ist (`pipeline/categorizer.py:228`, `:329–330`). `nachtragen` füllt nur leere Unterkategorie und lässt Zeilen aus, deren `redaktion_felder` `unterkategorie` enthält (`pipeline/unterkategorien.py:166–168`). `vereinheitlichen` zählt geschützte Zeilen mit, ändert sie aber nicht (`pipeline/unterkategorien.py:280–281`). Nach dem Lauf steht die Zeile auf kultur/ausstellungen, `redaktion_felder` enthält beide Felder, die Beschreibung ist weiter leer.

Die Website lädt das Event über den Slug, ohne die Kategorie im Pfad (`web/lib/pfad-pruefung.ts:196–199`). Stimmt die Kategorie im Pfad nicht, leitet der Proxy mit 308 auf `eventPfad` (`web/lib/pfad-pruefung.ts:484–485`, `web/proxy.ts:140–144`). Live: `/event/musik/wachhaus-24-lillith-sachsenhauser-raketenstation-hombroich-2027-01-10` antwortet mit 308 auf die Kultur-Adresse, die Kultur-Adresse mit 200. Eine 301 in `event_seo_entscheidungen` braucht es nicht: der Proxy schlägt diese Einträge nur über den Slug nach, ohne die Kategorie (`web/lib/seo-entscheidungen.ts:9–10`, `:48–50`), und eine Weiterleitung desselben Slugs träfe auch die neue Kultur-Adresse.

### Wiederholbar, ohne temporäre Tabelle, Kontrolle

Teil 1 liest nur. Teil 2 läuft in `BEGIN`/`COMMIT` (`:66`, `:130`) und nutzt CTEs, keine temporäre Tabelle. Nach dem ersten Lauf sind die Kopien ausgeblendet: A1 nimmt nur sichtbare Kopien (`:92`), A2 nur sichtbare (`:122`), Teil B nur `kategorie = musik` (`:128`). Ein zweiter Lauf ändert 0 Zeilen. Die Kontrolle ist ein `UNION ALL` aus vier Prüfungen und antwortet mit `ok`: 16 Kopien ausgeblendet, 16 Weiterleitungen auf die Hausadresse, Hauszeile und Eröffnung sichtbar, Wachhaus kultur/ausstellungen und beide Felder geschützt (`:143–166`).

## Befunde

### 1. niedrig – Schreibwächter ohne Titel

E3b verlangt als Wächter „Titel unverändert“ und eine sichtbare Laufzeit. Teil 1 zeigt den Titel (`database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql:47`), A1 und A2 prüfen aber nur Sichtbarkeit, Tag, Quelle und die sichtbare Hauszeile (`:92`, `:122`). `database/visit_sonderoeffnung_2026-12-29.sql:36` und `:53` prüfen den Titel mit. Die 16 IDs, Tage, Quellen und Titel stimmen im gelesenen Bestand; ein zwischen Teil 1 und Teil 2 geänderter Titel derselben ID würde trotzdem ausgeblendet. Teil 1 vor Teil 2 ausführen, wie der Kopf der Datei verlangt (`:5–6`).

## ausführbar: ja
