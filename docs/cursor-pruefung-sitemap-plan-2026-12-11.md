# Cursor-Prüfung: Plan Sitemap-Indexierung (11./12.12.2026)

Grundlage: `docs/plan-sitemap-indexierung-2026-12-11.md` (Branch `claude/sitemap-indexierung-5db25a`),
`CLAUDE.md`. Geprüft gegen den Code im Worktree (u. a. `web/app/sitemap.ts`, `web/lib/ausblick.ts`,
`web/lib/daten.ts`, `web/proxy.ts`, `database/sitemap_lastmod_2026-12-12.sql` aus dem Plan-Branch).
**Kein Code und kein Plan geändert.**

## Befunde

### S1 · mittel · E5 / `web/lib/reihen.ts:27–49` · Zählung ≠ Reihen-Seite

Der Plan (E5) will kommende, **nicht abgesagte** Termine „wie die Reihen-Seite“ über Pool und Fernpool zählen.
`reiheLaden` lädt dagegen direkt aus `events` ohne Obergrenze Tag 365, ohne Filter `abgesagt`, und bündelt erst danach.
Folge: (a) Abgesagte können auf der Seite mitzählen, in der Sitemap-Zählung aber nicht (oder umgekehrt, je nach
Umsetzung); (b) Termine jenseits Tag 365 zählen auf der Seite, fehlen in Pool+Fernpool.

Vorschlag: In Schritt 2 die Zählfunktion explizit festlegen: `!abgesagt`, `buendeln`, Fenster heute–Tag 365
(Pool∪Fernpool) **oder** dieselbe Query wie `reiheLaden` plus `abgesagt`-Filter. Test: Reihe mit abgesagtem Termin
und mit Termin an Tag 400.

### S2 · mittel · E11 / `web/app/sitemap.ts` vs. `sitemap.xml/route.ts` · Dateikonflikt

Next.js 16.4 (`package.json`: 16.4.6) behandelt `app/sitemap.ts` als Metadaten-Route für `/sitemap.xml`. Ein paralleler
Route-Handler `app/sitemap.xml/route.ts` konkurriert um dieselbe URL; beides gleichzeitig ist nicht tragfähig.
`generateSitemaps()` liefert nur `/…/sitemap/<id>.xml` und keinen eigenen 503 – Ablehnung in E11 ist richtig.
E10 („alter Code bleibt“) und E11 („`sitemap.ts` entfällt“) meinen die **Logik** hinter dem Schalter, nicht zwei
Dateien.

Vorschlag: In Schritt 1 nur noch einen Handler für `/sitemap.xml` (Schalter aus = heutige Urlset-Logik, an = Index);
`sitemap.ts` entfernen bzw. Logik nach `web/lib/sitemap.ts` ziehen. Build-Test mit Schalter aus/an.

### S3 · mittel · E3a + E5 · Reihe ≥ 3, nächster Termin erst nach Tag 60

Logik des Plans: Reihe steht in `reihen`, `events` nur Tag 0–60. Liegen alle Termine (oder der nächste) erst ab Tag 61
und sind keine Ausblick-Events, landet **kein** Termin in `events`/`ausblick`, die Reihe aber in `reihen`. Das ist
widerspruchsfrei und über die Reihen-Seite verlinkt – Abschnitt 5 erwähnt den Fall nicht.

Vorschlag: In Abschnitt 5/Abnahme einen Satz: „Reihe mit ≥ 3 Fern-Terminen ohne Ausblick → nur `reihen`.“ Test in
Schritt 3.

### S4 · niedrig · E4 / `web/lib/ausblick.ts:31–35,101–104` · Nah-Pool und `alle` vs. `events`

Bedingungen Punkt 1–4 in 3.3 = `ausblickAuswahl` (nicht abgesagt, `rangGespeichert <= TICKETVERKAUF`, `ort_id` in
Spielstätten, `grundstufe === 3 && !istStamm`). Nah-Pool (`eventPoolLaden`) nutzt dieselben `SPALTEN_VARIANTEN` inkl.
`ort_id`, `quelle_*`, `abgesagt` – fehlende Felder für E4: **keine**. Seite/Box filtern nur `fern.events` (gebündelt);
E4 soll dieselbe Filterfunktion auf **kommende Events Tag 0–365** (`pool.alle` ∪ `fern.alle`) anwenden – so landen nahe
Ausblick-Events in `ausblick` und nicht doppelt in `events` (E3 schließt Ausblick aus). Doppelte Teil-Sitemap: bei klarer
Priorität `ausblick` vor `events` und Serien-Ausnahme E3a ausgeschlossen. Leere Lücke: normales Event Tag > 60 ohne
Ausblick-Kriterien – gewollt.

Vorschlag: `istAusblickEvent` auf **ungezügelte** Zeilen (`alle`) anwenden; Tests wie in Schritt 3. `ausblickLaden` kann
weiter `fern.events` nutzen.

### S5 · niedrig · E8 / `database/sitemap_lastmod_2026-12-12.sql` · sichtbare Felder / Jobs

SQL: wiederholbar (`IF NOT EXISTS`, Befüllung nur `IS NULL`), `DISABLE/ENABLE TRIGGER trg_orte_aktualisiert` in einer
Transaktion, Kontrollblock 8 Zeilen, Trigger ohne `RAISE`, Vergleich über `to_jsonb` – unkritisch für
`trg_orte_schutz` (nur `UPDATE OF aktiv, slug, typ`) und Scraper-Upserts (`database/client.py`: Anreicherung nur bei
Lücken/`IS DISTINCT`-ähnlicher Logik). RLS: Trigger serverseitig, Speichern weiter möglich.

Abweichungen zu `web/lib/orte.ts`:
- Bewusst ausgelassen (sinnvoll): Scores, Sortierung, `google_place_id`/`google_primaertyp`, Bewertungszahlen.
- In `EXTRAS_FELDER`, nicht im Trigger: nichts Wesentliches außer dass **`kein_club`** auf öffentlichen Club-Seiten
  über `extras` wirkt (`web/lib/clubs.ts:153`), aber weder in `EXTRAS_FELDER` noch im Trigger-Array steht – Änderung
  der Hub-Sichtbarkeit ohne `lastmod`-Bump (Randfall).
- Im Trigger, sichtbar: `google_foto`, `foto_version`, `oeffnungszeiten` / `oeffnungszeiten_perioden` –
  `scraper/orte/google_fotos_erneuern.py` und `google_places.py` schreiben die bei echten Änderungen; dann soll
  `lastmod` springen. Ständiges Springen nur, wenn Jobs **inhaltlich gleiche** Werte mit anderer JSON-Serialisierung
  schreiben (`IS DISTINCT FROM` fängt echte Gleichheit ab).

Korrekturen: neue SQL-Datei, alte nicht anfassen (wie gefordert).

Vorschlag: optional `kein_club` in einer Folge-SQL in `extras_felder` aufnehmen; sonst belassen.

### S6 · niedrig · E9 · 503 nur bei Ladefehler

503 + `Retry-After` bei Supabase-Fehler / Beispieldaten statt Live-Pool ist richtig (leere Sitemap ≠ „kurz offline“).
**Nicht** 503, wenn eine Gruppe legitim leer/klein ist (Weihnachtsmärkte nur Hub nach Saison laut WM-Plan E10;
Magazin mit Hub ohne Beiträge über `magazinEintraege`; `events` nach Filter theoretisch leer). Plan formuliert
„nicht laden können“ – Umsetzung muss Fehlerflag (`pool.fehler`, `stand.fehler`, …) von „0 Treffer“ trennen.
Index weiter HTTP 200 ohne Daten – ok.

### S7 · niedrig · E12 / `web/app/ausblick/page.tsx:36–42` + `web/components/karten.tsx:96` · 6a umsetzbar

Ursache 2,6 MB (3.8): bestätigt – `Suspense` mit `fallback={<AusblickAnsicht/>}` und `MitFilter` rendert dieselbe
Liste zweimal; RSC-Anteil dominiert. Umbau ohne `searchParams` auf der Server-Page ist mit cacheComponents verträglich;
Metadaten/JSON-LD einmal über die volle Liste; Start-Box (`ausblick-box.tsx` → `ausblickLaden`) unverändert.
`EventKarte` hat noch kein `data-kategorie` – in Schritt 6a am `<article>` oder Wrapper setzen. `/ausblick?` in
`ROBOTS_GESPERRT` analog zu `/entdecken?` – sinnvoll; Canonical bleibt `/ausblick`.

### S8 · niedrig · Abschnitt 8 Search Console

Index unter `/sitemap.xml` neu senden, wichtige Teil-Sitemaps einzeln, www-Fassung und fälschlichen Beitrags-Eintrag
entfernen, RSS behalten – entspricht gängiger Praxis und `robots.ts` (`sitemap: …/sitemap.xml`). Teil-Sitemaps unter
`/sitemaps/…` liegen außerhalb Proxy-Matcher und `ROBOTS_GESPERRT` – kein ungewolltes Sperren.

### S9 · mittel · Frage 8 / `web/proxy.ts:65–78` + `web/lib/bremse.ts` · 429 für Guides/Ausblick

Die IP-Bremse (120/min) gilt ohne Ausnahme für Googlebot auf `/guides…` und `/ausblick`. Das kann Indexierung der
dauerhaften Seiten stärker bremsen als eine große Sitemap. Plan Abschnitt 8 Punkt 6 prüft Crawling-Statistiken – gut –
sieht aber keine Code-Änderung vor (bewusst außerhalb).

Vorschlag: nach Deploy Crawl-Stats; bei vielen 429 ggf. großzügigeres Limit oder bekannte Bot-Netze schonen (eigener
kleiner Plan, nicht diesen blockieren).

### S10 · niedrig · Zahlen Abschnitt 3/5 vs. Pool

`TAGE_VORAUS = 60` / `FERN_AB_TAG = 61` (`daten.ts:41,266`) decken E3 ab; laufende Events über
`datum.gte|datum_bis.gte` im Nah-Pool. Live-Zahlen 6.817 / 5.234 / 512 / 216 sind Messwerte; Schätzungen
`events` ≈ 1.200–1.650 und `ausblick` ≈ 550–700 sind als Schätzung gekennzeichnet und werden in Schritt 3 gemessen –
stimmig genug. Serienregel reduziert vor allem Stadtführungen (3.7).

## Kurzantworten auf die Fragen

1. **E4:** ja, gleiche Bedingungen; Nah-Pool hat die Felder; mit exklusiver Zuordnung keine Doppelung; E3a/E5 ok, siehe S3/S4.
2. **E11:** ja mit einem Handler statt `sitemap.ts`+`route.ts` parallel (S2); 503 in Route-Handler ok; Proxy/robots ok.
3. **Zahlen:** ja im Rahmen; Reihe nur fern → nur `reihen` (S3).
4. **E8:** SQL sicher genug; Korrekturen als neue Datei; Rand `kein_club` (S5); Jobs nur bei echten Diffs.
5. **E9:** 503 bei Fehler ja; nicht bei legitim leerer Gruppe (S6).
6. **Abschnitt 8:** ja.
7. **6a:** ja; Ursache 3.8 bestätigt (S7).
8. **Darüber hinaus:** Guide/Ausblick-429 (S9) wichtiger als Sitemap-Zuschnitt fürs Crawling der Dauerseiten.

## Urteil

Der Plan ist gegen den Code stimmig; die Befunde sind beim Bau adressierbar (Zählregel schärfen, eine Sitemap-Route,
Tests für Fern-Reihen und Fehler vs. leer).

umsetzungsreif: ja
