# Cursor-Prüfung 9: Rundgang durch die App / App-Erlebnis 2f (16.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` Abschnitt 2f (R1–R8), Anhang I; Entwurf
`docs/mockups/app-rundgang-2026-12-16.html`; `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **5f3c23a** (`git show 5f3c23a`). Kein Code geändert.

Selbst nachvollzogen: Diff der zehn Dateien, Abgleich R1–R8 / Anhang-I-Punkte 1–6 mit
`web/lib/rundgang.ts`, `web/components/rundgang.tsx`, `rundgang-link.tsx`, `startanimation.tsx`,
`app-ueber.tsx`, `globals.css`, `schalter.ts`, Tests; Selektoren gegen `rahmen.tsx` / `HerzButton`.

## Antworten zu den Prüfpunkten (Anhang I)

### 1. Ablauf und Merker (R1, R2, R6)

| Vorgabe | Umsetzung |
|---|---|
| Nur App | `rundgangJetzt` / Profil-Wunsch: `istApp()` (`startanimation.tsx:57`, `:104`) |
| Nur nach Startanimation auf `/`, &lt; 1200 px | Nur im `onEnde` der Ebene (`:166–169`); `rundgangFaellig` prüft Merker, Pfad `/`, Breite (`rundgang.ts:68–70`) |
| Einmal je Gerät | `localStorage` `ddd_rundgang` beim **Start** des Rundgangs gesetzt (`:55–65`); Abbruch zeigt ihn nicht erneut |
| Kein Rundgang bei Link/Mitteilung | Animation nur bei `data-start="warten"`; Link entfernt Abdeckung ohne Animation; `MITTEILUNG_START_EVENT` bricht ab (`:145–155`) – ohne Animation kein Rundgang |
| Konto-Hinweis nach erstem Lauf / Überspringen | `rundgangEnde` bei `modus === "erst"` → `kontoHinweisJetzt()` (`:133`); Willkommen „Überspringen“ → `beenden` → dasselbe |
| Profil: ohne Konto-Hinweis, zurück mit Toast | `setRundgang("profil")`, Ende: `sessionStorage` fertig + `router.push("/konto")` + Hinweis 4 s (`:134–138`, `:175–179`) |
| Gesperrter Speicher | `localStorage`/`sessionStorage` in try/catch → kein Rundgang bzw. Verlust nur des Profil-Toasts |

`sessionStorage` `ddd_rundgang_wunsch`: wird beim Link gesetzt, erst am Ende entfernt (`:131`) – übersteht Neuladen und StrictMode (kein vorzeitiges `remove`). `ddd_rundgang_fertig` analog für den Toast. Hängenbleiben: Wunsch-Merker startet den Rundgang erneut, bis er beendet wird (beabsichtigt); nach Ende und Toast-Timeout weg. Ungewollter Kaltstart-Rundgang durch hängende Session-Merker: nein (Kaltstart hängt an `localStorage` + Animation).

### 2. Bedienen und Sperre (R5)

Vier Sperrflächen um das Loch + bei nicht bedienbaren Stationen fünfte über dem Loch
(`rundgang.tsx:221–227`). `.rundgang__sperre { touch-action: none }` (`globals.css:3040`) – Tippen/Wischen/Scrollen
auf den gesperrten Flächen unterbunden. Escape → `beenden`. Wischen (Station 2) und Herz-Klick (Station 3)
lösen nach Pause selbst weiter aus (`:144–158`); Zurück/`nr` baut Hörer neu auf.

**Lücke:** Station 2 (`bedienbar: "wischen"`) lässt das Loch offen. Ziel ist `#katleiste .katleiste__inner` mit
echten `Link`-Kacheln (`rahmen.tsx:149+`). Tippen auf Kategorie/Guide wechselt die Seite mitten im Rundgang –
entgegen R5 „kein Seitenwechsel“. Overlay bleibt (Root-`Startanimation`), Tour kann auf der Fremdseite weiterlaufen
(Suche/Tabs existieren oft weiter). Herz dagegen: Loch nur um `.herz`, `stopPropagation` im Button – merkt wirklich
(`merkenUmschalten`); „Gemerkt!“-Hinweis z-index 60 unter Rundgang 1450 (optisch oft verdeckt, fachlich vertretbar).

### 3. Darstellung (R4)

SVG-Maske 75 % `#05080e`, goldener Rahmen + Puls, Blase `--ddd-surface`, „n von 6“, Punkte, Texte wie Entwurf
(Station 6 Auftraggeber-Satz). `blaseLage` oben/unten + Pfeil; Scroll/Resize messen nach; `nachOben` / `scrollIntoView`;
`--app-oben` in Blase und Willkommen; Tab-Leiste Station 5 mit `breite: 4/5`. `zielFinden` filtert `[inert]` und
leere `getClientRects` (Next-DOM). Loch: `setAttribute` + CSS-Custom-Properties; ohne Übergang bleiben die Attribute
korrekt. `prefers-reduced-motion`: kein Gleiten/Puls (`:3108–3111`); Einblend-Animation Willkommen/Blase bleibt
(Plan nennt nur Gleiten/Puls).

### 4. Barrierefreiheit

`role="dialog"` / `aria-modal` / labelledby(+describedby); Fokus auf „Rundgang starten“ bzw. „Weiter“
(`preventScroll`); Escape; Texte über DOM/`Fett` ohne HTML-Injection; Knöpfe `min-height: 44px`. Kein Focus-Trap
(Tab kann theoretisch hinter die Sperre wandern) – gering. Kontraste Navy/Gold bzw. Surface/Text wie Konto-Blatt /
Markenfläche.

### 5. Seiteneffekte

Reihenfolge Animation → Rundgang → Konto-Hinweis (nie parallel, z-index 1500 / 1450 / 1400). Push-Start ohne
Rundgang. Ladebalken z-index 1200 darunter, `pointer-events: none`. Ende setzt Katleiste `scrollLeft` auf 0
(`rundgang.tsx:67`) – passt zu `LeisteEinklappen`/`leisteBereich`. Browser: `istApp()` false, `.nur-app` ohne
Profil-Punkt; `Rundgang` nur per `dynamic` wenn State gesetzt – kein Zusatz-Bundle im Normalfall.

### 6. Rückweg (R7)

`APP_RUNDGANG = false`: kein `rundgangJetzt`, Profil-Effect return, kein `RundgangLink` → Animation direkt zum
Konto-Hinweis wie zuvor.

## Befunde

### 1. mittel · `web/components/rundgang.tsx:227` / Station `kategorien` · Seitenwechsel im Loch möglich (R5)

Ursache: Bei `bedienbar: "wischen"` liegt keine Sperrfläche über dem Loch. Die Kategorie-/Guide-Einträge sind
`next/link`-Anker. Ein Tipp (statt Wischen) – besonders nachdem die Guides sichtbar sind – verlässt `/` mitten im
Rundgang. Der Portal-Overlay bleibt; Stationen können auf der neuen Seite weiterlaufen oder übersprungen werden.
`onEnde` / Leisten-Reset laufen dabei nicht zuverlässig „sauber“.

Vorschlag: Während Station 2 Klicks auf `a`/`button` im Ziel abfangen (`click` Capture + `preventDefault`), nur
Scroll/Touch-Wischen erlauben – oder `pointer-events: none` auf `.katitem` und Wischen am Inner-Container belassen.
Vor Deploy beheben; Abnahme auf Xiaomi/iPhone danach.

### 2. gering · `web/app/globals.css:2295–2296` vs. `:3036` · „Gemerkt!“ unter dem Rundgang

Ursache: `merk-hinweis` z-index 60, Rundgang 1450 – Hinweis nach Herz-Tipp oft unsichtbar hinter der Abdunklung.
Merken selbst funktioniert.

Vorschlag: optional Hinweis-z-index während des Rundgangs anheben oder kurzen eigenen Toast in der Blase; kein
Blocker, Plan erlaubt echtes Merken.

### 3. gering · `web/components/rundgang.tsx` (Dialog) · kein Focus-Trap

Ursache: Fokus wird gesetzt, Tab-Reihenfolge aber nicht auf die Blase beschränkt (`aria-modal` ohne Trap).

Vorschlag: optional Focus-Trap oder `inert` auf `document.body` außer Portal – nachziehen wenn Screenreader-Abnahme
es verlangt.

### 4. gering · `web/components/startanimation.tsx:113` · Fertig-Hinweis ohne Pfadcheck

Ursache: `ddd_rundgang_fertig` zeigt den Toast auf dem nächsten Mount von `Startanimation` auch außerhalb `/konto`,
falls der Merker noch steht (Neuladen/Abbrechen der 4 s).

Vorschlag: optional nur bei `pathname === "/konto"` anzeigen; kosmetisch.

## Geprüft, ohne Befund

1. **R1** einmalig, nur App, nur nach Animation auf `/` &lt; 1200 px; Link/Mitteilung ohne Rundgang; Storage-Sperren.  
2. **R2** Willkommen → Stationen → Konto-Hinweis auch nach Überspringen.  
3. **R3** sechs Stationen/Selektoren/Texte (Station 6 Auftraggeber); fehlende Ziele werden gefiltert/übersprungen.  
4. **R4** Maske, Rahmen, Blase, Lage, Scroll/Resize, Dark, reduced-motion (Gleiten/Puls), Next-`inert`.  
5. **R5** Sperre + `touch-action` außerhalb des Lochs; Herz echt; Wisch-/Tipp-Auto-Weiter; Escape – **außer** Befund 1.  
6. **R6** Profil-Link, sessionStorage + Event, ohne Konto-Hinweis, Rückweg + Toast.  
7. **R7** Schalter aus = bisheriges Verhalten.  
8. **R8** reine Website-Änderung.  
9. **Browser** ohne App-Kennung: kein Punkt, kein Rundgang, lazy `dynamic`.  
10. **Tests** `rundgang.test.ts`: Fälligkeit, Stationen, `blaseLage`, `fettTeile`.

## Fazit

**deploybereit: nein**

Ablauf, Merker, Darstellung, Rückweg und Seiteneffekte passen zu 2f / Anhang I. Ein mittlerer R5-Befund bleibt:
In Station 2 können Tipps auf Kategorie-/Guide-Links die Seite wechseln. Den bitte vor dem Deploy schließen (Klicks im
Loch unterbinden, Wischen erlauben); danach Abnahme auf Xiaomi und iPhone laut Plan. Die drei geringen Punkte können
mitlaufen oder später.

## Einarbeitung (Claude, 16.12.2026)

| Befund | Umsetzung |
|---|---|
| 1 mittel – Seitenwechsel im Loch bei Station 2 | `rundgang.tsx`: Solange die Station „wischen“ steht, fängt ein Hörer auf `window` in der Einfangphase jedes Tippen auf `a`/`button` im Ziel ab (`preventDefault` + `stopImmediatePropagation`), also vor Next-Link, Ladebalken und App-Brücke. Wischen löst kein `click` aus und bleibt möglich; der Hörer fällt beim Wechsel der Station weg. |
| 2 gering – „Gemerkt!“ unter dem Rundgang | **Bewusst so gelassen:** Der Hinweis würde sonst über der Abdunklung liegen und in Station 5 (Tab-Leiste) die Blase überdecken. Dasselbe Angebot („mit Konto überall dabei“) kommt am Ende des Rundgangs im Konto-Hinweis. |
| 3 gering – kein Focus-Trap | `rundgang.tsx`: Tab/Umschalt+Tab wandern nur zwischen den Knöpfen des Rundgangs (im Kreis). |
| 4 gering – Fertig-Hinweis ohne Pfadcheck | `startanimation.tsx`: Der Hinweis „Das war's!“ erscheint aus dem Merker nur auf `/konto`; anderswo wird der Merker verworfen. |

Lokal mit App-Kennung (Playwright) geprüft: Station 2, Tipp und Klick auf Kategorie → bleibt auf `/`, bleibt bei Station 2;
Wischen zu den Guides geht weiter zu Station 3, Tipp auf einen Guide wechselt die Seite nicht; Tab läuft im Kreis durch
Überspringen/Zurück/Weiter; nach dem Rundgang öffnet ein Tipp auf eine Kategorie wieder `/kategorie/kultur`;
Fertig-Merker auf `/heute` → kein Hinweis, Merker weg, auf `/konto` → Hinweis. Web 1.171 Tests grün, tsc und Lint der
geänderten Dateien sauber.

## Nachprüfung (Cursor, 16.12.2026)

Grundlage: Anhang I.2; Diff `git diff 5f3c23a af5360b -- web` (Branch `claude/fork-app-885097`, Tip inkl.
`9a25992` nur Prompt). Kein Code geändert.

### 1. Befund 1 – `tippSperren`

`rundgang.tsx:171–179`: `window.addEventListener("click", tippSperren, true)` nur bei `bedienbar === "wischen"`.
Filter: Ziel im Loch-Element und `closest("a, button")` → `preventDefault` + `stopImmediatePropagation`.

Reihenfolge Einfangphase: **window** (dieser Hörer) vor **document** (`ladebalken.tsx:70`, `app.ts:173`) und vor
Ziel/Next-`Link`. Propagation bricht auf `window` ab – Ladebalken und App-Brücke sehen den Klick nicht; keine
Client-Navigation.

Wischen: löst typischerweise kein `click` aus (auch kurzes Wischen auf iOS: falls doch ein `click` folgt, wird nur
die Navigation unterbunden, Scroll bleibt). Enter/Space auf einem fokussierten Link feuern `click` – würden
mitgefangen; während Stationen/Willkommen hält der Tab-Kreis den Fokus auf den Rundgang-Knöpfen, Links sind per Tab
nicht erreichbar.

Entfernen: Cleanup des Station-`useLayoutEffect` (`:182–183`) bei Stationswechsel, Zurück (`nr`), Phasenwechsel und
Aushängen (Überspringen/Escape/`beenden` → Unmount). Danach normale Links wieder aktiv – stimmig mit der lokalen
Prüfung in der Einarbeitung.

### 2. Befund 3 – Tab-Kreis

`rundgang.tsx:102–118`: Tab/Shift+Tab nur wenn `wurzel` Knöpfe hat; sonst early `return` (Phase „warten“: nur
Vollsperre, keine Knöpfe – kein `preventDefault`, kein Fehler). Willkommen: Los/Überspringen im Kreis. Stationen:
Überspringen/Zurück/Weiter. Listener nur solange `<Rundgang>` gemountet – ohne offenen Rundgang keine Wirkung.

### 3. Befund 4 – Fertig-Hinweis

`startanimation.tsx:114–117`: Merker nur bei `pathname === "/konto"` → Toast; sonst `merkerNehmen`. Keine Lücke im
Normalfall: Soft-Nav setzt `setFertigHinweis(true)` sofort in `rundgangEnde` (`:140–142`); Hard-Reload auf `/konto`
über den Merker.

### 4. Befund 2 – „Gemerkt!“ unter Abdunklung

Begründung in der Einarbeitung vertretbar: Toast über der Maske würde Station 5 (Tab-Leiste) stören; dasselbe Angebot
folgt im Konto-Hinweis. Merken selbst bleibt wirksam.

### 5. Neue Nebenwirkungen gegenüber 5f3c23a?

Keine beanstandenswerten. Kurz „warten“ ohne Tab-Trap ist unkritisch (Vollfläche, kurze Dauer). Keine Änderung an
CSS/Schalter/Profil-Link über den gezielten Fix hinaus.

### Nachprüfung – Befunde

Keine neuen Befunde (kritisch/mittel/gering).

### Nachprüfung – Fazit

**deploybereit: ja**

Befunde 1, 3 und 4 sind korrekt eingearbeitet; Befund 2 bewusst und vertretbar offen. Abnahme auf Xiaomi und iPhone
laut Plan 2f bleibt nach dem Deploy sinnvoll.

## Prüfung Korrektur Geräteabnahme (Cursor, 16.12.2026)

Grundlage: Anhang I.3; Historie „Geräteabnahme 2f“; R5 (angepasst); Diff `git diff 4348f50 f5f9872 -- web`
(nur `web/components/rundgang.tsx`). Kein Code geändert.

### 1. Kein Weiter nach Wischen

`WISCH_PAUSE_MS` und der Scroll-Hörer `gewischt` (Guides-Anker → Auto-Weiter) sind entfernt (`f5f9872`). Station 2
bleibt bei beliebigem Hin-und-her-Wischen; Weiter nur über den Knopf. `tippSperren` unverändert an
`bedienbar === "wischen"` (`:170–176`). Herz: `getippt` → `setTimeout(weiter, TIPP_PAUSE_MS)` bei
`bedienbar === "tippen"` (`:163–177`) – unverändert wirksam.

### 2. Laufendes Nachführen

Je Station eine `requestAnimationFrame`-Schleife (`:144–156`): misst `getBoundingClientRect`, setzt `rect` nur wenn
der auf halbe Pixel gerundete Schlüssel sich ändert. Cleanup (`:178–183`): `cancelAnimationFrame(bild)`, Klick-Hörer
weg, Timeout weg – bei Stationswechsel, Zurück (`nr`), Überspringen/Escape/`beenden` (Unmount). Keine zweite Schleife
(Effect-Deps `phase`/`liste`/`nr`/`weiter`; alte wird vor der neuen beendet).

Ruhezustand: ohne Lageänderung kein `setRect` → React rendert nicht dauernd neu. Akkulast: ein `getBoundingClientRect`
pro Frame nur während des kurzen Rundgangs – vertretbar. Deckt Scrollen, iOS-Nachschwingen, Drehen/Resize und
Layoutverschiebung ohne Scroll-Event (Leisten-Auf-/Zuklappen) sowie nachladende Bilder, sobald sich die Rechtecke
ändern.

### 3. Ersatz der Scroll-/Resize-Hörer

Entfallen; die rAF-Schleife deckt dieselben Fälle ab (Scroll, Visual-Viewport/Tastatur, Orientierung, `--app-oben` nur
indirekt, sobald sich das Ziel verschiebt). CSS-Übergang am Loch/Rahmen (`.rundgang__loch` / `.rundgang__rahmen`,
0,4 s) bleibt: bei vielen kleinen Updates kann die Anzeige der Bewegung kurz hinterherhinken; nach Stillstand laut
lokaler Gegenprobe 0 px Abweichung (Befund gering unten).

### 4. Nebenwirkungen gegenüber 4348f50

Keine beanstandenswerten Funktionsregressions. R5 im Plan und Kommentare sind angepasst. Station-2-Tipptext fordert
weiterhin nur zum Wischen auf, nicht zum Auto-Weiter.

### Befunde

### 1. gering · `web/app/globals.css` (`.rundgang__loch` / `.rundgang__rahmen`) · Übergang vs. Frame-Nachführung

Ursache: Loch und Rahmen haben weiter `transition` ~0,4 s, während die Lage jetzt ~60×/s nachgeführt wird. Während
das Ziel wandert (Leisten-Klapper), kann die sichtbare Maske der wahren Position leicht hinterherlaufen; nach
Stillstand stimmt sie (0 px in der Einarbeitung).

Vorschlag: optional Übergang am Loch/Rahmen während des Rundgangs aus oder deutlich kürzer (~0,1 s); kein
Deploy-Blocker – Abnahme auf dem Gerät kurz die Leiste auf-/zuklappen lassen.

### Fazit Korrektur Geräteabnahme

**deploybereit: ja**

Wisch-Auto-Weiter ist weg, Tipp-Sperre und Herz-Auto-Weiter bleiben, die rAF-Nachführung beendet sich sicher und
löst das gemessene Rahmen-Problem ohne Dauer-Renders. Ein geringer Hinweis zum CSS-Übergang; Gerätetest nach Deploy
sinnvoll (Wischen Station 2, Zurück, Herz, Leiste klappen).

### Einarbeitung (Claude, 16.12.2026)

Befund gering (Übergang 0,4 s hinkt beim Auf-/Zuklappen der Leiste kurz hinterher): **bewusst so gelassen.** Der
Übergang sorgt für das Gleiten des Rahmens von Station zu Station; das kurze Nachziehen während der Leisten-Animation
endet mit 0 px Abweichung. Beim Gerätetest nach dem Deploy ansehen; stört es, Übergang verkürzen.
