# Cursor-Prüfung: App-Erlebnis Navigation + Startanimation / Schritt 0 (15.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` (Abschnitte 2a, 2b, Historie), `CLAUDE.md`.
Hauptbranch `claude/setup-project-structure-5QNOf`, Stand **e9c25fc** (Navigation live);
Startanimation/Schritt 0 in **3a62c00** und **2b2a1b8**. Ohne vorherige Cursor-Prüfung deployt.
Kein Code geändert.

Selbst nachvollzogen: Diffs der genannten Commits, `web/app/globals.css`, `web/components/client.tsx`,
`rahmen.tsx`, `lib/app-kopf-skript.ts`, `lib/app.ts`, Startanimation-Bausteine, `/datenauskunft`,
AASA, AndroidManifest-/im-browser-Tests in `web/tests/app.test.ts` und `startanimation.test.tsx`.

## Befunde

### 1. mittel · `web/app/globals.css:813`, `:875` · Feste Sticky-`top`-Werte ignorieren `--kleben-oben` / App-Rand

N3 verlangt, dass klebende Seitenspalten unter die Kopfzeile rücken und Sprungmarken nicht darunter landen.
`.gd-detail__seite` und `.konto-nav` nutzen bereits `var(--kleben-oben)`. Unverändert fest:

- `.detail-seite { top: 96px }` (Event-Detail ab 1200 px)
- `.stadtteil-raster > :first-child { top: 90px }` (Stadtteil-Raster ab 1200 px)

In der App ist `--app-oben` oft > 0 (Statusleiste). Sticky bezieht sich auf den Viewport; `body { padding-top: var(--app-oben) }` hebt die Spalte nicht mit. Fehlerfall: iPad/Landscape oder großes Handy ab 1200 px CSS-Breite in der App – die Spalte klebt zu weit oben und schiebt sich unter den Navy-Streifen bzw. die klebende Kopfzeile.

Vorschlag: `top: calc(var(--kleben-oben) + 24px)` bzw. analog 18 px, wie bei `.gd-detail__seite`.

### 2. mittel · `web/app/globals.css:878`, `:2104`, `:2514`, `:2649` · Sprungmarken nicht an `--kleben-oben` gebunden; kein `scroll-padding-top`

Feste `scroll-margin-top`: `.bezirk` 96 px, `.mz-text h2` 90 px, `.sp-naehe` / `.os-gruppe` 80 px. Kein globales
`html { scroll-padding-top: var(--kleben-oben); }`.

Fehlerfälle:

- Desktop mit klebender Kopfzeile (72 px): 80–96 px reichen meist, aber ohne Puffer zur App-Statusleiste.
- Handy mit aufgeklappter EVENTS/GUIDES-Leiste (`is-offen`): `--kleben-oben` bleibt bei 45 px, die echte
  Leistenhöhe ist deutlich größer – Anker und die Guide-Filterleiste (`.gd-sticky` bei `top: var(--kleben-oben)`)
  liegen unter den Chips (z-index der offenen Leiste 45, Filter 40 – Absicht laut Kommentar, Inhalt aber verdeckt).

Vorschlag: `scroll-padding-top` / `scroll-margin-top` an `var(--kleben-oben)` (plus kleinen Puffer) koppeln; bei
`is-offen` entweder Filterleiste weiter nach unten schieben oder die Chip-Klappe die Filterleiste nicht überdecken lassen.

### 3. mittel · `web/lib/app.ts` (`startLinkFuehrtWeg`) / `startanimation.tsx` · App-Link auf dieselbe URL zeigt trotzdem die Animation

Plan E3: keine Animation, wenn die App über einen Link startet. Die Prüfung gilt nur, wenn `getLaunchUrl` auf eine
**andere** eigene Adresse zeigt als die gerade geladene. Startet die WebView bereits auf dem Deep-Link-Pfad
(Launch-URL ≡ `location`), liefert `startLinkFuehrtWeg` false → Animation läuft, obwohl der Nutzer über einen Link kam.

Vorschlag: zusätzlich `getLaunchUrl` auswerten: jeder Kaltstart mit Launch-URL (auch gleiche Seite) oder mit
Nicht-Startseiten-Pfad überspringt die Animation; oder Capacitor-Launch-Flag setzen. Mit Push (Schritt 5) sowieso nachziehen.

### 4. niedrig · `web/app/globals.css:108–109` vs. aufgeklappte Leiste · `--kleben-oben` = 45 px nur für eingeklappte Höhe

Eingeklappt: `max-height: 44px` an `.katleiste__kompakt` – 45 px ist plausibel. Offen (nicht `is-zu` oder
`is-offen` mit Chip-Reihe): die Leiste ist höher; Variable und Filter-`top` bleiben bei 45 px. Passt zum Plan-Hinweis
in der Prüffrage; Restverhalten siehe Befund 2.

Vorschlag: wie Befund 2; optional `--kleben-oben` per kleiner Script-Messung der Leistenhöhe setzen (nur wenn nötig).

### 5. niedrig · `docs/plan-app-erlebnis-2026-12-14.md` Historie · „Noch nicht live“ trotz Deploy e9c25fc

Der Historie-Eintrag vom 15.12. endet mit „Noch nicht live“, obwohl Navigation unter e9c25fc live ist (und Schritt 0 /
Startanimation schon mit 2b2a1b8). Verwirrt spätere Sitzungen.

Vorschlag: Historie nachziehen (Deploy-Lauf, Commit).

### 6. niedrig · Layout lädt `Startanimation`-Client-Shell immer · Bundle im Browser

`layout.tsx` rendert `<Startanimation />` auf jeder Seite. Die schwere Ebene inkl. CSS-Modul kommt erst per
`next/dynamic`, wenn `data-start="warten"` gesetzt ist (nur App). Im Browser bleibt eine kleine Client-Komponente plus
Import von `appUeberLinkGestartet`. Kein Vorspann, aber etwas JS mehr als „lädt nichts“.

Vorschlag: optional weiter aufteilen oder nur unter `html[data-app]` hydrieren; kein Blocker für E6.

## Geprüft, ohne Befund

1. **N1–N5 Navigation.** Ab 1200 px: `.kopf` sticky mit `top: var(--app-oben)`, `.katleiste` `position: relative`
   (Chip-Leiste rollt weg). Unter 1200 px: `.katleiste` sticky inkl. Guide-Seiten; `.fb-leiste` `position: relative`
   (rollt am Handy weg), ab 1200 px sticky unter `--kleben-oben`. Events-Menü mit `spalte2` „Kategorien“ (N2).
   Sonderregeln Befund 7a/7b (`body:has(.gd-seite…)` / App-`top: 0` auf Guide-Seiten) entfernt; Leisten rechnen
   `--app-oben` selbst ein (N5).

2. **`--kleben-oben` an den Plan-Stellen.** Genutzt bei `.gd-sticky`, `.fb-leiste` (Desktop),
   `.gd-seite--leiste .gd-sticky` (Desktop), `.gd-detail__seite`, `.konto-nav`. Kopfhöhe ab 1200 px: `.kopf__inner`
   72 px auch zwischen 1200 und 1379 px.

3. **z-index.** Kopf 50 / mit Suchklappe oder Menü-Kontext bis 70; Katleiste 30 / `is-offen` 45; `.gd-sticky` 40;
   `.fb-leiste` 41; Kopf-Menüs `z-index: 60`; Abdeckung Start 1500; App-Navy-Streifen 1000; Tab-Leiste 50.
   Suchklappe bleibt sticky (`position: sticky` im 1200-px-Block bei offener Klappe). `.menue` nur `nur-mobil` –
   setzt Kopf nicht am Desktop von sticky auf relative. Zweispaltiges Events-Menü: zwei × `min-width: 220px`,
   absolut, `z-index: 60` – unter 1200 px Viewport-Breite unkritisch.

4. **Next `display: none` / versteckte Seiten.** Die `body:has(.gd-seite:not([style*="display: none"])…)`-Selektoren
   sind entfernt; kein Wiederauftreten von Befund 7b über diesen Weg erkennbar.

5. **LeisteVerhalten.** `aktiv()` verlangt `max-width: 1199px` und `position === "sticky"` – unter 1200 px inkl.
   Guide-Seiten erfüllt. Einklappen verschiebt damit nicht mehr „unsichtbar“ den Inhalt auf Guide-Seiten.

6. **Dark Mode / A11y / Kategorien-Bundle.** Sticky-Hintergründe über `--ddd-surface`. Kopf-Menüs als `<details>`/
   `<summary>`, `aria-current`, `aria-expanded` an den Leisten-Wörtern. Kategorie-Liste kommt serverseitig aus
   `rahmen.tsx` in `KopfNav` – nicht als `KATEGORIEN`-Import im Client-Einstieg von `KopfNav`.

7. **Startanimation Abdeckung / Notausgang.** `data-start="warten"` nur in der App bei leerem
   `sessionStorage`-Merker; `setTimeout` 4 s entfernt genau `warten`. `sessionStorage` gesperrt → kein `warten`.
   Link-Start mit anderer URL → Abdeckung weg, keine Animation. Zurückholen aus dem Hintergrund: kein Reload, Merker
   bleibt. Animation setzt `laeuft` und eigenen Timeout (~5,8 s) bzw. Antippen. Browser setzt kein `data-app` /
   `data-start` → keine Abdeckung, Dynamic-Import der Ebene bleibt aus.

8. **`/datenauskunft`.** Gleiche `KONTO_ROBOTS` wie Konto-Datenschutz; in AASA ausgeschlossen; Ziel von
   `im-browser` in `konto-bereich.tsx`; AndroidManifest-Pfade enthalten `/datenauskunft` nicht (Test in
   `app.test.ts`). Fehlerseite mit eingebettetem SVG-Logo (Schritt 0 / 15–16).

9. **Tab-Leiste / Teilen / Kopieren.** Höhe `76px + safe-area-inset-bottom`, `padding-top: 5px`; `main`/`fuss`
   mit entsprechendem unteren Abstand. WhatsApp in der App über `wa.me` + `externOeffnen`. „Link kopieren“ /
   „Kopiert!“ per `teilen__wechsel` Grid ohne Breitensprung.

## Gesamturteil

freigabefähig: **ja** (mit Nacharbeit)

Keine hohen Befunde. Die mittleren Punkte (feste Sticky-`top` an Event-Detail und Stadtteil-Raster, Sprungmarken /
aufgeklappte Leiste, Deep-Link auf dieselbe URL) sollen nachgezogen werden, blockieren den Live-Stand aber nicht
rückwirkend: N1–N5 und Schritt 0 / Startanimation entsprechen dem Plan in den Kernpfaden. Empfehlung: Fixes in einem
kleinen Follow-up-Deploy, danach Kurzcheck auf Xiaomi (Guide + Filter bei offener Leiste) und einem Deep-Link-Kaltstart.

## Einarbeitung (Claude, 15.12.2026)

| Befund | Entscheidung |
|---|---|
| 1 | Behoben: `.detail-seite` `top: calc(var(--kleben-oben) + 24px)` (am Desktop wie bisher 96 px), `.stadtteil-raster > :first-child` `+ 18px` (wie bisher 90 px); in der App jetzt mit Statusleiste. |
| 2 | Behoben: `html { scroll-padding-top: calc(var(--kleben-oben) + 12px) }`, die festen `scroll-margin-top` (`.bezirk`, `.sp-naehe`, `.mz-text h2`, `.os-gruppe`) entfallen. Dazu gefunden: Der Knopf „Filter“ der kompakten Guide-Leiste (`guide-sticky.tsx`) sprang die große Filterleiste unter die klebenden Leisten, und die kompakte Leiste erschien erst, wenn die große oben aus dem Bild war – beides rechnet jetzt mit der Unterkante der klebenden Leisten (eigene `top`-Kante, bei jedem Prüfen neu gelesen, weil der App-Rand auf iOS spät kommt). Die aufgeklappte Leiste EVENTS/GUIDES über der Filterleiste bleibt Absicht: Sie öffnet nur auf Tipp, liegt wie ein Menü obenauf und klappt nach 120 px Scrollen wieder zu. |
| 3 | Behoben: `startUeberLink` (ersetzt `startLinkFuehrtWeg`) – jeder Start-Link auf die eigene Adresse überspringt die Animation, auch auf die Startseite. Hinweis: Capacitor lädt beim Kaltstart immer zuerst `server.url` (`Bridge.java`, `loadUrl(appUrl)`), der Fall betraf also nur Links auf genau die Startseite. |
| 4 | Siehe 2. |
| 5 | Bereits erledigt (Historie nennt Deploy 49503874891, Commit c2a70db auf dem App-Branch). |
| 6 | Bleibt so: Die Hülle ist eine kleine Client-Komponente; Animation und CSS kommen nur in der App nach. |

Geprüft: `npm test` 1090/1090, Lint ohne neue Meldung, Dev-Server bei 1400 px, 400 px und App-Ansicht (Rand 38 px):
Filter-Sprung landet 8 px unter den klebenden Leisten, kompakte Leiste erscheint genau an deren Unterkante.
