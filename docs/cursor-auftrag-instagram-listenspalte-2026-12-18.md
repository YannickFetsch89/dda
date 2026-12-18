# Prüfauftrag für Cursor: Instagram-Spalte in der Orte-Liste (vor dem Push)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **kleine Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`.
> Anlass: Wunsch des Auftraggebers (18.12.2026), Instagram-Handles direkt in der Orte-Liste zu pflegen, ohne jede
> Ortsseite zu öffnen. Grundlage: Plan `docs/plan-orte-instagram-2026-12-16.md` (4.4, F3), deine Prüfung der Schritte
> 2+3 `docs/cursor-pruefung-instagram-schritt2-3-2026-12-17.md`. Schreibe den Bericht nach
> `docs/cursor-pruefung-instagram-listenspalte-2026-12-18.md` (Deutsch; Befunde mit Schwere, Stelle, Fehlerfall,
> „Vorschlag:“; „Geprüft, ohne Befund“; Gesamturteil „pushfähig: ja/nein“). Regeln: `CLAUDE.md`.
>
> Geändert: `web/app/admin/orte/instagram-zelle.tsx` (neu), `web/app/admin/orte/liste.tsx` (Spalte „Instagram“),
> `web/app/api/admin/orte/route.ts` (liefert `ig_kandidaten`, nur solange kein Handle gesetzt ist),
> `web/app/admin/admin.css`, Test `web/tests/admin-orte-instagram.test.tsx` (vorher .ts; drei Render-Tests).
> Keine SQL-Änderung, keine neue API-Aktion: Speichern nutzt `POST /api/admin/orte/[id]` mit
> `{aktion:"instagram", instagram:"uebernehmen", handle}`, Entfernen `{felder:{instagram:""}}`, „kein Instagram“
> `{aktion:"instagram", instagram:"alle_verwerfen"}`.
>
> Prüfpunkte:
> 1. **F3 – nichts ohne Klick:** Ohne Handle steht der beste Vorschlag vorausgefüllt (gelb) im Feld; geschrieben wird
>    erst mit ✓ je Zeile. Kann irgendetwas ohne bewussten Klick gespeichert werden (Enter in einem anderen Feld, Formular
>    der Suche)? Ist die Vorausfüllung vertretbar oder zu verführerisch (⚠-Fälle)?
> 2. **Zustände:** gesetzt / Vorschlag / leer / ungültig; ✓ nur aktiv, wenn sich etwas ändert; nach dem Speichern
>    verschwinden die Vorschläge (wie in SQL), Zeile bleibt in der Liste stehen (kein Neuladen). `key` der Zelle hängt an
>    `instagram` – stimmt der Zustand nach Blättern/Filtern?
> 3. **Ein gesetztes Handle ändern:** „uebernehmen“ mit neuem Handle ersetzt es (SQL erlaubt jedes gültige Handle);
>    leeren → Stammdaten-Weg (NULL). Für Spielplätze/Weihnachtsmärkte ist `instagram` kein CSV-Feld – sperrt
>    `stammdatenPruefen` trotzdem etwas?
> 4. **Sicherheit:** Profil-Links nur `https://www.instagram.com/<encodeURIComponent(handle)>/` mit geprüftem Handle;
>    Name/Grund nur als `title`; keine HTML-Einfügung.
> 5. **Liste/API:** `ig_kandidaten` je Zeile höchstens 5 kleine Objekte – Last bei 50 Zeilen ok? Darstellung in der
>    bestehenden Tabelle (Spaltenbreite, `admin-hinweise` als flex-`td`) brauchbar?
> 6. **Tests:** reichen die Render-Tests? Was fehlt?
