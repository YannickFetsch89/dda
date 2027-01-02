# DiesDasDüsseldorf – Projekt CLAUDE.md

## Was dieses Projekt ist
DiesDasDüsseldorf ist ein vollautomatisiertes Event-Aggregations- und Publishing-System für Düsseldorf. Es sammelt täglich Events und Aktivitäten aus der Stadt, bereitet sie mit KI auf und veröffentlicht sie auf diesdas.events sowie als Posts auf Instagram (@dies.das.duesseldorf) und Facebook (facebook.com/dies.das.duesseldorf). Langfristig wird daraus eine App und ein täglicher Stadtguide.

## Was live ist (Überblick)
- Scraper und API-Anbindungen (82 Quellen in `main.py` → `QUELLEN`), KI-Kategorisierung und -Beschreibungen, Speicherung in Supabase
- Website diesdas.events (Next.js 16 unter `web/`) mit Guides (Spielplätze, Restaurants & Cafés, Kneipen & Bars, Clubs,
  Weihnachtsmärkte), Ortsseiten, Magazin, Nutzerkonten („Mein dies.das“), Newsletter, Geburtstagsmail und Admin-Bereich
  admin.diesdas.events (`web/app/admin`; das frühere Streamlit-Dashboard gibt es nicht mehr)
- **Instagram/Facebook:** eigener Plan `docs/plan-social-2026-11-25.md` (freigegeben 26.11.2026). Die alte Phase-1-Idee (Canva-Templates, Pillow-Overlay, DALL-E, Captions im Scraper-Lauf, `pipeline/publisher.py`) ist verworfen; Caption-Generator und Publisher sind entfernt (Plan Schritt 1). Folien rendert die Website im Markenstil, gepostet wird über die Graph API (Feed, Karussell, Story, Reel), Feed-Posts erst nach Freigabe im Admin.
- **App:** Capacitor-Hülle um die Live-Website in `app/` (Plan `docs/plan-app-2026-11-25.md`)
- Was gerade offen ist: Abschnitt **„Aktueller Stand“** am Ende dieser Datei und `docs/handoff/`.

## Tech Stack
- **Sprache:** Python 3.11 (lokal wie in den GitHub-Jobs; keine Syntax, die erst ab 3.12 geht, z. B. gleiche Anführungszeichen in verschachtelten f-Strings) · TypeScript/Next.js 16 in `web/` (Node 22)
- **Datenbank:** Supabase (PostgreSQL)
- **KI Text:** Claude API für Kategorisierung, Beschreibungen, Magazin und (künftig) Social-Captions
- **KI Bild:** nur für Magazin-Aufmacher (`docs/plan-magazin-aufmacher-2026-12-02.md`, `pipeline/magazin_bild.py`): xAI Grok Imagine (GitHub-Secret `X_API_KEY_MAGAZIN`, im Job `XAI_API_KEY`), fester Stil je Rubrik, Schrift im Bild von Claude geprüft (sonst setzt die Website sie), fotorealistische Bilder werden verworfen, eigener Monatsdeckel 10 $ (Posten „bild“), Schalter `MAGAZIN_BILD_AKTIV`; eigenes Foto geht vor. Sonst keine automatische Bildgenerierung; feste KI-Symbolbilder unter `web/public/fallback/` (`docs/fallback-bilder.md`)
- **Scraping:** Playwright (für dynamische Seiten), httpx + BeautifulSoup (für statische Seiten)
- **Social-Grafiken und Reels:** Plan `docs/plan-social-2026-11-25.md` (Folien per `next/og` + `sharp` auf der Website, Reels per ffmpeg im GitHub-Job)
- **Scheduling:** GitHub Actions (`.github/workflows/`): Scraper täglich 05:00 UTC (lässt nur jeden 3. Tag durch), Magazin, Social, Newsletter-Bestätigung, Meldungs-Mail, Geburtstagsmail, Website-Wächter; Social-Takt zusätzlich über pg_cron in Supabase. Weil GitHub geplante Läufe oft auslässt, prüft Supabase die Website alle 5 Minuten selbst und stößt den Wächter bei Ausfall per `workflow_dispatch` an (pg_cron + pg_net, `database/waechter_anstoss_2026-12-11.sql`, Plan `docs/plan-server-ausfallsicherheit-2026-12-11.md`)
- **Posting:** Instagram- und Facebook-Graph-API (direkt, kein Drittanbieter), siehe Social-Plan
- **Hosting:** Timme Hosting Managed VServer (Website per `next start` auf 127.0.0.1:3847 hinter nginx, kein root, Python über `uv`); Deploy per `.github/workflows/deploy.yml` über SSH
- **Versionskontrolle:** GitHub, Repo `YannickFetsch89/dda` (öffentlich), Hauptbranch `claude/setup-project-structure-5QNOf`. **Jeder Push auf diesen Branch ist ein Live-Deploy.**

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
| visitduesseldorf.de | Eventseiten aus sitemap.xml (Toubiz-JSON, alle Kategorien außer Führungen/Schifffahrt) | httpx, gemeinsamer Zwischenspeicher mit dem Führungs-Scraper, höchstens 400 neue Seiten je Lauf |
| visitduesseldorf.de – Führungen | Event-Seiten aus sitemap.xml (JSON im Attribut data-tb-detail-event), Kategorie stadtfuehrung | httpx, Zwischenspeicher data/visitduesseldorf/ |
| Kulturportal Düsseldorf | kulturportal-duesseldorf.de | Playwright Scraper |
| ~~meinestadt.de~~ | veranstaltungen.meinestadt.de/duesseldorf | **Deaktiviert** – Akamai-WAF blockiert (HTTP 403) |
| ~~eventfinder.de~~ | eventfinder.de/veranstaltungen-duesseldorf | **Deaktiviert** – keine zuverlässige Datenquelle |
| PRINZ.de Düsseldorf | prinz.de/duesseldorf/events | HTML Scraper (täglich) |
| AllEvents.in | allevents.in/dusseldorf | HTML Scraper (täglich) |

#### APIs (kostenlos, strukturiert)
| Name | API-Docs | Auth |
|---|---|---|
| Stagedates | stagedates.com/sitemap-events.xml + JSON-LD der Eventseiten, nur Düsseldorf/Neuss/Ratingen, Zwischenspeicher data/stagedates/ | – (robots erlaubt alles) |
| Ticketmaster | developer.ticketmaster.com (Discovery API, je Monat bis 12 Monate, 25 km um Düsseldorf) | API Key (TICKETMASTER_API_KEY); Bilder nur mit TICKETMASTER_BILDER_OK=1 |
| ~~Eventbrite~~ | eventbrite.com/platform/api | **Deaktiviert** – API v3 abgeschaltet, Website mit Bot-Schutz |
| Meetup.com | meetup.com/api | API Key; liefert seit Ende Nov. 403 auf der internen Schnittstelle – Abschalten im Admin steht aus (Plan Quellen-Ausbau, Warnungen) |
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
| Kunstpalast | kunstpalast.de/de/programm – seit Ende Nov. 403 (Cloudflare); Abschalten im Admin steht aus |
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
dda/
├── CLAUDE.md                ← Diese Datei (Regeln + „Aktueller Stand“ am Ende)
├── HANDOVER.md              ← Kurzer Einstieg für neue Sitzungen, verweist hierher und auf docs/handoff/
├── main.py                  ← Täglicher Lauf: Quellen (QUELLEN), Dubletten, Kategorisierung, Beschreibungen, Scores
├── config.py                ← Konfiguration (keine Secrets!)
├── requirements.txt         ← Python-Pakete (fest gepinnt)
├── .env.example             ← Vorlage für die lokale .env (Python)
├── agents/                  ← Rollen-Anweisungen (architect, developer, qa, refactor, orchestrator)
├── scraper/
│   ├── tier1/ tier2/ tier3/ ← Event-Quellen (Aggregatoren/APIs, Häuser, Nischen)
│   ├── utils/               ← Bausteine (JSON-LD, Tribe, iCal, bookingkit, Ticket-Links)
│   ├── orte/                ← Orte-Guide: Kandidaten, Profile, Bilder, Texte (lokale Werkzeuge)
│   ├── spielplaetze/        ← Spielplatz-Guide: Import, Abgleich, Score
│   └── weihnachtsmaerkte/   ← Weihnachtsmarkt-Guide: Toubiz lesen, Import, Bilder
├── pipeline/                ← Kategorisierung, Dubletten, Stadtteile, Magazin, Social, Mails, Lauf-Report/-Warnungen
├── database/                ← SQL-Dateien (führt der Auftraggeber im Supabase-SQL-Editor aus) + client.py
├── data/                    ← Pflege-CSVs (eingecheckt) und lokale Zwischenspeicher (gitignored)
├── web/                     ← Next.js-Website inkl. Admin (web/app/admin) und API-Routen (web/app/api)
├── app/                     ← Capacitor-App (iOS/Android, fastlane)
├── tools/                   ← supabase-cli-Wrapper, meta_pruefen.py, logo_svg.py
├── secrets/                 ← nur *.env.example eingecheckt; echte *.env sind gitignored
├── tests/                   ← Python-Tests (unittest)
├── docs/                    ← Pläne (plan-*.md), Konzepte, Prüfberichte, Anleitungen, docs/handoff/ je Bereich
└── .github/workflows/       ← Deploy und alle geplanten Jobs
```

## Befehle (lokal, Windows/PowerShell, im Projektordner)
- Python-Umgebung: `.\.venv\Scripts\Activate.ps1` (Python 3.11; neu anlegen: `py -3.11 -m venv .venv`, dann
  `pip install -r requirements.txt` und `python -m playwright install chromium`)
- Python-Tests: `.\.venv\Scripts\python.exe -m unittest discover -s tests`
- Täglicher Lauf lokal (schreibt in die Live-DB, nur bewusst): `python main.py`
- Website: `cd web; npm ci` (einmalig), `npm run dev` (lokal), `npm test` (vitest), `npm run lint`, `npm run build`
- Supabase-CLI nur über den Wrapper: `cd tools/supabase-cli; npm ci; npm run sb -- <Argumente>` (siehe unten)
- Einzelne Quelle auf GitHub testen: Workflow „Quelle testen“ (`quelle-testen.yml`) von Hand starten
- Lokale Schlüssel: `.env` (Python), `web/.env.local` (Website), `secrets/supabase.env`, `secrets/meta.env` – Vorlagen
  liegen daneben als `*.example`. Die echten Werte stehen auch als GitHub-Secrets; diese lassen sich nicht auslesen.

## Arbeitsweise und Konventionen
- **Plan zuerst:** Jedes größere Vorhaben bekommt `docs/plan-<thema>-<datum>.md` mit Entscheidungen (E…/F…/Q…), Schritten,
  Abnahme und Historie. Gebaut wird erst nach Freigabe durch den Auftraggeber, Schritt für Schritt; Pläne werden nicht still geändert.
- **Prüfung durch Cursor:** Pläne und Umsetzungen gehen vor dem Livegang in eine Cursor-Prüfung (Prompt im Plan-Anhang,
  Bericht als `docs/cursor-pruefung-*.md`); Befunde werden eingearbeitet und im Plan vermerkt.
- **SQL:** Der Auftraggeber führt `database/*.sql` im Supabase-SQL-Editor aus (Projekt `dqckcszxoyaxiwwcgxxk`, nicht
  Ein.Blick!). SQL-Dateien sind wiederholbar und enden mit einem Kontrollblock („ok“-Zeilen).
- **Schalter:** Neue Funktionen kommen hinter Schalter (GitHub-Variablen wie `MAGAZIN_AKTIV`, `SOCIAL_AKTIV`, Konstanten in
  `web/lib/schalter.ts`, Einstellungen in Supabase).
- **Push = Deploy:** Auf den Hauptbranch nur nach Rückfrage pushen. Jeder Bereich (Magazin, App, Spielplatz-Guide, Scraper,
  Orte-Guide, Social) arbeitet in einer eigenen Claude-Sitzung auf einem eigenen Branch; gemergt wird erst nach Freigabe.
- **Sitzungsende:** Abschnitt „Aktueller Stand“ unten und die betroffene `docs/handoff/<bereich>.md` aktualisieren.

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
- Captions: du, locker, kein Clickbait, IG ohne Links („Link in Bio“ → diesdas.events/links), FB mit Links auf die Event-Seiten; Hashtags nur aus fester Liste; `@`-Erwähnungen, Markierungen im Bild und Collabs nach `docs/plan-social-erwaehnungen-2026-12-18.md` (Handles aus `orte.instagram` oder von Hand im Admin, Collabs nur von Hand)
- Bilder: eigene Folien im Markenstil; Veranstalterfotos nur mit schriftlicher Erlaubnis je Bild-Host; Sperrliste (Ticketmaster, Eventim, Rausgegangen, Aggregatoren, Google); KI-Symbolbilder sichtbar kennzeichnen
- Feed, Karussell und Reel nur nach Freigabe im Admin; Stories automatisch mit Notaus

### Kommunikation
- Bei Unklarheiten **immer fragen**, nie raten
- Nach jedem abgeschlossenen Task kurze Zusammenfassung ausgeben
- Fehler vollständig mit Ursache und Lösungsvorschlag dokumentieren

---

## Aktueller Stand (am Ende jeder Sitzung aktualisieren)

**Stand 08.12.2026** – nach dem Neuaufsetzen des Rechners (lokale Daten verloren, Code vollständig aus GitHub).

- **Lokale Umgebung neu eingerichtet:** Python 3.11 + `.venv`, Node 22, Playwright-Chromium. Tests grün (Python 1.085,
  Web 967). Lokale `.env`-Dateien sind aus den Vorlagen angelegt, echte Werte trägt der Auftraggeber selbst ein.
- **Verloren mit der alten Platte:** lokale Zwischenspeicher in `data/` (werden bei Bedarf neu erzeugt) und die Daten der
  lokalen Spielplatz-Pflegeseite (siehe `docs/handoff/spielplatz-guide.md`).
- **08.12.:** Kategorisierung dauerhaft 600 Events je Lauf (`KATEGORIEN_LIMIT`, Commit 3e03613); Social-Aufräum-SQL 2a
  und Löschen der Test-Posts durch den Auftraggeber ausgeführt; `story_auto` bleibt aus; Anwalt hat keine Bedenken zum
  Social-Vorhaben geäußert.
- **15.12.: Deploy ohne Fehlerlücke live und abgenommen** (Plan `docs/plan-deploy-ohne-luecke-2026-12-12.md`): Der Deploy
  baut abwechselnd nach `web/.next-a`/`.next-b` neben der laufenden Website (aktiver Ordner in `~/bin/next-ordner`),
  schaltet erst nach erfolgreichem Build um und fällt zurück, wenn die neue Version nicht antwortet; `npm ci` nur bei
  geändertem Lockfile/Node. Ausfall je Deploy ≈ 2–3 s statt ≈ 1 min. Lokal ändert sich nichts (`.next`). Trockenläufe:
  `web/deploy/ordnerwahl-trockenlauf.sh`, `web/deploy/deploy-trockenlauf.sh`.
- **15.12.: Reisefilter live** (Plan `docs/plan-reise-filter-2026-12-15.md`, Cursor-Prüfung und Nachprüfung „pushfähig:
  ja“): Reisen mit Düsseldorfer Firmenadresse (z. B. „Uniflucht“ über AllEvents.in) fliegen über Regel 6 im
  Gebietsfilter und eine KI-Frage in der Kategorisierung raus; 19 Reisen im Bestand von Hand ausgeblendet. Notaus
  `REISE_FILTER_AUS` / `REISE_KI_AUS`. Beim nächsten Scraper-Lauf die Warnzeilen „Reiseangebot erkannt (KI)“ ansehen.
- **15.12.: Bildausschnitt für Event-Bilder** (`events.bild_fokus`: links/rechts/oben/unten, SQL
  `database/event_bild_fokus_2026-12-15.sql` ausgeführt, Cursor `docs/cursor-pruefung-event-bild-fokus-2026-12-15.md`):
  im Admin unter Events → Bearbeiten pflegbar, wirkt auf Website-Karten (nicht auf Social-Folien). Anlass: neue Plakate
  des Capitol Theaters (4 Konzerte 21./22.01.2027) per Mail des Veranstalters, Friends of Floyd mit Fokus rechts.
- **13.12.: Sitemap aufgeteilt** (Plan `docs/plan-sitemap-indexierung-2026-12-11.md`, Schalter `SITEMAP_AUFGETEILT`
  an): `/sitemap.xml` ist ein Index auf zehn Teil-Sitemaps `/sitemaps/<gruppe>.xml`, 3.350 statt 6.954 Adressen (Events
  nur Tag 0–60 mit Serienregel, Ausblick eigene Gruppe); `/ausblick` rendert die Liste nur einmal (Filter im Browser).
  Schalter und alte Sitemap am 01.01.2027 entfernt.
- **23.12.: Crawl-Geschwindigkeit Etappe A live** (Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md`, Handoff
  `docs/handoff/crawl-geschwindigkeit.md`, Cursor-Nachprüfung 3 „pushfähig: ja“): Event-Seiten werden gespeichert (erster
  Abruf ≈ 0,4–0,6 s, danach 20–90 ms von außen); eigener Seiten-Speicher `web/cache-speicher.cjs`; Admin verwirft nur
  betroffene Seiten; Pool nach Lesefehler nur ≈ 1 min (vorher 10 min „Event nicht gefunden“ nach Deploys);
  Beispieldaten-Hinweis entfernt. Kein Schalter, Rückweg = Commit zurücknehmen + Deploy. Cursor-Live-Prüfung 29.12. „verlässlich: ja“.
  **29.12.: Etappe A3 live** (Plan Abschnitt 10, Cursor „pushfähig: ja“): Pool-Abfrage wiederholt bei Zeitüberschreitung
  der Datenbank (anon 3 s) einmal nach 1 s (Schalter `POOL_ZWEITER_VERSUCH`), Uhrzeit in den Pool-Zeilen, Diagnose zählt
  je Start. Anlass: Beispieldaten/500 und ein abgebrochener Build durch „statement timeout“. Abnahme in einigen Tagen.
  **29.12.: Etappe A2 live** (Plan Abschnitt 9, Cursor-Nachprüfung „pushfähig: ja“): Seiten-Speicher räumt sich alle
  6 h selbst auf (noindex, 7 Tage nicht erneuert, abgelaufen; Schalter `AUFRAEUMEN_AKTIV` in `web/cache-speicher.cjs`),
  der Deploy leert den inaktiven Ordner. Anlass: Ordner war in 6 Tagen auf 3,5 GB gewachsen.
  **01.01.2027: Etappe A4 live** (Plan Abschnitte 11/12): Ursache der Pool-Zeitüberschreitungen war das ODER
  „datum ≥ heute oder datum_bis ≥ heute“ – jede Seite las die ganze Vergangenheit. Index `events_datum_bis_idx`
  (SQL ausgeführt) und Pool/`kommendeJeOrt` geteilt in laufend + kommend (Schalter `POOL_GETEILT` in `web/lib/daten.ts`,
  Cursor „pushfähig: ja“): ≈ 55 ms je Seite statt bis 1,1 s. Abnahme nach einigen Tagen Diagnose.
  01.01.: Admin-Teil der Abnahme bestanden (Magazin-Probe bei der nächsten echten Korrektur), Aufräumen läuft, Ziel
  150 ms gilt als Serverzeit (erfüllt). Offen: Neustart-Probe (beim nächsten Neustart ohne Deploy), Etappen B und C.
- **19.12.: Highlights im Ausblick live, Schalter `HIGHLIGHTS_AKTIV` an** (Plan `docs/plan-ausblick-highlights-2026-12-18.md`,
  Handoff `docs/handoff/ausblick-highlights.md`, Cursor `docs/cursor-pruefung-ausblick-highlights-2026-12-19.md`
  „pushfähig: ja“): SQL, Nachlauf Bekanntheit, Frankreichfest-SQL erledigt, Sätze der Datenschutzerklärung vom Anwalt
  genehmigt; Abnahme durch den Auftraggeber auf der Live-Seite. Rückweg: Schalter aus + Deploy. Offen: Schritt 5b (Kalender).
  **22.12.: Ausblick zweigeteilt live** (Plan 7b, Cursor „pushfähig: ja“): Sprungleiste, Highlights immer offen auf
  dunkler Bühne, darunter „Alle großen Events, Monat für Monat“ mit Filter; Titel „Ausblick & Highlights: …“.
  **23.12.: Feinschliff live** (U9/U10, Cursor „pushfähig: ja“): Kopf hellgrau, Filter der Liste mit Mehrfachauswahl
  für Kategorien und Monate (`?kategorie=a,b&monat=JJJJ-MM,…`).
- **22.12.: Reihen-Seiten mit vollständiger EventSeries live** (Search Console „Ereignisse“: 369 ungültig, „location“/
  „startDate“ fehlte; Cursor `docs/cursor-pruefung-reihen-jsonld-2026-12-22.md` „pushfähig: ja“): Beginn, Ende und Ort
  aus den stattfindenden kommenden Terminen, ohne solche keine EventSeries; `addressLocality` aus der Adresse (Neuss,
  Ratingen …) auch auf Eventseiten. **23.12.:** `superEvent` der Eventseiten nur noch als `@id`-Verweis auf die Reihe
  (Befund 4, Cursor „pushfähig: ja“). **23.12. Nachtrag:** Validierung abgelehnt – Ursache waren Knoten ohne `@type`
  unter `subEvent`/`superEvent` (Google prüft sie als Events, auch reine `@id`-Verweise; Rich-Results-Test). Korrektur:
  `subEvent` entfällt, `superEvent` wieder mit `@type: EventSeries` + `@id` (Prüfbericht, Nachtrag). Danach Validierung
  neu starten; Befund 3 (empfohlene Felder, nur Warnungen) später.
- **29.12.: Search-Console-Befunde** (Analyse `docs/analyse-search-console-2026-12-23.md`, Plan
  `docs/plan-search-console-befunde-2026-12-29.md` freigegeben): Schritt 2 gebaut – Seitentitel der Eventseiten
  „Titel · Datum · Ort“ (`web/lib/event-titel.ts`, Schalter `TITEL_VORLAGE_NEU`, Open Graph behält den kurzen Titel,
  Cursor `docs/cursor-pruefung-event-titel-2026-12-29.md` „pushfähig: ja“), live 29.12. Schritt 1 (unsichtbare Zeichen,
  Scraper-Fork) live und abgenommen. Schritt 3 live: /heute, /morgen, /wochenende mit Datum im Seitentitel, Unterzeile
  „… Events in Düsseldorf“, Höhepunkte und Filter-Links (Cursor `docs/cursor-pruefung-tagesseiten-2026-12-29.md`).
  Schritt 4 live: Vergangene Eventseiten führen zum nächsten Termin der Reihe oder am selben Ort (Cursor
  `docs/cursor-pruefung-abgelaufen-naechster-2026-12-29.md`). 01.01.: Schritt 7 live – `/ausblick` 1,46 MB → 804 KB bei
  gleichem Aussehen (Karten als Daten, Kategoriefarben als Klasse `kat-<slug>`; Cursor
  `docs/cursor-pruefung-ausblick-schlank-2027-01-01.md`). Schritt 5 entfällt (Guide-Seiten zeigen schon „Nächste Events hier“). 01.01.: Schritt 6 live – Sammelabschnitte für Touren auf `/kategorie/stadtfuehrung` mit Rückverweis von den Eventseiten (Teilplan `docs/plan-sammelabschnitte-2027-01-01.md`, Schalter `SAMMELABSCHNITTE_AKTIV`). Offen: Wiederholung der Analyse am 10.01.2027 (Schritt 8). Etappe B des Crawl-Plans nicht in
  denselben Tagen live nehmen (Plan E1).
- **01.01.2027: Dauerangebote live** (Plan `docs/plan-dauerangebote-2027-01-01.md`, Cursor „pushfähig: ja“): jederzeit
  machbare Rausgegangen-Touren (Smartphone-Stadtführungen, Escape the City …) als eine Zeile „jederzeit · Ende offen“
  statt täglicher 00:00-Kopien; nicht in Tageslisten und Empfehlungen, auf Kategorieseiten im Block „Jederzeit
  machbar“. Aufräum-SQL ausgeführt (16 Touren, 365 Kopien → 301). Ortsseiten der Häuser: oben „Ausstellungen“ mit Pille
  „Läuft gerade“/„Eröffnet bald“, darunter „Nächste Events“ (Häuser-Plan 2 D13). Offen: Lauf am 03.01. auswerten.
- **Bereiche und offene Punkte:** je Bereich in `docs/handoff/` (magazin, app, spielplatz-guide, scraper, orte-guide, social,
  ausblick-highlights).
- **Termine:** GitHub-Token `github_waechter_token` (Supabase Vault, Wächter-Anstoß) läuft am 12.12.2027 ab – bis
  28.11.2027 erneuern (Befehl im Kopf von `database/waechter_anstoss_2026-12-11.sql`); Node 22 im Home des Servers
  (`deploy.yml`, `NODE_VERSION` + `NODE_SHA256`): vierteljährlich auf Sicherheitsversionen prüfen, Supportende Node 22
  am 30.04.2027 → Umstieg auf Node 24 im März 2027 planen; Weihnachtsmärkte – Schalter `WEIHNACHTSMAERKTE_VERLINKT` seit 02.01.2027 aus, zur nächsten Saison wieder an (`web/lib/schalter.ts`, dazu Zeile in `public/llms.txt`);
  Magazin – Silvester-Beitrag Anfang Januar 2027 auf feste Adresse `silvester-in-duesseldorf` umstellen (Plan Redaktion Anhang I);
  Spielplatz-Guide Schritt 10 (Suchanfragen auswerten) später; Sitemap: alter Code und Schalter `SITEMAP_AUFGETEILT`
  am 01.01.2027 entfernt (`/sitemap.xml` ist nur noch der Index), am 10.01.2027 Indexierung je
  Teil-Sitemap in der Search Console notieren und `EVENTS_NAH_TAGE` (60) prüfen (Plan Schritt 7, Abschnitt 8).
- **Bewusst nicht gemacht:** Toubiz-Abgleich der Weihnachtsmärkte (eigene, geprüfte Daten gehen vor);
  Spielplatz-Typ-Illustrationen (dauerhaft verworfen).
- **Offene Grundsatzfrage:** Repo öffentlich → privat? Kosten der Actions-Minuten privat ≈ 2.900 min/Monat (davon ~2.200
  Scraper), also knapp über dem Freikontingent. Später entscheiden.
