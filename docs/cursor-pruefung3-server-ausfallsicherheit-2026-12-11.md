# Cursor-Prüfung 3: Plan Server-Ausfallsicherheit (11.12.2026)

Grundlage: `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Stand Eigenprüfung S1–S10),
`docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md`,
`docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md`,
`git diff 5edf96c 0b76d4c -- docs/plan-server-ausfallsicherheit-2026-12-11.md`,
Code/Workflows wie unten belegt. Offizielle Docs abgerufen 11.12.2026.
Kein Code geändert außer diesem Bericht.

## TEIL 1 – Tabelle S1–S10

| Nr. | Urteil | Befund stimmt? | Lösung im Plan | Frühere Befunde wieder offen? |
|---|---|---|---|---|
| **S1** | **bestätigt** (mit Ergänzung → neuer Befund 1) | Ja. Funktionen in `public` sind über PostgREST `/rpc` erreichbar, sobald `EXECUTE` für API-Rollen gilt. Supabase vergibt per Default `EXECUTE` an `anon`/`authenticated`/`service_role` und Postgres zusätzlich an `PUBLIC` ([Securing your API](https://supabase.com/docs/guides/api/securing-your-api), [Database functions](https://supabase.com/docs/guides/database/functions), Abruf 11.12.2026). | A1 Z. 62–64: `REVOKE EXECUTE … FROM PUBLIC, anon, authenticated` + Kontrollzeile – Richtung richtig. **Unvollständig:** `service_role` fehlt im REVOKE (Default-Grant bleibt). | Nein |
| **S2** | **bestätigt** | Ja. Kein Workflow ruft `website.sh stopp` auf: `waechter.yml` Z. 29 nur `website.sh` (Wächter-Modus); `deploy.yml` Z. 270 nur `neustart`; `diagnose.yml` nur lesen. `stopp` existiert nur im Skript (`website.sh` Z. 126–128). | A4 Z. 98–111: ROLLBACK-Probe + `p_test` + Beleg Handstart 11.12. – richtig und durchführbar. | Nein (ersetzt die alte Positiv-Probe aus Befund 9/N sinnvoll) |
| **S3** | **bestätigt** | Ja. Früher fehlte die konkrete Test-API. | A1 Z. 73–87: `waechter_anstossen(p_test)` mit festen Rückgabewörtern; A4.2–A4.3 nutzen sie. | Nein |
| **S4** | **bestätigt** | Ja. pg_net: eigene `headers` ersetzen die Vorgabe; ohne `Content-Type` riskant für JSON-Body (Supabase pg_net Docs). | A1 Z. 81–83: `Content-Type: application/json` ausdrücklich. | Nein |
| **S5** | **bestätigt** | Ja. Frühere Home-Kopie ohne Update-Pfad. | F3 Z. 48; B2 Z. 131–135; A5/CLAUDE Termine. | Nein |
| **S6** | **bestätigt** | Ja. „Je nach Antwort“ war offen. | F2 Z. 47 (1)–(3); B1 + Anhang D. | Nein |
| **S7** | **bestätigt** (Arch-Mapping → neuer Befund 2) | Ja. Offizielle Node-22-Linux-Binaries: glibc ≥ 2.28 ([nodejs/node BUILDING.md v22.x](https://github.com/nodejs/node/blob/v22.x/BUILDING.md), Abruf 11.12.2026). Halbes Entpacken: Risiko real. | B0 glibc/tar/curl; B2 Zwischenordner + SHA256 – gut. **Lücke:** `linux-<arch>` ohne Abbildung `x86_64`→`x64`, `aarch64`→`arm64`. | Nein |
| **S8** | **bestätigt** | Ja. Deploy baut bei laufender Website (`deploy.yml` Z. 268–270); Concurrency `website-server` (`waechter.yml` Z. 12–15, `deploy.yml` Z. 8–11). | Absatz Z. 116–120 + B3 Zeitfenster – stimmig, Anstoß während Deploy harmlos. | Nein |
| **S9** | **bestätigt** | Ja. Reihenfolge/Notaus/Token-Wechsel/Aufbewahrung/Rebase fehlten. | Abschnitt 2 Z. 34–35; E5; E3 `update_secret`; A1 7/90 Tage; A5 `git pull --rebase`. | Nein |
| **S10** | **bestätigt** | Ja. Früher „etwa 15 Min“ ohne Rechnung. | Abschnitt 2 Z. 28–31: 12–17 Min mit Rechnung – konsistent mit `*/5` und `2-57/5`. | N6 bleibt geschlossen |

**Frühere Befunde 1–9 und N1–N6:** Durch die Eigenprüfung **nicht wieder geöffnet**. N1 (2 Min ohne Antwort), N2 (Prüfung ohne Token), N3 (Lock-Reihenfolge), N4 (`meldung`), N5 (PATH) stehen in A1/B2 weiterhin.

Hinweis Anhang B erste Tabelle Z. 207: Verweis „A3.4“ ist veraltet (heute A4.4) – nur redaktionell.

---

## TEIL 2 – Neue Befunde (Umsetzungsreife)

### 1. mittel · A1 Z. 62–64 (Rechte) · `REVOKE` ohne `service_role` lässt Default-Grant stehen

Supabase Default: neue Funktionen in `public` bekommen `EXECUTE` für `anon`, `authenticated` **und** `service_role` (Docs „Securing your API“, Abruf 11.12.2026). Plan entzieht nur `PUBLIC`/`anon`/`authenticated`. Mit dem Service-Role-Key (steht u. a. in Deploy-Secrets / `web/.env.local`) wäre `POST /rest/v1/rpc/waechter_anstossen` mit `p_test:true` weiterhin möglich → Workflow-Spam.

`REVOKE … FROM PUBLIC` ist nötig (Postgres-Global-Default); allein reicht er nicht gegen die expliziten Grants an die API-Rollen.

**Vorschlag:** Explizit auch `REVOKE EXECUTE ON FUNCTION … FROM service_role;` (pg_cron/`postgres` behält Eigentümerrechte). Kontrollblock: `has_function_privilege('anon'|…|'service_role', …, 'EXECUTE') = false`. Optional analog `REVOKE ALL ON TABLE … FROM service_role` für die beiden Tabellen, wenn sie nicht über die API gebraucht werden (Service-Role umgeht RLS sonst).

### 2. mittel · B2 Z. 131–135 (Download-URL) · Architektur-Namen von `uname -m` ≠ Node-Dist-Namen

Node-Dist heißt `linux-x64` / `linux-arm64`, nicht `linux-x86_64` / `linux-aarch64`. Plan schreibt `linux-<arch>` ohne Mapping. Falscher Dateiname → Download scheitert oder (schlimmer) manuelles Raten.

**Vorschlag:** In B2 verbindlich: `uname -m` → `x86_64`⇒`x64`, `aarch64`/`arm64`⇒`arm64`; alles andere → Abbruch mit Meldung (F2.3). Prüfsummenzeile in `SHASUMS256.txt` muss denselben Dateinamen treffen.

### 3. mittel · A1 Z. 76–85 (INSERT dann `http_post`) · Fehler in `http_post` sperrt 15 Minuten ohne Anfrage

Reihenfolge: Lock → `INSERT … RETURNING` → nur dann `http_post`. Wirft `http_post` (Extension weg, Vault-Lesen scheitert mit Exception, …), bleibt die Anstoß-Zeile stehen, `request_id`/`http_status` leer, und `WHERE NOT EXISTS (… 15 Minuten)` blockiert echte Ausfall-Anstöße.

**Vorschlag:** In derselben Transaktion `EXCEPTION WHEN OTHERS`: Anstoß-Zeile löschen oder `http_status`/`meldung` setzen und **nicht** zur Sperrfrist zählen (Sperre nur für Zeilen mit gesetzter `request_id` oder `http_status IS NOT NULL` / Grund erfolgreich angestoßen). Rückgabe z. B. `fehler`. In Risiken kurz nennen.

### 4. niedrig · E3/E5 (`vault.update_secret` / `delete_secret`) · Aufrufsignatur unklar

Projekt-Vorbild `docs/social-schritt8-anleitung-2026-11-30.md` Z. 79:
`vault.update_secret((SELECT id FROM vault.secrets WHERE name = '…'), 'NEUER_WERT')`.
Plan E3/E5 nennt nur `vault.update_secret(...)` / `delete_secret(...)` ohne `id`-Lookup.

**Vorschlag:** Im SQL-Kopf die exakten Befehle wie in der Social-Anleitung (über `vault.secrets`/`name`) eintragen – sonst stolpert A3/Notaus.

### 5. niedrig · A1 / Kaltstart · Weniger als zwei abgeschlossene Prüfungen → kein Anstoß

Nach A2 gibt es kurz 0–1 abgeschlossene Zeilen. `waechter_anstossen` braucht zwei abgeschlossene Fehlschläge → Ausfall in den ersten ~10 Minuten nach dem allerersten Prüf-Job wird erst verzögert erkannt. Danach normal (12–17 Min).

**Vorschlag:** Ein Satz in A1 oder Risiken: „Solange weniger als zwei abgeschlossene Prüfungen existieren, keine Anstöße (Kaltstart).“ Abnahme A4.1 (30 Min, sechs Zeilen) deckt den Normalbetrieb.

### 6. niedrig · A4.3 / Sperrfrist nach Test · `p_test`-Anstoß zählt für 15-Minuten-Fenster

Nach dem echten Test-Anstoß liefert der nächste Aufruf `sperrfrist` – auch bei gleichzeitigem echtem Ausfall. Für die Probe ok, im Dauerbetrieb selten.

**Vorschlag:** Sperrfrist nur auf `grund = 'ausfall'` beziehen **oder** in A4.3 vermerken: Positiv-Probe A4.5 (24 h) erst nach Ablauf der 15 Minuten starten / Testzeitfenster ohne produktiven Ausfall wählen.

### 7. niedrig · GitHub Token / API · Actions: Write + 1 Jahr – ok; Feinschliff

Fine-grained: für `workflow_dispatch` reicht Actions Write (GitHub REST Docs, Abruf 11.12.2026). Max. konfigurierbare Laufzeit: bis **366 Tage** / „up to 1 year“ ([Managing PATs](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), Credential-Types-Tabelle; Abruf 11.12.2026). „1 Jahr“ im Plan ist korrekt; UI-Wert ggf. 366 Tage wählen.

`X-GitHub-Api-Version: 2022-11-28` funktioniert; neueres Datum in aktuellen Docs ist optional.

### 8. niedrig · Teil B / Rückweg & Hoster-Neustart · im Kern vollständig

- `node-pfad` persistiert auf Disk (`deploy.yml` Z. 255, `website.sh` Z. 29–32) → nach Hoster-Neustart findet die Schleife Node 22, sobald der Wächter sie startet – sofern Home-Install nicht gelöscht wurde.
- Rückweg Revert + Push baut mit `/usr/bin` neu – vollständig; liegengelassene `~/node/v22…` stört nicht, wenn `PATH`/`node-pfad` nicht mehr darauf zeigen.
- `jail-shim.cjs` (Z. 1–24): keine Node-22-Inkompatibilität ersichtlich – Plan ok.
- `/api/events` existiert (`web/app/api/events/route.ts`) – Abnahme B3 ok.

Kein neuer Blocker.

### 9. niedrig · Projektregeln / Abnahme / Reihenfolge · vereinbar

SQL wiederholbar + Kontrollblock + Notaus E5 + Prüfung ohne Secret (N2) + Push=Deploy (A5/B0/B2) + keine Secrets im Repo: ok. Reihenfolge A vor B: sinnvoll. Anhang D: brauchbar; zweite Frage zum 11.12. hilft der Ursachenklärung.

`robots.txt` über Next: `web/app/robots.ts` – E2 korrekt. Außenprüfung Wächter: `waechter.yml` Z. 35 `https://diesdas.events/robots.txt` – gleiche URL.

---

## Kurzantworten zu den Prüffragen (2)

1. **Supabase-Rechte:** `SECURITY INVOKER` + `search_path = ''` + voll qualifizierte Namen: gut. pg_cron als `postgres` kann Vault/`net` nutzen wie beim Takt. REVOKE muss **PUBLIC + anon + authenticated + service_role** abdecken (Befund 1). RLS ohne Policies + REVOKE auf Tabellen: gut für Data API.
2. **pg_net:** Requests starten erst nach **Commit** (Grundlage A4.2 ROLLBACK – gültig). `_http_response`: `id`, `status_code`, `content`, `timed_out`, `error_msg`, `created` (u. a. headers/content_type) – Docs. Timeout 15 s ohne Antwort: typisch `timed_out` und/oder `error_msg`, `status_code` NULL; Plan wertet das als Fehlschlag – plus 2-Minuten-Regel.
3. **Zwei abgeschlossene Prüfungen:** Kaltstart-Lücke (Befund 5); Deploy-Flackern → ggf. Anstoß, aber harmlos (Z. 116–120). Gesunde Website → kein Anstoß. Hoster-Kill → Fehlschläge → Anstoß – Zielpfad.
4. **Lock + INSERT + post:** Mit Advisory-Lock rennfrei genug. `http_post`-Exception nach INSERT: Befund 3.
5. **GitHub:** Actions R/W reicht; 1 Jahr/366 Tage ok (Befund 7).
6. **Teil B / F2:** Entscheidungsregel vollständig; glibc ≥ 2.28 belegt; Download-Ablauf mit SHA256/Zwischenordner gut; Arch-Mapping fehlt (Befund 2); Rückweg/node-pfad ok.
7. **Abnahme/Risiken/Termine:** Stimmig; Test-Sperrfrist (Befund 6) und Vault-SQL-Signatur (Befund 4) nachschärfen.
8. **CLAUDE.md-Regeln:** Erfüllt, sofern SQL-Kopf Notaus/Kontrollblock wie beschrieben kommt.

## Fazit

**Plan umsetzungsreif: ja (mit Bedingungen)**

Vor Umsetzung A1/B2 noch einarbeiten (keine Grundsatzänderung):

1. **EXECUTE auch von `service_role` entziehen** (+ Kontrollblock) – Befund 1.  
2. **Architektur-Mapping** für Node-Download festschreiben – Befund 2.  
3. **Fehlerpfad nach `INSERT`:** bei Fehlschlag von `http_post` Zeile zurücknehmen oder von der 15-Minuten-Sperre ausnehmen – Befund 3.

Die drei Punkte sind klein und in A1/B2 in wenigen Sätzen klärbar. S1–S10 der Eigenprüfung sind inhaltlich richtig; frühere Cursor-Befunde bleiben geschlossen. Nach Einarbeiten der Bedingungen: Freigabe und Umsetzung, danach geplante SQL-/Deploy-Prüfung (Plan Abschnitt 7).
