# Cursor-Prüfung 3 – Bauplan Social Stufe 2a, dritte Fassung, 04.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md`, korrigierte F4 und F7 sowie Abschnitt 10.1 (F1a, F1b, F4a, F12, F13), gegen `docs/cursor-pruefung-social-stufe2a-plan-2-2026-12-02.md`, `web/lib/social/pruefen.ts`, `takt.ts`, `schnappschuss.ts`, `web/lib/admin/social.ts`, `pipeline/social.py` und `database/social_2026-11-30.sql`. Kein Code geändert. F1–F13 gehen den Abschnitten 2–7 vor. Die dort stehen gebliebenen Sätze (Zeile 38: „gerade/ungerade KW“, `mitte-woche` nur als Karussell) sind damit außer Kraft und hier kein eigener Befund. Die Rotationsregel im Konzept (Zeile 100) und F4 sagen dasselbe: zwei aufeinanderfolgende Feed-Posts teilen sich das Titel-Layout nicht.

## Stand der Befunde aus Bericht 2

| Befund | Stand | Begründung |
|---|---|---|
| 1 Wochenzähler (mittel) | gelöst | F7 zählt ganze Wochen vom Montag, dem 30. November 2026, bis zum Montag der Post-Woche. Index = `((n mod 2) + 2) mod 2`. Ab diesem Montag ist n ≥ 0, in TypeScript und Python derselbe Rest 0 oder 1. |
| 2 Ersatz-Plakat mit Bild (mittel) | gelöst | F4: R1 bleibt `event` (Foto oben, Daten unten). R2 und R4 wechseln auf `titel` ohne Foto. R6 wird `plakat` mit der Zahl als Text. Kein Foto ohne `event_id`. |
| 3 Felder und Admin (mittel) | gelöst | F1a speichert an jedem eingebetteten Event `event_id`, `datum`, `uhrzeit`, `ort` und, wo ein Foto liegt, `bild`. Das Kopfbild hat ein eigenes `event_id` und muss ein Schritt-Event sein. F12 lässt R6 mit genau einer `zahl`- oder `plakat`-Folie zu, koppelt Liste und Collage an die `event`-Folien und baut `event_ids` aus `folienEvents` neu. |
| 4 `fehler` trotz `teilweise` (gering) | gelöst | F1b: die Regel gilt nur vor dem ersten Kanal und, bei der automatischen Story, vor dem Schnappschuss. Ein Post in `teilweise` wird mit dem freigegebenen Stand zu Ende gepostet. Das trifft `takt.ts:120-124`. |
| 5 Vorgänger und Postzeit (gering) | gelöst | F4a: Vorgänger ist der jüngste andere Feed-Post mit früherem `geplant_fuer`. Die Regel gilt beim Anlegen und beim Auffrischen. Eine geänderte Postzeit lässt das Layout stehen; der Admin zeigt den Hinweis, ändert nichts automatisch. |

## F7

Die Formel ist für jedes Datum ab dem 30. November 2026 eindeutig und nie negativ. n ist die Zahl der Kalendertage zwischen den beiden Montagen, geteilt durch 7. Beide Montage liegen auf oder nach dem 30. November 2026, also n ≥ 0. Für n ≥ 0 liefern TypeScript und Python denselben Rest.

| Datum | Montag der Woche | n | Index | Serie |
|---|---|---|---|---|
| Mi 2.12.2026 | 30.11.2026 | 0 | 0 | R4 |
| Mi 30.12.2026 | 28.12.2026 | 4 | 0 | R4 |
| Mi 6.1.2027 | 4.1.2027 | 5 | 1 | R6 |

KW 53/2026 (ab dem 28.12.) und KW 1/2027 (ab dem 4.1.) bekommen damit verschiedene Serien. Der Test in F13 nennt Termine aus 2026, 2027 und 2028.

## F12

Nein. Eine Bearbeitung, die `aenderungenPruefen` nach F12 durchläuft, speichert keinen der drei Zustände:

- Ohne gültige Inhaltsfolie lehnt die Prüfung ab. Es bleibt mindestens eine Folie `event`, `collage`, `liste` oder `zeitleiste`, oder bei R6 genau eine `zahl`- bzw. `plakat`-Folie. Liste unter 3 Punkten und Collage unter 2 Bildern werden abgelehnt, der alte Stand bleibt.
- `event_ids` setzt die Prüfung nach dem Speichern neu aus `folienEvents` aller Folien. Der Client kann sie nicht danebenlegen. Liste: Punkt und `event`-Folie fallen gemeinsam. Collage: eine entfernte `event`-Folie nimmt das Bild mit demselben `event_id` mit.
- Ein Foto ohne `event_id` kommt in den erlaubten Schritten nicht vor. F1a lässt ein Bild ohne `event_id` nur beim Papierschnitt-Motiv zu. Zeitleiste und Zahl lassen nur den Aufhänger zu, die Bildfelder bleiben die geprüften.

## Befunde

### 1 · mittel · Plan Abschnitt 10.1, F12; `web/lib/admin/social.ts:92-95`

**Befund.** F12 setzt `event_ids` aus `folienEvents` aller Folien. Bei R2 stehen dieselben Events auf der Collage und auf den folgenden `event`-Folien, die Liste ist also länger und anders geordnet als die reinen `event`-Folien. `freigabeSperre` baut die Vergleichsliste nur aus `art === "event"` (`social.ts:93`) und vergleicht Länge und Reihenfolge mit `event_ids` des Reels. Das Freigeben des Freitags-Reels liefert dann `reel_events_anders`, sobald der Donnerstag eine Collage hat. Der klassische Rückfall ohne Collage trifft die Sperre nicht. `admin_social_freigeben` kopiert `event_ids` des Karussells auf das Reel; die Sperre liest sie danach anders, als F12 sie geschrieben hat.

**Vorschlag.** Eine Funktion liefert die Vergleichsliste für Post und Reel: eindeutige `event_id` in der Reihenfolge der `event`-Folien. Collage- und Listen-Bilder sind eine Teilmenge dieser Folge, in derselben Reihenfolge. `freigabeSperre` und F12 benutzen diese Liste. Ein Test gibt ein R2-Karussell mit Collage frei und erwartet kein `reel_events_anders`.

## Gesamturteil

**Freigabefähig: nein.**

Die drei mittleren und die zwei geringen Befunde aus Bericht 2 sind gelöst. F7 ist ab dem 30. November 2026 in beiden Sprachen 0 oder 1. F12 lässt die drei genannten Admin-Zustände nicht stehen. Offen ist die Reel-Sperre gegen die neuen `event_ids`. Ein Satz in F12, dann kann der Bau starten.
