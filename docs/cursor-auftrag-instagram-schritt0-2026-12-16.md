# Prüfauftrag für Cursor: Instagram-Handles, Schritt 0 (Umsetzung vor dem Push)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`:
> Schritt 0 des Plans `docs/plan-orte-instagram-2026-12-16.md` (Abschnitt 3 und 6, Nachprüfung A). Jeder Push auf den
> Hauptbranch ist ein Live-Deploy; der Workflow muss dort liegen, damit er von Hand startbar ist. Schreibe den Bericht
> nach `docs/cursor-pruefung-instagram-schritt0-2026-12-16.md` (Deutsch; „Befunde“ mit Schwere kritisch/mittel/gering,
> Stelle, Fehlerfall, „Vorschlag:“; danach „Geprüft, ohne Befund“; Gesamturteil „pushfähig: ja/nein“). Regeln:
> `CLAUDE.md`.
>
> Geänderte/neue Dateien (Diff gegen `origin/claude/setup-project-structure-5QNOf`):
> - `scraper/orte/instagram_abgleich.py` (neu): `--test` liest die Rechte des Tokens (`debug_token`) und fragt
>   Business Discovery für bis zu 10 Handles ab; Rückfall über den Seiten-Token; Einordnung der Meta-Fehler
>   (`fehler_art`: nicht_gefunden / recht / advanced_access / limit / token / sonstig); Urteil und Tabelle in der
>   Job-Zusammenfassung.
> - `.github/workflows/instagram-handles.yml` (neu): nur `workflow_dispatch`, Eingabe `handles` nur über die Umgebung.
> - `tools/meta_pruefen.py`: `instagram_manage_insights` in `PFLICHT_RECHTE`.
> - `tests/test_instagram_abgleich.py` (neu, 19 Tests mit `tests/test_meta_pruefen.py`).
>
> Bitte besonders prüfen:
> 1. **Nichts wird geschrieben:** weder Supabase noch Meta (nur GET auf graph.facebook.com), kein Abruf von
>    instagram.com. Kein Secret in Ausgabe, Job-Zusammenfassung, URL oder Fehlermeldung (Token nur im Kopf
>    `Authorization`; auch `debug_token` mit `input_token` als Query-Parameter – ist das vertretbar oder taucht der Token
>    in httpx-Fehlertexten/Logs auf? `tools/meta_pruefen.py` macht es genauso).
> 2. **Workflow-Sicherheit:** Eingabe `handles` gelangt nicht in die Shell-Zeile (Umgebungsvariable, Filter auf das
>    Handle-Muster); `permissions: contents: read`; Secrets/Variablen wie in `deploy.yml`
>    (`vars.META_IG_ID || secrets.META_IG_ID`); läuft der Job ohne Zeitplan wirklich nur von Hand? Schadet der Push dem
>    Deploy oder anderen Jobs (neue Workflow-Datei, keine Änderung an `deploy.yml`)?
> 3. **Business Discovery:** Abfrageform `GET /{ig_id}?fields=business_discovery.username(x){…}`, Felder, API-Version
>    `v27.0` wie `meta_pruefen.py`, Pause 2 s, Abbruch bei Limit/Token. Ist die Fehler-Einordnung belastbar (Codes
>    10/200/3/299, 4/17/32/613/80002, 102/190, Untercode 2207013, Text „advanced access“)? Unterscheidet das Urteil
>    „Recht fehlt“ sauber von „Advanced Access“ und von „Rolle/App“ (Nachprüfung A)?
> 4. **Seiten-Token-Rückfall:** sinnvoll, sicher (Token nie ausgegeben)?
> 5. **`PFLICHT_RECHTE`:** Die Ergänzung lässt die Grundprüfung von `tools/meta_pruefen.py` (Social) bis zum neuen
>    Token ein ✗ zeigen – vertretbar, oder besser getrennt halten?
> 6. **Tests:** decken sie Erfolg, fehlendes Recht, Advanced Access, Limit-Abbruch, ungültigen Token, fehlende Secrets,
>    Eingabefilter und „kein Token in der Ausgabe“ ab? Fehlt ein wichtiger Fall?
