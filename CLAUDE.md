# DiesDasDüsseldorf – Projekt CLAUDE.md

## Was dieses Projekt ist
DiesDasDüsseldorf ist ein vollautomatisiertes Event-Aggregations- und Publishing-System für Düsseldorf. Es sammelt täglich Events und Aktivitäten aus der Stadt, bereitet sie mit KI auf und veröffentlicht sie auf diesdas.events sowie als Posts auf Instagram (@dies.das.duesseldorf) und Facebook (facebook.com/dies.das.duesseldorf). Langfristig wird daraus eine App und ein täglicher Stadtguide.

## Aktueller Entwicklungsstand
- Scraper und API-Anbindungen für alle Datenquellen, KI-basierte Aufbereitung und Kategorisierung, Speicherung in Supabase
- Website diesdas.events (Next.js unter `web/`) mit Admin-Bereich admin.diesdas.events
- **Instagram/Facebook:** eigener Plan `docs/plan-social-2026-11-25.md` (freigegeben 26.11.2026). Die alte Phase-1-Idee (Canva-Templates, Pillow-Overlay, DALL-E, Captions im Scraper-Lauf, `pipeline/publisher.py`) ist verworfen; Caption-Generator und Publisher sind entfernt (Plan Schritt 1). Folien rendert die Website im Markenstil, gepostet wird über die Graph API (Feed, Karussell, Story, Reel), Feed-Posts erst nach Freigabe im Admin.

## Tech Stack
- **Sprache:** Python 3.11
- **Datenbank:** Supabase (PostgreSQL)
- **KI Text:** Claude API für Kategorisierung, Beschreibungen, Magazin und (künftig) Social-Captions
- **KI Bild:** nur für Magazin-Aufmacher (`docs/plan-magazin-aufmacher-2026-12-02.md`, `pipeline/magazin_bild.py`): xAI Grok Imagine (`XAI_API_KEY`), fester Stil je Rubrik, Schrift im Bild von Claude geprüft (sonst setzt die Website sie), fotorealistische Bilder werden verworfen, eigener Monatsdeckel 10 $ (Posten „bild“), Schalter `MAGAZIN_BILD_AKTIV`; eigenes Foto geht vor. Sonst keine automatische Bildgenerierung; feste KI-Symbolbilder unter `web/public/fallback/` (`docs/fallback-bilder.md`)
- **Scraping:** Playwright (für dynamische Seiten), httpx + BeautifulSoup (für statische Seiten)
- **Social-Grafiken und Reels:** Plan `docs/plan-social-2026-11-25.md` (Folien per `next/og` + `sharp` auf der Website, Reels per ffmpeg im GitHub-Job)
- **Scheduling:** APScheduler oder cron (täglich 06:00 Uhr)
- **Posting:** Instagram- und Facebook-Graph-API (direkt, kein Drittanbieter), siehe Social-Plan
- **Hosting:** Railway oder Render
- **Versionskontrolle:** GitHub

## Output-Sprache
Ausschließlich Deutsch. Alle generierten Texte, Captions, Beschreibungen und Logs auf Deutsch.

## Datenstruktur – Event-Objekt (Pflichtfelder)
```json
{
  "id": "uuid",
  "titel": "string",
  "datum": "ISO 8601 (YYYY-MM-DD)",
  "uhrzeit": "HH:MM oder null",
  "ort": "string (Venue-Name)",
  "adresse": "string oder null",
  "kategorie": "enum (siehe unten)",
  "beschreibung": "string oder leer – Text aus der Veranstalter-Quelle in eigenen Worten (pipeline/beschreibung_quellen.py, bis etwa 1200 Zeichen); nie aus dem Titel erfunden",
  "preis": "string oder null (z.B. 'kostenlos', 'ab 12€')",
  "quelle_name": "string (z.B. 'Rausgegangen')",
  "quelle_url": "string (Original-URL des Events)",
  "ticket_url": "string oder null – Ticket-Link, den das Haus selbst nennt (Anbieter oder eigener Shop, scraper/utils/ticket_link.py); quelle_url bleibt die Seite des Termins",
  "bild_url": "string oder null",
  "bild_generiert": "boolean (Altfeld aus der DALL-E-Idee, wird nicht mehr gesetzt)",
  "instagram_caption": "string oder null (Altfeld, wird seit Social-Plan Schritt 1 nicht mehr befüllt)",
  "instagram_location_id": "string oder null (Altfeld, ungenutzt)",
  "status": "enum: neu | aufbereitet | gepostet | fehler (aufbereitet/gepostet sind Altwerte; Social-Posts stehen künftig in social_posts)",
  "erstellt_am": "ISO 8601 timestamp",
  "gepostet_am": "ISO 8601 timestamp oder null"
}
```

## Kategorien (enum)
- `kultur` – Ausstellungen, Theater, Oper, Literatur, Film
- `musik` – Konzerte, DJ-Sets, Live-Musik, Clubbing
- `food` – Food Events, Märkte, Tastings, Restaurant-Events
- `sport` – Sportevents, Outdoor-Fitness, Laufen, Klettern
- `outdoor` – Natur, Parks, Spaziergänge, saisonale Aktivitäten
- `community` – Meetups, Networking, Workshops, Mitmachevents
- `nightlife` – Partys, Clubs, Late-Night-Events
- `family` – Kinder- und Familienevents
- `dating` – Speed Dating, Singles Events, Flirt-Abende
- `sonstiges` – Alles was nicht passt

---

## Datenquellen

### TIER 1 – Primärquellen (Pflicht, täglich)

#### Aggregatoren mit Scraping
| Name | URL | Methode |
|---|---|---|
| Rausgegangen | rausgegangen.de/duesseldorf | Playwright Scraper |
| visitduesseldorf.de | Eventseiten aus sitemap.xml (Toubiz-JSON, alle Kategorien außer Führungen/Schifffahrt) | httpx, gemeinsamer Zwischenspeicher mit dem Führungs-Scraper, höchstens 200 neue Seiten je Lauf |
| visitduesseldorf.de – Führungen | Event-Seiten aus sitemap.xml (JSON im Attribut data-tb-detail-event), Kategorie stadtfuehrung | httpx, Zwischenspeicher data/visitduesseldorf/ |
| Kulturportal Düsseldorf | kulturportal-duesseldorf.de | Playwright Scraper |
| meinestadt.de | veranstaltungen.meinestadt.de/duesseldorf | Playwright Scraper |
| eventfinder.de | eventfinder.de/veranstaltungen-duesseldorf | Playwright Scraper |
| PRINZ.de Düsseldorf | prinz.de/duesseldorf/events | HTML Scraper (täglich) |
| AllEvents.in | allevents.in/dusseldorf | HTML Scraper (täglich) |

#### APIs (kostenlos, strukturiert)
| Name | API-Docs | Auth |
|---|---|---|
| Stagedates | stagedates.com/sitemap-events.xml + JSON-LD der Eventseiten, nur Düsseldorf/Neuss/Ratingen, Zwischenspeicher data/stagedates/ | – (robots erlaubt alles) |
| Ticketmaster | developer.ticketmaster.com (Discovery API, je Monat bis 12 Monate, 25 km um Düsseldorf) | API Key (TICKETMASTER_API_KEY); Bilder nur mit TICKETMASTER_BILDER_OK=1 |
| Eventbrite | eventbrite.com/platform/api | OAuth Token |
| Meetup.com | meetup.com/api | API Key |
| Resident Advisor (RA) | ra.co/api (inoffiziell) | Scraping-Fallback |
| ~~Songkick~~ | songkick.com/developer | **Deaktiviert** (24.11.2026) – API nur noch gegen Lizenz, Nutzungsbedingungen verbieten Scraping |
| ~~Bandsintown~~ | bandsintown.com | **Deaktiviert** – Cloudflare blockiert jeden Zugriff |

---

### TIER 2 – Venue-eigene Kalender (direkte Scraper)

#### Musik & Nightlife
| Venue | URL |
|---|---|
| Stahlwerk Düsseldorf | stahlwerk-duesseldorf.de |
| Tonhalle Düsseldorf | tonhalle.de/programm |
| zakk | zakk.de/programm |
| Rudas Studios | rudas-studios.com (Tickets: stagedates.com, Fallback RA) |
| Kulturschlachthof R25 | kulturschlachthof.de |
| Salon des Amateurs | salonamateurs.de |
| Pitcher Rock HQ | pitcher29.com (WordPress-REST-API) |
| Jazz-Schmiede Düsseldorf | jazz-schmiede.de/veranstaltungen |

#### Große Venues / Arenen
| Venue | URL |
|---|---|
| d.live (Merkur Arena + PSD BANK DOME) | d-live.de/events |
| Mitsubishi Electric HALLE | mitsubishi-electric-halle.de |
| Capitol Theater Düsseldorf | capitol-theater.de/programm-tickets |

#### Kultur & Theater
| Institution | URL |
|---|---|
| Deutsche Oper am Rhein | operamrhein.de/spielplan |
| Düsseldorfer Schauspielhaus | dhaus.de/spielplan |
| FFT Düsseldorf | fft-duesseldorf.de/programm |
| Kunstpalast | kunstpalast.de/de/programm |
| Kunstsammlung NRW (K20/K21) | kunstsammlung.de/de/exhibitions + /de/calendar (Führungen, Workshops, Aktionen) |
| NRW-Forum | nrw-forum.de/veranstaltungen |
| Kunsthalle Düsseldorf | kunsthalle-duesseldorf.de |
| Filmmuseum / Black Box Kino | duesseldorf.de/filmmuseum |
| Stadtbüchereien Düsseldorf | duesseldorf.de/stadtbuechereien/veranstaltungen |
| Tanzhaus NRW | tanzhaus-nrw.de/calendar |
| Kom(m)ödchen | kommoedchen.de/spielplan |

#### Community & Business
| Institution | URL |
|---|---|
| STARTPLATZ Düsseldorf | startplatz.de/events |

#### Welle A (Quellen-Ausbau V1, 24.11.2026 – Module in scraper/tier2/, je Haus eine Zeile in main.py QUELLEN)
| Haus | Quelle / Methode |
|---|---|
| Theater an der Kö · Theater an der Luegallee · Savoy Theater · Roncalli's Apollo Varieté | Spielplan-HTML (Savoy: Liste über admin-ajax, robots erlaubt), Fenster 365 Tage |
| KaBARett FLiN | eingebetteter Spielplan von neanderticket.de (Crawl-delay 10), 365 Tage |
| Schloss Benrath · Theater am Schlachthof Neuss | Veranstaltungsliste HTML, 365 Tage |
| Theatermuseum (theater-museum.de) · Gerhart Hauptmann Haus · Goethe-Museum (Crawl-delay 10) · KIT (WP-REST) | HTML/REST, 120 Tage |
| Comedy Club Düsseldorf · Bilker Bunker/Schleuse Zwei · Tor 3 · Nachtresidenz · Ampere · Weltkunstzimmer | HTML/JSON im Quelltext, 120 Tage |
| Insel Hombroich (Tribe-API) · Stadt Ratingen Veranstaltungskalender (Crawl-delay 10) | 120 Tage |
| ~~Maxhaus~~ | nicht gebaut: Datum nur auf jeder Detailseite (siehe Plan Anhang C) |

#### Welle B (Quellen-Ausbau V2, 25.11.2026 – Module in scraper/tier2/)
| Haus | Quelle / Methode |
|---|---|
| Robert Schumann Hochschule · Filmwerkstatt Düsseldorf | Liste + Detailseiten (HTML), 120 Tage; RSH nennt Konzerte auch an fremden Orten (Tonhalle, Kirchen) |
| Haus der Universität | Veranstaltungskalender + Detailseiten, **Crawl-delay 10** (≈ 5 min je Lauf), 120 Tage |
| Sammlung Philara | Programmseite (Freitext-Daten), 120 Tage |
| Aquazoo Löbbecke Museum · Hetjens-Museum | JSON-API des städtischen CMS (`/api/events/list`), 120 Tage |
| Ratinger Hof | Programm des Betreibers concertteam.de (JSON + Detailseiten), 120 Tage |
| Boston Club | handgepflegte Veranstaltungsseite (HTML), 120 Tage |
| The Craft Studio | Wix-Buchungskalender per **Playwright** (Workshops → community), 120 Tage |
| Oberschlesisches Landesmuseum (Ratingen) | iCal-Export (Modern Events Calendar), 120 Tage |
| Rheinisches Landestheater Neuss | Spielplan monatsweise (HTML), 365 Tage |
| Globe Neuss (Shakespeare-Festival) | kulturamt-neuss.de, nur Mai/Juni (sonst „saisonal“), 365 Tage |
| LVR-Industriemuseum Cromford (Ratingen) | Kalender-JSON (`/industriemuseum/.elasticsearch`, Standort 86), 120 Tage |
| Bürgerhäuser Düsseldorf (Reisholz, Bilk, Salzmannbau, Kulturhaus Süd/Garath) · Comedy für Freunde · Heine Haus Literaturhaus | Welle C (25.11.2026): städtische Programmseiten (3 Vorlagen), JSON-LD + Liste, Startseite HTML; 120 Tage |
| nicht gebaut | Schwanenhöfe, Kloster Flingern, KLUB KULB, Gare du Neuss (keine Termine); Marionetten-Theater (Zertifikat); Komödie (keine gültige Website); The Vinyl Room (nur Livestream); Eigenlob Keramik (nur offene Kurse); Stadthalle/Zeughaus Neuss (robots sperrt alles) |

Bausteine: scraper/utils/jsonld_events.py (JSON-LD), wp_tribe.py (The Events Calendar), ical.py (.ics).

---

### TIER 3 – Nischen & Spezialquellen (wöchentlich)

| Quelle | Typ | Methode |
|---|---|---|
| Parkrun Düsseldorf (Volksgarten) | Sport, jeden Sa. 9 Uhr | Statischer Eintrag |
| Sport im Park Düsseldorf | Outdoor-Fitness, kostenlos (Mai–Okt.) | ssbduesseldorf.de Scraper (duesseldorf.de sperrt Bots per robots.txt) |
| Fortuna Düsseldorf | Fußball Heimspiele | fortuna-duesseldorf.de |
| DEG (Eishockey) | Heimspiele | deg-hockey.de |
| Messe Düsseldorf | Leitmessen | messe-duesseldorf.de/events |
| EKŌ-Haus der Japanischen Kultur | Japanische Kulturevents (Ersatz für das nicht mehr erreichbare Japan Center) | eko-haus.de (Scraper: tier3/japan_center.py) |
| Classic Remise | Oldtimer + Kulturevents | classic-remise.de |
| Stadtstrand Düsseldorf | Sommer am Rheinufer, im Winter Indoor-Location KLONKK | stadtstrand-duesseldorf.de/events |
| ~~Spontacts Düsseldorf~~ | Freizeitaktivitäten | **Deaktiviert** – nur noch nach Login sichtbar |
| IHK Düsseldorf | Business-Events | duesseldorf.ihk.de/veranstaltungen |
| StartupDorf (Meetup) | Startup-Community | meetup.com/startupdorf |
| Street Food Thursday | Food-Event, 1. Do. im Monat, März–Okt. | streetfood-duesseldorf.de/termine + berechneter Fallback |
| Auf ins Viertel | Kulinarische Stadtführungen (nur Düsseldorfer Touren) | bookingkit-Kalender (JSON-LD), Baustein scraper/utils/bookingkit.py |

---

### TIER 4 – Social & Community (wöchentlich manuell prüfen)
- Instagram Hashtags: #düsseldorf #düsseldorftoday #dusevents #diesunddas
- Facebook Events Düsseldorf (via Apify wenn nötig)
- Google Events SERP (Suche: "Events Düsseldorf [Datum]")

---

## Projektstruktur
```
diesdasduesseldorf/
│
├── CLAUDE.md                        ← Diese Datei
│
├── agents/
│   ├── architect/CLAUDE.md
│   ├── developer/CLAUDE.md
│   ├── qa/CLAUDE.md
│   ├── refactor/CLAUDE.md
│   └── orchestrator/CLAUDE.md
│
├── scraper/
│   ├── tier1/                       ← Täglich laufende Scraper
│   ├── tier2/                       ← Venue-eigene Scraper
│   └── tier3/                       ← Nischen-Quellen
│
├── pipeline/
│   ├── deduplication.py             ← Duplikate entfernen
│   └── categorizer.py               ← KI-Kategorisierung (Social-Job kommt laut docs/plan-social-2026-11-25.md)
│
├── database/
│   ├── schema.sql                   ← Supabase Tabellenstruktur
│   └── client.py                    ← Supabase-Verbindung
│
├── tests/                           ← QA Agent legt Tests hier ab
│
├── logs/                            ← Tägliche Run-Logs
│
├── config.py                        ← Konfiguration (keine Secrets!)
├── .env.example                     ← Vorlage für Umgebungsvariablen
├── requirements.txt
└── main.py                          ← Einstiegspunkt, startet Pipeline
```

---

## Globale Regeln für alle Agents

### Supabase-CLI (nur über den Wrapper)
- DDA = Supabase-Projekt `dqckcszxoyaxiwwcgxxk` (eu-central-1), im selben Konto wie Ein.Blick.
- Die CLI läuft **ausschließlich** über `tools/supabase-cli` (dort `npm run sb -- <Argumente>`,
  `npm run db:list`, `npm run db:push`, `npm run db:push:dry`; Einrichtung einmalig `npm ci`).
  Der Wrapper liest ein eigenes Token aus `secrets/supabase.env` (gitignored, Vorlage
  `secrets/supabase.env.example`) und gibt es nur an den CLI-Prozess weiter.
- **Nie** nacktes `npx supabase …` (lädt ggf. ungepinnt v3) und **nie** `supabase login` für dieses
  Projekt – der Login gilt für den ganzen Windows-Benutzer und hat am 05.11.2026 Ein.Blick ausgesperrt.
- Die CLI-Version ist in `tools/supabase-cli/package.json` gepinnt (2.117.0). Keine `package.json`/
  kein Lockfile im Projekt-Hauptordner anlegen: Next.js (web/) würde sonst den Projekt-Stamm falsch erkennen.
- SQL-Änderungen führt weiterhin der Auftraggeber im Supabase-SQL-Editor aus (database/*.sql);
  `db push` gilt nur für Migrationen in `supabase/migrations/`, die es bisher nicht gibt.

### Code-Qualität
- Alle Kommentare und Docstrings auf **Deutsch**
- Alle Log-Ausgaben auf **Deutsch**
- Fehlerbehandlung bei JEDER externen Anfrage (try/except)
- Niemals Secrets oder API Keys im Code – immer über `.env`
- Keine Bibliotheken ohne explizite Rückfrage installieren

### Scraping-Regeln
- Rate Limiting: mindestens 2 Sekunden zwischen Requests
- User-Agent setzen (realistischer Browser-String)
- Bei HTTP 429 (Too Many Requests): exponentielles Backoff
- Robots.txt respektieren – bei Unklarheit den Architect fragen

### Daten-Regeln
- Pflichtfelder müssen immer befüllt sein (kein None bei titel, datum, ort, kategorie)
- Datum immer als ISO 8601 speichern
- Duplikate anhand von titel + datum + ort erkennen
- Events die älter als heute sind werden nicht gespeichert

### Output-Regeln

#### Instagram & Facebook (Captions, Bilder, Reels)
Verbindlich ist `docs/plan-social-2026-11-25.md`. Kurz:
- Captions: du, locker, kein Clickbait, IG ohne Links („Link in Bio“ → diesdas.events/links), FB mit Links auf die Event-Seiten; Hashtags nur aus fester Liste; `@`-Erwähnungen nur aus `orte.instagram`
- Bilder: eigene Folien im Markenstil; Veranstalterfotos nur mit schriftlicher Erlaubnis je Bild-Host; Sperrliste (Ticketmaster, Eventim, Rausgegangen, Aggregatoren, Google); KI-Symbolbilder sichtbar kennzeichnen
- Feed, Karussell und Reel nur nach Freigabe im Admin; Stories automatisch mit Notaus

### Kommunikation
- Bei Unklarheiten **immer fragen**, nie raten
- Nach jedem abgeschlossenen Task kurze Zusammenfassung ausgeben
- Fehler vollständig mit Ursache und Lösungsvorschlag dokumentieren
