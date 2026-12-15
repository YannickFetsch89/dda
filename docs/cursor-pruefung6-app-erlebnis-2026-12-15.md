# Cursor-Prüfung 6: Konto-Hinweis Gestaltung Variante G (15.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` (E9–E11, Historie Varianten A–G / Wahl G, Anhang F),  
Vorlage `app/vorschau/konto-hinweis.vorlage.html` (Variante G), `CLAUDE.md`, Verhalten aus Cursor-Prüfung 5.  
Branch `claude/fork-app-885097`, Stand **fa1d3fc**, Diff `6c21846..fa1d3fc -- web`.  
Kein Code geändert.

Selbst nachvollzogen: Diff nur `web/components/konto-hinweis.tsx` und `web/app/globals.css`; Abgleich mit Template
`data-variante="g"` und CSS `:is(.v-f, .v-g)` / `.v-g`; Portal/`inert`/Escape unverändert gegenüber 6c21846.

## Antworten zu den Prüffragen (Anhang F)

### 1. Treue zur Variante G

| Element | Vorlage G | Einbau |
|---|---|---|
| Form | Blatt unten, volle Breite, Griff | ja (`bottom: 0`, `border-radius: 26px 26px 0 0`, Griff) |
| Fläche | Navy `#1b2540` + Gold-Radial oben rechts / unten links | gleiche Gradienten und Basis |
| Wolke | 6 Kategorie-Kreise + goldenes Herz (FILL) | `WOLKE` + `katStil`, Herz `favorite` mit FILL |
| Kreise-Lage | feste px (414er Handy) | %-Positionen (14,4 % …) – gleiche Relative, besser bei 360/430 px |
| Titel | DM Serif italic, „persönlicher“ in `<em>` Gold | `.konto-blatt__titel` + `em` |
| Vorteile | 3 inkl. Tickets | `VORTEILE` inkl. `confirmation_number` |
| Knöpfe | Gold „Account erstellen“, Textlink „… – Anmelden“, „Später“ | `btn--gold`, `.konto-blatt__anmelden`, `.konto-blatt__spaeter` |
| Einblenden | `rein` 0,45 s cubic-bezier | `transform` + gleiche Dauer/Kurve |

Abweichungen bewusst/gering: `max-width: 560px` zentriert (Tablet); Wolke-Margin −24 px statt −22 px (Passung zum Padding 24).

### 2. Darstellung / Ränder / Motion / Dark

- Schmal/breit: %-Layout der Kreise skaliert; Inhalt volle Breite bis 560 px.
- Sichere Ränder: `padding-bottom: calc(16px + env(safe-area-inset-bottom))` wie Vorlage.
- Dark: laut CSS „in Hell und Dunkel gleich“ – festes Navy/Gold, unabhängig vom Theme (wie abgestimmte Markenfläche).
- `prefers-reduced-motion`: keine Sheet-Transition, keine Schwebe-Animation – kein Gleiten/Schweben.
- Kleine Höhe (~640 px): Inhalt ca. 550–580 px + Safe-Area; `overflow: hidden` ohne `max-height`/`overflow-y` – bei sehr flachen Viewports droht Abschneiden oben (Befund 2).

### 3. Kontrast / Tippflächen / Vorlesen

- Text `#f7f8fa` / Gold auf Navy: ausreichend; Unterzeile `#c4cbe0` und „Später“ `#9aa3bd` wie in der Vorlage (letzteres eher weich).
- Gold-Knopf 48 px Höhe; Anmelden-Padding 10 px; Später 8 px – wie Vorlage, Später knapp unter 44 px.
- Wolke `aria-hidden`; Dialog `aria-labelledby` auf `h2` – zugänglicher Name „Düsseldorf noch persönlicher“ (Inhalt von `<em>` ohne Zerreißen).

### 4. Verhalten Prüfung 5

Unverändert im Diff-Sinn (Logik schon in 6c21846): Portal nach `body`, `inert` auf Geschwister, Escape mit stabilem Ref, Wischen, Tippen auf Hintergrund, Link-Ziele `kontoHinweisZiel`, Steuerung weiter über `startanimation.tsx` (nur App, nach Animation, 28 Tage, …). Dritter Vorteil ist Text/Gestaltung, keine Regeländerung.

### 5. Leistung Schwebe-Animation

Sechs `transform`-Animationen nur, solange die Komponente gemountet ist (Hinweis sichtbar). Nach `onEnde` Unmount → keine Last. Günstig (nur `translateY`).

## Befunde

### 1. mittel · `web/components/konto-hinweis.tsx` (`SCHLIESSEN_MS = 220`) vs. `globals.css` (Transition 0,45 s)

Ursache: Schließen setzt `offen` false (CSS gleitet 450 ms nach unten), ruft aber schon nach **220 ms** `onEnde` → Unmount. Die Ausblend-Animation wird abgeschnitten; Sichtbarkeit/Reduced-Motion-„kein Gleiten“ beim Schließen wirkt abrupt.

Vorschlag: `SCHLIESSEN_MS` an 450 ms anpassen (oder bei `prefers-reduced-motion` 0); optional Animation der Kreise bei `!is-offen` stoppen.

### 2. niedrig · `web/app/globals.css` (`.konto-blatt__blatt`) · kleine Viewport-Höhen

Ursache: Kein `max-height` / kein internes Scrollen; `overflow: hidden`. Auf sehr flachen Displays (&lt; ~600 px nutzbare Höhe) können Wolke/Titel am oberen Rand abgeschnitten wirken.

Vorschlag: z. B. `max-height: min(100%, 100dvh)` und `overflow-y: auto` am Blatt, oder Wolke auf kleinen Höhen etwas stauchen.

### 3. niedrig · `web/app/globals.css` (`.konto-blatt__spaeter` / `__anmelden`) · Tippfläche &lt; 44 px

Ursache: Padding wie in der Vorlage (8 px / 10 px) → „Später“ und Textlink knapp unter der üblichen 44-px-Marke.

Vorschlag: `min-height: 44px` + Flex-Zentrierung, ohne das Layout von G zu sprengen.

## Geprüft, ohne Befund

1. **Gestaltung G** inkl. Gradienten, Herz, drei Vorteile, Knöpfe/Textlink, Griff, Einblend-Kurve.
2. **Kreise** über `katStil` (inkl. `familie`); %-Positionen treu zur 414er-Vorlage.
3. **Reduced Motion**, feste Markenfarben hell/dunkel, Safe-Area.
4. **a11y-Basics** (Dialog, Titel, Wolke hidden); Verhalten Prüfung 5 (inert, Escape, Wischen, Ziele, Wann).
5. **Keine Dauerlast** der Schwebe nach dem Schließen (Unmount).
6. **Diff nur** die beiden Web-Dateien der Gestaltung.

## Gesamturteil

deploybereit: **ja** (mit Nacharbeit Befund 1)

Variante G ist treu eingebaut; Regeln und Fokusfalle bleiben. Vor oder kurz nach dem Deploy: Schließen-Timeout an die 0,45 s-Transition koppeln. Kurzcheck in der App: Blatt nach Startanimation, 360 px-Breite, Dark Mode, „Bewegung reduzieren“, Später/Wischen/Escape.

## Einarbeitung (Claude, 15.12.2026)

1. **behoben** – `SCHLIESSEN_MS` = 450 ms (gleich der Transition), bei „Bewegung reduzieren“ sofort. Geprüft: nach 300 ms
   noch da, nach 600 ms weg.
2. **behoben** – Blatt höchstens `100dvh` minus oberer sicherer Rand; unter 700 px Höhe werden Wolke (Skalierung 0,75),
   Überschrift und Abstände gestaucht. Geprüft bei 375 × 647: Blatt 527 px hoch, kein Überlauf.
3. **behoben** – Textlink „Ich habe schon einen – Anmelden“ und „Später“ mit `min-height: 44px` (gemessen 44 px).

