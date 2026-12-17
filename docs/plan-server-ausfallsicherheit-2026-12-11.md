# Plan: Ausfallsicherheit der Website (Wächter-Anstoß über pg_cron) und Node 22 auf dem Server

**Stand:** 11.12.2026 · **Status:** Teil A live und abgenommen (12.12.2026) · Teil B live seit 12.12.2026 (Node 22.24.0); Abnahme B über eine Woche läuft ·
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

- **Teil A:** Fällt die Website aus, läuft der Wächter in der Regel **12–17 Minuten** nach Ausfallbeginn – unabhängig
  davon, ob GitHub geplante Läufe ausführt. Rechnung (schlechtester Fall): Ausfall direkt nach einer Prüfung um :00 →
  Fehlschläge um :05 und :10 → Anstoß um :12 → Wächter-Lauf startet meist binnen 1–2 Minuten und braucht etwa
  1 Minute.
- **Teil B:** Website auf dem Server mit Node 22 (wie lokal und in CI) bauen und betreiben, mit festgelegtem Weg für
  Sicherheitsupdates.
- **Reihenfolge:** Erst Teil A vollständig (inkl. Abnahme), dann Teil B – so bewacht der neue Anstoß schon den
  Node-Wechsel.

## 3. Entscheidungen (Vorschlag – Auftraggeber bestätigt oder ändert)

| Nr. | Frage | Vorschlag |
|---|---|---|
| E1 | Wer stößt den Wächter zuverlässig an? | **pg_cron in Supabase** (läuft dort bereits zuverlässig für `social-takt`) ruft über `pg_net` die GitHub-API `workflow_dispatch` für `waechter.yml` auf. Der GitHub-Zeitplan des Wächters bleibt unverändert zusätzlich bestehen. Ganz ohne GitHub Actions geht es unter den Hosting-Grenzen nicht (kein root, kein Cron, Jail) – der Neustart braucht den SSH-Zugang des Wächters. |
| E2 | Immer anstoßen oder nur bei Ausfall? | **Nur bei Ausfall.** pg_cron prüft alle 5 Minuten `https://diesdas.events/robots.txt` (dieselbe Adresse, die der Wächter selbst von außen prüft; sie wird von Next über nginx ausgeliefert – `web/app/robots.ts`) und merkt sich jede Prüfung in einer **eigenen Tabelle** (Anfrage-ID). Sind die zwei neuesten **abgeschlossenen** Prüfungen fehlgeschlagen, wird angestoßen – höchstens einmal je 15 Minuten. Grund: „immer“ hieße rund 2.900 zusätzliche Actions-Minuten im Monat – bei öffentlichem Repo kostenlos, bei privatem nicht (offene Grundsatzfrage in CLAUDE.md); außerdem weniger SSH-Last. Dass Supabase die Website erreicht, ist belegt: `social-takt` ruft sie seit 30.11. alle 5 Minuten per pg_net auf. Alternative, falls A1 scheitert: externer Uptime-Dienst mit Webhook (Drittanbieter mit Token). |
| E3 | Zugang für den Anstoß | **Fine-grained Personal Access Token**: Resource owner `YannickFetsch89`, „Only select repositories“ → nur `dda`, Repository-Berechtigung nur **Actions: Read and write** (Metadata: Read kommt automatisch), Laufzeit **366 Tage** (GitHub-Maximum der Tagesangabe; bewusst kein „no expiration“). Liegt ausschließlich im Supabase Vault (Name `github_waechter_token`), wird nur zur Laufzeit aus `vault.decrypted_secrets` gelesen, nie als Text im SQL. Wechsel ohne neues SQL: `SELECT vault.update_secret((SELECT id FROM vault.secrets WHERE name = 'github_waechter_token'), '<neu>');` (wie beim Takt-Schlüssel, steht im Kopf der SQL-Datei). Bekannte Grenze: Solange eine Anfrage in `net.http_request_queue` wartet (Sekunden), sind ihre Kopfzeilen für Datenbank-Rollen mit pg_net-Zugriff lesbar – gilt heute schon für den Takt-Schlüssel; siehe Risiken. |
| E4 | Benachrichtigung | Wie heute: Schlägt ein Wächter-Lauf fehl (Website danach von außen nicht erreichbar), schickt GitHub eine Mail – solange der Ausfall dauert, höchstens alle 15 Minuten (wie heute der Zeitplan). Ein **erfolgreicher** Neustart schickt keine Mail; er steht in `waechter_anstoesse` (Grund „ausfall“, HTTP 204) und im Herzschlag auf dem Server (`ergebnis=gestartet`). Anzeige im Admin-Cockpit ist ein späterer eigener Schritt, nicht Teil dieses Plans. |
| E5 | Notaus | `DELETE FROM vault.secrets WHERE name = 'github_waechter_token';` stoppt nur die Anstöße (Prüfungen laufen weiter); `SELECT cron.unschedule('waechter-pruefen'); SELECT cron.unschedule('waechter-anstossen');` stoppt alles. Beide Befehle stehen wörtlich im Kopf der SQL-Datei. |
| F1 | Node-Version auf dem Server | **Node 22** (wie lokal und CI, alles ist darauf getestet). LTS mit Sicherheitsupdates bis 30.04.2027. Node 24 ist bereits LTS; der gemeinsame Wechsel (Server, CI, lokal) auf 24 kommt bewusst später als eigener Plan (Termin: März 2027, steht dann in CLAUDE.md unter „Termine“). |
| F2 | Wie kommt Node 22 auf den Server (kein root)? | **Geändert am 12.12.2026 durch den Auftraggeber: keine Anfrage beim Hoster.** Begründung: Programme aus dem Home laufen auf dem Server bereits – der Deploy startet bei jedem Lauf `uv` aus `~/.local/bin` (`deploy.yml` Z. 231–239), die Python-Umgebung von `uv` liegt ebenfalls im Home. Updates setzen wir selbst (F3). **Regel jetzt:** ~~(1) Bietet Timme Node 22 an …~~ (entfällt). (2) Eigene Kopie im Home, **wenn** B0 zeigt: Programme aus dem Home sind ausführbar und glibc ≥ 2.28 (Mindestanforderung der offiziellen Node-22-Linux-Pakete). (3) Trifft das nicht zu, ruht Teil B, und Claude legt dem Auftraggeber die Lage vor (kein Bauen auf Verdacht). |
| F3 | Updates der eigenen Node-Kopie | Version **fest in `deploy.yml`** (`NODE_VERSION=22.x.y`, Ordner `/home/dies_das_duesseldorfadmin/node/v22.x.y/`). Der Deploy installiert nur, wenn der Ordner fehlt. Update = `NODE_VERSION` und `NODE_SHA256` in `deploy.yml` gemeinsam ändern + Push (Prüfsumme aus `nodejs.org/dist/v<Version>/SHASUMS256.txt`). Claude prüft bei jeder Server-Sitzung, spätestens vierteljährlich, nodejs.org auf neue 22er-Sicherheitsversionen (Termin in CLAUDE.md). |

## 4. Schritte

### Teil A – Wächter-Anstoß über pg_cron

- **A1 (Claude):** `database/waechter_anstoss_2026-12-11.sql`, wiederholbar, Kopf mit Rückweg/Notaus
  (`cron.unschedule` beider Jobs, Vault-Eintrag löschen, Token wechseln), Kontrollblock am Ende.
  - **Tabellen** (beide `CREATE TABLE IF NOT EXISTS`, RLS an, keine Policies, zusätzlich `REVOKE ALL … FROM anon,
    authenticated, service_role` und `GRANT SELECT … TO service_role` – lesen darf der Service-Schlüssel, z. B. für ein
    späteres Cockpit, schreiben nur `postgres`; beide persistent, weil `net._http_response` UNLOGGED ist und nach 6 Stunden geleert wird):
    - `public.waechter_pruefungen` (id, zeit, request_id, status_code, timed_out, fehler, abgeschlossen boolean).
    - `public.waechter_anstoesse` (id, zeit, grund – `ausfall`, `test` oder `fehler`, request_id, http_status,
      meldung – höchstens 300 Zeichen aus der GitHub-Antwort bzw. nur der SQLSTATE-Code bei `fehler`, nie Kopfzeilen
      oder Fehlertexte, die Kopfzeilen enthalten könnten).
    - Aufräumen (im Prüf-Job): Prüfungen nach 7 Tagen, Anstöße nach 90 Tagen, die eigenen Zeilen in
      `cron.job_run_details` (nur `jobid` der beiden Wächter-Jobs) nach 7 Tagen – sonst wachsen dort ~580 Zeilen am Tag.
  - **Funktionen** (`LANGUAGE plpgsql`, SECURITY INVOKER, `SET search_path = ''`, alle Namen voll qualifiziert;
    `REVOKE EXECUTE … FROM PUBLIC, anon, authenticated, service_role` – Supabase vergibt `EXECUTE` für neue Funktionen
    in `public` per Vorgabe an alle drei API-Rollen; sonst wären sie über `/rpc` aufrufbar, mit dem Service-Schlüssel
    sogar der erzwungene Anstoß. Ausführen dürfen danach nur `postgres` (pg_cron, SQL-Editor)):
    - `public.waechter_nachtragen()`: trägt für eigene, noch nicht abgeschlossene Prüfungen und Anstöße das Ergebnis
      aus `net._http_response` **nur über die eigene request_id** nach (status_code, timed_out, error_msg; bei Anstößen
      zusätzlich `left(content, 300)`). Fremde Antworten (z. B. `social-takt`) werden nie gelesen. Eigene Prüfungen
      ohne Antwort, die älter als **2 Minuten** sind, werden als Fehlschlag abgeschlossen (`timed_out = true`,
      `fehler = 'keine Antwort'`). Abgeschlossene Zeilen werden nie wieder geändert (eine verspätete Antwort ändert
      nichts). „Abgeschlossen“ heißt also: Ergebnis da oder als „keine Antwort“ gewertet.
    - `public.waechter_pruefen()`: ruft `waechter_nachtragen()`, schickt
      `net.http_get(url := 'https://diesdas.events/robots.txt', timeout_milliseconds := 15000)` und speichert die
      request_id als neue, offene Prüfung; räumt alte Zeilen auf. **Kein Geheimnis nötig – läuft immer.**
    - `public.waechter_anstossen(p_test boolean DEFAULT false) RETURNS text`: ruft `waechter_nachtragen()`, nimmt die
      **zwei neuesten abgeschlossenen** eigenen Prüfungen (sortiert nach zeit, dann id). Ausfall = beide fehlgeschlagen
      (`status_code IS DISTINCT FROM 200 OR timed_out OR fehler IS NOT NULL`). Gibt es noch keine zwei abgeschlossenen
      Prüfungen (die ersten ~10 Minuten nach A2), zählt das als kein Ausfall (Kaltstart). Liegt kein Ausfall vor und
      `p_test` ist false → Rückgabe `ok`. Sonst **verbindlich diese Reihenfolge**: (1) fehlt
      `github_waechter_token` im Vault → `kein-token`; (2) `pg_try_advisory_xact_lock(hashtext('waechter_anstossen'))`
      (Schlüssel wie bei `social_befehle_2026-12-10.sql` über `hashtext`, eigener Text) – ohne Sperre → `gesperrt`.
      Die Sperre wird **vor** dem inneren `BEGIN … EXCEPTION` genommen und bleibt bei einem Fehler in (3)/(4)
      gehalten (sie gehört zur äußeren Transaktion); (3) `INSERT INTO public.waechter_anstoesse (grund = 'ausfall' bzw. 'test') … RETURNING id` – bei
      `ausfall` nur `WHERE NOT EXISTS (Eintrag mit grund = 'ausfall' in den letzten 15 Minuten)`, keine Zeile →
      `sperrfrist`; Test-Anstöße werden weder gesperrt noch sperren sie (nur `postgres` kann sie auslösen, S1);
      (4) nur dann `net.http_post` an
      `https://api.github.com/repos/YannickFetsch89/dda/actions/workflows/waechter.yml/dispatches`, Body
      `{"ref":"claude/setup-project-structure-5QNOf"}`, Kopfzeilen `Authorization: Bearer <aus Vault>`,
      `Accept: application/vnd.github+json`, `Content-Type: application/json` (eigene Kopfzeilen ersetzen die
      Vorgabe von pg_net), `X-GitHub-Api-Version: 2022-11-28`, `User-Agent: dda-waechter`, Zeitlimit 10 s;
      request_id in den Anstoß-Eintrag; Rückgabe `angestossen`. Der GitHub-Status (erwartet 204) wird beim nächsten
      Lauf nachgetragen.
      **Fehlerpfad:** Schritte (3) und (4) stehen in einem eigenen `BEGIN … EXCEPTION WHEN OTHERS` – wirft
      `http_post` oder das Lesen aus dem Vault einen Fehler, rollt Postgres den INSERT aus (3) automatisch zurück. Damit entfällt auch
      der zugehörige Eintrag in `net.http_request_queue` – es geht keine Anfrage an GitHub. Im
      EXCEPTION-Zweig wird stattdessen ein Eintrag mit `grund = 'fehler'` und `meldung = SQLSTATE` geschrieben (nie
      `SQLERRM`, der Teile der Anfrage enthalten könnte); Rückgabe `fehler`. Ein solcher Eintrag zählt nicht zur
      Sperrfrist – der nächste Lauf 5 Minuten später versucht es erneut.
    - Kein `RAISE`/`NOTICE` mit Kopfzeilen; die Rückgabewerte sind nur die genannten Wörter – `cron.job_run_details`
      sieht also nie das Token.
  - **Jobs:** `waechter-pruefen` (`*/5 * * * *`) → `SELECT public.waechter_pruefen();` und `waechter-anstossen`
    (`2-57/5 * * * *`, 2 Minuten nach jeder Prüfung) → `SELECT public.waechter_anstossen();`. Vorher werden
    gleichnamige Jobs entfernt (wiederholbar).
  - **Kontrollblock („ok“-Zeilen):** pg_cron und pg_net an; beide Tabellen mit RLS; beide Jobs aktiv mit richtigem
    Zeitplan; Funktionen für `anon`, `authenticated` und `service_role` nicht ausführbar (`has_function_privilege`);
    Tabellen für `anon`/`authenticated` nicht lesbar, für `service_role` nur lesbar; Vault-Eintrag vorhanden (Zeile zeigt
    „noch nicht angelegt (A3)“ statt FEHLER, solange A3 aussteht).
- **A2 (Auftraggeber):** SQL ausführen (Projekt `dqckcszxoyaxiwwcgxxk`!), Kontrollblock prüfen. Ab jetzt laufen die
  Prüfungen, Anstöße noch nicht.
- **A3 (Auftraggeber):** Token anlegen (E3, Anleitung mit Klickpfad in der SQL-Datei), Ablaufdatum notieren, im
  SQL-Editor einmal `SELECT vault.create_secret('<token>', 'github_waechter_token');`. Den Wert nie in den Chat.
- **A4 (Claude + Auftraggeber), Probe:**
  1. **Prüfungen:** Nach 30 Minuten zeigt `waechter_pruefungen` mindestens fünf abgeschlossene Zeilen mit HTTP 200
     (die jüngste kann noch offen sein).
  2. **Entscheidung ohne Senden** (im SQL-Editor, fertige Vorlagen in der Datei; jede Variante ist ein eigener Block
     `BEGIN; … ROLLBACK;`, der zuerst alle echten Prüfungen löscht, damit nur die erfundenen zählen – durch das
     ROLLBACK ist danach alles wie vorher). Weil pg_net erst nach dem Commit sendet, geht dabei nichts an GitHub.
     Die Vorlagen brauchen das Token im Vault (sonst `kein-token`).
     - im selben `BEGIN`-Block: zwei erfundene Prüfungen mit HTTP 502, erster Aufruf → `angestossen`, zweiter Aufruf
       unmittelbar danach → `sperrfrist`;
     - eine offene Prüfung ohne Antwort (3 Minuten alt, request_id `-1`) + eine mit 502 → `angestossen`;
     - eine 502 + eine 200 → `ok`; nur eine Prüfung (502) → `ok` (Kaltstart).
  3. **Echter Anstoß:** `SELECT public.waechter_anstossen(p_test := true);` → auf GitHub erscheint ein
     `workflow_dispatch`-Lauf des Wächters (findet die Website laufend, Herzschlag `ok`); nach 1 Minute steht im
     Eintrag HTTP 204. Bei 401/403: Token-Rechte und Vault-Name prüfen; bei 404/422: Workflow-Datei und Branch.
  4. **Queue:** `SELECT count(*) FROM net.http_request_queue;` → 0.
  5. **24 Stunden** laufen lassen: kein Eintrag mit Grund `ausfall`.
  Ein echter Ausfall wird bewusst **nicht** herbeigeführt: Es gibt keinen Workflow, der die Website stoppt, und den
  bauen wir dafür nicht. Die Kette ist auch so vollständig belegt – Erkennen (A4.2), Anstoßen (A4.3) und Neustart
  durch den Wächter (Handstart am 11.12., Run 48758753429, `ergebnis=gestartet`).
- **A5 (Claude):** Doku – CLAUDE.md (Scheduling-Zeile, „Termine“: Ablaufdatum des Tokens minus 14 Tage, Node-Prüfung
  vierteljährlich), Kopf von `waechter.yml` (Hinweis auf den Anstoß). Vor dem Push `git pull --rebase` (die Forks
  haben inzwischen auf den Hauptbranch gepusht). Auch ein reiner Doku-Push ist ein Deploy.

**Zusammenspiel mit dem Deploy:** Der Deploy führt `npm ci` und `npm run build` aus, während die alte Website noch
läuft, und startet erst danach neu; die Website kann dabei einige Minuten fehlerhaft antworten. Dauert das zwei
Prüfungen lang, wird angestoßen. Das ist harmlos: Wächter und Deploy teilen sich die Concurrency-Gruppe
`website-server` (`cancel-in-progress: false`), der Wächter-Lauf wartet also, bis der Deploy fertig ist, und findet die
Website dann laufend. `website.sh` startet nie eine laufende, antwortende Website neu.

### Teil B – Node 22 auf dem Server

- **B0 (Claude; Workflow-Änderung = Push = Deploy, nach OK):** `diagnose.yml` um rein lesende Zeilen ergänzen:
  `node -v`, `npm -v`, `uname -m`, `ldd --version | head -1` (falls `ldd` im Jail fehlt: `getconf GNU_LIBC_VERSION`), `ls /usr/local/bin /opt 2>/dev/null`, `df -h ~`,
  `quota 2>/dev/null`, ob `curl`, `tar`, `gzip` und `sha256sum` vorhanden sind, und ein Ausführbarkeits-Test mit einem echten
  Programm (ein Skript würde ein `noexec`-Home nicht erkennen): `cp /usr/bin/true ~/dda-exec-test` (fester Pfad – unter
  Bash ist `true` ein eingebauter Befehl, `command -v true` liefert keinen Pfad; fehlt `/usr/bin/true`, dann
  `/bin/true`), `chmod +x`, ausführen, Exit-Code und Fehlerausgabe ausgeben, Datei löschen. Scheitert das Ausführen
  (z. B. „Permission denied“), gilt F2 (2) als nicht erfüllt; dazu `mount | grep -E ' /home| / '` (Hinweis auf `noexec`).
  Einmal laufen lassen. Letzte Gewissheit, dass Node 22 im Jail startet (Bibliotheken), gibt erst `node -v` in B2 –
  scheitert es dort, bricht der Deploy sicher ab (Website bleibt auf Node 20) und es gilt F2 (3).
- **B1:** ~~Anfrage an Timme~~ – entfällt (Entscheidung 12.12.2026, F2). Anhang D bleibt nur als Vorlage für die Frage nach dem
  Neustart am 11.12., falls der Auftraggeber sie stellen möchte.
- **B2 (Claude):** nach Regel F2 – nur noch der Weg „eigene Kopie“; der Weg „Hoster“ entfällt.
  - **Weg Hoster:** in `deploy.yml` direkt nach dem `uv`-PATH (Z. 233) `export PATH="<Hoster-Pfad>:$PATH"`.
  - **Weg eigene Kopie:** neuer Abschnitt in `deploy.yml` direkt nach Z. 233: `NODE_VERSION=22.x.y` (aktuelle
    22er-Version am Bautag) und Architektur aus `uname -m`: `x86_64` → `x64`, `aarch64`/`arm64` → `arm64`, alles
    andere → Abbruch mit Meldung (dann Regel F2 (3)). Fehlt `/home/dies_das_duesseldorfadmin/node/v$NODE_VERSION/bin/node`,
    dann `node-v$NODE_VERSION-linux-$ARCH.tar.gz` (gzip statt xz – keine Abhängigkeit von xz) und `SHASUMS256.txt` von
    `https://nodejs.org/dist/v$NODE_VERSION/` laden, die Zeile mit genau diesem Dateinamen per `sha256sum -c` prüfen
    (bei Abweichung oder fehlender Zeile Abbruch, nichts entpacken), in einen Zwischenordner entpacken, den darin
    liegenden einzigen Unterordner `node-v$NODE_VERSION-linux-$ARCH` nach
    `/home/dies_das_duesseldorfadmin/node/v$NODE_VERSION` verschieben und den Zwischenordner löschen (kein halber Ordner
    bei Abbruch; ein liegengebliebener Zwischenordner wird beim nächsten Lauf gelöscht). Danach `export PATH="/home/dies_das_duesseldorfadmin/node/v$NODE_VERSION/bin:$PATH"` (fester Pfad wie im
    übrigen Skript, nicht `$HOME`).
  - **In beiden Wegen:** direkt danach Prüfung `node -v` beginnt mit `v22.` **und** `command -v npm` liegt im selben
    Ordner wie `command -v node`, sonst `exit 1`. Weil das vor `git pull`, `npm ci` und Build geschieht, läuft bei einem
    Abbruch die bisherige Website auf Node 20 unverändert weiter.
  - `node-pfad` (Z. 255) wird unverändert aus `command -v node` geschrieben – zeigt damit automatisch auf Node 22, für
    Wächter und Schleife (`website.sh` liest ihn, Z. 29–32). `jail-shim.cjs` nutzt nur `process.memoryUsage`,
    `v8.getHeapStatistics`, `os.cpus` und `os.availableParallelism` – alle in Node 22 vorhanden, keine Änderung nötig.
  - `npm ci` und `npm run build` laufen ohnehin bei jedem Deploy und bauen dabei native Module (`sharp`) für Node 22.
- **B3:** Push werktags zwischen 10 und 12 Uhr (nicht in der Zeit der Morgen-Jobs 05:00–07:00 Uhr), danach
  Diagnose-Lauf: `node -v` = v22, Deploy-Log ohne EBADENGINE, keine Supabase-Node-Warnung im Website-Log, Website 200,
  `/admin` lädt, eine API-Route (`/api/events`) antwortet; Social-Takt-Lauf danach ohne Fehler.
  **Rückweg:** Revert-Commit von B2 + Push. Der Deploy baut dann mit `/usr/bin/node` (Node 20) neu (`npm ci`, Build,
  Neustart), `node-pfad` zeigt automatisch wieder auf `/usr/bin`. Die Node-22-Kopie im Home bleibt liegen und stört
  nicht.

## 5. Abnahme

- **A:** A4.1–A4.5 erfüllt; Kontrollblock nur „ok“; keine Tabelle und kein Log enthält das Token (Stichprobe
  `waechter_anstoesse.meldung`, `cron.job_run_details.return_message`).
- **B:** Server meldet v22, Deploy ohne EBADENGINE, keine Supabase-Node-Warnung; Website, Admin, Social-Takt,
  Magazin- und Newsletter-Jobs laufen eine Woche ohne neue Fehler im Log.

## 6. Risiken

- **Token kurz in `net.http_request_queue` lesbar** (Supabase-Hinweis: Datenbank-Rollen mit pg_net-Zugriff können
  wartende Kopfzeilen lesen). Gegenmittel: Token darf nur Actions dieses einen Repos (schlimmstenfalls startet jemand
  Workflows – keine Code- oder Secret-Rechte); Anstöße selten; nie in eigene Tabellen; Queue-Kontrolle in A4. Gilt
  heute schon für den Takt-Schlüssel. Wird das als zu hoch bewertet: Anstoß über eine Supabase Edge Function, die das
  Token selbst hält (eigener Folgeschritt).
- **Strecke Supabase → Server gestört**, Website aber gesund: unnötiger Wächter-Lauf. Harmlos – der Wächter startet nur
  neu, wenn die Website auch lokal auf dem Server nicht antwortet.
- **pg_net-Worker hängt:** Prüfungen ohne Antwort zählen nach 2 Minuten als Fehlschlag; dann kann aber auch der Anstoß
  nicht rausgehen – es bleibt der GitHub-Zeitplan (wie heute). Ein Anstoß-Eintrag ohne HTTP-Status macht das sichtbar.
  Wirft `net.http_get` selbst einen Fehler (pg_net nicht verfügbar), schlägt der Prüf-Job sichtbar fehl
  (`cron.job_run_details`), es entsteht keine neue Prüfung und kein Anstoß – auch hier bleibt der GitHub-Zeitplan.
- **GitHub antwortet mit Fehler** (5xx, 401): Der Anstoß-Eintrag hat eine request_id und zählt zur Sperrfrist; der
  nächste Versuch kommt nach 15 Minuten. Wirft dagegen schon `http_post` einen Fehler, gibt es einen `fehler`-Eintrag
  ohne Sperre und einen neuen Versuch nach 5 Minuten (A1, Fehlerpfad).
- **Token läuft ab:** Anstöße bekommen 401 (steht in `waechter_anstoesse`). Gegenmittel: Termin 14 Tage vor Ablauf in
  CLAUDE.md, Wechsel per `vault.update_secret` ohne neues SQL.
- **Supabase fällt aus:** kein Anstoß; es bleibt der GitHub-Zeitplan (wie heute).
- **Dauerausfall** (z. B. Server weg): alle 15 Minuten ein Anstoß und eine GitHub-Mail – gewollt, entspricht dem
  heutigen Zeitplan.
- **Node 22 im Jail nicht möglich:** Regel F2 (3) – Teil B ruht, Entscheidung beim Auftraggeber; Teil A ist davon
  unabhängig.

## 7. Cursor-Prüfung

- **Planprüfung** 11.12.2026: `docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md` – „freigabefähig: ja (mit
  Bedingungen)“; alle Befunde eingearbeitet (Anhang B).
- **Nachprüfung** 11.12.2026: `docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md` – „freigabefähig: ja
  (mit Bedingungen)“; Befunde N1–N6 eingearbeitet (Anhang B, zweite Tabelle).
- **Eigenprüfung** 11.12.2026 (Claude, gegen `waechter.yml`, `website.sh`, `deploy.yml`, `jail-shim.cjs`,
  `diagnose.yml`): Befunde S1–S10 eingearbeitet (Anhang B, dritte Tabelle).
- **Dritte Prüfung** 11.12.2026: `docs/cursor-pruefung3-server-ausfallsicherheit-2026-12-11.md` – „umsetzungsreif: ja
  (mit Bedingungen)“; S1–S10 bestätigt, Befunde P1–P9 eingearbeitet (Anhang B, vierte Tabelle), dazu zweite
  Eigenprüfung T1–T4.
- **Finale Prüfung** 11.12.2026: `docs/cursor-pruefung4-server-ausfallsicherheit-2026-12-11.md` – P1–P9 und T1–T4
  bestätigt; „umsetzungsreif: nein“ nur wegen zweier Einzeiler (Q1, Q2) – beide und Q3–Q7 eingearbeitet (Anhang B,
  sechste Tabelle).
- **Fünfte Prüfung** 11.12.2026: `docs/cursor-pruefung5-server-ausfallsicherheit-2026-12-11.md` – Q1–Q7 bestätigt,
  komplette Neuprüfung ohne Befund (hoch/mittel/niedrig): „Plan umsetzungsreif: ja“.
- **SQL-Prüfung** 11.12.2026: `docs/cursor-pruefung-sql-waechter-anstoss-2026-12-11.md` – keine Befunde, „SQL ausführbereit: ja“.
- **Umsetzungsprüfung:** Nach A1 prüft Cursor die SQL-Datei (Prompt kommt mit der Umsetzung) – Zuordnung über
  request_id, Prüfungen ohne Antwort, Lock-Reihenfolge, Rechte der Funktionen, keine Token-Ausgabe; nach B2 die
  Änderung an `deploy.yml`. Erst danach Ausführen bzw. Push.

## 8. Historie

- 11.12.2026: Entwurf nach dem Ausfall am Morgen (Hauptsitzung). Auftraggeber: erst Cursor-Prüfung des Plans, dann Freigabe.
- 11.12.2026: Cursor-Befunde 1–9 eingearbeitet (Anhang B): eigene Prüftabelle mit request_id, atomare 15-Minuten-Sperre,
  Token-Risiko in der pg_net-Queue, Node-Rückweg mit Redeploy, `node -v` vor `npm ci`, Abnahme mit Positiv-Probe.
- 11.12.2026: Cursor-Nachprüfung N1–N6 eingearbeitet: Prüfung ohne Antwort nach 2 Minuten = Fehlschlag, Prüfung
  unabhängig vom Token, Lock-Reihenfolge verbindlich, Spalte `meldung`, PATH-Reihenfolge Node vor `uv`.
- 11.12.2026: Eigenprüfung S1–S10 auf Wunsch des Auftraggebers („bulletproof“): Funktionen gegen `/rpc` gesperrt,
  Probe ohne echten Ausfall neu gefasst, Content-Type, Node-Updates (F3), Entscheidungsregel F2, glibc, Deploy-Zeitfenster,
  Reihenfolge A vor B, Timme-Text (Anhang D).
- 11.12.2026: Dritte Cursor-Prüfung P1–P9 und zweite Eigenprüfung T1–T4 eingearbeitet: `service_role` entzogen,
  Architektur-Abbildung für den Node-Download, Fehlerpfad nach dem INSERT, exakte Vault-Befehle, Kaltstart,
  Sperrfrist nur für echte Ausfälle, Token 366 Tage, Testvorlagen ohne Wackeln, Aufräumen `cron.job_run_details`,
  tar.gz statt tar.xz, Ausführbarkeits-Test mit echtem Programm, glibc-Abfrage ohne `ldd`.
- 11.12.2026: Vierte (finale) Cursor-Prüfung Q1–Q7 eingearbeitet: Sperr-Schlüssel `hashtext('waechter_anstossen')`
  außerhalb des EXCEPTION-Blocks, Ausführbarkeits-Test mit `/usr/bin/true`, Queue-Rücknahme ausdrücklich,
  Sperrfrist-Test im selben Block, Token-Laufzeit präzisiert, Node-Pfad einheitlich, Entpacken mit innerem Ordner.
- 11.12.2026: Fünfte Cursor-Prüfung: keine Befunde, „umsetzungsreif: ja“. Plan wartet auf Freigabe.
- 11.12.2026: **Freigabe durch den Auftraggeber.** A1 gebaut: `database/waechter_anstoss_2026-12-11.sql`.
  Umsetzungsnotizen (Ergänzungen, keine Abweichung von den Entscheidungen): `waechter_anstoesse` hat zusätzlich die
  Spalte `abgeschlossen`, damit nur offene Anstöße nachgetragen werden; Anstöße ohne GitHub-Antwort werden nach
  10 Minuten mit `meldung = 'keine Antwort'` abgeschlossen (macht den Fall „pg_net hängt“ sichtbar, Risiken);
  das Aufräumen von `cron.job_run_details` steht in einem eigenen Fehlerblock, damit ein fehlendes Recht nie die
  Prüfung selbst verhindert; Indizes auf `zeit`/offene `request_id`. Prüfauftrag für die SQL-Datei: Anhang H.
- 11.12.2026: Cursor-Prüfung der SQL-Datei (`docs/cursor-pruefung-sql-waechter-anstoss-2026-12-11.md`): keine Befunde,
  „SQL ausführbereit: ja“. **A2:** Auftraggeber hat die Datei ausgeführt; Kontrollblock acht Mal „ok“, Token „noch nicht
  angelegt (A3)“.
  Erste Prüfung 13:20 UTC (request_id 3153), um 13:22 vom Anstoß-Job nachgetragen: HTTP 200, abgeschlossen; kein Anstoß.
- 12.12.2026: **A3:** Token angelegt und im Vault, gültig bis **12.12.2027** (Erneuern bis 28.11.2027). **A4.1:** Von
  11.12. 13:20 bis 12.12. 11:50 UTC 271 Prüfungen ohne Lücke, alle 270 abgeschlossenen mit HTTP 200; kein Anstoß.
- 12.12.2026: **A4.2** a: zweiter Aufruf `sperrfrist` (der SQL-Editor zeigt nur das letzte Ergebnis; `sperrfrist` setzt
  einen Ausfall-Eintrag aus dem ersten Aufruf voraus), b: `angestossen`, c: `ok`; d (Kaltstart) nicht ausgeführt –
  gleiche Logik wie c (weniger als zwei Fehlschläge). Nach den Tests keine erfundenen Prüfungen und keine Anstöße
  übrig; die Anstoß-IDs 1 und 2 sind durch die zurückgerollten Tests verbraucht (Identitätsfolge wird nicht
  zurückgesetzt) – Beleg, dass das ROLLBACK gegriffen hat. **A4.3:** `angestossen` um 12:09:16 UTC, GitHub antwortet
  204, Wächter-Lauf 48972465149 (`workflow_dispatch`, Herzschlag `ok`, Website HTTP 200, success). **A4.4:**
  Warteschlange 0. **Nebenbefund:** Der GitHub-Zeitplan des Wächters lief zwischen 11.12. 09:55 und 12.12. 12:09 UTC
  nur zweimal (18:00 und 09:26 UTC) statt rund 100 Mal – bestätigt den Anlass des Plans. **A5:** CLAUDE.md
  (Scheduling, Termin Token-Erneuerung 28.11.2027) und Kopf von `waechter.yml` ergänzt; Push mit dem nächsten Deploy.
  A4.5 (24 h ohne Ausfall-Anstoß) bis 12.12. 13:20 UTC: Stand 12:10 erfüllt, Schlussblick folgt.
- 12.12.2026: Cursor-Prüfung vor dem Push (`docs/cursor-pruefung-push-teil-a-2026-12-12.md`): „Push freigabefähig: ja“;
  einziger niedriger Hinweis – Abnahme-Text vs. offener A4.5-Schlussblick. A4.5-Stand 12:25 UTC: 278 Prüfungen, alle
  277 abgeschlossenen HTTP 200, nur der Test-Anstoß; Schlussblick nach 13:20 UTC wird hier nachgetragen.
- 12.12.2026: **Entscheidung Auftraggeber: Teil B ohne Anfrage beim Hoster** (F2 geändert, B1 entfällt, B2 nur eigene
  Kopie). Begründung siehe F2.
- 12.12.2026: Teil A gepusht (`c3855c4`), Deploy 48974004981 grün, Website 200. B0 gepusht (`aeebc50`), Deploy
  48974212269 grün. **Diagnose-Lauf 48974353318 (B0):** Node v20.20.2 / npm 10.8.2 unter `/usr/bin`; Architektur `x86_64`
  (→ `x64`); glibc **2.36** (Debian 12, ≥ 2.28 erfüllt); keine weiteren Node-Versionen; `curl`, `tar`, `gzip` vorhanden,
  **`sha256sum` fehlt**; Test-Kopie von `/usr/bin/true` im Home: Exit-Code 0 → **Programme aus dem Home sind
  ausführbar**; `df`, `quota`, `mount` liefern im Jail nichts (freier Platz unbekannt – ein voller Datenträger ließe
  Download oder Entpacken scheitern, der Deploy bräche dann vor `git pull` ab). Regel F2 (2) ist damit erfüllt.
- 12.12.2026: **B2 gebaut** (`deploy.yml`, direkt nach dem `uv`-PATH). Umsetzungsnotizen gegenüber B2:
  (1) Statt `SHASUMS256.txt` beim Deploy zu laden und mit `sha256sum -c` zu prüfen, steht die Prüfsumme **fest im
  Workflow** (`NODE_SHA256`, beim Bau aus `nodejs.org/dist/v22.24.0/SHASUMS256.txt` übernommen) – strenger, weil die
  Prüfsumme nicht von derselben Quelle kommt wie die Datei; Update = Version und Prüfsumme gemeinsam ändern (F3).
  (2) Weil `sha256sum` fehlt, rechnet die Python-Umgebung des Servers (`dda/venv/bin/python`, `hashlib`) die Prüfsumme.
  (3) Version **22.24.0** (Sicherheitsversion vom 09.12.2026). (4) Für eine andere Architektur als `x64` bricht der
  Deploy ab, bis eine passende Prüfsumme eingetragen ist. (5) `npm` wird nicht ausgeführt, nur geprüft, dass es im
  selben Ordner liegt wie `node` (npm-Aufrufe vor dem Setzen von `jail-shim.cjs` könnten im Jail scheitern).
  Prüfauftrag: Anhang J.
- 12.12.2026: **Cursor-Prüfung B2** (`docs/cursor-pruefung-b2-node22-2026-12-12.md`): „pushbereit: nein“ wegen eines
  mittleren Befunds – startet die installierte Node nicht oder ist es nicht v22, blieb der Zielordner stehen und hätte
  jeden weiteren Deploy blockiert. **Eingearbeitet** mit dem Ersatztext aus dem Bericht (Ordner löschen, `exit 1`).
  Prüfsumme und Version 22.24.0 bestätigt, Abweichungen (feste Prüfsumme, Python statt `sha256sum`) als gleichwertig
  bzw. strenger bewertet. Niedrig: F3 nennt jetzt beide Werte fürs Update; Releasedatum auf 09.12. korrigiert;
  Zeitfenster B3 (werktags 10–12 Uhr) bleibt. CLAUDE.md-Termin für Node-Updates und das Supportende von Node 22
  (30.04.2027) ergänzt. Mit Befund 1 erfüllt B2 nach dem Maßstab des Berichts die Bedingung für „pushbereit: ja“.
- 12.12.2026: **B3** – auf Wunsch des Auftraggebers sofort gepusht (Samstag, außerhalb des Fensters werktags 10–12 Uhr;
  vorher keine laufenden Jobs). Commit `4697d67`, Deploy 48975779071 grün. Deploy-Log: „Lade Node 22.24.0 (x64)“,
  „installiert“, „Node für Build und Website: v22.24.0“, `node-pfad` → `~/node/v22.24.0/bin`; `npm ci` ohne
  EBADENGINE (nur der bekannte Hinweis zu eslint 9), Build ok (145 Seiten), „Deployment abgeschlossen“. Diagnose-Lauf
  48975955135: Website HTTP 200, Next und Wächter-Schleife leben, Neustart 13:45:55 MEZ; seither **keine
  Supabase-Warnung zu Node 20 mehr** im Log. Von außen 200: `/`, `/magazin`, `/api/events`, `/robots.txt`,
  admin.diesdas.events (→ Anmeldung). **Beobachtung:** Während des Builds warf der noch laufende alte Prozess
  (Node 20) drei Fehler „client reference manifest for /tag/[datum] does not exist“ und fand `500.html` nicht – Anfragen
  trafen ihn, während `next build` den Ordner `.next` neu schrieb. Das hängt am Bauen im laufenden Ordner, nicht an
  Node 22; nicht Teil dieses Plans. Offen für die Abnahme B: eine Woche Jobs (Social-Takt, Magazin, Newsletter) ohne
  Node-Fehler beobachten.
- 12.12.2026: **A4.5 erfüllt** – Schlussblick 13:22 UTC: 11.12. 13:20 bis 12.12. 13:20 UTC 289 Prüfungen ohne Lücke,
  alle mit HTTP 200, auch während der drei Deploys (12:26, 12:29, 12:45 UTC); kein Anstoß wegen Ausfall, nur der
  Test-Anstoß aus A4.3. **Teil A damit vollständig abgenommen.**

## Anhang B – Cursor-Befunde und Umgang

Hinweis: Die Schrittnummern in den ersten beiden Tabellen beziehen sich auf die damalige Fassung. Seit der
Eigenprüfung gilt: Token anlegen = A3 (früher A0), Probe = A4 (früher A3), Doku = A5 (früher A4).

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

Eigenprüfung (Claude, 11.12.2026):

| Nr. | Schwere | Befund | Umgang |
|---|---|---|---|
| S1 | hoch | Funktionen im Schema `public` wären über die Supabase-API (`/rpc`) für jeden aufrufbar – auch ein erzwungener Anstoß | `REVOKE EXECUTE … FROM PUBLIC, anon, authenticated`, Kontrollzeile (A1) |
| S2 | hoch | Positiv-Probe „`website.sh stopp` über einen Handlauf“ nicht durchführbar: kein Workflow ruft `stopp` auf (`waechter.yml`, `diagnose.yml`, `deploy.yml` geprüft) | Probe neu: Entscheidung im zurückgerollten Test, echter Anstoß mit `p_test`, Neustart durch Wächter bereits am 11.12. belegt (A4) |
| S3 | mittel | „Erzwungener Testaufruf“ war nicht beschrieben | Funktion `waechter_anstossen(p_test)` mit festen Rückgabewörtern (A1) |
| S4 | mittel | Eigene Kopfzeilen ersetzen die `Content-Type`-Vorgabe von pg_net | `Content-Type: application/json` ausdrücklich (A1) |
| S5 | mittel | Eigene Node-Kopie hätte nie Sicherheitsupdates bekommen | F3: feste Version in `deploy.yml`, vierteljährliche Prüfung |
| S6 | mittel | „Je nach Antwort“ des Hosters war eine offene Frage | Entscheidungsregel F2 (1)–(3) |
| S7 | mittel | Node-22-Linux-Pakete brauchen glibc ≥ 2.28; Entpacken konnte halb abbrechen | B0 prüft glibc/tar/curl; Entpacken in Zwischenordner (B2) |
| S8 | niedrig | Deploy-Zeitfenster vage; Wechselwirkung Deploy ↔ Anstoß (`npm ci` bei laufender Website) nicht beschrieben | B3 konkret; Absatz „Zusammenspiel mit dem Deploy“ |
| S9 | niedrig | Reihenfolge A/B, Notaus, Token-Wechsel, Aufbewahrung der Anstöße, Push hinter 31 fremden Commits offen | Abschnitt 2, E5, E3, A1, A5 |
| S10 | niedrig | „etwa 15 Minuten“ ohne Rechnung | Abschnitt 2: 12–17 Minuten mit Rechnung |

Dritte Prüfung (`docs/cursor-pruefung3-server-ausfallsicherheit-2026-12-11.md`):

| Nr. | Schwere | Befund (kurz) | Umgang |
|---|---|---|---|
| P1 | mittel | `EXECUTE` auch für `service_role` per Vorgabe → Anstoß mit Service-Schlüssel möglich | angenommen → REVOKE auch von `service_role`, Tabellen nur lesbar, Kontrollzeilen (A1) |
| P2 | mittel | `uname -m` ≠ Node-Dateinamen | angenommen → Abbildung `x86_64`→`x64`, `aarch64`→`arm64`, sonst Abbruch (B2) |
| P3 | mittel | Fehler in `http_post` nach dem INSERT sperrt 15 Minuten ohne Anfrage | angenommen → eigener EXCEPTION-Block, INSERT rollt zurück, `fehler`-Eintrag ohne Sperre (A1, Risiken) |
| P4 | niedrig | Vault-Befehle ohne genaue Form | angenommen → wörtlich wie in der Social-Anleitung (E3, E5); Löschen über `DELETE FROM vault.secrets` |
| P5 | niedrig | Kaltstart mit weniger als zwei Prüfungen | angenommen → ausdrücklich „kein Ausfall“ (A1), Testvariante (A4.2) |
| P6 | niedrig | Test-Anstoß blockiert echte Anstöße 15 Minuten | angenommen → Sperrfrist nur für `grund = 'ausfall'`; Sperrfrist-Test in die zurückgerollte Probe verlegt |
| P7 | niedrig | Token-Laufzeit höchstens 366 Tage | angenommen → E3 |
| P8 | niedrig | Teil B / Rückweg vollständig | keine Änderung |
| P9 | niedrig | Projektregeln eingehalten; Verweis „A3.4“ veraltet | Hinweis über den Tabellen erklärt die alte Nummerierung |

Zweite Eigenprüfung (Claude, 11.12.2026):

| Nr. | Schwere | Befund | Umgang |
|---|---|---|---|
| T1 | mittel | Testvorlagen A4.2 hätten wackeln können: echte, gerade beantwortete Prüfungen sind „neuer“ als die erfundenen | jede Testvariante löscht im zurückgerollten Block zuerst die echten Prüfungen (A4.2) |
| T2 | niedrig | `SQLERRM` im Fehlerpfad könnte Teile der Anfrage enthalten | nur `SQLSTATE` speichern (A1) |
| T3 | niedrig | `cron.job_run_details` wächst um ~580 Zeilen am Tag | eigene Zeilen nach 7 Tagen löschen (A1) |
| T4 | niedrig | `tar.xz` braucht xz auf dem Server; `$HOME` im Jail nicht sicher | `tar.gz`, fester Pfad, B0 prüft `gzip`/`sha256sum` (B2) |

Finale Prüfung (`docs/cursor-pruefung4-server-ausfallsicherheit-2026-12-11.md`):

| Nr. | Schwere | Befund (kurz) | Umgang |
|---|---|---|---|
| Q1 | mittel | Sperr-Schlüssel nur als Platzhalter `<feste Zahl>` | angenommen → `hashtext('waechter_anstossen')`, Sperre vor dem EXCEPTION-Block (A1) |
| Q2 | mittel | `command -v true` liefert unter Bash keinen Pfad → Test trifft `noexec` nicht | angenommen (geprüft: `true` ist ein Bash-Builtin) → `/usr/bin/true`, Ersatz `/bin/true` (B0) |
| Q3 | niedrig | „Höchstwert bei GitHub“ ungenau | angenommen → E3 |
| Q4 | niedrig | Rücknahme des Queue-Eintrags nicht wörtlich | angenommen → A1, Fehlerpfad |
| Q5 | niedrig | Sperrfrist-Test: selber Block? | angenommen → A4.2 |
| Q6 | niedrig | Node-Pfad in F3 und B2 verschieden geschrieben | angenommen → F3 |
| Q7 | niedrig | innerer Ordner der Node-Dist beim Entpacken | angenommen → B2 |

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

## Anhang D – Anfrage an Timme (B1)

```text
Betreff: Node.js 22 auf unserem Managed VServer

Hallo,

auf unserem Managed VServer (Benutzer dies_das_duesseldorfadmin) läuft unter /usr/bin Node.js 20. Node 20 bekommt seit
30.04.2026 keine Sicherheitsupdates mehr. Könnt ihr uns Node.js 22 (LTS) bereitstellen – entweder als Systemversion
oder parallel unter einem eigenen Pfad? Falls nicht: Ist es erlaubt, die offizielle Linux-Version von nodejs.org im
eigenen Home-Verzeichnis abzulegen und von dort auszuführen?

Und eine zweite Frage: Gab es am 11.12.2026 zwischen 03:00 und 10:00 Uhr einen Neustart oder eine Wartung an unserem
Server? Unsere Website-Prozesse wurden in dieser Zeit beendet.

Vielen Dank und viele Grüße
```

## Anhang E – Dritte Prüfung für Cursor (Eigenprüfung S1–S10 und Gesamtprüfung)

```text
Du prüfst zum dritten Mal einen Plan im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD). Ziel: Der Plan muss vor
der Umsetzung lückenlos sein – keine Fehler, keine Unklarheiten, keine offenen Fragen. Ändere nichts außer deinem
Bericht.

Lies CLAUDE.md, docs/plan-server-ausfallsicherheit-2026-12-11.md und deine Berichte
docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md und
docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md.

TEIL 1 – Was Claude geändert hat
Die Änderungen seit deiner Nachprüfung zeigt: git diff 5edf96c 0b76d4c -- docs/plan-server-ausfallsicherheit-2026-12-11.md
Prüfe jede Zeile der dritten Tabelle in Anhang B (S1–S10):
- Stimmt der Befund? Belege ihn mit Datei und Zeile (.github/workflows/waechter.yml, diagnose.yml, deploy.yml,
  web/deploy/website.sh, web/deploy/jail-shim.cjs, web/app/robots.ts, database/social_takt_2026-11-30.sql).
- Ist die Lösung im Plan richtig und vollständig? Hat die Überarbeitung etwas verschlechtert oder einen deiner
  früheren Befunde (1–9, N1–N6) wieder geöffnet?

TEIL 2 – Gesamtprüfung, als müsstest du den Plan selbst umsetzen
Gehe jeden Schritt (A1–A5, B0–B3) so durch, als würdest du die SQL-Datei und die deploy.yml-Änderung morgen
schreiben. Prüfe insbesondere:
1. Supabase/Postgres: Geht alles in A1 so wie beschrieben – plpgsql-Funktionen mit SET search_path = '',
   SECURITY INVOKER, Aufruf von net.http_get/net.http_post und vault.decrypted_secrets aus pg_cron (Rolle postgres),
   REVOKE EXECUTE gegen PUBLIC/anon/authenticated (reicht das, oder vergibt Supabase per Default Privileges eigene
   Rechte an anon/authenticated/service_role, die ausdrücklich entzogen werden müssen?), RLS + REVOKE auf den Tabellen.
2. pg_net: Sendet pg_net wirklich erst nach dem Commit (Grundlage der Probe A4.2 mit ROLLBACK)? Spalten und Typen
   von net._http_response (id, status_code, content, timed_out, error_msg, created) in der aktuellen pg_net-Version?
   Was passiert bei http_get mit timeout_milliseconds 15000, wenn der Server gar nicht antwortet?
3. Logik „zwei neueste abgeschlossene Prüfungen“: Gibt es einen Zeitablauf (Deploy, Hoster-Neustart, Start nach A2
   mit weniger als zwei Prüfungen, Uhrzeit-Grenzen von */5 und 2-57/5), in dem ein echter Ausfall übersehen wird
   oder eine gesunde Website zu einem Anstoß führt, der nicht harmlos ist?
4. Advisory-Lock + INSERT … WHERE NOT EXISTS + http_post: rennfrei? Was zeigt der Rückgabewert, wenn http_post
   selbst einen Fehler wirft (z. B. pg_net nicht verfügbar) – bleibt dann ein Anstoß-Eintrag ohne Anfrage stehen und
   sperrt 15 Minuten?
5. GitHub: workflow_dispatch auf den Hauptbranch mit fine-grained Token (nur Actions: Read and write) – reicht das
   wirklich? Maximale Laufzeit fine-grained Token für ein persönliches Konto (offizielle Doku, Abrufdatum).
6. Teil B: Ist die Regel F2 vollständig? Stimmt glibc ≥ 2.28 für Node 22 (nodejs.org/BUILDING.md)? Ist der
   Download-/Prüfsummen-/Entpack-Ablauf in B2 sicher und wiederholbar? Läuft website.sh nach einem Hoster-Neustart
   mit Node 22 (node-pfad)? Ist der Rückweg wirklich vollständig?
7. Abnahme, Risiken, Termine, Reihenfolge A vor B, Anhang D: Fehlt etwas, ist etwas widersprüchlich oder unklar?
8. Projektregeln (CLAUDE.md): SQL wiederholbar mit Kontrollblock, Schalter/Notaus, Push = Deploy, keine Secrets.

Schreibe den Bericht nach docs/cursor-pruefung3-server-ausfallsicherheit-2026-12-11.md: zuerst Tabelle S1–S10
(bestätigt/teilweise/falsch + Beleg), dann nummerierte neue Befunde mit Schwere (hoch/mittel/niedrig), Beleg und
konkretem Änderungsvorschlag, am Ende „Plan umsetzungsreif: ja/nein (mit Bedingungen)“.
```

## Anhang F – Finale Prüfung für Cursor

```text
Du machst die finale, kritische Prüfung eines Plans im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD), bevor er
umgesetzt wird. Maßstab: Der Plan muss lückenlos sein – keine Fehler, keine Widersprüche, keine Unklarheiten, keine
offenen Fragen. Ändere nichts außer deinem Bericht. Sei streng: Lieber ein Befund zu viel als einer zu wenig, aber
jeder Befund braucht einen Beleg.

Lies CLAUDE.md, docs/plan-server-ausfallsicherheit-2026-12-11.md (ganz) und deine drei bisherigen Berichte
(docs/cursor-pruefung-, docs/cursor-nachpruefung-, docs/cursor-pruefung3-server-ausfallsicherheit-2026-12-11.md).

TEIL 1 – Was seit deiner dritten Prüfung geändert wurde
git diff 741e20d abefed6 -- docs/plan-server-ausfallsicherheit-2026-12-11.md
Prüfe die vierte und fünfte Tabelle in Anhang B (P1–P9, T1–T4): Ist jede Lösung richtig und vollständig umgesetzt
(Abschnitt/Zeile nennen)? Hat eine Änderung etwas anderes verschlechtert oder einen früheren Befund wieder geöffnet?

TEIL 2 – Gesamtprüfung, als würdest du den Plan morgen selbst umsetzen
Schreib dir für A1 gedanklich die komplette SQL-Datei und für B2 die deploy.yml-Änderung, und prüfe dabei:
1. Postgres/Supabase: Geht jede Anweisung in A1 genau so? Besonders: der innere BEGIN … EXCEPTION-Block (rollt er
   den INSERT wirklich zurück, und ist der net.http_post-Aufruf darin – Warteschlangen-Eintrag – ebenfalls
   zurückgenommen?); pg_try_advisory_xact_lock innerhalb eines Unterblocks; mehrfacher Aufruf in derselben
   Transaktion (Testvorlage „direkt noch einmal → sperrfrist“); REVOKE/GRANT-Kombination inkl. service_role und
   Default Privileges; Löschen aus cron.job_run_details als postgres; DELETE FROM vault.secrets als Notaus.
2. Die Testvorlagen A4.2 (BEGIN … ROLLBACK, echte Prüfungen vorher löschen): liefern sie in jedem Fall das
   angegebene Ergebnis? Bleibt nach dem ROLLBACK wirklich nichts übrig (auch nichts in net.http_request_queue)?
3. Zeitabläufe: Rechne die Zusage „12–17 Minuten“ nach, auch für Ausfälle, die zwischen Prüfung und Anstoß beginnen,
   während eines Deploys, beim Kaltstart und bei langsamen Antworten (knapp unter/über 15 s).
4. Sicherheit: Kann das Token irgendwo sichtbar werden (eigene Tabellen, cron.job_run_details, Fehlermeldungen,
   Rückgabewerte, Supabase-Logs)? Kann jemand ohne postgres-Rechte einen Anstoß auslösen?
5. Teil B: Ablauf B0 → B1 → F2 → B2 → B3 ohne Lücke? Download, Prüfsumme, Entpacken, PATH, Abbruchbedingungen,
   node-pfad, Rückweg, Updates (F3). Trifft der Ausführbarkeits-Test in B0 wirklich die Frage „darf der Server
   Programme aus dem Home starten“?
6. Vollständigkeit: Sind Abnahme, Risiken, Notaus, Termine, Doku (A5), Reihenfolge A vor B und Anhang D stimmig und
   vollständig? Gibt es irgendeine Stelle, an der der Umsetzende raten oder nachfragen müsste?
7. Projektregeln (CLAUDE.md): SQL wiederholbar mit Kontrollblock, Schalter/Notaus, Push = Deploy, keine Secrets,
   Deutsch.

Schreibe den Bericht nach docs/cursor-pruefung4-server-ausfallsicherheit-2026-12-11.md: zuerst Tabelle P1–P9 und
T1–T4 (bestätigt/teilweise/falsch + Beleg), dann nummerierte neue Befunde mit Schwere (hoch/mittel/niedrig), Beleg
und konkretem Änderungsvorschlag (wörtlicher Ersatztext, wo möglich), am Ende „Plan umsetzungsreif: ja/nein“ –
„ja“ nur, wenn kein Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang G – Fünfte Prüfung für Cursor (Umsetzung Q1–Q7 und komplette Neuprüfung)

```text
Du prüfst einen Plan im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) zum fünften Mal, bevor er umgesetzt wird.
Maßstab: lückenlos – keine Fehler, keine Widersprüche, keine Unklarheiten, keine offenen Fragen, keine Stelle, an der
der Umsetzende raten müsste. Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile
oder offizielle Doku mit Abrufdatum).

Lies CLAUDE.md, docs/plan-server-ausfallsicherheit-2026-12-11.md (ganz) und deinen letzten Bericht
docs/cursor-pruefung4-server-ausfallsicherheit-2026-12-11.md.

TEIL 1 – Claudes letzte Änderungen
git diff f5cbd47 cdd1c04 -- docs/plan-server-ausfallsicherheit-2026-12-11.md
Prüfe jede Zeile der sechsten Tabelle in Anhang B (Q1–Q7): Ist sie wörtlich und vollständig so umgesetzt, wie du es
vorgeschlagen hast (Abschnitt/Zeile nennen)? Hat eine Änderung an anderer Stelle etwas verschlechtert, einen
Widerspruch erzeugt oder einen früheren Befund (1–9, N1–N6, S1–S10, P1–P9, T1–T4) wieder geöffnet?

TEIL 2 – Den kompletten Plan noch einmal von vorn, ohne dich auf frühere Prüfungen zu verlassen
Lies den Plan so, als sähest du ihn zum ersten Mal, und setze ihn gedanklich vollständig um:
1. Schreib dir die SQL-Datei aus A1 Zeile für Zeile im Kopf: Tabellen, Rechte, alle drei Funktionen, Jobs, Aufräumen,
   Kontrollblock, Kopf mit Notaus/Token-Wechsel. Fehlt irgendeine Angabe (Spaltentyp, Standardwert, Index,
   Sortierung, Zeitzone, Rückgabewert), die du für eine eindeutige Umsetzung brauchst? Ist jede Anweisung in
   Supabase/Postgres (pg_cron, pg_net, Vault) gültig?
2. Spiel A2–A5 als Auftraggeber durch: Ist jeder Schritt ohne Rückfrage ausführbar? Liefern die Testvorlagen A4.2
   in jedem Fall das angegebene Ergebnis?
3. Schreib dir die deploy.yml-Änderung aus B2 im Kopf (beide Wege) und spiel B0, B1, F2, B3 und den Rückweg durch.
   Was passiert bei jedem möglichen Abbruchpunkt mit der laufenden Website?
4. Zeitabläufe, Sicherheit (Token, Rechte, /rpc), Fehlerfälle, Dauerausfall, Deploy während eines Ausfalls,
   Kaltstart: Gibt es einen Fall, der nicht beschrieben ist oder falsch behandelt wird?
5. Stimmen Ziel, Entscheidungen, Schritte, Abnahme, Risiken, Termine, Anhang D und Historie miteinander überein
   (Zahlen, Namen, Schrittnummern, Pfade, Zeitangaben)?
6. Projektregeln (CLAUDE.md): SQL wiederholbar mit Kontrollblock, Schalter/Notaus, Push = Deploy, keine Secrets,
   Deutsch.

Schreibe den Bericht nach docs/cursor-pruefung5-server-ausfallsicherheit-2026-12-11.md: zuerst Tabelle Q1–Q7
(bestätigt/teilweise/falsch + Beleg), dann nummerierte neue Befunde mit Schwere (hoch/mittel/niedrig), Beleg und
wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur, wenn kein Befund mit Schwere hoch oder
mittel offen ist. Wenn du nichts findest, schreib das ausdrücklich und nenne, was du geprüft hast.
```

## Anhang H – Prüfauftrag für Cursor (Umsetzung A1, SQL-Datei)

```text
Du prüfst die Umsetzung von Schritt A1 im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD), bevor der Auftraggeber
die Datei im Supabase-SQL-Editor ausführt. Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg
(Zeile in der SQL-Datei, Plan-Abschnitt oder offizielle Doku mit Abrufdatum).

Lies CLAUDE.md, docs/plan-server-ausfallsicherheit-2026-12-11.md (vor allem Abschnitt 3, A1–A4, Risiken, Historie mit
den Umsetzungsnotizen) und database/waechter_anstoss_2026-12-11.sql. Vergleiche mit database/social_takt_2026-11-30.sql
und database/social_befehle_2026-12-10.sql (Stil, Vault, Sperre).

Prüfe:
1. Plantreue: Setzt die Datei A1 vollständig und genau um (Tabellen, Rechte, drei Funktionen, Rückgabewörter,
   Reihenfolge Token-Prüfung → Sperre → INSERT → http_post, Fehlerpfad, Sperrfrist nur für 'ausfall', Kaltstart,
   2-Minuten-Regel, Aufräumen, Jobs, Kontrollblock, Kopf mit Anleitung/Notaus/Token-Wechsel, Testvorlagen A4)?
   Sind die Umsetzungsnotizen in der Historie sinnvoll und vollständig genannt?
2. Gültigkeit: Läuft jede Anweisung in Supabase (Postgres 15/17, aktuelle pg_cron-, pg_net- und Vault-Versionen)
   fehlerfrei? Besonders: Signaturen und Parameternamen von net.http_get/net.http_post; Spalten von
   net._http_response; Funktionen aus pg_catalog bei SET search_path = ''; pg_try_advisory_xact_lock mit hashtext;
   RETURN innerhalb des BEGIN … EXCEPTION-Blocks; INSERT … SELECT … WHERE NOT EXISTS … RETURNING INTO;
   has_table_privilege mit 'INSERT,UPDATE,DELETE'; has_function_privilege mit den Signaturen; Cron-Ausdruck
   '2-57/5 * * * *'; DELETE auf cron.job_run_details als postgres; wiederholtes Ausführen der ganzen Datei.
3. Verhalten: Spiel jeden Rückgabewert durch (ok, kein-token, gesperrt, sperrfrist, angestossen, fehler). Liefern die
   Testvorlagen a–d genau das angegebene Ergebnis, und bleibt nach ROLLBACK nichts übrig (auch nicht in
   net.http_request_queue)? Was passiert, wenn während einer Testvorlage gerade ein Job läuft?
4. Sicherheit: Kann das Token irgendwo landen (Tabellen, meldung, cron.job_run_details.return_message, Fehlertexte,
   Logs)? Sind die Funktionen wirklich nur für postgres ausführbar, die Tabellen für anon/authenticated gesperrt und
   für service_role nur lesbar – auch nach erneutem Ausführen der Datei?
5. Projektregeln: wiederholbar, Kontrollblock mit „ok“-Zeilen, deutsche Kommentare, keine Secrets.

Schreibe den Bericht nach docs/cursor-pruefung-sql-waechter-anstoss-2026-12-11.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext (SQL), am Ende „SQL ausführbereit: ja/nein“ – „ja“ nur, wenn
kein Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang I – Prüfauftrag für Cursor (vor dem Push von Teil A)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) alles, was mit dem nächsten Push auf den Hauptbranch
claude/setup-project-structure-5QNOf live geht. Jeder Push ist ein Live-Deploy (.github/workflows/deploy.yml).
Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile).

Umfang: git diff 5704a03 HEAD (Stand der lokalen Commits, Teil A des Plans docs/plan-server-ausfallsicherheit-2026-12-11.md).
Die SQL-Datei database/waechter_anstoss_2026-12-11.sql ist bereits ausgeführt und von dir geprüft
(docs/cursor-pruefung-sql-waechter-anstoss-2026-12-11.md); sie wird nur noch abgelegt.

Prüfe:
1. .github/workflows/waechter.yml: Ist die Datei nach der Änderung gültiges YAML, und hat sich außer den drei
   Kommentarzeilen nichts geändert (Zeitplan, workflow_dispatch, Concurrency, Schritte)? Bleibt workflow_dispatch
   erhalten – davon hängt der Anstoß aus Supabase ab?
2. CLAUDE.md: Sind die neuen Sätze (Scheduling, Termine) sachlich richtig und passend zu Plan und SQL-Datei
   (Token-Name, Ablauf 12.12.2027, Erneuern bis 28.11.2027, Dateinamen)? Ist sonst nichts verändert?
3. Plan: Stimmen Status und Historie mit den tatsächlichen Ergebnissen überein (A2, A3, A4.1–A4.4, Nebenbefund
   GitHub-Zeitplan, A5)? Ist klar, was noch offen ist (A4.2 d nicht ausgeführt, A4.5-Schlussblick, Teil B)?
4. Enthält irgendeine der Dateien ein Geheimnis (Token, Schlüssel, Passwort) oder einen Wert, der nicht ins
   öffentliche Repo gehört?
5. Gibt es durch den Push ein Risiko für die laufende Website oder die Jobs (außer dem normalen Neustart beim
   Deploy)?

Schreibe den Bericht nach docs/cursor-pruefung-push-teil-a-2026-12-12.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und Ersatztext, am Ende „Push freigabefähig: ja/nein“ – „ja“ nur, wenn kein Befund mit
Schwere hoch oder mittel offen ist.
```

## Anhang J – Prüfauftrag für Cursor (Umsetzung B2, deploy.yml)

```text
Du prüfst die Umsetzung von Schritt B2 im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD), bevor sie gepusht wird.
Jeder Push auf claude/setup-project-structure-5QNOf ist ein Live-Deploy – und diese Änderung steckt im Deploy selbst.
Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile oder offizielle Doku mit
Abrufdatum).

Lies CLAUDE.md, docs/plan-server-ausfallsicherheit-2026-12-11.md (F2, F3, B0–B3, Historie mit dem B0-Ergebnis und den
Umsetzungsnotizen zu B2), .github/workflows/deploy.yml (ganz), web/deploy/website.sh und web/deploy/jail-shim.cjs.
Umfang der Änderung: git show 6c1937c -- .github/workflows/deploy.yml

Prüfe:
1. Plantreue: Setzt der neue Block B2 vollständig um (Architektur-Abbildung, Download, Prüfsumme, Entpacken in
   Zwischenordner, innerer Ordner, PATH vor dem uv-Teil, node -v = v22, npm aus demselben Ordner, Abbruch vor git
   pull)? Sind die Abweichungen (feste Prüfsumme statt SHASUMS256.txt, Python statt sha256sum, npm nur per Pfad
   geprüft) richtig begründet und mindestens so sicher?
2. Korrektheit unter set -e (Zeile 96) in bash über appleboy/ssh-action: Bricht jeder Fehlerfall sauber ab (Download,
   Prüfsumme, tar, mv, falsche Version)? Gibt es Befehle, deren Fehlschlag set -e nicht erkennt (Pipes, Befehls-
   ersetzung in Bedingungen, case)? Ist der Block wiederholbar (zweiter Deploy: Ordner vorhanden → kein Download)?
   Was passiert bei einem abgebrochenen Lauf (halber Zwischenordner, halber Zielordner)?
3. Stimmt die Prüfsumme für node-v22.24.0-linux-x64.tar.gz mit https://nodejs.org/dist/v22.24.0/SHASUMS256.txt überein?
   Ist 22.24.0 die aktuelle 22er-Version?
4. Wechselwirkungen: LD_LIBRARY_PATH (~/.local/lib) vor dem Node-Start – kann das Node 22 stören? node-pfad (Z. nach
   dem Block) zeigt danach auf Node 22 – startet website.sh (Wächter, Schleife, nach Hoster-Neustart) damit korrekt?
   npm ci/Build mit Node 22 und jail-shim.cjs; sharp; Concurrency mit dem Wächter.
5. Rückweg: Reicht ein Revert dieses Commits + Push wirklich, um sauber auf Node 20 zurückzukommen?
6. Abnahme B3: Was genau soll nach dem Deploy geprüft werden, und fehlt dafür etwas?

Schreibe den Bericht nach docs/cursor-pruefung-b2-node22-2026-12-12.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „B2 pushbereit: ja/nein“ – „ja“ nur, wenn kein Befund
mit Schwere hoch oder mittel offen ist.
```
