# Cursor-Nachprüfung: Plan Sitemap nach finaler Prüfung (12.12.2026)

Worktree `sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`.
Gegen `docs/cursor-pruefung-sitemap-plan-final-2026-12-12.md` und den aktualisierten Plan
`docs/plan-sitemap-indexierung-2026-12-11.md` sowie den genannten Code. **Kein Code, kein Plan, kein Commit.**

## Neue Befunde

### N1 · niedrig · E9-Tabelle · Spalte „Ladefunktionen“ für `seiten`/`tage`/`stadtteile`

Die Zeile fasst `seiten`, `tage`, `stadtteile`, `events`, `reihen` zusammen und nennt
`fernPoolLaden` „für Reihen-Zählung und Ausblick“. Ausblick hat eine eigene Zeile; `seiten`/`tage`/`stadtteile`
brauchen den Fernpool nicht. Die 503-Spalte ist korrekt (`fern.fehler` nur bei `events`/`reihen`), die
Ladefunktionen-Spalte kann trotzdem zu einem unnötigen `fernPoolLaden` in `seiten` verleiten.

**Formulierung (optional):** In der Ladefunktionen-Spalte: „`eventPoolLaden`; nur `events`/`reihen`: zusätzlich
`fernPoolLaden` (Reihen-Zählung E5).“

Sonst: **keine neuen Befunde** mit Schwere mittel oder hoch.

## 1. F-S1 bis F-S8

| Befund | Status | Grund |
|---|---|---|
| F-S1 | **erledigt** | E9-Tabelle + `…MitStatus`-Muster + Schritt 5/Tests |
| F-S2 | **erledigt** | Schritt 4: `daten.ts` (neue erste Variante), `orte.ts` `SPALTEN` (zieht WM/Spielplätze/Spielstätten nach), Typen, Normalisierung; Spalten nie löschen |
| F-S3 | **erledigt** | Schritt 7 Punkt 5 + Abschnitt 8 „Zwischen… nichts“ / „Nach dem Umlegen“ |
| F-S4 | **erledigt** | E11: Handler ohne `"use cache"` |
| F-S5 | **erledigt** | E3a Punkt 5: `localeCompare`, ohne Uhrzeit zuletzt, Gleichstand `id` |
| F-S6 | **erledigt** | Abschnitt 7: 503 über Schritt-5-Tests; live nur Normalbetrieb |
| F-S7 | **erledigt** | Schritt 4: Test ohne `changefreq`/`priority` |
| F-S8 | **erledigt** | 6a: ohne JS kein Filter, Server ignoriert Query |

## 2. F-S1 im Detail

Heutige Aufrufe in `web/app/sitemap.ts` und Abdeckung:

| Aufruf heute | In E9? |
|---|---|
| `eventPoolLaden` / `fernPoolLaden` | ja (`seiten`…`events`/`reihen`, `ausblick`) |
| `orteLaden` / `kneipenLaden` / `clubsLaden` / `spielplaetzeLaden` | ja über `…MitStatus` bzw. Filter auf denselben Listen |
| `weihnachtsmaerkteLaden` | ja, Gruppe `weihnachtsmaerkte` (nicht mehr in `guides`, E2) |
| `hubOrte` | ja → `hubOrteMitStatus` aus denselben Listen |
| `spielstaettenLaden` / `kommendeJeOrt` | ja (`orte`) |
| `ortZeileLaden` | ja → bewusst `ortZeileAbfragen` (Fehlerkennzeichen) |
| `beitraegeLaden` / `autorenLaden` / `magazinHeute` | ja; `magazinHeute` ohne Netz/Fehler |

**MitStatus + Hülle:** Rumpf nach `…MitStatus` mit `"use cache"` und gleichem `cacheTag`; alte Funktion
`return (await …MitStatus()).liste` – Aufrufer unverändert. Mit `cacheComponents` üblich und bau bar (Cache liegt auf
`MitStatus`).

**Guide-Gruppe:** aus `orteLadenMitStatus` (Typen restaurant/imbiss/cafe/kneipe), `clubOrteLadenMitStatus`,
`spielplaetzeLadenMitStatus` plus `hubOrteMitStatus` für Stadtteile – deckt die heutigen Guide-URLs ohne Weihnachtsmärkte
ab (WM eigene Teil-Sitemap). Filter Kneipe/`istSichtbarerClub` wie beschrieben; Detail-Filter
`eigeneClubSeite`/`clubIndexierbar` bleiben aus dem heutigen `sitemap.ts` (Schritt 1 herausziehen).

## 3. F-S2

Alle relevanten Selects sind benannt: Events über neue erste `SPALTEN_VARIANTEN`-Zeile; Orte über `orte.ts` `SPALTEN`
→ `SPALTEN_MIT_EXTRAS` → Spielplätze, Weihnachtsmärkte, Spielstätten (`SPALTEN = SPALTEN_MIT_EXTRAS + …`). Kein
Spalten-Fallback in `orte.ts` ist vertretbar (Spalte live, Kontrollblock 12.12.; Rückweg nur Trigger-Drop, Spalte bleibt).

## 4. F-S3

Reihenfolge eindeutig: Deploy Schalter aus → Live-Check Teil-Sitemaps (ohne SC) → Schalter an → Abnahme → SC nach
Abschnitt 8 „Nach dem Umlegen“.

## 5. Neue Widersprüche / CLAUDE.md

Kein Widerspruch zu Push=Deploy, Schalter, SQL durch Auftraggeber oder „Pläne nicht still ändern“. Statuszeile verweist
korrekt auf die Nachprüfung (Anhang D). Einzig N1 (Formulierung Fernpool in der E9-Zeile).

## Urteil

Die drei mittleren Blocker der Finalprüfung sind im Plan so geschlossen, dass ohne Rückfrage gebaut werden kann.

umsetzungsreif: ja
