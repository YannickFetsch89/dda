# Cursor-Prüfung: Fingerabdruck S4 (täglicher Foto-Job) – Prompt

Branch `claude/fork-orte-guide-935048`, Commit 49d8eba (gegenüber 2bcc9cb). Bitte Bericht als
`docs/cursor-pruefung-fingerabdruck-s4-2027-01-01.md` mit Befunden S4-1 … (Schwere hoch/mittel/niedrig) und Urteil
„pushfähig: ja/nein“.

## Kontext
Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md`, Abschnitt 3 Schritt S4 und Historie (Eintrag 01.01.2027 mit
sechs benannten Abweichungen). S1, S2, S7, S5/S5b sind live, S3 (Erstbefüllung) ist gegen die Live-DB gelaufen: Jedes
Google-Foto außer 13 Spielplätzen ohne Place-ID hat Kennung oder Abdruck und `name_datum`. Push = Deploy; der alte
Zwei-Wochen-Job liefe sonst am 11.01.2027.

## Zu prüfen
1. **`scraper/orte/google_fotos_erneuern.py`** (neu) gegen die Regeln 1–4, Massen-Schutz, Notbremse, Sicherheitsnetz
   und die Alarme im Plan:
   - Regel 1 nur bei Namen älter als 7 Tage, ohne /media, über `google_foto_namenswechsel`.
   - Regel 2 ohne Vergleich.
   - Massen-Schutz (≥20 neu fehlend UND >5 %) setzt keine Markierungen.
   - Regel 4: nur ein endgültiger Fehler (400/403/404/410) markiert „lädt nicht mehr“, ein vorübergehender ändert nichts.
   - Notbremse: Abbruch vor dem 3.001. /media, Exit 1 und Alarm.
   - „Name zu alt“ nur für unmarkierte Bilder.
   - Wochenmail montags, nachgeholt über den Herzschlag.
   - Mailfehler brechen den Lauf nicht ab.
2. **Schreibweg:** `schreiben_ort`/`schreiben_versuchen` in `google_fotos_abdruck_nachtrag.py`:
   - Bedingung je Rolle und Zwei-Schritt-Schreiben.
   - Neues Argument `weg` (entfernt veraltete Markierungen nur, wenn ihr Name nicht mehr passt).
   - Kein PATCH ohne Änderung.
   - Nichts schreibt an `abdruck`/`kennung` vorbei: `tests/test_foto_schreibstellen.py`, der Job steht in keiner
     Ausnahmeliste mehr.
   - Kann ein paralleles Speichern im Admin oder auf der Pflegeseite überschrieben werden?
3. **Probe-Modus:** Er darf nie /media abrufen und nie schreiben (`ProbeAbruf`). `--schreiben` geht nur mit
   `GOOGLE_FOTOS_ERNEUERN=1`.
4. **Workflow `.github/workflows/google-fotos.yml`:**
   - Cron täglich, `if` auf die Variable.
   - `workflow_dispatch` probe/schreiben.
   - SMTP-Secrets, concurrency, timeout.
5. **SQL `database/job_herzschlag_2027-01-01.sql`:** wiederholbar, RLS an, nur service_role, Kontrollblock.
6. **Website:**
   - `FEHLSCHLAG_PROFIL` (`web/lib/ort-foto-quelle.ts`, genutzt in `web/app/ort-foto/[slug]/route.ts`): gültiges
     Next-Profil? Folgen für Google-Kosten bei toten Bildern bis zur Markierung?
   - Admin `weitere:n`: `fotoMarkierungen`, `weitereNamen`, `fotoRolleText`.
   - In `web/app/api/admin/orte/route.ts`, `web/app/api/admin/orte/[id]/route.ts` und `web/lib/admin/cockpit.ts`
     darf kein `abdruck` aus `bilder_weitere` an den Browser gehen (N9).
7. **`scraper/spielplaetze/pflege.py`:**
   - `--namen-erneuern` und seine Hilfen sind weg; bleibt ein toter Verweis zurück?
   - `bild_abgelaufen` liest jetzt `foto_neu_waehlen.titel`.
8. **Tests:** Decken `tests/test_google_fotos_erneuern.py` (47), `tests/test_spielplatz_pflege.py`,
   `web/tests/admin-orte.test.ts` und `web/tests/ort-foto-route.test.ts` die Regeln und Grenzfälle ab
   (19/20 neu fehlend, 5 %, Notbremse genau an der Grenze, Index 0 bei `weitere:0`)?
9. **Abweichungen vom Plantext** (Historie, Punkte 1–6): vertretbar?

Stand: Python 1.661 Tests und Vitest 1.623 grün. Die Live-Probe ohne Bildabrufe ergab 906 frische Namen, 159 „lädt
nicht mehr“, 13 ohne Place-ID, 0 neu fehlende Kennungen und 39 Bildabrufe für Übergangsfristen.
