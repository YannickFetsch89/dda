# Prüfauftrag für Cursor: Google-Fotos erneuern + Admin-Anzeige (Umsetzung, 09.12.2026)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert keinen Code und schreibt nur den Bericht.

---

Du prüfst eine fertige Umsetzung im Projekt DiesDasDüsseldorf (Repo `YannickFetsch89/dda`) **vor dem Deploy**.
Branch `claude/fork-orte-guide-935048`, verglichen mit dem Hauptbranch `claude/setup-project-structure-5QNOf`
(`git diff claude/setup-project-structure-5QNOf...claude/fork-orte-guide-935048`). Jeder Push auf den Hauptbranch ist ein
Live-Deploy; deshalb bitte gründlich. **Ändere keinen Code**, schreibe nur den Bericht nach
`docs/cursor-pruefung-google-fotos-2026-12-09.md` – auf Deutsch, im Aufbau der bisherigen Berichte (z. B.
`docs/cursor-pruefung-social-stufe2a-2026-12-07.md`): „Befunde“ (je Befund: Schwere kritisch/mittel/gering · Datei und
Stelle · Titel, dann Beschreibung mit konkretem Fehlerfall und „Vorschlag:“), danach „Geprüft, ohne Befund“.
Nur echte, belegte Befunde; Vermutungen als solche kennzeichnen. Regeln des Projekts: `CLAUDE.md`.

## Hintergrund

Die Website zeigt Fotos aus Google Places über ihre Ressourcennamen (`orte.extras.google_foto.name`, zweites Bild
`extras.bild_zweit.google_foto.name`); die Bildadresse holt `web/app/ort-foto/[slug]/route.ts` serverseitig über
`/media`. Google vergibt bei jeder Place-Details-Abfrage neue Namen, alte laufen nach einigen Wochen ab (400) oder
liefern eine tote Bildadresse (403). Am 08.12. waren 303 von 839 genutzten Namen abgelaufen. Befund, Entscheidungen und
Zahlen: `docs/google-fotos-probelauf-2026-12-08.md` (dient als Plan), Übergabe `docs/handoff/orte-guide.md`.

Entscheidungen des Auftraggebers (09.12.2026):
- Job erneuert die Namen **alle 2 Wochen montags** (ab 14.12.2026), läuft erst mit GitHub-Variable `GOOGLE_FOTOS_ERNEUERN=1`.
- **Höchstens 1.000 `/media`-Abrufe je Monat** für den Bildvergleich (ohne gespeicherten Zähler, über den Kalender).
- Bilder werden **nirgends gespeichert**, auch nicht intern (Google-Nutzungsbedingungen); Vergleich nur im Arbeitsspeicher.
- Spielplätze und Spielstätten sind ausgenommen.
- Findet der Job ein gewähltes Foto nicht sicher wieder, bleibt es unverändert und wird markiert
  (`extras.foto_neu_waehlen`); der Admin zeigt die Markierung.

## Was zu prüfen ist

**A. Job `scraper/orte/google_fotos_erneuern.py` + `.github/workflows/google-fotos.yml`, Tests `tests/test_google_fotos_erneuern.py`**
1. Wiederfinden (`wiederfinden`, `bester_treffer`): Kann ein **falsches** Foto eine bewusste Auswahl ersetzen? Reihenfolge
   Name gleich → genau ein Foto gleicher Fotograf (autor_url, sonst Name) + gleiche Maße → dHash-Vergleich (Abstand ≤ 24
   von 256 Bit, Vorsprung ≥ 16; doppelt gelieferte Fotos gelten als eindeutig). Sind die Schwellen plausibel, gibt es
   Randfälle (keine Maße, kein Fotograf, leere Liste, Kandidat lädt nicht)?
2. Schreiben (`schreiben_ort`): Es darf sich nur Name/Maße/Fotograf ändern; `foto_manuell`, `bild_fokus`,
   `foto_version`, `bild_zweit.art/nachweis` usw. bleiben. Schutz gegen gleichzeitige Neuwahl (frisch lesen + Bedingung
   auf den alten Namen im PATCH). Markierung `{datum, grund, name}`, erstes Datum bleibt, veraltete Markierungen werden
   entfernt (`veraltete_markierungen`, `markierung_entfernen`). Kann extras anderer Bereiche verloren gehen?
3. Kosten: `deckel_je_lauf`, `laufwoche` (ab 14.12.2026, auch über KW 53), Bildvergleich nur am Laufmontag mit
   `--schreiben` und Schalter; Probe und Starts an anderen Tagen ohne `/media`. Wird der Monatsdeckel in jedem Fall
   eingehalten (Zeitzone des Runners UTC, manuelle Starts, Wiederholung nach Fehler)? Zählt jeder `/media`-Abruf?
4. Workflow: Zeitplan nur mit Variable, `--zeitplan` nur beim Zeitplan, Eingaben über env (keine Einschleusung),
   Secrets, `concurrency`, Rückgabewert/Fehlschlag bei Ausfall von Google oder Supabase.
5. Nichts gespeichert: weder Bild noch Bildadresse (photoUri) in Datenbank, Logs oder Dateien.

**B. Admin-Anzeige (web/)**
6. `web/lib/admin/orte.ts` `fotoMarkierungen`: gilt nur, solange der markierte Name noch der gespeicherte ist; eigenes
   Titelbild (bild_url ohne „key=“) macht die Titel-Markierung erledigt – gleiche Regel wie Website und Job?
7. `web/app/api/admin/orte/route.ts` (Spalten mit `->>`, Filter `foto_neu`), `web/app/admin/orte/liste.tsx` (Marke,
   Chip), `web/app/api/admin/orte/[id]/route.ts` + `web/app/admin/orte/[id]/guide-abschnitte.tsx` (Hinweis im
   Bild-Abschnitt), `web/lib/admin/cockpit.ts` (Aufgabe „Orte: Foto neu wählen“). Fehlerfälle, Typen, Rechte
   (Admin-Token, Policy `orte_admin_lesen`), XSS (Grund kommt aus der Datenbank), Abfragegrenze 2.000.
8. Tests `web/tests/admin-orte.test.ts` (Abschnitt „Foto-Markierungen“): fehlt ein wichtiger Fall?

**C. Lokale Werkzeuge (laufen nur auf dem Rechner des Auftraggebers, 127.0.0.1)**
9. `scraper/orte/google_fotos_pruefen.py`, `google_fotos_auswahl.py`, `bilder_nachwahl.py`: Schreiben in die Live-DB nur
   bei bewusster Auswahl, Schutz gegen veraltete Namen, Protokoll `data/google_fotos/protokoll.jsonl` (gitignored),
   keine Schlüssel in Ausgaben. `bilder_nachwahl.py` übernimmt Bilder von Betreiber-Websites: robots.txt, Pause,
   Sperre für Google-Adressen, Nachweis/Link (`bild_attribution`, `extras.bild_link`, `bild_zweit.nachweis/link`) passend
   zu `web/lib/orte.ts` (`ortZweitNachweis`, `zweitBildQuelle`).

**D. Übergreifend**
10. Website-Kontingent: `/ort-foto` cacht die Bildadresse je Foto-Name (`bildQuelle`, „use cache“). Jeder erneuerte
    Name kostet dort beim nächsten Aufruf einen `/media`-Abruf. Stimmt die Abschätzung im Probelauf-Bericht? Gibt es eine
    einfache, sichere Verbesserung (nur Vorschlag)?
11. `scraper/orte/google_places.py --aktualisieren` schützt nur Fotos mit `foto_manuell`. Kollidiert das mit dem Job?
12. Python 3.11 (keine 3.12-Syntax), deutsche Kommentare/Logs, Fehlerbehandlung bei jeder externen Anfrage.

Stand der Prüfungen durch Claude: Python-Tests 1.100+ grün, `vitest` 971 grün, `tsc --noEmit` ohne Fehler, ESLint
ohne neue Warnungen. `next build` kompiliert und prüft Typen; im Worktree bricht das Vorrendern von `/ausblick` ab
(dort fehlt `web/.env.local` – bitte kurz bestätigen, dass das nichts mit diesem Branch zu tun hat).
