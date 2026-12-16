# Cursor-Prüfung 7: Schwebende Tab-Leiste / App-Erlebnis 2e (16.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` Abschnitt 2e (T1–T7), Anhang G; Mockup
`docs/mockups/tabbar-varianten-2026-12-16.html` Variante C; `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **bf5eab8** (`git show bf5eab8`: `web/app/globals.css`,
`web/app/layout.tsx`, `web/lib/schalter.ts`). Kein Code geändert.

Selbst nachvollzogen: Diff der drei Dateien, Abgleich Maße/Farben mit Mockup C und T2–T4, Lage iOS vs.
Android/Browser, abhängige Abstände (`main` / `.fuss` / `.merk-hinweis`) und weitere unten feste Elemente,
Verhalten der bestehenden `.tabbar`-Regeln (T6), Schalter-Rückweg.

## Antworten zu den Prüfpunkten (Anhang G)

### 1. Maße, Farben, Glas (T2–T4, Variante C)

| Vorgabe | Umsetzung |
|---|---|
| 12 px Seitenluft, 58 px hoch, Radius 29, Padding 4/6, Gap 2 | `globals.css:293` |
| Hell: `rgba(255,255,255,.74)`, Rand `.08`, Schatten wie Plan | `:295–296` |
| Inaktiv `#6b7488`, aktiv Navy fett + FILL (Basisregel), Goldstrich 28×3 | `:299–304`, FILL unverändert `:279` |
| Dunkel: Navy-Glas `.78`, Rand `.09`, Inaktiv `#a0aec0`, Aktiv `#f7f8fa` | `:307–312` |
| `blur(20px) saturate(180%)` + `-webkit-` | `:297` |
| Fallback ohne `backdrop-filter` / `prefers-reduced-transparency` → Surface / Navy | `:314–320` |

Stimmt mit Mockup C und T2–T3 überein. Kleine Abweichung dunkel: zweiter Schatten `0 1px 3px` (Mockup nur der große) – optisch vernachlässigbar.

### 2. Lage unten (T4)

- iOS-App: `html[data-app="ios"]` setzt `--leiste-unten: 20px` fest (`:291`), ohne `safe-area` – Home-Balken frei darunter.
- Sonst: `calc(env(safe-area-inset-bottom, 0px) + 10px)` (`:288`) für Android-App und Browser.
- Quer / Gestenleiste: folgt dem Plan; iOS-App bewusst ohne Safe-Area. iOS-Safari (Browser) nutzt Safe-Area+10 im Layout-Viewport – keine Kollision mit dem Plantext. Gerätetest (Abnahme 2e) bleibt sinnvoll.

### 3. Abhängige Abstände (T5) und unten feste Elemente

- `--leiste-platz` = Höhe + Abstand unten; `main` +24 px, `.fuss` +40 px, `.merk-hinweis` +12 px (`:323–325`).
- Desktop ≥768 px: explizite Rücksetzung trotz höherer Spezifität von `body[data-tableiste]` (`:326–329`) – bisherige Abstände, Tab-Leiste weiter `display: none`.
- Filter-Blätter / `.bottom-sheet`: weiter `bottom: 0`, aber **z-index 60** über Tab-Leiste **50** – nicht von der Leiste verdeckt (Abnahme).
- Cookie-Banner: `bottom: 0`, z-index 9999 (nur Browser; in der App aus) – überdeckt die Leiste wie zuvor die volle Leiste.
- Konto-Blatt / Startanimation: Vollflächen mit höherem z-index – unberührt.
- `.gd-sticky` klebt oben – unberührt.

### 4. Verhalten / a11y / Kontrast (T6)

- Markup unverändert (`TabBarListen`: `aria-current`, Gast/Konto + `hidden`, `aria-label`).
- Kurz-Druck `scale(0.96)` gilt weiter für `.tabbar a`; Ausblenden ab 768 px unverändert.
- Tippfläche: Zellenhöhe ≈ 50 px (58 − 2×4), Breite auf ~375 px ≈ 65+ px – ≥ 44 px.
- `:focus-visible` global (`:79`); Kontrast der gewählten Farben wie Mockup C / T3 (Milchglas bzw. Navy-Glas).

### 5. Rückweg

- `TABLEISTE_SCHWEBEND` in `schalter.ts` (aktuell `true`); `body` nur bei an mit `data-tableiste="schwebend"`.
- Aus = Attribut fehlt → keine der neuen Regeln → exakt die bisherige volle Leiste und die alten `76px`/`88px`-Abstände.

## Befunde

### 1. gering · `web/app/globals.css:765/:781` / `:1017` · T5-Checkliste: Sheets und Cookie ohne `--leiste-platz`

Ursache: Plan T5 nennt Filter-Blätter, Bottom-Sheets und Cookie-Banner zur Prüfung. Sie nutzen weiter `bottom: 0`
statt `--leiste-platz`. Fachlich unproblematisch: Sheets (z-index 60) und Cookie (9999) liegen über der Tab-Leiste
(50); in der App ist der Cookie-Banner ohnehin aus.

Vorschlag: optional dokumentieren („bewusst über der Leiste“) oder Cookie im Browser später an `--leiste-platz`
koppeln – kein Blocker.

### 2. gering · `web/app/globals.css:308–309` · Dunkler Schatten leicht über dem Mockup

Ursache: Mockup C dunkel nur `0 8px 28px rgba(0,0,0,.45)`; Code ergänzt `0 1px 3px rgba(0,0,0,.3)` analog zur hellen
Stufe.

Vorschlag: optional angleichen; nicht nötig für den Deploy.

## Geprüft, ohne Befund

1. **T1:** App und mobile Website (&lt; 768 px), Lage nur über T4 getrennt.  
2. **T2/T3/Variante C** inkl. Goldstrich, kein Aktiv-Hintergrund, Navy-Glas dunkel, Glas-Fallbacks.  
3. **T4** iOS 20 px / sonst Safe-Area+10.  
4. **T5** Variable für `main` / `.fuss` / `.merk-hinweis`; Desktop-Reset vorhanden.  
5. **T6** Tabs, `aria-current`, Gast/Konto, Animation, Fokus, Tippflächen.  
6. **T7** nur Website-CSS/Layout/Schalter – kein App-Build.  
7. **Rückweg** per `TABLEISTE_SCHWEBEND = false`.

## Fazit

**deploybereit: ja**

Umsetzung trifft T1–T7 und Variante C; Anhang-G-Punkte 1–5 ohne kritischen oder mittleren Befund. Die beiden geringen
Punkte sind kosmetisch bzw. dokumentierend. Abnahme auf Gerät (iPhone / Xiaomi / Simulator) laut Plan 2e bleibt nach
dem Deploy sinnvoll; Rückweg: Schalter aus + Deploy.

## Einarbeitung (Claude, 16.12.2026)

1. **Befund 1 – dokumentiert:** Kommentar in `web/app/globals.css` über den abhängigen Abständen: Filter-Blätter,
   Bottom-Sheet, Cookie-Banner und Konto-Blatt liegen bewusst über der Leiste (höherer z-index) und nutzen
   `--leiste-platz` nicht.
2. **Befund 2 – angeglichen:** dunkler Schatten nur noch `0 8px 28px rgba(0,0,0,.45)` wie im Mockup C.
