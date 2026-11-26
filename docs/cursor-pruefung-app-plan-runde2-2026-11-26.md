# Cursor-Prüfung: Plan App – Runde 2 (26.11.2026)

Gleiche Arbeitsweise wie in Runde 1 (`docs/cursor-pruefung-app-plan-2026-11-26.md`) und Anhang A des Plans: Ordner `C:\Claude_DDD\DD-app`, nur `docs/plan-app-2026-11-25.md` ändern, kein Code, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Belege mit `Datei:Zeile` bzw. offizieller Quelle und Abrufdatum.

## Aufgabe

1. **Claudes Prüfung deiner Befunde 1–29:** In der Spalte „Status“ steht jetzt `angenommen` oder `angepasst` mit Begründung. Prüfe jede **Anpassung** (Nr. 7, 10, 14, 15, 20, 23, 28) gegen Code und Quellen. Stimmst du zu, trag eine Zeile Runde 2 mit „bestätigt“ ein. Wenn nicht: Gegenbefund mit Beleg, Plan ändern, Zeile Runde 2.
2. **Claudes eigene Befunde 30–37** prüfen, besonders:
   - **30:** Fremde Links im **Systembrowser** statt In-App-Browser, `@capacitor/app-launcher` (`AppLauncher.openUrl`) statt `@capacitor/browser`. Stimmt der Plugin-Name und die API? Was macht Capacitor auf iOS und Android bei `target="_blank"` und bei `window.open` aus einer per `server.url` geladenen Seite (offizielle Doku oder Quellcode von Capacitor)? Ist „Unrestricted Web Access = nein“ damit haltbar?
   - **31:** Sende-Fenster 17:30–21:00 Berlin mit drei geplanten Läufen. Belege für verspätete Läufe: `.github/workflows/scrape.yml`, `magazin.yml`, GitHub-Doku zu `schedule`-Verzögerungen. Reicht das, oder ist ein anderer Auslöser besser (z. B. der Website-Server ruft den Job über die bestehende Anstoß-Logik `web/lib/job-anstoss.ts` an)? Wenn ja: als Alternative mit Vor- und Nachteilen in A5 aufnehmen, nicht still ersetzen.
   - **32:** Ausweg ohne Fragment (`/konto/bestaetigen` aus AASA `exclude` und Android-Intent-Filter). Lässt sich ein einzelner Pfad im Android-Intent-Filter so ausnehmen (Pfad-Muster, `android:pathAdvancedPattern` o. ä.), oder braucht es eine positive Liste? Folgen für den Satz auf der Erfolgsseite (`web/components/konto-zugang.tsx`)?
   - **33:** `APP_PAUSE` über `SCHALTER` (`web/lib/admin/github.ts`) – wirkt eine GitHub-Variable in der Website zur Laufzeit oder erst beim Build? Wie gelangen Variablen heute in die Website (`deploy.yml`, `envs:`)? Präzisieren.
   - **35:** Altersstufe 18+ bei „häufigen“ Alkoholhinweisen – ist die Abgrenzung „selten/häufig“ irgendwo erklärt? Ist die Rückfrage an den Auftraggeber richtig formuliert?
   - **36:** Prüfer-Testkonto: Anforderungen von Apple (App Review Information, Demo-Konto) und Google (App-Zugriff) mit Quelle.
3. **Neu seit Runde 1 (Entscheidungen des Auftraggebers, nicht still ändern, aber technisch prüfen):**
   - **A4/A6/Abschnitt 4:** Wochenend-Tipps per Push schon in Version 1, auch **ohne Konto**: `nutzer_id` optional, Einwilligung (Text, Version, Zeitpunkt) in der Zeile `push_geraete`, neue Route `POST /api/app/push-geraet` ohne Anmeldung. Prüfe: Missbrauchsschutz (Origin, Begrenzung – welche bestehende Begrenzung gibt es für Formulare im Code?), Widerruf ohne Konto, Abmelden-Logik (Zeile bleibt bei Wochenend-Tipps), Kaskade, Export, RLS. Passt das zum bestehenden Einwilligungsmodell (`einwilligungen`, Textversionen) oder braucht es eine Textversion in derselben Tabelle wie die übrigen Texte?
   - **A18:** Xiaomi/HyperOS und FCM bei beendeter App – stimmen die Hinweise (Autostart, Akku)? Quelle?
   - **A14:** Alkohol „selten/mild“, Ziel 13+ – trägt die Begründung im Plan nach Apples Definitionen?
4. **Gesamtdurchgang:** Den kompletten Plan noch einmal von vorn lesen. Widersprüche zwischen Abschnitten (z. B. alte Erwähnungen von In-App-Browser, 18 Uhr, Stopp vor Schritt 5), fehlende Abnahmen, ungeklärte Punkte. Neue Befunde als Runde 2 mit fortlaufender Nummer ab 38.

Am Ende im Chat: alle Zeilen der Runde 2 mit Schweregrad und Abschnitt. Wenn du keine kritischen und keine mittleren Befunde mehr hast, schreib das ausdrücklich.
