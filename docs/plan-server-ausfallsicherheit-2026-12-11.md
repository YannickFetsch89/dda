# Plan: Ausfallsicherheit der Website (Wächter-Anstoß über pg_cron) und Node 22 auf dem Server

**Stand:** 11.12.2026 · **Status:** Entwurf, wartet auf Freigabe · Hauptsitzung

## 1. Anlass

Am 11.12.2026 war diesdas.events mehrere Stunden nicht erreichbar (erst Zeitüberschreitung auf Port 443, dann 502).
Befund aus dem Diagnose-Lauf (`diagnose.yml`, Run 48760335407):

- Next-Prozess **und** Selbstheilungs-Schleife (`web/deploy/website.sh`) wurden zwischen 02:59 und 10:56 von außen beendet –
  kein Absturz (dann stünde „Website beendet (Code …)“ im Log). Wahrscheinlich Neustart/Wartung beim Hoster.
- Der Website-Wächter (`waechter.yml`, Zeitplan alle 15 Minuten) lief in dieser Zeit **kein einziges Mal**: GitHub hat
  rund 30 geplante Läufe ausgelassen. Erst der Handstart um 10:56 hat die Website gestartet.
- Ein Server-Cron scheidet aus (wird unter ISPConfig nicht ausgeführt, siehe Kopf von `waechter.yml`).

Nebenbefund: Auf dem Server läuft **Node v20.20.2** (Deploy-Log 10.12.), lokal und in CI Node 22. Node 20 bekommt seit
30.04.2026 keine Sicherheitsupdates mehr; Supabase warnt im Website-Log, `npm ci` meldet schon ein Paket mit
`node >= 22` (EBADENGINE).

## 2. Ziel

- **Teil A:** Fällt die Website aus, startet der Wächter spätestens nach etwa 10 Minuten – unabhängig davon, ob GitHub
  geplante Läufe ausführt.
- **Teil B:** Website auf dem Server mit Node 22 (wie lokal und in CI) bauen und betreiben.

## 3. Entscheidungen (Vorschlag – Auftraggeber bestätigt oder ändert)

| Nr. | Frage | Vorschlag |
|---|---|---|
| E1 | Wer stößt den Wächter zuverlässig an? | **pg_cron in Supabase** (läuft dort bereits zuverlässig für `social-takt`) ruft über `pg_net` die GitHub-API `workflow_dispatch` für `waechter.yml` auf. Der GitHub-Zeitplan bleibt zusätzlich bestehen. |
| E2 | Immer anstoßen oder nur bei Ausfall? | **Nur bei Ausfall.** Alle 5 Minuten prüft pg_cron `https://diesdas.events/robots.txt`; nur wenn die letzten **zwei** Prüfungen kein HTTP 200 ergaben, wird der Wächter angestoßen – höchstens einmal je 15 Minuten. Grund: „immer“ hieße rund 2.900 zusätzliche Actions-Minuten im Monat (je Lauf wird mindestens 1 Minute berechnet) – egal bei öffentlichem Repo, aber teuer, falls es privat wird (offene Grundsatzfrage in CLAUDE.md). |
| E3 | Zugang für den Anstoß | **Fine-grained Personal Access Token**, nur Repo `YannickFetsch89/dda`, nur Berechtigung **Actions: Read and write**. Liegt ausschließlich im Supabase Vault (`vault.create_secret`, Name `github_waechter_token`), nie in einer Datei. Ablaufdatum im Handoff notieren. |
| E4 | Benachrichtigung | Bleibt wie bisher: Schlägt der Wächter-Lauf fehl (Website danach nicht erreichbar), schickt GitHub eine Mail. Zusätzlich protokolliert pg_cron jeden Anstoß in einer kleinen Tabelle (Zeit, Grund, Antwort von GitHub) – sichtbar im SQL-Editor, später ggf. im Admin-Cockpit. |
| F1 | Node-Version auf dem Server | **Node 22** (wie lokal und CI, alles ist darauf getestet). Node 22 bekommt Sicherheitsupdates bis 30.04.2027 – der Umstieg auf Node 24 (überall gemeinsam) kommt als eigener kleiner Plan im Frühjahr 2027. |
| F2 | Wie kommt Node 22 auf den Server (kein root)? | **Erst den Hoster fragen**, ob ISPConfig/der Managed VServer Node 22 bereitstellt. Sonst **eigene Kopie im Home-Verzeichnis**: offizielles Linux-Paket von nodejs.org (mit Prüfsumme) nach `~/node22/`, der Deploy setzt `PATH` und `~/bin/node-pfad` darauf. `website.sh` liest `node-pfad` schon heute. |

## 4. Schritte

### Teil A – Wächter-Anstoß über pg_cron

- **A0 (Auftraggeber):** Fine-grained Token anlegen (E3), im Supabase SQL-Editor einmal
  `SELECT vault.create_secret('<token>', 'github_waechter_token');` ausführen (Projekt `dqckcszxoyaxiwwcgxxk`!). Den Wert
  nie in den Chat.
- **A1 (Claude):** `database/waechter_anstoss_2026-12-11.sql`, wiederholbar, mit Kontrollblock:
  - Tabelle `public.waechter_anstoesse` (zeit, grund, http_status, antwort) mit RLS an, keine Policies (nur Service-Rolle).
  - Job `website-pruefen` (`*/5 * * * *`): `net.http_get('https://diesdas.events/robots.txt', timeout 15 s)`.
  - Job `waechter-anstossen` (`2-57/5 * * * *`, also 2 Minuten nach jeder Prüfung): liest die letzten zwei Antworten
    aus `net._http_response` (Status ≠ 200 oder Zeitüberschreitung); trifft beides zu und gab es in den letzten 15 Minuten
    keinen Anstoß → `net.http_post` an
    `https://api.github.com/repos/YannickFetsch89/dda/actions/workflows/waechter.yml/dispatches` mit Body
    `{"ref":"claude/setup-project-structure-5QNOf"}` und Kopfzeilen `Authorization: Bearer <Vault>`,
    `Accept: application/vnd.github+json`, `User-Agent: dda-waechter`; Eintrag in `waechter_anstoesse`.
  - Läuft nur, wenn das Vault-Geheimnis existiert (wie bei `social-takt`).
  - Rückgängig: `cron.unschedule` beider Jobs (steht im Kopf der Datei).
- **A2 (Auftraggeber):** SQL ausführen, Kontrollblock „ok“.
- **A3 (Claude + Auftraggeber):** Probe ohne echten Ausfall: einmal den Anstoß-Teil mit einer erzwungenen Bedingung
  (Testaufruf im SQL-Editor, Anleitung in der Datei) → neuer `workflow_dispatch`-Lauf des Wächters erscheint auf GitHub,
  Eintrag in `waechter_anstoesse` mit HTTP 204.
- **A4:** Doku: CLAUDE.md (Scheduling), Kopf von `waechter.yml` (Hinweis auf den Anstoß), Handoff.

Am Code der Website und an `waechter.yml` ändert sich in Teil A nichts außer Kommentaren; ein Deploy ist nur für die Doku nötig.

### Teil B – Node 22 auf dem Server

- **B0 (Claude, nur lesen):** `diagnose.yml` um eine Zeile ergänzen bzw. einmalig lesend ausführen: `uname -m`,
  `ldd --version`, vorhandene Node-Versionen (`ls /usr/local/bin /opt`), freier Platz/Quota, ob Programme aus dem Home
  im Jail ausführbar sind. (Workflow-Änderung = Push = Deploy, nach OK.)
- **B1 (Auftraggeber):** Kurze Anfrage an Timme, ob Node 22 bereitgestellt werden kann (Text liefert Claude).
- **B2 (Claude):** Je nach Antwort entweder nur `PATH` im Deploy anpassen oder Installation in `~/node22/` per Deploy-Schritt
  (Download von nodejs.org, SHA256-Prüfung gegen `SHASUMS256.txt`, nur wenn Version fehlt). `deploy.yml` und
  `website.sh` nutzen dann Node 22; der Deploy bricht ab, wenn `node -v` nicht mit `v22.` beginnt.
- **B3:** Deploy außerhalb der Zeiten von Social-Takt und Magazin-Job, danach Diagnose-Lauf: `node -v` = v22, keine
  Supabase-Warnung mehr im Log, Website 200, Admin und eine API-Route geprüft. Rückweg: `node-pfad` wieder auf `/usr/bin`.

## 5. Abnahme

- A: Probe-Anstoß erzeugt einen Wächter-Lauf; Tabelle zeigt den Eintrag; bei laufender Website entsteht über 24 h kein
  Anstoß (keine Fehlalarme).
- B: Server meldet v22, Website und Jobs laufen eine Woche ohne neue Fehler im Log.

## 6. Risiken

- pg_cron prüft von AWS (Supabase) aus: Ist nur die Strecke Supabase → Server gestört, gibt es einen unnötigen
  Wächter-Lauf. Harmlos – der Wächter startet nur neu, wenn die Website auch lokal auf dem Server nicht antwortet.
- Token läuft ab → Anstöße scheitern still. Gegenmittel: Eintrag mit HTTP 401 in `waechter_anstoesse`, Ablaufdatum im
  Handoff, Hinweis im Cockpit später.
- Node 22 im Jail: Falls Programme aus dem Home nicht ausführbar sind, bleibt nur der Hoster-Weg (B1).

## 7. Cursor-Prüfung

- **Planprüfung** vor der Freigabe: Prompt in Anhang A, Bericht als `docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md`.
- Nach der Umsetzung von Teil A zusätzlich Prüfung der SQL-Datei (Prompt folgt mit der Umsetzung), Schwerpunkt:
  Vault-Zugriff, Bedingung „zwei Fehlschläge“, Sperre 15 Minuten, keine Token-Ausgabe in Logs/Tabellen.

## 8. Historie

- 11.12.2026: Entwurf nach dem Ausfall am Morgen (Hauptsitzung). Auftraggeber: erst Cursor-Prüfung des Plans, dann Freigabe.

## Anhang A – Prüfauftrag für Cursor (Plan)

```text
Du prüfst einen Plan im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD). Lies zuerst CLAUDE.md (Regeln,
Hosting, Arbeitsweise) und dann docs/plan-server-ausfallsicherheit-2026-12-11.md. Ändere keinen Code und keine
Datei außer deinem Bericht.

Belege jede Aussage mit Datei und Zeile (oder mit einer offiziellen Doku-Quelle samt Abrufdatum). Prüfe vor allem:

1. Stimmt der Befund in Abschnitt 1 mit web/deploy/website.sh, .github/workflows/waechter.yml, diagnose.yml und
   deploy.yml überein (Selbstheilungs-Schleife, Herzschlag, node-pfad, Node-Version)?
2. Teil A: Ist pg_cron + pg_net in Supabase dafür geeignet? Vergleiche mit database/social_takt_2026-11-30.sql
   (Vault-Zugriff, Schutz, wenn das Geheimnis fehlt). Insbesondere:
   - Lässt sich aus net._http_response zuverlässig erkennen, welche Antwort zu welcher Prüfung gehört (pg_net arbeitet
     asynchron; Request-IDs, Zeitüberschreitung → status_code NULL/timed_out, Aufbewahrungsdauer der Antworten)?
   - Ist die Regel „zwei Fehlschläge hintereinander, höchstens ein Anstoß je 15 Minuten“ ohne Rennbedingungen umsetzbar?
   - GitHub-API workflow_dispatch: richtiger Endpunkt, nötige Kopfzeilen (User-Agent!), Antwort 204, nötige
     Berechtigung eines fine-grained Tokens (Actions: Read and write) – reicht das, oder braucht es mehr?
   - Kann das Token irgendwo sichtbar werden (net._http_request_queue, net._http_response, cron.job_run_details,
     die neue Tabelle)? Wenn ja: wie verhindern?
   - Kollidiert ein Anstoß mit dem Deploy (concurrency group website-server) oder mit laufenden Wächter-Läufen?
3. E2: Ist die Begründung (Actions-Minuten bei privatem Repo) richtig? Gibt es eine einfachere, ebenso zuverlässige
   Lösung, die ohne GitHub-Zeitpläne auskommt und unter den Hosting-Bedingungen (Managed VServer, kein root,
   ISPConfig-Cron läuft nicht, SSH-Jail mit jail-shim.cjs) machbar ist?
4. Teil B: Ist Node 22 die richtige Wahl (Lebensdauer laut nodejs.org, Next.js 16 und die Pakete in web/package.json)?
   Ist die Installation im Home-Verzeichnis im Jail realistisch, und ist der beschriebene Rückweg vollständig?
   Was muss außer deploy.yml und website.sh noch angepasst werden (z. B. node-pfad, PATH beim Build, npm-Version)?
5. Fehlen Schritte, Risiken oder Abnahmekriterien? Ist der Plan mit den Projektregeln vereinbar (Schalter, SQL
   wiederholbar mit Kontrollblock, Push = Deploy)?

Schreibe deinen Bericht nach docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md: nummerierte Befunde mit
Schwere (hoch/mittel/niedrig), Beleg und konkretem Änderungsvorschlag für den Plan, am Ende ein Fazit
„Plan freigabefähig: ja/nein (mit Bedingungen)“.
```
