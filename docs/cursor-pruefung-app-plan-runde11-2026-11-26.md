# Cursor-Prüfung: Plan App – Runde 11 (26.11.2026)

Gleiche Arbeitsweise wie zuvor (Anhang A des Plans): Ordner `C:\Claude_DDD\DD-app`, nur `docs/plan-app-2026-11-25.md` ändern, kein Code, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Belege mit `Datei:Zeile` (Stand Branch `claude/setup-project-structure-5QNOf` auf origin) bzw. offizieller Quelle und Abrufdatum. Wer nur „sollte gehen“ schreibt, ohne Beleg, hat nicht geprüft.

Seit Runde 10 ist neu (Commits `1033f98` und `5a61f80`):
- **A19 (vom Auftraggeber bestätigt):** Erinnerungen bei mehrtägigen Events (`datum` bis `datum_bis`) kommen nicht mehr jeden Abend. Nach dem Merken in der App mit Konto fragt ein Fenster „Wann willst du hin?“, der Tag steht in `merkliste.geplant_am`. Mit Tag eine Erinnerung am Vorabend dieses Tages, ohne Tag eine am Vorabend des letzten Tages. Reihen (`events.reihe_id`, je Termin ein Event) bleiben unverändert. Nr. 85, 89.
- **Zweite eigene Gesamtprüfung durch Claude, Nr. 86–95:** Status-Abfrage `POST /api/app/push-geraet/status` (86), neue Grenzen der anonymen Route wegen Mobilfunk-NAT, 120 je IP und Stunde, davon 10 neue Zeilen (87), Empfänger der Erinnerung je Gerät und Aufräumen nach 90 Tagen auch ohne `PUSH_AKTIV` (88), Statusleiste über `SystemBars` und Abnahme in beiden Designs (90), Schritt 2 vollständig (91), neue Android-Kanäle brauchen ein Release (92), feste Secret-Namen in A10 (93), Tests (94), Status (95).
- Cursors Befunde 79–84 sind von Claude angenommen.

## Aufgabe

1. **Nr. 85–95 prüfen**, jeden gegen Code und offizielle Quellen. Stimmt der Befund, und steht die Änderung an allen betroffenen Stellen gleich (A-Tabelle, Abschnitte 3–7, Schritte, Abnahmen, Rückwege, Tests, Datenschutz-Abschnitt, Risiken)? Besonders:
   - **A19 (85, 89):** Ist die Job-Bedingung in Abschnitt 4 vollständig und eindeutig (eintägig, mehrtägig mit gültigem Tag, mehrtägig ohne Tag, Tag außerhalb der Laufzeit nach einer Verschiebung)? Wie ist `datum_bis` in `events` tatsächlich belegt (leer, gleich `datum`, Uhrzeiten über Mitternacht)? Passt `GRANT UPDATE (geplant_am)` plus Policy zum bestehenden Rechtemodell der `merkliste` (`database/konten_2026-11-16.sql:270-332`, `628-640`) und zum Insert-Trigger `merkliste_vor_insert`? Was passiert mit `geplant_am` bei `merkliste/uebernehmen`, beim Art.-15-Export und beim Löschen? Braucht die Merkliste im Browser eine Änderung, wenn sie einen gewählten Tag nur anzeigt? Fehlt ein Test?
   - **86 Status-Abfrage:** Verrät die Antwort zu viel oder zu wenig? Ist sie gegen Abfragen fremder Tokens genauso geschützt wie die anonyme Route? Reicht `checkPermissions` aus `@capacitor-firebase/messaging` für den Hinweis bei entzogener Erlaubnis (Quelle)?
   - **87 Grenzen:** Sind 120 und 10 je IP und Stunde begründbar? Lassen sich mit `zuVieleAnfragen` (`web/lib/formulare.ts`) zwei Zähler so bauen, dass nur das Anlegen neuer Zeilen gegen 10 zählt, ohne dass ein Angreifer das umgeht? Was sieht `absenderIp` hinter nginx (`formulare.ts`)?
   - **88 Aufräumen:** Läuft das Aufräumen bei jedem geplanten Lauf ohne `PUSH_AKTIV`, widerspricht das einer anderen Stelle („`senden` läuft nur bei `PUSH_AKTIV` = `1`“, Rückweg 5, „App abschalten“)? Ist die Reihenfolge Aufräumen → Versand in einem Lauf eindeutig?
   - **90 SystemBars:** Ist `SystemBars` in der aktuellen Capacitor-Hauptversion Teil von `@capacitor/core` (Quelle)? Fehlt dann noch etwas für iOS, z. B. der Stil der Statusleiste beim Startbildschirm?
   - **93 Secret-Namen:** Stimmen die Namen mit dem überein, was fastlane und die Workflows brauchen (z. B. App-Store-Connect-API-Schlüssel als Inhalt oder Base64)? Welche Supabase-Secrets nutzt `geburtstag.yml` wirklich? Fehlt ein Secret?
2. **Gesamtdurchgang, kritisch und vollständig:** Den kompletten Plan von vorn bis hinten lesen, als müsstest du die App morgen allein nach diesem Plan bauen und in beide Stores bringen. Gesucht sind Fehler, Widersprüche (besonders nach den Änderungen 79–95 und der neuen Nummerierung in Abschnitt 4: Punkte 1–5), Lücken, nicht messbare Abnahmen, offene Fragen, die erst beim Bauen auffallen würden, und Risiken für die laufende Website (gecachte Seiten, Kopf-Skript, Deploys, Proxy, nginx).

   Neue Befunde als Runde 11 mit fortlaufender Nummer ab 96, mit Schweregrad (kritisch, mittel, gering), Abschnitt, Beleg und Änderung im Plan.

Am Ende im Chat: alle Zeilen der Runde 11 mit Schweregrad und Abschnitt. Wenn du keine kritischen und keine mittleren Befunde mehr hast, schreib das ausdrücklich („keine kritischen und keine mittleren Befunde“).
