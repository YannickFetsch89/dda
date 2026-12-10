# Cursor-Auftrag: Prüfung „Geänderte Uhrzeit wird kein zweiter Termin“ (10.12.2026)

Prüfe die Umsetzung im Worktree `C:\Claude_DDD\.claude\worktrees\fork-scraper-6874a2`, Branch
`claude/fork-scraper-6874a2`, Commit `ace1b37` (Diff gegen `claude/setup-project-structure-5QNOf`). Antworte auf Deutsch.
**Ändere keinen Code, committe nichts, pushe nichts.** Schreib deinen Bericht nach
`docs/cursor-pruefung-uhrzeit-verlegt-2026-12-10.md`: Befunde nach Schwere (kritisch / mittel / gering), jeweils mit
Datei:Zeile, konkretem Fehlerfall (Eingabe → falsches Ergebnis) und Vorschlag. Schreib auch hinein, was du selbst
nachvollzogen hast (Tests, Abfragen).

## Hintergrund

d.live hat Uhrzeiten geändert (Promi-Tischtennis-WM 12.12.: 20:15 → 20:00, Manifest Girls 12.12.: 20:30 → 21:00,
Broilers 25.12.: 19:00 → 20:00). `events_speichern` hielt die neue Uhrzeit für eine weitere Vorstellung: Schritt 1
(Titel + Datum + Ort, gleiche oder fehlende Uhrzeit) und `_slug_pruefen` passten nicht, `bester_treffer` verlangt bei
gleicher Adresse gleiche Uhrzeit. Es entstand eine zweite Zeile (Slug `-b`), die alte blieb, die Website bündelte beide
zu „div. Zeiten“ (`web/lib/termine.ts` `buendeln`).

## Was gebaut ist

- `database/client.py`:
  - `_termin_schluessel`, `_lauf_zeiten`: je (Quelle, eigene Event-Seite nach `url_ist_eigen`, Datum) die Uhrzeiten des Laufs.
  - `_termin_index_laden`: einmal je Lauf alle sichtbaren Zeilen ab heute (schmale Spalten, seitenweise), nur für
    Schlüssel, für die der Lauf genau eine Uhrzeit liefert. Fehler → leerer Index → alte Logik.
  - **Schritt 1b** `_verlegter_termin`: Gibt es für den Schlüssel genau eine gespeicherte Zeile, mit anderer Uhrzeit, und
    keine mit der neuen, wird diese Zeile (vollständig nachgeladen) als Duplikat behandelt und bekommt die neue Uhrzeit,
    außer `uhrzeit` steht in `redaktion_felder`.
  - `_veraltete_ausblenden`: Nach Insert oder Treffer werden andere Zeilen desselben Schlüssels mit anderer Uhrzeit
    ausgeblendet (`abgelehnt = true`, 301 über `event_seo_entscheidungen` wie `pipeline/dubletten_sql.py`), nur wenn
    nur diese Quelle sie in `quellen` bestätigt, `redaktion_felder` leer ist und die letzte Bestätigung (`quellen[].zuletzt`,
    sonst `erstellt_am`) vor `erstellt_am` der behaltenen Zeile liegt. Höchstens `VERALTETE_TERMINE_MAX = 40` je Lauf.
  - Rückgabe um `uhrzeit_verlegt` und `veraltet_ausgeblendet` ergänzt, Log „Geänderte Uhrzeiten: …“.
- `tests/test_uhrzeit_verlegt_2026_12_10.py` (8 Tests, In-Memory-Nachbildung der Supabase-Abfragen).
- `database/uhrzeit_verlegt_2026-12-10.sql`: Teil 1 Verdachtsfälle (nur lesen), Teil 2 blendet die drei d.live-Fälle
  per Slug aus, mit Kontrollblock.

## Bitte prüfen

1. **Falsch-Positive beim Ausblenden:** Gibt es Quellen, die mehrere echte Vorstellungen unter derselben eigenen Adresse
   führen und in einem Lauf nur eine davon liefern (Fenstergrenze, Paginierung, ausverkauft, Fehler beim Teil-Abruf),
   sodass eine echte Vorstellung ausgeblendet wird? Trägt die Bedingung „zuletzt gesehen vor Anlegen der behaltenen
   Zeile“? Beachte, dass `zuletzt` nur alle `ZULETZT_AKTUALISIEREN_TAGE` (7) geschrieben wird (`pipeline/quellen_rang.py`).
2. **Schritt 1b:** Kann er eine falsche Zeile umstellen (z. B. Zusatzvorstellung neu, alte ausverkauft weg; Quelle mit
   Sammeladresse, die `url_ist_eigen` trotzdem als eigen wertet)? Stimmt die Reihenfolge mit Schritt 0
   (`_abgleich_redaktion`), Schritt 2 (Slug) und 3 (`bester_treffer`)? Was passiert mit `quellen`, Rang, Quellenwechsel?
3. **Schlüssel:** Nach `deduplizieren` kann `quelle_name`/`quelle_url` eines Events die Hauptquelle nach Rang sein. Passt
   der Vergleich mit den gespeicherten Zeilen (deren Hauptquelle)? Normalisierung der Adresse (Schrägstrich, Groß/Klein,
   Abfrageteil, `www`)?
4. **Laufzeit und Last:** Kosten von `_termin_index_laden` (Anzahl Zeilen ab heute, Spalte `quellen`), Auswirkung auf die
   Laufzeit (zuletzt 185 von 240 min). Gibt es ein Supabase-Limit, das `.range()` kappt?
5. **Robustheit:** Verhalten ohne Spalte `quellen` (`_QUELLEN_SPALTE`), bei Netzfehlern im Index, beim zweiten Versuch
   nach abgerissener Verbindung (Zustand von `termin_index`, doppeltes Ausblenden), Zeitstempel-Vergleich als Text
   (`[:19]`, Zeitzonen-Formate von Postgres und `_jetzt_iso`).
6. **Website:** Funktioniert die 301 für eine ausgeblendete Zeile wie bei `dubletten_sql.py` (Lesen von
   `event_seo_entscheidungen`, `kategorie_web`)? Darf die Pipeline mit dem Service-Schlüssel in diese Tabelle schreiben
   (RLS)? Konflikt mit `slug UNIQUE`?
7. **SQL:** Teil 1 korrekt (Typen: `uhrzeit TIME`, `redaktion_felder TEXT[]`, `quellen JSONB`)? Teil 2 wiederholbar,
   trifft nur die gemeinten Zeilen, Kontrollblock aussagekräftig?
8. **Tests:** Fehlende Fälle (zwei Läufe hintereinander, Rausgegangen als Quelle, Event ohne Uhrzeit, Abbruch beim
   Deckel von 40)? Laufen alle Python-Tests grün (`C:\Claude_DDD\.venv\Scripts\python.exe -m unittest discover -s tests`)?
