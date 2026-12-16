# Cursor-Prüfung 5: Guides-Navigation (G1–G3) und Konto-Hinweis (E9–E11) (15.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` Abschnitt 2d, E9–E11, Anhang E (Prompt auf dem Branch nach
`a70b1d1`), `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **a70b1d1**, Diff `5d28e1e..a70b1d1 -- web`.  
Kein Code geändert.

Selbst nachvollzogen: Diff der zehn Web-Dateien, `LEISTE_GUIDES_SKRIPT` vs. `leisteGuidesStart`, `GuideBereich`,
`:has`/`.bereich-marke`, `cacheComponents` in `next.config.ts`, Konto-Hinweis-Kette Startanimation → Blatt,
`weiterPruefen`/`neu` in `konto-zugang.tsx`, Tests.

## Antworten zu den Prüffragen (Anhang E)

### 1. Guides-Navigation (G1–G3)

| Punkt | Ergebnis |
|---|---|
| G1 Bereich | Marker + Layout nur unter `/guides/…`; Orte/Stadtteile ohne Marker → Events-Leiste. |
| G2 Skript vor dem Zeichnen | Inline-Skript direkt nach der Leiste in `rahmen.tsx`, blockierend: setzt `scrollLeft` auf Guide-Seiten bei `max-width: 1199px`. Formel identisch mit `leisteGuidesStart` (−12 px). Liegt im HTML nach dem Leisten-DOM → vor dem Weiterparsen/typischerweise vor dem ersten Paint der Seite. |
| Hydrierung | `scrollLeft` steuert React nicht → keine Hydration-Warnung wegen DOM-Text. |
| Wechsel ohne Neuladen | `GuideBereich` mount → `leisteBereich(true)`, Unmount → `false`. Wechsel **innerhalb** `/guides` behält die Instanz (kein Zurücksetzen). |
| Activity / `display: none` | `cacheComponents: true` (Next 16). CSS `:has` filtert Marker in versteckten Bäumen über Inline-`style*="display: none"`. Aufräumen von `GuideBereich` hängt am Unmount – siehe Befund 1. |
| LeisteVerhalten | Gemeinsame `leisteGuidesStart`-Rechnung; Events/Guides-Knöpfe und Einklappen unverändert nutzbar. |
| G3 Desktop | Server-HTML enthält `.bereich-marke` und Guide-`katitem` ohne `nur-mobil`; CSS blendet ab 1200 px Kategorien bzw. Guides per `:has` um – kein Client-Flackern nötig. Versteckte Guide-Seiten sollen über die `:not([style*="display: none"] *)`-Klausel nicht mitzählen (Absicht wie Befund 7b). |
| Desktop-Bedienung | Trennstrich und senkrechtes „GUIDES“ bleiben `nur-mobil` → am Desktop nur die Guide-Kacheln (Plan G3). Abstände der Chips wie bisher. |

### 2. Konto-Hinweis (E9–E11)

| Punkt | Ergebnis |
|---|---|
| Wann | Nur nach Ende der Startanimation (`onEnde` → `kontoHinweisJetzt`). Link-Start ohne Animation → kein Hinweis. Einmal je Kaltstart (Animation nur einmal). 28-Tage-Merker in `localStorage`, wird bei Entscheidung gesetzt. |
| Erlaubt | `istApp()` ∧ `body[data-konten=1]` ∧ `data-konto !== "1"`. Cookie fehlt → Attribut unset → erlaubt (Gast). Veraltetes Cookie: Kopf-Skript setzt 0/1; nach ~5,5 s Animation ist Sync meist durch. |
| localStorage gesperrt | `catch` → kein Hinweis (kein Dauer-Spam). |
| Schließen | Später, Hintergrund, Wischen (&gt;80 px), Escape. |
| a11y | `role="dialog"` `aria-modal` `aria-labelledby`, Fokus auf „Account erstellen“. **Keine Fokusfalle / kein `inert` am Hintergrund** – siehe Befund 2. |
| Ränder / Motion / Dark | `padding` + `safe-area-inset-bottom`; `prefers-reduced-motion` ohne Transition; Farben über Tokens (`--ddd-surface`/`--ddd-text`). Symbol weiterhin `--ddd-gold-tint` (hell, auch im Dark Mode). |
| z-index | Blatt 1400, unter Start-Abdeckung (~1500), über Ladebalken (1200) und Tab-Leiste – Reihenfolge passt. |
| Ziele | `neu=1` → Modus „neu“ in `AnmeldenSeite`; `weiter` über `weiterPruefen`; Konto-Pfade → Fallback `/konto`. |
| E11 Text | Überschrift/Unterzeile und zwei Vorteile; „Erinnerung…“ bewusst fehlt (Push). |

### 3. Tests

`konto-hinweis.test.ts`: fällig (null/Müll/27/28/Zukunft), erlaubt (App/Konto/Browser/Schalter), Ziele (neu, weiter, Konto-Pfad, `//`).  
Fehlt: „nur nach Animation / nicht bei Link-Start“ (liegt in `startanimation.tsx`), Fokus/Schließen-UI.

## Befunde

### 1. mittel · `web/components/guide-bereich.tsx:11–14` · Aufräumen bei versteckt gehaltenem Guides-Baum

Ursache: `leisteBereich(false)` nur im `useEffect`-Cleanup beim Unmount. Mit `cacheComponents: true` kann Next die
Guides-Route versteckt im DOM lassen (`display: none`); die Instanz bleibt gemountet → die gemeinsame EVENTS/GUIDES-Leiste
kann auf einer Events-Seite noch auf dem Guides-Teil stehen. Das CSS für G3 berücksichtigt versteckte Marker; die
Scroll-Position der Leiste nicht.

Vorschlag: Scroll-Position an sichtbaren Pfad koppeln (z. B. Listener auf `pathname` in der Leiste / `LeisteVerhalten`,
oder Aufräumen wenn der Marker bzw. die Seite unsichtbar wird), nicht nur an Mount/Unmount.

### 2. mittel · `web/components/konto-hinweis.tsx` · Dialog ohne Fokusfalle

Ursache: `aria-modal="true"`, aber Hintergrund nicht `inert`/keine Tab-Falle. Tastatur kann Elemente unter dem Blatt
erreichen (Tab-Leiste, Links). Schließen per Escape und Fokus auf den Hauptknopf sind da.

Vorschlag: Beim Öffnen Hintergrund `inert` setzen bzw. Fokus im Dialog halten (wie üblich bei modalen Sheets);
optional `aria-hidden` auf dem Seiteninhalt.

### 3. niedrig · `web/components/konto-hinweis.tsx` (~Z. 48–54) · `useEffect` ohne Abhängigkeitsarray

Ursache: Escape-Listener wird nach jedem Render neu gebunden (Cleanup + Add).

Vorschlag: `useEffect(..., [])` (und `schliessen` stabil über Ref), analog zum Einblend-Effekt.

### 4. niedrig · Tests · keine Abdeckung der Startanimations-Kopplung

Ursache: Reine Lib-Tests; „nicht bei Link-Start“ / „nach Animation“ / UI-Schließen fehlen.

Vorschlag: optional kleiner Test/Kommentar an `Startanimation`; UI manuell in der App prüfen.

## Geprüft, ohne Befund

1. **G2-Skript-Formel** = `leisteGuidesStart`; Pfadfilter `/guides` und `/guides/…`.
2. **G3 Server-HTML + `:has`** ohne Client-Umschalten; Guide-Items ohne `nur-mobil`.
3. **Konto-Hinweis-Gate** inkl. gesperrtem Storage, 28 Tage, angemeldet `data-konto=1`, nur App, Konten-Schalter.
4. **Knopf-Ziele** passen zu `weiterPruefen` und `neu=1`.
5. **E11-Text** ohne Push-Erinnerung; Blatt-Styling mit Safe-Area und Reduced Motion.
6. **Diff-Umfang** nur die genannten zehn Dateien.

## Gesamturteil

deploybereit: **ja** (mit Nacharbeit Befunde 1–2)

G1–G3 und E9–E11 sind im Kern planconform und für den Normalpfad (voller Guides-Load, klarer Unmount, Fingerbedienung)
in Ordnung. Vor oder kurz nach dem Livegang: Leisten-Reset bei Activity/versteckter Guides-Seite und Tastatur-Fokus im
Konto-Blatt nachziehen. Kurzcheck: Handy Guides öffnen (kein Sprung), zu Events wechseln (Leiste zurück), Desktop
Guide-Seite (nur Guide-Kacheln), App-Kaltstart als Gast (Blatt nach Animation, Später/Wischen/Escape).

## Einarbeitung (Claude, 15.12.2026)

1. **behoben** – Die Leiste folgt jetzt dem sichtbaren Pfad: `LeisteBereich` in `components/client.tsx` (in
   `LeisteVerhalten`, immer eingebunden, `usePathname` in `Suspense`) bewegt sie nur bei einem Wechsel Events ↔ Guides
   (reine Funktion `bereichGewechselt`, Test `web/tests/leiste-bereich.test.ts`). `GuideBereich` und damit die
   Abhängigkeit vom Ein-/Aushängen sind entfernt; `app/guides/layout.tsx` setzt nur noch den Marker. Im Browser geprüft:
   Laden, Tab-Leiste hin und zurück, Wechsel innerhalb der Guides, Zurück/Vor.
2. **behoben** – Das Blatt hängt per Portal direkt in `<body>`; solange es offen ist, sind alle anderen Kinder von
   `<body>` `inert` (danach genau diese wieder frei). Geprüft: Fokus auf „Account erstellen“, Hintergrund gesperrt,
   Escape schließt und gibt frei.
3. **behoben** – Escape-Hörer einmal gebunden (`[]`), aktuelle Schließen-Funktion über eine Ref.
4. **teilweise** – Kopplung „nur nach der Animation“ bleibt ohne eigenen Test (liegt im Ablauf von
   `startanimation.tsx`, nicht als reine Funktion); Prüfung auf dem Gerät nach dem Deploy (Kaltstart als Gast).

