# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 16)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 16; Anhang N, E4 „Fehler beim Laden“ zu `rahmenDaten()`, E5 K3, Abschnitte 3 und 7, dazu der übrige Plan auf Widersprüche), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung13-crawl-geschwindigkeit-plan-2026-12-21.md`, Code in `web/components/rahmen.tsx`, `web/lib/ableitungen.ts`, `web/lib/spielstaetten-daten.ts` und den zugehörigen Ladern. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. AB1–AB3

| Befund | Stand | Was noch fehlt |
|---|---|---|
| AB1 G1-Regel lässt Pool-Werte offen | erledigt | E4 lässt `rahmenDaten()` bei nicht ladbarem Pool keinen Wert aus dem Pool rechnen. Die Tabelle nennt Wochenzähler, Kategorien in Kopf und Fuß, Kostenlos-Zähler, Top-Stadtteile, den Hinweis und die Guide-Zahlen. „wie heute bei einem Fehler“ steht in dieser Regel nicht mehr. Der Test verlangt in Produktion leere Wochenzähler, Kostenlos-Zähler 0, leere Top-Stadtteile und keinen Hinweis, mit Beispiel-Pool und mit `fehler`. Die Zeilennummern treffen `components/rahmen.tsx` und `lib/ableitungen.ts` Zeilen 215–218. Ein älterer Satz im Rahmen-Schnitt bleibt unscharf (AC1). |
| AB2 K3 ohne `eventOrtLink` | erledigt | K3 nennt jede Event-Seite, deren Event eine `ort_id` hat. `eventOrtLink(e.id)` läuft auf jeder Event-Seite (`page.tsx` Zeile 127) und liest die Ortszeile über `ortZeileAbfragen`, sobald `ort_id` gesetzt ist (`spielstaetten-daten.ts` Zeilen 238–244). `ortZeileLaden(e.ort_id)` bleibt der zusätzliche Weg bei Rausgegangen (Zeile 137). |
| AB3 Ziel und Admin-Abnahme ohne G2 | erledigt | Abschnitt 3 nimmt den Neustart zwischen Änderung und Abruf aus und verweist auf G2 in E5. Die Admin-Abnahme verlangt, dass die Website dazwischen nicht neu startet, und prüft `~/dda/logs/website.log` auf „Website wird gestartet“. Die Zeile steht in `web/deploy/website.sh` Zeile 189, die Datei in Zeile 20. |

## 2. Rahmen-Tabelle und `components/rahmen.tsx`

`rahmen.tsx` lädt den Pool an drei Stellen: `wochenZaehler` (Zeilen 29–33), `DatenHinweis` (Zeilen 198–200) und `Fuss` (Zeilen 212–214). Daraus entstehen genau diese angezeigten Werte:

- Wochenzähler je Kategorie aus den Events der nächsten 7 Tage (`pool.events`, `pool.heute`). `Kopf` (Zeilen 37 und 51) und die Leiste blenden danach Kategorien aus und zeigen die Zahl. Der Fuß nimmt die ersten sechs (Zeilen 214 und 230).
- Kostenlos-Zähler der Woche (`KategorieLeiste`, Zeile 135, `istKostenlos`). Bei 0 entfällt der Eintrag (Zeile 166).
- Top-Stadtteile aus dem ganzen `pool.events`, nicht nur aus der Woche (`Fuss`, Zeilen 212–213 und 239–243). Ohne Treffer bleibt der feste Link „Alle Stadtteile“.
- Hinweis, sobald `pool.quelle` nicht von „beispiel“ verschieden ist (`DatenHinweis`, Zeile 200).

`guideZahlenLaden` liest die Ortslisten, nicht den Pool (`guide-zahlen.ts`). Die Tabelle führt das richtig als Wert, der bleiben darf.

Leerer Zähler `{}` lässt `leisteKategorien` alle Kategorien zeigen (`ableitungen.ts` Zeilen 215–218). `zaehler[k.slug]` ist dann leer, das Zahlenfeld bleibt ohne Ziffer. Die Tabelle trifft dieses Verhalten.

Kein weiterer Pool-Wert steht im Rahmen. Das mobile Menü im Kopf hat feste Links, auch „Kostenlos“, ohne Zähler. `sonstiges` zählt `kategorieZaehlen` mit, die Leiste zeigt nur `KATEGORIEN`.

## 3. Ganzer Plan

AB1–AB3 sind in den genannten Stellen eingearbeitet. E1–E13, die Einzel-Tag-Regel, die Pool-Regel und die Spike-Punkte 1–12 tragen weiter denselben Schnitt. Die Statuszeile nennt Runde 16.

Die verbindliche Regel steht unter „Fehler beim Laden“. Der frühere Rahmen-Absatz in E4 nennt das Ergebnis-Objekt noch ohne Kostenlos-Zähler und sagt bei einem Fehler weiter „wie heute die Leiste ohne Zahlen“ (AC1). Heute liefert `eventPoolLaden` bei einem Fehler Beispieldaten (`daten.ts` Zeilen 271–276). `guideZahlenLaden` liefert bei einem Fehler leere Guide-Zahlen, die Kategoriezahlen kommen weiter aus dem Pool. Die Tabelle darunter legt das neue Verhalten fest, der Test prüft es.

F2 und der Fragetext F5 (b) sagen weiter „sofort“. Das Ziel in Abschnitt 3 und E5 nennen die Ausnahmen, darunter G2. Das ist der Stand der früheren Runden, kein neuer Widerspruch aus Runde 16.

Aus den Runden 1–15 bleibt kein Befund hoch oder mittel offen. G1 war mittel und ist mit der Tabelle geschlossen.

## Befunde

### AC1 · niedrig · Plan E4 Rahmen-Absatz, Zeilen 152–155 · Schnitt nennt den Kostenlos-Zähler nicht und vergleicht den Fehlerfall noch mit heute

Das Ergebnis-Objekt von `rahmenDaten()` ist dort „Wochenzähler je Kategorie, Top-Stadtteile, Guide-Zahlen, Hinweis-Kennzeichen“. Die Leiste braucht zusätzlich den Kostenlos-Zähler (`rahmen.tsx` Zeile 135). Die Tabelle und der Test unter „Fehler beim Laden“ nennen ihn. Der Satz „bei einem Fehler zeigt er wie heute die Leiste ohne Zahlen“ trifft den heutigen Pool-Fehler nicht und beschreibt auch den Guide-Fehler nur für die Guide-Zahlen.

Die Umsetzung folgt der Tabelle: kein Pool-Wert bei nicht ladbarem Pool, Kostenlos 0, Hinweis nur außerhalb der Produktion. Der Satz oben ändert diese Regel nicht. Er kann beim Lesen des Schnitts den Eindruck lassen, der Fehlerfall sei schon heute eine Leiste ohne Zahlen.

Vorschlag: Im Rahmen-Absatz den Kostenlos-Zähler in das Ergebnis-Objekt aufnehmen und den Vergleich „wie heute“ durch einen Verweis auf die Tabelle ersetzen.

## Zu den Prüffragen

1. AB1–AB3 sind richtig eingearbeitet. Die Rahmen-Tabelle deckt jeden Pool-Wert in `components/rahmen.tsx` ab: Wochenzähler, Kategorien in Kopf und Fuß, Kostenlos-Zähler, Top-Stadtteile und Hinweis. Guide-Zahlen hängen nicht am Pool und stehen trotzdem in der Tabelle.
2. Runde 16 erzeugt keinen Widerspruch hoch oder mittel. AC1 ist niedrig und lässt die Tabelle als Regel stehen. Aus den früheren Runden bleibt kein Befund hoch oder mittel offen.

## Gesamteinschätzung

Runde 16 schreibt für jeden Pool-Wert des Rahmens fest, was bei nicht ladbarem Pool gespeichert wird, und der Test prüft die leeren Stadtteile. K3 trifft `eventOrtLink`. Ziel und Admin-Abnahme nennen den Neustart. Der Plan ist damit umsetzungsreif. Offen bleibt nur die Angleichung des älteren Rahmen-Satzes an die Tabelle.

umsetzungsreif: ja
