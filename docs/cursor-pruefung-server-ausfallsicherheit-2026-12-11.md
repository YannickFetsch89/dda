# Cursor-Prüfung: Plan Server-Ausfallsicherheit (11.12.2026)

Grundlage: `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Entwurf), `CLAUDE.md`,
`web/deploy/website.sh`, `.github/workflows/{waechter,diagnose,deploy}.yml`,
`database/social_takt_2026-11-30.sql`, `web/package.json` / Lockfile.
Kein Code geändert außer diesem Bericht.
Abruf offizieller Quellen: 11.12.2026.

## Befunde

### 1. hoch · Plan A1 (`net._http_response`, „letzte zwei Antworten“) · Prüfungen nicht zuverlässig zuordenbar

pg_net ist asynchron: `net.http_get` / `http_post` legen nur eine Request-ID an; die Antwort erscheint später in
`net._http_response` (Spalten u. a. `id`, `status_code`, `timed_out`, `error_msg`, `created`). Standard-TTL der
Antworten: **6 Stunden** (`pg_net.ttl`); bei Timeout ist `status_code` typischerweise NULL und/oder `timed_out = true`
(Supabase Docs „pg_net: Async Networking“, README supabase/pg_net; abgerufen 11.12.2026).

Im selben Schema landen **alle** pg_net-Aufrufe des Projekts – insbesondere der alle 5 Minuten laufende Job
`social-takt` (`database/social_takt_2026-11-30.sql` Z. 24–38, Kontrolle Z. 56–59). „Die letzten zwei Zeilen aus
`net._http_response`“ können also zwei Takt-Antworten, eine Mischung oder eine noch ausstehende Prüfung sein.
Zusätzlich starten Requests erst nach Commit der Transaktion; ein zweiter Job „2 Minuten später“ reicht nicht, wenn
die Zuordnung nur über Zeitreihen-Limit ohne URL/`id` erfolgt.

**Fehlerfall:** Website ist down, aber die letzten zwei `_http_response`-Zeilen sind `social-takt` mit 200 → kein
Anstoß. Oder umgekehrt: zwei fremde Fehler → Fehlalarm-Anstoß.

**Vorschlag für den Plan (A1):** Eigene Tabelle z. B. `waechter_pruefungen (zeit, request_id, status_code, timed_out,
fehler)`:
1. Job `website-pruefen` speichert die von `net.http_get(...)` zurückgegebene **id** und die Ziel-URL.
2. Job `waechter-anstossen` join’t nur Zeilen mit dieser `request_id` (bzw. URL `…/robots.txt`) und wertet
   `status_code IS DISTINCT FROM 200 OR timed_out IS TRUE OR error_msg IS NOT NULL` aus.
3. „Zwei Fehlschläge hintereinander“ = die zwei neuesten **eigenen** Prüfreihen, nicht globale `_http_response`.
Optional im Plan festhalten: `_http_response` ist UNLOGGED (Verlust bei Crash der DB-Instanz) – deshalb eigene
persistente Prüftabelle.

### 2. hoch · Plan E3 / A1 (Token in `net.http_post`-Headers) · Token kurz in `net.http_request_queue` lesbar

Supabase KB (abgerufen 11.12.2026): Solange die Anfrage in `net.http_request_queue` steht, enthält die Zeile
**headers inklusive `Authorization`**. Jede Rolle mit Zugriff auf pg_net kann das Token lesen, bis der Worker die
Zeile löscht. `net._http_response` speichert Request-Header nicht (passt zu `social_takt_2026-11-30.sql` Z. 11–12),
aber die Queue ist das Loch. `cron.job` enthält nur den SQL-Text mit Vault-Lookup (wie beim Takt) – das ist unkritisch.
`waechter_anstoesse.antwort` darf **keine** Request-Header speichern (nur GitHub-Status, z. B. 204).

**Vorschlag:** Im Plan unter Risiken und A1 aufnehmen:
- Token nur aus `vault.decrypted_secrets` zur Laufzeit lesen (wie Takt Z. 32–37), nie als Literal im SQL.
- In `waechter_anstoesse` nur `http_status` (und ggf. gekürzte, bereinigte Fehlertext-Antwort von GitHub), nie Header.
- Nach A2/A3 im SQL-Editor prüfen, dass die Queue leer ist bzw. keine Bearer-Zeile stehen bleibt; Hinweis auf
  [Supabase KB: database roles can read request headers queued by pg_net](https://supabase.com/kb/troubleshooting/database-roles-can-read-request-headers-queued-by-pg_net-ad6357).
- Vault-Existenz-Schutz beibehalten (`WHERE EXISTS …`, analog Takt Z. 38).
- Optional: Anstoß über eine schmale Edge Function / GitHub App mit kurzlebigerem Secret – nur wenn die Queue-Exposition
  als zu hoch bewertet wird.

### 3. mittel · Plan A1 („höchstens ein Anstoß je 15 Minuten“) · Rennbedingungen nur mit Sperre in der eigenen Tabelle sicher

Zwei getrennte Cron-Jobs und parallele `workflow_dispatch` (GitHub-Zeitplan + pg_cron) können theoretisch doppelt
anstoßen. `cron.job` für denselben Jobnamen überlappt üblicherweise nicht; die **15-Minuten-Regel** muss aber atomar
gegen `waechter_anstoesse` geprüft und geschrieben werden (z. B. `INSERT … WHERE NOT EXISTS (… zeit > now() -
interval '15 minutes')` oder Advisory Lock), sonst zwei Anstöße in derselben Minute.

Concurrency: `waechter.yml` und `deploy.yml` teilen `group: website-server` mit `cancel-in-progress: false`
(`waechter.yml` Z. 12–15, `deploy.yml` Z. 8–11). Ein Anstoß während Deploy **wartet** in der Queue – kollidiert nicht
zerstörerisch, kann aber verzögern. Mehrere Wächter-Läufe hintereinander sind harmlos (`website.sh` ist idempotent,
Z. 130–160).

**Vorschlag:** Sperre explizit in A1 beschreiben; erwähnen, dass Deploy und Wächter sich über die Concurrency-Gruppe
serialisieren (kein Abbruch).

### 4. mittel · Plan B3 (Rückweg Node) · unvollständig für native Module

`website.sh` liest `~/bin/node-pfad` (Z. 27–32); Deploy schreibt dorthin `dirname "$(command -v node)"`
(`deploy.yml` Z. 254–256). Rückweg „`node-pfad` wieder auf `/usr/bin`“ startet Next ggf. mit altem Node **ohne**
Neu-Build. `sharp` (0.35.5) bringt native Bindings mit; nach Wechsel der Major-Version von Node ist ein
`npm ci` + `npm run build` unter der Ziel-Version nötig. Außerdem fehlt im Plan: Abbruchkriterium schon beim Build
(`node -v` muss `v22.` sein **vor** `npm ci`), nicht nur zur Laufzeit.

**Vorschlag B2/B3 ergänzen:**
- Vor `npm ci`: `node -v` prüfen, sonst Deploy abbrechen.
- `PATH` für die gesamte Deploy-SSH-Sitzung auf `~/node22/bin` (o. ä.) setzen, bevor `command -v node` und `npm`
  laufen (`npm` kommt mit dem Node-Paket).
- Rückweg: `node-pfad` zurücksetzen **und** erneut `npm ci` + `build` + `website.sh neustart` unter Node 20 – oder
  klar sagen „Rückweg = Hoster-Node + voller Redeploy“.
- `diagnose.yml` um `node -v`, `uname -m`, `ldd --version` ergänzen (heute nur `node-pfad`, Z. 23) – passt zu B0.

### 5. mittel · Plan E2 / Alternativen · Begründung Actions-Minuten stimmt; einfachere Variante fehlt im Plan

Begründung „immer anstoßen ≈ 2.900 min/Monat“: Wächter alle 15 Min → 96 Läufe/Tag → ≈ 2.880/Monat; GitHub rechnet
private Runner-Minuten auf volle Minuten auf. Das deckt sich mit `CLAUDE.md` (offene Grundsatzfrage Repo privat,
≈ 2.900 min/Monat). Öffentliches Repo: Standard-Linux-Runner ohne Minuten-Kosten – „nur bei Ausfall“ ist trotzdem
sinnvoll (weniger Rauschen, weniger SSH-Last).

Unter den Hosting-Grenzen (kein root, ISPConfig-Cron tot laut `waechter.yml` Z. 3–4, Jail + `jail-shim.cjs`) braucht
es **etwas Externes**, das die Schleife wieder startet, wenn Prozess und Schleife tot sind – der Selbstheilungs-Loop
in `website.sh` (Z. 88–106) hilft nur, solange die Schleife lebt. Der Vorfall bestätigt das: Herzschlag
`2026-12-11 02:59:07 … ok`, danach erst `10:56:02 … gestartet` / Log „keine Schleife aktiv“ (Diagnose-Job
149898300935 / Run 48760335407); geplanter Wächter zuletzt `schedule` um 01:58 UTC, nächster Lauf erst
`workflow_dispatch` 09:55 UTC.

Einfachere Alternativen gleicher Zuverlässigkeitsklasse (ohne GitHub-**Zeitplan**, aber weiterhin mit
`workflow_dispatch` oder SSH):
- Externer Uptime-Monitor (z. B. alle 5 Min `robots.txt`) → Webhook/`workflow_dispatch` **nur bei Down** – weniger
  SQL-Komplexität als pg_net-Zwei-Phasen, dafür Drittanbieter.
- Externer Cron nur für `workflow_dispatch` alle 15 Min – ersetzt den unzuverlässigen GitHub-Schedule, verbraucht bei
  Privat-Repo weiter Minuten.

**Vorschlag:** E2 um einen Satz ergänzen: pg_cron bleibt die „im Projekt kontrollierte“ Variante analog Social-Takt;
Uptime-Webhook als leichtere Alternative nennen, falls A1 zu aufwendig wird. Ziel „ohne GitHub-Zeitpläne“ ist mit
pg_cron+dispatch erreichbar; **ganz ohne GitHub Actions** unter Jail/kein-Cron praktisch nicht, außer der Hoster
liefert einen funktionierenden Cron oder Node-Prozess-Manager.

### 6. niedrig · Plan Abschnitt 1 / Node-Nebenbefund · im Kern belegt; Versionszeile und Diagnose-ID präzisieren

- Selbstheilungs-Schleife, Herzschlag, `node-pfad`: `website.sh` Z. 1–6, 27–48, 88–106; Deploy Z. 250–256; Wächter
  Z. 1–30; Diagnose Z. 19–29 – stimmen mit dem Plan überein.
- Ausfall-Interpretation „von außen beendet“: zwischen 14:36 (10.12.) und 10:56 (11.12.) kein
  `Website beendet (Code …)` im Log-Ausschnitt der Diagnose, dafür „keine Schleife aktiv“ – konsistent mit Kill der
  Schleife ohne `wait`-Exit-Log. „Wahrscheinlich Hoster-Wartung“ bleibt **Vermutung**.
- „~30 ausgelassene Läufe“: ~8 h Lücke bei 15-Min-Takt ≈ 32 – Größenordnung ok (API: letzter `schedule` 01:58 UTC,
  nächster Lauf `workflow_dispatch` 09:55 UTC).
- Node 20 EOL: [nodejs.org/en/about/previous-releases](https://nodejs.org/en/about/previous-releases) (Abruf 11.12.2026)
  listet v20 als **EOL** (Last updated Mar 24, 2026). Plan-Datum „seit 30.04.2026“ ist die klassische EOL-Marke –
  akzeptabel. Server nutzt `/usr/bin` (Diagnose); konkrete `v20.20.2` steht nicht in `diagnose.yml` (kein `node -v`) –
  Plan sollte „Deploy-Log 10.12.“ als Quelle behalten oder B0 um `node -v` erweitern.
- Supabase-Warnung und `engines.node >= 22` für `@supabase/*` 2.118.0: im Website-Log der Diagnose und in
  `web/package-lock.json` belegt. Next.js 16.4.6 verlangt `node >= 20.9.0` (`web/node_modules/next/package.json`
  `engines`) – Node 20 würde Next noch „erfüllen“, aber nicht die Supabase-Pakete/CI-Linie.

**Vorschlag:** In Abschnitt 1 Diagnose-Run und Wächter-Handstart-IDs trennen (Diagnose 48760335407 = Zustand nach
Neustart; Handstart Wächter 48758753429). B0: `node -v` in `diagnose.yml`.

### 7. niedrig · Plan F1 (Node 22) · richtige Wahl für dieses Repo; Node 24 ist bereits LTS

Node 22 („Jod“) ist LTS bis **30.04.2027** (nodejs.org, Abruf 11.12.2026) – Plan F1 korrekt. Lokal/CI: `CLAUDE.md`
Tech-Stack Node 22; `app.yml` `node-version: 22`. Installation als offizielles tarball nach `~/node22/` ist unter
Jail üblich; Ausführbarkeit aus Home muss B0 prüfen (Plan Risiko Z. 87 – gut).  
Hinweis: Node **24** ist laut derselben Seite bereits LTS – „Umstieg 24 erst Frühjahr 2027“ ist strategisch ok (erst
angleichen an lokal/CI), aber der Satz sollte nicht so klingen, als gäbe es 24 noch nicht.

**Vorschlag:** F1 unverändert lassen; einen Halbsatz „24 ist schon LTS, Wechsel später bewusst“ ergänzen. Home-Install:
Architektur aus B0 (`uname -m`) für den richtigen nodejs.org-Build; SHA256 gegen `SHASUMS256.txt` behalten.

### 8. niedrig · Plan A / GitHub API · Endpunkt, 204, Actions: Write, User-Agent – im Wesentlichen richtig

Laut GitHub Docs „Create a workflow dispatch event“ (Abruf 11.12.2026):
- `POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches` – Dateiname `waechter.yml` ist erlaubt.
- Body braucht `ref` (Plan: Hauptbranch) – korrekt.
- Antwort **204**, wenn `return_run_details` nicht gesetzt – korrekt.
- Fine-grained: Repository-Permission **Actions: Read and write** (Write) reicht laut offizieller Permission-Matrix für
  diesen Endpunkt; Contents: Read ist für reines Dispatch nicht vorgeschrieben.
- `Accept: application/vnd.github+json` empfohlen; `User-Agent` ist für die REST API Pflicht (GitHub „Getting started
  with the REST API“) – Plan setzt `User-Agent: dda-waechter` – gut.
- Empfohlen ergänzen: Header `X-GitHub-Api-Version` (Docs-Beispiele).

**Vorschlag:** `X-GitHub-Api-Version` in A1 aufnehmen; in A3 bei 401/403 Token-Rechte und Vault-Name prüfen.

### 9. niedrig · Plan vs. Projektregeln · weitgehend vereinbar; kleine Lücken

- SQL wiederholbar + Kontrollblock + `cron.unschedule` im Kopf: analog `social_takt_2026-11-30.sql` – A1 ok.
- Vault statt Secret in Datei: ok; Schalter-Pattern = „Job läuft nur mit Vault-Geheimnis“ (wie Takt) – im Plan nennen.
- Push = Deploy: A4/B0/B2 anerkannt – ok.
- Abnahme A: Probe-Anstoß + 24 h ohne Fehlalarm – gut; ergänzen: nach künstlichem Stopp (`website.sh stopp` nur mit
  OK) muss binnen ~10 Min ein Anstoß + erfolgreicher Wächter sichtbar sein (positiver Pfad).
- Abnahme B: eine Woche Logs – gut; ergänzen: `npm ci` ohne EBADENGINE, keine Supabase-Node-Warnung.
- Fehlend: Token-Ablaufdatum-Erinnerung (Plan Risiko Z. 85) als konkreter Handoff-Schritt; Monitoring wenn
  `waechter_anstoesse` nur noch 401 liefert.
- Teil A ändert laut Plan keinen Website-Code – korrekt; Doku-Push trotzdem Deploy – Auftraggeber warnen.

## Geprüft, ohne eigenen Befund

1. **`website.sh`-Wächterlogik** (hang → Kill Next; keine Schleife → starten) passt zum Ziel von Teil A.
2. **ISPConfig-Cron unbrauchbar** – im Workflow-Kopf dokumentiert; Plan baut darauf zu Recht nicht.
3. **Social-Takt als Vorbild** für Vault + `WHERE EXISTS` + pg_cron/pg_net – geeignete Projekt-Parallele.
4. **Ziel „≈ 10 Minuten bis Neustart“** mit Prüfung alle 5 Min + 2 Fehlschläge + Wächter-Lauf ist schlüssig, sobald
   Befund 1 behoben ist (Worst Case grob 5+5+2+Laufdauer).

## Fazit

**Plan freigabefähig: ja (mit Bedingungen)**

Bedingungen vor Freigabe / vor Umsetzung A1:
1. Zuordnung der HTTP-Prüfungen über **eigene Tabelle + request_id** (Befund 1), nicht „letzte zwei globalen
   `_http_response`-Zeilen“.
2. Token-Exposition in `net.http_request_queue` im Plan als Risiko mit Gegenmaßnahmen (Befund 2).
3. 15-Minuten-Sperre atomar gegen `waechter_anstoesse` (Befund 3).
4. Node-Rückweg und Deploy-`PATH`/`node -v` vor `npm ci` ergänzen (Befund 4).

Teil B (Node 22) und die Diagnose des Ausfalls (Abschnitt 1) sind im Kern stimmig und freigabefähig; E2-Minutenlogik
stimmt, Alternativen sollten nur erwähnt werden. Nach Einarbeiten der Bedingungen A1–A4 und B0–B3 wie geplant
umsetzen; SQL-Datei danach erneut per Cursor prüfen (Plan Abschnitt 7).
