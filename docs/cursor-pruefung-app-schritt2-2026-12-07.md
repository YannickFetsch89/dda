# Cursor-Prüfung: App, Schritt 2 – Website (07.12.2026)

Ordner `C:\Claude_DDD\DD-app` (Branch `claude/plan-app`, mit `origin/claude/setup-project-structure-5QNOf` zusammengeführt). Plan: `docs/plan-app-2026-11-25.md`, Schritt 2. Geprüft wird die **Website-Änderung**, bevor sie live geht.

**Arbeitsweise:** Nichts ändern, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Befunde im Chat mit `Datei:Zeile` und Beleg (Quellcode, offizielle Doku mit Abrufdatum). Ohne Beleg gilt ein Befund als nicht geprüft.

**Was gebaut ist** (Diff gegen `origin/claude/setup-project-structure-5QNOf`, nur `web/`, `.github/workflows/deploy.yml`, Plan):
- `web/lib/app-kopf-skript.ts`: Kopf-Skript setzt `html[data-app="ios|android"]` nur beim User-Agent-Zusatz `DiesDasApp/<version> (ios|android)` und ergänzt dann `viewport-fit=cover` im Viewport-Tag. Eingebunden in `web/app/layout.tsx`.
- `web/lib/app.ts` und `web/components/app-bruecke.tsx`: Brücke zu `window.Capacitor.Plugins` (von der Hülle eingesetzt, keine Pakete in `web/`): Klick-Abfang (fremder Host → `AppLauncher.openUrl`, eigener Host mit `target` → `location.assign`, `data-app-extern` erzwingt Systembrowser), `window.open`-Ersatz, `appUrlOpen` und `getLaunchUrl` einmal je App-Start (`sessionStorage`), Android-Zurück (`canGoBack`, sonst Startseite, dort `exitApp`), Teilen über `Share`.
- `web/components/cookie-banner.tsx`: in der App kein Banner, nie GA.
- `web/components/client.tsx`: `TeilenLeiste` und `TeilenButton` nutzen in der App das Teilen-Menü.
- `web/components/konto-bereich.tsx`: in der App Hinweis statt Download der Auskunft, Button öffnet die Website im Systembrowser.
- `web/app/globals.css` (Ende): Regeln nur unter `html[data-app]`: Navy-Streifen hinter der Statusleiste, `body` rückt um `env(safe-area-inset-top)`, klebende Leisten `top`, `.nur-app`/`.nur-browser`, Pausenseite.
- `APP_PAUSE`: `deploy.yml` schreibt 1/0 nach `web/.env.local`, `layout.tsx` rendert `AppPause` nur bei `1`, sichtbar nur in der App.
- `web/public/.well-known/apple-app-site-association` (Team-ID `V6M28722LB`, Ausschlüsse, dann `*`) und `assetlinks.json` (`[]` bis Schritt 3), `Content-Type: application/json` in `web/next.config.ts`.
- `web/tests/app.test.ts` (10 Tests).
- Bewusst **nicht** in Schritt 2: der Satz „Nutzt du die App? …“ auf der Bestätigen-Seite (kommt mit Schritt 7, siehe Plan Abschnitt 3 Punkt 2).

## Aufgabe

1. **Browser unverändert?** Der wichtigste Punkt: Ändert irgendeine Änderung etwas für Besucher im normalen Browser (Darstellung, Cookie-Banner, GA, Teilen, Links, Caching, `Vary`, Hydration-Warnungen, Layout-Verschiebung)? `.nur-app`/`.nur-browser` und alle CSS-Regeln prüfen. Bleibt die gecachte HTML-Seite für alle gleich (kein Lesen des User-Agents auf dem Server)?
2. **Kopf-Skript:** Regex gegen die Werte in `app/capacitor.config.json`; Verhalten, wenn das Viewport-Tag erst nach dem Skript im `<head>` steht; Wirkung einer nachträglichen Änderung des Viewport-Tags in WKWebView und Android WebView (Quelle).
3. **Brücke:** Gibt es `window.Capacitor.Plugins.<Name>` in einer per `server.url` geladenen Seite auf iOS und Android wirklich (Quellcode `app/node_modules/@capacitor/android/.../JSExport.java`, `@capacitor/ios` entsprechend)? Stimmen Methodennamen und Rückgaben (`AppLauncher.openUrl({url})`, `Share.share({title,url,dialogTitle})`, `App.getLaunchUrl()` → `{url}`, `appUrlOpen` → `{url}`, `backButton` → `{canGoBack}`, `App.exitApp()`)? Läuft der Klick-Abfang vor Next.js `Link`? Schleifen oder Doppelsprünge beim Kaltstart über App-Link?
4. **AASA und assetlinks:** Muster-Syntax der `components` (`*`, `?`, Reihenfolge, `exclude`, `comment` erlaubt?), Ausschlüsse gegen Plan Abschnitt 3 Punkt 2 und 4, Kopfzeilen; liefert `next start` die Datei ohne Endung aus `public/.well-known/` aus, und greift `proxy.ts` nicht ein (`matcher`)?
5. **Sichere Ränder:** Reichen die Regeln für alle oben klebenden oder festen Elemente der Website (`git grep -n "position: fixed\|position: sticky" web/app/globals.css`)? Fehlt eins, das in der App unter die Statusleiste rutscht?
6. **APP_PAUSE in `deploy.yml`:** Shell korrekt (`eval`, `tr`, `printf`), Variable in `envs`, kein Wert im Log außer 0/1?
7. **Tests:** Decken sie die Abnahme 2 und die Tests aus Plan Abschnitt 6 („Kopf-Skript setzt data-app nur bei dem User-Agent-Zusatz …“) ab? Was fehlt?

Befunde nummeriert, mit Schweregrad (kritisch, mittel, gering), Datei:Zeile, Beleg und Vorschlag. Am Ende ausdrücklich: „keine kritischen und keine mittleren Befunde“, wenn das so ist.
