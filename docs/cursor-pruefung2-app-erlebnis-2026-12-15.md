# Cursor-Prüfung 2: Nacharbeit App-Erlebnis (15.12.2026)

Grundlage: `docs/cursor-pruefung-app-erlebnis-2026-12-15.md` (Einarbeitung), `docs/plan-app-erlebnis-2026-12-14.md` (2b, E3), `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **7d33cc6**, Diff `e9c25fc..7d33cc6 -- web`.  
Kein Code geändert. Hinweis: Remote-Tip danach ist `f547bc2` (nur Prompt-Anhang), nicht Teil dieser Prüfung.

Selbst nachvollzogen: Diff der genannten Commits, `web/app/globals.css`, `web/components/guide-sticky.tsx`, `web/lib/app.ts`, `web/components/startanimation.tsx`, `web/tests/startanimation.test.tsx`, Aufrufer von `scrollIntoView` / `scrollTo`, CSS zu `.gd-sticky` / `.fb-leiste`.

## Antworten zu den Prüffragen

### 1. Sticky-`top` (Befund 1)

`.detail-seite` und `.stadtteil-raster > :first-child` stehen nur in `@media (min-width: 1200px)`. Dort ist `--kleben-oben` = `calc(var(--app-oben, 0px) + 72px)`.

- Browser (`--app-oben` 0): `72 + 24 = 96` bzw. `72 + 18 = 90` — gleiche Pixelwerte wie zuvor.
- App: zusätzlich Statusleiste über `--app-oben` — das war der eigentliche Fix.

### 2. `scroll-padding-top` (Befund 2)

`html { scroll-padding-top: calc(var(--kleben-oben) + 12px) }` ersetzt die festen `scroll-margin-top` an `.bezirk`, `.sp-naehe`, `.mz-text h2`, `.os-gruppe`.

| Aufruf / Ort | Wirkung |
|---|---|
| Next.js-Navigation (Sprung nach oben / `scrollTo(0)`) | Unberührt; `scroll-padding` greift nur bei Ziel-Elementen / Ankern. |
| `datum-waehler.tsx` `scrollIntoView` | Dokument-Scrollport → Abstand unter Kopf/Katleiste, sinnvoll. |
| `event-melden-form.tsx` `scrollIntoView` / `scrollTo(0)` | Ebenso; `scrollTo(0)` ohne Padding-Effekt. |
| `guide-karte.tsx` (eigener Scroll-Container) | `html`-Padding wirkt nicht auf den inneren Overflow-Scroller; Verhalten unverändert. |
| `/stadtteile#…`, Magazin-Inhaltsverzeichnis, Spielplatz „In der Nähe“, Ortsseiten-Gruppen | Nutzen jetzt den globalen Padding-Wert statt der alten festen Margins. |

Mobile &lt; 1200 px: Padding ≈ **57 px** (45+12) statt früher 80–96 px — knapper, aber an die echte Leistenhöhe gebunden. Desktop ≥ 1200: ≈ **84 px** (72+12), nah an den alten 80–96.

**Lücke:** Die Höhe der kompakten Guide-Filterleiste und der Desktop-Empfehlungsleiste (`--fb-leiste-h`) steckt nicht im Padding. Sprünge auf Guide-Seiten mit bereits sichtbarer kompakter Leiste können Zielüberschriften knapp darunter legen. Die aufgeklappte EVENTS/GUIDES-Leiste bleibt laut Einarbeitung Absicht (Menü obenauf, klappt nach Scroll zu).

### 3. Guide-Filterleiste (`guide-sticky.tsx`)

Scroll-Listener + ein `requestAnimationFrame` pro Frame-Burst; Cleanup entfernt Listener und bricht offenes rAF ab. `getComputedStyle(leiste).top` liest die CSS-`top` inkl. Desktop-Override `calc(var(--kleben-oben) + var(--fb-leiste-h))` und späte `--app-oben`-Änderungen, sobald Scroll/Resize läuft. „Filter“ scrollt auf Unterkante der klebenden Leisten minus 8 px und setzt Fokus mit `preventScroll`. `aria-hidden` / `inert` folgen `sichtbar`.

`setSichtbar` wird bei jedem Prüfen aufgerufen; React bricht bei gleichem Boolean ab — Re-Render nur beim Wechsel. Layout-Reads einmal pro Frame beim Scrollen: vertretbar.

Restpunkte siehe Befunde unten (versteckte Bäume, fehlende Tests).

### 4. Startanimation / `startUeberLink` (Befund 3)

`startUeberLink` = eigene Adresse → Animation überspringen (auch Startseite). `startLinkFuehrtWeg` ist entfernt; keine Restnutzung unter 7d33cc6. Tests nutzen `startUeberLink` und erwarten `true` für `https://diesdas.events/`.

Laut Capacitor-App-API liefert `getLaunchUrl` die URL des **aktuellen** Starts; Icon-Kaltstart ohne Deep-Link typischerweise leer/`undefined` → Animation. Zurückholen aus dem Hintergrund: kein Reload, Startanimation-Effekt läuft nicht erneut. Ob einzelne Android-Builds eine alte Launch-URL bis zum nächsten Prozessstart halten, ist hier ohne Gerät nicht beweisbar; der bestehende `sessionStorage`-Merker und die Bridge-Logik (nur einmal je Start) begrenzen den Schaden.

### 5. Tests

`startanimation.test.tsx` passt zur neuen Logik. **Kein** Test für die Scroll-/Top-Logik der Filterleiste.

## Befunde

### 1. niedrig · `web/app/globals.css:112` · `scroll-padding-top` ohne Höhe von Filter-/Empfehlungsleiste

Ursache: Global nur `--kleben-oben + 12px`. Auf Guide-Seiten mit sichtbarer `.gd-sticky` (und Desktop zusätzlich `.fb-leiste`) ist die effektive Klebehöhe größer; Anker/`scrollIntoView` im Dokument können unter der kompakten Leiste landen. Magazin, Stadtteile, Orts-AZ ohne diese Leisten sind ok. Die aufgeklappte Katleiste bleibt bewusst unberücksichtigt (Einarbeitung Befund 2/4).

Vorschlag: optional zusätzliches `scroll-margin` nur an Ankerzielen unter Guides, oder `--kleben-oben` um gemessene Sticky-Filterhöhe erweitern, wenn die kompakte Leiste an ist. Kein Deploy-Blocker.

### 2. niedrig · `web/components/guide-sticky.tsx:38–43` · Versteckte Next-Bäume (`display: none`)

Ursache: Liegt die große Filterleiste in einem mit `display: none` gehaltenen Seitenbaum (Next-Activity-/Cache-Muster aus früherem Kontext), ist `getBoundingClientRect().bottom === 0` ≤ `oben` → `sichtbar` wird true. Unsichtbar, solange der Baum versteckt ist; nach dem Wiederanzeigen kann die kompakte Leiste kurz falsch an sein, bis Scroll/Resize. Listener bleiben an `window`, solange die Instanz gemountet ist.

Vorschlag: Sichtbarkeit nur setzen, wenn `ziel.offsetParent` bzw. Breite/Höhe &gt; 0; optional `document.visibility` / Intersection mit `root`. Kein Blocker.

### 3. niedrig · keine Tests für `GuideSticky`-Schwellenlogik

Ursache: Nacharbeit ändert Erkennungs- und Scroll-Offset-Verhalten; Abdeckung nur manuell/Diff.

Vorschlag: schlanker Unit-/DOM-Test (Mock von `getBoundingClientRect` / `getComputedStyle.top`, Assert auf `sichtbar` und Scroll-Ziel). Optional nachziehen.

## Geprüft, ohne neuen Befund

1. **Befund 1 erledigt.** Sticky-`top` an `.detail-seite` / Stadtteil-Raster an `--kleben-oben` gekoppelt; nur ab 1200 px; Browser-Desktop 96/90 px unverändert.
2. **Befund 2 Kern erledigt.** Globales `scroll-padding-top`; feste Section-Margins entfernt; Next-Top-Sprünge und innere Karten-Scroller ungestört; Sprungmarken folgen `--kleben-oben` inkl. App-Rand.
3. **GuideSticky-Nacharbeit.** Aufräumen ok; rAF-Drosselung; React-Bailout bei gleichem Boolean; Desktop mit/ohne Empfehlungsleiste über CSS-`top`; Fokus/`inert` stimmig; späte `safe-area` wird bei Scroll/Resize neu gelesen.
4. **Befund 3 erledigt.** `startUeberLink` + angepasste Tests; `startLinkFuehrtWeg` tot; Icon-Start ohne Launch-URL → Animation (Plattform-üblich).
5. **Diff-Umfang.** Nur die genannten Web-Dateien (+ Doku-Einarbeitung auf dem Fork); kein Scope-Creep in Navigation N1–N5.

## Gesamturteil

deploybereit: **ja**

Die drei mittleren Nacharbeitsziele (Sticky-`top`, `scroll-padding`/`scroll-margin`, Deep-Link-Animation) sind im Diff `e9c25fc..7d33cc6` fachlich umgesetzt. Verbleibende Punkte sind niedrig und blockieren den Deploy nicht. Empfohlener Kurzcheck nach Livegang: Guide mit Filter-Knopf und kompakter Leiste (Browser ≥ 1200 mit Empfehlungsleiste + Handy), ein Deep-Link auf die Startseite in der App, sowie Hash-Sprung Magazin/Stadtteile.
`)
## Einarbeitung (Claude, 15.12.2026)

| Befund | Entscheidung |
|---|---|
| 1 | Bleibt so: Auf den Guide-Listen gibt es keine Sprungmarken unterhalb der Filterleiste; der einzige Sprung dort (Knopf „Filter“) rechnet die Höhe der klebenden Leisten selbst ein. Kommen später Anker auf Guide-Seiten dazu, bekommen sie ein eigenes `scroll-margin-top`. |
| 2 | Behoben: `kompaktZeigen()` gibt bei einer großen Leiste ohne Layout (Höhe 0, versteckte Seite) `null` zurück, der Zustand bleibt dann unverändert. |
| 3 | Behoben: Schwelle und Sprungziel als reine Funktionen (`kompaktZeigen`, `filterSprungZiel`) mit Tests in `web/tests/guide-sticky.test.ts`. |

Geprüft: `npm test` 1094/1094, Lint und Typprüfung ohne neue Meldung.
