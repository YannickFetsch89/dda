# Cursor-Prüfung: Weihnachtsmärkte Saisonende (02.01.2027)

Grundlage: Plan `docs/plan-weihnachtsmaerkte-2026-11-17.md`, Zeitplan „Sa 02.01.2027: Schalter aus“,
Abschnitt 5.6 und E10. Branch `claude/fork-orte-guide-935048`, Commit `763cc9d1` gegenüber
`origin/claude/setup-project-structure-5QNOf`. Worktree `fork-orte-guide-935048`. `CLAUDE.md`.
Kein Anwendungscode geändert. Spätere Commits auf dem Branch (`79763840` Prompt, `5fb89d19` Plan)
ändern den geprüften Website-Stand nicht.

Änderung in `763cc9d1`: `WEIHNACHTSMAERKTE_VERLINKT = false`, Zeile in `web/public/llms.txt` entfernt,
`CLAUDE.md` und `docs/handoff/orte-guide.md`. Der Diff gegenüber dem Hauptstand enthält zusätzlich
zwei Planzeilen aus dem S4-Live-Commit davor.

Tests: `cd web; npx vitest run` → **125 Dateien, 1695 ok**.
`npx tsc --noEmit` → **ohne Fehler**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Push = Deploy.

Live am 02.01.2027 läuft noch der Stand mit Schalter an. Hub und Detailseite antworten 200,
`/sitemaps/weihnachtsmaerkte.xml` führt 18 Adressen (Hub und Details), `robots.txt` sperrt nur
`/guides/*?`. Hub und Detail tragen `index, follow`. Die Live-Prüfung gilt für den heutigen Stand,
nicht für den Commit.

---

## 1. Sichtbare Stellen aus 5.6

Mit Schalter aus fallen diese Stellen weg:

- Menü und Mobilmenü: `GUIDE_LINKS` in `components/client.tsx` Z. 472; Aufklappen in
  `components/rahmen.tsx` Z. 106; mobile Leiste über `LEISTEN_GUIDES` in `lib/guide-hubs.ts` Z. 38.
- Footer-Spalte und Markenabsatz: `rahmen.tsx` Z. 201 und 226.
- `/guides`-Kachel und Startseiten-Reihe „Wohin in Düsseldorf?“: `HUBS` in `lib/guide-hubs.ts`,
  gelesen von `app/guides/page.tsx` und `components/start-guides.tsx`.
- Magazin-Übersicht: Chip „Gerade gefragt“ und Guide-Kachel in `components/magazin-uebersicht.tsx`.
- Kategorie `food` und `familie`, Unterkategorie `food/maerkte`: Schalter in den beiden
  Kategorie-Seiten.
- Markt-Kasten und Hub-Link auf Eventseiten: `app/event/[kategorie]/[slug]/page.tsx` Z. 188–190.
- Startseiten-Box: `startboxAktiv` verlangt den Schalter; das Datumsfenster endet am 30.12.
- FAQ „Welche Guides kommen noch dazu?“: `WM_SATZ` in `lib/guide-texte.ts` ist leer.
- `llms.txt`: die Guide-Zeile fehlt. Der Magazin-Absatz behält „Saisonthemen wie Weihnachtsmärkte“
  ohne Link.

Die Stadtereignisse bleiben verlinkt (WM-1).

## 2. Übersehene Stellen

| Fundstelle | Einordnung |
|---|---|
| Band `/ausblick`, Eintrag „Düsseldorfer Weihnachtsmarkt (Saison 2027)“, Ziel `/guides/weihnachtsmaerkte` | zu entfernen (WM-1) |
| Magazin-Beiträge mit Guide-Kasten und Markdown-Link auf den Hub | zu entfernen (WM-2) |
| Ort-Karten in denselben Beiträgen auf `/guides/weihnachtsmaerkte/<slug>` | gewollt (E10): die Detailseiten bleiben, der Beitrag beschreibt die Märkte |
| Hub und Details selbst, Breadcrumbs, JSON-LD, FAQ des Guides, Karte `/api/guide-karte?hub=weihnachtsmaerkte` | gewollt (E10) |
| Sitemap-Gruppe `weihnachtsmaerkte`, `/ort-foto`, Weiterleitungen in `pfad-pruefung.ts` | gewollt (E10) |
| Ortslink der Eventseite (`eventOrtLink` → `sichtbarerPfad`), falls ein Event einem Markt zugeordnet ist | gewollt (E10): kanonische Seite des Ortes, Detail bleibt |
| Datenschutz, Absatz Google Maps zum Weihnachtsmarkt-Guide | gewollt: die Seiten bleiben, der Text beschreibt die Karte dort |
| Magazin-Übersicht und Rubrik Saison, Satz „Weihnachtsmärkte“ ohne Hub-Link | gewollt, wie der Magazin-Satz in `llms.txt` |
| `llms.txt` Magazin-Satz ohne Guide-Link | gewollt |
| Stadtteil- und Event-Stadtteil-Links | `GUIDE_HUBS` führt den Weihnachtsmarkt-Hub nicht |
| Startseite außer der schon geschalteten Box und Guide-Reihe | kein Band der Stadtereignisse; die Guide-Reihe folgt `HUBS` |
| Newsletter-Pipeline, Social-Code | kein Guide-Link im Code |
| App `app/` | keine eigenen Menü- oder Startlinks; die Hülle lädt `https://diesdas.events` |
| Admin | intern, bleibt |
| Redaktionsprofil `pipeline/magazin_profile/nathalie-kirchner.md` | intern; neue Beiträge sollen den Guide verlinken, der Renderer zeigt den Link weiter (WM-2) |

Live am 02.01. zeigen vier erreichbare Beiträge den Guide-Kasten und einen Textlink auf den Hub:
`willkommen-im-magazin`, `die-schoensten-weihnachtsmaerkte-in-duesseldorf`,
`10-empfehlungen-fuer-familien-im-dezember` und
`events-duesseldorf-23-november-bis-29-november-2026`. Die ersten drei stehen noch in der
Magazin-Übersicht. Die Live-Seite `/ausblick` verlinkt den Band-Eintrag der Saison 2027 auf
`/guides/weihnachtsmaerkte`.

## 3. Erreichbarkeit (E10)

`app/guides/weihnachtsmaerkte/page.tsx` und die Detailseite lesen den Schalter nicht. Der Hub ohne
Filter setzt `ROBOTS_INDEX`. Filter-URLs bleiben `noindex, follow`. Detailseiten bleiben
indexierbar, wenn `istIndexierbar` gilt. `lib/sitemap-gruppen.ts` Z. 207 schreibt: kein
Saisonende-Ausschluss. Weder `lib/sitemap.ts`, `lib/sitemap-gruppen.ts`, `app/sitemap.xml`,
`app/sitemaps` noch `app/robots.ts` importieren `WEIHNACHTSMAERKTE_VERLINKT`. Ein abgeschalteter,
früher freigeschalteter Markt leitet mit 308 auf den Hub.

## 4. Cache

`cacheLife("seite")` hält gespeicherte Seiten bis 14 Tage (`expire: 1209600` in `next.config.ts`).
Menü und Footer stecken in diesem HTML. Ohne neuen Build könnten einzelne Seiten den alten Link
so lange zeigen.

Der Deploy baut in den inaktiven Ordner. `next build` leert diesen Ordner und behält `cache`,
`dev`, `diagnostics`, `lock` und `trace` (`cleanDistDir`). Laufzeit-Seiten liegen unter
`server/route-cache` und sind danach weg. Nach dem Umschalten startet die Website aus dem neuen
Build. Zusätzlich löscht der Deploy nach erfolgreicher Antwort den `route-cache` des jetzt
inaktiven Ordners. Der neue Build reicht, damit Menü und Footer den Schalter aus zeigen.

`rahmenDaten()` cacht Zähler und Stadtteile. Die Guide-Links kommen aus dem Schalter beim Rendern.

## 5. Tests

Die 1695 Fälle sind grün, obwohl der Schalter aus ist. `tests/weihnachtsmaerkte.test.ts` prüft
`startboxAktiv` mit ausdrücklichem `true`/`false` und die Einbaustellen als Quelltext. Kein Fall
verlangt den Menü-Link bei `false`. Die Sitemap-Tests erwarten den Hub in der Sitemap; das passt
zu E10 und hängt nicht am Schalter.

`tests/stadtereignisse.test.ts` setzt den Schalter per Mock auf `true` und prüft nur den Pfad
`/weihnachtsmaerkte`. Der Live-Pfad `/guides/weihnachtsmaerkte` kommt im Test nicht vor (WM-3).

## 6. App

`app/capacitor.config.json` lädt die Live-Website. In `app/` gibt es keinen Treffer auf
Weihnachtsmärkte oder `/guides/weihnachtsmaerkte`. Menü und Startseite kommen aus der Website.

---

## Befunde

### WM-1 · mittel · `lib/stadtereignisse.ts` Z. 131 · Band verlinkt den Guide trotz Schalter aus

Der Schalter blendet interne Links aus, die mit `/weihnachtsmaerkte` beginnen. Live zeigt der
Band-Eintrag auf `/guides/weihnachtsmaerkte`. Dieser Pfad beginnt mit `/guides/`, die Bedingung
greift nicht.

Die Live-Seite `/ausblick` zeigt „Düsseldorfer Weihnachtsmarkt (Saison 2027)“ als „Termin folgt“
mit genau diesem Link. Nach dem Deploy bliebe er stehen. Plan 5.6 und die Prüffrage nennen die
Stadtereignisse ausdrücklich.

Vorschlag: `/guides/weihnachtsmaerkte` und Unterpfade ebenfalls ausblenden, solange der Schalter
aus ist. Test mit dem Live-Pfad und Schalter aus; ohne internen Link darf die Website als
externes Ziel bleiben.

### WM-2 · mittel · `components/magazin.tsx` Z. 74–76, `lib/magazin.ts` Z. 139–141 · Magazin-Beiträge verlinken den Hub weiter

Der Guide-Kasten `{{guide:weihnachtsmaerkte}}` erscheint, sobald der Slug in `GUIDE_KAESTEN` steht.
Nur Spielplätze prüfen dort einen Schalter. Der Markdown-Renderer setzt interne Links ohne
Schalter. Die Übersicht blendet den Guide schon aus; die Beiträge bleiben über das Magazin
erreichbar.

Live am 02.01. tragen vier Beiträge den Kasten und einen Hub-Link (Abschnitt 2). Drei davon
stehen noch in der Übersicht, darunter der Saisonbeitrag und der Willkommensbeitrag.

Die Ort-Karten derselben Beiträge auf die Markt-Details können nach E10 bleiben.

Vorschlag: den Kasten wie bei den Spielplätzen nur bei Schalter an zeigen. Die Markdown-Links im
gespeicherten Text blendet der Schalter nicht aus; die Redaktion nimmt sie aus den noch
sichtbaren Beiträgen, oder der Renderer lässt interne Guide-Links bei Schalter aus als Text
stehen.

### WM-3 · niedrig · `tests/stadtereignisse.test.ts` Z. 7 und 36 · Schalter aus und Live-Pfad ungeprüft

Der Mock hält den Schalter auf `true`. Der einzige Weihnachtsmarkt-Fall nutzt `/weihnachtsmaerkte`.
WM-1 wäre mit einem Fall für `/guides/weihnachtsmaerkte` und Schalter aus aufgefallen.

### WM-4 · niedrig · `web/lib/schalter.ts` Z. 13–18 · Kommentar nennt nicht alle 5.6-Stellen

Der Kommentar listet Menü, Footer, `/guides`-Kachel, Kategorie `food`, Startseiten-Box und die FAQ.
Magazin-Übersicht, `familie`, `food/maerkte`, Eventseiten und Stadtereignisse fehlen. Der Code der
genannten Stellen hängt am Schalter; die Stadtereignisse greifen daneben (WM-1).

---

## Was trägt

- Schalter aus in `schalter.ts`; `llms.txt` ohne Guide-Zeile.
- Menü, Mobilmenü, Leiste, Footer, `/guides`, Startseiten-Reihe, Magazin-Übersicht, Kategorien,
  Eventseiten, Startbox und FAQ folgen dem Schalter.
- Hub und Details bleiben erreichbar und in der Sitemap; Robots unverändert.
- Deploy mit neuem Build räumt die gespeicherten Seiten des Zielordners.
- Vitest 1695 und `tsc` grün. Die App hat keine eigenen Weihnachtsmarkt-Links.

WM-1 und WM-2 sind mittel. Deshalb so nicht pushen.

pushfähig: **nein**
