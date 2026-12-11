# Cursor-Nachprüfung: Plan Server-Ausfallsicherheit (11.12.2026)

Grundlage: überarbeiteter `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Stand nach Cursor-Prüfung,
Anhang B), erster Bericht `docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md`, `CLAUDE.md`.
Kein Code geändert außer diesem Bericht.

## 1. Anhang B – Umsetzung der Befunde 1–9

| Nr. | Umgesetzt? | Beleg im Plan | Lücke |
|---|---|---|---|
| 1 | **ja** | E2 Z. 37; A1 Z. 52–60; Anhang B Z. 143 | – |
| 2 | **ja** | E3 Z. 38; A1 Z. 66–71; A3.4 Z. 80; Risiken Z. 114–118; Anhang B Z. 144 | – |
| 3 | **ja** | A1 Z. 61–63; Concurrency Z. 84–86; Anhang B Z. 145 | – |
| 4 | **ja** | B0 Z. 90–92; B2 Z. 94–99; B3 Z. 100–103; Anhang B Z. 146 | – |
| 5 | **ja** | E1 Z. 36; E2 Z. 37; Anhang B Z. 147 | – |
| 6 | **ja** | Abschnitt 1 Z. 11–17; Anhang B Z. 148 | – |
| 7 | **ja** | F1 Z. 40; Anhang B Z. 149 | – |
| 8 | **ja** | A1 Z. 67; A3 Z. 76–77; Anhang B Z. 150 | – |
| 9 | **größtenteils** | Schalter A1 Z. 70–71; Positiv-Probe A3.3 Z. 78–79 + Abnahme Z. 107–108; EBADENGINE Abnahme Z. 109; Token-Ablauf A0/A4/Risiken Z. 121–122; Doku-Push A4 Z. 82 | Cockpit bei 401 nur „später“ (Risiken Z. 122) – für die Freigabe ok. Tabellenspalten vs. „gekürzte Fehlermeldung“: siehe Befund 4 unten. |

Die vier Freigabe-Bedingungen des ersten Berichts (request_id-Tabelle, Token-Risiko, atomare Sperre, Node-Rückweg/`node -v`) sind im Plantext adressiert.

## Befunde der Nachprüfung

### 1. mittel · A1 Z. 59–61 („zwei neueste … mit Ergebnis“) · Hängender pg_net-Worker → Ausfall wird übersehen

Ablauf laut Plan: Prüfung speichert nur `request_id`; Ergebnis kommt asynchron in `net._http_response` (nach Commit
der Cron-Transaktion; Worker startet Requests erst dann – Supabase pg_net Docs). Nachtragen „im selben Lauf“ betrifft
sinnvollerweise **ältere** offene IDs; die gerade erzeugte Anfrage ist in derselben Transaktion noch nicht beantwortbar.
Das 2-Minuten-Offset des Anstoß-Jobs reicht für das Zeitlimit 15 s und die TTL 6 h unter Normalbedingungen.

**Fehlerfall:** Liefert der Worker nie eine Zeile zu einer `request_id` (Worker hängt, Instanz-Problem), bleiben Zeilen
in `waechter_pruefungen` ohne Ergebnis. Der Anstoß nimmt nur Prüfungen **mit** Ergebnis. Dann gelten weiter die letzten
zwei alten HTTP-200-Zeilen → **kein Anstoß**, obwohl neue Prüfungen „offen“ sind und die Website down sein kann.
Das widerspricht dem Ziel „spätestens etwa 15 Minuten“ (Z. 28–29).

**Vorschlag:** Beim Nachtragen bzw. vor der Auswahl der zwei Prüfungen: eigene Zeilen ohne Ergebnis, deren `zeit` älter
als z. B. **2 Minuten** ist, als Fehlschlag werten (`fehler = 'keine Antwort'`, `timed_out = true` oder synthetischer
Status). Optional zusätzlich: wenn unter den letzten N Prüfungen mindestens zwei „offen und zu alt“ sind, ebenfalls
anstoßen. In A1 und Abnahme aufnehmen.

### 2. mittel · A1 Z. 70–71 (Schalter: Prüfung nur mit Vault-Token) · Überwachung vor Token / nach Ablauf blind

GET auf `robots.txt` braucht kein GitHub-Token. Koppelt man beide Jobs an `github_waechter_token`, gibt es vor A0 und
nach Token-Ablauf **keine** Einträge in `waechter_pruefungen` – Ausfälle sind in der eigenen Tabelle unsichtbar, bis
jemand das Vault repariert. Der GitHub-Zeitplan bleibt als Netz, aber genau dessen Ausfall war der Anlass.

**Vorschlag:** Job `website-pruefen` **immer** laufen lassen (nur GET + eigene Tabelle). Nur `waechter-anstossen`
(und der `http_post`) an `WHERE EXISTS (Vault …)` binden. Passt besser zu E4 (Protokoll) und zum Risiko
„Token abgelaufen“ (Z. 121–122): Prüfungen zeigen weiter Fehlschläge, Anstöße schlagen mit 401 fehl bzw. unterbleiben.

### 3. niedrig · A1 Z. 61–63 (atomare Sperre) · `INSERT … WHERE NOT EXISTS` allein ist nicht immer rennfrei; Lock ist sinnvoll

Unter `READ COMMITTED` können zwei gleichzeitige Transaktionen beide „kein Anstoß in 15 Min“ sehen und beide
einfügen, wenn Prüfung und Insert nicht hinter **einer** Sperre liegen. `pg_try_advisory_xact_lock` (Plan Z. 62–63)
schließt das – beibehalten. Ein Zeit-Slot-Unique-Index ist möglich, aber umständlicher (Slot-Berechnung, Fehlschläge
bei bewusstem Doppeltest). **Keine Planänderung nötig**, außer klarzustellen: zuerst Advisory-Lock, dann
`INSERT … WHERE NOT EXISTS`, dann erst `http_post` (nur wenn `INSERT` eine Zeile lieferte) – Reihenfolge schon angedeutet,
in der SQL-Umsetzung verbindlich machen.

### 4. niedrig · A1 Z. 53–54 vs. Z. 69 · Spalte für GitHub-Fehlermeldung fehlt in der Tabellenskizze

`waechter_anstoesse` ist skizziert als `(zeit, grund, request_id, http_status)`. Z. 69 erlaubt „höchstens eine gekürzte
Fehlermeldung von GitHub“, ohne Spalte. `cron.job_run_details` speichert typischerweise Status/`return_message` des
SQL-Jobs, nicht die Bearer-Kopfzeile – unkritisch, solange das SQL das Token nicht in `RAISE`/`NOTICE` schreibt.

**Vorschlag:** Entweder Spalte `meldung text` (gekürzt, nie Header) ergänzen oder den Satz zu Fehlermeldungen streichen
und nur `http_status` führen. In der SQL-Datei: kein Log des Authorization-Headers.

### 5. niedrig · Teil B Z. 94–103 · B2/B3 vollständig genug; ein Deploy-Detail nennen

PATH für die ganze SSH-Sitzung, `node -v` vor `npm ci`, Neu-Build wegen `sharp`, Rückweg = Revert + voller Redeploy:
ausreichend. `website.sh` muss für Teil B nicht umgebaut werden, solange Deploy `~/bin/node-pfad` schreibt (tut es
heute, `deploy.yml`).

**Vorschlag (ein Satz in B2):** `PATH` so setzen, dass `node` **und** `npm` aus demselben Node-22-Baum kommen, und
zwar **vor** dem bestehenden `PATH`-Anteil für `uv`/Python, damit nicht aus Versehen `/usr/bin/npm` mit
`~/node22/bin/node` gemischt wird. B0-Test „Binary aus Home ausführbar“ bleibt die Voraussetzung für den Home-Install-Weg.

### 6. niedrig · Ziel Z. 28–29 / A3.3 · „etwa 15 Minuten“ ist konsistent – außer bei Befund 1

Die Verschiebung von „~10“ auf „~15 Minuten“ (zwei Prüfungen à 5 Min + Offset + Wächter-Lauf) ist schlüssig und zur
Abnahme A3.3 passend. Kein Widerspruch zur Überarbeitung **sofern** offene Prüfungen ohne Antwort als Fehlschlag
zählen (Befund 1). Sonst ist die 15-Minuten-Zusage unter Worker-Störung falsch.

## Kurz zu A1-Technik (ohne eigenen Befund)

- **Zuordnung über `request_id`:** Ja, das ist die richtige und gegen `social-takt` isolierte Methode. Antwort erscheint
  nach Commit + Worker; 2 Minuten später bei 15 s Timeout und TTL 6 h ist unter Normalbetrieb zuverlässig.
- **Token dauerhaft in eigenen Tabellen:** Nein, laut Plan nicht. Kurz in `http_request_queue`: akzeptiert und
  dokumentiert (E3, Risiken).
- **GitHub-API / Concurrency / Node 22 / Anhang B 1–8:** Keine neuen Widersprüche gegenüber dem ersten Bericht.

## Fazit

**Plan freigabefähig: ja (mit Bedingungen)**

Vor Freigabe noch einarbeiten (klein, aber für die 15-Minuten-Zusage wichtig):

1. **Offene Prüfungen ohne Antwort** nach kurzer Frist (z. B. 2 Minuten) als Fehlschlag werten (Befund 1).
2. **Prüf-Job vom Vault-Token entkoppeln** – nur der Anstoß braucht das Token (Befund 2).

Optional (niedrig): Spalte/`meldung` klarziehen (Befund 4), PATH-Reihenfolge Node vor uv in B2 (Befund 5).

Danach Freigabe möglich; die SQL-Datei wie in Plan Abschnitt 7 nach der Umsetzung erneut prüfen (request_id,
Alter-ohne-Antwort, Lock-Reihenfolge, kein Token in Tabellen/Logs).
