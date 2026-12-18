# Prüfauftrag für Cursor: Instagram-Handles, Schritt 4 (Schreiblauf) vor dem Push

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **kleine Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`.
> Grundlage: Plan `docs/plan-orte-instagram-2026-12-16.md` (4.3, F3, F6, Schritt 4, Historie 17.12.), SQL
> `database/orte_instagram_2026-12-17.sql` (vom Auftraggeber ausgeführt, Kontrollblock 9× „ok“; Funktion
> `ort_instagram_kandidaten_setzen` nur für service_role), deine Prüfung der Schritte 2+3
> `docs/cursor-pruefung-instagram-schritt2-3-2026-12-17.md`. Schreibe den Bericht nach
> `docs/cursor-pruefung-instagram-schritt4-2026-12-17.md` (Deutsch; Befunde mit Schwere, Stelle, Fehlerfall,
> „Vorschlag:“; „Geprüft, ohne Befund“; Gesamturteil „pushfähig: ja/nein“). Regeln: `CLAUDE.md`.
>
> Geändert: `scraper/orte/instagram_handles.py`, `.github/workflows/instagram-handles.yml`,
> `tests/test_instagram_handles.py` (46 Tests). Diff gegen `origin/claude/setup-project-structure-5QNOf`.
>
> Prüfpunkte:
> 1. **Nur Kandidaten, nie `orte.instagram`:** `--schreiben` ruft ausschließlich `rpc/ort_instagram_kandidaten_setzen`
>    auf (POST, Service-Key). Gibt es einen anderen Schreibweg (PATCH auf `orte`, andere Tabellen)?
> 2. **Wann nichts geschrieben wird:** Meta-Abgleich abgebrochen (Token/Limit) → gar nichts schreiben, Exit 1; Orte
>    ohne Kandidaten werden nicht angefasst (frühere Kandidaten bleiben); Orte mit gesetztem `orte.instagram` werden
>    gar nicht erst gesucht (und die SQL-Funktion schreibt dort ohnehin nichts). Sinnvoll? Lücken?
> 3. **Verworfene Handles:** `orte_welle1` liest `extras->instagram_verworfen` (Alias `verworfen`), `lauf` filtert sie
>    vor der Meta-Abfrage; die SQL-Funktion filtert zusätzlich. Ist das Lesen robust (kein Array, NULL)?
> 4. **Gruppen-Hinweis (F6):** Je Kandidat kommen `gruppe_orte` und `gruppe_empfehlung` aus `gruppen()` dazu. Passen
>    die Werte zur Whitelist in SQL und TS?
> 5. **Fehler:** HTTP-Fehler je Ort werden gezählt und nur mit Fehlertyp geloggt (keine Schlüssel in Logs), Exit 1 bei
>    Fehlern. Bericht/Job-Zusammenfassung zeigen die Zählung. Reicht das?
> 6. **Workflow:** neue Auswahl `schreiben`; Eingaben weiter nur über die Umgebung, `GRENZE` geprüft, `case` mit
>    Abbruch bei unbekannter Aufgabe, Artefakt auch beim Schreiblauf. Bleiben die Auflagen der E13-Ausnahme erfüllt
>    (Schutztest `web/tests/social-bildquellen.test.ts`: nur `workflow_dispatch`, `contents: read`, META_TOKEN in genau
>    einer Zeile, kein echo/printenv/set -x, keine `${{ inputs. }}` in `run`)?
> 7. **Aufruf:** `--probe` und `--schreiben` schließen sich aus, eins ist Pflicht. Wiederholbarkeit: Ein zweiter
>    Schreiblauf ersetzt die Kandidaten eines Orts (verworfene bleiben weg, übernommene Orte werden übersprungen) – ok?
> 8. **Tests:** Reichen sie (Übersprung bei gesetztem Handle, verworfene ohne Meta-Abfrage, Schreiben mit Gruppen-
>    Hinweis und Fehlerzählung, Aufruf)? Was fehlt?
