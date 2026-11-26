# Cursor-Prüfung: Plan App (iOS/Android) – Runde 1 (26.11.2026)

Du bist der kritische Prüfer für einen Bauplan. Ziel ist ein Plan ohne Fehler, ohne Lücken und ohne offene Fragen. Sei gründlich und unbequem: Lieber ein Befund zu viel als einer zu wenig.

## Arbeitsweise

- **Arbeitsordner:** `C:\Claude_DDD\DD-app` (Branch `claude/plan-app`, Stand von origin). Den Ordner `C:\Claude_DDD\DD` **nicht** öffnen oder ändern.
- **Du änderst nur** `docs/plan-app-2026-11-25.md`. Kein Code, kein SQL, nichts installieren, kein Commit, kein Push.
- Regeln, Schweregrade und Protokoll stehen in **Anhang A** des Plans. Halte dich genau daran.
- **Belege:** Jede Aussage über unseren Code mit `Datei:Zeile`. Jede Aussage über Apple, Google, Capacitor, Firebase oder GitHub mit offizieller Quelle (URL + Abrufdatum). Was du nicht belegen kannst: „ungeprüft“.
- **Ergebnis:** (1) den geänderten Plan, (2) die neuen Zeilen im Protokoll „Runden“ (Runde 1, Wer = Cursor, laufende Nummer ab 1), (3) im Chat eine kurze Zusammenfassung mit allen Befunden, Schweregrad und Abschnitt – die gebe ich an Claude weiter.

## Zuerst lesen

- `docs/plan-app-2026-11-25.md` (komplett)
- `docs/konzept-personalisierung-2026-11-18.md` (Abschnitte 4, 5, 7, 8)
- `docs/plan-nutzerkonten-2026-11-16.md` (Abschnitte zu Sitzung, Cookies, Bearer, Konto-Mails, Löschen, Export)
- Code: `web/lib/konto/cookies.ts`, `konfig.ts`, `sitzung.ts`, `pruefungen.ts`, `route.ts`, `kopf-skript.ts`, `web/components/cookie-banner.tsx`, `web/components/client.tsx` (Teilen, TabBar, `DetailsVerhalten`), `web/components/rahmen.tsx`, `web/app/layout.tsx`, `web/proxy.ts`, `web/next.config.*`, `web/app/konto/bestaetigen/*`, `web/app/api/konto/*` (vor allem Export und Löschen), `web/app/datenschutz/page.tsx`, `web/app/impressum/page.tsx`, `.github/workflows/deploy.yml`, `.github/workflows/geburtstag.yml`, `pipeline/geburtstag_mails.py`, `requirements.txt`

## Was du prüfen sollst (Mindestumfang)

**A. Plan gegen unseren Code**
1. Stimmen alle Aussagen in Abschnitt 1 (Cookie-Name, Laufzeit, HttpOnly, Erneuern auf dem Server, Bearer-Unterstützung, Link-Format der Konto-Mails, GA nur nach Zustimmung, fehlende `.well-known`-Dateien)?
2. **A2 (angemeldet bleiben in der WebView):** Wird die Sitzung irgendwo im Browser per Skript (`document.cookie`, `localStorage`) geschrieben oder erneuert? Wo genau wird `ddd_sitzung` gesetzt und mit welchen Attributen (`Path`, `SameSite`, `Secure`, `Max-Age`)? Passt `Path=/api/konto` (falls so) zu einer WebView, die Seiten außerhalb von `/api/konto` lädt? Wie erkennt die Oberfläche „angemeldet“ (`ddd_konto`, `data-konto`)?
3. **A7 (App erkennen):** Lässt sich `html[data-app]` wie `data-konto` per Skript im `<head>` setzen, ohne den Seiten-Cache zu brechen? Welche Stellen müssen darauf reagieren (Cookie-Banner, GA, Teilen-Button, externe Links, Hinweise)? Gibt es Stellen, an denen der Server per User-Agent unterscheidet?
4. **Abschnitt 3 (App-Links):** Liefern `web/proxy.ts`, die Next-Konfiguration und der Deploy `/.well-known/apple-app-site-association` und `/.well-known/assetlinks.json` ohne Umleitung, ohne Rewrite, mit `application/json`? Gibt es Regeln für Pfade mit Punkt, ohne Endung oder mit Schrägstrich am Ende? Liefert `public/.well-known` in diesem Projekt wirklich aus (Deploy-Weg in `deploy.yml` prüfen)?
5. **Konto-Mails:** Funktioniert `…/konto/bestaetigen#token_hash=…` in einer WebView, die über einen App-Link geöffnet wurde (Fragment bleibt erhalten)? Was passiert, wenn die App nicht installiert ist?
6. **A6/Abschnitt 4 (Push-Tokens):** Fehlt etwas für Konto löschen (Kaskade?), Art.-15-Export, Abmelden auf dem Gerät, Abmelden überall, Wechsel des Kontos auf demselben Gerät, Token-Rotation durch FCM? Passen Origin-/CSRF-Prüfung (`pruefungen.ts`) und Route zum geplanten `POST /api/konto/push-geraet` aus der WebView?
7. **Push-Job:** Ist der Ablauf wie bei der Geburtstagsmail übertragbar (Schalter, Probelauf, Zeitzone Europe/Berlin, Doppelversand)? Welche Abfrage liefert „gemerkt + morgen + nicht abgesagt“ – gibt es die Tabellen/Spalten so (Merkliste, `abgesagt`, Datum, mehrtägige Events)?
8. **Abschnitt 5:** Ist die Annahme „Website ruft native Funktionen über `window.Capacitor` ohne eigene Bibliothek auf“ realistisch? Was braucht die Website konkret (Plugin-Aufrufe für Teilen, Browser, Push-Token)?

**B. Plan gegen Apple, Google, Capacitor, Firebase, GitHub (offizielle Quellen)**
9. **Capacitor `server.url` im Produktivbetrieb:** Was sagt die aktuelle Capacitor-Doku? Bekommen live geladene Seiten die Plugins (Bridge)? Welche Einschränkungen gibt es (`allowNavigation`, Navigation zu fremden Domains, `androidScheme`, Cookies, Service Worker)? Gibt es eine bessere Variante mit gleichem Ziel (z. B. lokale Startseite, die die Website lädt)?
10. **Apple App Review 4.2 und 4.2.2** (Minimum Functionality, Web-Wrapper): Reichen die nativen Teile aus A3? Welche Ablehnungsgründe sind für Web-Apps dokumentiert?
11. **WKWebView und Cookies / ITP:** Gilt die 7-Tage-Grenze für Skript-Cookies in WKWebView? Bleiben vom Server gesetzte HttpOnly-Cookies dauerhaft? Braucht es `WKAppBoundDomains` (App-Bound Domains), und was bedeutet das für Plugins und Service Worker?
12. **Universal Links / Android App Links:** genaue Anforderungen an `apple-app-site-association` (Format, `applinks` + `webcredentials`, Pfad-Ausschlüsse, Caching über Apples CDN) und `assetlinks.json` (SHA-256 des Play-App-Signing-Schlüssels **und** des Upload-Schlüssels?). Wie leitet Capacitor (`@capacitor/app`, `appUrlOpen`) den Link in die WebView?
13. **Push:** Liefert `@capacitor-firebase/messaging` auf iOS ein FCM-Token (statt APNs-Token)? Was braucht iOS (APNs-Schlüssel `.p8`, Capabilities, Background Modes)? Android 13+ Laufzeit-Berechtigung `POST_NOTIFICATIONS`? FCM HTTP v1: Authentifizierung mit Dienstkonto – geht das ohne `google-auth` mit den vorhandenen Python-Bibliotheken?
14. **ATT / Tracking:** Ist die Begründung in A8 nach Apples Definition von „Tracking“ haltbar (kein GA, keine Werbe-SDKs, Partnerlinks im In-App-Browser)? Was muss in die App-Datenschutzangaben (Apple „App Privacy“, Google „Data safety“)?
15. **Store-Pflichten:** Konto löschen in der App (Apple 5.1.1(v)), „Mit Apple anmelden“ nicht nötig (4.8)? Google: Löschung auch per Web-Link angeben? Google-Play-Regel 12 Tester / 14 Tage – gilt sie für Organisationskonten nicht?
16. **Altersfreigabe:** Aktuelle Stufen bei Apple (neues System) und IARC bei Google; ist „Apple 13+ / USK 12“ für unsere Inhalte (Bars, Nachtleben, Alkohol-Hinweise, Dating-Kategorie, sensible Events) plausibel?
17. **Build ohne Mac:** Sind macOS-Runner für öffentliche Repositories kostenlos (aktuelle GitHub-Doku)? Signierung mit `.p12` + Profil + App-Store-Connect-API-Schlüssel in Secrets: vollständig? Android: Upload-Keystore, Play App Signing, Dienstkonto – vollständig? Was muss einmalig in Xcode/auf einem Mac passieren (z. B. erste App-Anlage, Capabilities), und geht das ohne Mac?
18. **Screenshots:** Pflichtgrößen bei Apple (aktuell) und Google; dürfen es gerenderte Website-Ansichten sein?

**C. Vollständigkeit und Widersprüche**
19. Widersprüche zum Personalisierungs-Konzept (Abschnitt 7 nannte „Anmeldung mit Bearer-Token“ und „Merkliste offline“; der Plan weicht bewusst ab – ist die Abweichung begründet und vollständig?).
20. Fehlende Schritte, Abnahmekriterien je Schritt (messbar), Rückweg je Schritt (was, wenn Apple ablehnt; App abschalten ohne Store-Release?), fehlende Tests.
21. Fehlende Anwaltsfragen oder Angaben für Datenschutzerklärung und Impressum.
22. Alles, was ein Fremder beim Bauen nicht eindeutig umsetzen könnte.

Arbeite die Punkte in dieser Reihenfolge ab, ändere den Plan direkt und trage jeden Befund ins Protokoll ein.
