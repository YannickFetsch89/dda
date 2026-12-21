# Plan: Crawl-Geschwindigkeit – Detailseiten schnell ausliefern

**Stand:** 21.12.2026 · **Status:** Entwurf, F1–F3 beantwortet (21.12.) – wartet auf Cursor-Prüfung (Anhang A) und Freigabe · **Bereich:** Website (`web/`), SEO
**Branch:** `claude/sitemap-indexierung-5db25a` (Folgeplan zum Plan Sitemap-Indexierung) · **Push = Deploy, nur nach Rückfrage**

## 1. Anlass

Nach der Sitemap-Umstellung (13.12.) fielen die Impressionen in der Search Console ab dem 15.12. Die Analyse vom 21.12.
(Search-Console- und Analytics-API über `tools/statistik.py`, Crawling-Statistik-Exporte des Auftraggebers) ergab:

- Der Rückgang ab 15.12. kommt **nicht** von der Sitemap (Saisonende Advent, wegfallende automatische Suchanfragen
  „gedenk! magazin …“/„düdodenk …“, Google Core Update 24.11.–18.12. und ab 16.12.). Die stärksten Verlierer
  (Restaurant-, Orts-, Club-Seiten) sind indexiert, Canonical korrekt, zuletzt am 5./6.12. gecrawlt.
- **Dauerhaftes Problem:** Google crawlt seit dem 12.11. nur noch einige hundert Abrufe am Tag (vorher 11.000–49.000,
  größtenteils Filter-Adressen, inzwischen per robots.txt gesperrt). Die **durchschnittliche Antwortzeit** für Google stieg
  von 140–220 ms (Ende Oktober) auf **450–1.040 ms** im Dezember. Langsame Antworten senken die Crawl-Rate; neue Events
  und Änderungen kommen dadurch spät in die Suche.
- Fehler sind erledigt: 5xx fast nur am 2./3.11. (Filter-Adressen), „robots.txt nicht verfügbar“ nur am 28.10. und
  1./2./6.11. Seit dem 7.11. keine nennenswerten Fehler.

## 2. Messungen (21.12.2026, von außen, ohne Kompression)

| Seite | Antwort-Kopf | erste Antwort (TTFB) |
|---|---|---:|
| `/impressum`, `/guides`, `/ausblick` | `x-nextjs-prerender: 1`, `x-nextjs-cache: HIT/STALE`, `s-maxage=600` | **66–90 ms** |
| `/`, `/orte`, `/kategorie/musik` | `x-nextjs-postponed: 1`, `private, no-store` | 120–290 ms |
| `/orte/boston-club`, Restaurant-Detail | `x-nextjs-postponed: 1` | 290–540 ms |
| 8 zufällige Event-Seiten aus der Sitemap | `x-nextjs-postponed: 1` | **310–650 ms**, 2. Abruf 250–510 ms |
| `/sitemap.xml` (Index) | Route-Handler | 4,8 s kalt, 0,5 s warm |
| `/karte/region.pmtiles` | 50 MB, `max-age=0` | 1,3 s Download |
| `/orte?_rsc=…` (Next-Datenpaket) | | 735 KB |

Crawling-Statistik nach Dateityp (Dezember): „Anderer Dateityp“ ≈ 1.000 ms (Beispiele: `?_rsc=`-Datenpakete,
`/karte/region.pmtiles`), Bilder 200–1.100 ms (meist 300–650), HTML (68 % der Abrufe) rechnerisch ≈ 1 s.

**Befund:** Vorgerenderte Seiten sind schnell. Alle Detailseiten (Event, Ort, Guide-Detail, Reihe, Kategorie, Stadtteil,
Tag, Startseite) werden **bei jedem Abruf neu gerendert** (`export const instant = false` in 30 Routen, Partial
Prerendering mit verschobenem Teil). Die Daten-Lader sind gecacht (`"use cache"`, 10 Minuten), die Rechenarbeit beim
Rendern (Filtern über den Event-Pool, Nachbarn, Guide-Links, JSON-LD, ~150 KB HTML) fällt aber jedes Mal an. Googlebot
ruft fast nur selten besuchte Detailseiten ab und trifft damit immer den langsamen Weg.

## 3. Ziele

- Detailseiten liefern im Normalfall eine **zwischengespeicherte** Fassung: TTFB von außen ≤ 150 ms (heute 300–650 ms).
- Inhalte bleiben so aktuell wie heute: höchstens so alt wie der Daten-Cache (10 Minuten), Änderungen im Admin sofort.
- Google lädt keine Dateien mehr, die für die Suche nichts bringen (50-MB-Kartendatei).
- Erfolgsmessung (kein Abnahmekriterium): Antwortzeit in der Crawling-Statistik nach 2–3 Wochen < 400 ms, mehr Abrufe
  je Tag, Restaurant-/Orts-Seiten werden häufiger als alle zwei Wochen gecrawlt.

## 4. Entscheidungen

**E1 – Zuerst messen, dann bauen.** Schritt 0 klärt je Routen-Typ, (a) welcher Teil der Seite das Rendern dynamisch
macht (`params` ohne `generateStaticParams`, `connection()`, Uhrzeit-abhängige Teile) und (b) wo die Rechenzeit liegt.
Gemessen wird lokal mit Produktions-Build (`npm run build` + `npm start`) gegen die Live-Daten, nur lesend (F1), plus
Live-Baseline: je Routen-Typ 10 Adressen, zwei Abrufe, TTFB und Antwort-Köpfe, Ergebnis in die Historie.

**E2 – Detailseiten werden „bei Bedarf statisch“ (on demand) erzeugt und zwischengespeichert.** Zwei Wege werden im
Spike (Schritt 2) an `/event/[kategorie]/[slug]` gegeneinander gemessen; der Plan legt sich danach fest (Historie):
- **Variante A – Seite on demand vorrendern:** `generateStaticParams` liefert eine kleine Startmenge (z. B. die
  nächsten 50 Events), alle anderen Slugs werden beim ersten Abruf erzeugt und wie vorgerenderte Seiten gespeichert
  (`x-nextjs-cache`, Ablage auf der Platte im Build-Ordner, kein RAM-Limit), Neuberechnung im Hintergrund nach
  `cacheLife`. `instant = false` entfällt für diese Route.
- **Variante B – Seiteninhalt als gecachte Komponente:** `"use cache"` auf den Inhalt mit dem Slug als Schlüssel,
  `cacheLife`/`cacheTag` wie die Lader. Risiko: Der eingebaute Cache liegt im Arbeitsspeicher (Standard 50 MB);
  3.000 Seiten × 150 KB passen nicht hinein, Einträge würden verdrängt → für Googlebot kaum Treffer.
Vorentscheidung: **Variante A**, wenn der Spike zeigt, dass Next 16.4 mit `cacheComponents` Slugs außerhalb der
Startmenge auf der Platte speichert und mit `x-nextjs-cache: HIT/STALE` ausliefert.

**E3 – Uhrzeit-abhängige Teile bleiben dynamisch, aber klein.** Was von „jetzt“ abhängt (Öffnungszeiten „heute“ in
`components/ort-detail.tsx`, „heute geöffnet“ bei Weihnachtsmärkten, `wm-startbox`), bleibt in einer eigenen
Suspense-Grenze mit `connection()`. Die Hülle der Seite (H1, Text, Termine, JSON-LD, Links) ist gespeichert und steht
im ersten HTML; nur das kleine Loch wird je Abruf gefüllt. Alles, was heute „heute“ aus dem gecachten Event-Pool liest
(`pool.heute`), bleibt so (ändert sich höchstens beim nächsten Pool-Neuladen).

**E4 – Aktualität.** Gespeicherte Seiten bekommen dieselbe Lebensdauer wie die Daten-Lader (Events: neu nach 10 Min.,
spätestens nach 1 h verworfen; Orte/Guides wie deren Lader) und dieselben Tags (`EVENTS_CACHE_TAG`, Orte-Tags). Die
Admin-Routen rufen schon heute `revalidateTag` auf – Änderungen im Admin (Absage, Bildausschnitt, Ort bearbeitet)
sind damit sofort sichtbar. Der Scraper (Python) leert keinen Cache; dort gilt wie heute: höchstens 10 Minuten alt.
Abgelaufene Events (Hinweis „hat bereits stattgefunden“) hängen an `pool.heute` und damit am selben Takt (F2).

**E5 – Reihenfolge der Routen** nach Anzahl Adressen in der Sitemap und Nutzen: (1) Event-Detail (≈ 2.000 Adressen),
(2) Orts-Seiten und Guide-Details (Restaurants, Kneipen, Clubs, Spielplätze, Weihnachtsmärkte, ≈ 1.000), (3) Reihen,
(4) Kategorie-, Unterkategorie-, Stadtteil-, Guide-Stadtteil- und Tagesseiten, (5) Startseite, `/orte`, `/entdecken`
(viele Daten, häufig besucht – nur wenn Schritt 0 Nutzen zeigt). Jede Gruppe ist ein eigener Commit.

**E6 – Kartendatei für Google sperren.** `Disallow: /karte/` in `ROBOTS_GESPERRT` (`web/lib/seo.ts`). Die Karte lädt
nur im Browser nach (MapLibre, `components/guide-karte.tsx`); für das Indexieren braucht Google sie nicht. Zusätzlich
`Cache-Control: public, max-age=86400` für `/karte/:pfad*` in `next.config.ts` (Dateiname ohne Prüfsumme, daher kein
`immutable`). Prüfung danach: URL-Prüfung „Live-Test“ einer Guide-Seite mit Karte rendert ohne Fehler (F3).

**E7 – Next-Datenpakete (`?_rsc=`) nicht per robots.txt sperren.** Google empfiehlt, Ressourcen für das Rendern nicht
zu sperren, und ein Fehler hier könnte die Darstellung in der Suche verschlechtern. Stattdessen: Nach E2 sind die
Datenpakete der Detailseiten genauso gespeichert wie das HTML (schnell). Große Pakete (z. B. `/orte` 735 KB, Startseite)
werden in Schritt 4 verkleinert, wenn Schritt 0 das als lohnend zeigt (Links in langen Listen ohne Prefetch,
weniger Daten an Client-Komponenten).

**E8 – Sitemap-Index.** Das kalte `/sitemap.xml` (4,8 s) wird im Aufräum-Schritt des Plans Sitemap-Indexierung
(ab 27.12.) beschleunigt (`indexTeile` mit eigenem kurzen Cache). Hier nur als Abhängigkeit vermerkt.

**E9 – Kein Laufzeit-Schalter, Rückweg per Revert.** Ob eine Route vorgerendert wird, steht im Code der Route und lässt
sich nicht sinnvoll per Konstante umschalten. Jede Routen-Gruppe ist ein eigener Commit; Rückweg = Commit zurücknehmen +
Deploy (≈ 2–3 s Lücke, Plan Deploy ohne Lücke). Abweichung von der Schalter-Regel in CLAUDE.md, daher Teil der
Cursor-Prüfung.

**E10 – Speicherplatz auf dem Server.** Bei Variante A legt Next je erzeugter Seite HTML + Datenpaket im aktiven
Build-Ordner ab (`.next-a`/`.next-b`). Schätzung: 3.300 Adressen × ≈ 200 KB ≈ 0,7 GB je Ordner, bei 37 GB frei
unkritisch; der Deploy leert den jeweils anderen Ordner wie heute. Die Größe wird nach einer Woche im Deploy-Log
(`du -sh`) geprüft und in die Historie geschrieben.

## 5. Fragen an den Auftraggeber

- **F1:** Für die lokale Messung (Schritt 0) braucht es einen gültigen öffentlichen Supabase-Schlüssel.
  **Antwort 21.12.:** liegt schon in `C:\Claude_DDD\web\.env.local` (`SUPABASE_KEY`, Lesetest auf `events` HTTP 200).
  Der Worktree hat keine eigene `.env.local` – daher kamen die früheren lokalen Build-Abbrüche („SUPABASE_URL /
  SUPABASE_KEY fehlen“). Für Schritt 0 werden `SUPABASE_URL` und `SUPABASE_KEY` beim Start aus dieser Datei in die
  Umgebung geladen (nicht kopiert, nichts committet); `SUPABASE_SERVICE_KEY` wird für die Messung nicht gesetzt.
- **F2:** Ist es in Ordnung, dass eine Event-Seite nach einer Änderung durch den Scraper bis zu 10 Minuten die alte
  Fassung zeigt (wie die Listen heute schon)? Änderungen im Admin wirken sofort. **Antwort 21.12.: ja.**
- **F3:** Einverstanden, `/karte/` per robots.txt für Suchmaschinen zu sperren (die Karte selbst bleibt für Besucher)?
  **Antwort 21.12.: ja.**

## 6. Schritte

**Schritt 0 – Messen (nichts live).** Live-Baseline (E1) und lokale Messung je Routen-Typ: dynamische Ursache,
Renderzeit, HTML- und Datenpaket-Größe. Ergebnis als Tabelle in die Historie; danach Rückfrage, ob E5 so bleibt.

**Schritt 1 – Kartendatei (E6).** robots.txt und Cache-Kopf, Test in `tests/robots.test.ts`. Eigener Commit; Push nur
nach Rückfrage (klein, kann vorgezogen werden).

**Schritt 2 – Spike Event-Detail (E2–E4).** Beide Varianten lokal an `/event/[kategorie]/[slug]`, je Variante:
`x-nextjs-cache` bei 1. und 2. Abruf eines Slugs außerhalb der Startmenge, TTFB, Ablageort, Verhalten bei
`revalidateTag(EVENTS_CACHE_TAG)`, unbekannter Slug weiter 404 (proxy.ts), abgelaufenes Event mit Hinweis, noindex
nach 30 Tagen. Entscheidung in die Historie, dann sauber umsetzen mit Tests.

**Schritt 3 – Übertragen (E5, Gruppen 2–4).** Je Gruppe gleiche Umsetzung, uhrzeitabhängige Teile nach E3, Tests,
eigener Commit.

**Schritt 4 – Datenpakete und Größe (E7, nur wenn Schritt 0 es zeigt).** Startseite, `/orte`, `/ausblick`.

**Schritt 5 – Prüfung und Livegang.** Cursor prüft den Code (Anhang A), Befunde eingearbeitet, Freigabe, Push = Deploy.
Live-Messung wie Schritt 0, Abnahme (Abschnitt 7). Nach 2–3 Wochen Crawling-Statistik und `tools/statistik.py`
auswerten (Erfolgsmessung), Ergebnis in die Historie; Termin in CLAUDE.md „Aktueller Stand“.

## 7. Abnahme

- Detailseiten der umgestellten Gruppen: Antwort-Kopf zeigt eine gespeicherte Fassung (`x-nextjs-cache: HIT` oder
  `STALE`), TTFB von außen ≤ 150 ms beim zweiten Abruf, ≤ 700 ms beim allerersten Abruf eines Slugs.
- Inhalt unverändert: Stichprobe je Gruppe (H1, Termine, JSON-LD, Canonical, robots-Meta, Brotkrumen) gleich wie vorher.
- Uhrzeit-abhängige Anzeigen (Öffnungszeiten „heute“, WM „heute geöffnet“) stimmen zur Abrufzeit.
- Admin-Änderung an einem Event (z. B. Absage) ist nach dem Speichern sofort auf der Event-Seite sichtbar.
- Unbekannte Slugs liefern weiter 404, abgelaufene Events den Hinweis und nach 30 Tagen noindex.
- `npm test`, `npx tsc --noEmit`, ESLint der geänderten Dateien grün; Build auf dem Server grün.
- robots.txt enthält `Disallow: /karte/`; URL-Prüfung „Live-Test“ einer Guide-Seite ohne Renderfehler.

## 8. Risiken

- **Veraltete Seiten:** begrenzt durch `cacheLife` und Tags (E4); Rückweg per Revert (E9).
- **Next-Verhalten mit `cacheComponents` und dynamischen Slugs** ist nicht vollständig dokumentiert – deshalb Spike
  vor dem Umbau (Schritt 2); fällt Variante A durch, Variante B mit größerem Cache oder Ablage auf der Platte prüfen,
  sonst Rückfrage.
- **Build-Zeit:** Die Startmenge in `generateStaticParams` bleibt klein (≤ 50 je Route), der Build wird kaum länger.
- **Speicher auf dem Server:** E10.
- **Erfolg hängt auch von Google ab:** Selbst bei schnellen Antworten erhöht Google die Crawl-Rate nur langsam;
  Erfolgsmessung frühestens nach 2–3 Wochen.

## Anhang A – Prüfauftrag für Cursor (Plan)

```
Du prüfst einen Plan für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4 mit cacheComponents unter
web/). Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies
CLAUDE.md und docs/plan-crawl-geschwindigkeit-2026-12-21.md.

Prüfe:
1. Stimmt der Befund in Abschnitt 2 mit dem Code überein (instant = false, Partial Prerendering, warum Detailseiten je
   Abruf rendern; web/app/event/[kategorie]/[slug]/page.tsx, web/components/ort-detail.tsx, web/lib/daten.ts)?
2. Ist E2 mit Next 16.4 + cacheComponents umsetzbar? Was passiert mit Slugs außerhalb von generateStaticParams, wo
   liegen die erzeugten Seiten, wie wirken cacheLife und revalidateTag darauf? Ist die Bewertung von Variante B
   (Arbeitsspeicher) richtig?
3. E3/E4: Gibt es Teile, die von der Uhrzeit oder vom Nutzer abhängen und versehentlich mitgespeichert würden
   (Konto, Merkliste, Cookie-Hinweis, App-Erkennung, proxy.ts)?
4. E6/E7: Ist das Sperren von /karte/ unbedenklich, das Nicht-Sperren von ?_rsc= richtig?
5. E9 (kein Schalter) und E10 (Speicher, A/B-Build-Ordner aus docs/plan-deploy-ohne-luecke-2026-12-12.md) vertretbar?
6. Fehlen Schritte, Tests oder Abnahmepunkte?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert (P1, …)
mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile „umsetzungsreif: ja“
oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Historie

- 21.12.2026: Plan angelegt nach der Analyse des Rückgangs in der Search Console (Ergebnis Abschnitt 1–2). Wartet auf
  F1–F3, Cursor-Prüfung des Plans (Anhang A) und Freigabe.
- 21.12.2026: F1–F3 beantwortet (Abschnitt 5): Schlüssel vorhanden und gültig (im Hauptordner, nicht im Worktree),
  10 Minuten Verzögerung nach Scraper-Änderungen in Ordnung, `/karte/` darf gesperrt werden. Nächster Schritt:
  Cursor-Prüfung des Plans (Anhang A), dann Freigabe.
