# Messung Schritt 0 – Plan Crawl-Geschwindigkeit (22.12.2026, live)

Nur lesend, von außen (Rechner des Auftraggebers, Düsseldorf → Server), Skript mit eigener Kennung `DDD-Messung`,
1 s Pause zwischen Abrufen. Je Routen-Typ bis zu 10 zufällige Adressen aus den Teil-Sitemaps (Seed 20261222), je zwei
Abrufe direkt hintereinander. TTFB = Zeit bis zu den Antwort-Köpfen. Alle Detailseiten heute `x-nextjs-postponed: 1`,
`private, no-store`.

## Detailseiten je Routen-Typ

| Routen-Typ | in Sitemap | 1. Abruf TTFB Median / Max (ms) | 2. Abruf Median / Max (ms) | Größe Median |
|---|---:|---:|---:|---:|
| event_nah | 1370 | 498 / 626 | 346 / 525 | 150 KB |
| event_fern | 616 | 624 / 2695 | 334 / 713 | 150 KB |
| orte | 236 | 464 / 879 | 153 / 254 | 137 KB |
| restaurant | 451 | 278 / 322 | 156 / 382 | 182 KB |
| kneipe | 93 | 284 / 821 | 148 / 245 | 190 KB |
| club | 16 | 162 / 483 | 154 / 358 | 153 KB |
| spielplatz | 114 | 222 / 804 | 166 / 339 | 165 KB |
| weihnachtsmarkt | 17 | 224 / 381 | 226 / 505 | 130 KB |
| reihe | 312 | 352 / 386 | 135 / 208 | 110 KB |
| kategorie | 9 | 146 / 385 | 226 / 414 | 313 KB |
| unterkategorie | 3 | 194 / 867 | 290 / 338 | 300 KB |
| stadtteil | 20 | 199 / 304 | 211 / 664 | 179 KB |
| tag | 14 | 144 / 200 | 148 / 331 | 351 KB |
| guide_stadtteil | 58 | 322 / 3090 | 188 / 298 | 171 KB |

## Einzelne Seiten

| Seite | 1. / 2. Abruf (ms) | Kopf 2. Abruf |
|---|---:|---|
| `/heute` | 24 / 18 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/morgen` | 2197 / 19 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/kostenlos` | 64 / 91 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/wochenende` | 2421 / 183 | postponed; `private, no-cache, no-store, max-age=0, must-revalidate` |
| `/ausstellungen` | 1401 / 18 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/impressum` | 2489 / 33 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/guides` | 95 / 20 | prerender, HIT; `s-maxage=600, stale-while-revalidate=3000` |
| `/orte` | 233 / 250 | postponed; `private, no-cache, no-store, max-age=0, must-revalidate` |
| `/` | 438 / 315 | postponed; `private, no-cache, no-store, max-age=0, must-revalidate` |

**Beleg für E4:** Die schon gespeicherten Seiten `/morgen`, `/ausstellungen` und `/impressum` kamen beim ersten Abruf
mit `x-nextjs-cache: REVALIDATED` und 1,4–2,5 s: Ihr Eintrag war älter als `expire` (3600 s = `s-maxage` 600 +
`stale-while-revalidate` 3000), Next hat blockierend neu erzeugt. `/heute`, `/kostenlos`, `/guides` kamen `STALE` in
24–95 ms. Genau diesen Fall vermeidet E4 mit 14 Tagen Lebensdauer.

## Proxy-Zeit (unbekannte Adressen, 404 direkt aus `proxy.ts` nach Datenbankabfrage, je 10)

| Art | TTFB Median / Min / Max (ms) |
|---|---:|
| event_unbekannt | 52 / 42 / 89 |
| ort_unbekannt | 111 / 65 / 218 |
| restaurant_unbekannt | 50 / 39 / 65 |

Vergleich: gespeicherte Seiten (`/heute`, `/guides`, 2. Abruf) 18–33 ms. Die Proxy-Prüfung kostet damit bei kaltem
Merker etwa 30 ms (Event) bzw. etwa 80–90 ms (Ort: Ort, Weiterleitung, ggf. Ziel).

## Gemessene Adressen

- **event_nah:** `/event/community/deutsch-japanische-lounge-zentralbibliothek-kap1-2027-01-27`, `/event/stadtfuehrung/duesseldorf-essentials-the-best-of-the-old-town-in-60-minute-meetingpoint-tourist-info-2027-01-02`, `/event/food/weihnachtsbrunch-mia-restobar-2026-12-25`, `/event/kultur/maladee-nachgelegt-bekenntnisse-einer-ganz-normalen-goettin-kabarett-flin-2027-01-29`, `/event/community/stadtteil-labor-buergerhaus-salzmannbau-2027-01-06`, `/event/kultur/brigitte-dams-linie-gewebe-raum-fuenfzehnwochen-2027-01-24`, `/event/familie/kap1-kids-der-leseclub-clubtreffen-zentralbibliothek-kap1-2027-01-29`, `/event/kultur/fuehrung-baumwollspinnerei-cromford-lebens-und-arbeitswelten-lvr-industriemuseum-texti-2027-01-31`, `/event/community/acrylic-painting-abstract-colours-the-craft-studio-duesseld-2026-12-30`, `/event/familie/kindertheater-finn-der-feuerwehrelch-freizeithaus-west-2027-02-18`
- **event_fern:** `/event/familie/holiday-on-ice-mitsubishi-electric-halle-2027-04-02-b`, `/event/kultur/der-hobbit-duesseldorfer-schauspielh-2027-01-10`, `/event/kultur/temps-dimages-tanzhaus-nrw-2027-01-23`, `/event/kultur/kom-m-oedchen-ensemble-noe-eine-entgleisung-kom-m-oedchen-duesseldorf-2027-03-17`, `/event/sonstiges/oezcan-cosar-mitsubishi-electric-halle-2027-01-23`, `/event/sport/oktagon-infinity-merkur-spiel-arena-2027-05-15`, `/event/musik/senta-zakk-halle-2027-02-14`, `/event/musik/frau-luna-tonhalle-duesseldorf-rotu-2027-01-10`, `/event/kultur/silvester-mit-dem-kom-m-oedchen-ensemble-noe-eine-entgleisun-kom-m-oedchen-duesseldorf-2026-12-31`, `/event/musik/roland-kaiser-psd-bank-dome-2027-04-19`
- **orte:** `/orte/theater-an-der-koe`, `/orte/brew-speciality-coffee-roastery`, `/orte/em-poeoetzke`, `/orte/raketenstation-hombroich`, `/orte/das-dazwischen`, `/orte/capitol-theater`, `/orte/stadtbuecherei-oberkassel`, `/orte/theaterlabor-traumgesicht-e-v`, `/orte/dhaus-central`, `/orte/ruby-leni-hotel-bar`
- **restaurant:** `/guides/restaurants-cafes/space-burger-pempelfort`, `/guides/restaurants-cafes/raum-pempelfort`, `/guides/restaurants-cafes/little-lamb-hotpot-grill-chinesisches-restaurant-pempelfort`, `/guides/restaurants-cafes/trattoria-bar-gigante-flingern`, `/guides/restaurants-cafes/yaki-the-emon-pempelfort`, `/guides/restaurants-cafes/soul-s-rath`, `/guides/restaurants-cafes/happy-kids-duesseltal`, `/guides/restaurants-cafes/vicus-italiano-neuss`, `/guides/restaurants-cafes/wowcrab-unterbilk`, `/guides/restaurants-cafes/estilo-campo-steakhouse-altstadt`
- **kneipe:** `/guides/kneipen-bars/boothby-s-bar-friedrichstadt`, `/guides/kneipen-bars/bei-bobby-derendorf`, `/guides/kneipen-bars/sutton-s-irish-pub-altstadt`, `/guides/kneipen-bars/ballaballa-bar-pempelfort`, `/guides/kneipen-bars/retemataeng-bar-cafe-eck-kneipe-altstadt`, `/guides/kneipen-bars/0211-tastings-pempelfort`, `/guides/kneipen-bars/bar-cherie-altstadt`, `/guides/kneipen-bars/au-quai-by-arabesq-hafen`, `/guides/kneipen-bars/obk-i-der-salon-weinbar-oberkassel`, `/guides/kneipen-bars/brauerei-im-fuechschen-altstadt`
- **club:** `/guides/clubs/kulturschlachthof-r25`, `/guides/clubs/salon-des-amateurs-altstadt`, `/guides/clubs/gleiswerk-benrath`, `/guides/clubs/revolution-nachtpalast-neuss`, `/guides/clubs/stahlwerk-duesseldorf-lierenfeld`, `/guides/clubs/ratinger-hof-duesseldorf-altstadt`, `/guides/clubs/oh-baby-anna-altstadt`, `/guides/clubs/zakk-flingern`, `/guides/clubs/rio-arriba-altstadt`, `/guides/clubs/the-eight`
- **spielplatz:** `/guides/spielplaetze/spielplatz-volmeweg-gerresheim`, `/guides/spielplaetze/spielplatz-merkurstrasse-bilk`, `/guides/spielplaetze/spielplatz-schillerplatz-duesseltal`, `/guides/spielplaetze/spielplatz-sankt-franziskus-strasse-heideweg-moersenbroich`, `/guides/spielplaetze/spielplatz-am-hackenbruch-lierenfeld`, `/guides/spielplaetze/spielplatz-annastrasse-kloster-pempelfort`, `/guides/spielplaetze/spielplatz-alter-volmerswerther-friedhof-volmerswerth`, `/guides/spielplaetze/spielplatz-flotowstrasse-silcherstrasse-benrath`, `/guides/spielplaetze/abenteuerspielplatz-garath`, `/guides/spielplaetze/spielplatz-am-quellenbusch-merseburger-strasse-gerresheim`
- **weihnachtsmarkt:** `/guides/weihnachtsmaerkte/weihnachtszeit-nordstrasse-pempelfort`, `/guides/weihnachtsmaerkte/riesenrad-wheel-of-vision-altstadt`, `/guides/weihnachtsmaerkte/benrather-weihnachtsdoerfchen-benrath`, `/guides/weihnachtsmaerkte/ratinger-weihnachtsmarkt-ratingen`, `/guides/weihnachtsmaerkte/neusser-weihnachtsmarkt-neuss`, `/guides/weihnachtsmaerkte/the-winter-village-stadtmitte`, `/guides/weihnachtsmaerkte/weihnachtszauber-areal-boehler-heerdt`, `/guides/weihnachtsmaerkte/weihnachtsmarkt-gerresheim`, `/guides/weihnachtsmaerkte/altstadt-markt-altstadt`, `/guides/weihnachtsmaerkte/weihnachtsmarkt-schloss-benrath`
- **reihe:** `/reihe/ausstellungsfuehrung-thomas-schuette-k21-staendehaus`, `/reihe/sprechstunde-antidiskriminierung-zentralbibliothek-kap1`, `/reihe/als-wir-nicht-wussten-wer-wir-waren-opernhaus-duesseldorf-foyer`, `/reihe/silbersee-das-rheinische-landestheater`, `/reihe/1984-dystopie-2-0-central-1`, `/reihe/poesiepause-kuenstler-innen-des-wortes-stoeren-den-unterrich-zakk-nicht-im-zakk`, `/reihe/quiz-me-baby-one-more-time-das-rheinische-landestheater`, `/reihe/moonlight-market-treffpunkt-ulmenstrasse-275`, `/reihe/die-tuer-central-2`, `/reihe/brettspielenachmittag-in-wersten-stadtbuechereien-duesseldorf`
- **kategorie:** `/kategorie/nightlife`, `/kategorie/sport`, `/kategorie/food`, `/kategorie/community`, `/kategorie/dating`, `/kategorie/musik`, `/kategorie/kultur`, `/kategorie/stadtfuehrung`, `/kategorie/familie`
- **unterkategorie:** `/kategorie/kultur/theater`, `/kategorie/kultur/comedy`, `/kategorie/musik/klassik`
- **stadtteil:** `/stadtteil/heerdt`, `/stadtteil/flingern`, `/stadtteil/grafenberg`, `/stadtteil/gerresheim`, `/stadtteil/friedrichstadt`, `/stadtteil/niederkassel`, `/stadtteil/bilk`, `/stadtteil/derendorf`, `/stadtteil/oberkassel`, `/stadtteil/rath`
- **tag:** `/tag/2027-01-04`, `/tag/2026-12-27`, `/tag/2026-12-23`, `/tag/2026-12-25`, `/tag/2027-01-03`, `/tag/2026-12-26`, `/tag/2026-12-29`, `/tag/2026-12-31`, `/tag/2027-01-01`, `/tag/2026-12-24`
- **guide_stadtteil:** `/guides/restaurants-cafes/stadtteil/gerresheim`, `/guides/spielplaetze/stadtteil/stockum`, `/guides/spielplaetze/stadtteil/unterbilk`, `/guides/restaurants-cafes/stadtteil/grafenberg`, `/guides/spielplaetze/stadtteil/duesseltal`, `/guides/spielplaetze/stadtteil/hellerhof`, `/guides/restaurants-cafes/stadtteil/golzheim`, `/guides/spielplaetze/stadtteil/moersenbroich`, `/guides/kneipen-bars/stadtteil/friedrichstadt`, `/guides/restaurants-cafes/stadtteil/unterbilk`

## Lokale Messung (Produktions-Build gegen Live-Daten, nur lesend)

Lokaler Rechner, `next start` auf 127.0.0.1, nur `SUPABASE_URL`/`SUPABASE_KEY` aus `C:\Claude_DDD\web\.env.local` in
der Umgebung (F1). Dieselben Adressen wie oben, je zwei Abrufe, ohne Pause. Build 83 s (Commit 13a6be8, vorher scheiterte
er an `/wochenende` ohne Dienst-Schlüssel).

| Routen-Typ | 1. Abruf Median / Max (ms) | 2. Abruf Median / Max (ms) |
|---|---:|---:|
| event_nah | 114 / 428 | 67 / 99 |
| event_fern | 96 / 107 | 50 / 72 |
| orte | 100 / 222 | 61 / 85 |
| restaurant | 96 / 206 | 58 / 109 |
| kneipe | 94 / 146 | 51 / 75 |
| club | 90 / 142 | 52 / 59 |
| spielplatz | 88 / 163 | 58 / 81 |
| weihnachtsmarkt | 92 / 152 | 58 / 66 |
| reihe | 92 / 148 | 54 / 83 |
| kategorie | 57 / 92 | 56 / 80 |
| unterkategorie | 55 / 134 | 50 / 65 |
| stadtteil | 50 / 92 | 46 / 65 |
| tag | 60 / 95 | 58 / 68 |
| guide_stadtteil | 56 / 146 | 49 / 75 |
| Proxy event_unbekannt (404) | 40 / 82 | – |
| Proxy ort_unbekannt (404) | 82 / 250 | – |

**Einordnung:** Lokal rendert eine Detailseite in 50–115 ms, auf dem Server dauert derselbe warme Abruf 135–346 ms
(abzüglich ≈ 20 ms Netz): Der Server rechnet etwa dreimal langsamer. Die Proxy-Prüfung kostet lokal wie live ≈ 40 ms
(Event) bzw. ≈ 80 ms (Ort) bei kaltem Merker – sie hängt an Supabase, nicht am Server. Die Ursache der langen
Antwortzeiten ist damit das Rendern bei jedem Abruf auf dem langsamen Server; gespeicherte Seiten (18–33 ms live)
beseitigen genau diesen Teil. Keine Route der Gruppen 1–4 fällt aus dem Rahmen; E13 bleibt.
