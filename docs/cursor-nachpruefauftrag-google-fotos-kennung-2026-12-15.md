# Nachprüfauftrag für Cursor: feste Google-Foto-Kennung (15.12.2026)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert keinen Code und schreibt nur den Bericht.

---

Kurze Nachprüfung im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`. Deine Prüfung
`docs/cursor-pruefung-google-fotos-kennung-2026-12-15.md` (Stand `374d78f`) war „abnahmefähig: ja“ mit einem geringen
Befund (Admin `art = 'eigen'` lässt `extras.google_foto` stehen). **Ändere keinen Code**, schreibe den Bericht nach
`docs/cursor-nachpruefung-google-fotos-kennung-2026-12-15.md` (Deutsch, Aufbau wie
`docs/cursor-nachpruefung-google-fotos-2026-12-09.md`, am Ende „pushfähig: ja/nein“).

Bitte prüfen:

1. **Befund 1 – Entscheidung des Auftraggebers: so lassen.** Begründung im Abschnitt „Einarbeitung“ deines Berichts:
   `google_foto` neben einem eigenen Titelbild ist der gewollte Rückfall (`scraper/weihnachtsmaerkte/bilder.py`, Kopf:
   „Zurück zum Google-Foto: bild_url und bild_attribution leeren“; Website `web/lib/orte.ts` – eigenes Bild hat Vorrang).
   Ist die Begründung stimmig, und entsteht durch die Kennung dabei ein **neues** Risiko gegenüber dem Stand vor dem
   Umbau (z. B. dass der Job oder die Website ein anderes als das gespeicherte Rückfall-Foto zeigt)? Wenn ja, konkret mit
   Fehlerfall.
2. Seit `374d78f` nur Doku-Commits (Bericht-Anhang, Probelauf-Bericht, dieser Auftrag)? Kein weiterer Code geändert?
3. Python `tests/test_google_fotos_erneuern.py` und `web/tests/admin-guides.test.ts` laufen weiter grün.

Nach dem Deploy führt der Auftraggeber `database/orte_foto_kennung_2026-12-15.sql` im Supabase-SQL-Editor aus.
