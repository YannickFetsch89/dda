# Cursor-Prüfung: Vergangene Eventseiten führen weiter (Plan Search-Console-Befunde, Schritt 4)

Geprüft am 29.12.2026, nur gelesen. Stand `04c5e45` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `docs/plan-search-console-befunde-2026-12-29.md` E7 und Schritt 4. Geprüft: `web/lib/abgelaufen.ts`, `web/components/abgelaufen-hinweis.tsx`, `web/app/event/[kategorie]/[slug]/page.tsx`, `web/tests/abgelaufen.test.tsx`, dazu `web/lib/termine.ts` (`buendeln`), `web/lib/datum.ts` (`metaZeile`, `tagKurz`), `web/lib/admin/seiten-verwerfen.ts` und die Cache-Tags der Eventseite.

Kein Code und kein Plan geändert, nichts committet, nichts gepusht. Maßstab: „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npm test` in `web/` | 114 Dateien, 1.500 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` auf den geänderten Dateien | ohne Befund |
| `npm run build` | fehlerfrei |

Lokal mit `next dev` gegen die Daten aus `.env.local`, Stand 29.12.2026:

- Reihe: `/event/stadtfuehrung/lorettoviertel-urbaner-charme-herzlichkeit-auf-ins-viertel-treffpunk-2026-12-04` zeigt „Nächster Termin: Sa 23.1., 11:00 Uhr“ und verlinkt denselben Reihentermin. `/event/kultur/fuehrung-schloss-klassik-schloss-benrath-2026-11-29` ebenso, „Sa 9.1., 15:30 Uhr“.
- Weder Reihe noch Ort: `/event/musik/weihnachtskonzert-in-wersten-stephanuskirche-ev-2026-12-20` behält den Link auf `/entdecken`.
- Ort, Fehlgriff: `/event/stadtfuehrung/altstadt-altbier-die-laengste-theke-der-welt-auf-ins-viertel-treffpunk-2026-12-11` (Treffpunkt Burgplatz 30, ohne Reihe) zeigt „Als Nächstes am selben Ort: Die Kneipen-Kult-Tour …“ und verlinkt den Termin am Treffpunkt Bolkerstraße 56. `/event/musik/woods-of-birnam-woods-of-birnam-lieblingsplatte-vol-10-zakk-nicht-im-zakk-2026-12-15` (Ort „zakk – nicht im zakk“, Konzert laut Text im Schauspielhaus) zeigt „Als Nächstes am selben Ort: Sonderverkauf Silvester-Tickets“ in `zakk – Halle`.

Auf 390 px Breite umbricht der Hinweis, kein waagerechter Überlauf. `role="status"` und `aria-hidden="true"` am Symbol sind gesetzt.

## Prüffragen

### 1. `naechsterTermin` und E7

Die Reihenfolge stimmt: derselbe `reihe.slug`, sonst derselbe Ort, sonst `null` und damit `/entdecken`. Gesucht wird in `pool.events` der Eventseite, also im schon geladenen 60-Tage-Pool. Es gibt keine neue Abfrage. Abgesagte und abgelaufene Kandidaten fallen weg. „Frühester“ heißt: Tag ab heute, an demselben Tag ein eintägiger Termin vor einem mehrtägigen, dann die Uhrzeit. Liegt der nächste Reihentermin hinter Tag 60, greift der Ort oder nichts; der Test bildet den fehlenden Reihentermin ab.

`pool.events` ist die gebündelte Liste. `buendeln` fasst gleichen Titel, Tag und Ort zu einem Eintrag zusammen und behält den frühesten nicht abgesagten Termin mit seiner Seite. Weitere Uhrzeiten desselben Tages fehlen dadurch nicht als Termin; der Hinweis zeigt die erste Uhrzeit, nicht „Diverse Uhrzeiten“ wie die Karte. Das ist für „nächster Termin“ brauchbar. Im Bestand vom 29.12.2026 bis 27.02.2027 gibt es 139 solcher Gruppen, darunter Weihnachtscircus mit 15:00 und 19:00.

### 2. Cache

Die Eventseite liegt in `EventSeiteGespeichert` mit `cacheLife("seite")` (neu nach 10 Minuten, verworfen nach 14 Tagen). Sie lädt `eventPoolLaden()`, dessen Tag `events` Next an die umschließende gespeicherte Seite weitergibt. Eine Änderung am verlinkten Event verwirft dessen eigene Seite sofort (`event-seite-<id>`) und setzt `events` auf `'max'`. Die vergangene Seite trägt nicht den Tag des verlinkten Events. Der erste Abruf danach kann noch den alten Hinweis zeigen; die Erneuerung läuft im Hintergrund. Das ist dieselbe Regel wie für die Empfehlungsliste derselben Seite und für andere Seiten nach einer Admin-Änderung. Hinnehmbar.

`heute` kommt aus dem Pool zum Zeitpunkt des Renderns. Nach Mitternacht kann eine gespeicherte Seite kurz einen Termin nennen, der inzwischen vorbei ist, bis die Seite im 10-Minuten-Takt neu entsteht. Eine selten abgerufene Seite kann bis zum nächsten Abruf die alte Fassung liefern; der erste Besucher stößt die Erneuerung an. Auch das gilt schon für den Hinweis „hat bereits stattgefunden“ selbst.

### 3. `gleicherOrt`

`gleicherOrt` ist die bestehende Regel der Empfehlungen: gleicher erster aussagekräftiger Abschnitt, sonst ganzer Name als Abschnitt der anderen Angabe. Für Häuser mit Sälen ist das gewollt (`zakk – Halle` / `zakk – Club`, Schauspielhaus Großes und Kleines Haus). Die Tests halten Rheinufer-Abschnitte und gleiche Kirchennamen in verschiedenen Stadtteilen nicht eigens fest; in den Ortsnamen vom 29.11.2026 bis 27.02.2027 fiel kein Kirchenpaar mit gleichem Kurznamen und verschiedenem Stadtteil auf. `Johanneskirche` und `Johanneskirche Düsseldorf` gelten als derselbe Ort, weil „Düsseldorf“ als Wort wegfällt. Das ist dieselbe Kirche.

Zwei Fehlgriffe sind live sichtbar, weil der Hinweis jetzt „am selben Ort“ sagt (Befund 1).

### 4. `terminZeit`

„läuft bis“ und „ab“ passen zur Sache: ein laufender mehrtägiger Termin nennt das Ende, ein später beginnender den Start. „läuft gerade“ gilt nur bei Ende offen und nennt das vorläufige Ende nicht, wie Plan Ausstellungen 4.8. Die übrige Website schreibt dafür „Ende offen“ bzw. „läuft bis 12.01.“ mit führender Null und `tagKurz` als „Sa 09.01.“. `terminZeit` schreibt „Sa 9.1.“ und „läuft bis 11.4.“. Der Plan selbst nennt als Beispiel „Sa., 16.1.“. Die Abweichung ist lesbar, aber nicht dieselbe Schreibweise wie die Karten derselben Seite (Befund 2). Bei mehreren Uhrzeiten nennt der Hinweis die erste, die Karte „div. Zeiten“ (Befund 3).

### 5. Darstellung

Der Kasten, `role="status"`, das Symbol mit `aria-hidden` und die Klasse `link` sind unverändert. Der Linktext ist bei der Reihe die Zeitangabe, beim Ort der Titel über `anzeigeTitel`. Auf dem Handy bricht der längere Ortssatz um; die Seite wird nicht breiter als 390 px. Der Fallback ohne Treffer bleibt „Aktuelle Events in Düsseldorf entdecken“.

## Befunde

### 1 · mittel · `web/lib/abgelaufen.ts` `ortBasis` / `gleicherOrt` Z. 48–66 und `naechsterTermin` Z. 140–142 · Hinweis „am selben Ort“

`ortBasis` nimmt den ersten Abschnitt vor dem Gedankenstrich. Bei „Auf ins Viertel – Treffpunkt Burgpl. 30“ ist das „auf ins viertel“, bei „zakk – nicht im zakk“ ist das „zakk“. Ohne passende Reihe im Pool gilt deshalb jeder andere Treffpunkt von Auf ins Viertel und jedes Event im zakk als derselbe Ort.

Live am 29.12.2026: Die Seite der Tour vom 11.12. (Burgplatz 30) sagt „Als Nächstes am selben Ort“ und führt zur Kneipen-Tour am 9.1. an der Bolkerstraße 56. Die Seite von Woods of Birnam (Ort „zakk – nicht im zakk“, Beschreibung: Schauspielhaus) führt zum Sonderverkauf in `zakk – Halle`. Die Empfehlungsliste darunter nutzt dieselbe Ortsregel schon länger; neu ist der Satz, der denselben Ort behauptet.

Vorschlag: Für den Hinweis nur dann „am selben Ort“ schreiben, wenn der Treffpunkt bzw. der volle Ortsname übereinstimmt, oder Angaben mit „nicht im“ und Veranstalter-Präfix vor dem Treffpunkt von `gleicherOrt` ausnehmen. Einen Test für beide Live-Fälle ergänzen. Solange die Reihe einen kommenden Termin im Pool hat, bleibt die erste Stufe richtig; der Fehlgriff trifft Seiten ohne solchen Reihentermin.

### 2 · niedrig · `web/lib/abgelaufen.ts` `terminZeit` Z. 148–153 · `web/lib/datum.ts` `tagKurz` Z. 64–66 und `metaZeile` Z. 127–137

Der Hinweis schreibt „Sa 9.1., 17:00 Uhr“. Die Karte darunter auf derselben Seite schreibt „Sa 09.01. · 17:00“. `kurzDatum` setzt die führende Null, `terminZeit` nicht. „läuft bis 11.4.“ weicht ebenso von „läuft bis 12.01.“ ab. „läuft gerade“ ist auf der übrigen Website „Ende offen“.

Vorschlag: `tagKurz` und `kurzDatum` verwenden und bei Ende offen „Ende offen“ schreiben, oder die kürzere Form im Plan als gewollt festhalten.

### 3 · niedrig · `web/lib/abgelaufen.ts` `terminZeit` Z. 153 · `web/lib/termine.ts` `buendeln` Z. 114–121

Bei mehreren Uhrzeiten am selben Tag liefert der gebündelte Eintrag die erste Uhrzeit und `uhrzeiten`. `terminZeit` liest nur `uhrzeit` und schreibt etwa „15:00 Uhr“. Die Karte schreibt „Diverse Uhrzeiten“. Der Link führt zur Seite der ersten Uhrzeit; die weiteren Uhrzeiten stehen dort.

Vorschlag: Wenn `uhrzeiten` gesetzt ist, „Diverse Uhrzeiten“ oder „ab 15:00 Uhr“ schreiben, analog zu `zeitLang`.

## Nicht als Befund

- Reihe vor Ort: Die Lorettoviertel-Tour vom 4.12. verlinkt den eigenen nächsten Reihentermin am 23.1., nicht die frühere Kneipen-Tour an einem anderen Treffpunkt. Die erste Stufe greift, solange die Reihe im Pool steht.
- Verschiedene Säle desselben Hauses (`zakk – Club` / `zakk – Halle`, Schauspielhaus) als gleicher Ort entsprechen der bestehenden Regel und dem Test „zakk – Halle“ / „zakk – Club“.
- Die Tests decken Reihe, abgesagten Reihentermin, fehlenden Reihentermin, allgemeinen Ort, laufende mehrtägige Kandidaten und die drei Hinweistexte ab. Es fehlen die beiden Orts-Fehlgriffe und der Fall mehrerer Uhrzeiten.

## Urteil

Befund 1 macht den neuen Satz „am selben Ort“ auf live vorhandenen Seiten falsch. Befund 2 und 3 sind Schreibweisen.

pushfähig: nein

## Nachtrag: Befunde eingearbeitet (29.12.2026)

- **Befund 1 (mittel):** Neue Funktion `gleicherOrtFuerHinweis` in `web/lib/abgelaufen.ts`, nur für den Satz „Als Nächstes
  am selben Ort“. Die Empfehlungsliste behält `gleicherOrt`.
  - Ein Ausweichort („… – nicht im zakk“, „nicht in der“, „nicht am“) ist nie derselbe Ort, auch nicht derselbe
    Ausweichort.
  - Bei einem Treffpunkt („Auf ins Viertel – Treffpunkt …“) zählt nur der gleiche volle Name.
  - Sonst gilt `gleicherOrt`, Säle desselben Hauses bleiben also derselbe Ort („zakk – Halle“ / „zakk – Club“,
    Schauspielhaus).
  - Die Bestandsprüfung aller Ortsangaben ab November mit gleichem ersten Abschnitt fand nur diese beiden Muster.
    „TBA – …“ war schon vorher ausgenommen.
- **Befund 2 (niedrig):** `terminZeit` nutzt `tagKurz` und `kurzDatum` und schreibt damit „Sa 16.01., 20:00 Uhr“,
  „ab Sa 16.01.“ und „läuft bis 11.04.“. Bei Ende offen steht „läuft, Ende offen“.
- **Befund 3 (niedrig):** Bei mehreren Uhrzeiten steht „Sa 16.01., diverse Uhrzeiten“.
- **Tests:** beide Live-Fälle, derselbe Ausweichort, Säle, `naechsterTermin` mit Treffpunkt, mehrere Uhrzeiten.
  vitest 1.505 grün, tsc und eslint sauber, Build fehlerfrei.
- **Lokal gegen Live-Daten:**
  - Tour vom 11.12. (Burgplatz) → /entdecken;
  - Woods of Birnam → /entdecken;
  - Lorettoviertel → „Nächster Termin: Sa 23.01., 11:00 Uhr“;
  - Theater an der Kö → „Mi 30.12., 20:00 Uhr“;
  - Areal Böhler → „Workshop: Baue deinen eigenen Hocker (Di 29.12., 12:00 Uhr)“.

## Nachprüfung (29.12.2026)

Geprüft am Stand `6c11895` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`. Grundlage: der Bericht oben, der Nachtrag, Plan E7, `web/lib/abgelaufen.ts`, `web/tests/abgelaufen.test.tsx` und der Diff `04c5e45..6c11895`. Kein Code und kein Plan geändert, nichts committet, nichts gepusht. Maßstab: „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

### Läufe

| Lauf | Ergebnis |
|---|---|
| `npm test` in `web/` | 114 Dateien, 1.505 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` auf den Dateien von Schritt 4 | ohne Befund |
| `npm run build` | fehlerfrei |

Lokal mit `next dev` auf Port 3865 gegen die Daten aus `.env.local`, danach gestoppt:

- `/event/stadtfuehrung/altstadt-altbier-die-laengste-theke-der-welt-auf-ins-viertel-treffpunk-2026-12-11` (Treffpunkt Burgplatz 30) zeigt den Link auf `/entdecken`.
- `/event/musik/woods-of-birnam-woods-of-birnam-lieblingsplatte-vol-10-zakk-nicht-im-zakk-2026-12-15` ebenso.
- `/event/stadtfuehrung/lorettoviertel-urbaner-charme-herzlichkeit-auf-ins-viertel-treffpunk-2026-12-04` zeigt „Nächster Termin: Sa 23.01., 11:00 Uhr“.
- `/event/kultur/fuehrung-schloss-klassik-schloss-benrath-2026-11-29` zeigt „Sa 09.01., 15:30 Uhr“.
- `/event/stadtfuehrung/unsere-altstadt-kneipenkulttour-stories-drinks-duesseldorfer-auf-ins-viertel-treffpunk-2026-11-12` (Treffpunkt Bolkerstraße 56, ohne eigenen Folgetermin der Reihe) zeigt „Als Nächstes am selben Ort: Die Kneipen-Kult-Tour … (Sa 09.01., 17:00 Uhr)“ am selben Treffpunkt.
- `/event/musik/beslik-zakk-halle-2026-12-21` und `/event/nightlife/friday-i-m-in-love-zakk-club-2026-12-25` zeigen beide „Als Nächstes am selben Ort: Sonderverkauf Silvester-Tickets (Di 29.12., 11:00 Uhr)“.
- `/event/kultur/poesiepause-kuenstler-innen-des-wortes-stoeren-den-unterrich-zakk-nicht-im-zakk-2026-12-23` zeigt weiter „Nächster Termin: Mo 11.01., 08:30 Uhr“, weil die Reihe greift.
- `/event/musik/songslam-duesseldorf-zakk-nicht-im-zakk-2026-11-18` und `/event/community/duesseldorf-social-night-out-treffpunkt-social-night-o-2026-11-05` zeigen `/entdecken`.

### Befund 1 · behoben

`naechsterTermin` vergleicht den Ort mit `gleicherOrtFuerHinweis`. Ein Ausweichort mit „nicht im“, „nicht in der“ oder „nicht am“ gilt nie als derselbe Ort. Nennt eine der beiden Angaben einen Treffpunkt, zählt nur der gleiche volle Ortsname. Sonst gilt weiter `gleicherOrt`.

Die beiden Live-Fälle vom ersten Bericht führen nicht mehr zu einem anderen Treffpunkt und nicht mehr ins zakk. Derselbe Treffpunkt Bolkerstraße 56 bleibt verknüpft. Die Tests halten die verschiedenen Treffpunkte, denselben Treffpunkt, „nicht im zakk“ gegen Halle und gegen sich selbst, die Säle und den Aufruf über `naechsterTermin` fest.

Im Bestand ab 1.11.2026 gibt es 1.059 Ortsangaben. `gleicherOrt` und die Hinweisregel unterscheiden sich nur bei den Treffpunkten von Auf ins Viertel, bei „zakk – nicht im zakk“ und bei den Treffpunkten „Social Night Out … Deutsche Oper am Rhein“. Unter den vergangenen Seiten ändert sich der Hinweis auf neun Seiten. Alle neun nannten bisher einen anderen Treffpunkt, das zakk statt des Ausweichorts oder den PubCrawl an der Oper. Keine Saalpaarung fällt weg.

### Befund 2 · behoben

`terminZeit` nutzt `tagKurz` und `kurzDatum`. Die geprüften Seiten schreiben „Sa 23.01.“, „Sa 09.01.“ und „Di 29.12.“, dieselbe Form wie `metaZeile`. Bei Ende offen steht „läuft, Ende offen“. Die Karte schreibt dafür „Ende offen“; im Hinweissatz bleibt „läuft“ die Zeitangabe. Die Tests erwarten die neue Schreibweise.

### Befund 3 · behoben

Sind `uhrzeiten` gesetzt, schreibt `terminZeit` „diverse Uhrzeiten“. `buendeln` setzt `uhrzeiten` nur, wenn mehr als eine Uhrzeit übrig bleibt, sonst `null`. Die Seite übergibt den gebündelten Eintrag aus `pool.events`. Der Test deckt zwei Uhrzeiten ab. „Diverse Uhrzeiten“ auf der Karte und „diverse Uhrzeiten“ im Satz unterscheiden sich nur in der Großschreibung mitten im Satz.

### Neue Fehler

Keine. Säle und Schreibweisen desselben Hauses bleiben derselbe Ort: zakk mit Halle, Club, Kneipe, Studio, Raum 4, Tanzraum und Biergarten; Schauspielhaus mit Großem Haus, Kleinem Haus, Unterhaus und Foyer; FFT, Tonhalle, Rheinisches Landestheater. Live zeigen Halle und Club denselben nächsten Termin im zakk.

Weitere Treffpunkt-Angaben im Bestand, etwa „Treffpunkt Oststraße 147“ oder „Treffpunkt: Ratinger Tor“, beginnen mit dem Treffpunkt selbst. `AWO-Treff Angerland` und `Homberger Treff` enthalten das Wort Treffpunkt nicht als eigenes Wort und bleiben bei `gleicherOrt`. „nicht allein“ in einer Online-Angabe trifft die Ausweichregel nicht. Im Bestand ab November ist „zakk – nicht im zakk“ die einzige Angabe mit „nicht im“, „nicht in der“ oder „nicht am“.

Die Empfehlungsliste nutzt weiter `gleicherOrt`. Das war nicht Gegenstand der drei Befunde; der Satz „am selben Ort“ steht nur im Hinweis.

### Nicht als Befund

- Zwei Termine mit demselben Ausweichort „zakk – nicht im zakk“ gelten für den Ortssatz nicht als derselbe Ort. Hat die Seite eine Reihe mit kommendem Termin, führt der Hinweis weiter dorthin, etwa bei der Poesiepause.
- Die Seiten der Social Night Out mit Treffpunkt an der Oper oder am Mendelssohn-Denkmal verwiesen bisher auf den PubCrawl „Deutsche Oper am Rhein“. Der Treffpunkt und der PubCrawl haben nicht denselben vollen Ortsnamen. Ohne kommenden Termin derselben Reihe zeigt der Hinweis jetzt `/entdecken`.
- „läuft, Ende offen“ ist länger als „Ende offen“ auf der Karte und im Hinweissatz verständlich.

### Urteil

Befund 1 bis 3 sind behoben. Die Änderung trennt die Treffpunkte und den Ausweichort und lässt die Säle desselben Hauses zusammen. Neue Befunde gibt es nicht.

pushfähig: ja
