# Cursor-Prüfung: /heute, /morgen, /wochenende (Plan Search-Console-Befunde, Schritt 3)

Geprüft am 29.12.2026, nur gelesen. Stand `0489f98` („Plan Search-Console-Befunde: Schritt 1 abgenommen“) auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Umsetzung in `a86df03`. Seit `0d6a9ad` hat sich nur die Plan-Historie geändert; die sieben genannten Dateien sind unverändert. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `docs/plan-search-console-befunde-2026-12-29.md` E6 und Schritt 3. Geprüft: `web/lib/tagestext.ts`, `web/app/heute/page.tsx`, `web/app/morgen/page.tsx`, `web/app/wochenende/page.tsx`, `web/components/tagesplaner.tsx`, `web/app/globals.css`, `web/tests/tagestitel.test.ts`, dazu `web/lib/seo.ts`, `web/lib/daten.ts` und `web/lib/datum.ts`.

Kein Code und kein Plan geändert, nichts committet, nichts gepusht. Maßstab: „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npm test` in `web/` | 113 Dateien, 1.475 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` auf den geänderten Dateien | ohne Befund |
| `npm run build` | fehlerfrei, ohne „uncached data“ und ohne „runtime data“ in `generateMetadata` |

Routenliste des Builds: `/heute` und `/morgen` statisch, Revalidate 10 min, Expire 1 h. `/wochenende` teilweise vorgerendert, 5 min / 10 min. Das Prerender-Manifest setzt für `/heute` `initialRevalidateSeconds` 600 und `initialExpireSeconds` 3600.

Lokal mit `next start` gegen die Daten aus `.env.local`, Stand 29.12.2026: `/heute` Titel „Veranstaltungen heute in Düsseldorf – Di., 29.12.“, `og:title` „Heute in Düsseldorf“, H1 „Heute“, Unterzeile „Dienstag, 29. Dezember · 70 Events in Düsseldorf“. `/morgen` entsprechend mit „Mi., 30.12.“. `/wochenende` Titel „Wochenende in Düsseldorf – Tipps für 1.–3.1.“, Kopfzeile „1. Januar – 3. Januar“. `/wochenende?tag=sa` bleibt `noindex, follow` ohne Canonical, auch mit Googlebot-Kennung. Auf 390 px Breite kein waagerechter Überlauf; Höhepunkte und die beiden Filter-Links umbrechen.

## Prüffragen

### 1. Cache (E6)

`generateMetadata` von `/heute`, `/morgen` und `/wochenende` und der Tagesplaner rufen denselben `eventPoolLaden()` auf. Die Funktion trägt `"use cache"`, `cacheTag` für die Events und im Erfolgsfall `{ stale: 300, revalidate: 600, expire: 3600 }`. „heute“ kommt aus diesem Pool, nicht aus einer Uhr beim Rendern. `/morgen` bildet den Folgetag mit `plusTage(heute, 1)`, der Tagesplaner mit `tageVoraus={1}` ebenso.

Die drei Seiten setzen kein eigenes `cacheLife`, kein Route-Segment `revalidate` und kein `ensureStatic`. Das 14-Tage-Profil `seite` steht nur auf den Eventseiten. `/heute` und `/morgen` erben den Pool-Takt: 10 Minuten neu, spätestens nach einer Stunde weg. Damit können Titel, Unterzeile und Liste nach Mitternacht höchstens bis zum nächsten Pool-Takt, und nicht länger als die Liste, den alten Tag zeigen. Die Abnahme kurz nach Mitternacht bleibt eine Live-Prüfung nach dem Deploy.

`generateMetadata` mit `await eventPoolLaden()` bricht die Vorab-Erzeugung nicht. Der Build lief durch. Unter Cache Components darf `generateMetadata` gecachte Daten lesen; ungelesen zur Laufzeit wäre der Build an dieser Stelle gescheitert. `/wochenende` liest weiter `searchParams` und bleibt deshalb teilweise dynamisch; der Titel kommt trotzdem aus dem Pool.

### 2. /wochenende

Titel und Programm nehmen denselben Zeitraum. `generateMetadata` ruft `wochenende(pool.heute)` auf, `wochenendProgramm` ruft `wochenende(pool.heute)` ebenfalls auf. `wochenende()` liefert an Samstag und Sonntag das laufende Wochenende Freitag bis Sonntag, sonst den kommenden Freitag bis Sonntag. Am 29.12.2026, am 1., 2. und 3.1.2027 ist das jeweils der 1. bis 3. Januar. Titel und Kopfzeile nennen diese drei Tage.

`wochenendSeitenTitel` schreibt immer Freitag bis Sonntag. Die sichtbare Kopfzeile tut dasselbe. Der Satz aus `wochenendZahlen` kürzt den Zeitraum ab Samstag auf die noch kommenden Tage; das ist die bestehende Satzregel und nicht der Seitentitel. `noindex` bei Parametern bleibt: `generateMetadata` setzt weiter `hatParameter(await props.searchParams)`. `/wochenende?tag=sa` antwortet mit `noindex, follow` und ohne Canonical. Die Seite ohne Parameter bleibt indexierbar mit Canonical `/wochenende`.

### 3. Tagesplaner

Die Höhepunkte kommen aus derselben Tagesliste, die die Seite zeigt: `filtern` auf den Tag, danach `hoehepunkte`, das Abgesagte auslässt und nach `nachBeliebtheit` höchstens drei nimmt. Am 29.12.2026 stehen Weihnachtspromenade, BERNARDA ALBAS HAUS und Fiesta Salsa sowohl im Satz als auch in der Zeitleiste. Dasselbe gilt für `/morgen` und für `/tag/2027-01-15`.

Die Filter-Links nutzen vorhandene Adressen. Heute `datum=heute`, morgen `datum=morgen`, sonst das ISO-Datum. `zeitraumAuflösen` nimmt ein gültiges ISO-Datum als eigenen Tag (`von` = `bis` = Datum). `/entdecken?datum=2027-01-15&preis=kostenlos` zeigt den Zeitraum „Fr 15.01.“. `/tag/2027-01-15` verlinkt `datum=2027-01-15`.

Leerer Tag: `tagesSatz` liefert weiter einen Satz, `hoehepunkte([])` ist leer, die Filter-Links erscheinen nur, wenn die Liste passende Events hat. Beispieldaten: `satz` bleibt `null`, deshalb weder Höhepunkte noch Filter-Links, wie schon der Tagessatz. Vergangener Tag: `VergangenerTag` kehrt vorher zurück; `/tag/2026-12-20` zeigt weder Höhepunkte noch die neuen Links und bleibt `noindex`.

### 4. Seiten ohne `socialTitel`

`seitenMetadaten` ist in diesem Schritt unverändert. Ohne `socialTitel` bleibt der Open-Graph- und Twitter-Titel der Seitentitel. `/kostenlos` liefert weiter `<title>` und `og:title` „Kostenlose Events in Düsseldorf“. Die drei Tagesseiten setzen `socialTitel` auf die bisherigen kurzen Titel; nur ihr `<title>` ist neu.

### 5. Tests, Barrierefreiheit, Layout

`web/tests/tagestitel.test.ts` prüft die Titelformen einschließlich Monats- und Jahreswechsel und die Höhepunkte (höchstens drei, ohne Abgesagte, mit Bild zuerst, leere Liste). Nicht als eigener Test stehen: gemeinsamer Pool von Metadaten und Liste, Titel und Programm am Samstag und Sonntag, `socialTitel` der drei Seiten, Filter-Links mit ISO-Datum, leere Tage, Beispieldaten und vergangene Tage. Die Auflösung eines ISO-Datums ist in `startseite-kennzahlen.test.ts` schon geprüft. Die fehlenden Fälle sind in dieser Prüfung am Code und an der laufenden Seite gesehen; ein eigener Befund daraus entsteht nicht.

Die Linktexte sind sichtbar („Heute Abend“, „Kostenlos heute“, die Eventtitel). Das Pfeil-Icon kommt aus `Icon` und trägt `aria-hidden="true"`. Auf 390 px umbrechen Unterzeile, Höhepunkte und Filter-Links; die Seite wird nicht breiter als der Viewport.

## Abgleich mit E6 und Schritt 3

- Seitentitel entsprechen den festgelegten Formen. Die H1 bleibt „Heute“, „Morgen“ und „Unser Wochenend-Programm“.
- Die Unterzeile trägt „in Düsseldorf“. Darunter stehen Höhepunkte und die Hinweise auf Abend und kostenlos.
- Open Graph und Twitter behalten die kurzen Titel.
- Die Startseite ist unverändert.
- Rückweg bleibt der Revert des Commits.

## Befunde

Keine.

## Nicht als Befund

- `/entdecken` nimmt für einen Tag auch Langläufer auf, die Tagesliste ohne `mitLanglaeufern` nur Termine, die an diesem Tag beginnen. Die Links führen auf die vorhandenen Filter, wie Schritt 3 es verlangt. Ein Link erscheint nur, wenn die gezeigte Tagesliste selbst einen Abendtermin oder ein kostenloses Event hat.
- Die Höhepunkte übernehmen `anzeigeTitel`. Steht der Quelltitel in Versalien, bleibt das so, wie in der Zeitleiste darunter.
- Das vorgerenderte HTML von `/wochenende` enthält den neuen Titel noch nicht, weil die Metadaten `searchParams` lesen. Die Antwort von `next start` und die Antwort mit Googlebot-Kennung enthalten den Titel.

pushfähig: ja
