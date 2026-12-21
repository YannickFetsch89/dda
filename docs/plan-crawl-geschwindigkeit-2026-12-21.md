# Plan: Crawl-Geschwindigkeit – Detailseiten schnell ausliefern

**Stand:** 21.12.2026 · **Status:** Entwurf Runde 2 (Cursor-Befunde P1–P13 eingearbeitet, F4/F5 beantwortet), wartet auf
Cursor-Nachprüfung (Anhang B) und Freigabe · **Bereich:** Website (`web/`), SEO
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

## 2. Messungen und Ursache (21.12.2026)

| Seite | Antwort-Kopf | erste Antwort (TTFB, von außen) |
|---|---|---:|
| `/impressum`, `/guides` (Übersicht), `/ausblick` | `x-nextjs-prerender: 1`, `x-nextjs-cache: HIT/STALE`, `s-maxage=600, stale-while-revalidate=3000` | **66–90 ms** |
| `/`, `/orte`, `/kategorie/musik` | `x-nextjs-postponed: 1`, `private, no-store` | 120–290 ms |
| `/orte/boston-club`, `/guides/restaurants-cafes/oy-restaurant-unterbilk` | `x-nextjs-postponed: 1` | 290–540 ms |
| 8 zufällige Event-Seiten aus `sm-events`/`sm-reihen`/`sm-ausblick` | `x-nextjs-postponed: 1` | **310–650 ms**, 2. Abruf 250–510 ms |
| `/sitemap.xml` (Index) | Route-Handler | 4,8 s kalt, 0,5 s warm |
| `/karte/region.pmtiles` | 50.273.100 Bytes, `max-age=0` | 1,3 s Download |
| `/orte?_rsc=…` (Next-Datenpaket) | | 735 KB |

Crawling-Statistik nach Dateityp (Dezember): „Anderer Dateityp“ ≈ 1.000 ms (Beispiele: `?_rsc=`-Datenpakete,
`/karte/region.pmtiles`), Bilder 200–1.100 ms (meist 300–650), HTML (68 % der Abrufe) rechnerisch ≈ 1 s.

**Ursache (korrigiert nach Cursor P2/P6):** Im ganzen `web/`-Baum gibt es **kein `generateStaticParams`**. Die
Detailrouten lesen `params` zur Anfrage, ohne äußere Suspense-Grenze (gewollt: H1, Termin und JSON-LD stehen im
ersten HTML). Next rendert sie deshalb bei jedem Abruf (`x-nextjs-postponed`, `no-store`). `export const instant = false`
(30 Routen) ist nicht die Ursache; es schaltet nur die Prüfung der sofortigen Navigation ab und ist eine Folge der
Entscheidung „volles HTML“. Die Daten-Lader sind gecacht (`"use cache"`, Events `stale 300 / revalidate 600 /
expire 3600`), die Rechenarbeit beim Rendern (Filtern über den Event-Pool, Nachbarn, Guide-Links, JSON-LD, ~150 KB
HTML) fällt aber jedes Mal an. Googlebot ruft fast nur selten besuchte Detailseiten ab und trifft immer den langsamen Weg.
Weitere Gründe für Dynamik je Route: `searchParams` oben (Startseite, `/entdecken`), `searchParams` in Suspense
(`/orte/[slug]?saal=`), `connection()` für „heute geöffnet“ (Guide-Details, Weihnachtsmärkte).

## 3. Ziele

- Detailseiten liefern im Normalfall eine **gespeicherte** Fassung: TTFB von außen ≤ 150 ms, **auch beim seltenen
  Abruf** (Stunden oder Tage nach dem letzten Abruf derselben Adresse). Nach einem Deploy gilt das ab dem ersten Abruf
  einer Adresse bzw. nach dem nächsten nächtlichen Vorwärmen (E11).
- Der **erste** Abruf einer Adresse liefert immer die vollständige Seite (H1, Termine, Texte, JSON-LD), nie eine leere Hülle.
- Inhalte so aktuell wie heute (Daten höchstens 10 Minuten alt, F2); eine Admin-Änderung erscheint auf der geänderten
  Event- bzw. Ortsseite sofort.
- Google lädt keine Dateien mehr, die für die Suche nichts bringen (50-MB-Kartendatei).
- Erfolgsmessung (kein Abnahmekriterium): Antwortzeit in der Crawling-Statistik nach 2–3 Wochen < 400 ms, mehr Abrufe
  je Tag, Restaurant-/Orts-Seiten werden häufiger als alle zwei Wochen gecrawlt.

## 4. Entscheidungen

**E1 – Zuerst messen, dann bauen.** Schritt 0 trennt je Routen-Typ die Ursachen: fehlendes `generateStaticParams`,
Lesen von `params`/`searchParams`, `connection()`, Renderzeit, **Zeit in `proxy.ts`** (Cursor P13: `pfadPruefen` prüft
Event, Reihe und Ort vor jeder Seite; Treffer merkt der Prozess in `gemerkt`). Gemessen wird lokal mit Produktions-Build
(`npm run build` + `npm start`) gegen die Live-Daten, nur lesend (F1), plus Live-Baseline: je Routen-Typ 10 Adressen,
zwei Abrufe, TTFB und Antwort-Köpfe. Ergebnis mit den gemessenen Adressen als Tabelle in die Historie. Liegt die
Proxy-Zeit schon nahe 150 ms, wird das vor Schritt 2 als eigener Punkt behandelt (Rückfrage).

**E2 – Detailseiten werden bei Bedarf statisch erzeugt (ISR mit Cache Components) und warten beim ersten Abruf auf die
volle Seite.** Je umgestellter Route:
- `generateStaticParams` liefert eine kleine Startmenge (≤ 50, z. B. die nächsten Events) und in jedem Satz **alle**
  dynamischen Abschnitte der Route (bei Events `kategorie` und `slug`). Ein leeres Array ist mit Cache Components ein
  Build-Fehler; ist die Datenbank beim Build nicht erreichbar, liefert die Funktion einen festen Ersatz-Satz (eine
  bekannte, dauerhafte Adresse je Route), damit der Build nicht bricht.
- `export const ensureStatic = 'navigation'`: Der erste Abruf eines Slugs außerhalb der Startmenge **wartet auf die
  vollständige statische Seite** und speichert sie (Next-Doku „ISR with Cache Components“, Abschnitt „Wait for complete
  static output“). Ohne diese Einstellung liefert Next ab 16.3 bei `partialPrefetching` zuerst die App-Hülle und ergänzt
  im Hintergrund – Google bekäme dann eine Hülle ohne H1 (Cursor P2).
- `ensureStatic = 'navigation'` lässt Next beim Build prüfen, dass die Route nichts Anfrageabhängiges mehr enthält
  (ungecachte Daten, `connection()`, `cookies()`, `headers()`, `searchParams` auf dem Server, `use cache` mit
  `expire` < 5 min, `stale` < 30 s oder `revalidate` 0) – auch hinter Suspense und trotz `instant = false`. Fehlt etwas,
  bricht der Build mit Fundstelle. Das ist die eingebaute Sicherung gegen Seiten, die halb dynamisch bleiben.
- `instant = false` bleibt stehen (schadet nicht, `'navigation'` validiert unabhängig davon).
- Unbekannte Slugs beantwortet weiter `proxy.ts` mit 404 vor dem Rendern; `dynamicParams` bleibt an; `notFound()`
  bleibt Rückfall.
- Variante B („`use cache` nur im Arbeitsspeicher“) ist verworfen (Cursor P7: 50 MB Standard, ≈ 450 MB nötig,
  Verlust bei jedem Neustart).

**E3 – Uhrzeit- und adressabhängige Teile wandern in den Browser.** Unter `'navigation'` sind `connection()` und
Server-`searchParams` auch in Suspense nicht erlaubt. Deshalb:
- **Öffnungszeiten** (`components/ort-detail.tsx`, genutzt in den Details von Restaurants, Kneipen, Clubs, Spielplätzen):
  Der Server rendert die vollständige Wochentabelle (bleibt im HTML, gut für die Suche) und die Überschrift
  „Öffnungszeiten“. Die Zeile „Heute: …“ / „Noch geöffnet bis … Uhr“ berechnet eine kleine Client-Komponente im Browser
  aus demselben Text (`oeffnungszeiten(text, new Date())`, reine Funktion, schon getestet). Vor der Berechnung steht
  dieselbe Zeile wie heute als Fallback („Öffnungszeiten“). Kein Unterschied für Besucher außer einem Bruchteil einer
  Sekunde bis zur Anzeige.
- **`/orte/[slug]?saal=`** (Cursor P11): Der Saal-Filter des Programms läuft im Browser (`useSearchParams`, erlaubt);
  der Server rendert das ganze Programm. Die Chips bleiben Links mit `?saal=…#programm` (wie heute, `scroll={false}`);
  `?saal=` steht weiter nicht in der Sitemap, Canonical zeigt auf die Seite ohne Parameter.
- **Weihnachtsmarkt-Details** (`app/guides/weihnachtsmaerkte/[slug]`): nur `InDerNaehe` in Suspense, keine Uhr – bleibt.
  Übersicht und `wm-startbox` sind nicht Teil dieses Plans.
- Alles, was heute „heute“ aus dem gecachten Event-Pool liest (`pool.heute`: abgelaufen-Hinweis, noindex nach 30 Tagen,
  ähnliche Events), bleibt so und wechselt mit dem nächsten Neuladen der Seite (≤ 10 Minuten nach Mitternacht, sobald
  der Pool neu geladen ist).
- Inhaltsblöcke hinter Suspense, die Google sehen soll (Cursor P4: Restaurant-Detail `OrtProgramm`, `EventsInDerNaehe`,
  `Aehnliche`; Orts- und Spielplatz-Details entsprechend), kommen in die gespeicherte Seite. `'navigation'` erzwingt das:
  ihre Lader müssen gecacht sein, sonst bricht der Build. Schritt 3 listet je Route alle Suspense-Grenzen in der Historie
  auf (Inhalt → gespeichert, Uhrzeit → Browser).

**E4 – Lebensdauer der gespeicherten Seite: neu nach 10 Minuten, verworfen erst nach 14 Tagen** (Cursor P1/P3).
Mit dem Takt der Daten-Lader (`expire` 1 h) wäre der Seiteneintrag beim nächsten seltenen Google-Abruf weg. Deshalb
bekommt der Seiteninhalt eine **eigene äußere `"use cache"`-Grenze mit ausdrücklichem `cacheLife`** (neues Profil
`seite` in `next.config.ts`: `stale 300, revalidate 600, expire 1.209.600` = 14 Tage). Ein ausdrückliches äußeres
`cacheLife` geht den inneren Lebensdauern vor (Next-Doku `cacheLife`, „Nested caching behavior“); der gespeicherte
Seiteneintrag übernimmt diese Werte. Erwartet als Antwort-Kopf: `s-maxage=600, stale-while-revalidate=1209000`.
Folge: Ein Abruf nach mehr als 10 Minuten bekommt sofort die gespeicherte Fassung, die Seite wird im Hintergrund neu
erzeugt. Beim allerersten Abruf nach langer Pause kann die Fassung also älter als 10 Minuten sein (höchstens bis zum
letzten Abruf zurück); der **nächste** Abruf ist wieder aktuell. Diese Abweichung von „höchstens 10 Minuten“ betrifft
nur selten besuchte Seiten und ist F5. Die Daten-Lader behalten ihre Werte (Listen und Startseite halten den Pool warm).
Der Spike (Schritt 2) prüft am Antwort-Kopf, dass der Seiteneintrag die 14 Tage wirklich trägt; trägt er sie nicht,
Rückfrage vor dem Weiterbauen.

**E5 – Admin-Änderungen: gezielt sofort, alles andere im Hintergrund** (Cursor P3, eigener Befund). Heute rufen die
Admin-Routen `revalidateTag(EVENTS_CACHE_TAG, { expire: 0 })` (z. B. `app/api/admin/events/[id]/route.ts` Z. 41,
`orte/[id]`, `meldungen`, `protokoll`, `vorschlaege/sammel`, `empfehlungen`). Tragen die gespeicherten Seiten diesen Tag
(über die inneren Lader), würde **jede** Admin-Änderung alle Event-Seiten auf einmal verwerfen – danach wäre jede Seite
beim nächsten Abruf wieder langsam. Deshalb:
- Die äußere Grenze jeder Seite trägt zusätzlich einen eigenen Tag je Eintrag (`event-seite-<id>`, `ort-seite-<slug>`,
  `guide-seite-<slug>`; Länge ≤ 256).
- Admin-Routen rufen für das **geänderte** Event bzw. den geänderten Ort `revalidateTag(<eigener Tag>, { expire: 0 })`
  (sofort neu, wie heute) und für die Sammel-Tags `EVENTS_CACHE_TAG`/`ORTE_CACHE_TAG` künftig `'max'` (alte Fassung
  wird noch einmal ausgeliefert, die neue im Hintergrund erzeugt). Listen zeigen eine Admin-Änderung damit beim ersten
  Abruf danach noch alt, ab dem zweiten neu (F5).
- Der Spike prüft, ob die Sammel-Tags der Lader überhaupt am Seiteneintrag hängen (Weitergabe innerer Tags) und was
  `{ expire: 0 }` auf den Seiteneintrag bewirkt. Das Ergebnis entscheidet, ob die Umstellung auf `'max'` nötig ist
  (Historie).
- Der Scraper (Python) leert keinen Cache; es gilt F2.

**E6 – Kartendatei für Google sperren.** `Disallow: /karte/` in `ROBOTS_GESPERRT` (`web/lib/seo.ts`). Die Karte lädt nur
im Browser (`guide-karte-lazy.tsx` mit `ssr: false`, MapLibre, `region.pmtiles`); `/api/guide-karte` ist über `/api/`
schon gesperrt. Zusätzlich `Cache-Control: public, max-age=86400` für `/karte/:pfad*` in `next.config.ts` (Dateiname
ohne Prüfsumme, daher kein `immutable`). Die Datei liegt auf dem Server unter `web/public/karte/` (nicht im Git).

**E7 – Next-Datenpakete (`?_rsc=`) nicht sperren.** Google empfiehlt, Ressourcen für das Rendern nicht zu sperren. Nach
E2 kommen die Datenpakete der Detailseiten aus derselben gespeicherten Fassung. Große Pakete (`/orte` 735 KB,
Startseite) werden in Schritt 4 verkleinert, wenn Schritt 0 das als lohnend zeigt.

**E8 – Sitemap-Index.** Das kalte `/sitemap.xml` (4,8 s) wird im Aufräum-Schritt des Plans Sitemap-Indexierung
(ab 27.12.) beschleunigt. Hier nur als Abhängigkeit vermerkt.

**E9 – Kein Laufzeit-Schalter, Rückweg per Revert** (Cursor P12: vertretbar). Ob eine Route statisch erzeugt wird,
steht im Code der Route. Jede Routen-Gruppe ist ein eigener Commit; Rückweg = Commit zurücknehmen + Deploy (≈ 2–3 s
Lücke). Abweichung von der Schalter-Regel in CLAUDE.md. Das Vorwärmen (E11) bekommt dagegen einen Schalter.

**E10 – Speicher und Deploy** (Cursor P8, korrigiert). Next legt die erzeugten Seiten auf der Platte im aktiven
Build-Ordner ab (`.next-a` oder `.next-b`; genauer Pfad wird im Spike ermittelt) und hält bis zu 50 MB davon zusätzlich
im Speicher. Schätzung: 3.300 Adressen × ≈ 200 KB (HTML + Datenpaket) ≈ 0,7 GB je Ordner. Beide Ordner liegen
gleichzeitig auf dem Server (der vorige als Rückfall), also ≈ 1,4 GB bei 37 GB frei. `deploy.yml` löscht vor dem Build nur
den alten Ordner `.next`; `next build` leert den Zielordner bis auf `cache` (Plan Deploy ohne Lücke, E9) – zur Laufzeit
erzeugte Seiten des Zielordners verschwinden dabei. **Nach jedem Umschalten startet der neue Ordner ohne die zur
Laufzeit erzeugten Seiten** (nur die Startmenge ist da); jede Adresse ist bis zu ihrem ersten Abruf oder bis zum
nächsten nächtlichen Vorwärmen kalt → E11. Die Größe beider Ordner wird nach dem ersten Live-Deploy und nach einer Woche gemessen (Historie).

**E11 – Vorwärmen einmal pro Nacht, nicht nach jedem Deploy (F4).** Nach jedem Deploy vorzuwärmen lohnt sich nicht:
An Tagen mit vielen Deploys (18.12.: 28) würde der Lauf fast immer vom nächsten Deploy abgebrochen. Deploys gibt es
nur an einzelnen Tagen (7.–19.12.: 6 von 13 Tagen) und meist tagsüber. Ein Lauf pro Nacht hält den Speicher deshalb an
allen Tagen ohne Deploy und in jeder Nacht warm. An Deploy-Tagen ist eine Seite nach dem ersten Abruf gespeichert
(langsam ist nur dieser erste Abruf, wie heute).
- **Anstoß:** neuer Workflow `.github/workflows/vorwaermen.yml`, Zeitplan nachts (`cron: "37 1 * * *"`, 02:37 Uhr
  deutscher Winterzeit, vor dem Scraper um 05:00 UTC) und von Hand startbar (`workflow_dispatch`). Er startet per SSH
  (Zugang wie `deploy.yml`/`waechter.yml`) das Skript auf dem Server im Hintergrund und endet nach wenigen Sekunden
  (kaum Actions-Minuten). Einen Server-Cron gibt es unter ISPConfig nicht (Plan Server-Ausfallsicherheit). Lässt GitHub
  einen geplanten Lauf aus, fehlt nur das Vorwärmen dieser Nacht – kein Schaden, kein Anstoß über pg_cron nötig.
- **Skript** `web/deploy/vorwaermen.sh` (`nohup`, Log `~/logs/vorwaermen.log`, höchstens ein Lauf gleichzeitig per
  Sperrdatei): liest die Teil-Sitemaps der umgestellten Gruppen von `http://127.0.0.1:3847` (mit `X-DDD-Bereich: web`,
  wie nginx), ruft jede Adresse **einzeln nacheinander** ab (eine Anfrage gleichzeitig, 1 s Pause, Zeitlimit 15 s).
  Abbruch, sobald `~/bin/next-ordner` sich ändert (Deploy während des Laufs), mehr als 5 % Fehler auftreten oder der
  Schalter `~/bin/vorwaermen-aus` existiert; zusätzlich GitHub-Variable `VORWAERMEN_AKTIV` (aus = Workflow tut nichts).
  Reihenfolge: Event-Seiten der nächsten 14 Tage zuerst, dann Orte/Guides, dann der Rest. Dauer ≈ 3.300 × (0,5 + 1) s
  ≈ 80 min, Last ≈ ein halber Prozessorkern, nachts.
- Das Vorwärmen ruft auch Seiten ab, deren gespeicherte Fassung älter als 10 Minuten ist; sie werden dabei im
  Hintergrund erneuert. Nach dem Scraper-Lauf frische Daten bekommt eine Seite beim nächsten Abruf (F2, F5).
- Wirkt nur, wenn die Seite danach 14 Tage gespeichert bleibt (E4).
- Später möglich, nicht Teil dieses Plans: Deploys bündeln (z. B. höchstens zweimal am Tag), dann ließe sich zusätzlich
  nach jedem Deploy vorwärmen.

**E12 – Startseite und `/entdecken` bleiben vorerst dynamisch** (Cursor P10). Sie lesen `searchParams` oben und wären
mit `'navigation'` nicht baubar. Kandidat für später ist höchstens die Startseite ohne Parameter; nur wenn Schritt 0
Nutzen zeigt, als eigener Planschritt mit Rückfrage. `/orte` (Filter schon in Suspense, ungefilterte Ansicht als
Fallback) ebenso nur nach Schritt 0.

**E13 – Reihenfolge der Routen:** (1) Event-Detail (≈ 2.000 Adressen in der Sitemap), (2) Orts-Seiten und Guide-Details
(Restaurants, Kneipen, Clubs, Spielplätze, Weihnachtsmärkte, ≈ 1.000), (3) Reihen, (4) Kategorie-, Unterkategorie-,
Stadtteil-, Guide-Stadtteil- und Tagesseiten. Jede Gruppe ist ein eigener Commit.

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
- **F4 (neu):** Nach jedem Deploy ruft der Server alle Detailseiten der Sitemap einmal selbst ab (E11), etwa 80 Minuten
  lang, eine Seite pro Sekunde. Das kostet etwa einen halben Prozessorkern, solange es läuft. Einverstanden?
  **Antwort 21.12.:** Nach jedem Deploy ergibt bei mehreren Deploys am Tag wenig Sinn; stattdessen einmal am Tag nachts.
  → E11 umgestellt auf einen nächtlichen Lauf.
- **F5 (neu):** Zwei kleine Folgen für die Aktualität (E4, E5), einverstanden?
  (a) Wird eine Seite lange nicht aufgerufen, bekommt der erste Besucher danach die zuletzt gespeicherte Fassung (kann
  älter als 10 Minuten sein); ab dem nächsten Abruf ist sie aktuell.
  (b) Nach einer Admin-Änderung ist die geänderte Event- bzw. Ortsseite sofort aktuell; Listen (Startseite,
  Kategorien, Tage) zeigen die Änderung beim ersten Abruf danach noch alt, ab dem zweiten neu.
  **Antwort 21.12.:** (a) ja, wird in Kauf genommen (in der Praxis selten, die Scraper laufen nachts); (b) ja, verkraftbar.

## 6. Schritte

**Schritt 0 – Messen (nichts live).** Live-Baseline und lokale Messung je Routen-Typ nach E1 (inkl. Proxy-Zeit).
Ergebnis als Tabelle in die Historie; danach Rückfrage, ob E13 so bleibt.

**Schritt 1 – Kartendatei (E6).** `Disallow: /karte/` und Cache-Kopf. Tests in `tests/robots.test.ts`: neuer Fall
„sperrt /karte/ für alle Crawler“; der Fall „lässt Inhaltsseiten frei“ erwartet `/karte/…` nicht mehr als frei (Cursor
P5). Eigener Commit; Push nur nach Rückfrage (klein, kann vorgezogen werden).

**Schritt 2 – Spike Event-Detail (E2, E4, E5).** `/event/[kategorie]/[slug]` umbauen (generateStaticParams,
`ensureStatic = 'navigation'`, äußere `"use cache"`-Grenze mit Profil `seite` und Tags). Lokal mit Produktions-Build
messen und protokollieren:
1. Build grün mit `'navigation'` (sonst Fundstellen in die Historie, beheben).
2. Erster Abruf eines Slugs **außerhalb** der Startmenge: HTTP 200, HTML enthält H1, Termin und JSON-LD
   (`application/ld+json`), Antwort-Kopf, TTFB.
3. Zweiter Abruf: `x-nextjs-cache: HIT`, `Cache-Control: s-maxage=600, stale-while-revalidate≈1209000`, TTFB.
4. Ablagepfad der erzeugten Seite im Build-Ordner und Größe je Seite.
5. Abruf nach > 1 h ohne weiteren Abruf (lokal durch Warten oder durch Vorstellen der Uhr nicht möglich → echtes
   Warten, Server läuft weiter): `HIT` oder `STALE`, TTFB wie Punkt 3.
6. `?_rsc=`-Abruf derselben Seite (mit `RSC: 1`): gespeichert bzw. nicht langsamer als das HTML.
7. Admin-Fall: `revalidateTag(event-seite-<id>, { expire: 0 })` und `revalidateTag(EVENTS_CACHE_TAG, { expire: 0 })`
   je einzeln über eine lokale Test-Route (nur im Spike, nicht committet) → was passiert mit dem Seiteneintrag (neu, alt,
   gelöscht)? Danach Entscheidung zu E5 in die Historie.
8. Unbekannter Slug → 404 (proxy.ts); abgelaufenes Event → Hinweis; Event älter als 30 Tage → noindex.
Erst wenn 2, 3 und 5 erfüllt sind, gilt E2/E4 als bestätigt; sonst Rückfrage. Danach sauber umsetzen mit Tests.

**Schritt 3 – Übertragen (E13, Gruppen 2–4).** Je Gruppe gleiche Umsetzung; Öffnungszeiten und `?saal=` nach E3 in
den Browser; Suspense-Grenzen je Route in die Historie (Inhalt → gespeichert, Uhrzeit → Browser); Admin-Routen nach E5;
Tests; eigener Commit je Gruppe.

**Schritt 4 – Nächtliches Vorwärmen (E11).** `web/deploy/vorwaermen.sh` (mit Trockenlauf-Skript wie bei den anderen
Deploy-Skripten), Workflow `.github/workflows/vorwaermen.yml` (Zeitplan nachts + von Hand), GitHub-Variable
`VORWAERMEN_AKTIV`, Notaus `~/bin/vorwaermen-aus`. Erst nach Schritt 2/3 live, sonst wärmt es nichts. Erster Lauf von
Hand, Log prüfen (Anzahl, Fehler, Dauer, Abbruchgrund).

**Schritt 5 – Datenpakete und Größe (E7, nur wenn Schritt 0 es zeigt).** `/orte`, `/ausblick`, Startseite.

**Schritt 6 – Prüfung und Livegang.** Cursor prüft den Code (Prompt folgt mit der Umsetzung), Befunde eingearbeitet,
Freigabe, Push = Deploy. Live-Abnahme (Abschnitt 7). Nach 2–3 Wochen Crawling-Statistik und `tools/statistik.py`
auswerten (Erfolgsmessung), Ergebnis in die Historie; Termin in CLAUDE.md „Aktueller Stand“.

## 7. Abnahme

Je umgestellter Gruppe, live:
- **Erster Abruf** einer Adresse außerhalb der Startmenge (nach Deploy, vor dem Vorwärmen dieser Adresse): HTML
  enthält H1, Termine bzw. Inhaltsblöcke und JSON-LD; TTFB ≤ 700 ms.
- **Zweiter Abruf:** `x-nextjs-cache: HIT` oder `STALE`, `s-maxage=600, stale-while-revalidate≈1209000`, TTFB ≤ 150 ms.
- **Seltener Abruf:** dieselbe Adresse nach > 1 h ohne weiteren Abruf: `HIT`/`STALE`, TTFB ≤ 150 ms.
- **Nach einem weiteren Deploy:** eine Adresse aus der Startmenge ist sofort `HIT`; eine nur zur Laufzeit erzeugte
  Adresse liefert beim ersten Abruf die volle Seite und ist ab dem zweiten `HIT`.
- **Vorwärmen:** Lauf von Hand über den Workflow; `vorwaermen.log` zeigt Anzahl, Fehler (< 5 %), Dauer; danach sind
  Stichproben aus allen umgestellten Gruppen `HIT`. Abbruch bei Deploy während des Laufs und Notaus einmal ausprobiert.
  Am Morgen nach dem ersten geplanten Lauf: Log vorhanden (Lauf hat stattgefunden).
- **Datenpaket:** `?_rsc=` derselben Detailseite nach dem zweiten Abruf nicht langsamer als das HTML.
- **Guide-Details:** Programm, Events in der Nähe und ähnliche Orte stehen im gespeicherten HTML (nicht nur H1/JSON-LD);
  „Heute: …“ bzw. „Noch geöffnet bis …“ stimmt zur Abrufzeit im Browser.
- **Orts-Seite:** `/orte/<slug>` ohne Parameter gespeichert; `?saal=<id>` filtert im Browser, Canonical ohne Parameter.
- **Inhalt unverändert:** Stichprobe je Gruppe (H1, Termine, JSON-LD, Canonical, robots-Meta, Brotkrumen) wie vorher.
- **Admin:** Absage eines Events im Admin → die Event-Seite zeigt sie beim nächsten Abruf; eine Liste spätestens beim
  zweiten.
- Unbekannte Slugs liefern weiter 404, abgelaufene Events den Hinweis, nach 30 Tagen noindex.
- **Karte:** robots.txt enthält `Disallow: /karte/`; `/karte/region.pmtiles` ohne Googlebot-Kennung weiter HTTP 200
  mit `max-age=86400`; URL-Prüfung „Live-Test“ einer Guide-Seite: Seite abrufbar, Text und Canonical da (gesperrte
  `/karte/`-Dateien als blockierte Ressource sind erwartet, Cursor P9).
- `npm test`, `npx tsc --noEmit`, ESLint der geänderten Dateien grün; Build auf dem Server grün.

## 8. Risiken

- **Veraltete Seiten:** begrenzt durch E4/E5; Rückweg per Revert (E9).
- **Next-Verhalten** (Lebensdauer des Seiteneintrags, Weitergabe von Tags, Ablage) ist nicht vollständig dokumentiert –
  deshalb Spike vor dem Umbau (Schritt 2) mit festen Prüfpunkten; fällt einer durch, Rückfrage.
- **Build bricht unter `'navigation'`:** gewollt (zeigt dynamische Reste mit Fundstelle); Fehler werden im Spike bzw.
  je Gruppe behoben, nie per `ensureStatic` abgeschwächt ohne Rückfrage.
- **Datenbank beim Build nicht erreichbar:** `generateStaticParams` liefert den festen Ersatz-Satz (E2).
- **Serverlast durch Vorwärmen:** nachts, eine Anfrage gleichzeitig, Abbruch bei Fehlern oder Deploy, Schalter (E11).
- **GitHub lässt geplante Läufe aus:** dann fehlt das Vorwärmen einer Nacht; die Seiten bleiben gespeichert (14 Tage).
- **Speicher:** E10.
- **Erfolg hängt auch von Google ab:** Google erhöht die Crawl-Rate nur langsam; Erfolgsmessung nach 2–3 Wochen.

## Anhang A – Prüfauftrag für Cursor (Plan, Runde 1)

Ergebnis: `docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md` (P1–P13, „umsetzungsreif: nein“), eingearbeitet
in Runde 2 (Historie).

## Anhang B – Nachprüfung für Cursor (Plan, Runde 2)

```
Du prüfst die überarbeitete Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen ersten Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter web/node_modules/next/dist/docs/.

Prüfe:
1. Sind P1–P13 aus deinem ersten Bericht vollständig und richtig eingearbeitet? Nenne je Befund „erledigt“ oder was fehlt.
2. E2: Ist ensureStatic = 'navigation' der richtige Weg für eine vollständige erste Antwort? Was bedeutet das für
   generateMetadata, proxy.ts und für Teile, die heute connection() oder searchParams nutzen? Ist der Ersatz-Satz für
   generateStaticParams bei nicht erreichbarer Datenbank sinnvoll?
3. E4: Übernimmt der gespeicherte Seiteneintrag bei ISR wirklich das cacheLife einer äußeren "use cache"-Grenze
   (stale 300, revalidate 600, expire 14 Tage)? Gibt es einen besseren Weg? Ist der erwartete Antwort-Kopf richtig?
4. E5: Hängen innere cacheTag-Tags am Seiteneintrag? Ist die Umstellung der Admin-Routen auf 'max' für die Sammel-Tags
   plus { expire: 0 } für den eigenen Tag richtig und vollständig (alle Admin-Routen unter web/app/api/admin)?
5. E3: Öffnungszeiten und ?saal= in den Browser – vollständig? Gibt es weitere connection()/searchParams/cookies/
   headers in den Routen der Gruppen 1–4 (inkl. Layouts und generateMetadata)?
6. E10/E11: Stimmt die Aussage zum Kaltstart nach jedem Deploy (deploy.yml, web/deploy/website.sh, Plan
   docs/plan-deploy-ohne-luecke-2026-12-12.md)? Ist das nächtliche Vorwärmen per Workflow + SSH sicher (Last, Abbruch,
   Sperrdatei, Schalter, nginx-Kopf, SSH-Jail mit web/deploy/jail-shim.cjs)? Ist nachts statt nach jedem Deploy richtig?
7. Fehlen Schritte, Tests oder Abnahmepunkte? Ist der Spike (Schritt 2) so beschrieben, dass sein Ergebnis eindeutig ist?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(N1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Historie

- 21.12.2026: Plan angelegt nach der Analyse des Rückgangs in der Search Console (Ergebnis Abschnitt 1–2). Wartet auf
  F1–F3, Cursor-Prüfung des Plans (Anhang A) und Freigabe.
- 21.12.2026: F1–F3 beantwortet (Abschnitt 5): Schlüssel vorhanden und gültig (im Hauptordner, nicht im Worktree),
  10 Minuten Verzögerung nach Scraper-Änderungen in Ordnung, `/karte/` darf gesperrt werden. Nächster Schritt:
  Cursor-Prüfung des Plans (Anhang A), dann Freigabe.
- 21.12.2026: Cursor-Prüfung Runde 1 (`docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, P1–P2 hoch, P3–P5 mittel, P6–P13 niedrig). Eingearbeitet, an der Next-Doku 16.4.6 geprüft:
  - P1 (expire 1 h) → E4: eigene äußere Cache-Grenze, 14 Tage `expire`, Abnahme „seltener Abruf“; F5 (a).
  - P2 (Hülle beim ersten Abruf, Ursache `generateStaticParams`) → Abschnitt 2 korrigiert, E2 mit
    `ensureStatic = 'navigation'` und vollständigen Parametersätzen.
  - P3 (Ablage, Lebensdauer, Tags, `expire: 0`) → E4, E5, Spike-Punkte 3–5 und 7. **Zusätzlich gefunden:** Die
    Admin-Routen verwerfen heute mit `{ expire: 0 }` den Sammel-Tag aller Events; an den Seiten würde das alle
    Event-Seiten auf einmal kalt machen → E5 (eigener Tag je Seite, Sammel-Tags mit `'max'`); F5 (b).
  - P4 (Suspense in Guide-Details) → E3, Abnahme Guide-Details. **Zusätzlich gefunden:** Unter `'navigation'` sind
    `connection()` und Server-`searchParams` auch in Suspense verboten → Öffnungszeiten-„heute“ und `?saal=` wandern in
    den Browser (E3).
  - P5 (Abnahme) → Abschnitt 7 und Schritt 1 (robots-Tests) ergänzt.
  - P6 → Abschnitt 2; P7 → E2 (Variante B verworfen); P8 → E10 korrigiert. **Zusätzlich gefunden:** bis zu 28 Deploys
    am Tag (18.12.) → nach fast jedem Deploy kalter Speicher → E11 Vorwärmen (F4).
  - P9 → E6/Abnahme Karte; P10 → E12; P11 → E3 (`?saal=`); P12 → E9; P13 → E1 (Proxy-Zeit).
  Neue Fragen F4/F5. Nächster Schritt: Antworten F4/F5, Cursor-Nachprüfung (Anhang B), dann Freigabe.
- 21.12.2026: F4/F5 beantwortet. F4: Vorwärmen nicht nach jedem Deploy (bei mehreren Deploys am Tag wenig sinnvoll),
  sondern einmal pro Nacht → E11 umgestellt (Workflow `vorwaermen.yml` nachts, SSH-Start des Skripts, Variable
  `VORWAERMEN_AKTIV`), Ziele, E10, Schritt 4, Abnahme, Risiken und Anhang B angepasst. F5 (a) und (b): ja.
  Nächster Schritt: Cursor-Nachprüfung (Anhang B), dann Freigabe.
