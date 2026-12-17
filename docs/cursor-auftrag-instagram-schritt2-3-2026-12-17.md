# Prüfauftrag für Cursor: Instagram-Handles, Schritte 2 und 3 (SQL + Admin) vor dem Push

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`.
> Grundlage: Plan `docs/plan-orte-instagram-2026-12-16.md` (4.3, 4.4, Schritte 2–3, Historie 17.12.), Bericht der
> Probe 2 `docs/instagram-handles-probe-2-2026-12-17.md`. Schreibe den Bericht nach
> `docs/cursor-pruefung-instagram-schritt2-3-2026-12-17.md` (Deutsch; Befunde mit Schwere, Stelle, Fehlerfall,
> „Vorschlag:“; „Geprüft, ohne Befund“; Gesamturteil „pushfähig: ja/nein“). Regeln: `CLAUDE.md`.
>
> Diff gegen `origin/claude/setup-project-structure-5QNOf`. Neu bzw. geändert:
> - `database/orte_instagram_2026-12-17.sql` (führt der Auftraggeber im Supabase-SQL-Editor aus; **lokal nicht
>   ausführbar** – bitte besonders sorgfältig lesen: PL/pgSQL, reguläre Ausdrücke in PostgreSQL-Syntax, jsonb)
> - `web/lib/admin/orte.ts` (`instagramHandle`, `INSTAGRAM_RESERVIERT`, `instagramKandidaten`, `instagramOffen`,
>   Stammdaten-Feld `instagram`, Filter `instagram_pruefen`)
> - `web/app/api/admin/orte/route.ts` (Filter, Spalten), `web/app/api/admin/orte/[id]/route.ts` (Aktion `instagram`)
> - `web/app/admin/orte/[id]/instagram-abschnitt.tsx` (neu), `bearbeiten.tsx`, `liste.tsx`, `web/lib/admin/cockpit.ts`
> - Tests: `web/tests/admin-orte-instagram.test.ts` (neu), `tests/test_instagram_handles.py`
> - Nebenbei: `scraper/orte/instagram_handles.py` – Dach-Seite ohne Treffer → abgeleitete Haus-Domain zusätzlich
>   durchsuchen (Rückschritt aus Probe 2: Theatermuseum, Filmmuseum), mit Test.
>
> Prüfpunkte:
> 1. **SQL `instagram_handle_normal`:** Gleiche Ergebnisse wie `instagramHandle` (TS) für Handle, `@Handle`,
>    Profil-Link mit `www.`/`m.`/`//`/`_u/`/Query/Anker, Beiträge (`/p/`, `/reel/`), `l.instagram.com`, fremde Links,
>    eigenes Konto `dies.das.duesseldorf`, Großschreibung, Leerzeichen? Laufen die Ausdrücke so in PostgreSQL 15
>    (`regexp_match` mit `(?:…)` und Flag `i`, `[^\s]` in Klammerausdrücken)?
> 2. **`admin_ort_instagram`:** SECURITY DEFINER + `admin_pflicht()` + fester `search_path`; Rechte (anon nein,
>    authenticated ja). „uebernehmen“ setzt `orte.instagram`, räumt die Kandidaten und nimmt das Handle aus den
>    Verworfenen; „verwerfen“ entfernt ein Handle aus den Kandidaten und merkt es (ohne Doppelte, höchstens 50, neueste
>    behalten); „alle_verwerfen“ merkt alle. Sind die jsonb-Abfragen richtig (Reihenfolge, leere Listen, `extras` NULL,
>    `instagram_verworfen` kein Array)? Protokoll in `admin_protokoll` vollständig genug?
> 3. **`ort_instagram_kandidaten_setzen`** (für den Schreiblauf in Schritt 4, nur service_role – im Plan als Ergänzung
>    vermerkt): baut jeden Kandidaten aus erlaubten Feldern neu, höchstens 5, erstes Vorkommen eines Handles zählt,
>    verworfene fallen weg, schreibt nichts bei gesetztem `orte.instagram`. Kann darüber etwas Fremdes oder Gefährliches
>    in `extras` landen (z. B. `quelle` mit `javascript:`), das der Admin als Link zeigt?
> 4. **Handle-Regel überall gleich (Plan-Befund 3):** Stammdaten-Feld speichert nur das normalisierte Handle (Link →
>    Handle), leer → NULL, sonst Fehlermeldung. Die Liste der reservierten Pfade ist in SQL, TS und Python gleich
>    (Tests in beiden Sprachen). Social (`web/lib/social/konfig.ts` `handleAus`, `pipeline/social.py`) kommt mit den
>    kleingeschriebenen Handles zurecht?
> 5. **API-Route:** Aktion `instagram` nur mit `uebernehmen|verwerfen|alle_verwerfen`, Handle vorher geprüft; Cache der
>    Guide-Seiten wird nach „Übernehmen“ geleert. Lücken bei Rechten oder Eingaben?
> 6. **Liste und Cockpit:** Filter „Instagram prüfen“ = Kandidaten vorhanden und `instagram` leer/NULL, zeigt auch
>    inaktive Orte (Spielstätten mit Events sind nicht immer aktiv) – bricht das die bisherige Logik von
>    `status`/„nur inaktive“? Cockpit zählt auch inaktive Orte (limit 3000). Passt der PostgREST-Filter
>    `.or("instagram.is.null,instagram.eq.")` neben einer Suche, die ebenfalls `.or(…)` nutzt?
> 7. **Ortsseite:** Profil-Link nur auf `https://www.instagram.com/<handle>/` (Handle geprüft), Quelle nur als Link,
>    wenn http(s); Bestätigungsfrage beim Übernehmen (ersetzt ggf. ein vorhandenes Handle). XSS oder offene
>    Weiterleitungen möglich? Hinweise zu F6 (Gruppe, Empfehlung) verständlich?
> 8. **Reihenfolge Deploy/SQL:** Ohne ausgeführtes SQL meldet „Übernehmen“ einen Fehler, alles andere läuft. Ok so?
> 9. **Tests:** Reichen sie (Handle-Regel, Kandidaten lesen, Stammdaten-Feld, Listenabgleich SQL/TS/Python)? Was fehlt?
