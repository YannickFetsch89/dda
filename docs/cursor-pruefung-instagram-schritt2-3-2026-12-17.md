# Cursor-Prüfung: Instagram-Handles Schritte 2 und 3 (17.12.2026)

Grundlage: Branch `claude/fork-orte-guide-935048`, Commit `1a208ff` (u. a. SQL + Admin). Plan
`docs/plan-orte-instagram-2026-12-16.md` 4.3/4.4, Schritte 2–3; Probe 2
`docs/instagram-handles-probe-2-2026-12-17.md`. Kein Code geändert. SQL lokal nicht ausgeführt –
nur gelesen (PL/pgSQL, jsonb, Rechte).

Geprüft: `database/orte_instagram_2026-12-17.sql`, `web/lib/admin/orte.ts`,
`web/app/api/admin/orte/route.ts`, `web/app/api/admin/orte/[id]/route.ts`,
`instagram-abschnitt.tsx`, `bearbeiten.tsx`, `liste.tsx`, `web/lib/admin/cockpit.ts`,
`web/tests/admin-orte-instagram.test.ts` (7, vitest grün), Dach-Nachsuche in
`scraper/orte/instagram_handles.py` + Python-Test, Abgleich mit `handleAus` /
`pipeline/social.py`.

## Befunde

### 1. gering · `ort_instagram_kandidaten_setzen` · Feld `website` ohne http(s)-Pflicht

`quelle` muss `^https?://[^\s]+$` erfüllen; `website` nur „kein Whitespace“. Damit könnte
`javascript:…` oder ein beliebiges Schema in `extras` landen. Der Admin zeigt `website` nur als
**Text** (kein `href`); `quelle` wird in SQL und in `instagramKandidaten` auf http(s) begrenzt und
nur dann verlinkt. Kein XSS über React-Textknoten, keine offene Weiterleitung über `website`.

Fehlerfall: Irreführender Text „bei Instagram: javascript:…“ in der Admin-UI; kein Klick-Angriff.

Vorschlag: dieselbe http(s)-Regel wie bei `quelle` (oder nur Host/URL ohne Schema-Zwang, aber ohne
`javascript:`/`data:`). Für Schritt 4 optional.

### 2. gering · Liste · Unterzeile „aktive Orte“ bei Filter „Instagram prüfen“

Der Filter lässt bewusst aktive und inaktive Orte zu (Status-Logik: kein erzwungenes `aktiv=true`,
außer Chip „nur inaktive“). Die Unterzeile spricht weiter von „aktive Orte“, wenn `inaktiv` nicht
gewählt ist – irreführend, sobald inaktive Spielstätten in der Trefferliste sind (Marke „inaktiv“
an der Zeile bleibt korrekt).

Fehlerfall: Auftraggeber denkt, die Liste sei nur aktiv, obwohl inaktive mitgezählt werden.

Vorschlag: Text anpassen („Orte“ / „aktive und inaktive“), wenn `instagram_pruefen` aktiv ist.

### 3. gering · `instagramKandidaten` · `gruppe_empfehlung` ohne Whitelist

SQL schreibt nur `'eigene Konten' | 'übergeordnetes Konto'`. Die TS-Lesefunktion kürzt beliebigen
String auf 40 Zeichen. Darstellung als Text (escaped). Kein Sicherheitsloch; bei manipuliertem
`extras` theoretisch irreführender Hinweis.

Vorschlag: wie SQL nur die beiden erlaubten Werte durchlassen (sonst `null`).

### 4. gering · Tests · API/Filter-Kombi und SQL-Lauf nicht abgedeckt

Abgedeckt: Handle-Regel (inkl. RESERVIERT SQL↔TS↔Python-Pfadliste), Kandidaten lesen (inkl.
`javascript:` in quelle → null), Stammdaten-Feld, Offen-Zähler, SQL-Kontrollbeispiele im Text,
Dach-Fallback Theatermuseum. Fehlt: Integrationstest der API-Aktion `instagram`, kombinierter
PostgREST-Filter Suche + `instagram_pruefen` (zwei `.or(…)`), Verhalten von `instagram.eq.`
(leerer String) live gegen Supabase.

Fehlerfall: Filter-Kombi oder leeres `eq.` erst im Admin auffällig.

Vorschlag: nach SQL-Ausführung Filter „Instagram prüfen“ und Suche einmal manuell prüfen; API-Test
optional später.

## Geprüft, ohne Befund

1. **`instagram_handle_normal` ↔ `instagramHandle`.** Gleiche Logik: Trim, Profil-Link mit optionalem
   `https:`/`//`/`www.`/`m.`/`_u/`, Capture bis `/?#`, sonst Ablehnung bei `instagram.com` oder
   Sonderzeichen/Leerzeichen, `@` weg, lower, Muster `^[a-z0-9._]{1,30}$`, RESERVIERT inkl. eigenes
   Konto. Beiträge (`/p/`, `/reel/`) → reserviertes Segment → NULL; `l.instagram.com` →
   `instagram.com` im String ohne gültigen Match → NULL; Fremdhosts NULL. `(?:…)` und Flag `i` in
   `regexp_match` sind in PostgreSQL 15 üblich und gültig. Kontrollblock deckt die Kernfälle ab.

2. **`admin_ort_instagram`.** `SECURITY DEFINER`, `search_path = public, pg_temp`,
   `admin_pflicht()`, `FOR UPDATE`, Rechte: REVOKE anon/PUBLIC, GRANT authenticated. Kandidaten/
   Verworfene: nur Arrays, sonst `[]`; `extras` NULL → `{}`. Übernehmen setzt Handle, räumt
   Kandidaten, entfernt Handle aus Verworfenen. Verwerfen/alle_verwerfen: Reihenfolge per
   ORDINALITY, Deduplizierung, max. 50 neueste. `alle_verwerfen` → `rest = []` (WHERE greift nicht).
   Protokoll: vorher Instagram + Kandidaten-Handles, nachher Aktion/Handle; `admin_id` per Default
   `auth.uid()` – angemessen.

3. **`ort_instagram_kandidaten_setzen`.** Nur `service_role`; baut Objekte feldweise neu; max. 5;
   `DISTINCT ON (h)`; verworfene per `verw ? h` (String-Elemente); bei gesetztem `instagram` kein
   Schreiben. `quelle` für Admin-Links hart gefiltert (Befund 1 nur bei `website`).

4. **Handle-Regel / Social.** Stammdaten speichern nur normalisiertes Handle oder NULL.
   RESERVIERT-Pfadliste in SQL/TS/Python gleich (Plattform-Konten bewusst nur im Lauf gesperrt,
   Admin kann sie von Hand setzen – im Python-Test vermerkt). `handleAus` / Caption-Prüfung
   akzeptieren kleingeschriebene Handles; Pipeline lowercased bei der Prüfung.

5. **API.** Nur `uebernehmen|verwerfen|alle_verwerfen`; Handle vor RPC geprüft; Cache/Guide-Tags
   nur nach Übernehmen. Admin-Route mit bestehender Auth.

6. **Liste / Cockpit.** Filter bricht `status`/`inaktiv` nicht: mit `instagram_pruefen` entfällt nur
   das Default-`aktiv=true`; Chip „nur inaktive“ bleibt wirksam. Cockpit zählt inaktive mit (limit
   3000) und filtert clientseitig über `instagramOffen`. Zwei `.or(…)` (Suche + Instagram) werden in
   PostgREST als AND verknüpft – gleiches Muster wie Suche + `ohne_text`.

7. **Ortsseite.** Profil nur `https://www.instagram.com/<encodeURIComponent(handle)>/` nach
   Handle-Prüfung; Quelle nur als Link bei http(s); Bestätigung inkl. Ersetzen-Hinweis; F6-Hinweis
   verständlich. Kein XSS über Handle/Quelle.

8. **Deploy/SQL-Reihenfolge.** Ohne SQL: Liste/Filter/Cockpit lesen `extras`; Übernehmen scheitert
   an fehlender RPC – wie dokumentiert ok.

9. **Dach-Nachsuche (Probe 2).** Bei `webseite` auf Dach-Host ohne Treffer zusätzlich Allowlist-
   Domain – getestet (Theatermuseum); schreibt nichts.

## Gesamturteil

pushfähig: **ja**

SQL und Admin sind für Schritte 2–3 freigabefähig. Nach dem Push: SQL im Editor ausführen
(Kontrollblock: 9× „ok“), dann Filter „Instagram prüfen“ kurz ansehen. Die vier geringen Befunde
können parallel oder in Schritt 4 mitlaufen; sie blockieren nicht.

## Einarbeitung (Claude, 17.12.2026)
- Befund 1: `website` nur noch http(s) oder Adresse ohne Schema – in SQL (`ort_instagram_kandidaten_setzen`) und beim
  Lesen (`instagramWebsite` in `web/lib/admin/orte.ts`); `javascript:`/`data:` → kein Wert. Test ergänzt.
- Befund 2: Unterzeile der Orte-Liste sagt bei „Instagram prüfen“ (und `status=alle`) „aktive und inaktive Orte“.
- Befund 3: `gruppe_empfehlung` beim Lesen nur „eigene Konten“ / „übergeordnetes Konto“, sonst leer. Test ergänzt.
- Befund 4: kein API-Test; nach dem Ausführen der SQL-Datei Filter „Instagram prüfen“ allein und mit Suche einmal im
  Admin ansehen (vor Schritt 4 ist die Liste leer, die Kombination wird mit dem Schreiblauf echt geprüft).
Tests: Web 1186, Python 1289 grün; tsc ohne Fehler.
