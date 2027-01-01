# Cursor-Prüfung: Sammelabschnitte, Code Schritt 6b

Geprüft am 01.01.2027, nur gelesen. Stand `0bec3ac` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal, nicht gepusht. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Kein Code, kein Plan und kein Mockup geändert, nichts committet, nichts gepusht. Einzige neue Datei ist dieser Bericht. Maßstab: Teilplan `docs/plan-sammelabschnitte-2027-01-01.md`, Fassung 2a, baufähig laut `docs/cursor-pruefung-sammelabschnitte-plan-2027-01-01.md`. „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

## Umfang

- Diff `git diff HEAD~1`: `web/lib/sammelabschnitte.ts`, `web/components/sammelabschnitte.tsx`, `web/tests/sammelabschnitte.test.tsx`, `web/app/kategorie/[slug]/page.tsx`, `web/app/event/[kategorie]/[slug]/page.tsx`, `web/lib/schalter.ts`, `web/app/globals.css`, dazu Plan-Historie und der schon vorhandene Prüfbericht
- `web/lib/ableitungen.ts` (`istKostenlos`), `web/lib/daten.ts` (Pool, `quelle`), `web/lib/landing-listen.ts`, `web/lib/listen-json-ld.ts`
- Lokal `http://localhost:3872`: `/kategorie/stadtfuehrung` bei 375 px und 1280 px, Sprung auf `#krimitour`, `/kategorie/kultur`, Eventseiten Nachtwächter 02.01. und 04.03., Altstadt-Führung, Mochi-Tour
- Datenbank nur gelesen, Pool wie die Website bis 02.03.2027, gebündelt
- `npx vitest run tests/sammelabschnitte.test.tsx`: 36 Tests grün. `npx tsc --noEmit`: ohne Fehler

## Befunde

### Hoch

Keine.

### Mittel

Keine.

### Niedrig

**SC1 – „nicht vorbei“ ist als Startdatum ab heute umgesetzt.** Plan Abschnitt 3.1, Grundlage: Einträge des 60-Tage-Pools, Kategorie Stadtführung, nicht abgesagt, nicht vorbei. `kommendeEintraege` in `web/lib/sammelabschnitte.ts` (Zeilen 142–145) behält nur `datum >= pool.heute`. Der Pool enthält auch Termine, die vor heute begonnen haben und über `datum_bis` noch laufen. „Vorbei“ heißt auf der Website sonst `(datum_bis ?? datum) < heute` (`istAbgelaufen`).

Am 01.01.2027 betrifft das einen gebündelten Stadtführungs-Eintrag: „Düsseldorf im Winterzauber – Deine Weihnachtsschatzsuche“, 26.11.2026 bis 12.01.2027. Er trifft keines der vier Muster. Die Zählung der Abschnitte bleibt deshalb gleich: Nachtwächter 43, Krimitour 66, Altbier 146, Kulinarisch 77, dieselben Zahlen wie Plan und lokale Seite. Eine spätere laufende Tour, deren Titel ein Muster trifft, würde in der Faktenzeile und an der Schwelle 3 fehlen, der Rückverweis könnte ausbleiben.

Vorschlag: in `kommendeEintraege` `(e.datum_bis ?? e.datum) >= pool.heute` statt `e.datum >= pool.heute`, und ein Test mit einem Eintrag, der vor heute begonnen hat und noch läuft.

## Prüffragen

1. **Regeln, Muster, Texte.** Die vier Formate stehen in der Planreihenfolge. Das erste passende Muster gewinnt. Die Ausnahme nimmt Little Tokyo, Klein-Tokio, Japan und Mochi aus den kulinarischen Touren. Im gelesenen Pool trifft kein Stadtführungs-Titel zwei Formate. Die Mochi-Tour und die Altstadt-Führung bekommen keinen Rückverweis. R1 liest Beträge vor „€“, überspringt kostenlose Einträge über `istKostenlos` und zeigt „ab X €“ bzw. „auch kostenlos“. „5,00 €“ bleibt ein Betrag. R2 zeigt „N Touren“ nur ab zwei Touren. R3 zählt die gebündelten Einträge. R4 nimmt je Tour den nächsten Eintrag, sortiert die Touren nach Anzahl, bei Gleichstand nach Datum, Uhrzeit und Titel, zeigt höchstens vier Zeilen nach Datum und Uhrzeit. R5 verlinkt höchstens drei Reihen mit mindestens zwei Einträgen, Name bis „ | “. Die lokale Seite zeigt dieselben Fakten, Zeilen und Links wie das Mockup: Nachtwächter ab 22 €, 2 Touren, 43 Termine, beide Reihen; Krimitour ab 5 €, 6 Touren, 66 Termine, die vier Zeilen vom 01.01. mit der Krimitour zuletzt; Altbier ab 15 €, 8 Touren, 146 Termine; Kulinarisch ab 35 €, 6 Touren, 77 Termine. Überschriften, die vier redaktionellen Texte und die vier Rückverweis-Texte stimmen nach Zusammenziehen der Plan-Zeilenumbrüche wörtlich mit Abschnitt 3 und 4. Die einzige Abweichung von der Grundlage ist SC1.

2. **Pool und Cache.** Die Kategorieseite ruft weiter nur `eventPoolLaden()` und übergibt diesen Pool an `sammelAbschnitte`. Die Eventseite lädt den 60-Tage-Pool über `poolPflicht` und bildet den Rückverweis mit `sammelRueckverweis(e, pool)`, nicht mit `nachbarn` aus dem Fernpool. Die Nachtwächter-Seite vom 04.03. (hinter Tag 60) zeigt den Rückverweis auf `/kategorie/stadtfuehrung#nachtwaechter`; die ähnlichen Events derselben Seite kommen aus dem März. Es gibt keine neue Abfrage und keinen neuen Cache-Eintrag. Beide Seiten hängen weiter am bestehenden Pool. Bei Beispieldaten ist `pool.quelle` nicht `"supabase"`. Dann bleiben Abschnitte, Listenüberschrift und Rückverweis weg. Die Kategorieseite zeigt die Beispielliste weiter wie bisher. Die Eventseite speichert Beispieldaten ohnehin nicht, weil `poolPflicht` wirft.

3. **Unveränderte Teile.** JSON-LD kommt weiter aus `eventListeJsonLd` mit der 30-Tage-Liste `events`; die ItemList hat 30 Einträge, der erste ist die Altstadt-Kneipentour, kein Sammelabschnitt. Die noindex-Regel zählt weiter `kommende(pool, slug)` gegen `MIN_EINTRAEGE`; die Seite ist `index, follow`. Feinfilter und Reihen-Chips zählen weiter die 30-Tage-Liste. Die Liste selbst ist dieselbe `EventListe`. `/kategorie/kultur` zeigt weder „Beliebte Touren“ noch die Listenüberschrift. Die Unterkategorieseiten sind unverändert.

4. **HTML und Barrierefreiheit.** Die Folge ist h1, dann h2 „Beliebte Touren“, die vier Format-h2, h2 „Alle Stadtführungen der nächsten 30 Tage“, danach die Karten-h3. Die ids `nachtwaechter`, `krimitour`, `altbier-touren`, `kulinarische-touren`, `sa-…` und `sa-sprung-titel` sind eindeutig. Die Sprunglinks zeigen auf die Abschnitts-ids. Es gibt kein zusätzliches `scroll-margin`. Bei 375 px lag nach dem Sprung auf `#krimitour` die Abschnittskante bei 57 px und die Überschrift bei 86 px, die eingeklappte Leiste endete bei 45 px. Bei 1280 px lag die Abschnittskante bei 84 px und die Überschrift bei 113 px, der klebende Kopf endete bei 73 px. Bei 375 px ist `scrollWidth` 375. Die Chips umbrechen; der längste Chip „Altbier- und Brauhaus-Touren“ endet bei 235 px. Der Rückverweis bleibt zwischen 20 px und 355 px. Die Kategorie-Leiste scrollt wie bisher in sich.

5. **Schalter.** `SAMMELABSCHNITTE_AKTIV` steht auf `true`. Ist er `false`, setzt die Kategorieseite `abschnitte` auf `[]`. `SammelAbschnitte` gibt dann nichts aus, und die Listenüberschrift hängt an `abschnitte.length > 0`. Die Eventseite setzt `sammel` auf `null`, der Rückverweis entfällt. Abschnitte, Listenüberschrift und Rückverweis verschwinden damit vollständig. Den ausgeschalteten Stand habe ich nicht durch Umlegen des Schalters gebaut, nur im Code gelesen.

6. **Tests.** Die 36 Tests decken die Titel aus Abschnitt 2 samt PubCrawl, Moveat und der Japan-Ausnahme, die Kategoriegrenze, den ersten Treffer, die Preistexte einschließlich `istKostenlos` und SB1, den R4-Fall der Krimitour, den Gleichstand nach Datum, Uhrzeit und Titel, R5 samt Namenskürzung, die Mindestzahl 3, abgesagte und vergangene Einträge, den Rückverweis und die Komponente einschließlich des leeren Falls. Nicht im Test stehen die vier redaktionellen Texte, die übrigen drei Rückverweis-Texte, der ausgeschaltete Schalter und der Fernpool. Die Texte habe ich gegen den Plan gelesen, den Fernpool auf der März-Seite. Das reicht für die Regeln. SC1 hat keinen Test, weil der Code diese Lesart nicht umsetzt.

## Ergebnis

Die Umsetzung trifft R1–R5, die Mindestzahl, die Muster, die Texte, den 60-Tage-Pool und die unveränderten Seitenteile. SC1 ist niedrig und ändert die heutige Seite nicht.

pushfähig: ja
