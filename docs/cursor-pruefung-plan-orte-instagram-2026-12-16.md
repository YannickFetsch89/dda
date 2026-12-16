# Cursor-Prüfung: Plan Instagram-Handles der Häuser (16.12.2026)

Grundlage: `docs/plan-orte-instagram-2026-12-16.md` (freigegeben, F1–F6), Branch
`claude/fork-orte-guide-935048`. Noch kein Umsetzungs-Code. Kein Code geändert.

Abgeglichen mit: `database/schema_orte.sql`, `web/lib/social/konfig.ts` (`handleAus`),
`web/app/api/intern/social-auswahl/route.ts`, `pipeline/social.py` (Erwähnungsprüfung),
`web/lib/admin/orte.ts` / `bearbeiten.tsx`, `scraper/orte/clubs_profil.py` (`profil_links`),
`tools/meta_pruefen.py` (`PFLICHT_RECHTE`), Social-Plan E15, Meta-Doku Business Discovery
(Stand Abruf 16.12.2026).

## Befunde

### 1. mittel · Plan Abschnitt 3 / Schritt 0 · Business Discovery: Pflichtrecht `instagram_manage_insights` fehlt in der Plan-Annahme

Der Plan nennt für Business Discovery nur `instagram_basic` und `pages_read_engagement`
(plus `ads_read` bei Business-Manager-Rolle). Die aktuelle Meta-Doku verlangt zusätzlich
**`instagram_manage_insights`**. In `tools/meta_pruefen.py` steht `instagram_manage_insights`
nicht in `PFLICHT_RECHTE` (Social-Plan führt es nur als optionales Insights-Recht).

Fehlerfall: Schritt 0 schlägt mit Rechtefehler fehl, obwohl `instagram_basic` und
`pages_read_engagement` vorhanden sind – oder der Abgleich liefert dauerhaft „prüfen“.
Der Plan hat einen Rückfall (alles „prüfen“ ohne Meta), aber die Rechte-Liste ist unvollständig
und der Systembenutzer-Token fehlt dem Recht voraussichtlich.

Vorschlag: In Abschnitt 3 und Schritt 0 `instagram_manage_insights` ergänzen; vor oder mit
Schritt 0 im Meta-App-Dashboard anfordern und in `PFLICHT_RECHTE` / Token aufnehmen. Ob für
fremde Business-Konten später Advanced Access nötig wird, klärt Schritt 0 empirisch – im Plan
als Risiko nennen (nicht als Blocker, Rückfall existiert).

### 2. mittel · Plan 4.1 · Domain-Ableitung aus `events.quelle_url` braucht eine explizite Allowlist

Die Idee (nur Haus-Scraper, keine Aggregatoren) ist richtig und deckt sich mit `main.py`
`QUELLEN` (Tier 1 = Aggregatoren/APIs). Im Code gibt es aber **keine** fertige Domain→Haus-
Zuordnung; `quelle_url` kann bei Tier-2-Häusern trotzdem auf Ticketshops zeigen (z. B.
Stagedates), die dann zu Recht nicht greifen – oder uneinheitliche Hosts (www, Pfade).

Fehlerfall: Unvollständige oder zu großzügige Heuristik lässt Aggregator-Domains durch oder
findet nichts, obwohl ein Haus-Scraper existiert.

Vorschlag: Im Bau eine feste Allowlist (Host → Quellname) nur aus Tier-2/3-Modulen pflegen;
Tier-1-Hosts (Rausgegangen, Ticketmaster, visitduesseldorf, AllEvents, Meetup, PRINZ,
Stagedates, …) hart sperren. Im Plan einen Satz dazu ergänzen.

### 3. gering · Plan 4.4 / Admin · Freies Feld „Instagram“ ohne Handle-Muster

`stammdatenPruefen` prüft `instagram` nur auf Länge ≤ 100, nicht auf
`^[A-Za-z0-9._]{1,30}$` bzw. Profil-URL. `handleAus` verwirft Ungültiges erst in der
Social-Auswahl – dann erscheint keine Erwähnung, aber Müll bleibt in der Spalte.

Fehlerfall: Tippfehler oder komplette Profil-URL mit Query landen in `orte.instagram`; Social
nutzt sie still nicht.

Vorschlag: `admin_ort_instagram` und idealerweise auch das Stammdaten-Feld mit demselben
Muster wie `HANDLE` / `handleAus` absichern (URL → Handle normalisieren, speichern als
Handle ohne `@`).

### 4. gering · Plan 4.1 · Baustein `profil_links` ist nur Ausgangspunkt

`clubs_profil.profil_links` liefert Instagram- **und** RA-Links, ohne Filter für `/p/`, `/reel/`,
`/explore`, `/stories`, `/tv` und ohne Ausschluss von `@dies.das.duesseldorf`. Der Plan beschreibt
die Filter korrekt, der Baustein allein reicht nicht.

Vorschlag: Im Bau eigenen Extraktor (oder klar gefilterte Nutzung) vorsehen – im Plan optional
einen Halbsatz „nicht 1:1 `profil_links`“.

## Geprüft, ohne Befund

1. **Bestand und Social-Anbindung.** `orte.instagram` existiert (`schema_orte.sql`). Die Auswahl
   lädt Handles über `ort_id` und `handleAus` (Handle oder `instagram.com/…`-URL).
   `pipeline/social.py` erlaubt `@`-Erwähnungen nur aus `ort_instagram` plus eigenes Profil,
   höchstens 3 (`HANDLES_MAX`). Entspricht Social-Plan E15. Admin-Feld „Instagram“ in
   Stammdaten ist vorhanden und editierbar.

2. **Grundsatz „falsches Handle schlimmer als keins“ + F3.** Alles bestätigen in Welle 1 passt
   zur Caption-Prüfung und zum Risiko fremder Erwähnungen. Bewertung sicher/wahrscheinlich/prüfen
   ist als Priorisierung im Admin belastbar, solange nichts ungeprüft nach `orte.instagram`
   geschrieben wird.

3. **Scraping-Rahmen.** robots.txt, ≥ 2 s Pause, kein Playwright, kein Abruf von Instagram selbst
   – konform mit CLAUDE.md und Meta-Nutzungsbedingungen. Aggregatoren in 4.1 namentlich
   ausgeschlossen (Richtung stimmt; Allowlist siehe Befund 2).

4. **Speicherung.** `extras.instagram_kandidaten` / `instagram_verworfen` ohne Schemaänderung
   passt zum Projekt. Neue SQL-Funktion mit `admin_pflicht`, SECURITY DEFINER, Protokoll –
   gleiches Muster wie andere Admin-Orte-Funktionen. Freies Feld und Übernehmen können
   koexistieren, wenn Übernehmen `orte.instagram` setzt und Kandidaten räumt.

5. **Wirkung / Lücken.** 42 % Events ohne `ort_id` und F6 (Gruppenkonto) sind klar benannt;
   Verweis auf `pipeline/ort_zuordnung.py` / Scraper-Sitzung ist richtig. Wiederholung von Hand
   (F5) und Hinweis bei umbenannten/gelöschten Konten ohne stilles Löschen – angemessen.

6. **Schritt 0.** Manueller Mini-Workflow auf dem Hauptbranch, schreibt nichts – korrekt für GitHub.
   Rückfall ohne Business Discovery ist geplant.

7. **Recht (Hinweis, kein Gutachten).** Öffentliche Website-Links der Häuser + offizielle Meta-API;
   gespeichert werden Handle, öffentlicher Name, Website-Feld, Follower – keine Bilder. Kein
   Instagram-Scraping. DSGVO: Geschäftsprofile, berechtigtes Interesse an korrekten Erwähnungen
   plausibel; Impressum/Datenschutz später nur anfassen, wenn die Social-Nutzung (Mentions) das
   verlangt (liegt bei der Social-Sitzung).

8. **Kosten / Abnahme.** Keine API-Kosten laut Meta für Business Discovery; Abnahme (≥ 80 % der
   Top-61, keine ungeprüften Handles, Erwähnung im nächsten Post) ist prüfbar.

## Gesamturteil

freigabefähig: **ja** (nach Einarbeiten der Befunde 1–2 in den Plan-Text; 3–4 können in die
Umsetzung wandern)

Der Plan ist schlüssig an den vorhandenen Social-/Admin-Code angebunden, entscheidungsfest
(F1–F6) und risikobewusst (Bestätigungspflicht). Vor Schritt 0 unbedingt die Meta-Rechte
korrigieren (`instagram_manage_insights`). Die beiden mittleren Befunde blockieren den Bau
nicht, wenn Schritt 0 den Abgleich testet und der Plan den Rechte- und Allowlist-Punkt nachzieht.
