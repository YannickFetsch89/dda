# Cursor-Prüfung: App Schritt 5 Push-Mitteilungen (15.12.2026)

Grundlage: `docs/plan-app-2026-11-25.md` (A4–A6, A19, Abschnitt 3 Punkt 5, Abschnitt 4, Abnahme/Rückweg/Tests
Schritt 5, Umsetzung P1–P7, Anhang B), `CLAUDE.md`.  
Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097`, Stand **de61a2b**, Diff `74d53da..de61a2b`
(42 Dateien, +3306/−32). Kein Code geändert.

Selbst nachvollzogen: SQL, Routen, `push-geraet*.ts`, `app.ts`/`push.tsx`, Job/`push.yml`, Einwilligungstext,
Datenschutz-Entwurf, Tests (`web/tests/push-*.ts`, `tests/test_push_versand.py`). Anhang B / P5–P7 stehen im Plan
ab Commit `86473fb` (nach de61a2b); der Bau an de61a2b setzt P5 bereits um (Kommentar + Merker-Logik in `app.ts`).

## Befunde

### 1. mittel · `web/lib/app.ts:332–333` / `:286–289` / `:358–363` und `web/lib/push-geraet.ts:85–95` · Nach Opt-out entsteht die Gerätezeile ohne Schalter wieder (P5)

Ursache: Schaltet der Nutzer beide Arten aus, löscht die Route die Zeile (`meldungPlanen` → `loeschen`).
`pushSchalten` setzt danach trotzdem `ddd-push-token` / `ddd-push-gesehen` (`app.ts:332–333`). Dasselbe nach
Abmelden, wenn die Zeile weg ist: der Merker bleibt. Lebenszeichen und `tokenReceived` laufen nur mit diesem Merker
(P5) und rufen `tokenMelden` mit `{token, plattform}` auf – ohne Schalter. `meldungPlanen` legt bei fehlender Zeile
dann eine neue Zeile mit `erinnerungen/wochenende = false` an (`push-geraet.ts:85–95`). Der Web-Test zur anonymen
Route dokumentiert genau dieses INSERT.

Fehlerfall: Nutzer schaltet Mitteilungen vollständig aus (oder meldet sich ab ohne Wochenend-Tipps) → Zeile weg →
nächster App-Start legt wieder eine zwecklose Zeile an und hält `zuletzt_gesehen_am` am Leben (90-Tage-Löschung greift
nicht, solange die App geöffnet wird). Verstößt gegen P5 („kein Eintrag ohne Schalter-Klick“) und die Speicherdauer
im Entwurf (Löschen beim Abschalten).

Vorschlag (eins oder beides):

- Client: bei Antwortzustand `wochenende` und `erinnerungen` beide false den Merker `ddd-push-token` (und
  `ddd-push-gesehen`) entfernen; ebenso nach Abmelden, wenn kein Wochenend-Schalter mehr gilt.
- Server: INSERT nur bei `schalterAufruf` (Lebenszeichen/`tokenReceived` ohne passende Zeile → kein Anlegen, 200 mit
  Zustand aus).

### 2. gering · `database/push_2026-12-15.sql` Kontrollblock · `push_freigeben` für `service_role` nicht geprüft

Ursache: EXECUTE wird für `push_erinnerung_kandidaten` und `push_beanspruchen` kontrolliert, für
`push_freigeben(bigint,text,date,date)` nicht – obwohl GRANT/REVOKE parallel gesetzt sind.

Vorschlag: eine Kontrollzeile analog zu `push_beanspruchen` ergänzen.

### 3. gering · `pipeline/push_versand.py:17` / `.github/workflows/push.yml` Kommentar · „ohne Schalter“ mehrdeutig

Ursache: Kommentar liest sich wie „nur Zeilen ohne Erinnerungen/Wochenende“. Der Code und A6/Datenschutz löschen
jede Zeile mit `zuletzt_gesehen_am` älter als 90 Tage. Gemeint ist vermutlich „ohne `PUSH_AKTIV`“.

Vorschlag: Kommentar auf „unabhängig von PUSH_AKTIV“ schärfen.

### 4. gering · `web/components/push.tsx` (Mitteilungen) · Link `/datenschutz` ohne App-Abschnitt bis Schritt 6

Ursache: Hinweis verweist auf die live Datenschutzerklärung; der App-Abschnitt ist nur Entwurf
(`docs/entwurf-datenschutz-app-2026-12-15.md`), live erst Schritt 6. Mit `APP_PUSH` aus unsichtbar; beim Test-Einschalten
fehlen die Push-Absätze auf der öffentlichen Seite.

Vorschlag: bis Schritt 6 im Hinweis auf den Entwurf / „folgt“ verweisen, oder den Anker `#app` erst setzen, wenn der
Abschnitt live ist.

## Geprüft, ohne Befund (Anhang B)

### 1. SQL

- `push_geraete`: optionale `nutzer_id` mit CASCADE auf `profiles`, Token-UNIQUE/Länge, Plattform-CHECK,
  `erinnerungen` nur mit Konto, Wochenende nur mit Nachweis, RLS an, nur `service_role`.
- `einwilligungstexte_art_check` um `push_wochenende`; `merkliste.geplant_am` + `GRANT UPDATE (geplant_am)` + Policy
  „Eigene Merkliste planen“; Spalten `event_id`/`nutzer_id` nicht änderbar (Kontrollblock).
- Funktionen nur `service_role`; Wiederholbarkeit (`IF NOT EXISTS` / `DROP`+`CREATE`); Kontrollblock mit „ok“.
- `einwilligungstexte_2026-12-15.sql`: Version `push-wochenende-2026-12`, SHA-256-Kontrolle, `ON CONFLICT DO NOTHING`.

### 2. Routen

- Anonym: Origin aus `erlaubteUrspruenge` (kein Bearer-Loch), JSON, 4 KB, Limits `push`/`push-neu`; `erinnerungen`
  forciert null; Status schreibt nichts und liefert keine `nutzer_id`.
- Konto: Sitzung + `aendernd`; Token-Wechsel `vorher` behält Nachweis; Kontowechsel setzt `erinnerungen` false;
  Löschregel; Textversion nur aus Code (`WOCHENENDE_TEXTVERSION`).
- Abmelden / „Überall“: Zeile behalten nur mit `wochenende`, sonst löschen; Token aus der App im Body.
- Export: Geräte ohne Token, `geplant_am` nur mit `APP_PUSH`.
- PATCH Merkliste: Laufzeitprüfung, eigene Zeile, 404 bei `APP_PUSH` aus.
- Alle Push-Schreibwege hinter `APP_PUSH` (aktuell `false`).

### 3. App-Anbindung und Oberfläche

- Erlaubnis erst in `pushSchalten` beim Einschalten; Lebenszeichen max. 1×/Tag und nur mit Merker (P5-Absicht).
- 401 → anonyme Route; `mitteilungsZiel` nur relative Pfade; `MITTEILUNG_START_EVENT` bricht Startanimation ab.
- „Wann willst du hin?“ nur nach `gespeichert: 'konto'`; Browser: gewählter Tag als Text, App: ändern.
- Checkboxen in `<label>`, Dialog `aria-labelledby`, Navy-Kasten / Theme-Variablen für Dialog; `google-auth==2.63.6` (P1).

### 4. Job und Workflow

- A19 in einer Regel; Fenster 17:30–21:00 Europe/Berlin; Beanspruchen/Freigeben; ungültige Tokens löschen;
  Aufräumen vor `senden` und ohne `PUSH_AKTIV`; Test nur `PUSH_TESTGERAETE`, kein Datum; Logs ohne Token/Nutzer-ID;
  keine Token-Workflow-Eingaben; sensible Events ohne Titel/Ort/Uhrzeit; P7 Eventpfad vs. `/merkliste`.
- Cron 16:20/17:20/18:20 UTC; Rückweg 5 (`PUSH_AKTIV` ≠ 1 → kein Versand) eingehalten.

### 5. Einwilligung und Datenschutz-Entwurf

- Wortlaut `TEXT.pushWochenende` = SQL-Zeile; Version `push-wochenende-2026-12` (P2 Entwurf).
- Entwurf spiegelt Token/Plattform/Schalter/Nachweis, Erinnerungen lit. b, Wochenende lit. a + UWG, FCM/DPF,
  90 Tage, Widerruf, Auskunft ohne Token – passend zum Code (F1–F4 weiter Anwalt, Schritt 6).

## Vorbedingungen für den Deploy (kein Codebefund)

P6: zuerst `database/push_2026-12-15.sql`, danach `einwilligungstexte_2026-12-15.sql` (Wortlaut freigeben), dann
Deploy mit **`APP_PUSH = false`**. Sonst scheitert das geplante `aufraeumen` in `push.yml` an der fehlenden Tabelle.
`PUSH_AKTIV = 1` und `APP_PUSH = true` erst nach Test-Push und Schritt-4-Abschluss (P3/P4).

## Fazit

**deploybereit: nein**

Befund 1 (mittel) widerspricht P5 nach vollständigem Abschalten bzw. Abmelden ohne Wochenend-Tipps. Mit
`APP_PUSH = false` ist die Website folgenlos, der Fehler liegt aber im auszuliefernden Bau und würde beim Einschalten
sofort greifen. Nach Korrektur von Befund 1 (und idealerweise der geringen Punkte) erneut prüfen; Deploy dann mit
SQL-Vorbedingung und `APP_PUSH` aus.

## Einarbeitung (Claude, 15.12.2026)

1. **Befund 1 (mittel) – behoben, beide Vorschläge:**
   - Server (`web/lib/push-geraet.ts`): Eine Zeile gibt es nur mit mindestens einem Schalter an. Ohne Zeile legt nur
     ein Aufruf an, der einen Schalter **einschaltet**; sonst Plan `keine` (200, Zustand aus, nichts gespeichert –
     auch bei unbekanntem `vorher`). Sind nach einem Aufruf beide Schalter aus, wird die Zeile gelöscht, auch nach
     Lebenszeichen, Token- oder Kontowechsel.
   - App (`web/lib/app.ts`, `merkerNachAntwort`): Antwort mit beiden Schaltern aus → `ddd-push-token` und
     `ddd-push-gesehen` werden entfernt (nach `pushSchalten` und nach Lebenszeichen/`tokenReceived`, damit auch nach
     dem Abmelden ohne Wochenend-Tipps). Fehlerantworten (z. B. 429) lassen den Merker stehen.
   - Tests in `web/tests/push-geraet.test.ts` angepasst und ergänzt (Lebenszeichen ohne Zeile, unbekanntes `vorher`,
     Kontowechsel ohne Wochenend-Tipps, Altbestand ohne Schalter).
2. **Befund 2 – behoben:** Kontrollzeile `service_role: push_freigeben` im Kontrollblock. (Die SQL ist schon
   ausgeführt; die Zeile prüft nur, eine Wiederholung ist möglich, aber nicht nötig.)
3. **Befund 3 – behoben:** Kommentare in `pipeline/push_versand.py` und `push.yml`: „jedes Gerät, 90 Tage nicht
   gesehen, unabhängig von PUSH_AKTIV“.
4. **Befund 4 – behoben:** Hinweis auf die Datenschutzerklärung auf der Seite „Mitteilungen“ erst mit
   `DATENSCHUTZ_APP_LIVE` (Schritt 6, dann mit Anker `#app`); bis dahin informiert der Einwilligungstext selbst.

Zusätzlich: Der Probelauf (`push.yml`, Aufgabe `probe`) prüft jetzt den Firebase-Zugang mit `validate_only` an eine
Kennung, die es nicht gibt – nichts wird zugestellt.

## Nachprüfung (Cursor, 15.12.2026)

Grundlage: Einarbeitung oben; Stand **fcf687a**, Diff `86473fb..fcf687a` (für Schritt 5 maßgeblich Commit
`fcf687a` selbst: `app.ts`, `push-geraet*.ts`, `push.tsx`, SQL-Kontrollzeile, `push_versand.py`, `push.yml`, Tests).
Kein Code geändert.

### Befund 1–4

| Nr. | Status | Beleg |
|---|---|---|
| 1 | behoben | `meldungPlanen`: ohne Basis nur INSERT bei Einschalten, sonst `keine`; beide Schalter aus → immer `loeschen` (auch Lebenszeichen/Kontowechsel/Altbestand). `meldungAusfuehren` kennt `keine`. `merkerNachAntwort` in `app.ts`: Merker nur bei einem Schalter an, sonst `vergessen` (nach `pushSchalten` und `tokenMelden`); 429 lässt Merker. Tests angepasst/ergänzt. |
| 2 | behoben | Kontrollzeile `service_role: push_freigeben` in `database/push_2026-12-15.sql`. |
| 3 | behoben | Kommentare Job + Workflow: „unabhängig von PUSH_AKTIV“. |
| 4 | behoben | Hinweis hinter `DATENSCHUTZ_APP_LIVE = false` in `push.tsx`, Link mit `#app`. |

### Keine neuen Fehler (Schwerpunkte)

- **Keine Gerätezeile ohne Schalter:** Lebenszeichen ohne Zeile → 200, Tabelle leer; unbekanntes `vorher` (auch mit
  `wochenende: true` im Body) legt nichts an; Kontowechsel ohne Wochenende löscht; Altbestand beide aus → löschen.
  Bewusste Abweichung von A6-Satz „unbekanntes vorher → Zeile alle Schalter aus“ zugunsten von P5 (in der Einarbeitung
  und den Tests festgehalten) – kein Rückfall.
- **Merker:** gesetzt nur bei Antwort mit Schalter an; nach Opt-out bzw. `keine` entfernt; `pushStatus` schreibt den
  Merker nicht; Abmelden ohne Wochenende: nächstes Lebenszeichen/`tokenReceived` räumt den Merker nach `keine` ab.
- **`validate_only`:** `FcmSender.zugang_pruefen` setzt `validate_only` neben `message`, Token `PRUEF_TOKEN` (keine
  echte Kennung); OK bei FCM-`OK` oder `UNGUELTIG`; `PERMISSION_DENIED` → FEHLER. `probe` in `main`: ohne
  `FIREBASE_DIENSTKONTO_JSON` weiter Exit 0; mit Secret Zugang prüfen, Exit 1 bei Fehlschlag. `push.yml` Probelauf
  reicht die Firebase-Secrets. Test `test_zugang_pruefen_validate_only`. Kein Zustellen, keine Tokens im Log.

### Fazit Nachprüfung

**deploybereit: ja**

Befunde 1–4 sind wie in der Einarbeitung beschrieben umgesetzt; die genannten Schwerpunkte halten. Weiter
`APP_PUSH = false` bis Test-Push / Schritt 4 (P3); SQL laut Plan bereits gelaufen. `PUSH_AKTIV = 1` und `APP_PUSH`
an erst danach.
