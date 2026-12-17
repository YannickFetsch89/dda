# Cursor-Prüfung: Instagram-Handles Schritt 1 (17.12.2026)

Grundlage: Umsetzung vor dem Push auf Branch `claude/fork-orte-guide-935048`, Commit `39d7e31`
(Diff gegen `origin/claude/setup-project-structure-5QNOf`). Plan
`docs/plan-orte-instagram-2026-12-16.md` 4.1–4.3, F1–F6, Abschnitt 10 (A–D). Kein Code geändert.

Geprüft: `scraper/orte/instagram_handles.py`, `.github/workflows/instagram-handles.yml`,
`tests/test_instagram_handles.py` (31, lokal grün), kleine Korrektur in
`tests/test_instagram_abgleich.py`, Abgleich mit `main.py` `QUELLEN`,
`scraper/utils/ticket_link.py` `ANBIETER`, `web/tests/social-bildquellen.test.ts` (E13-Ausnahme),
`scraper/orte/ortsbilder.py` (robots-Muster).

## Befunde

### 1. mittel · `Abrufer` (`follow_redirects=True`) · Weiterleitung auf instagram.com möglich

Der Client folgt Redirects. Leitet die Startseite (oder eine Unterseite) eines Hauses auf
`instagram.com` / `www.` / `m.` um, lädt der Abrufer die Instagram-HTML und der Extraktor liest
Handles daraus – das ist ein Abruf von Instagram, den Plan und CLAUDE.md ausdrücklich verbieten
(Nutzungsbedingungen, Sperrgefahr). `l.instagram.com` als **Link** wird im Extraktor verworfen;
eine **HTTP-Weiterleitung** der Haus-URL dorthin oder auf das Profil ist nicht abgefangen.

Fehlerfall: Haus-Website mit Meta-Refresh/302 auf das Instagram-Profil → Probe scraped Instagram;
Handles wirken „gefunden“, Herkunft ist aber nicht die eigene Seite.

Vorschlag: Nach `client.get` die End-URL prüfen (`antwort.url`); Host in
`instagram.com` / `facebook.com` (und ggf. `l.instagram.com`) → `(None, "redirect social")`, nicht
parsen. Optional End-Host gegen `SPERRE`/`DACH_HOSTS` absichern. Test mit Mock-Redirect ergänzen.
**Vor dem ersten Probe-Lauf auf dem Hauptbranch einarbeiten.**

### 2. gering · `Abrufer._abrufen` · Pause nach 429-Wiederholung leicht zu kurz

`_warten()` setzt `self.letzter` nur vor dem ersten GET. Die 429-Schleife schläft über `_backoff`,
aktualisiert `letzter` aber nicht und ruft `_warten` nicht erneut auf. Der nächste Abruf kann damit
weniger als 2 s nach dem **letzten** GET liegen (Beispiel: Backoff 1 s, danach sofort Erfolg → nächste
Seite nach Rest auf den veralteten Zeitstempel). robots.txt-Abrufe und normale Seiten nutzen
`_warten` korrekt und zählen in `abrufe`.

Fehlerfall: Bei häufigen 429 etwas dichtere Requests als die Scraping-Regel verlangt.

Vorschlag: Nach jedem GET (auch Retry) `self.letzter = time.monotonic()` setzen; Backoff parallel
zu `_warten` belassen.

### 3. gering · `ALLOWLIST` · einzelne Tier-2/3-Haus-Hosts fehlen

Sperrliste vollständig: alle geprüften Tier-1-Hosts aus `QUELLEN` (inkl. deaktivierter) und alle
`ANBIETER`-Keys stecken in `SPERRE`; Subdomains (`tickets.eventim.de`) greifen. Allowlist ist aus
kommenden Events erhoben und schließt Dach-/Betreiber-Hosts bewusst aus – richtig.

Nicht in der Allowlist u. a. `kulturschlachthof.de`, `salonamateurs.de`, `rudas-studios.com`,
`philara.de`, `classic-remise.de`, `kulturamt-neuss.de` (Globe). Wirkung nur, wenn `orte.webseite`
fehlt und `quelle_url` genau diese Hosts trägt → keine Ableitung, Handarbeit. Konservativ, kein
Aggregator-Leck.

Fehlerfall: Schauspielhaus-ähnliche Lücke (webseite leer) bei diesen Häusern ohne Ableitung.

Vorschlag: Fehlende echte Haus-Hosts der Tier-2/3-Module nachziehen, sobald sie in `quelle_url`
vorkommen; Kommentar im Modul reicht für den Push. `bookingkit.com` optional in `SPERRE`/`DACH`
(Kalenderplattform, analog Aggregator).

### 4. gering · Extraktor / Bewertung · eingebettetes Fremdprofil

Nachprüfung C ist im Extraktor umgesetzt (`_u/`, `l.instagram.com`, `m.`, Query/Fragment,
Reserviert, eigenes Konto, Fremd-Hosts wie `instagram.com.evil.de`, JSON-LD `sameAs`). Ein
Künstler-/Widget-Link auf der Haus-Seite kann trotzdem als Kandidat landen. Bewertung: bei
Namensmismatch → „prüfen“; bei einem Treffer und lockerem `name_passt` (oder Name nur aus
Füllwörtern → `True`) → „wahrscheinlich“. Mehrere Konten → „prüfen“, außer genau eines ist
„sicher“. F3 (alles bestätigen) fängt Fehlübernahmen ab.

Fehlerfall: Ein Artist-Handle wird „wahrscheinlich“, Auftraggeber übernimmt es ungelesen.

Vorschlag: so belassen für die Probe; im Bericht/Admin auffällig machen, wenn Handle-Wortstamm
nicht im Ortsnamen vorkommt. Kein Push-Blocker.

### 5. gering · Tests · Redirect-Schutz und Pause-nach-429 fehlen

31 Tests decken Hosts/Sperre/Allowlist, Extraktor, Unterseiten, Bewertung (sicher, Linkdienst,
Name, mehrere sichere/Oper), Gruppen F6, `website_waehlen` inkl. gesperrte webseite, Lauf,
Meta-Abbruch, Cache/robots/429-Backoff, Secrets nicht in Bericht/Summary ab. Kein Test für
End-URL nach Redirect (Befund 1) und für `letzter` nach 429 (Befund 2).

Vorschlag: mit dem Redirect-Fix zwei Tests ergänzen.

## Geprüft, ohne Befund

1. **Nichts schreiben.** Supabase nur `GET` (`Datenbank.alle`); Meta nur über
   `instagram_abgleich.abfragen` (GET); kein `POST`/`PATCH`. Bericht nur lokal/Artefakt/Summary.
   Keine Secrets in Markdown/JSON (Test `geheim`). Service-Key nur im Authorization-Kopf –
   Übergabe im Job vertretbar (nur Lesen im Skript, `contents: read`, nur `workflow_dispatch`).
2. **Scraping-Rahmen (außer Befund 1–2).** robots.txt je Host mit Cache, nicht lesbar = erlaubt
   (wie `ortsbilder.py`); `STANDARD_HEADERS` mit Browser-UA; Pause 2 s zwischen normalen Abrufen;
   Backoff bei 429; Seiten-Cache; max. 2 Unterseiten nur ohne Startseiten-Treffer; kein Playwright.
3. **Gesperrte `orte.webseite` ersetzen.** Richtig: Aggregator-/Dach-URL nicht scrapen, stattdessen
   Allowlist-Ableitung oder „webseite gesperrt“ → Handarbeit.
4. **Bewertung 4.2.** „sicher“ nur bei gleicher Domain; Link-Dienste → „wahrscheinlich“; Name
   unpassend → „prüfen“; genau ein sicheres Konto → Rest „prüfen“; mehrere sichere nach Name, dann
   Follower. Weder zu großzügig für Auto-Übernahme (gibt es in Welle 1 nicht) noch zu streng für die
   Probe.
5. **Gruppen F6.** „Eigenes Konto“ = Handle nur bei diesem Ort; Empfehlung bei strikter Mehrheit
   (`mit * 2 > len`) eigene, sonst übergeordnetes – entspricht der Auftraggeber-Entscheidung;
   Entscheidung bleibt im Admin.
6. **Workflow / E13.** `web/tests/social-bildquellen.test.ts`: Ausnahme `instagram-handles.yml`
   weiter erfüllt (nur `workflow_dispatch`, `contents: read`, genau eine `META_TOKEN`-Zeile, keine
   `inputs` in der Run-Zeile, `grenze` numerisch gefiltert). Timeout 60 min und Artefakt 30 Tage
   für ≈ 135 Orte angemessen; Deploy-Trigger durch Push wie üblich, Job startet nicht mit.
7. **Schritt-1-Scope.** Nur `--probe`; Schreiben erst Schritt 4.

## Gesamturteil

pushfähig: **nein** (nur wegen Befund 1)

Nach End-URL-Check gegen Instagram/Facebook (plus kurzer Test) und idealerweise dem
`letzter`-Fix nach 429: **pushfähig ja**. Befunde 3–5 können in denselben oder den nächsten Commit.
Die übrige Umsetzung von Schritt 1 (Allowlist/Sperre, Extraktor, Bewertung, F6, Workflow, Tests)
ist plan- und regelkonform.

---

## Einarbeitung (Claude, 17.12.2026)

- **Befund 1 (mittel):** Der `Abrufer` folgt Weiterleitungen nicht mehr automatisch (`follow_redirects=False`), sondern
  selbst, Schritt für Schritt (höchstens 5). Zeigt eine Weiterleitung auf Instagram, Facebook, fb.me, Threads oder einen
  gesperrten Host (`SPERRE`, auch `l.instagram.com`), wird das Ziel **nicht** abgerufen (Hinweis „weiterleitung
  <host>“). Jeder Schritt hält Pause und robots.txt des Ziel-Hosts ein; robots.txt selbst wird ohne Weiterleitung
  gelesen. Relative Links und Unterseiten werden gegen die Adresse nach der Weiterleitung aufgelöst (`endadressen`).
  Tests: Weiterleitung auf Instagram/Facebook/`l.instagram.com`/Rausgegangen (nur ein Abruf), Weiterleitung im Haus
  (gefolgt, Basis korrekt), robots am Ziel, Schleife, Weiterleitung auf sich selbst.
- **Befund 2:** Neuer `Abrufer._get` setzt den Zeitstempel **nach** jedem Abruf, auch nach 429-Wiederholungen und
  robots.txt; Test `test_pause_gilt_ab_dem_letzten_abruf_auch_nach_429` mit gesteuerter Uhr.
- **Befund 3:** Kommentar im Modul (fehlende Haus-Hosts → nur keine Ableitung, nachtragen bei Bedarf); `bookingkit.com`
  und `bookingkit.de` in `DACH_HOSTS`.
- **Befund 4:** Jeder Kandidat trägt `name_passt`; im Bericht steht ⚠ vor Konten, deren Name nicht zum Haus passt, mit
  Erklärzeile. F3 (alles bestätigen) bleibt die eigentliche Sicherung.
- **Befund 5:** siehe Tests zu 1 und 2 (35 Tests in `tests/test_instagram_handles.py`, gesamt Python 1280 grün).
- Lokaler Probelauf (nur Sammeln, erste 15 Häuser) mit dem neuen Abrufer: Ergebnis unverändert 13/15.
