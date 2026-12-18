# Cursor-Prüfung: Instagram-Handles Schritt 0 (16.12.2026)

Grundlage: Umsetzung vor dem Push auf Branch `claude/fork-orte-guide-935048`, Commit `aa2afce`
(Diff gegen `origin/claude/setup-project-structure-5QNOf`). Plan
`docs/plan-orte-instagram-2026-12-16.md` Abschnitte 3 und 6 (Nachprüfung A). Kein Code geändert.

Geprüft: `scraper/orte/instagram_abgleich.py`, `.github/workflows/instagram-handles.yml`,
`tools/meta_pruefen.py` (`PFLICHT_RECHTE`), `tests/test_instagram_abgleich.py` (15) +
`tests/test_meta_pruefen.py` (4) = 19, lokal grün mit Projekt-`.venv`.

## Befunde

### 1. gering · `instagram_abgleich.py` `rechte_lesen` · `input_token` in der Query-URL

`debug_token` bekommt `input_token=token` als Query-Parameter (Meta-Vorgabe, gleiches Muster wie
`tools/meta_pruefen.py`). Der Bearer-Token für alle übrigen Abrufe steht nur im Kopf
`Authorization`. Bei Verbindungsfehlern gibt `Meta.get` bewusst nur den Exception-Typ aus, nicht
`str(fehler)` – damit erscheint die URL (mit Token) nicht in der Konsolenausgabe.

Fehlerfall: Token landet in Meta-/Proxy-Access-Logs der `debug_token`-Anfrage; bei künftigem
verbose httpx-Logging oder unvorsichtiger Exception-Ausgabe könnte er lokal sichtbar werden.

Vorschlag: so belassen (Meta erzwingt `input_token` in der Query; konsistent mit `meta_pruefen`).
Optional später einen App-Access-Token nur für `debug_token` nutzen – für Schritt 0 nicht nötig.
Bestehende Absicherung (kein `str(HTTPError)`) beibehalten.

### 2. gering · `tests/test_instagram_abgleich.py` · Seiten-Token-Rückfall und Job-Zusammenfassung ungetestet

Abgedeckt: Erfolg, Recht fehlt, Advanced Access getrennt, Limit-Abbruch, ungültiger Token, fehlende
Secrets, Handle-Filter/`INSTAGRAM_TEST_HANDLES`, max. 10, nur `--test`, Standardliste, kein Token
in `print`. Nicht abgedeckt: Rückfall über `seiten_token` (Erfolg und Misserfolg), Abbruch bei
`art == "token"` während der BD-Schleife, Schreiben nach `GITHUB_STEP_SUMMARY` ohne Token-Leak.
`tests/test_meta_pruefen.py` prüft `instagram_manage_insights` nicht in `PFLICHT_RECHTE`.

Fehlerfall: Regression am Seiten-Token-Pfad oder Token in der Summary fällt erst im echten Job auf.

Vorschlag: vor oder nach dem ersten Live-Lauf 1–2 Tests für Seiten-Token und Summary ergänzen;
in `test_pflichtrechte_wie_plan` `instagram_manage_insights` asserten. Blockiert den Push nicht.

### 3. gering · `instagram_abgleich.py` · ungenutzte Konstante `EIGENES_PROFIL`

`EIGENES_PROFIL = "dies.das.duesseldorf"` ist gesetzt, wird in Schritt 0 nirgends verwendet (Filter
gegen das eigene Konto gehört zu Schritt 1 / Kandidaten-Extraktor).

Fehlerfall: keine Laufzeitwirkung; leichte Verwirrung beim Lesen.

Vorschlag: entfernen oder mit kurzem Kommentar „für Schritt 1“ stehen lassen.

### 4. gering · `tools/meta_pruefen.py` · `PFLICHT_RECHTE` zeigt ✗ bis zum neuen Token

`instagram_manage_insights` steht jetzt in der Social-Grundprüfung. Solange der Systembenutzer-Token
das Recht nicht hat, erscheint dort ein ✗ – die Prüfung bricht deshalb nicht ab (nur `zeile`-Ausgabe).

Fehlerfall: Auftraggeber hält die Social-Grundprüfung für „kaputt“, obwohl Posten weiter die alten
Rechte nutzt.

Vorschlag: **vertretbar** und planmäßig (Schritt 0: Recht parallel in `PFLICHT_RECHTE`). Optional in
der Ausgabe einen Halbsatz „für Business Discovery / Instagram-Handles“. Getrennt halten ist nicht
nötig, solange klar ist, dass ein ✗ hier nur die Checkliste ist.

## Geprüft, ohne Befund

1. **Nichts schreiben / kein Instagram-Scraping.** Nur `httpx` GET auf `graph.facebook.com/v27.0`;
   kein Supabase, kein `Meta.post`, kein Abruf von `instagram.com`. `--test` ist der einzige Modus.
2. **Token in Ausgabe.** Token nur im Authorization-Kopf bzw. als `input_token` bei `debug_token`
   (Befund 1). Prints, Urteil und Summary-Tabelle enthalten Handles, Namen, Websites, Follower und
   Meta-Fehlertexte – Tests prüfen `geheim` nicht in `print`. Seiten-Token: „wird nicht angezeigt“.
3. **Workflow-Sicherheit.** Nur `workflow_dispatch` (kein `schedule`/`push`); `permissions:
   contents: read`; Handles über `INSTAGRAM_TEST_HANDLES` in der Umgebung, Run-Zeile fest
   `python … --test`; Filter `handle_normal` / `HANDLE` vor Nutzung in
   `business_discovery.username(…)`. Secrets wie `deploy.yml` (`vars.* || secrets.*`). Eigene
   Concurrency-Gruppe `instagram-handles`.
4. **Deploy / andere Jobs.** `deploy.yml` unverändert. Push der Workflow-Datei auf den Hauptbranch
   löst wie jeder Push den Website-Deploy aus – erwartet, nicht durch diese Datei verursacht. Der
   neue Job startet dabei nicht mit.
5. **Business Discovery.** Form
   `GET /{ig_id}?fields=business_discovery.username(x){username,name,website,followers_count,media_count}`,
   API `v27.0`, Pause 2 s, Abbruch bei `token`/`limit`. Fehler-Reihenfolge:
   nicht_gefunden → token → limit → advanced_access (Text) → recht (Codes/Text) – trennt „Recht fehlt“
   (inkl. Liste fehlender Scopes), „Advanced Access“ und „Rechte am Token da, Rolle/App prüfen“
   (Nachprüfung A).
6. **Seiten-Token-Rückfall.** Nur wenn kein Erfolg und Fehler `recht`/`advanced_access`; Token nie
   ausgegeben; sinnvoll als zweiter Versuch.
7. **Plan-Ablauf Schritt 0.** Zuerst Rechte lesen und BD testen, Token erst bei Bedarf neu – im Code
   so umgesetzt.

## Gesamturteil

pushfähig: **ja**

Schritt 0 ist schreibgeschützt, workflow-sicher und an Plan/Nachprüfung A ausgerichtet. Die vier
Befunde sind gering (bekannter `debug_token`-Trade-off, Testlücken, tote Konstante, erwartetes ✗ in
`meta_pruefen`). Nach Merge auf den Hauptbranch Workflow von Hand starten; je nach Ergebnis Recht
ergänzen bzw. Advanced-Access-Risiko notieren.

---

## Einarbeitung (Claude, 17.12.2026)

- **Befund 1:** belassen (Meta verlangt `input_token` in der Query); Begründung als Docstring in `rechte_lesen` und
  Kommentar in `Meta.get`; neuer Test `test_verbindungsfehler_ohne_url` sichert, dass ein Verbindungsfehler die URL mit
  Token nicht ausgibt.
- **Befund 2:** Tests ergänzt – Seiten-Token-Rückfall (Erfolg, Misserfolg, ohne `META_PAGE_ID` kein Rückfall), Abbruch
  bei Token-Fehler, Job-Zusammenfassung (Inhalt, kein Token); `test_pflichtrechte_wie_plan` prüft
  `instagram_manage_insights`. 25 Tests in beiden Dateien grün.
- **Befund 3:** `EIGENES_PROFIL` entfernt (kommt mit dem Extraktor in Schritt 1).
- **Befund 4:** `tools/meta_pruefen.py` nennt beim Recht `instagram_manage_insights` den Zweck („für Instagram-Handles
  der Häuser / Business Discovery, nicht fürs Posten“).
