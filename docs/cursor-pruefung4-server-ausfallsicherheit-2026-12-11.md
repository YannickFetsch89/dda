# Cursor-Prüfung 4 (final): Plan Server-Ausfallsicherheit (11.12.2026)

Grundlage: `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Stand nach P1–P9 / T1–T4),
`docs/cursor-pruefung-server-ausfallsicherheit-2026-12-11.md`,
`docs/cursor-nachpruefung-server-ausfallsicherheit-2026-12-11.md`,
`docs/cursor-pruefung3-server-ausfallsicherheit-2026-12-11.md`,
`git diff 741e20d abefed6 -- docs/plan-server-ausfallsicherheit-2026-12-11.md`,
Code/Workflows und offizielle Docs (Abruf 11.12.2026).
Kein Code geändert außer diesem Bericht.

Maßstab laut Auftrag: „Plan umsetzungsreif: ja“ nur, wenn kein Befund **hoch** oder **mittel** offen ist.

## TEIL 1 – Tabelle P1–P9 und T1–T4

| Nr. | Urteil | Lösung umgesetzt? | Beleg | Frühere Befunde wieder offen? |
|---|---|---|---|---|
| **P1** | **bestätigt** | ja, vollständig | A1 Z. 56–58 (`REVOKE ALL … service_role` + `GRANT SELECT`), Z. 65–68 (`REVOKE EXECUTE … service_role`), Z. 104–107 (Kontrollblock inkl. `service_role`) | Nein (schließt Lücke aus Prüfung 3 / S1) |
| **P2** | **bestätigt** | ja, vollständig | B2 Z. 152–154: `x86_64`→`x64`, `aarch64`/`arm64`→`arm64`, sonst Abbruch | Nein |
| **P3** | **bestätigt** | ja, vollständig | A1 Z. 94–98: `BEGIN … EXCEPTION`, INSERT rollt zurück, `grund='fehler'`, nur `SQLSTATE`; Risiken Z. 195–197 | Nein |
| **P4** | **bestätigt** | ja | E3 Z. 43: `vault.update_secret((SELECT id …), …)`; E5 Z. 45: `DELETE FROM vault.secrets WHERE name = …` (Supabase Vault Docs / Issue-Praxis, Abruf 11.12.2026) | Nein |
| **P5** | **bestätigt** | ja | A1 Z. 80–81 (Kaltstart = kein Ausfall); A4.2 Z. 121 (Variante „nur eine Prüfung → ok“) | Nein |
| **P6** | **bestätigt** | ja | A1 Z. 84–86 (Sperrfrist nur `grund='ausfall'`; Test sperrt nicht); Sperrfrist-Probe in A4.2 Z. 119, nicht mehr nach A4.3 | Nein |
| **P7** | **bestätigt** (Wortlaut → neuer Befund 3) | ja inhaltlich | E3 Z. 43: **366 Tage**; GitHub `expires_in` 1–366 bzw. Credential-Types „up to 1 year“ (Abruf 11.12.2026) | Nein |
| **P8** | **bestätigt** | keine Änderung nötig | Teil B / Rückweg unverändert stimmig (`node-pfad` `deploy.yml` Z. 255, `website.sh` Z. 29–32) | Nein |
| **P9** | **bestätigt** | ja | Hinweis Anhang B Z. 238–239 zur alten Nummerierung A3/A4 | Nein |
| **T1** | **bestätigt** | ja | A4.2 Z. 115–117: jeder Block löscht zuerst echte Prüfungen, dann ROLLBACK | Nein |
| **T2** | **bestätigt** | ja | A1 Z. 60–62, 96–97: nur `SQLSTATE`, nie `SQLERRM` | Nein |
| **T3** | **bestätigt** | ja | A1 Z. 63–64: eigene `cron.job_run_details` nach 7 Tagen; `postgres` darf löschen ([Supabase KB pg_cron](https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect-916576), Abruf 11.12.2026) | Nein |
| **T4** | **bestätigt** | ja | B2 Z. 155–160: `tar.gz`, fester Absolutfad, Zwischenordner; B0 Z. 144–146: `gzip`/`sha256sum` | Nein |

**Überarbeitung insgesamt:** P1–P9 und T1–T4 sind im Plantext richtig eingearbeitet. Frühere Befunde 1–9, N1–N6, S1–S10 und die drei Bedingungen aus Prüfung 3 sind **nicht** wieder geöffnet. Neue Lücken betreffen nur die Feinheiten unten (Befunde 1–2).

---

## TEIL 2 – Neue Befunde (finale Umsetzungsreife)

### 1. mittel · A1 Z. 83 · Advisory-Lock-Schlüssel ist Platzhalter – Umsetzender muss raten

Text: `pg_try_advisory_xact_lock(<feste Zahl>)`. Es gibt im Repo bereits einen Advisory-Lock
(`database/social_befehle_2026-12-10.sql` Z. 62: `pg_advisory_xact_lock(hashtext('social_befehle_monatsdeckel'))`).
Ohne festgelegten Schlüssel kollidiert eine willkürliche Zahl theoretisch mit anderen Locks; vor allem muss der
Umsetzende nachfragen oder raten – Verstoß gegen „keine offenen Fragen“.

**Ersatztext für A1 Schritt (2):**

> `(2) \`pg_try_advisory_xact_lock(hashtext('waechter_anstossen'))\` (wie \`social_befehle\` mit \`hashtext\`, eigener
> String – ohne Sperre → \`gesperrt\`); der Lock wird **vor** dem inneren \`BEGIN … EXCEPTION\` genommen und bleibt
> bei einem Fehler in (3)/(4) gehalten (Postgres: Locks aus dem äußeren Block überleben die Subtransaction).`

### 2. mittel · B0 Z. 145–146 · Ausführbarkeitstest mit `command -v true` erkennt `noexec` unter Bash nicht zuverlässig

Plan: `cp "$(command -v true)" ~/dda-exec-test`. Unter Bash liefert `command -v true` den Builtin-Namen `true`
(ohne Pfad) – belegt in dieser Umgebung: Ausgabe `true`, `type true` → `shell builtin`. Dann schlägt `cp true …`
fehl bzw. kopiert keine ELF-Binary. Der Test trifft die Frage „darf der Server Programme aus dem Home starten?“
so **nicht**; F2 (2) stützt sich darauf.

**Ersatztext für B0 (Ausführbarkeit):**

> `cp /usr/bin/true ~/dda-exec-test` (festes ELF, kein \`command -v\` – unter Bash ist \`true\` ein Builtin),
> \`chmod +x\`, ausführen, Exit-Code und stderr ausgeben, Datei löschen; dazu \`mount | grep -E ' /home| / '\`
> (Hinweis auf \`noexec\`). Scheitert das Ausführen mit „Permission denied“ / \`noexec\`, gilt F2 (2) als nicht erfüllt.

### 3. niedrig · E3 Z. 43 · „Höchstwert bei GitHub“ ist für persönliche Konten ungenau

Fine-grained PATs: UI/`expires_in` bis 366 Tage; Credential-Types und neuere Docs erlauben für User-Tokens auch
**keine** Ablaufzeit („up to 1 year, or no expiration“, Abruf 11.12.2026). Org-Default-Maximum 366 Tage ist nicht
dasselbe wie „absoluter Höchstwert“. Die Wahl **366 Tage** im Plan bleibt richtig und konservativ.

**Ersatz:** `Laufzeit **366 Tage** (GitHub-Maximum der Tagesangabe; bewusst kein „no expiration“).`

### 4. niedrig · A1 Z. 94–98 · Queue-Rollback bei EXCEPTION nicht wörtlich gesagt

Subtransaction-Rollback nimmt den `net.http_request_queue`-Eintrag aus `http_post` mit zurück (pg_net: Versand erst
nach Commit der äußeren Transaktion; Savepoint-Rollback verwirft die Queue-Zeile). Plan sagt nur „INSERT … zurück“.
Für die SQL-Umsetzung klar, aber ein Satz spart Fehlannahmen.

**Ergänzung nach Z. 95:**

> `Damit entfällt auch der zugehörige Eintrag in \`net.http_request_queue\` – es geht keine Anfrage an GitHub.`

### 5. niedrig · A4.2 Z. 119 · „derselbe Aufruf direkt noch einmal“ – gleicher BEGIN-Block?

Gemeint: zwei Aufrufe **im selben** `BEGIN … ROLLBACK`-Block (sonst sieht der zweite Aufruf nach ROLLBACK keinen
`ausfall`-Eintrag und liefert erneut `angestossen`). Lesbar, aber knapp.

**Ersatz der Bullet-Zeile:**

> `- im selben \`BEGIN\`-Block: zwei erfundene Prüfungen mit HTTP 502, erster Aufruf → \`angestossen\`, zweiter Aufruf
> unmittelbar danach → \`sperrfrist\`;`

### 6. niedrig · F3 Z. 48 vs. B2 Z. 154–160 · Pfad-Schreibweise inkonsistent

F3: `~/node/v22.x.y/`; B2 verbindlich: `/home/dies_das_duesseldorfadmin/node/v$NODE_VERSION/`. Inhaltlich klar
(B2 gilt fürs Skript); F3 sollte denselben Absolutfad nennen.

### 7. niedrig · B2 Entpacken · innere Ordnerstruktur der Node-Dist nicht genannt

Offizielles `node-v…-linux-x64.tar.gz` entpackt nach `node-v…-linux-x64/`. Plan: Zwischenordner → umbenennen.
Umsetzender muss den inneren Ordner nach
`/home/dies_das_duesseldorfadmin/node/v$NODE_VERSION` schieben (nicht den Zwischenordner selbst als bin-Parent).

**Ergänzung:** nach dem Entpacken den einzigen Unterordner `node-v$NODE_VERSION-linux-$ARCH` nach
`…/node/v$NODE_VERSION` verschieben, Zwischenordner löschen.

---

## Kurzantworten zu den Prüffragen (2)

1. **Postgres/EXCEPTION:** Innerer `BEGIN … EXCEPTION` = Subtransaction; INSERT und `http_post`-Queue rollen bei Fehler
   zurück; `fehler`-Zeile entsteht im Handler danach und zählt nicht zur Sperre. Lock **muss** außerhalb liegen
   (Plan: nur (3)/(4) im Block) – sonst würde der Lock mitrollbacken (Postgres-Docs zu Locks in Exception-Blöcken).
   Zweiter Aufruf in derselben Transaktion: Lock erneut `true` (bereits gehalten); `WHERE NOT EXISTS` sieht den
   ersten `ausfall` → `sperrfrist`. REVOKE inkl. `service_role` + GRANT SELECT: stimmig. `DELETE` auf
   `cron.job_run_details` als `postgres`: erlaubt. `DELETE FROM vault.secrets`: gültiger Notaus (Docs per id;
   per `name` praxisüblich).
2. **A4.2:** Mit vorherigem Löschen der echten Prüfungen und Token im Vault liefern die Varianten die genannten
   Ergebnisse; ROLLBACK entfernt erfundene Zeilen, Anstoß-Zeilen und Queue-Einträge. Nach dem ROLLBACK bleibt nichts
   von der Probe.
3. **12–17 Minuten:** Rechnung Abschnitt 2 hält für den schlechtesten Fall (Ausfall direkt nach erfolgreicher Prüfung).
   Ausfall zwischen Prüfung und Anstoß oft schneller. Kaltstart: bewusst länger, dokumentiert. Deploy-Falschanstoß:
   harmlos (Concurrency). Antwort &lt;15 s / &gt;15 s: Timeout bzw. 2-Minuten-Regel – stimmig.
4. **Sicherheit:** Token nur kurz in `net.http_request_queue` (bekannt, Risiko-Absatz); nicht in eigenen Tabellen,
   Rückgabeworten, `SQLSTATE`, `cron.job_run_details.return_message`. Ohne `postgres` kein `EXECUTE` auf
   `waechter_anstossen` nach REVOKE.
5. **Teil B:** Ablauf B0→B1→F2→B2→B3 geschlossen; Download/SHA256/Zwischenordner/PATH/Abbruch/node-pfad/Rückweg/F3
   ok – mit Befund 2 (B0) und Befund 7 (Entpacken). B0-Test-Idee richtig, Umsetzung mit Builtin falsch.
6. **Vollständigkeit:** Abnahme, Risiken, Notaus, Termine (A5), A vor B, Anhang D stimmig. Offene Umsetzungsfragen
   nur Befunde 1–2 (und Feinschliff 3–7).
7. **CLAUDE.md:** SQL wiederholbar + Kontrollblock, Notaus, Push=Deploy, keine Secrets im Repo, Deutsch – erfüllt.

## Fazit

**Plan umsetzungsreif: nein**

Zwei mittlere Befunde blockieren das „ja“ laut Auftragskriterium:

1. Advisory-Lock-Schlüssel festlegen (`hashtext('waechter_anstossen')`, Lock außerhalb des EXCEPTION-Blocks) – Befund 1.  
2. B0-Ausführbarkeitstest auf `/usr/bin/true` umstellen – Befund 2.

Beide sind Einzeiler im Plan. Nach Einarbeiten (plus optional die niedrigen Punkte 3–7): erneute Kurzbestätigung,
dann Freigabe und Umsetzung; die geplante SQL-/Deploy-Prüfung (Abschnitt 7) bleibt danach sinnvoll.
