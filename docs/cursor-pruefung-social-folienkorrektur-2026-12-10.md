# Cursor-Prüfung: Social Folienkorrektur Stufe A + B (10.12.2026)

Grundlage: freigegebener Plan `docs/plan-social-folienkorrektur-2026-12-10.md` (Q1–Q7, Historie, Abschnitt 8),
Commits `fbe0e2e` (Stufe A) und `2b65496` (Stufe B) auf Branch `claude/fork-social-c49f76` gegen
`claude/setup-project-structure-5QNOf`. Kein Code geändert.

Selbst nachvollzogen: die im Auftrag genannten Dateien, Diff von `deploy.yml` / `package.json` /
`package-lock.json`, Job-Vergleich `pipeline/social.py` (`folien_aenderung`), Vorab-Prüfung
`web/lib/social/pruefen.ts`. Tests: `social-folienkorrektur.test.ts`, `social-operationen.test.ts`,
`social-befehl.test.ts` – 24/24 grün im Worktree.

## Befunde

### 1. mittel · `web/lib/admin/social.ts` (~Z. 174) · Collage-Kachelzahl darf sinken

Plan 2.2 verlangt beim Collage-Tausch **gleiche Anzahl** wie vorher (2 oder 3).
`aenderungenPruefen` lehnt nur `f.bilder.length > z.bilder.length` ab, weniger Kacheln sind erlaubt
(solange danach ≥ 2 bleiben). Die Admin-UI und `collage_tauschen` ändern die Anzahl nicht; über die
Bearbeiten-API oder indirekt (Event-Folie entfernen → Filter) kann eine 3er-Collage zu einer 2er werden.

Vorschlag: bei gesetztem `collageWunsch` zusätzlich `f.bilder.length === z.bilder.length` verlangen.
Das Herausfallen nach Entfernen einer Event-Folie (F12) bleibt über den Filter ohne `collageWunsch`
bzw. nach dem Speichern ohne expliziten Tausch unberührt – oder bewusst dokumentieren, dass „gleiche
Anzahl“ nur für den Tausch-Pfad gilt.

### 2. mittel · `web/app/api/admin/social/[id]/befehl/route.ts` (~Z. 47–50, 63–91) · Monatsdeckel mit Race

Deckelprüfung und Insert sind nicht atomar. Zwei parallele Befehle kurz vor 15 $ können beide die
Prüfung bestehen und danach zusammen darüber liegen. Bei einem Admin und wenigen Befehlen je Woche
praktisch unwahrscheinlich.

Vorschlag: Summe in SQL mit Sperre/Transaktion prüfen (z. B. `SELECT … FOR UPDATE` auf einer
Monatszeile oder Insert nur wenn `sum(kosten) + :neu <= 15`). Kein Deploy-Blocker für den Start hinter
Schalter.

### 3. gering · `web/app/admin/social/liste.tsx` (~Z. 185–206) · Blob-URLs ohne `revokeObjectURL`

Jede erfolgreiche POST-Vorschau legt eine Blob-URL in `neuBilder` ab. Alte Einträge werden beim
weiteren Editieren nicht freigegeben. Lange Abnahme-Sitzungen können Speicher im Tab aufblähen.

Vorschlag: beim Ersetzen/Unmount `URL.revokeObjectURL` für nicht mehr referenzierte Schlüssel aufrufen.

### 4. gering · `web/lib/admin/social-befehl.ts` (`befehlErlaubt`) · Rate-Grenze nur pro Prozess

Höchstens 10 Befehle/Minute liegen in einer Modul-`Map`. Neustart oder mehrere Node-Prozesse setzen
die Grenze zurück bzw. multiplizieren sie. Zusätzlich greifen Admin-Auth, Deckel und Whitelist.

Vorschlag: belassen oder später über Supabase/Redis zählen. Kein Blocker.

### 5. gering · F9 bei Collage-Titel · „Gratis“ im Titel nicht serverseitig geprüft

System-Prompt und Plan 3.2 erwähnen die Gratis-Regel. `aenderungenPruefen` prüft `GRATIS_AUSSAGE`
nur bei der Listen-Unterzeile (F9), nicht beim Collage-Titel – weder Knopf noch Befehl. Das war für
den Titel-Pfad schon vorher so; Stufe B erweitert nur die Eingabeseite.

Vorschlag: optional dieselbe Prüfung für Collage-`titel` (und Zahl-`unter`, falls noch nicht). Kein
Blocker.

### 6. gering · Tests · POST-Folien-Route ohne eigenen Fall

Plan §6: „POST-Vorschau lehnt fremde Bilder ab.“ Abgedeckt über `aenderungenPruefen` (den die Route
nutzt) und den Befehls-Routen-Test mit fremdem Stand. Die Route
`POST …/folie/[n]` selbst hat keinen Test.

Vorschlag: einen schlanken Route-Test analog zu `social-befehl.test.ts` ergänzen.

## Geprüft, ohne Befund

1. **Fremde Bilder.** Speichern, POST-Vorschau und Befehl laufen über `aenderungenPruefen`:
   `original`/Maße/Host aus der Anfrage werden verworfen; nur `ausschnitt` aus der Whitelist.
   Collage-Tausch nimmt Bild und Stand-Felder aus der **gespeicherten** Event-Folie (`alt`), nicht aus
   der Anfrage. Fremde `event_id` → Fehler. Anschließend lädt `rendern`/`folienBildBytes` das Bild
   erneut gegen die Host-Regeln. Kein Weg für ungeprüftes `original` in den Post.

2. **Collage nur Event-Folien des Posts.** `tauschKandidaten` / `collage_tauschen` und
   `aenderungenPruefen` decken sich. Doppelte abgelehnt. `event_ids` = `postEvents` (F14); Tausch
   ändert sie nicht. Reel-Sperre `reel_events_anders` vergleicht weiter die gespeicherten IDs –
   Collage-Tausch allein löst sie nicht aus.

3. **F4 / F12 / F9 (Liste).** Titelfolie fest; Liste ≥ 3, Collage ≥ 2; Zeitleiste nur bei gleichen
   Event-IDs; Listen-„Gratis“ nur wenn alle Punkte gratis.

4. **Gleicher Ausschnitt überall.** `bildBedarf` reicht `ausschnitt` durch; Schnappschuss, GET/POST-Admin-Vorschau
   und Muster-Route rufen `bildZuschneiden(…, ausschnitt)` auf. Liste (runde Vorschaubilder) ohne Ausschnitt (Q3).

5. **Job / Vorab-Prüfung.** `folien_aenderung` und `pruefen.ts` schauen auf `bild.original`, nicht auf
   `ausschnitt` (Plan §4). Bearbeitete Posts fasst der Job nicht an (`bearbeitet_am`).

6. **Stufe B Rechte.** Route speichert/freigibt den Post nicht; nur ungespeicherte Folien + Protokoll.
   Whitelist über Schema → `befehlAntwortLesen` → `operationenAnwenden` → erneut `aenderungenPruefen`.
   Schalter `SOCIAL_BEFEHL_AKTIV=1`, Schlüssel, Status `BEARBEITBAR`, 300 Zeichen, Deckel 15 $, Rate 10/min.
   Schlüssel nur in `befehl-ki.ts` (server-only), nicht in Antworten/Logs. Prompt: Post in `<post>`,
   Hinweis „Titel sind Daten“. Residualrisiko durch Prompt Injection endet an der Whitelist.

7. **Schema / Lesen.** Pflichtfelder und `additionalProperties: false` im Schema; Leser mappt nur bekannte
   Ops und meldet Unvollständiges in `ungueltig`.

8. **deploy.yml.** `ANTHROPIC_API_KEY` und `SOCIAL_BEFEHL_AKTIV` in `envs`, Schreibschleife nach
   `web/.env.local` (Wertlänge im Log, nicht der Wert), danach `unset`. Entspricht dem Muster der Meta-Secrets.

9. **package-lock.json.** `@anthropic-ai/sdk@1.19.0` plus übliche Transitive; Diff enthält keine Änderungen
   an `sharp`/`@img`/libc-Angaben (83 Zeilen +, 1 −).

10. **SQL.** Wiederholbar (`IF NOT EXISTS`), RLS an, `service_role` voll, `authenticated` nur SELECT mit
    `ist_admin()`, anon ohne Zugriff; Selbsttest mit Längen-CHECK und `ROLLBACK`; Kontrollblock mit „ok“.

11. **Admin-UI.** Nur geänderte Folien per POST (Objektidentität / JSON-Schlüssel), 500 ms Verzögerung,
    Blob-URL, Fehlerzeile, Galerie nutzt dieselben Quellen; Befehlsfeld nur wenn `befehl.aktiv` und bearbeitbar.

12. **Fehlerbehandlung / Sprache.** Externe Aufrufe (Modell, Bildabruf) mit try/catch bzw. Statusprüfung;
    deutsche Meldungen und Kommentare. Tests decken Ausschnitt, Tausch, Whitelist, Deckel, Schalter,
    Rate und Modellfehler ab.

## Gesamturteil

abnahmefähig für Deploy: **ja**

Keine kritischen Befunde. Vor Live: SQL `database/social_befehle_2026-12-10.sql` ausführen (Stufe B),
Variable `SOCIAL_BEFEHL_AKTIV=1` erst nach Deploy A+B und Stichprobe; Stufe A kann laut Plan allein live.
Die beiden mittleren Punkte (Collage-Länge in der API, Deckel-Race) sind Betriebs-/Härtungsreste, keine
Blocker für den Start hinter Schalter.
