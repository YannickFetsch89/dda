# Cursor-Prüfung 8: Seitenbreite (/kategorie/food) und Guide-Karte G2 (16.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` Abschnitt 4 (Historie 16.12. zu `/kategorie/food` und G2),
Anhang H (A1–A3, B4–B8); `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Commits **0bbdcaa** (Seitenbreite, `web/app/globals.css`) und **db8cdc7**
(Guide-Karte, `web/components/guide-karte.tsx` + Popup-Spitze in `globals.css`). Kein Code geändert.

Selbst nachvollzogen: `git fetch origin claude/fork-app-885097`, `git show 0bbdcaa` / `git show db8cdc7`, Abgleich
mit Historie und Anhang H, Suche nach weiteren `white-space: nowrap`- / Grid-Überbreite-Stellen, MapLibre-`panBy`-
Vorzeichen (Quellcode `panBy` → Offset × −1) und Sticky-Selektoren für `popupInSicht`.

## Antworten zu den Prüfpunkten (Anhang H)

### A1. `.zeile .preis` (höchstens 30 %, Ellipsis)

`globals.css:462` setzt auf dem Flex-Kind `.preis` (`ListenZeile` in `karten.tsx`: Geschwister von `.zeile__text`)
`flex-shrink: 1; min-width: 0; max-width: 30%; overflow: hidden; text-overflow: ellipsis`. `white-space: nowrap`
kommt von der Basisregel `.preis` (`:435`) – Ellipsis greift. Flex-Items sind blockifiziert → `max-width` wirkt.

Gilt überall, wo `ListenZeile` / Klasse `.zeile` + `.preis` vorkommt (Start, Wochenende, Kategorien, Stadtteile,
`.band` …). Kurze Preise („kostenlos“, „ab 12 €“) bleiben unter 30 % der Zeilenbreite und werden nicht abgeschnitten.
Titel bleiben in `.zeile__text` (`flex: 1; min-width: 0`) mit eigener Ellipsis – ausreichend Platz neben max. 30 % Preis
(+ Zeit/Thumb). Stellen, die den Preis in `.zeile__sub` einbetten (z. B. Startseite), waren schon über die Sub-Ellipsis
geschützt und sind unberührt.

### A2. `.stadtteil-raster` / `.bezirke` mit `minmax(0, …)`

Handy: eine Spalte `minmax(0, 1fr)`; Tablet 768–1199: Bezirke `repeat(2, minmax(0, 1fr))`; Desktop ≥1200: Raster
`minmax(0, 1fr) minmax(0, 1.2fr)` inkl. klebender Karte (`:952–955`). Optik wie zuvor (gleiche Fraktionen), nur ohne
Min-Content-Überbreite der Grid-Spalten.

### A3. Weitere Überbreite-Kandidaten (`nowrap` / Grid ohne `minmax(0)`)

Bereits entschärft bzw. unproblematisch:

| Stelle | Schutz |
|---|---|
| `.zeile__titel` / `__sub` | Ellipsis + `min-width: 0` am Text-Block |
| `.band__spalte` / `__spalten` | `min-width: 0`, Desktop `minmax(0, 1fr)` (`:669`, `:698`) |
| `.raster`, `.reihe--raster5` | bereits `minmax(0, 1fr)` |
| `.kompakt`, `.box`, `.kachel`, `.gratis-zeile__*` | `min-width: 0` |
| Chip-/Datums-/Schnellfilter-Reihen | `overflow-x: auto` (scrollen, Seite nicht verbreitern) |

Restliste (kein aktueller Befund wie food/stadtteile, nur Beobachtung):

| Stelle | Risiko |
|---|---|
| `.startraster` / `.infoboxen` Desktop-`1fr` ohne `minmax(0)` (`:598`, `:631–632`) | Kinder meist `.box` mit `min-width: 0` → gering |
| `.kachel-raster` `1fr 1fr` (`:475`) | `.kachel` hat `min-width: 0` → gering |
| `.sektionskopf a` / `.link` nowrap | kurze Steuertexte |
| `.wortmarke` `flex-shrink: 0` + nowrap | Kopf, kein Listeninhalt |
| `.kennzahlen` `repeat(3, 1fr)` | kurze Zahlen |

Die Probe „32 Seiten / 375 px“ aus der Historie (nur food + stadtteile) passt zum Diff; keine weitere kritische
Überbreite-Stelle im gleichen Muster gefunden.

### B4. Popup-Anker / `POPUP_VERSATZ`

Kein fester `anchor` mehr; MapLibre wählt die Seite. Offsets (`guide-karte.tsx:105–110`): bottom-Familie `[0, -42]`
(Pin ~40 px, Spitze auf dem Ort, Fenster darüber – wie zuvor), top-Familie `[0, 6]` (Fenster unter dem Pin, Spitze am
Ort, Pinkörper darüber → kein Verdecken), left/right `[±16, -20]` (seitlich, vertikal etwa Pinmitte). Acht Anker
abgedeckt. Leichte optische Nähe Spitze/Pin seitlich möglich, fachlich unkritisch.

### B5. Mindest-Zoom 13

Nur beim Pin-Tipp (`easeTo`, `:239`), nicht beim Listen-`flyTo` (weiter `max(zoom, 15)`). `bewegt` nur bei
`dragend` / nutzerausgelöstem `zoomend` (`originalEvent`, `:273–275`) – programmatisches Zoomen löst „In diesem Bereich
suchen“ nicht aus. `bereich`, Standort-`fitBounds`, Pin-Aufbau unverändert. Dieselbe `GuideKarte` für alle Guides
(Restaurants, Spielplätze, Weihnachtsmärkte, Clubs …) – Zoom-13 beim Tippen ist beabsichtigt und löst das
`maxBounds`-Problem der Stadtübersicht.

### B6. `popupInSicht`

- Vorzeichen: `dy/dx = Kante − Soll` (zu weit oben/links → negativ). MapLibre `panBy` multipliziert intern mit −1;
  Game-Controls: `panBy([0, −d])` = „hoch“ → Marker wandern nach unten. Vorzeichen passen.
- `oben` aus sticky/fixed `.kopf`, `.katleiste`, `.gd-sticky` (`:120–126`); mobil klebt vor allem die Katleiste,
  `.kopf` erst ab 1200 px sticky – Selektor bleibt trotzdem korrekt (nicht-sticky wird übersprungen).
- Zu wenig Platz oben → Rückfall auf Kartenrand (`:129`).
- Bild: `load` einmalig (`once: true`), erneuter Lauf; `isOpen()` bricht ab, wenn Popup schon weg.
- Keine Endlosschleife: nach `panBy` kein weiteres `moveend`-Abo für diese Korrektur.
- Alter Flug: `once("moveend")` erst **nach** `easeTo`/`flyTo` (`:248`) – unterbrochener alter Flug feuert `moveend`
  während des neuen Aufrufs, bevor der neue Listener hängt; alter Callback mit entferntem Popup → no-op.

Restrisiko: eine Korrektur nach dem Flug; wenn der Anker während `panBy` wechselt, gibt es keinen zweiten Pass
(Befund 1).

### B7. Desktop ≥1200 px

Listen-`scrollIntoView` unverändert; Listen-Zoom weiter 15. Zusätzlich laufen Mindest-Zoom 13 (Pin) und
`popupInSicht` auch am Desktop – bewusst mehr als „nur Zoom“, verbessert G2 auch neben der Liste, kein Regress.

### B8. Dunkler Modus / Spitze

Basis `border-top-color: var(--ddd-surface)` (unten-Anker); top-Familie `border-bottom-color`; left/right
`border-right` / `border-left` (`globals.css:1419–1423`). Folgt `--ddd-surface` im Dark Theme. Ecken top-left/right
über `:is(...)` mit abgedeckt; ggf. zweite Border-Kante der MapLibre-Eckspitze nicht extra gesetzt (Befund 2).

## Befunde

### 1. gering · `web/components/guide-karte.tsx:113–136` / `:248` · `popupInSicht` nur einmal nach dem Flug

Ursache: Nach `easeTo`/`flyTo` ein `moveend` → höchstens ein `panBy`. Wechselt MapLibre den Anker während dieses
`panBy`, gibt es keinen zweiten Sicht-Check. Historie meldet lokale Prüfung (alle Richtungen, Fenster bis 348 px) als
grün; Residualrisiko am Geräte-Rand.

Vorschlag: optional nach `panBy` ein zweites `once("moveend")` oder kurzen Debounce-Recheck – kein Deploy-Blocker,
Abnahme auf Xiaomi/iOS laut Plan reicht.

### 2. gering · `web/app/globals.css:1421–1423` · Eck-Spitzen ggf. zweites Border

Ursache: MapLibre-Eckanker können zwei Border-Farben am Tip nutzen; gesetzt ist die Hauptseite. Dunkler Modus der
Hauptspitze ist korrekt; an Ecken theoretisch ein schmaler Fremdton möglich.

Vorschlag: bei Abnahme kurz top-left/top-right prüfen; nur bei sichtbarem Artefakt nachziehen.

### 3. gering · `web/app/globals.css:598` / `:631–632` / `:475` · A3-Restliste Grids

Ursache: einzelne Layout-Grids noch mit nacktem `1fr` statt `minmax(0, 1fr)`; Kinder haben aber überwiegend
`min-width: 0`. Nicht das food/stadtteile-Muster.

Vorschlag: bei künftigem Überbreite-Verdacht dieselben Spalten nachziehen; jetzt nichts ändern.

## Geprüft, ohne Befund

1. **A1** Preis-Ellipsis + Titelbreite; kurze Preise ungeschnitten; Wirkung über alle `ListenZeile`-Seiten.  
2. **A2** Stadtteil-/Bezirk-Raster Handy/Tablet/Desktop inkl. Sticky-Karte.  
3. **A3** gezielte Suche; band/raster/zeile bereits geschützt; Restliste nur Beobachtung.  
4. **B4** `POPUP_VERSATZ` für acht Anker, Pin ~40 px.  
5. **B5** Zoom 13 ohne false `bewegt`; Guides teilen dieselbe Komponente.  
6. **B6** Vorzeichen, Sticky-`oben`, Bild-Reload, kein Loop, alter `moveend` entschärft.  
7. **B7** Desktop-Liste unverändert plus sinnvolle G2-Nachschiebung.  
8. **B8** Spitze über `--ddd-surface` in allen Hauptrichtungen.

## Fazit

**deploybereit: ja**

Beide Korrekturen treffen die Historie und Anhang H; kein kritischer oder mittlerer Befund. Die drei geringen Punkte
sind Residualrisiken bzw. Beobachtungsliste. Nach Deploy Abnahme auf dem Xiaomi: `/kategorie/food` und `/stadtteile`
ohne Horizontal-Überbreite (Tab-Leiste sichtbar), Guide-Karte G2 (Pin oben/Mitte/unten, hell/dunkel).

## Einarbeitung (Claude, 16.12.2026)

1. **Befund 1 – umgesetzt:** `popupInSicht` prüft nach einem `panBy` noch einmal (`once("moveend")`, höchstens eine
   zweite Runde, kein Pendeln).
2. **Befund 2 – keine Änderung nötig:** In `maplibre-gl.css` färben auch die Eck-Anker nur eine Seite der Spitze
   (`top-*`: `border-bottom-color`, `bottom-*`: `border-top-color`); beide sind in `globals.css` auf `--ddd-surface`
   gesetzt. Bei der Abnahme trotzdem kurz ansehen.
3. **Befund 3 – bewusst nichts geändert:** Restliste bleibt Beobachtung; bei künftigem Überbreite-Verdacht dieselbe
   Probe (alle Seiten bei 375 px, `scrollWidth`) wiederholen.
