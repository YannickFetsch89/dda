# Cursor-Prüfung 4: App-Unterschiede U1–U7 (15.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` (Abschnitt 2, E7, Historie 15.12.), `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **5c86939**, Diff `3980da5..5c86939 -- web`.  
Kein Code geändert.

Selbst nachvollzogen: Diff der neun Web-Dateien, CSS unter `html[data-app]` vs. global, alle
`nav[aria-label="Brotkrumen"]`, Fußzeile vs. `AppUeber`, `linkZiel`/`appVersion`, `ladebalken.tsx` + Tests,
bestehende `transform`-Regeln und Eingabe-`font-size`.

## Antworten zu den Prüffragen

### 1. Nur App (U1–U3)

| Punkt | Ergebnis |
|---|---|
| U1 Fußzeile | `html[data-app] .fuss { display: none !important }` – Browser unverändert. |
| U2 Brotkrumen | `html[data-app] nav[aria-label="Brotkrumen"]` – alle sichtbaren Krumen-`nav` nutzen genau dieses Label (Guides, Magazin, Orte, Landing, Event melden, …). Keine abweichende Beschriftung gefunden. |
| U3 Markieren | `user-select` / `-webkit-touch-callout: none` auf `a, button, summary, label, img, svg` sowie Leisten/Chips/Buttons. Fließtexte (Beschreibungen, Meta außerhalb von Links) bleiben markierbar. Eingaben sind nicht betroffen. |
| Abstände | `display: none` nimmt Krumen aus dem Fluss – keine Leerlücke im Hero. `main` hat weiter `padding-bottom` für die Tab-Leiste; die Fußzeile trug den unteren Tab-Abstand mit – ohne Fuß wirkt das Ende knapper, aber nicht „Loch über der Tab-Leiste“. |
| touch-callout auf Links | Unterdrückt das iOS-Langdrück-Menü (Link/Bild kopieren) – Absicht für App-Gefühl. |
| Barrierefreiheit | Fokus/Klick bleiben; nur Auswahl und Callout weg. Screenreader nutzen weiter das DOM (Krumen bleiben im HTML). |

### 2. „Über dies.das“

- Auf `/konto` als `nachher={<AppUeber />}` – auch wenn Konten aus sind (Hinweis statt Inhalt) und unter dem Anmelde-/Übersichtsblock.
- `.nur-app`: im Browser ausgeblendet, in der App sichtbar; Profil-Tab führt immer auf `/konto`.
- Pflicht: Über uns, Kontakt (`mailto:` → `linkZiel` „system“), Impressum, Datenschutz; Social mit `target="_blank"` → fremder Host → `extern` / AppLauncher; Nutzungsbedingungen nur bei `kontenAktiv()`.
- `appVersion()`: Client-only nach Mount, Start `null` → kein SSR-Text → keine Hydration-Abweichung; Fehler/Browser → `null`.
- `KONTAKT_MAIL` aus `components/rahmen.tsx` in Server-Komponente `AppUeber`: nur Konstante, kein Client-Bundle-Zwang – unbedenklich.

### 3. App und Website (U4–U7)

| Punkt | Ergebnis |
|---|---|
| U4 | `tap-highlight: transparent`; `:active { scale(0.96) }` nur unter `hover: none` auf Knöpfen/Chips/Tabs. Bestehende Hover-`transform` (z. B. `.karte:hover`) liegen unter `hover: hover` – kein Konflikt. `.gd-sticky` nutzt eigenes `translateY`, steht nicht in der U4-Liste. |
| U5 | `html { background: var(--ddd-bg) }` – hell und dunkel über Theme-Tokens. |
| U6 | `pointer: coarse` → `max(16px, 1em) !important` auf Text-Eingaben. Kopf-Suche 15→16 px bei fester Höhe 46 px; Newsletter ebenso; Suchpanel schon 16 px. Datumswähler ohne freie Textfelder. Kein Layout-Bruch erkennbar. |
| U7 | Capture-Klick + `popstate`; Ende bei Pfad/Query-Wechsel; Notausgang 10 s; `Suspense` um `useSearchParams` mit `fallback={null}` – analog TabBar, blockiert Vorrendern nicht. |

Ladebalken-Fälle: gleiche Seite / `#` / fremd / neuer Tab / Download / Modifier → kein Start. Knopf in Link-Kachel → kein Start. `router.push` ohne Klick → kein Balken (bewusst, da kein Navigations-Event von Next). App-Brücke extern/webview: `linkWechseltSeite` false bzw. Vollreload. Zurück/Vor: Start per `popstate`, Ende wenn sich Pfad/Query ändert.

### 4. Tests

`ladebalken.test.ts` deckt `linkWechseltSeite` gut ab. Keine Tests zu Knopf-in-Link, `popstate`/Hash ohne Stand-Wechsel, Notausgang.

## Befunde

### 1. niedrig · `web/components/ladebalken.tsx:56` · `popstate` ohne Pfad-/Query-Wechsel

Ursache: Jedes `popstate` ruft `starten()` auf. Reine Hash-History (Zurück zwischen `#…`) ändert `stand` (`pathname?search`) nicht → Balken bis Notausgang 10 s.

Vorschlag: Nur starten, wenn sich die relevante URL-Stelle voraussichtlich ändert, oder Hash-only ignorieren. Kein Deploy-Blocker.

### 2. niedrig · `web/tests/ladebalken.test.ts` · keine Integration der Hänger-Fälle

Ursache: Nur die reine Hilfsfunktion; Knopf-in-Kachel und Hash-`popstate` fehlen.

Vorschlag: optional nachziehen (DOM-Klick-Mock bzw. Szenario-Kommentar in der Doku reicht für den Release).

### 3. niedrig · `web/app/globals.css:2891` · Titel in `<a>` nicht markierbar

Ursache: U3 setzt `user-select: none` auf alle Links – damit auch Event-/Orts-Titel in Kacheln. Fließtext und Meta außerhalb von Links bleiben markierbar (Plan: Texte markierbar). Adressen typischerweise kopieren über UI/Teilen, nicht Markieren.

Vorschlag: belassen (App-Gefühl) oder `user-select: text` für `.karte__titel a` o. Ä., falls Kopieren von Titeln wichtig wird.

## Geprüft, ohne Befund

1. **U1/U2 nur App**; Browser-Fußzeile und sichtbare Krumen unverändert.
2. **Brotkrumen vollständig** über `aria-label="Brotkrumen"`; JSON-LD-Brotkrumen unberührt.
3. **Hero-/Tab-Abstände** ohne systematische Lücken.
4. **Über dies.das** erreichbar abgemeldet und ohne Konten; Impressum/Datenschutz/Kontakt; Social/mailto über App-Brücke korrekt; Version ohne Hydration-Risiko.
5. **U4–U6** ohne erkennbare Transform-/Layout-Konflikte; dunkles Überscrollen über `--ddd-bg`.
6. **U7** Kernpfad (Link-Klick → Navigation → Ende), Capture-Begründung, Suspense, fremde Links.
7. **Diff-Umfang** nur die neun genannten Dateien.

## Gesamturteil

deploybereit: **ja**

U1–U7 entsprechen Plan und E7. Verbleibende Punkte sind niedrig (Hash-`popstate`, Testlücken, Link-Titel nicht markierbar). Empfohlener Kurzcheck in der App: Profil „Über dies.das“ (auch abgemeldet), Impressum öffnen, Instagram extern, Seitenwechsel mit Ladebalken, langes Drücken auf Kachelbild ohne Systemmenü, Überscrollen im Dark Mode.

## Einarbeitung (Claude, 15.12.2026)

| Befund | Entscheidung |
|---|---|
| 1 | Behoben: Zurück/Vor startet den Balken nur, wenn sich Pfad oder Suchparameter ändern (`seitenStand`); reine Sprungmarken-Wechsel lassen ihn aus. |
| 2 | Behoben: Tests für `seitenStand` (Sprungmarke, Suchparameter) und `knopfImLink` (Knopf in der Kachel) in `web/tests/ladebalken.test.ts`. |
| 3 | Bleibt bewusst so (U3, vom Auftraggeber freigegeben: Kacheln nicht markierbar, wie in nativen Apps). Titel und Texte auf den Detailseiten stehen nicht in Links und bleiben markierbar; geteilt wird über „Teilen“. |

Geprüft: `npm test` 1109/1109, Lint und Typprüfung ohne neue Meldung.
