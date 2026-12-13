# Cursor-Finalprüfung: Plan Sitemap-Indexierung (12.12.2026)

Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`.
Grundlage: `docs/plan-sitemap-indexierung-2026-12-11.md` (inkl. Anhang B/C), erste Prüfung
`docs/cursor-pruefung-sitemap-plan-2026-12-11.md`, Code unter `web/` und `database/sitemap_lastmod_2026-12-12.sql`.
Maßstab: Bau ohne Rückfrage. **Kein Code, kein Plan, kein Commit geändert.**

## Befunde

### F-S1 · mittel · E9 / Schritt 5 · Fehlerkennzeichen fehlen bei Guides, WM, Magazin

E9 und Cursor S6 verlangen: 503 nur bei gesetztem Fehlerkennzeichen, HTTP 200 bei legitim leer. Im Code:

| Teil-Sitemap | Ladefunktion | Fehlerkennzeichen heute |
|---|---|---|
| `events` / `tage` / `seiten` / `stadtteile` / `reihen` (Pool) | `eventPoolLaden` | `pool.fehler`, `pool.quelle !== "supabase"` |
| `ausblick` (+ Fernanteil) | `fernPoolLaden`, `spielstaettenLaden` | `fern.fehler`, `stand.fehler` |
| `orte` | `spielstaettenLaden`, `kommendeJeOrt` | `fehler` (ja) |
| `guides` | `orteLaden`, `kneipenLaden`, `clubsLaden`, `spielplaetzeLaden`, `hubOrte` | **nein** – `orteLaden` setzt intern `fehler`, gibt aber nur `DddOrt[]` zurück (`web/lib/orte.ts:266–308`); Spielplätze/Clubs ähnlich leer bei Fehler |
| `weihnachtsmaerkte` | `weihnachtsmaerkteLaden` | **nein** – bei Fehler `[]` (`weihnachtsmaerkte-daten.ts:31–40`) |
| `magazin` | `beitraegeLaden` / `autorenLaden` | **nein** – bei Fehler `[]` und Log (`magazin-daten.ts:73–89`) |

Folge: Für `guides`, `weihnachtsmaerkte`, `magazin` ist „Fehler ≠ leer“ **nicht bau bar**, ohne die Lader zu ändern. Ein Supabase-Ausfall liefert leeres `<urlset>` mit 200 → Google wertet die Gruppe als „weg“ (genau das, was E9 verhindern will). Anhang B markiert S6 als erledigt – das gilt nur für Pool/Orte.

**Formulierung Plan:** In E9 und Schritt 5 eine Tabelle: je Teil-Sitemap Ladefunktion + Kennzeichen. Für Guides/WM/Magazin: in Schritt 5 (oder 1) die Lader so erweitern, dass sie `{ liste, fehler }` (oder gleichwertig) zurückgeben – analog `spielstaettenLaden`; Sitemap wertet nur `fehler === true` als 503. Test: Lader mockt Fehler → 503; leere Liste ohne Fehler → 200.

### F-S2 · mittel · E8 / Schritt 4 · Welche Selects die Spalte `inhalt_geaendert_am` brauchen

Die SQL ist live; die Website liest die Spalte noch nicht. Schritt 4 sagt „Fallback wie `SPALTEN_VARIANTEN`“ bzw. Sitemap liest `orte.inhalt_geaendert_am`, nennt aber **nicht** die konkreten Selects:

- Events: `web/lib/daten.ts` → `SPALTEN_OHNE_ORT` / `SPALTEN_VARIANTEN` (heute nur `erstellt_am`)
- Guides/Hubs: `web/lib/orte.ts` → `SPALTEN` / `SPALTEN_MIT_EXTRAS` (nur `aktualisiert_am`); davon hängen `kneipen-daten`, `clubs-daten`/`clubOrteLaden`, `spielplaetze-daten`, `weihnachtsmaerkte-daten` ab
- Ortsseiten: `web/lib/spielstaetten-daten.ts` → eigenes `SPALTEN`

Ohne diese Liste baut jemand die Spalte nur in den Event-Pool ein; Guide-`lastmod` bleibt `aktualisiert_am` oder fehlt.

**Formulierung Plan:** Schritt 4: „`inhalt_geaendert_am` in `daten.ts` (`SPALTEN_*` + Fallback-Variante), in `orte.ts` (`SPALTEN`), in `spielstaetten-daten.ts` (`SPALTEN`); Normalisieren durchreichen. Guide-/Orts-Sitemap nutzt `o.inhalt_geaendert_am`, sonst kein `lastmod`.“

### F-S3 · mittel · Abschnitt 8 vs. Schritt 7 · Search Console erst nach Schalter an

Schritt 7 Punkt 4: Search Console **nach** Schalter an. Abschnitt 8 „Nach dem Deploy“ Punkt 2: `/sitemap.xml` neu senden – ohne zu sagen, **welcher** Deploy. Bei Schalter aus ist `/sitemap.xml` noch die alte Urlset; Teil-Sitemaps sind unerreichbar über Index/robots. Neu senden vor dem Umlegen bringt Google nichts für den Index; nach dem Umlegen fehlt der Hinweis „nochmals senden“.

**Formulierung Plan:** Abschnitt 8 umbenennen/präzisieren: „Nach dem Deploy **mit Schalter an**“; Punkt 2: Index erneut einreichen, sobald `/sitemap.xml` den `<sitemapindex>` liefert. Vor dem Umlegen höchstens Teil-Sitemaps manuell prüfen (nicht als Sitemap einreichen).

### F-S4 · niedrig · E11 · Cache vs. 503

Next 16.4: `cacheComponents: true` (`web/next.config.ts`); GET-Route-Handler sind seit v15 standardmäßig dynamisch (Docs `route.md`, Version History). Pro Abruf 200 vs. 503 ist damit möglich; `Cache-Control: no-store` + `Retry-After: 600` bei 503 (E11) und `public, max-age=600` bei 200 sind vereinbar, **solange** der Handler die Response nicht unter `"use cache"` legt. Die Datenlader bleiben `"use cache"` (wie heute) – Fehlerzustände kurz gecacht (`KURZ`) – das ist ok, der Statuscode kommt vom Handler.

**Formulierung Plan (optional):** Ein Satz in E11: „Handler-Body ohne `"use cache"`; nur die bestehenden Ladefunktionen cachen Daten.“

### F-S5 · niedrig · E3a Punkt 5 · „früheste Uhrzeit“ bei fehlender `uhrzeit`

Ungebündelte Zeilen in `alle`: mehrere Events am selben Tag. Sortierung ist nicht festgeschrieben (`buendeln` nutzt intern `?? "99"`). Entwickler kann null zuerst oder zuletzt wählen.

**Formulierung Plan:** „Früheste Uhrzeit = aufsteigend nach `uhrzeit`-String (`localeCompare`); fehlende `uhrzeit` zuletzt.“

### F-S6 · niedrig · Abnahme §7 · E9 ohne Live-Kriterium

Schritt 5 testet 503; Abschnitt 7 erwähnt 503 nicht (nur 200 der Teil-Sitemaps).

**Formulierung Plan:** Abnahme: „Eine Teil-Sitemap mit simuliertem/erzwungenem Ladefehler (Staging oder Test) → 503 und `Retry-After`.“

### F-S7 · niedrig · E6 · kein expliziter Test

`changefreq`/`priority` weg: Abnahme ja, Schritt 4 ohne Testzeile.

**Formulierung Plan:** Schritt 4-Test: XML enthält weder `changefreq` noch `priority`.

### F-S8 · niedrig · Schritt 6a · Filter ohne JavaScript

Chips ohne JS führen nur auf `/ausblick?kategorie=…`, die Server-Seite filtert nicht mehr → volle Liste. Im Text als „Sprung auf die volle Seite“ angedeutet, leicht überlesbar; JSON-LD/Canonical/Start-Box sind klar.

**Formulierung Plan:** Ein Satz: „Ohne JavaScript keine Filterung, nur Navigation auf dieselbe volle Seite (Query ignoriert der Server).“

## Erste Prüfung S1–S10 – Einarbeitung

| ID | Bau-sicher? | Kommentar |
|---|---|---|
| S1 | ja | E5 Zählregel + Tests Schritt 2 |
| S2 | ja | E10/E11/Schritt 1: ein Handler, `sitemap.ts` löschen |
| S3 | ja | E3a + Test + Abnahme |
| S4 | ja | E4 ungebündelt + Tests |
| S5 | ja | bewusst belassen, Schritt 4 |
| S6 | **nein** | siehe **F-S1** – Kennzeichen fehlen für mehrere Gruppen |
| S7 | ja | `data-kategorie` an `EventKarte` |
| S8 | ja | unverändert ok |
| S9 | ja | Risiko + Crawl-Check, kein Bau |
| S10 | ja | Messung Schritt 3/7 |

## Kurzantworten Prüfpunkte 1–11

1. **S1–S10:** S6 nicht vollständig (F-S1); übrige ja.
2. **Zuordnung E3a 1–5:** Für die genannten Fälle eindeutig, inkl. laufend, gemischt, nur Fern, nur Ausblick, 2/3 Termine, abgesagt in der Zählung, Beispieldaten (über E9). Reihe = `e.reihe.slug` aus Pool∪Fern (Join); `reihe_id` ohne Join-Objekt → wie ohne Reihe. Termine nur nach Tag 365 zählen in E5 nicht (bewusst ≠ `reiheLaden`). Lücke nur F-S5 (Uhrzeit-Null).
3. **E→Schritt/Test/Abnahme:** E7 braucht keinen Bau. Lücken: E9 Abnahme (F-S6), E6 Test (F-S7). Sonst abgedeckt.
4. **Zahlen:** 6.817 / 1.036 / Schätzungen stimmig; 14/28 nur Historie/Vergleich; SQL „ausgeführt“; keine offene F-Frage. OK.
5. **Technik:** Ein Handler statt `sitemap.ts` klar; `[datei]` = z. B. `guides.xml` ok; Schalter = Konstante + Deploy wie andere Schalter; Teil-Sitemaps bei Schalter aus unschädlich. Cache/503: F-S4.
6. **E9 Lader:** F-S1. Index: bei lastmod-Fehler ohne `lastmod`, HTTP 200 (E9) – ausreichend.
7. **lastmod Selects:** F-S2. Test „SQL-extras vs. `EXTRAS_FELDER`“ umsetzbar (SQL-Datei parsen), Scores/`google_*` ausnehmen wie geplant.
8. **6a:** weitgehend ja; F-S8 für No-JS.
9. **Ablauf/Rückweg:** Schritt 7 stimmig mit Push=Deploy/Schalter; Rückwege Sitemap/6a/Trigger klar. Kein Widerspruch zu CLAUDE.md.
10. **Search Console:** F-S3 (Reihenfolge Schalter).
11. **Sonst:** F-S5–F-S8; Entwickler müsste bei F-S1/F-S2 nachfragen.

## Urteil

Drei mittlere Lücken (Fehlerkennzeichen Guides/WM/Magazin, lastmod-Select-Liste, Search-Console-Zeitpunkt) verhindern „bauen ohne Rückfrage“.

umsetzungsreif: nein
