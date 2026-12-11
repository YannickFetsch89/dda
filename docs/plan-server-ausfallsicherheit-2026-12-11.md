# Plan: Ausfallsicherheit der Website (Wächter-Anstoß über pg_cron) und Node 22 auf dem Server

**Stand:** 11.12.2026 · **Status:** Entwurf nach Cursor-Prüfung und Nachprüfung (Befunde eingearbeitet, Anhang B), wartet auf Freigabe ·
Hauptsitzung

## 1. Anlass

Am 11.12.2026 war diesdas.events mehrere Stunden nicht erreichbar (erst Zeitüberschreitung auf Port 443, dann 502).
Befund:

- Diagnose-Lauf `diagnose.yml` (Run 48760335407, Zustand **nach** dem Neustart): Next-Prozess **und**
  Selbstheilungs-Schleife (`web/deploy/website.sh`) wurden zwischen 02:59 und 10:56 von außen beendet – kein Absturz
  (dann stünde „Website beendet (Code …)“ im Log), stattdessen „Wächter: keine Schleife aktiv – starte“.
  Ursache **vermutlich** Neustart/Wartung beim Hoster (nicht bestätigt).
- Der Website-Wächter (`waechter.yml`, Zeitplan alle 15 Minuten) lief in dieser Zeit **kein einziges Mal**: letzter
  geplanter Lauf 01:58 UTC, danach rund 30 ausgelassene Läufe. Erst der Handstart (Run 48758753429, 09:55 UTC) hat die
  Website gestartet.
- Ein Server-Cron scheidet aus (wird unter ISPConfig nicht ausgeführt, Kopf von `waechter.yml`). Die Schleife in
  `website.sh` heilt nur Abstürze, solange sie selbst lebt – sind Prozess **und** Schleife weg, braucht es einen Anstoß
  von außen.

Nebenbefund: Auf dem Server läuft **Node v20.20.2** (Deploy-Log 10.12.), lokal und in CI Node 22. Node 20 ist laut
nodejs.org EOL (Sicherheitsupdates bis 30.04.2026); Supabase warnt im Website-Log, `npm ci` meldet für die
`@supabase/*`-Pakete `node >= 22` (EBADENGINE). Next.js 16 selbst verlangt nur `>= 20.9`.

## 2. Ziel

- **Teil A:** Fällt die Website aus, startet der Wächter spätestens nach etwa 15 Minuten (Prüfung alle 5 Minuten, zwei
  Fehlschläge, dann Wächter-Lauf) – unabhängig davon, ob GitHub geplante Läufe ausführt.
- **Teil B:** Website auf dem Server mit Node 22 (wie lokal und in CI) bauen und betreiben.

## 3. Entscheidungen (Vorschlag – Auftraggeber bestätigt oder ändert)

| Nr. | Frage | Vorschlag |
|---|---|---|
| E1 | Wer stößt den Wächter zuverlässig an? | **pg_cron in Supabase** (läuft dort bereits zuverlässig für `social-takt`) ruft über `pg_net` die GitHub-API `workflow_dispatch` für `waechter.yml` auf. Der GitHub-Zeitplan bleibt zusätzlich bestehen. Ganz ohne GitHub Actions geht es unter den Hosting-Grenzen nicht (kein root, kein Cron, Jail) – der Neustart braucht den SSH-Zugang des Wächters. |
| E2 | Immer anstoßen oder nur bei Ausfall? | **Nur bei Ausfall.** pg_cron prüft alle 5 Minuten `https://diesdas.events/robots.txt` und merkt sich jede Prüfung in einer **eigenen Tabelle** (Anfrage-ID); nur wenn die zwei neuesten eigenen Prüfungen kein HTTP 200 ergaben, wird der Wächter angestoßen – höchstens einmal je 15 Minuten. Grund: „immer“ hieße rund 2.900 zusätzliche Actions-Minuten im Monat (96 Läufe/Tag, je Lauf mindestens 1 Minute berechnet) – bei öffentlichem Repo kostenlos, bei privatem nicht (offene Grundsatzfrage in CLAUDE.md); außerdem weniger SSH-Last. Leichtere Alternative, falls A1 zu aufwendig wird: externer Uptime-Dienst, der nur bei Ausfall per Webhook `workflow_dispatch` auslöst (dann Drittanbieter mit Token). |
| E3 | Zugang für den Anstoß | **Fine-grained Personal Access Token**, nur Repo `YannickFetsch89/dda`, nur Berechtigung **Actions: Read and write**. Liegt ausschließlich im Supabase Vault (`vault.create_secret`, Name `github_waechter_token`), wird nur zur Laufzeit aus `vault.decrypted_secrets` gelesen, nie als Text im SQL. Ablaufdatum im Handoff notieren. Bekannte Grenze: Solange eine Anfrage in `net.http_request_queue` wartet (Sekunden), stehen ihre Kopfzeilen dort lesbar für Datenbank-Rollen mit Zugriff auf pg_net – dasselbe gilt heute schon für den Takt-Schlüssel. Deshalb Token so eng wie möglich (nur Actions dieses Repos), siehe Risiken. |
| E4 | Benachrichtigung | Bleibt wie bisher: Schlägt der Wächter-Lauf fehl (Website danach nicht erreichbar), schickt GitHub eine Mail. Zusätzlich protokolliert pg_cron jeden Anstoß in `waechter_anstoesse` (Zeit, Grund, nur GitHub-Status – nie Kopfzeilen) – sichtbar im SQL-Editor, später ggf. im Admin-Cockpit (eigener Schritt). |
| F1 | Node-Version auf dem Server | **Node 22** (wie lokal und CI, alles ist darauf getestet). LTS mit Sicherheitsupdates bis 30.04.2027. Node 24 ist bereits LTS; der gemeinsame Wechsel (Server, CI, lokal) auf 24 kommt bewusst später als eigener kleiner Plan im Frühjahr 2027. |
| F2 | Wie kommt Node 22 auf den Server (kein root)? | **Erst den Hoster fragen**, ob der Managed VServer Node 22 bereitstellt. Sonst **eigene Kopie im Home-Verzeichnis**: offizielles Linux-Paket von nodejs.org passend zur Architektur (B0), Prüfsumme gegen `SHASUMS256.txt`, nach `~/node22/`. Der Deploy setzt `PATH` für die ganze SSH-Sitzung darauf (Build, `npm ci`, `node-pfad`). |

## 4. Schritte

### Teil A – Wächter-Anstoß über pg_cron

- **A0 (Auftraggeber):** Fine-grained Token anlegen (E3), Ablaufdatum notieren, im Supabase SQL-Editor einmal
  `SELECT vault.create_secret('<token>', 'github_waechter_token');` ausführen (Projekt `dqckcszxoyaxiwwcgxxk`!).
  Den Wert nie in den Chat.
- **A1 (Claude):** `database/waechter_anstoss_2026-12-11.sql`, wiederholbar, mit Kontrollblock und Rückweg im Kopf
  (`cron.unschedule` beider Jobs):
  - Tabelle `public.waechter_pruefungen` (zeit, request_id, status_code, timed_out, fehler) und
    `public.waechter_anstoesse` (zeit, grund, request_id, http_status, meldung – höchstens 300 Zeichen aus der
    GitHub-Antwort, nie Kopfzeilen) – beide mit RLS an, keine Policies (nur
    Service-Rolle), beide persistent (die pg_net-Antworttabelle ist UNLOGGED und wird nach 6 Stunden geleert).
  - Job `website-pruefen` (`*/5 * * * *`): `net.http_get('https://diesdas.events/robots.txt', Zeitlimit 15 s)`, die
    zurückgegebene **request_id** wird in `waechter_pruefungen` gespeichert. Im selben Lauf werden Ergebnisse
    früherer eigener Prüfungen aus `net._http_response` **nur über ihre request_id** nachgetragen (status_code,
    timed_out, error_msg). Fremde Antworten (z. B. `social-takt`) werden nie gelesen. Einträge älter als 7 Tage löschen.
  - **Prüfung ohne Antwort zählt als Fehlschlag:** Eigene Prüfungen, die nach **2 Minuten** noch kein Ergebnis haben
    (pg_net-Worker hängt, Antwort verloren), werden beim Nachtragen als Fehlschlag markiert
    (`timed_out = true`, `fehler = 'keine Antwort'`). So gibt es keine „offenen“ Prüfungen, hinter denen ein Ausfall
    verschwinden könnte; die gerade erst abgeschickte Prüfung (jünger als 2 Minuten) bleibt dabei außen vor.
  - Job `waechter-anstossen` (`2-57/5 * * * *`, 2 Minuten nach jeder Prüfung): trägt ebenfalls offene Ergebnisse nach
    (inkl. „keine Antwort“), nimmt dann die **zwei neuesten eigenen Prüfungen, die älter als 2 Minuten sind**; sind beide
    fehlgeschlagen (`status_code IS DISTINCT FROM 200 OR timed_out OR fehler IS NOT NULL`), gilt **verbindlich diese
    Reihenfolge**: (1) `pg_try_advisory_xact_lock` – bekommt der Lauf die Sperre nicht, endet er; (2)
    `INSERT INTO waechter_anstoesse … WHERE NOT EXISTS (Anstoß in den letzten 15 Minuten) RETURNING …`; (3) nur wenn
    der INSERT eine Zeile geliefert hat: `net.http_post` an
    `https://api.github.com/repos/YannickFetsch89/dda/actions/workflows/waechter.yml/dispatches`, Body
    `{"ref":"claude/setup-project-structure-5QNOf"}`, Kopfzeilen `Authorization: Bearer <aus Vault>`,
    `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `User-Agent: dda-waechter`; die
    request_id kommt in den Anstoß-Eintrag, der GitHub-Status (erwartet 204) wird beim nächsten Lauf nachgetragen.
    In `waechter_anstoesse` stehen nie Kopfzeilen, nur Status und `meldung`. Das SQL gibt das Token nirgends aus
    (kein `RAISE`/`NOTICE`, kein Rückgabewert mit Kopfzeilen – `cron.job_run_details` sieht nur die request_id).
  - **Schalter nur für den Anstoß:** Die Prüfung (`website-pruefen`, nur GET, kein Geheimnis) läuft **immer** und
    protokolliert auch vor A0 und nach Ablauf des Tokens. Nur `waechter-anstossen` bzw. der `http_post` ist an
    `WHERE EXISTS (… github_waechter_token …)` gebunden (wie beim Takt). Fehlt das Token, wird kein Anstoß eingetragen;
    ein abgelaufenes Token zeigt sich als 401 in `waechter_anstoesse`.
- **A2 (Auftraggeber):** SQL ausführen, Kontrollblock „ok“.
- **A3 (Claude + Auftraggeber), Probe:**
  1. Negativ: 24 h laufen lassen – `waechter_pruefungen` voller HTTP 200, kein Anstoß.
  2. Anstoß-Pfad ohne Ausfall: Testaufruf im SQL-Editor (in der Datei beschrieben), der den Anstoß einmal erzwingt →
     neuer `workflow_dispatch`-Lauf des Wächters auf GitHub, Eintrag mit HTTP 204. Bei 401/403: Token-Rechte und
     Vault-Name prüfen.
  3. Positiv mit echtem Ausfall (nur mit ausdrücklichem OK, außerhalb der Hauptzeiten): `website.sh stopp` über
     einen Handlauf → binnen etwa 15 Minuten Anstoß und erfolgreicher Wächter-Lauf.
  4. Danach im SQL-Editor: `net.http_request_queue` ist leer (keine stehengebliebene Anfrage mit Token).
- **A4:** Doku: CLAUDE.md (Scheduling), Kopf von `waechter.yml` (Hinweis auf den Anstoß), Handoff mit Ablaufdatum des
  Tokens. Hinweis: Auch ein reiner Doku-Push ist ein Deploy (Website startet kurz neu).

Wächter und Deploy teilen sich die Concurrency-Gruppe `website-server` (`cancel-in-progress: false`): Ein Anstoß während
eines Deploys wartet, bis der Deploy fertig ist – kein Abbruch, kein Konflikt. Mehrere Wächter-Läufe hintereinander sind
harmlos (`website.sh` startet nur, wenn nichts läuft).

### Teil B – Node 22 auf dem Server

- **B0 (Claude, nur lesen; Workflow-Änderung = Push = Deploy, nach OK):** `diagnose.yml` um `node -v`, `npm -v`,
  `uname -m`, `ldd --version`, vorhandene Node-Versionen (`ls /usr/local/bin /opt`), freien Platz/Quota und einen Test,
  ob Programme aus dem Home im Jail ausführbar sind, ergänzen; einmal ausführen.
- **B1 (Auftraggeber):** Kurze Anfrage an Timme, ob Node 22 bereitgestellt werden kann (Text liefert Claude).
- **B2 (Claude):** Je nach Antwort entweder nur `PATH` im Deploy auf den Hoster-Pfad oder Installation nach `~/node22/`
  per Deploy-Schritt (Download von nodejs.org für die Architektur aus B0, SHA256 gegen `SHASUMS256.txt`, nur wenn die
  Version fehlt). In `deploy.yml` gilt dann für die ganze SSH-Sitzung `PATH=<node22>/bin:$PATH`, und zwar **vor** dem
  bestehenden PATH-Teil für `uv`/Python, damit `node` und `npm` aus demselben Node-22-Baum kommen (nie `/usr/bin/npm`
  mit Node 22 gemischt; geprüft wird `npm -v` mit); **vor** `npm ci` bricht
  der Deploy ab, wenn `node -v` nicht mit `v22.` beginnt. `node-pfad` (für `website.sh`) zeigt danach auf Node 22.
  Weil sich die Node-Hauptversion ändert, laufen `npm ci` und `npm run build` neu unter Node 22 (native Module wie
  `sharp` werden dabei passend gebaut).
- **B3:** Deploy außerhalb der Zeiten von Social-Takt-Spitzen und Magazin-Job, danach Diagnose: `node -v` = v22,
  `npm ci` ohne EBADENGINE, keine Supabase-Node-Warnung im Log, Website 200, Admin und eine API-Route geprüft.
  **Rückweg:** `PATH`/`node-pfad` wieder auf `/usr/bin` **und** voller Redeploy (`npm ci`, `npm run build`,
  `website.sh neustart`) unter Node 20 – also ein Revert-Commit von B2 und Push.

## 5. Abnahme

- A: Negativ-Probe (24 h ohne Anstoß), Anstoß-Probe (Lauf auf GitHub, HTTP 204), Positiv-Probe nach künstlichem Stopp
  (Neustart binnen etwa 15 Minuten), Queue leer. In der SQL-Probe zusätzlich: eine künstlich „offene“ Prüfung ohne
  Antwort (älter als 2 Minuten) wird als Fehlschlag gewertet; die Prüfung läuft auch ohne Token im Vault.
- B: Server meldet v22, `npm ci` ohne EBADENGINE, keine Supabase-Node-Warnung; Website und Jobs laufen eine Woche ohne
  neue Fehler im Log.

## 6. Risiken

- **Token kurz in `net.http_request_queue` lesbar** (Supabase-Hinweis: Datenbank-Rollen können wartende Kopfzeilen von
  pg_net lesen). Gegenmittel: Token nur mit „Actions: Read and write“ für dieses eine Repo (schlimmstenfalls kann damit
  jemand Workflows starten – keine Code- oder Secret-Rechte); Anstöße selten (nur bei Ausfall); nie in eigene Tabellen
  schreiben; Queue-Kontrolle in A3. Gilt heute schon für den Takt-Schlüssel. Wird das als zu hoch bewertet: Anstoß
  über eine Supabase Edge Function, die das Token selbst hält (eigener Folgeschritt).
- pg_cron prüft von AWS (Supabase) aus: Ist nur die Strecke Supabase → Server gestört, gibt es einen unnötigen
  Wächter-Lauf. Harmlos – der Wächter startet nur neu, wenn die Website auch lokal auf dem Server nicht antwortet.
- pg_net-Worker hängt → Prüfungen bekommen keine Antwort. Gegenmittel: nach 2 Minuten als Fehlschlag gewertet (A1);
  hängt der Worker, kann allerdings auch der Anstoß (`http_post`) nicht rausgehen – dann bleibt der GitHub-Zeitplan.
- Token läuft ab → Anstöße scheitern still. Gegenmittel: Eintrag mit HTTP 401 in `waechter_anstoesse`, Ablaufdatum im
  Handoff, später Hinweis im Cockpit, wenn der letzte Anstoß 401/403 ergab.
- Supabase selbst fällt aus → kein Anstoß; dann bleibt nur der GitHub-Zeitplan (wie heute).
- Node 22 im Jail: Falls Programme aus dem Home nicht ausführbar sind, bleibt nur der Hoster-Weg (B1).

## 7. Cursor-Prüfung

- **Planprüfung** 11.12.2026: `docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md` – „freigabefähig: ja (mit
  Bedingungen)“; alle Befunde eingearbeitet (Anhang B).
- **Nachprüfung** 11.12.2026: `docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md` – „freigabefähig: ja
  (mit Bedingungen)“; Befunde N1–N6 eingearbeitet (Anhang B, zweite Tabelle).
- Nach der Umsetzung von Teil A: Prüfung der SQL-Datei (Prompt folgt mit der Umsetzung), Schwerpunkt: Zuordnung über
  request_id, Prüfungen ohne Antwort nach 2 Minuten, Lock-Reihenfolge, Vault-Zugriff, keine Token-Ausgabe in
  Tabellen/Logs.

## 8. Historie

- 11.12.2026: Entwurf nach dem Ausfall am Morgen (Hauptsitzung). Auftraggeber: erst Cursor-Prüfung des Plans, dann Freigabe.
- 11.12.2026: Cursor-Befunde 1–9 eingearbeitet (Anhang B): eigene Prüftabelle mit request_id, atomare 15-Minuten-Sperre,
  Token-Risiko in der pg_net-Queue, Node-Rückweg mit Redeploy, `node -v` vor `npm ci`, Abnahme mit Positiv-Probe.
- 11.12.2026: Cursor-Nachprüfung N1–N6 eingearbeitet: Prüfung ohne Antwort nach 2 Minuten = Fehlschlag, Prüfung
  unabhängig vom Token, Lock-Reihenfolge verbindlich, Spalte `meldung`, PATH-Reihenfolge Node vor `uv`.

## Anhang B – Cursor-Befunde und Umgang

| Nr. | Schwere | Befund (kurz) | Umgang |
|---|---|---|---|
| 1 | hoch | „Letzte zwei Antworten“ aus `net._http_response` mischen sich mit `social-takt` | angenommen (geprüft: Takt nutzt pg_net alle 5 Min, `social_takt_2026-11-30.sql` Z. 24–38) → eigene Tabelle `waechter_pruefungen` mit request_id (A1) |
| 2 | hoch | Token steht kurz in `net.http_request_queue` | angenommen → E3, A1 (nur Status speichern), A3.4, Risiken; gilt heute schon für den Takt-Schlüssel |
| 3 | mittel | 15-Minuten-Sperre nicht atomar | angenommen → `INSERT … WHERE NOT EXISTS` + Advisory-Lock (A1); Concurrency mit Deploy beschrieben |
| 4 | mittel | Node-Rückweg ohne Neu-Build; `node -v` erst zur Laufzeit | angenommen (geprüft: `sharp` 0.35.5 in `web/package.json`) → B2/B3 |
| 5 | mittel | Alternative Uptime-Webhook nicht genannt | angenommen → E1/E2 ergänzt |
| 6 | niedrig | Run-IDs von Diagnose und Handstart trennen | angenommen → Abschnitt 1 |
| 7 | niedrig | Node 24 ist schon LTS | angenommen → F1 |
| 8 | niedrig | Kopfzeile `X-GitHub-Api-Version` | angenommen → A1, 401/403-Hinweis in A3 |
| 9 | niedrig | Schalter, Positiv-Probe, Abnahme B, Token-Ablauf, Doku-Push = Deploy | angenommen → A1, A3, A4, Abnahme, Risiken |

Nachprüfung (`docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md`):

| Nr. | Schwere | Befund (kurz) | Umgang |
|---|---|---|---|
| N1 | mittel | Prüfungen ohne Antwort (Worker hängt) verdecken einen Ausfall | angenommen → nach 2 Minuten als Fehlschlag (A1, Abnahme, Risiken) |
| N2 | mittel | Prüfung an Vault-Token gekoppelt → vor A0/nach Ablauf blind | angenommen → nur der Anstoß braucht das Token (A1) |
| N3 | niedrig | Reihenfolge Lock → INSERT → `http_post` verbindlich machen | angenommen → A1 |
| N4 | niedrig | Spalte für GitHub-Meldung fehlt | angenommen → Spalte `meldung` (A1), kein Token in `RAISE`/Rückgabe |
| N5 | niedrig | PATH: Node 22 vor `uv`, `node` und `npm` aus demselben Baum | angenommen → B2 |
| N6 | niedrig | „etwa 15 Minuten“ nur mit N1 haltbar | erledigt durch N1 |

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

## Anhang C – Nachprüfung für Cursor (überarbeiteter Plan)

```text
Du prüfst die Überarbeitung eines Plans im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD). Lies CLAUDE.md,
dann docs/plan-server-ausfallsicherheit-2026-12-11.md (überarbeitet) und deinen eigenen Bericht
docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md. Ändere nichts außer deinem Nachprüfungsbericht.

1. Gehe Anhang B des Plans durch: Ist jeder deiner Befunde 1–9 wirklich und vollständig umgesetzt (Abschnitt und
   Zeile im Plan nennen)? Wo nur teilweise, sag genau was fehlt.
2. Prüfe die neue Logik in A1 kritisch, als würdest du die SQL-Datei schreiben müssen:
   - Zuordnung über request_id: Wann steht die Antwort in net._http_response, und funktioniert das Nachtragen
     „im selben Lauf bzw. 2 Minuten später“ zuverlässig (Commit-Zeitpunkt, Zeitlimit 15 s, TTL 6 h)?
   - „Zwei neueste eigene Prüfungen mit Ergebnis“: Was passiert, wenn eine Prüfung nie eine Antwort bekommt
     (z. B. pg_net-Worker hängt)? Wird ein Ausfall dann übersehen oder falsch erkannt? Vorschlag, wie man eine
     Prüfung ohne Ergebnis nach z. B. 2 Minuten als Fehlschlag wertet.
   - Atomare Sperre: Reicht INSERT … WHERE NOT EXISTS zusammen mit pg_try_advisory_xact_lock, oder gibt es eine
     einfachere sichere Form (z. B. eindeutiger Index auf einen Zeit-Slot)?
   - Werden Token oder Kopfzeilen irgendwo dauerhaft gespeichert (eigene Tabellen, cron.job_run_details)?
   - Ist „Prüfungen laufen erst mit Token im Vault“ sinnvoll, oder sollte die Prüfung schon vorher protokollieren?
3. Teil B: Sind B2/B3 jetzt vollständig (PATH für die ganze SSH-Sitzung, node -v vor npm ci, Rückweg mit
   Redeploy, sharp)? Fehlt etwas in deploy.yml oder website.sh, das der Plan nennen müsste?
4. Neue Widersprüche oder Fehler durch die Überarbeitung (Ziele, Abnahme, Risiken, Zeitangaben „etwa 15 Minuten“)?

Schreibe den Bericht nach docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md: nummerierte Befunde mit
Schwere (hoch/mittel/niedrig), Beleg und Änderungsvorschlag, am Ende „Plan freigabefähig: ja/nein (mit Bedingungen)“.
```
