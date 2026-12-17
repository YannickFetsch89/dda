# Cursor-Nachprüfung: Plan Instagram-Handles der Häuser (16.12.2026)

Grundlage: kompletter Plan `docs/plan-orte-instagram-2026-12-16.md` auf Branch
`claude/fork-orte-guide-935048`, Stand Commit `bab0a64` (nach `e317f19`, inkl. Anhang B).
Erste Prüfung: `docs/cursor-pruefung-plan-orte-instagram-2026-12-16.md`. Kein Code geändert.

Abgeglichen mit: Plan Abschnitte 1–10 und 4.1–4.5, `tools/meta_pruefen.py` (`PFLICHT_RECHTE`),
`web/lib/social/konfig.ts` (`handleAus`/`HANDLE`), `web/lib/admin/orte.ts` (`stammdatenPruefen`),
`main.py` `QUELLEN`, `scraper/utils/ticket_link.py` (`ANBIETER`), `scraper/orte/clubs_profil.py`
(`profil_links`), Meta-Doku Business Discovery (Abruf 16.12.2026).

## Frühere Befunde

### Befund 1 (mittel) – Meta-Recht `instagram_manage_insights`
**erledigt.** Abschnitt 3 und Schritt 0 nennen `instagram_basic`, `pages_read_engagement` und
`instagram_manage_insights`; bei Business-Manager-Rolle zusätzlich `ads_read`. Advanced Access als
Risiko mit Rückfall (alles „prüfen“) ist klar. Auftraggeber-Ablauf: Recht am Systembenutzer-Token
ergänzen, GitHub-Secret `META_TOKEN` neu setzen, `PFLICHT_RECHTE` erweitern. Meta-Doku bestätigt
genau diese Pflichtrechte für Business Discovery.

Hinweis (siehe neuer Befund A): Schritt 0 sagt noch „Vorher“ Token neu – sinnvoller zuerst Rechte
auslesen und BD testen (Anhang-B-Frage 1).

### Befund 2 (mittel) – Allowlist Domain-Ableitung
**erledigt.** 4.1: feste Allowlist Host → Haus-Scraper nur Tier-2/3 aus `QUELLEN`; Tier-1 und
Ticketshops hart gesperrt; Host-Normalisierung (`www.` weg). Nicht in Allowlist → Handarbeit.
Richtung und Ausschluss der Aggregatoren passen.

Hinweis (neuer Befund B): die Sperrliste im Plantext ist beispielhaft; beim Bau die vollständige
`ANBIETER`-Liste aus `ticket_link.py` plus alle Tier-1-Hosts aus `QUELLEN` übernehmen.

### Befund 3 (gering) – Handle-Muster im Admin
**erledigt.** 4.4: SQL-Funktion und `stammdatenPruefen` normalisieren wie `handleAus` (Profil-Link →
Handle, `@` weg) und speichern nur `^[A-Za-z0-9._]{1,30}$`. Bestand laut Plan: `instagram` überall
leer → keine Konfliktwerte. Bisheriges Verhalten (nur Länge ≤ 100) wird bewusst enger; Social
(`handleAus`) akzeptiert weiter Handle und URL, nach Speicherung nur noch Handle – konsistent.

### Befund 4 (gering) – eigener Extraktor statt `profil_links`
**erledigt.** 4.1: eigener Extraktor; `profil_links` nur Vorbild; Filter `/p/`, `/reel/`, `/reels/`,
`/explore`, `/stories`, `/tv`, `/accounts`, eigenes Konto; Handle-Muster wie Social.

Hinweis (neuer Befund C): `_u/` und `l.instagram.com` fehlen noch in der Filterliste.

## Neue Befunde

### A. gering · Abschnitt 3 / Schritt 0 · Reihenfolge Token vs. Test

Schritt 0 verlangt, **vorher** `instagram_manage_insights` zu ergänzen und `META_TOKEN` neu zu setzen.
Klarer und robuster: Schritt 0 zuerst die vorhandenen Rechte des bestehenden Tokens auslesen
(`debug_token` / Rechteliste) und Business Discovery mit 5 Handles testen; erst bei fehlendem Recht
(oder BD-Fehler) Token neu erzeugen und Secret setzen. So sieht der Auftraggeber den Ist-Zustand,
ohne unnötig umzubauen, und Advanced-Access-Fehler werden vom Rechte-Mangel unterscheidbar.

Fehlerfall: Token wird neu erstellt, obwohl der eigentliche Blocker Advanced Access oder ein anderes
Feld war – unnötige Arbeit, unklarer Fehlerbericht.

Vorschlag: In Schritt 0 und Abschnitt 3 die Reihenfolge anpassen: (1) Rechte lesen + BD-Test,
(2) bei Bedarf Recht ergänzen / Token neu / Secret setzen, (3) erneut testen; parallel `PFLICHT_RECHTE`.

### B. gering · 4.1 · Sperrliste nur beispielhaft gegenüber `ticket_link.ANBIETER`

Genannt: Rausgegangen, Ticketmaster, visitduesseldorf, AllEvents, Meetup, PRINZ, Stagedates,
Kulturportal, RA, Eventim, neanderticket. In `ticket_link.ANBIETER` zusätzlich u. a. Reservix,
ADticket, pretix, Eventbrite, Live Nation, ticket.io, YesTicket, Westticket, myticket, vivenu,
Ticket Tailor, KölnTicket, … – und aus Tier 1 explizit Hosts wie `allevents.in`, `meetup.com`,
`prinz.de`, `ra.co`, `kulturportal-duesseldorf.de`. Allowlist-Idee reicht; die Plan-Sperrliste allein
ist unvollständig, wenn der Bau sie wörtlich abschreibt.

Fehlerfall: Domain-Ableitung nimmt z. B. `reservix.de` oder `livenation.de` als „Haus-Website“.

Vorschlag: Im Bau Sperrliste = alle Tier-1-Hosts aus `QUELLEN` (kanonische Domains der Module) ∪
Keys aus `ANBIETER` (ohne `None`-Einträge egal); Plan optional um einen Satz „Sperrliste =
`ticket_link.ANBIETER` + Tier-1-Hosts“ ergänzen. Allowlist weiter nur echte Haus-Hosts der Tier-2/3-
Scraper.

### C. gering · 4.1 · Extraktor: `_u/`, `l.instagram.com`, Query

Filterliste deckt Post-/Explore-Pfade ab, nicht aber:
- `instagram.com/_u/<handle>` (App-/Redirect-Form) – `handleAus` nähme sonst `_u` als Handle
  (`instagram.com/([^/?#]+)`);
- `l.instagram.com` (Link-Shim) – kein Profil-Handle ohne Auflösung; verwerfen, nicht folgen;
- Query/Fragment und Host-Varianten (`www.`, `m.`) – beim Extrahieren Pfad segmentieren, Query
  verwerfen, Host normalisieren (Großschreibung Handle: Muster erlaubt beides, Speichern wie Social
  üblich kleinschreiben oder unverändert – einmal festlegen).

Fehlerfall: Kandidat `_u` oder leerer/falscher Treffer aus Redirect-Links; Admin speichert Müll, wenn
„wie handleAus“ wörtlich ohne `_u`-Sonderfall.

Vorschlag: In 4.1 Filter um `_u`, `l.instagram.com` ergänzen; Extraktion: nach Host-Match erstes
Pfadsegment, bei `_u` das zweite; Query/Fragment ignorieren. Optional denselben `_u`-Schutz in
`handleAus` / Stammdaten-Normalisierung (liegt bei der Umsetzung von 4.4).

### D. gering · Abnahme 9 / 4.5 · Kleine Widersprüche zur Entscheidung F3/F5

- Abnahme: „Kein ungeprüftes Handle … (**außer nach F3**)“ – F3 ist aktuell **alles bestätigen**,
  also gibt es keine Ausnahme. Die Klammer wirkt wie Alttext aus dem Vorschlag „sicher automatisch“.
- 4.5: „Monatlich (oder von Hand)“ – F5 ist **von Hand**, Zeitplan erst nach Welle 2.

Fehlerfall: Lesende erwarten Auto-Übernahme oder monatlichen Cron, obwohl F3/F5 das nicht vorsehen.

Vorschlag: In 9 die Klammer streichen oder „erst nach späterer Lockerung von F3“. In 4.5 an F5
anpassen: „von Hand; monatlicher Zeitplan erst nach Welle 2 / F5“.

## Geprüft, ohne Befund

1. **Ziel und Social-Anbindung** (1): `orte.instagram` → `handleAus` → Caption-Erwähnungen, max. 3 –
   stimmt mit Code und Social-Plan E15. Grundsatz „falsches Handle schlimmer als keins“ + F3 alles
   bestätigen bleiben stimmig.
2. **Bestand / Abgrenzung** (2, 7): 42 % ohne `ort_id`, Verweis Scraper/`ort_zuordnung.py`; Collabs und
   Veranstalter ≠ Ort bleiben draußen. F6 Gruppenprüfung (eigenes Konto vor übergeordnetem) in 4.1 und
   5 konsistent.
3. **Vorgehen 4.2–4.4:** Bewertungsstufen sicher/wahrscheinlich/prüfen; Rate-Limit und Abbruchcodes;
   Speicherung nur in `extras`; Admin Filter/Cockpit/Übernehmen/Verwerfen; SQL mit `admin_pflicht` und
   Protokoll – schlüssig, keine neuen Lücken.
4. **Schritte 0–5:** Probe ohne Schreiben → SQL → Admin → Schreiblauf → Welle 2; Cursor-Prüfung vor
   Livegang 2–4; Push nur nach OK. Zuständigkeiten (Auftraggeber SQL/Token/Bestätigung, Orte-Sitzung
   Bau, Social nutzt Handles) klar.
5. **Recht/Kosten/Abnahme:** kein Instagram-Scraping, öffentliche Geschäftsdaten, keine API-Kosten;
   Abnahme ≥ 80 % der Top-61 und sichtbare @-Erwähnung prüfbar (nach Korrektur Befund D nur redaktionell).
6. **Meta-Rechte inhaltlich:** Liste im Plan deckt die aktuelle Business-Discovery-Doku ab; `ads_read`
   steckt bereits in `PFLICHT_RECHTE` (BM-Fall). Advanced Access bleibt korrekt als Risiko, kein Blocker.

## Gesamturteil

freigabefähig: **ja**

Die vier Befunde der ersten Prüfung sind im Plantext erledigt. Die vier neuen Punkte sind gering
(Reihenfolge Schritt 0, vollständige Sperrliste beim Bau, Extraktor-Lücken `_u`/`l.instagram.com`,
redaktionelle F3/F5-Abnahme) und blockieren den Bau nicht. Empfohlen: A und C vor oder mit Schritt 0 /
Extraktor-Bau nachziehen; B und D in Plan oder Umsetzung vermerken.
