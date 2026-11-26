# Cursor-Prüfung: Plan App – Runde 3 (26.11.2026)

Gleiche Arbeitsweise wie zuvor (Anhang A des Plans): Ordner `C:\Claude_DDD\DD-app`, nur `docs/plan-app-2026-11-25.md` ändern, kein Code, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Belege mit `Datei:Zeile` bzw. offizieller Quelle und Abrufdatum.

## Aufgabe

1. **Claudes Befund 44** prüfen (Anpassung deines Befunds 32):
   - Mail-Links (`/konto/bestaetigen`, `/konto/passwort-neu`, `/konto/geburtstag-abmelden`, `/newsletter`) öffnen **immer im Browser**, nie in der App. Stimmen die vier Pfade mit den Links in den Mails überein (Konto-Mails in Supabase/`docs/konto-mails/`, `pipeline/geburtstag_mails.py`, Newsletter-Bestätigung)? Fehlt ein Mail-Link-Pfad?
   - **Android-Positivliste** im Manifest statt Ausschluss: Ist die Liste vollständig gegen `web/app/` (alle Seiten, die ein Nutzer aus einer geteilten Nachricht öffnen würde)? Wirken `android:path`/`pathPrefix` auf Android 14 und älter tatsächlich als Filter (Quelle)? Überschneidet `pathPrefix="/konto/anmelden"` o. ä. versehentlich einen Mail-Pfad?
   - Ist das Verwerfen von `AppLauncher.openUrl` als Weiterreichen (Schleifengefahr) richtig begründet?
2. **Gesamtdurchgang:** Den kompletten Plan von vorn bis hinten lesen, als würdest du morgen danach bauen. Gibt es noch Widersprüche, Lücken, nicht messbare Abnahmen, offene Fragen oder Sätze, die ein Fremder nicht eindeutig umsetzen könnte? Neue Befunde als Runde 3 mit fortlaufender Nummer ab 46.

Am Ende im Chat: alle Zeilen der Runde 3 mit Schweregrad und Abschnitt. Wenn du keine kritischen und keine mittleren Befunde mehr hast, schreib das ausdrücklich („keine kritischen und keine mittleren Befunde“).
