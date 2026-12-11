# Cursor-Prüfung 5: Plan Server-Ausfallsicherheit (11.12.2026)

Grundlage: `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Stand nach Q1–Q7),
`docs/cursor-pruefung4-server-ausfallsicherheit-2026-12-11.md`,
`git diff f5cbd47 cdd1c04 -- docs/plan-server-ausfallsicherheit-2026-12-11.md`,
`CLAUDE.md`, Code/Workflows wie unten. Abrufdatum offizieller Docs, soweit neu bezogen: 11.12.2026.
Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## TEIL 1 – Tabelle Q1–Q7

Vergleich mit den wörtlichen Ersatztexten aus Prüfung 4.

| Nr. | Urteil | Umsetzung | Beleg |
|---|---|---|---|
| **Q1** | **bestätigt** | vollständig, inhaltlich wie vorgeschlagen (Schlüssel + Lock vor EXCEPTION) | A1 Z. 83–86: `pg_try_advisory_xact_lock(hashtext('waechter_anstossen'))`, Verweis auf `social_befehle_2026-12-10.sql`, Sperre vor dem inneren Block, bleibt bei Fehler in (3)/(4) gehalten |
| **Q2** | **bestätigt** | vollständig; Zusatz Fallback `/bin/true` verbessert den Vorschlag | B0 Z. 149–152: `cp /usr/bin/true ~/dda-exec-test`, Bash-Builtin-Hinweis, Ersatz `/bin/true`, `chmod +x`, Exit-Code/Fehlerausgabe, bei Fehlschlag F2 (2) nicht erfüllt |
| **Q3** | **bestätigt** | wörtlich | E3 Z. 43: „366 Tage (GitHub-Maximum der Tagesangabe; bewusst kein „no expiration“)“ |
| **Q4** | **bestätigt** | wörtlich | A1 Z. 96–98: Queue-Eintrag entfällt, keine Anfrage an GitHub |
| **Q5** | **bestätigt** | wörtlich | A4.2 Z. 122–123: „im selben `BEGIN`-Block … erster Aufruf → `angestossen`, zweiter … → `sperrfrist`“ |
| **Q6** | **bestätigt** | wörtlich | F3 Z. 48: Ordner `/home/dies_das_duesseldorfadmin/node/v22.x.y/` (wie B2) |
| **Q7** | **bestätigt** | wörtlich | B2 Z. 163–166: Unterordner `node-v$NODE_VERSION-linux-$ARCH` nach `…/node/v$NODE_VERSION` verschieben, Zwischenordner löschen |

**Nebenwirkungen der Überarbeitung:** Keine. Frühere Befunde 1–9, N1–N6, S1–S10, P1–P9, T1–T4 bleiben geschlossen (historische Tabellenzeilen in Anhang B, z. B. S1 ohne `service_role`, sind Absicht; Korrektur steht in P1 und im aktuellen A1-Text).

---

## TEIL 2 – Neue Befunde

**Keine neuen Befunde (weder hoch noch mittel noch niedrig).**

Geprüft und ohne Lücke, an der der Umsetzende raten müsste:

### 1. SQL (A1) – gedanklich vollständig spezifiziert

- Tabellen `waechter_pruefungen` / `waechter_anstoesse`: Spalten und Semantik (Z. 59–64); Typen folgen Projektkonvention (`database/social_befehle_2026-12-10.sql`: `TIMESTAMPTZ`, `UUID`/`DEFAULT`, `TEXT` mit Längen) und pg_net (`request_id` = `bigint` wie `net._http_response.id`). Primärschlüssel/`DEFAULT now()` für `zeit` sind daraus eindeutig; die geplante Umsetzungsprüfung (Abschnitt 7) prüft die SQL-Datei danach.
- Rechte: `REVOKE ALL` inkl. `service_role`, `GRANT SELECT` nur lesen; Funktionen `REVOKE EXECUTE` von `PUBLIC`/`anon`/`authenticated`/`service_role` (Z. 56–68, 107–110) – deckt Supabase-Default-Grants ab.
- Drei Funktionen: Nachtragen (request_id, 2-Minuten-Regel, keine Änderung abgeschlossener Zeilen), Prüfen (GET ohne Token), Anstoßen (Reihenfolge Lock → INSERT → `http_post`, Rückgabewörter, Fehlerpfad, Sortierung `zeit, id`, Kaltstart) – Z. 69–103.
- Jobs `*/5` und `2-57/5`, Aufräumen 7/90 Tage inkl. `cron.job_run_details`, Kontrollblock, Kopf Notaus/Token-Wechsel (E3/E5 wörtlich) – gültig in Supabase (pg_cron/pg_net/Vault wie `social_takt_2026-11-30.sql`).

### 2. A2–A5

- A2: SQL im Projekt `dqckcszxoyaxiwwcgxxk`, Kontrollblock. A3: Token-Klickpfad in SQL-Datei, `vault.create_secret`. A4.1–A4.5: Vorlagen löschen echte Prüfungen, ROLLBACK; Varianten inkl. Sperrfrist im selben Block und Kaltstart; pg_net sendet erst nach Commit. A5: CLAUDE.md, `waechter.yml`-Kopf, `git pull --rebase`, Push=Deploy.

### 3. Teil B / Abbrüche

- B0 lesend + `/usr/bin/true`; B1 Anhang D; F2 (1)–(3); B2 Hoster-PATH bzw. Download/SHA256/Entpacken/Absolutfad/`node -v`+npm vor `git pull`; bei Abbruch vor `git pull`/`npm ci` bleibt die laufende Website auf Node 20 (`deploy.yml` Z. 233–270: `neustart` erst nach Build). `node-pfad` Z. 255; Rückweg Revert+Redeploy Z. 178–180.

### 4. Zeit / Sicherheit / Sonderfälle

- 12–17 Min (Abschnitt 2) mit `*/5` + `2-57/5`; Kaltstart dokumentiert; Deploy-Falschanstoß harmlos (`website-server`, `website.sh` startet antwortende Website nicht neu – Z. 133–134 im Skript); Dauerausfall alle 15 Min gewollt; Token nur kurz in der Queue (Risiken); `/rpc` ohne `postgres` unmöglich nach REVOKE.

### 5. Konsistenz

- Ziel, E1–E5, F1–F3, Schritte, Abnahme, Risiken, Historie, Anhang D: Namen (`github_waechter_token`, Jobnamen, Branch, Repo), Pfade und Zeiten stimmen überein. Schrittnummern-Hinweis Anhang B Z. 251–252.

### 6. CLAUDE.md

- SQL wiederholbar + Kontrollblock, Notaus (E5), Push=Deploy, keine Secrets im Repo, Deutsch – erfüllt.

---

## Fazit

**Plan umsetzungsreif: ja**

Q1–Q7 sind vollständig eingearbeitet; die Komplettprüfung von vorn hat keinen hoch-/mittel-/niedrig-Befund ergeben. Freigabe und Umsetzung (A1 → Cursor-SQL-Prüfung → A2ff.; später B) können folgen.
