# Cursor-Prüfung: Push Teil A Ausfallsicherheit (12.12.2026)

Grundlage: `git diff 5704a03 HEAD` (10 Dateien, +1681/−2), aktuelle
`.github/workflows/waechter.yml`, `CLAUDE.md`, `docs/plan-server-ausfallsicherheit-2026-12-11.md`,
`database/waechter_anstoss_2026-12-11.sql` (bereits ausgeführt; SQL-Prüfung
`docs/cursor-pruefung-sql-waechter-anstoss-2026-12-11.md`), `deploy.yml` (Push = Live-Deploy).
Kein Code geändert außer diesem Bericht.

Maßstab: „Push freigabefähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## Umfang des Diffs

| Datei | Art der Änderung |
|---|---|
| `.github/workflows/waechter.yml` | +3 Kommentarzeilen |
| `CLAUDE.md` | Scheduling-Satz + Termin Token |
| `database/waechter_anstoss_2026-12-11.sql` | neu (bereits in Supabase ausgeführt) |
| `docs/plan-server-ausfallsicherheit-2026-12-11.md` | neu |
| `docs/cursor-pruefung*.md` / `cursor-nachpruefung*.md` (6 Dateien) | neu (Berichte) |

Keine Änderung an `web/`, `deploy.yml`, Python-Pipeline oder anderen Workflows.

## Befunde

### 1. niedrig · Plan Z. 3 / Z. 184 · Status „abgenommen“ vs. Abnahme-Kriterium A4.5

Status (Z. 3): „Teil A umgesetzt und abgenommen (12.12.2026, A4.2 d und A4.5 siehe Historie)“.
Historie (Z. 265–273): A4.2 d nicht ausgeführt; A4.5 Schlussblick folgt.
Abnahme (Z. 184): „A4.1–A4.5 erfüllt“ als Kriterium.

Inhaltlich ist klar, was offen ist (Hinweis im Status + Historie; Teil B offen). Die Abnahme-Zeile liest sich
trotzdem so, als wäre A4.5 schon endgültig erledigt.

**Ersatztext Abnahme A (optional, vor oder nach dem Push):**

> **A:** A4.1–A4.4 erfüllt; A4.2 d bewusst übersprungen (gleiche Logik wie c); A4.5 Schlussblick nach 12.12. 13:20 UTC;
> Kontrollblock nur „ok“; …

Nicht push-blockierend.

---

**Keine Befunde hoch oder mittel.**

### Geprüft ohne Befund

1. **`waechter.yml`:** Diff nur die drei Kommentarzeilen 7–9. YAML gültig (`on:` / `schedule` / `workflow_dispatch`
   unverändert Z. 10–13). Zeitplan `7,22,37,52`, Concurrency `website-server`, beide Steps identisch zu `5704a03`.
   `workflow_dispatch:` bleibt – Voraussetzung für den Supabase-Anstoß (`database/waechter_anstoss_2026-12-11.sql`
   Z. 216, Endpunkt `…/waechter.yml/dispatches`).

2. **`CLAUDE.md`:** Nur Scheduling (Tech-Stack) und Termine geändert. Token-Name `github_waechter_token`, Ablauf
   **12.12.2027**, Erneuern bis **28.11.2027** (= Ablauf − 14 Tage, Plan A5), Verweis auf
   `database/waechter_anstoss_2026-12-11.sql` und Plan – stimmt mit Plan-Historie Z. 262–272 und SQL-Kopf überein.
   Sonst unverändert.

3. **Plan Status/Historie:** A2, A3, A4.1–A4.4, Nebenbefund GitHub-Zeitplan, A5 dokumentiert (Z. 258–273). Offen
   klar: A4.2 d, A4.5-Schlussblick, Teil B (Status Z. 3, Historie Z. 265–273).

4. **Geheimnisse:** Kein echtes Token in Diff-Dateien. SQL nur Platzhalter `HIER_DEN_TOKEN_EINFUEGEN` /
   `NEUER_TOKEN` (Z. 23, 27). Keine Treffer auf `github_pat_` / `ghp_` in Plan/Berichten/SQL.

5. **Deploy-Risiko:** Push löst den normalen Deploy aus (`deploy.yml`: `git pull`, `npm ci`, Build, `website.sh neustart`).
   Inhaltlich keine Laufzeitänderung an Website-Code oder Server-Skripten; `waechter.yml`-Kommentare ändern das
   Actions-Verhalten nicht; die SQL-Logik läuft bereits in Supabase. Risiko = üblicher Deploy-Neustart, sonst keines.

## Fazit

**Push freigabefähig: ja**

Kommentar-only an `waechter.yml`, Doku/SQL/Berichte. `workflow_dispatch` bleibt erhalten. Optional Abnahme-Zeile
nachschärfen (Befund 1, niedrig) – nicht nötig für den Push.
