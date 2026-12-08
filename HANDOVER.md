# DiesDasDüsseldorf – Einstieg für neue Sitzungen

**Stand:** 08.12.2026 · **Repo:** https://github.com/YannickFetsch89/dda · **Hauptbranch:** `claude/setup-project-structure-5QNOf`
(jeder Push darauf ist ein Live-Deploy)

Diese Datei ist nur der Wegweiser. Die frühere, ausführliche Fassung (Stand 27.10.2026, Streamlit-Dashboard, „visual/“-Pipeline,
Deploy noch nicht aktiv) ist überholt und steht im Git-Verlauf.

## Wo steht was?

| Frage | Datei |
|---|---|
| Regeln, Tech-Stack, Befehle, Arbeitsweise, **aktueller Stand** | `CLAUDE.md` |
| Stand und offene Punkte je Bereich | `docs/handoff/<bereich>.md` – magazin, app, spielplatz-guide, scraper, orte-guide, social |
| Pläne mit Entscheidungen, Schritten und Historie | `docs/plan-*.md` |
| Prüfberichte (Cursor) | `docs/cursor-pruefung-*.md` |
| SQL zum Ausführen im Supabase-SQL-Editor | `database/*.sql` |

## Betrieb in Kürze

- **Server:** Timme Hosting Managed VServer, Benutzer ohne root, Projekt unter `/home/dies_das_duesseldorfadmin/dda`,
  Website per `next start` auf 127.0.0.1:3847 hinter nginx, Python 3.11 über `uv`. Deploy und Wächter per GitHub Actions
  über SSH (Secrets `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY`).
- **Datenbank:** Supabase-Projekt `dqckcszxoyaxiwwcgxxk` (eu-central-1). Im selben Konto liegt Ein.Blick – beim
  SQL-Editor immer das Projekt prüfen.
- **Geplante Jobs:** `.github/workflows/` (Scraper, Magazin, Social, Newsletter-Bestätigung, Meldungs-Mail,
  Geburtstagsmail, Website-Wächter). Secrets und Variablen liegen auf GitHub; lokal braucht man sie nur für lokale Läufe.
- **Bekannte Fallstricke:** Server ohne root/apt/crontab; Supabase pausiert bei langer Inaktivität; Python lokal und in
  den Jobs 3.11 (keine 3.12-Syntax).
