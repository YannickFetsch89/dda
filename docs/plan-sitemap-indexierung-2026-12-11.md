# Plan: Sitemap aufteilen und auf die dauerhaften Seiten ausrichten (schnelleres Indexieren)

**Stand:** 12.12.2026 · **Status:** Plan fertig, alle Entscheidungen getroffen (12.12.2026), SQL ausgeführt (Kontrolle 8/8 ok), Cursor-Prüfung
„umsetzungsreif: ja“ (`docs/cursor-pruefung-sitemap-plan-2026-12-11.md`, Befunde eingearbeitet, Anhang B) – wartet auf
Schritte 1–6a gebaut (12.12.2026, Branch, nicht gepusht), Cursor-Prüfung des Codes eingearbeitet, Nachprüfung 13.12.: „deployreif: ja“ –
**live, Schalter an seit 13.12.2026** (Schritt 7 Punkt 1–4 erledigt) – offen: Search Console (Abschnitt 8,
Auftraggeber), Aufräumen gebaut 01.01.2027, Cursor „pushfähig: ja“ 02.01.2027 (Push offen), Kontrolle am 10.01.2027 ·
Sitzung „Sitemap-Indexierung“, Branch `claude/sitemap-indexierung-5db25a`

## 1. Anlass

Die Search Console meldet Magazin-Beiträge und den Weihnachtsmarkt-Guide als **„Gefunden – zurzeit nicht indexiert“**:
Google kennt die Adressen, hat sie aber noch nie abgerufen. Technisch ist an den Seiten nichts falsch (robots.txt erlaubt,
kein noindex, Canonical stimmt, HTTP 200, schnell). Eingereicht sind:

| Eingereicht | Stand in der Search Console |
|---|---|
| `https://www.diesdas.events/sitemap.xml` | wird gelesen, 7.002 Seiten (leitet per 301 auf die Fassung ohne www um) – entfernt der Auftraggeber am 12.12. |
| `https://diesdas.events/sitemap.xml` | seit 11.12. eingereicht; am 11.12. zunächst „Konnte nicht abgerufen werden“, am 12.12. „Erfolgreich“, 6.817 Seiten |
| `https://diesdas.events/magazin/feed.xml` (RSS) | „Erfolgreich“, 9 Seiten |
| `https://diesdas.events/magazin/darts-wm-schauen-in-duesseldorf` | versehentlich als Sitemap eingereicht (Typ „Unbekannt“, 1 Fehler) – entfernen, siehe Abschnitt 8 |

**Vermutung (Auftraggeber und diese Analyse):** Die Domain ist jung (online seit November 2026), und die Sitemap besteht zu
über drei Vierteln aus kurzlebigen Event-Seiten. Google verteilt sein Abruf-Budget auf rund 6.800 Adressen; die wenigen
dauerhaften, wertvollen Seiten gehen darin unter. Dazu kommen die Ausfälle der Website (06.11., 23.11., 11.12.2026, siehe
`docs/plan-server-ausfallsicherheit-2026-12-11.md`): Nach Serverfehlern senkt Google die Abrufrate für eine Weile.
Der anfängliche Status „Konnte nicht abgerufen werden“ der Fassung ohne www fiel sehr wahrscheinlich in den Ausfall vom
11.12. (11.12., 12:40 Uhr live geprüft: HTTP 200, `application/xml`, 0,7 s, 1,5 MB); am 12.12. meldet die Search Console
„Erfolgreich“.

## 2. Ziel

Google soll die **wertvollen, dauerhaften Seiten** schneller abrufen und indexieren: Guides (inkl. Weihnachtsmärkte),
Ortsseiten, Magazin, Stadtteile und die großen Events aus dem Ausblick. Dafür:

1. Die Sitemap wird ein **Sitemap-Index mit Teil-Sitemaps je Gruppe**, damit die Search Console je Gruppe zeigt, wie viel
   indexiert ist.
2. **Kurzlebige Event-Seiten** stehen nur noch für die nächsten 60 Tage in der Sitemap, Serien nur über ihre Reihe und
   den nächsten Termin – **mit der Ausnahme des Auftraggebers:** Alle Events, die unser Ausblick auswählt, bleiben bis zu
   ihrem Termin drin, egal wie weit weg.
3. Dünne Seiten (die meisten Reihen) fliegen aus der Sitemap; `lastmod` wird nur noch bei echten Änderungen gesetzt.
4. Die interne Verlinkung wird geprüft; für diesen Plan reicht sie (3.6), Umbauten sind nicht vorgesehen.

Nicht Ziel: Seiten auf noindex setzen oder löschen. Was aus der Sitemap fällt, bleibt erreichbar und indexierbar und wird
über interne Links gefunden.

## 3. Bestandsaufnahme (live, 11.12.2026)

### 3.1 Wie die Sitemap heute entsteht

`web/app/sitemap.ts` (Next.js-Metadatei) liefert **eine** Datei `/sitemap.xml` mit allen Gruppen. `robots.ts` verweist
auf sie. Die Datei wird aus dem gecachten Event-Pool (Tag 0–60, `eventPoolLaden`) und dem Fernpool (Tag 61–365,
`fernPoolLaden`) sowie den Guide-, Orte- und Magazin-Daten gebaut. Alle Einträge haben `changefreq` und `priority`.

### 3.2 Inhalt nach Gruppen

Abgerufen am 11.12.2026, 12:39 Uhr, von `https://diesdas.events/sitemap.xml`: **6.817 Adressen**, 26 Bild-Einträge.

| Gruppe | Adressen | Anteil | Bemerkung |
|---|---:|---:|---|
| Event-Seiten `/event/…` | **5.234** | 77 % | 2.962 aus dem Pool (Tag 0–60), 2.272 aus dem Fernpool (Tag 61–365) |
| Reihen `/reihe/…` | 512 | 7,5 % | jede Reihe mit mindestens einem kommenden Termin in den nächsten 60 Tagen |
| Guides ohne Weihnachtsmärkte | 737 | 10,8 % | `/guides`, 4 Hubs, 58 Guide-Stadtteilseiten, 674 Detailseiten (451 Restaurants/Cafés, 93 Kneipen/Bars, 114 Spielplätze, 16 Clubs) |
| Weihnachtsmärkte | 18 | 0,3 % | Hub + 17 Märkte |
| Ortsseiten `/orte…` | 239 | 3,5 % | Übersicht + 238 Spielstätten |
| Stadtteile | 22 | 0,3 % | `/stadtteile` + 21 Stadtteilseiten |
| Magazin | 20 | 0,3 % | Hub, Redaktion, 6 Rubriken, 4 Autoren, **8 Beiträge** |
| Feste Seiten, Kategorien | 21 | 0,3 % | Start, heute, morgen, entdecken, wochenende, ausblick, kostenlos, event-melden, über, 12 Kategorie-/Unterkategorieseiten |
| Tagesseiten `/tag/…` | 14 | 0,2 % | die nächsten 14 Tage |
| **Summe** | **6.817** | | |

Die dauerhaften Seiten, um die es geht (Guides, Weihnachtsmärkte, Orte, Magazin, Stadtteile), machen zusammen nur
**1.036 Adressen (15 %)** aus.

**Event-Seiten nach Abstand zum Termin** (Datum aus dem Slug, Stand 11.12.):

| Tag ab heute | Event-Seiten | davon Stadtführungen |
|---|---:|---:|
| Start vor heute (laufend, `datum_bis`) | 10 | |
| 0–13 | 1.169 | 153 |
| 14–27 | 481 | 88 |
| 28–60 | 1.302 | 307 |
| 61–120 | 1.711 | } 555 |
| 121–365 | 561 | |

Kategorien gesamt: Kultur 2.520, Stadtführung 1.103, Musik 691, Community 257, Familie 221, Nightlife 212, Sport 105,
Rest 125. Die 1.103 Stadtführungen (visitduesseldorf, viele gleiche Touren an vielen Tagen) sind allein schon mehr als
alle dauerhaften Seiten zusammen.

**`lastmod`** ist überall gesetzt außer bei `/ausblick`, `/orte`, `/event-melden`, `/ueber` und 5 Magazin-Adressen
(Rubriken/Autoren/Redaktion). Event-Seiten: `erstellt_am` (Anlage des Events), Hubs: jüngstes `erstellt_am` der gezeigten
Events, Guide- und Ortsseiten: `orte.aktualisiert_am`, Magazin: `aktualisiert_am` bzw. `veroeffentlicht_am`.

### 3.3 Wie der Ausblick bestimmt wird

`web/lib/ausblick.ts`, `ausblickAuswahl()` (Plan Quellen-Ausbau 6.1/6.4, Schritt W2). Ein Event gehört zum Ausblick, wenn

1. es **nicht abgesagt** ist,
2. seine Quelle **Rang 1–2** hat (Haus selbst oder Ticketverkauf, `rangGespeichert(e) <= TICKETVERKAUF`),
3. sein Ort eine **eigene Ortsseite** hat (`e.ort_id` unter den aktiven Spielstätten aus `spielstaettenLaden()`),
4. es ein **großes Event** ist: `grundstufe(e) === 3` (Zugpferd-Haus, Zugpferd-Titel oder Heimspiel; Kleinformate an
   Zugpferd-Orten zählen nicht) und **kein Stammformat** (`!istStamm(e)`).

Die Seite `/ausblick` wendet das nur auf den **Fernpool (Tag 61–365)** an und bündelt gleiche Titel am gleichen Ort zu
einem Eintrag (Karte mit dem ersten Termin, „6 Termine bis 14.03.“). Live am 11.12.: **290 Einträge mit zusammen etwa
420 Terminen** (Musik 154, Kultur 65, Sport 47, Sonstiges 21, Familie 2, Nightlife 1; Februar bis Dezember 2027).
Alle 290 Karten-Ziele stehen heute in der Sitemap.

Wichtig für die Regel unten: Rückt ein Ausblick-Event näher als 61 Tage, fällt es aus der Seite `/ausblick` heraus
(dann zeigen es Startseite, Kategorien und Tagesseiten). Die Auswahl nach Punkt 1–4 bleibt aber dieselbe.

### 3.4 Wie abgelaufene Event-Seiten behandelt werden

Schon heute geregelt, bleibt so:

- **Bis 30 Tage nach dem letzten Event-Tag:** HTTP 200, indexierbar, Hinweis „vorbei“ und kommende Empfehlungen
  (`web/lib/abgelaufen.ts`, Eventseite `web/app/event/[kategorie]/[slug]/page.tsx`).
- **Ab Tag 31:** HTTP 200 mit `noindex, follow` (SEO-/GEO-Maßnahme 13).
- **Im Admin je Adresse wählbar:** 301 auf eine interne Seite oder 410 Gone (`web/proxy.ts`, `seo_entscheidungen`).
- **Unbekannte Slugs:** echte 404 aus dem Proxy.
- In der Sitemap stehen abgelaufene Events schon heute nicht (`istAbgelaufen`).

Das ist sauber: Google entfernt die Seiten über noindex von selbst, Besucher alter Links landen nicht im Leeren. Kein
Handlungsbedarf in diesem Plan (siehe E7).

### 3.5 Reihen-Seiten

`/reihe/<slug>` zeigt Titel, Ort, den nächsten Termin und alle weiteren kommenden Termine – **ohne eigenen Text**.
Stichprobe von 24 zufälligen Reihen aus der Sitemap (11.12.): **15 von 24 haben nur 1–2 kommende Termine** und
200–400 Zeichen Inhalt; dann ist die Reihen-Seite fast eine Kopie der Event-Seite. Wertvoll sind Reihen mit vielen
Terminen (z. B. „Comedy Open Mic“ 23, „Düsseldorf kompakt: Altstadt-Geschichten“ 14 Termine, 1.800 Zeichen).
Vollzählung aller 512 Reihen in 3.7.

### 3.6 Interne Verlinkung (live geprüft)

| Seite | Befund |
|---|---|
| Kopf/Fuß jeder Seite | Links auf `/guides`, `/magazin`, `/ausblick`, `/orte` (3–4 je Seite) – gut |
| Startseite | Weihnachtsmarkt-Hub (7 Links) und **10 der 17 Märkte**, Magazin-Hub und **3 Beiträge**, Ausblick-Box mit 6 Events – gut |
| `/guides` | alle Hubs inkl. Weihnachtsmärkte, einige Guide-Stadtteilseiten |
| Weihnachtsmarkt-Hub | alle 17 Märkte und 1 Magazin-Beitrag |
| Weihnachtsmarkt-Detail | 6 andere Märkte, **kein Link auf den Magazin-Beitrag** „Die schönsten Weihnachtsmärkte“ |
| Magazin-Beitrag Weihnachtsmärkte | 11 Märkte, 3 andere Beiträge |
| `/magazin` | alle 8 Beiträge, Rubriken, Autoren |
| Event- und Guide-Detailseiten | verlinken **keine** Magazin-Beiträge |
| `/ausblick` | 290 Event-Karten, aber **2,6 MB HTML** (Standardansicht plus Filter-Variante plus RSC-Daten) |
| Ausblick-Events | außer `/ausblick` nur über die Startseiten-Box (6), die eingeklappte „Ausblick“-Liste der Ortsseiten und die Suche erreichbar; weitere Termine eines gebündelten Eintrags nur über die Event-Seite |
| `/orte` | alle 241 Ortsseiten (698 KB) |

Fazit: Weihnachtsmärkte und Magazin sind von Startseite und Hubs gut erreichbar. `/ausblick` steht in der Kopfnavigation
jeder Seite und in der Startseiten-Box – das reicht, damit Google die Seite und ihre 290 Karten findet. Die übrigen
Ausblick-Termine (weitere Termine gebündelter Einträge, nahe Ausblick-Events) findet Google künftig über die Teil-Sitemap
`ausblick` (E4); zusätzliche Links braucht es dafür nicht.
Bewusst nicht in diesem Plan (Auftraggeber 12.12.2026): Rückverweise von Weihnachtsmarkt-Seiten auf den Magazin-Beitrag –
kommt zur nächsten Saison.

### 3.7 Reihen – Vollzählung

Alle 512 Reihen-Seiten der Sitemap abgerufen (11.12.2026, 2 s Abstand), gezählt die verlinkten Termine je Seite:

| Kommende Termine | Reihen |
|---|---:|
| 1 | 181 |
| 2 | 115 |
| 3–4 | 101 |
| 5–9 | 64 |
| 10 und mehr | 55 |
| **mindestens 3** | **216** |

Seiteninhalt ohne Kopf und Fuß (Median): 284 Zeichen bei 1–2 Terminen, 584 Zeichen ab 3 Terminen.

**296 von 512 Reihen (58 %) haben nur ein oder zwei Termine** – dünn und nah an einer Kopie der Event-Seite.
Mit der Schwelle „mindestens 3“ (E5) bleiben 216, mit „mindestens 5“ wären es 119.

**Serien-Termine dominieren die Event-Seiten:** Die 216 Reihen mit mindestens 3 Terminen haben zusammen **rund 2.700
kommende Termine** – mehr als die Hälfte aller 5.234 Event-Adressen der Sitemap. Spitzenreiter: Food-Tour Flingern 119,
Altstadt-und-Altbier-Tour 119, Hop-on-Hop-off 115, Altbier-Safari 102, Ausstellung Gregor Schneider (Kunsthalle) 95,
Krimitour 90, Nachtwächter-Führung 74 Termine. Allein die 46 Touren-Reihen bringen 866 Termine. Jeder dieser Termine ist
eine eigene Seite mit gleichem Titel, Ort und Text, nur anderem Datum – für Google fast Kopien voneinander.

### 3.8 Warum `/ausblick` 2,6 MB wiegt

Abgerufen am 12.12.2026: 2.602.464 Byte, komprimiert übertragen 202 KB.

| Bestandteil | Größe | Anteil |
|---|---:|---:|
| Next.js-Datenpaket (RSC, `self.__next_f.push`) | 1,98 MB | 76 % |
| sichtbares HTML | 0,60 MB | 23 % |
| JSON-LD, sonstige Skripte | 0,01 MB | < 1 % |

Ursache: Die Seite rendert die Liste **zweimal**. `web/app/ausblick/page.tsx` packt die Standardansicht als
`fallback` in eine `Suspense`-Grenze und streamt darin `MitFilter`, das `searchParams` liest (für `?kategorie=`). Ohne
Filter sind beide Fassungen gleich, ausgeliefert werden trotzdem beide – im HTML stehen 580 Karten-Links für 290 Karten,
im Datenpaket ebenso. Jede Karte kostet rund 1 KB HTML und 2,9 KB Datenpaket.

Für die Indexierung ist das **kein Hindernis** (Google liest bis 15 MB, übertragen werden 202 KB). Es kostet aber
Rechenzeit beim Rendern (Googlebot und Handys) und macht die Seite auf schwachen Geräten träge.

## 4. Entscheidungen (vom Auftraggeber bestätigt, 12.12.2026)

**E1 – Sitemap-Index unter der bisherigen Adresse.** `/sitemap.xml` wird ein Sitemap-Index (`<sitemapindex>`), die
Gruppen liegen in Teil-Sitemaps. Die Adresse bleibt, damit `robots.txt` und die Einreichung in der Search Console stimmen.

**E2 – Zehn Teil-Sitemaps**, jede Adresse steht in genau einer:

| Teil-Sitemap | Inhalt |
|---|---|
| `seiten` | Startseite, heute, morgen, entdecken, wochenende, ausblick, kostenlos, event-melden, über, Kategorien und Unterkategorien (wie heute nur ab `MIN_EINTRAEGE`) |
| `tage` | Tagesseiten der nächsten 14 Tage |
| `stadtteile` | `/stadtteile` und die Stadtteilseiten (wie heute nur ab `MIN_EINTRAEGE`) |
| `guides` | `/guides`, Hubs Restaurants & Cafés, Kneipen & Bars, Clubs, Spielplätze, die Guide-Stadtteilseiten und alle indexierbaren Detailseiten dieser Hubs |
| `weihnachtsmaerkte` | Hub und indexierbare Märkte (eigene Gruppe, weil der Auftraggeber genau diese Zahl sehen will; nach der Saison bleibt sie bestehen, E10 des Weihnachtsmarkt-Plans gilt weiter) |
| `orte` | `/orte` und die indexierbaren Ortsseiten |
| `magazin` | wie heute `magazinEintraege()` |
| `reihen` | Reihen nach E5 |
| `events` | nahe Events nach E3, ohne die Ausblick-Events |
| `ausblick` | alle Ausblick-Events nach E4 |

`seiten` und `tage` sind getrennt, weil die Tagesseiten genauso kurzlebig sind wie Events.

**E3 – Nahe Events: 60 Tage, Serien über ihre Reihe (Auftraggeber 12.12.2026; Entwurf: 14, dann 28 Tage).** In `events`
stehen Events aus dem Event-Pool, also die nächsten **60 Tage** (`TAGE_VORAUS`), laufende Events mit `datum_bis`
eingeschlossen, nicht abgelaufen, **nicht abgesagt**, nicht im Ausblick (die stehen in `ausblick`) – **mit der
Serienregel E3a**. Konstante `EVENTS_NAH_TAGE = 60`, damit sich die Frist ohne Umbau verkürzen lässt. **Grenzen:** „heute“ und „Tag n“
rechnen wie die Website (`web/lib/datum.ts`, Europe/Berlin); Tag 0–60 heißt genau die Zeilen, die `eventPoolLaden` lädt
(`datum` bis heute + 60 einschließlich, dazu laufende mit `datum_bis` ≥ heute), Tag 61–365 genau `fernPoolLaden`. Wird
`EVENTS_NAH_TAGE` kleiner als 60 gesetzt, filtert die Sitemap den Pool zusätzlich auf `datum` ≤ heute + `EVENTS_NAH_TAGE`
(laufende bleiben).
Begründung: Eine neue Seite wird bei einer jungen Domain erst nach Tagen bis Wochen abgerufen; mit 60 Tagen Vorlauf ist
die Seite meist indexiert, bevor gesucht wird. Das Volumen hält die Serienregel klein (mehr als die Hälfte der Termine
sind Serien, 3.7). 60 Tage entsprechen genau dem Event-Pool, den die Website ohnehin lädt.
**Kontrolle nach 4 Wochen:** `events` ist eine eigene Teil-Sitemap. Steigt dort die Zahl der indexierten Seiten, während
Guides, Orte und Magazin stehen bleiben, wird `EVENTS_NAH_TAGE` auf 28 gesenkt (eine Zeile, Historie).

**E3a – Serienregel.** Gehört ein Event zu einer Reihe mit mindestens 3 kommenden Terminen (dieselbe Zählung wie E5), steht
die **Reihen-Seite** in `reihen` und von den Terminen nur der **nächste Termintag** in `events` (bei mehreren Uhrzeiten am
selben Tag die erste). Die übrigen Termine bleiben erreichbar und indexierbar (verlinkt von Reihen- und Event-Seite), stehen
aber nicht in der Sitemap. Das trifft vor allem Stadtführungen, tägliche Ausstellungs-Einträge und Wochenformate (3.7).
Liegt der nächste Termin einer solchen Reihe erst nach Tag 60 (und ist kein Ausblick-Event), steht **nur die Reihen-Seite**
in der Sitemap, kein Termin (Cursor S3) – gewollt, die Termine sind über die Reihen-Seite verlinkt.
**Ausnahme:** Ausblick-Events stehen nach E4 immer alle in `ausblick`, auch wenn sie zu einer Reihe gehören (Vorgabe des
Auftraggebers).
**Reihenfolge der Zuordnung je Event (eindeutig, jedes Event in höchstens einer Teil-Sitemap):**
1. abgelaufen oder abgesagt → nirgends;
2. Ausblick-Event (E4, Tag 0–365) → `ausblick`;
3. sonst außerhalb Tag 0–60 bzw. `EVENTS_NAH_TAGE` → nirgends;
4. sonst ohne Reihe oder Reihe mit weniger als 3 Terminen (Zählung E5) → `events`;
5. sonst (Reihe ab 3 Terminen) → `events` nur, wenn es zum **nächsten Termintag der Nicht-Ausblick-Termine** dieser Reihe
   gehört und davon die früheste Uhrzeit ist; alle anderen → nirgends. „Früheste Uhrzeit“: aufsteigend nach dem
   `uhrzeit`-Text (`localeCompare`), Events ohne `uhrzeit` zuletzt, bei Gleichstand nach `id` (Cursor F-S5).
Gemischte Reihe (einige Termine Ausblick, andere nicht): Die Ausblick-Termine stehen alle in `ausblick`, von den übrigen
gilt Punkt 5; gezählt (≥ 3) werden alle Termine der Reihe. Die Reihen-Seite steht ab 3 Terminen in `reihen`, auch wenn
alle Termine Ausblick-Events sind.

**E4 – Ausblick-Events unabhängig vom Datum (Vorgabe des Auftraggebers).** In `ausblick` steht **jedes kommende Event,
das die Ausblick-Bedingungen aus 3.3 (Punkt 1–4) erfüllt** – über den ganzen Zeitraum von heute bis Tag 365, also auch
dann noch, wenn es näher als 61 Tage rückt und von der Seite `/ausblick` verschwindet. Es fliegt erst raus, wenn es
abgelaufen oder abgesagt ist. Gebündelte Einträge: **alle Termine** eines Eintrags kommen hinein, nicht nur die Karte
mit dem ersten Termin (jeder Termin hat eine eigene Seite und wird später selbst zur Karte).
Umsetzung ohne zweite Regel: Die Filterbedingung aus `ausblickAuswahl()` wird als `istAusblickEvent(e, ortIds)` in
`web/lib/ausblick.ts` herausgezogen und in der Sitemap auf die **ungebündelten** Zeilen `pool.alle ∪ fern.alle` angewandt
(Cursor S4; jede Uhrzeit hat eine eigene Seite). Zuordnung exklusiv: erst `ausblick`, dann `events`; die Seite `/ausblick`, die Startseiten-Box und die Sitemap nutzen dieselbe Funktion.
Ändert jemand später die Ausblick-Regel, ändert sich die Sitemap mit.

**E5 – Reihen: nur mit mindestens 3 kommenden Terminen (Auftraggeber 12.12.2026: so).** Eine Reihen-Seite mit ein oder zwei Terminen ist kaum mehr als
die Event-Seite. **Zählregel (Cursor S1):** gezählt werden kommende, **nicht abgesagte** Termine aus Pool ∪ Fernpool,
also **heute bis Tag 365**, gebündelt nach `buendeln` (mehrere Uhrzeiten am selben Tag = ein Termin). Das weicht bewusst
leicht von der Reihen-Seite ab (`reiheLaden` zeigt auch Abgesagte und Termine nach Tag 365, der Fernpool enthält nur
kategorisierte Events); dafür braucht die Sitemap keine zusätzliche Abfrage je Reihe. Dieselbe Zählung gilt für E3a. Reihen mit weniger Terminen bleiben erreichbar und indexierbar, stehen nur nicht in der
Sitemap. **Kein noindex** (F3, entschieden): Eine Reihe mit einem Termin bekommt oft später neue Termine (der Scraper
findet sie nach und nach); noindex müsste dann wieder weg, und dieses Hin und Her versteht Google schlecht. Raus aus der
Sitemap reicht – Google lässt dünne Seiten ohnehin eher liegen.
**Reihen kommen von selbst wieder hinein (Auftraggeber 12.12.2026):** Die Sitemap zählt bei jedem Abruf neu (Cache
10–15 min). Sobald eine Reihe wieder mindestens 3 kommende Termine hat, steht sie in `reihen` (und ihre Termine wechseln
nach E3a auf „nur nächster Termin“); fällt sie unter 3, ist sie raus und ihre Termine stehen einzeln in `events`. Es gibt
keinen gespeicherten Zustand, kein noindex und nichts, was jemand zurücksetzen müsste. Test in Schritt 2: dieselbe Reihe
mit 2 und mit 3 Terminen.

**E6 – `changefreq` und `priority` fallen weg.** Google ignoriert beide Angaben (Google-Doku zu Sitemaps). Heute sind sie
zudem widersprüchlich (Reihen 0.6 über Ortsseiten 0.5 und Guide-Details 0.4). Die Datei wird dadurch auch kleiner.

**E7 – Abgelaufene Event-Seiten bleiben wie in 3.4.** Kein automatisches 410: Die Seiten sind 30 Tage lang nützlich
(Nachberichte, „wann ist das nächste Mal?“) und danach per noindex aus dem Index; 301/410 bleibt Einzelfall im Admin.

**E8 – `lastmod` ehrlich.**
- **Event-Seiten (F4, Auftraggeber 12.12.2026: jetzt mit lösen):** neue Spalte `events.inhalt_geaendert_am`, gesetzt von
  einem Trigger nur bei Änderung sichtbarer Felder (Titel, Datum, Uhrzeiten, Ort, Adresse, Stadtteil, Kategorie, Texte,
  Preis, Bild, Quelle, Ticket-Link, Slug, abgesagt, abgelehnt, Reihe); Redaktions-Flaggen und Status zählen nicht.
  Erstbefüllung mit `erstellt_am`. Die Sitemap nimmt diese Spalte, fehlt sie, weiter `erstellt_am`.
- Hubs, Tages-, Kategorie-, Stadtteil- und Reihen-Seiten: jüngstes `inhalt_geaendert_am` der gezeigten Events (bisher
  `erstellt_am`; ohne die Spalte weiter `erstellt_am`).
- **Guide-Detail- und Ortsseiten:** Heute `orte.aktualisiert_am`. Das setzt der Trigger `trg_orte_aktualisiert`
  (`database/schema_orte.sql`) bei **jedem** UPDATE – auch bei Score-Neuberechnung, Foto-Job-Markierungen und
  Admin-Kennzeichen. Folge: 242 Restaurants tragen `lastmod` 09.12.2026, ohne dass sich auf der Seite etwas geändert hat.
  Google wertet `lastmod` nur, solange es verlässlich ist. Lösung: neue Spalte `orte.inhalt_geaendert_am`, gesetzt von
  einem Trigger nur dann, wenn sich ein **sichtbares** Feld ändert (`IS DISTINCT FROM`). Die Sitemap nimmt diese Spalte;
  fehlt sie (z. B. lokale Datenbank ohne die SQL), lässt sie `lastmod` bei diesen Seiten weg statt ein falsches Datum zu
  senden. Erstbefüllung mit `erstellt_am`, nicht mit dem aufgeblähten `aktualisiert_am`.
- **SQL für beides:** `database/sitemap_lastmod_2026-12-12.sql` (wiederholbar, mit Kontrollblock). **Am 12.12.2026 vom
  Auftraggeber ausgeführt, alle 8 Kontrollzeilen ok.** Die Website liest die Spalten erst mit dem Umbau; bis dahin
  laufen die Trigger nur mit. Rückweg, falls ein Trigger stört: `DROP TRIGGER trg_orte_inhalt_geaendert ON public.orte;`
  bzw. `DROP TRIGGER trg_events_inhalt_geaendert ON public.events;` (Spalten können bleiben). Feldlisten: Orte wie `web/lib/orte.ts` (`SPALTEN`, `EXTRAS_FELDER`) ohne Scores, Sortierung,
  Google-Kennungen und Google-Bewertungszahlen (schwanken laufend); verglichen wird über `to_jsonb`, fehlende Spalten
  stören nicht.
- Statische Seiten (`/ueber`, `/event-melden`, Magazin-Redaktion, Rubriken/Autoren ohne Beitrag): kein `lastmod`.
- Im Index bekommt jede Teil-Sitemap das jüngste `lastmod` ihrer Einträge (fehlt es überall: keins).

**E9 – Ladefehler liefern einen Fehler statt einer leeren Liste.** Heute liefert die Sitemap bei einem Ladefehler einzelne
Gruppen leer aus (z. B. Ortsseiten, Fernpool). Google behält bei einem Abruffehler die zuletzt gelesene Fassung, eine
leere Teil-Sitemap dagegen wertet es als „diese Seiten sind weg“. Neue Regel: Kann eine Teil-Sitemap ihre Daten nicht
laden (Supabase-Fehler, Beispieldaten statt Supabase, Spielstätten nicht ladbar), antwortet sie mit **HTTP 503** und
`Retry-After`. Der Index selbst lädt keine Daten außer für `lastmod` (bei Fehler ohne `lastmod`, aber immer HTTP 200).
**Fehler ≠ leer (Cursor S6):** 503 nur, wenn ein Fehlerkennzeichen gesetzt ist (`pool.fehler`, `pool.quelle !== "supabase"`,
`fern.fehler`, `stand.fehler`, `zaehlung.fehler` …). Eine Gruppe, die korrekt leer oder klein ist (Weihnachtsmärkte nach der
Saison nur mit Hub, Magazin ohne Beiträge, `events` nach Filter leer), liefert HTTP 200 mit dem, was da ist.

**Fehlerkennzeichen je Teil-Sitemap (Cursor F-S1).** „Kein Supabase-Client“ zählt für die Sitemap immer als Fehler.

| Teil-Sitemap | Ladefunktionen | 503, wenn |
|---|---|---|
| `seiten`, `tage`, `stadtteile`, `events`, `reihen` | `eventPoolLaden`; nur `events` und `reihen` zusätzlich `fernPoolLaden` (Reihen-Zählung E5, Ausblick-Ausschluss E3a), dazu `spielstaettenLaden` für `istAusblickEvent` bei `events` | `pool.fehler` oder `pool.quelle !== "supabase"`; bei `events`/`reihen` außerdem `fern.fehler`, bei `events` außerdem `stand.fehler` |
| `ausblick` | `eventPoolLaden`, `fernPoolLaden`, `spielstaettenLaden` | `pool.fehler`, `pool.quelle !== "supabase"`, `fern.fehler` oder `stand.fehler` |
| `orte` | `spielstaettenLaden`, `kommendeJeOrt`, für die Häuser `ortZeileAbfragen` (statt `ortZeileLaden`) | `stand.fehler`, `zaehlung.fehler` oder ein `fehler` aus `ortZeileAbfragen` (heute: Gruppe still leer) |
| `guides` | **neu** `orteLadenMitStatus`, `clubOrteLadenMitStatus`, `spielplaetzeLadenMitStatus` | eines der `fehler` gesetzt |
| `weihnachtsmaerkte` | **neu** `weihnachtsmaerkteLadenMitStatus` | `fehler` |
| `magazin` | **neu** `beitraegeLadenMitStatus`, `autorenLadenMitStatus`; `magazinHeute` (lädt nichts, kein Fehler möglich) | eines der `fehler` gesetzt. Ist `MAGAZIN_VERLINKT` aus, ist die Gruppe korrekt leer (200) |

Die Guide-, Weihnachtsmarkt- und Magazin-Lader liefern heute bei einem Fehler nur eine leere Liste ohne Kennzeichen
(`web/lib/orte.ts` `orteLaden` und `clubOrteLaden`, `web/lib/spielplaetze-daten.ts`, `web/lib/weihnachtsmaerkte-daten.ts`,
`web/lib/magazin-daten.ts` `beitraegeLaden` und `autorenLaden`). Umbau in Schritt 5, ohne die übrigen Aufrufer zu ändern:
Der bisherige Rumpf wird zu `…MitStatus(): Promise<{ liste: T[]; fehler: boolean }>` (weiter `"use cache"`, gleicher
Cache-Tag, bei Fehler `KURZ`), die bisherige Funktion bleibt mit unveränderter Signatur als
`return (await …MitStatus()).liste`. `kneipenLaden` und `clubsLaden` sind nur Filter über `orteLaden`/`clubOrteLaden`;
die Sitemap filtert dafür selbst über die `…MitStatus`-Listen (gleiche Filter wie heute: Typ `kneipe`,
`istSichtbarerClub`). Auch die Guide-Stadtteilseiten werden aus diesen Listen berechnet: neue Funktion `hubOrteMitStatus(hub)` in
`web/lib/guide-stadtteile.ts` mit derselben Zuordnung wie `hubOrte` (Restaurants & Cafés = Typen restaurant, imbiss,
cafe; Kneipen = kneipe; Spielplätze; Clubs = `clubOrteLaden` gefiltert mit `istSichtbarerClub`), Rückgabe
`{ liste, fehler }`; `hubOrte` wird zur Hülle davon.

**E10 – Schalter.** `SITEMAP_AUFGETEILT` in `web/lib/schalter.ts`. Aus: `/sitemap.xml` liefert die heutige Sitemap
unverändert (die bisherige **Logik** bleibt bis zur Abnahme in `web/lib/sitemap.ts` erhalten, nicht als zweite Datei,
Cursor S2). An: `/sitemap.xml` liefert den Index auf die Teil-Sitemaps mit den Regeln E3–E9.
**Die Teil-Sitemaps unter `/sitemaps/<gruppe>.xml` werden in beiden Schalterstellungen ausgeliefert**; bei Schalter aus
verweist nur nichts auf sie (kein Index, nicht in `robots.txt`, nirgends verlinkt). So lassen sie sich nach dem Deploy live
prüfen und exakt zählen, **bevor** der Schalter umgelegt wird (Schritt 7).
Rückweg = Schalter aus + Deploy. Nach zwei Wochen ohne Befund wird der alte Code entfernt (Schritt 7).

**E11 – Technik.** `/sitemap.xml` wird **ein** Route-Handler `web/app/sitemap.xml/route.ts` (Next.js 16 baut keinen
Sitemap-Index von selbst). `web/app/sitemap.ts` wird im selben Schritt **gelöscht**, weil Next.js beide Dateien auf
dieselbe Adresse legt (Cursor S2); seine Logik wandert nach `web/lib/sitemap.ts`. Der Handler liefert mit Schalter aus
das heutige `<urlset>`, mit Schalter an den `<sitemapindex>`. Die Teil-Sitemaps entstehen über einen Route-Handler
`web/app/sitemaps/[datei]/route.ts` unter **`/sitemaps/<gruppe>.xml`**, mit einem kleinen eigenen XML-Schreiber
(Escaping, Bild-Erweiterung wie heute für Magazin und Weihnachtsmärkte). Gegen `generateSitemaps()` spricht: es erzeugt
nur Adressen der Form `/sitemaps/sitemap/<id>.xml`, kann keinen Statuscode 503 setzen (E9) und ist ohne Index-Datei
unvollständig. Die Auswahl je Gruppe steckt in reinen Funktionen in `web/lib/sitemap.ts` (testbar ohne Next). Daten
weiter aus den gecachten Ladefunktionen; jede Teil-Sitemap lädt nur, was sie braucht.
`/sitemaps/…` liegt außerhalb des Proxy-Matchers (keine Bremse) und wird von `ROBOTS_GESPERRT` nicht gesperrt.
**Antworten:** HTTP 200 mit `Content-Type: application/xml; charset=utf-8` und `Cache-Control: public, max-age=600`;
HTTP 503 mit `Cache-Control: no-store` und `Retry-After: 600`; unbekannte Gruppe 404. Der Rumpf der Route-Handler
läuft **ohne** `"use cache"` (GET-Handler sind in Next.js 16 dynamisch); gecacht werden nur die Daten in den
bestehenden Ladefunktionen. So entscheidet jeder Abruf selbst über 200 oder 503 (Cursor F-S4). Adressen absolut mit `SITE_URL`
(wie heute, Standard `https://diesdas.events`). `lastmod` als vollständiger ISO-8601-Zeitstempel in UTC. Der Index nennt
immer alle zehn Teil-Sitemaps, auch eine leere (ein leeres `<urlset>` ist gültig). Größte Gruppe ≈ 1.650 Adressen, weit
unter der Grenze von 50.000 Adressen bzw. 50 MB je Datei.

**E12 – `/ausblick` ohne doppelte Liste (Schritt 6a, Auftraggeber 12.12.2026: ja).** Der Filter wandert vom Server in
den Browser, die Liste wird nur noch einmal ausgeliefert. 6b (Listenzeilen ab Monat 4): **nein** (Auftraggeber 12.12.2026). Monatsseiten (`/ausblick/2027-03`) sind bewusst
nicht Teil dieses Plans: sie brächten neue, anfangs dünne Adressen.

## 5. Zahlen vorher / nachher

| Teil-Sitemap | vorher | nachher | Quelle der Zahl |
|---|---:|---:|---|
| `seiten` | 21 | 21 | Live-Zählung |
| `tage` | 14 | 14 | Live-Zählung |
| `stadtteile` | 22 | 22 | Live-Zählung |
| `guides` | 737 | 737 | Live-Zählung |
| `weihnachtsmaerkte` | 18 | 18 | Live-Zählung |
| `orte` | 239 | 239 | Live-Zählung |
| `magazin` | 20 | 20 | Live-Zählung |
| **dauerhafte Seiten zusammen** | **1.036** | **1.036** | |
| `reihen` | 512 | 216 | Vollzählung der Reihen-Seiten (3.7) |
| `events` (60 Tage, Serienregel, ohne Ausblick) | 5.234 (alle Events) | ≈ 1.200–1.650 | 2.962 Events in Tag 0–60 (Live-Zählung), davon rund die Hälfte Serien-Termine (3.7), die bis auf den nächsten Termin wegfallen; abzüglich Ausblick-Events und abgesagter. Schätzung, gemessen in Schritt 3 |
| `ausblick` | (in den 5.234 enthalten) | ≈ 550–700 | ≈ 420 Termine in Tag 61–365 (live gezählt) plus die Ausblick-Events in Tag 0–60 (Schätzung 130–280, gemessen in Schritt 3) |
| **Summe** | **6.817** | **≈ 3.000–3.600** | |

Anteil der dauerhaften Seiten: vorher **15 %**, nachher **≈ 30–34 %**; mit Ausblick-Events vorher 21 %, nachher ≈ 50 %.
Zum Vergleich: 28 Tage mit Serienregel ergäben ≈ 800–1.100 Event-Adressen, 14 Tage ohne Serienregel ≈ 1.000–1.100.

Die Schätzungen für `events` und `ausblick` werden durch exakte Zahlen ersetzt, die Zahlen gehen in die Historie:
- **in Schritt 3 lokal**, falls `web/.env.local` dann einen gültigen öffentlichen Supabase-Schlüssel (anon) hat: ein
  Test-Skript zählt mit denselben Funktionen gegen die Live-Daten, nur lesend; sonst
- **in Schritt 7 live**, nach dem Deploy mit Schalter aus: Adressen je `/sitemaps/<gruppe>.xml` zählen (E10), bevor der
  Schalter umgelegt wird.
Weicht `events` + `ausblick` dabei deutlich von der Schätzung ab (über 2.500 zusammen), wird vor dem Umlegen mit dem
Auftraggeber über `EVENTS_NAH_TAGE` gesprochen (Schalter bleibt so lange aus).

## 6. Schritte

Jeder Schritt einzeln, Tests grün (`npm test`, `npm run lint`, `npm run build`), kein Push ohne Rückfrage.

**Schritt 1 – Gerüst hinter Schalter (E1, E2, E10, E11).**
`web/lib/sitemap.ts` mit den Gruppen-Funktionen (aus dem heutigen `sitemap.ts` herausgezogen, zunächst mit den heutigen
Regeln), XML-Schreiber für `<urlset>` und `<sitemapindex>`, Route-Handler für Index und Teil-Sitemaps, Schalter
`SITEMAP_AUFGETEILT = false`. `web/app/sitemap.ts` wird gelöscht, ein einziger Handler `web/app/sitemap.xml/route.ts`
bedient beide Schalterstellungen (E11). Tests: Schalter aus → `/sitemap.xml` liefert dieselben Adressen wie vorher
(Vergleich mit dem bisherigen Ergebnis); Schalter an → jede Adresse steht in genau einer Teil-Sitemap, Summe = alte
Liste; Teil-Sitemaps liefern in beiden Schalterstellungen 200 (E10); XML gültig (Escaping von `&` in Slugs/Bildadressen);
unbekannte Gruppe → 404. `npm run build` mit Schalter aus
**und** an (kein Routen-Konflikt).

**Schritt 2 – Reihen-Zählung (E5).** Kommende, nicht abgesagte Termine je Reihe über Pool und Fernpool, Schwelle als
Konstante `REIHE_MIN_TERMINE = 3`, Zählregel wie E5. Tests: 2 und 3 Termine, gebündelte Uhrzeiten zählen einmal,
abgesagter Termin zählt nicht, Termin an Tag 400 zählt nicht, dieselbe Reihe mit 2 und mit 3 Terminen (kommt rein/raus).

**Schritt 3 – Event-Regeln (E3, E3a, E4).**
`istAusblickEvent()` aus `ausblickAuswahl()` herausziehen (Seite und Box unverändert, bestehende Tests grün).
`events` = Tag 0–60 ohne Ausblick und ohne Abgesagte, Serien-Termine nur mit dem nächsten Termintag;
`ausblick` = alle kommenden Ausblick-Events bis Tag 365. Konstante `EVENTS_NAH_TAGE = 60`. Tests: Ausblick-Event an
Tag 90 steht in `ausblick`, normales Event an Tag 90 in keiner Gruppe, normales Event an Tag 40 in `events`, laufende
Ausstellung (`datum` gestern, `datum_bis` in 3 Wochen) in `events`, Reihe mit 5 Terminen → nur der erste in `events`,
Reihe mit 2 Terminen → beide in `events`, Ausblick-Reihe mit 5 Terminen → alle in `ausblick`, Reihe mit 3 Terminen
ab Tag 70 ohne Ausblick → nur `reihen`, kein Termin (S3), Ausblick-Event an Tag 10 nur in `ausblick`, nicht in `events`
(S4), gemischte Reihe (2 Ausblick-, 3 andere Termine) → 2 in `ausblick`, der nächste andere in `events`, abgesagtes und
abgelaufenes Event nirgends, jedes Event höchstens einmal, Grenze Tag 60/61. Danach exakte Zahlen messen (Abschnitt 5) und
eintragen.

**Schritt 4 – `lastmod`, `changefreq`, `priority` (E6, E8).** `changefreq`/`priority` weg. SQL
`database/sitemap_lastmod_2026-12-12.sql` ist ausgeführt (12.12.2026). **Wo die Spalte gelesen wird (Cursor F-S2):**
- **Events, `web/lib/daten.ts`:** neue erste Variante in `SPALTEN_VARIANTEN` = die heutige erste plus
  `inhalt_geaendert_am`; die übrigen Varianten bleiben (fehlt die Spalte, greift wie bei jeder neuen Spalte die nächste).
  `DddEvent` (`web/lib/typen.ts`) bekommt `inhalt_geaendert_am: string | null`, die Normalisierung in `daten.ts` liest
  sie (fehlt sie: `null`), Beispieldaten setzen `null`. Damit haben Pool und Fernpool die Spalte.
- **Orte, `web/lib/orte.ts`:** `"inhalt_geaendert_am"` in `SPALTEN` (neben `aktualisiert_am`). Davon hängen
  `SPALTEN_MIT_EXTRAS`, `orteLaden`, `clubOrteLaden`, `web/lib/spielplaetze-daten.ts`, `web/lib/weihnachtsmaerkte-daten.ts`
  und `web/lib/spielstaetten-daten.ts` (`SPALTEN` = `SPALTEN_MIT_EXTRAS` + …) ab – dort ist nichts weiter zu tun.
  `DddOrt` bekommt `inhalt_geaendert_am: string | null`, `normalisieren` in `orte.ts` liest sie. `orte.ts` hat keinen
  Spalten-Fallback; das ist hier vertretbar, weil die Spalte live existiert (Kontrollblock 12.12.) und es nur diese eine
  Datenbank gibt. Deshalb gilt: **Die Spalten `inhalt_geaendert_am` werden nie gelöscht**, solange die Website sie liest
  (Rückweg E8 ist nur `DROP TRIGGER`).
- **Sitemap:** Event-Seiten `e.inhalt_geaendert_am ?? e.erstellt_am`; Guide-, Weihnachtsmarkt- und Ortsseiten
  `o.inhalt_geaendert_am`, ist es `null`, **kein** `lastmod` (nie `aktualisiert_am`; heute nutzt `web/app/sitemap.ts`
  bei Guides `geaendert(...)` und bei Ortsseiten `o.aktualisiert_am` – beides wird ersetzt). Guide-Stadtteilseiten und
  Hubs: jüngstes `inhalt_geaendert_am` ihrer Orte. Hubs, Tages-, Kategorie-, Stadtteil- und Reihen-Seiten nehmen das
jüngste `inhalt_geaendert_am` ihrer Events statt `erstellt_am`. Index-`lastmod` je Teil-Sitemap. Neuer Test: die
extras-Liste im SQL-Trigger deckt `EXTRAS_FELDER` aus `web/lib/orte.ts` ab (ohne die bewusst ausgenommenen Scores) –
kommt später ein sichtbares Feld dazu, schlägt der Test an und erinnert an eine SQL-Ergänzung. Weitere Tests: kein
`<changefreq>` und kein `<priority>` im XML (Cursor F-S7); Ort ohne `inhalt_geaendert_am` → kein `lastmod`, auch wenn
`aktualisiert_am` gesetzt ist; Event ohne `inhalt_geaendert_am` → `erstellt_am`. Randfall `extras.kein_club`
(wirkt auf Club-Seiten, `web/lib/clubs.ts`, steht aber weder in `EXTRAS_FELDER` noch im Trigger, Cursor S5): bewusst
belassen; kommt eine Folge-SQL zum Trigger, wird er mit aufgenommen.

**Schritt 5 – Fehlerverhalten (E9).** Zuerst die `…MitStatus`-Lader nach der Tabelle in E9 (Guides, Weihnachtsmärkte,
Magazin), die alten Funktionen als Hülle mit gleicher Signatur; bestehende Tests der Seiten bleiben grün. Dann 503 mit
`Retry-After: 600` je Teil-Sitemap nach der Tabelle. Tests: je Teil-Sitemap ein gestörter Lader → 503; kein
Supabase-Client → 503; Beispieldaten im Pool → 503 für die Event-Gruppen; korrekt leere Gruppe ohne Fehler
(Weihnachtsmärkte nur Hub, Magazin ohne Beiträge) → HTTP 200 (S6, F-S1); Index bei Ladefehler → 200 ohne `lastmod`.

**Schritt 6 – `/ausblick` leichter machen (3.8, E12).** Keine neuen Links (3.6); Weihnachtsmarkt-Rückverweise auf das
Magazin: nächste Saison (Auftraggeber 12.12.2026).
- **6a (Doppelung weg):** Die Seite liest `searchParams` nicht mehr; Liste und Metadaten werden einmal statisch gerendert.
  Der Kategorie-Filter wird eine kleine Client-Komponente: Die Chips bleiben Links auf `?kategorie=…`. **Ohne
  JavaScript wird nicht gefiltert:** Der Link führt auf dieselbe volle Seite, der Server ignoriert den Parameter
  (Cursor F-S8), mit JavaScript filtert sie die Karten über ein `data-kategorie` am
  `<article>` (neue optionale Eigenschaft von `EventKarte` in `web/components/karten.tsx`, Cursor S7) und ein Attribut am Container (CSS blendet aus), liest den Filter beim Laden aus `location.search` und
  schreibt ihn per `history.replaceState` zurück. Monate ohne sichtbare Karte werden ausgeblendet, die Zahlen an den Chips
  bleiben. `/ausblick?` kommt in `ROBOTS_GESPERRT` (wie die anderen Filterseiten); das Canonical zeigt ohnehin auf
  `/ausblick`. Erwartung: ≈ 1,2 MB statt 2,6 MB.
- **Kein Schalter für 6a:** Es ändert nur die Darstellung derselben Liste; Rückweg = Commit zurücknehmen und deployen.
  6a ist ein eigener Commit, damit er sich einzeln zurücknehmen lässt.
- **6b: entfällt** (Auftraggeber 12.12.2026). Wäre gewesen: Monate ab dem vierten als Listenzeilen ohne Bild (≈ 0,7–0,8 MB).
Tests: Seite rendert jede Karte genau einmal; Filter-Komponente (Logik rein, ohne Browser); `ROBOTS_GESPERRT` enthält
`/ausblick?`. Abnahme live: Größe messen, Filter im Browser prüfen (Handy und Desktop).

**Schritt 7 – Cursor-Prüfung der Umsetzung, Deploy, Search Console, Aufräumen.** Reihenfolge:
1. Cursor prüft den Code (Prüfauftrag wie Anhang A, gegen die Umsetzung), Befunde eingearbeitet.
2. Freigabe des Auftraggebers, dann Merge auf den Hauptbranch und Push = Deploy **mit Schalter aus**.
3. Live-Check bei Schalter aus: `/sitemap.xml` unverändert (Adressenzahl wie vorher), alle zehn `/sitemaps/<gruppe>.xml`
   liefern 200 und gültiges XML (damit ist auch geprüft, dass nginx die Adressen durchreicht); exakte Zahlen je Gruppe in
   die Historie (Abschnitt 5).
4. Rückfrage beim Auftraggeber, dann Schalter an (eigener Commit, Push = Deploy), Abnahme nach Abschnitt 7.
5. Dem Auftraggeber melden, dass `/sitemap.xml` den Index liefert – dann Search Console nach Abschnitt 8
   („Nach dem Umlegen des Schalters“).
6. Termine in CLAUDE.md „Aktueller Stand“ eintragen: Aufräumen nach 2 Wochen ohne Befund (alter Sitemap-Code und
   Schalter raus), Kontrolle `EVENTS_NAH_TAGE` und Search-Console-Zahlen nach 4 Wochen (E3).
Rückweg in jeder Phase: Schalter aus + Deploy (Sitemap; seit dem Entfernen des Schalters am 01.01.2027: Commit
zurücknehmen + Deploy), Commit von 6a zurücknehmen (`/ausblick`), `DROP TRIGGER` (E8).

## 7. Abnahme

- Vor dem Umlegen (Schalter aus): `/sitemap.xml` unverändert, alle zehn `/sitemaps/<gruppe>.xml` HTTP 200 (Schritt 7).
- `https://diesdas.events/sitemap.xml` liefert einen `<sitemapindex>` mit den Teil-Sitemaps, HTTP 200, `application/xml`.
- Jede Teil-Sitemap HTTP 200, gültiges XML, jede Adresse genau einmal über alle Teil-Sitemaps.
- `events` enthält kein Event jenseits von Tag 60 (außer laufenden) und je Reihe ab 3 Terminen nur den nächsten Termintag, `ausblick` enthält alle Karten-Ziele der Seite
  `/ausblick` (am 11.12.: 290) und deren weitere Termine sowie die nahen Ausblick-Events.
- Eine Reihe ab 3 Terminen, deren Termine alle nach Tag 60 liegen (ohne Ausblick), steht nur in `reihen` (S3).
- Stichprobe: 5 Adressen je Teil-Sitemap liefern HTTP 200 und sind indexierbar (kein noindex, Canonical = Adresse).
- Kein `changefreq`/`priority`; `lastmod` bei Orten und Events aus `inhalt_geaendert_am`.
- 503 bei Ladefehlern: durch die Tests aus Schritt 5 belegt (je Teil-Sitemap). Live wird kein Fehler erzwungen (es gibt
  keine Testumgebung); stattdessen live geprüft: keine Teil-Sitemap liefert 503 im Normalbetrieb, und die
  Weihnachtsmarkt- und Magazin-Gruppe liefern 200 (Cursor F-S6).
- `/ausblick` liefert jede Karte genau einmal, Größe live gemessen (Ziel ≈ 1,2 MB), Kategorie-Filter funktioniert.
- Zahlen je Gruppe in die Historie eintragen (vorher/nachher).
- Nach 2–4 Wochen in der Search Console: Anteil „Indexiert“ je Teil-Sitemap notieren (Erfolgsmessung, kein Abnahmekriterium).

## 8. Search Console (Auftraggeber)

**Sofort (vor dem Umbau, Auftraggeber):**
- `https://www.diesdas.events/sitemap.xml` entfernen (leitet nur um; doppelt eingereicht vermischt die Zahlen) –
  macht der Auftraggeber am 12.12.
- `https://diesdas.events/magazin/darts-wm-schauen-in-duesseldorf` aus den Sitemaps entfernen: Das ist ein Beitrag, keine
  Sitemap (daher Typ „Unbekannt“, 1 Fehler). Für einzelne Seiten ist die URL-Prüfung oben im Search-Console-Menü da
  („Indexierung beantragen“).

**Zwischen Deploy und Umlegen des Schalters (Schritt 7, Punkt 3): nichts in der Search Console tun.** `/sitemap.xml`
ist dann noch die alte Liste; die Teil-Sitemaps werden nur von mir per Abruf geprüft, **nicht** eingereicht.

**Nach dem Umlegen des Schalters**, sobald `https://diesdas.events/sitemap.xml` im Browser mit `<sitemapindex>` beginnt
(Cursor F-S3):

1. Die www-Fassung bleibt entfernt.
2. **Behalten und neu senden:** `https://diesdas.events/sitemap.xml` – „Sitemap hinzufügen“ mit derselben Adresse noch
   einmal absenden, damit Google den Index sofort neu liest. Die Teil-Sitemaps erscheinen darunter.
3. **Zusätzlich einzeln einreichen** (für die Filter im Bericht „Seitenindexierung“ je Gruppe):
   `https://diesdas.events/sitemaps/guides.xml`, `…/weihnachtsmaerkte.xml`, `…/orte.xml`, `…/magazin.xml`,
   `…/ausblick.xml`, `…/stadtteile.xml`. Die übrigen (`seiten`, `tage`, `reihen`, `events`) reichen über den Index.
4. **Behalten:** Magazin-RSS-Feed (Google liest Feeds häufiger als Sitemaps – gut für neue Beiträge).
5. **URL-Prüfung → „Indexierung beantragen“** (Kontingent etwa 10 am Tag): zuerst Weihnachtsmarkt-Hub, dann die
   meistgesuchten Märkte, dann die Magazin-Beiträge. Das macht der Auftraggeber schon – weiter so.
6. **Crawling-Statistiken prüfen** (Einstellungen → Crawling-Statistiken): Hoststatus und Anteil 5xx/429 an den Tagen
   06.11., 23.11. und 11.12., außerdem 429 generell (Bremse, siehe Risiken/Cursor S9). Liegt der Anteil hoch, erklärt das die gedrosselte Abrufrate besser als jede Sitemap; dann hat
   der Plan Ausfallsicherheit Vorrang.
7. Nach 2–4 Wochen je Teil-Sitemap „Indexiert / Nicht indexiert“ notieren (Abnahme, letzter Punkt).

## 9. Risiken

- **Event-Seiten jenseits von Tag 60 (ohne Ausblick) und weitere Serien-Termine werden später gefunden.** Gewollt; sie bleiben über Tages-, Kategorie-, Stadtteil- und
  Ortsseiten verlinkt. Wenn Event-Seiten Besucher aus der Suche bringen sollen, zeigt die Search Console das nach einigen
  Wochen (Leistung, Filter `/event/`); dann F1 neu entscheiden.
- **Ausblick-Regel ändert sich** → Sitemap ändert sich mit (gewollt, E4).
- **Trigger auf `orte` und `events`** (E8, schon aktiv): Ein Fehler im Trigger würde Speichern im Admin und Scraper-Läufe
  blockieren. Deshalb setzen die Trigger nur ein Datum (keine Prüfungen, kein RAISE) und vergleichen über `to_jsonb`
  (fehlende Spalten stören nicht). Beim nächsten Scraper-Lauf und nächsten Admin-Speichern auf Fehler achten; Rückweg
  per `DROP TRIGGER` (E8).
- **503 bei Ladefehlern** könnte bei Dauerfehlern Google die Teil-Sitemap länger nicht lesen lassen – dann ist die
  Website ohnehin gestört; die Lauf-Warnungen melden Supabase-Fehler schon heute.
- **Bremse/429 für Googlebot (Cursor S9):** Die IP-Bremse im Proxy (120 Abrufe/min je Adresse) gilt auch für Googlebot
  auf `/guides…` und `/ausblick`. Das könnte das Abrufen der dauerhaften Seiten stärker bremsen als die Sitemap. Kein
  Umbau in diesem Plan: Nach dem Deploy in den Crawling-Statistiken (Abschnitt 8, Punkt 6) den Anteil 429 prüfen; ist er
  nennenswert, folgt ein eigener kleiner Plan (großzügigere Grenze oder verifizierte Suchmaschinen-Bots schonen).
- **Cache:** Teil-Sitemaps nutzen die gecachten Pools (10–15 min). Ein Event, das gerade aus dem Ausblick fällt (z. B.
  abgesagt), steht höchstens so lange noch drin.

## 10. Offene Fragen an den Auftraggeber

Alle Fragen sind beantwortet (12.12.2026):

- **F1:** Nahe Events **60 Tage** mit Serienregel (E3, E3a), Kontrolle nach 4 Wochen.
- **F2:** Stadtführungen ohne eigene Regel, **über die Serienregel E3a**.
- **F3:** Reihen mit wenigen Terminen **kein noindex**, nur nicht in der Sitemap; sie kommen von selbst zurück (E5).
- **F4:** Ehrliches `lastmod` auch für Event-Seiten (bisher Anlagedatum, Änderungen wie Verlegung oder Absage blieben
  unsichtbar) **jetzt mit lösen** (E8). Empfehlung war „später“, weil `lastmod` nur erneute Abrufe steuert; der
  Auftraggeber wollte es gleich erledigt haben.
- **F5:** SQL `database/sitemap_lastmod_2026-12-12.sql` (Orte und Events) – **ausgeführt am 12.12.2026, 8/8 ok**.

## 11. Historie

- 11.12.2026: Analyse (Live-Sitemap, Vollzählung der Reihen, Stichproben der Verlinkung, Code) und Entwurf. Nicht gebaut.
  Exakte Zahlen für `events` und `ausblick` fehlen noch: Die lokale `web/.env.local` hat keinen gültigen Supabase-Schlüssel
  („Invalid API key“), deshalb Schätzung aus der Live-Sitemap und der Seite `/ausblick`; Messung in Schritt 3.
- 12.12.2026: Search Console: Sitemap ohne www jetzt „Erfolgreich“ (6.817), www-Fassung wird entfernt, versehentlich als
  Sitemap eingereichter Magazin-Beitrag ebenfalls. Auftraggeber: Weihnachtsmarkt-Verlinkung erst nächste Saison;
  Ausblick-Verlinkung (Kopfnavigation, Startseite) reicht – Schritt 6 nur noch Prüfung des Seitengewichts, F6 entfällt.
- 12.12.2026: Auftraggeber findet 14 Tage zu knapp. Neu: E3 mit 28 Tagen plus Serienregel E3a (Befund 3.7: 216 Reihen
  tragen rund 2.700 Termine); F1–F3 mit Empfehlung, F4 erklärt. `/ausblick`-Gewicht untersucht (3.8: doppelte Liste,
  76 % Datenpaket), Schritt 6 neu als Umbau 6a (Filter im Browser) und optional 6b; E12. Schritte 2/3 getauscht (Reihen-
  Zählung zuerst, weil E3a sie braucht).
- 12.12.2026: Auftraggeber entscheidet: F1 60 Tage (statt 28), F2 über Serienregel, F3 kein noindex (Reihen kommen
  automatisch zurück), F4 jetzt, F5 SQL ausführen, 6a ja, 6b nein. SQL `database/sitemap_lastmod_2026-12-12.sql`
  geschrieben (Spalte `inhalt_geaendert_am` mit Trigger in `orte` und `events`), noch nicht von Cursor geprüft.
- 12.12.2026: SQL vom Auftraggeber ausgeführt, Kontrollblock 8/8 ok (Spalten da, keine leeren Werte, beide Trigger aktiv,
  `trg_orte_aktualisiert` wieder aktiv, `aktualisiert_am` unverändert). Plan fertig, Prüfauftrag für Cursor aktualisiert.
- 12.12.2026: Cursor-Prüfung `docs/cursor-pruefung-sitemap-plan-2026-12-11.md`: „umsetzungsreif: ja“, Befunde S1–S10
  (4 mittel, 6 niedrig). Eingearbeitet: S1 Zählregel E5 (nicht abgesagt, heute bis Tag 365, Pool ∪ Fernpool), S2 ein
  Handler statt `sitemap.ts` + `route.ts` (E10, E11, Schritt 1), S3 Fern-Reihe nur in `reihen` (E3a, Test, Abnahme),
  S4 Ausblick auf ungebündelte Zeilen, exklusive Zuordnung (E4), S6 Fehler ≠ leer (E9, Schritt 5), S7 `data-kategorie`
  (6a), S5 `kein_club` bewusst belassen (Schritt 4), S9 Bremse/429 als Risiko mit Crawl-Check. S8, S10 ohne Änderung.
  Details Anhang B.
- 12.12.2026: Eigene Lückenprüfung vor der finalen Cursor-Prüfung (Auftraggeber: „bulletproof“). Präzisiert, ohne
  Entscheidungen zu ändern: eindeutige Zuordnungsreihenfolge je Event und gemischte Reihen (E3a), Tagesgrenzen (E3),
  Teil-Sitemaps auch bei Schalter aus erreichbar, damit vor dem Umlegen live geprüft und gezählt wird (E10, Abschnitt 5,
  Schritt 7), HTTP-Antworten, Cache-Kopf und Format (E11), 6a ohne Schalter als eigener Commit (Schritt 6), Ablauf und
  Rückweg von Deploy und Schalter (Schritt 7). Finaler Prüfauftrag Anhang C.
- 12.12.2026: Finale Cursor-Prüfung `docs/cursor-pruefung-sitemap-plan-final-2026-12-12.md`: „umsetzungsreif: nein“,
  3 mittlere Befunde, 5 niedrige. Eingearbeitet: F-S1 Tabelle der Fehlerkennzeichen je Teil-Sitemap in E9, neue
  `…MitStatus`-Lader für Guides, Weihnachtsmärkte und Magazin (alte Funktionen bleiben als Hülle), Schritt 5; F-S2
  konkrete Stellen für `inhalt_geaendert_am` (`daten.ts` neue erste Variante, `orte.ts` `SPALTEN`, Typen,
  Normalisierung), Spalten werden nie gelöscht (Schritt 4); F-S3 Search Console erst nach dem Umlegen des Schalters
  (Abschnitt 8, Schritt 7); F-S4 Handler ohne `"use cache"` (E11); F-S5 Sortierung „früheste Uhrzeit“ (E3a); F-S6 503 in
  der Abnahme über Tests (Abschnitt 7); F-S7 Test ohne `changefreq`/`priority` (Schritt 4); F-S8 ohne JavaScript kein
  Filter (6a). Anhang B um die finale Prüfung ergänzt, Nachprüfauftrag Anhang D.
- 12.12.2026: Cursor-Nachprüfung `docs/cursor-nachpruefung-sitemap-plan-2026-12-12.md`: F-S1–F-S8 erledigt,
  **„umsetzungsreif: ja“**. Neuer Befund N1 (niedrig, Ladefunktionen-Spalte der E9-Tabelle unscharf) eingearbeitet;
  dabei ergänzt, dass `events` für den Ausblick-Ausschluss auch `spielstaettenLaden` braucht (503 bei `stand.fehler`).
  Wartet auf die Freigabe zum Bau.
- 12.12.2026: **Freigabe zum Bau** (Auftraggeber: „Ja, freigeben“). Zweig vorher mit dem Live-Stand
  `origin/claude/setup-project-structure-5QNOf` zusammengeführt (Commit 548e08e). Gebaut:
  - **Schritte 1–5** (Commit 5f6733d): `web/app/sitemap.ts` gelöscht, die bisherige Logik unverändert als
    `web/lib/sitemap-alt.ts` (`alteSitemap`); ein Handler `web/app/sitemap.xml/route.ts` (Schalter aus: altes `<urlset>`,
    an: Index), `web/app/sitemaps/[datei]/route.ts`, reine Bausteine `web/lib/sitemap.ts` (XML, `reihenTermine`,
    `eventsZuordnen`, `EVENTS_NAH_TAGE`, `REIHE_MIN_TERMINE`), Laden je Gruppe `web/lib/sitemap-gruppen.ts`, Antworten
    `web/lib/sitemap-antwort.ts`, Schalter `SITEMAP_AUFGETEILT = false`. Beide Handler rufen zuerst `connection()` auf
    (nie beim Build vorrendern). `istAusblickEvent` in `web/lib/ausblick.ts`. `…MitStatus`-Lader in `orte.ts`
    (`orteLadenMitStatus`, `clubOrteLadenMitStatus`, Typ `MitStatus`), `spielplaetze-daten.ts`, `weihnachtsmaerkte-daten.ts`,
    `magazin-daten.ts`, `guide-stadtteile.ts` (`hubOrteMitStatus`); alte Funktionen als Hülle. `inhalt_geaendert_am` in
    `daten.ts` (neue erste Variante, auch in `spaltenFehlt`), `orte.ts` (`SPALTEN`, `normalisieren`), `typen.ts`;
    `EXTRAS_FELDER` exportiert (Test gegen die SQL).
  - **Schritt 6a** (Commit 4238be9): `/ausblick` ohne `searchParams`, Liste einmal, Filter `components/ausblick-filter.tsx`
    mit CSS-Regeln aus `lib/ausblick-filter.ts`, `EventKarte` mit `mitKategorie`, `/ausblick?` in `ROBOTS_GESPERRT`.
  - **Kleine Abweichungen vom Plantext:** `/orte` bekommt jetzt ein `lastmod` (jüngstes `inhalt_geaendert_am` seiner
    indexierbaren Ortsseiten, wie bei den Hubs); die Weihnachtsmarkt-Gruppe hängt nicht mehr davon ab, dass Restaurants
    geladen sind (vorher stand der Hub im Guide-Block). Unerwartete Fehler (nicht nur Ladefehler) liefern ebenfalls 503.
  - **Prüfung:** `npm test` 1.073 grün (neu: `tests/sitemap-zuordnung.test.ts`, `tests/ausblick-filter.test.tsx`,
    `tests/sitemap.test.ts` neu), `tsc` ohne Fehler, ESLint für alle geänderten Dateien sauber (3 Fehler in
    `components/cookie-banner.tsx` und `deploy/jail-shim.cjs` bestehen schon auf dem Hauptbranch). `npm run build`:
    Kompilieren und TypeScript ok; das Vorrendern bricht **lokal** ab, weil `web/.env.local` keinen gültigen
    Supabase-Schlüssel hat (kurz gecachte Fehlerantworten gelten als ungecacht). Gegenprobe mit dem Stand vor dem Umbau
    (548e08e): bricht genauso ab (`/ausblick`, `/guides/clubs`, `/guides/kneipen-bars`, alte `/sitemap.xml`) – kein Befund
    des Umbaus. Auf dem Server baut der Deploy mit gültigen Schlüsseln.
  - **Exakte Zahlen (Abschnitt 5):** lokal nicht messbar (Schlüssel), daher wie vorgesehen in Schritt 7 live.
- 13.12.2026: **Cursor-Prüfung des Codes** (`docs/cursor-pruefung-sitemap-code-2026-12-12.md`, „deployreif: nein“)
  eingearbeitet:
  - **C1 (mittel):** `reihen` lieferte bei Spielstätten-Fehler 503, E9 sieht das nur für `events`/`ausblick` vor. Jetzt
    `reihenDaten()` (Pool + Fernpool, Zählung) getrennt von `eventDaten()` (zusätzlich Spielstätten); Test angepasst.
  - **C2 (niedrig):** `beitraegeLadenMitStatus`/`autorenLadenMitStatus` cachen Fehler nur kurz (`FEHLER_CACHE`,
    wie `KURZ` in `orte.ts`).
  - **C3 (niedrig):** Klick-Logik des Filters rein ausgelagert (`klickAbfangen`, `filterWaehlen` in
    `lib/ausblick-filter.ts`) und getestet.
  - Testlücke aus Prüffrage 7: `MAGAZIN_VERLINKT` aus → leere Teil-Sitemap mit 200 (auch bei Ladefehler) getestet.
  - `npm test` 1.076 grün, `tsc` und ESLint der geänderten Dateien ohne Befund.
- 13.12.2026: **Cursor-Nachprüfung des Codes:** C1–C3 und die Testlücke korrekt behoben, keine neuen Befunde,
  **„deployreif: ja“** (Abschnitt „Nachprüfung 13.12.2026“ in `docs/cursor-pruefung-sitemap-code-2026-12-12.md`).
- 13.12.2026: **Deploy mit Schalter aus** (Freigabe Auftraggeber: „Ja, deployen“). Vorher den Live-Stand erneut in den
  Zweig geholt (12 Commits Magazin/App, ohne Konflikt, Commit 098727a), Tests 1.076 grün; Push auf den Hauptbranch, Lauf
  „Deploy auf Server“ grün. **Live-Check (Schritt 7 Punkt 3, Abnahme Abschnitt 7):**
  - `/sitemap.xml`: unverändert das alte `<urlset>`, 6.954 Adressen, dieselben wie vor dem Deploy (0 fehlen, 0 neu),
    `application/xml; charset=utf-8`, `public, max-age=600`.
  - Alle zehn Teil-Sitemaps HTTP 200, gleicher Content-Type und Cache-Kopf, kein `changefreq`/`priority`;
    `/sitemaps/quatsch.xml` → 404. Über alle Teil-Sitemaps 3.350 Adressen, **keine doppelt**.
  - **Exakte Zahlen** (13.12.): `seiten` 22 · `tage` 14 · `stadtteile` 18 · `guides` 737 · `weihnachtsmaerkte` 18 ·
    `orte` 239 · `magazin` 21 → **dauerhaft 1.069, genau dieselben Adressen wie in der alten Sitemap**; `reihen` 273
    (alt 535) · `events` 1.132 (Schätzung 1.200–1.650) · `ausblick` 876 (Schätzung 550–700) → events + ausblick 2.008,
    unter der Grenze 2.500, keine Rückfrage zu `EVENTS_NAH_TAGE` nötig. Summe **3.350 statt 6.954** (−52 %); Anteil der
    dauerhaften Seiten 32 % (vorher 15 %), mit Ausblick 58 %. Alle Event-Adressen der Teil-Sitemaps standen schon in der
    alten Sitemap.
  - `events`: kein Termin nach Tag 60 (Datum im Slug geprüft). `ausblick` enthält alle 318 Karten-Ziele von `/ausblick`.
  - Stichprobe 5 Adressen je Teil-Sitemap: alle HTTP 200, Canonical = Adresse, kein noindex.
  - `/ausblick`: 941 KB (vorher ≈ 2,6 MB, Ziel ≈ 1,2 MB), 318 Karten, jede genau einmal; Filter im Browser geprüft
    (Sport: 47 Karten in 5 Monaten, Adresse `?kategorie=sport`, „Alle“ zurück auf 318); `/ausblick?kategorie=…` hat
    Canonical `/ausblick`, robots.txt sperrt `/ausblick?`.
  - Search Console: nichts tun bis zum Umlegen (Abschnitt 8).
- 13.12.2026: **Schalter an** (Freigabe Auftraggeber: „Ja, Schalter an“), Commit efb1285, Deploy grün. Live:
  `/sitemap.xml` liefert den `<sitemapindex>` mit den zehn Teil-Sitemaps (HTTP 200, `application/xml; charset=utf-8`,
  `public, max-age=600`, jede mit `lastmod`); www leitet per 301 dorthin, robots.txt nennt weiter
  `https://diesdas.events/sitemap.xml`. Alle zehn Teil-Sitemaps erneut HTTP 200, zusammen 3.350 Adressen, keine doppelt
  (Zahlen wie beim Check mit Schalter aus). Dem Auftraggeber die Search-Console-Schritte aus Abschnitt 8 gemeldet.
  Termine in CLAUDE.md: Aufräumen (alter Sitemap-Code, Schalter) frühestens 27.12.2026 bei zwei Wochen ohne Befund;
  Kontrolle `EVENTS_NAH_TAGE` und Indexierung je Teil-Sitemap am 10.01.2027.

- 01.01.2027: **Aufräumen (Schritt 7 Punkt 6)** auf Wunsch des Auftraggebers („alten Sitemap-Code bitte entfernen“),
  19 Tage nach dem Umlegen ohne Befund: `web/lib/sitemap-alt.ts` gelöscht, Schalter `SITEMAP_AUFGETEILT` aus
  `web/lib/schalter.ts` entfernt, `/sitemap.xml` liefert nur noch den Index. `ausMetadaten` ohne Parameter `altangaben`,
  `SitemapEintrag` und `urlsetXml` ohne `changefreq`/`priority` (schrieb nur die alte Sitemap). Tests: der Block „Schalter
  aus“ entfällt; „dauerhafte Seiten wie bisher“ verglich die Teil-Sitemaps mit der alten Sitemap und prüft jetzt gegen
  die feste Liste `DAUERHAFT` (genau deren bisheriger Stand, 35 Adressen der Attrappe) plus ausdrücklich: dünne
  Spielplätze, Weihnachtsmärkte ohne Zeiten und Häuser ohne kommende Events stehen nirgends. vitest 1.679 grün, tsc
  sauber, eslint ohne Befund, Build mit Live-Daten 205 Seiten. Lokal gestartet: Index und alle zehn Teil-Sitemaps mit
  genau denselben Adresszahlen wie live (10 / 22 / 14 / 22 / 742 / 18 / 239 / 23 / 307 / 1.441 / 678). Rückweg ab jetzt:
  Commit zurücknehmen + Deploy. Code-Prüfung Cursor Anhang G.
- 02.01.2027: Cursor-Prüfung des Aufräumens (`docs/cursor-pruefung-sitemap-aufraeumen-2027-01-01.md`) „pushfähig: ja“,
  drei niedrige Befunde eingearbeitet: G1 und G2 – der Routen-Test prüft wieder, dass das abgelaufene Event in keiner
  Teil-Sitemap steht, und die Kopfzeilen der 200-Antworten (`Content-Type`, `Cache-Control`) an Index und Teil-Sitemap;
  G3 – der Rückweg am Ende von Schritt 7 nennt jetzt zusätzlich „Commit zurücknehmen + Deploy“ (E10 bleibt als damalige
  Entscheidung stehen).
---

## Anhang A – Prüfauftrag für Cursor (Plan)

```
Du prüfst einen Plan für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4 unter web/).
Lies zuerst CLAUDE.md und dann docs/plan-sitemap-indexierung-2026-12-11.md. Antworte auf Deutsch.

Ziel des Plans: Die Sitemap wird ein Sitemap-Index mit Teil-Sitemaps je Gruppe; kurzlebige Event-Seiten stehen nur noch
60 Tage im Voraus drin (Serien nur über ihre Reihe und den nächsten Termin), Ausblick-Events dagegen bis zu ihrem Termin;
dünne Reihen fliegen raus; lastmod wird ehrlich; /ausblick liefert seine Liste nur noch einmal aus.

Prüfe gegen den Code (nicht gegen Annahmen):
- web/app/sitemap.ts (heutige Sitemap), web/app/robots.ts, web/lib/seo.ts (ROBOTS_GESPERRT)
- web/lib/ausblick.ts (ausblickAuswahl, ausblickBuendeln), web/lib/ableitungen.ts (grundstufe, istStamm),
  web/lib/quellen-rang.ts, web/app/ausblick/page.tsx, web/components/ausblick-box.tsx
- web/lib/daten.ts (eventPoolLaden, fernPoolLaden, FERN_AB_TAG, Fehler- und Beispieldaten-Verhalten)
- web/lib/abgelaufen.ts, web/app/event/[kategorie]/[slug]/page.tsx (noindex nach 30 Tagen), web/proxy.ts (301/410/404,
  Matcher, Bremse), web/lib/seo-entscheidungen.ts
- web/app/reihe/[slug]/page.tsx, web/lib/reihen.ts
- database/sitemap_lastmod_2026-12-12.sql (am 12.12.2026 schon ausgeführt), database/schema_orte.sql,
  database/orte_spielstaetten_2026-11-19.sql (trg_orte_schutz), database/client.py (_anreicherungs_update_bauen),
  web/lib/orte.ts (SPALTEN, EXTRAS_FELDER), die Guide-Detailseiten unter web/app/guides/ und web/app/orte/[slug]/
- web/components/karten.tsx (EventKarte) für Schritt 6a
- web/tests/sitemap.test.ts
- node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-sitemaps.md und
  .../03-file-conventions/01-metadata/sitemap.md (Next.js 16: Sitemap-Index, Route-Handler unter einem Pfad mit .xml)

Fragen:
1. Trifft E4 genau die Auswahl des Ausblicks (gleiche Bedingungen, gleiche Datenquelle), auch für Events, die schon
   näher als 61 Tage sind? Fehlen im Nah-Pool Felder, die ausblickAuswahl braucht (ort_id, Quellen-Rang, …)?
   Gibt es Ausblick-Events, die durch die Regel E3/E3a/E4 in keiner oder in zwei Teil-Sitemaps landen? Ist die
   Serienregel E3a mit der Reihen-Zählung von E5 widerspruchsfrei (z. B. Reihe mit Terminen teils im Ausblick)?
2. Ist E11 in Next.js 16.4 so umsetzbar: web/app/sitemap.xml/route.ts als Index (Konflikt mit web/app/sitemap.ts?),
   web/app/sitemaps/[datei]/route.ts für /sitemaps/<gruppe>.xml, Caching mit cacheComponents/"use cache",
   Statuscode 503 (E9)? Greift der Proxy-Matcher oder robots.txt irgendwo ungewollt?
3. Stimmen die Zahlen in Abschnitt 3 und 5 mit der Logik überein (z. B. 60-Tage-Regel mit dem Event-Pool und laufenden
   Events; Serienregel E3a; Reihen-Zählung über Pool und Fernpool wie reiheLaden)? Was passiert mit einer Reihe ab 3
   Terminen, deren nächster Termin erst nach Tag 60 liegt?
4. E8: Prüfe database/sitemap_lastmod_2026-12-12.sql (Spalte inhalt_geaendert_am mit Trigger in orte und events). Sie
   ist bereits ausgeführt; Korrekturen also als neue, wiederholbare SQL-Datei vorschlagen, nicht als Änderung der alten.
   Ist sie sicher (Admin-Speichern, trg_orte_schutz, trg_orte_aktualisiert, Upserts des Scrapers in database/client.py,
   RLS, DISABLE/ENABLE TRIGGER in der Transaktion, Wiederholbarkeit, Kontrollblock)? Welche Felder fehlen in den Listen
   „sichtbar“ oder gehören nicht hinein (gegen web/lib/orte.ts, die Guide-Detailseiten und die Event-Seite)? Gibt es
   Jobs, die ein sichtbares Feld bei jedem Lauf neu schreiben (z. B. Beschreibung, Öffnungszeiten), sodass das Datum
   trotzdem ständig springt?
5. E9: Ist 503 für eine Teil-Sitemap bei Ladefehlern die richtige Wahl, oder gibt es einen Fall, in dem das schadet
   (z. B. dauerhaft leere, aber korrekte Gruppe wie Weihnachtsmärkte nach der Saison oder Magazin ohne Beiträge)?
6. Abschnitt 8: Ist die Anleitung für die Search Console richtig (Index plus einzelne Teil-Sitemaps, www-Fassung
   entfernen, Feed behalten)?
7. Schritt 6a/E12: Lässt sich /ausblick in Next.js 16 mit cacheComponents so umbauen (kein searchParams, Filter im
   Browser, Fallback ohne JavaScript), ohne dass Metadaten, JSON-LD oder die Startseiten-Box leiden? Stimmt die Ursache
   der 2,6 MB (3.8)?
8. Fehlt etwas, das das Ziel (schneller indexierte Guides, Weihnachtsmärkte, Orte, Magazin, Ausblick-Events) stärker
   beeinflusst als die Sitemap – im Code sichtbar (z. B. Canonical, interne Links, Seitengröße, Bremse/429 für Googlebot)?

Schreibe das Ergebnis nach docs/cursor-pruefung-sitemap-plan-2026-12-11.md: Befunde nummeriert (S1, S2, …) mit
Schwere (hoch/mittel/niedrig), Fundstelle (Datei:Zeile), Begründung und Vorschlag. Am Ende eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan.
```

## Anhang B – Cursor-Befunde und Umgang (Prüfung 12.12.2026)

| Befund | Schwere | Umgang |
|---|---|---|
| S1 Reihen-Zählung ≠ Reihen-Seite | mittel | Zählregel in E5 festgelegt (nicht abgesagt, heute bis Tag 365, Pool ∪ Fernpool, gebündelt); Abweichung zur Reihen-Seite bewusst; Tests in Schritt 2 |
| S2 `sitemap.ts` und `sitemap.xml/route.ts` parallel | mittel | E10/E11/Schritt 1: ein Handler, `sitemap.ts` wird gelöscht, alte Logik in `web/lib/sitemap.ts`; Build mit Schalter aus und an |
| S3 Reihe ≥ 3, nächster Termin nach Tag 60 | mittel | E3a, Test in Schritt 3, Abnahme: nur `reihen` |
| S4 Ausblick auf `alle` statt `events` | niedrig | E4: `istAusblickEvent` auf `pool.alle ∪ fern.alle`, erst `ausblick`, dann `events`; Test |
| S5 `kein_club` nicht im Trigger | niedrig | bewusst belassen, bei einer Folge-SQL mit aufnehmen (Schritt 4) |
| S6 503 nur bei Fehler, nicht bei leer | niedrig | E9 präzisiert, Test in Schritt 5; erst mit F-S1 (Fehlerkennzeichen für Guides, Weihnachtsmärkte, Magazin) vollständig |
| S7 6a umsetzbar, `data-kategorie` fehlt | niedrig | 6a ergänzt |
| S8 Search Console | niedrig | keine Änderung |
| S9 Bremse/429 für Googlebot | mittel | Risiko + Crawl-Check (Abschnitt 8, Punkt 6); bei Bedarf eigener Plan, blockiert diesen nicht |
| S10 Zahlen | niedrig | keine Änderung (Schätzungen werden in Schritt 3 gemessen) |

Finale Prüfung (`docs/cursor-pruefung-sitemap-plan-final-2026-12-12.md`, „umsetzungsreif: nein“):

| Befund | Schwere | Umgang |
|---|---|---|
| F-S1 Fehlerkennzeichen fehlen bei Guides, Weihnachtsmärkten, Magazin | mittel | E9 Tabelle je Teil-Sitemap, `…MitStatus`-Lader, Schritt 5 mit Tests |
| F-S2 welche Selects `inhalt_geaendert_am` brauchen | mittel | Schritt 4: `daten.ts` (neue erste Variante), `orte.ts` (`SPALTEN`), Typen, Normalisierung; Spalten bleiben |
| F-S3 Search Console vor/nach Schalter | mittel | Abschnitt 8 und Schritt 7: erst nach dem Umlegen, vorher nichts |
| F-S4 Cache vs. 503 | niedrig | E11: Handler ohne `"use cache"` |
| F-S5 „früheste Uhrzeit“ bei fehlender Uhrzeit | niedrig | E3a Punkt 5: Sortierregel |
| F-S6 503 nicht in der Abnahme | niedrig | Abschnitt 7: über Tests belegt, live nur Normalbetrieb |
| F-S7 kein Test für E6 | niedrig | Schritt 4 Test |
| F-S8 Filter ohne JavaScript | niedrig | 6a: ohne JavaScript kein Filter, ausdrücklich |

## Anhang C – Finaler Prüfauftrag für Cursor (vor der Freigabe zum Bau)

```
Du machst die finale Prüfung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4 unter
web/). Der Plan liegt im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a (Branch
claude/sitemap-indexierung-5db25a, nicht gepusht) – arbeite in diesem Ordner, nicht im Hauptordner.
Lies CLAUDE.md, docs/plan-sitemap-indexierung-2026-12-11.md (vollständig, inkl. Anhang B) und deine erste Prüfung
docs/cursor-pruefung-sitemap-plan-2026-12-11.md. Antworte auf Deutsch.

Maßstab: Nach diesem Plan soll ein Entwickler bauen können, ohne eine einzige Rückfrage zu stellen. Jede Unklarheit,
jeder Widerspruch, jede Lücke ist ein Befund – auch kleine. Prüfe gegen den Code, nicht gegen Annahmen.

Prüfe insbesondere:
1. Erste Prüfung: Ist jeder Befund S1–S10 so eingearbeitet, dass er beim Bau nicht mehr falsch gemacht werden kann?
   Nenne jeden, bei dem das nicht so ist.
2. Eindeutigkeit der Zuordnung: Spiele die Zuordnungsreihenfolge aus E3a (Punkte 1–5) für jeden denkbaren Fall durch und
   nenne jeden Fall, für den das Ergebnis nicht eindeutig folgt – mindestens: Event ohne Reihe Tag 0/60/61/365; laufendes
   Event mit datum gestern und datum_bis in 3 Wochen; laufendes Ausblick-Event; Reihe mit 2/3 Terminen; Reihe mit 3
   Terminen, davon einer abgesagt; Reihe mit mehreren Uhrzeiten am selben Tag; Reihe nur nach Tag 60; Reihe nur aus
   Ausblick-Terminen; gemischte Reihe; Reihe, deren Termine teils nach Tag 365 liegen; Event mit reihe_id, dessen Reihe
   keine Reihen-Seite hat (gibt es das?); abgelehntes Event; Event mit fehlender ort_id; Beispieldaten statt Supabase.
   Passt die Zählung E5 zu dem, was der Code als Reihe kennt (web/lib/reihen.ts, reihe_id, buendeln)?
3. Jede Entscheidung E1–E12 → hat sie einen Schritt, der sie baut, einen Test, der sie prüft, und einen Punkt in der
   Abnahme (Abschnitt 7)? Liste fehlende Zuordnungen.
4. Zahlen: Sind die Werte in Abschnitt 3 und 5 untereinander und mit Abschnitt 1, 2 und der Historie stimmig (Summen,
   Anteile, Tage 14/28/60)? Steht irgendwo noch ein überholter Stand (14 Tage, 28 Tage, „Vorschlag“, „Empfehlung“ als
   offene Frage, SQL „noch auszuführen“)?
5. Technik (E10, E11, Schritt 1): ein Route-Handler web/app/sitemap.xml/route.ts statt web/app/sitemap.ts, Handler
   web/app/sitemaps/[datei]/route.ts mit Endung .xml im Parameter, mit cacheComponents in Next.js 16.4: Wie wird der
   Handler gecacht, und kann er trotzdem je Abruf zwischen 200 und 503 entscheiden? Sind Cache-Control-Kopf und
   Retry-After (E11) damit vereinbar? Lies dazu node_modules/next/dist/docs/ (Route Handlers, cacheComponents,
   "use cache", sitemap). Ist der Schalter (Konstante in web/lib/schalter.ts) so überhaupt umlegbar, wie Schritt 7 es
   beschreibt? Ist „Teil-Sitemaps auch bei Schalter aus erreichbar“ (E10) unschädlich?
6. Fehlerfälle (E9): Für jede der zehn Teil-Sitemaps – welche Ladefunktion, welches Fehlerkennzeichen gibt es im Code
   wirklich (pool.fehler, pool.quelle, fern.fehler, spielstaettenLaden().fehler, Magazin, Guides, Weihnachtsmärkte)?
   Gibt es eine Ladefunktion ohne Fehlerkennzeichen, sodass „Fehler ≠ leer“ nicht umsetzbar ist? Was liefert der Index,
   wenn das lastmod-Laden fehlschlägt?
7. lastmod (E8, Schritt 4): Die SQL database/sitemap_lastmod_2026-12-12.sql ist live. Liest der Plan die Spalten
   richtig (SPALTEN_VARIANTEN in web/lib/daten.ts, Orte-Laden in web/lib/orte.ts und den *-daten.ts der Guides)? Welche
   Ladefunktionen müssen die Spalte zusätzlich selektieren, und fehlt das im Plan? Ist der geplante Test „extras-Liste im
   SQL deckt EXTRAS_FELDER ab“ so umsetzbar?
8. /ausblick (Schritt 6a): Reicht die Beschreibung, um ohne Rückfrage zu bauen (Filter, Monatsgruppen ausblenden,
   Chip-Zahlen, Verhalten ohne JavaScript, ROBOTS_GESPERRT, Canonical, JSON-LD, Startseiten-Box)?
9. Ablauf und Rückweg (Schritt 7): Ist die Reihenfolge Deploy mit Schalter aus → Live-Check → Schalter an vollständig
   und sicher? Gibt es für jede Änderung (Sitemap, /ausblick, Trigger) einen funktionierenden Rückweg? Widerspricht
   etwas CLAUDE.md (Push = Deploy, Schalter, Sprache, Supabase-CLI, Pläne nicht still ändern)?
10. Search Console (Abschnitt 8): Stimmen die Schritte, auch die Reihenfolge relativ zum Umlegen des Schalters?
11. Alles andere, was ein Entwickler fragen müsste oder falsch machen könnte.

Schreibe das Ergebnis nach docs/cursor-pruefung-sitemap-plan-final-2026-12-12.md: Befunde nummeriert (F-S1, F-S2, …)
mit Schwere (hoch/mittel/niedrig), Fundstelle (Datei:Zeile oder Plan-Abschnitt), Begründung und konkretem
Formulierungsvorschlag für den Plan. Dann je Prüfpunkt 1–11 eine Kurzantwort. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“ – „ja“ nur, wenn kein Befund mit Schwere hoch oder mittel offen ist.
Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang D – Nachprüfauftrag für Cursor (nach der finalen Prüfung)

```
Kurze Nachprüfung für das Projekt DiesDasDüsseldorf. Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a (Branch claude/sitemap-indexierung-5db25a), nicht im
Hauptordner. Antworte auf Deutsch.

Lies docs/cursor-pruefung-sitemap-plan-final-2026-12-12.md (deine finale Prüfung, „umsetzungsreif: nein“) und danach
docs/plan-sitemap-indexierung-2026-12-11.md, vor allem: E3a Punkt 5, E9 (Tabelle der Fehlerkennzeichen), E11
(Antworten), Schritt 4, Schritt 5, Schritt 6a, Schritt 7, Abschnitt 7, Abschnitt 8, Historie (letzter Eintrag) und
Anhang B (Tabelle der finalen Prüfung).

Prüfe gegen den Code (web/lib/orte.ts, web/lib/spielplaetze-daten.ts, web/lib/weihnachtsmaerkte-daten.ts,
web/lib/magazin-daten.ts, web/lib/kneipen-daten.ts, web/lib/clubs-daten.ts, web/lib/guide-stadtteile.ts,
web/lib/daten.ts, web/lib/typen.ts, web/lib/spielstaetten-daten.ts, web/app/sitemap.ts):
1. Ist jeder Befund F-S1 bis F-S8 so eingearbeitet, dass ein Entwickler ohne Rückfrage bauen kann? Je Befund: „erledigt“
   oder „nicht erledigt“ mit Grund.
2. F-S1: Deckt die Tabelle in E9 jede Ladefunktion ab, die die heutige web/app/sitemap.ts je Gruppe aufruft (auch
   hubOrte, kommendeJeOrt, ortZeileLaden, magazinHeute)? Ist das Muster „…MitStatus + alte Funktion als Hülle“ mit
   "use cache" und cacheTag umsetzbar, ohne Aufrufer zu ändern? Ergibt sich die Guide-Gruppe vollständig aus den
   genannten Listen?
3. F-S2: Sind alle Selects genannt, über die Pool, Fernpool, Guides, Weihnachtsmärkte und Ortsseiten geladen werden? Ist
   „orte.ts ohne Spalten-Fallback, Spalte wird nie gelöscht“ vertretbar?
4. F-S3: Ist die Reihenfolge Deploy (Schalter aus) → Live-Check → Schalter an → Search Console jetzt eindeutig?
5. Sind durch die Änderungen neue Widersprüche oder Lücken entstanden (auch zu CLAUDE.md)?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-sitemap-plan-2026-12-12.md: neue Befunde nummeriert (N1, N2, …) mit
Schwere, Fundstelle, Begründung und Formulierungsvorschlag (oder „keine neuen Befunde“), dann die Antworten auf 1–5. Am
Ende genau eine Zeile „umsetzungsreif: ja“ oder „umsetzungsreif: nein“ – „ja“ nur ohne offenen Befund mit Schwere hoch
oder mittel. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang E – Prüfauftrag für Cursor (Code, Schritt 7 Punkt 1)

```
Du prüfst die Umsetzung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4 unter web/).
Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a (Branch claude/sitemap-indexierung-5db25a,
nicht gepusht), nicht im Hauptordner. Antworte auf Deutsch. Lies CLAUDE.md und docs/plan-sitemap-indexierung-2026-12-11.md
(Entscheidungen E1–E12, Schritte 1–6, Historie: letzter Eintrag beschreibt den Bau).

Geprüft wird der Code der Commits 5f6733d (Schritte 1–5) und 4238be9 (Schritt 6a), Vergleich mit dem Stand davor:
git diff 548e08e..HEAD -- web/

Prüfe gegen den Plan und auf Fehler:
1. Zuordnung (web/lib/sitemap.ts eventsZuordnen, reihenTermine): Entspricht sie E3a Punkt 1–5, E4, E5 genau? Kann ein
   Event in zwei Teil-Sitemaps oder ein Ausblick-Event in keiner landen? Stimmt die Sortierung (F-S5)?
2. Gruppen (web/lib/sitemap-gruppen.ts): Liefern die zehn Gruppen zusammen dieselben dauerhaften Adressen wie
   web/lib/sitemap-alt.ts (ohne /event/ und /reihe/)? Fehlt eine Adresse oder ist eine doppelt? Ist jedes 503-Kennzeichen
   aus der Tabelle in E9 umgesetzt, und liefert eine korrekt leere Gruppe 200?
3. Lader (…MitStatus in web/lib/orte.ts, spielplaetze-daten.ts, weihnachtsmaerkte-daten.ts, magazin-daten.ts,
   guide-stadtteile.ts): Verhalten der alten Funktionen für alle bisherigen Aufrufer unverändert? "use cache",
   cacheTag und cacheLife korrekt (auch bei Fehlern)? Ist der Wechsel von hubOrte auf hubOrteMitStatus identisch
   (gleiche Typen, gleicher Club-Filter)?
4. lastmod (E8): inhalt_geaendert_am in daten.ts (neue erste Variante, spaltenFehlt) und orte.ts (SPALTEN, normalisieren).
   Bricht irgendeine Abfrage, die SPALTEN/SPALTEN_MIT_EXTRAS oder SPALTEN_VARIANTEN nutzt (auch Admin, Magazin, Social,
   App-API)? Werden Orte nie mit aktualisiert_am datiert?
5. Routen (web/app/sitemap.xml/route.ts, web/app/sitemaps/[datei]/route.ts): connection() vor allem anderen, kein
   "use cache" im Rumpf, Header nach E11 (200/503/404), Schalter aus = altes urlset unverändert (gleiche Adressen,
   changefreq/priority wie bisher), Konflikt mit einer anderen Route oder dem Proxy-Matcher (web/proxy.ts)?
6. /ausblick (Schritt 6a): Liste nur einmal im HTML und im RSC-Datenpaket? Filter-Komponente (useSyncExternalStore,
   replaceState, Ereignis, Modifier-Klicks), CSS-Regeln, Verhalten ohne JavaScript, Metadaten, JSON-LD, Startseiten-Box
   unverändert? Hydration-Abweichungen möglich?
7. Tests: Decken tests/sitemap.test.ts, tests/sitemap-zuordnung.test.ts und tests/ausblick-filter.test.tsx die Tests aus
   den Schritten 1–6 ab? Was fehlt?
8. Build: Lokal bricht das Vorrendern ohne gültige Supabase-Schlüssel ab (Historie, auch vor dem Umbau). Gibt es einen
   Grund zu erwarten, dass der Build auf dem Server (gültige Schlüssel) wegen dieser Änderungen scheitert?

Schreibe das Ergebnis nach docs/cursor-pruefung-sitemap-code-2026-12-12.md: Befunde nummeriert (C1, C2, …) mit Schwere
(hoch/mittel/niedrig), Fundstelle (Datei:Zeile), Begründung und Vorschlag. Am Ende genau eine Zeile
„deployreif: ja“ oder „deployreif: nein“ – „ja“ nur ohne offenen Befund mit Schwere hoch oder mittel. Ändere keinen Code
und keinen Plan, committe nichts.
```

## Anhang F – Nachprüfung für Cursor (Code)

```
Nachprüfung im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a (Branch
claude/sitemap-indexierung-5db25a). Antworte auf Deutsch. Deine Prüfung docs/cursor-pruefung-sitemap-code-2026-12-12.md
(C1 mittel, C2/C3 niedrig) wurde eingearbeitet, siehe letzter Historie-Eintrag in docs/plan-sitemap-indexierung-2026-12-11.md
und den Commit nach ceeec62 (git show HEAD -- web/).
Prüfe nur: Sind C1–C3 und die Testlücke MAGAZIN_VERLINKT korrekt behoben, ohne neue Abweichung von E9 oder neue Fehler
(insbesondere: liefern events/ausblick bei Spielstätten-Fehler weiterhin 503, reihen 200; bleibt die Zuordnung unverändert)?
Hänge das Ergebnis als Abschnitt „Nachprüfung 13.12.2026“ an docs/cursor-pruefung-sitemap-code-2026-12-12.md an, Befunde
wie bisher (C4, …), am Ende genau eine Zeile „deployreif: ja“ oder „deployreif: nein“. Ändere keinen Code und keinen
Plan, committe nichts.
```

## Anhang G – Prüfauftrag für Cursor (Code, Aufräumen Schritt 7 Punkt 6)

```
Du prüfst Code, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md und im Plan
docs/plan-sitemap-indexierung-2026-12-11.md E6, E10, Schritt 7 und die Historie vom 01.01.2027. Zu prüfen ist der
Commit e06740fd (git show e06740fd -- web/): alte Sitemap web/lib/sitemap-alt.ts und Schalter SITEMAP_AUFGETEILT entfernt,
web/app/sitemap.xml/route.ts, web/app/sitemaps/[datei]/route.ts, web/lib/sitemap.ts, web/lib/sitemap-gruppen.ts,
web/lib/schalter.ts, Tests web/tests/sitemap.test.ts und web/tests/ganztaegig-ausstellungen.test.ts.

Prüfe:
1. Liefert /sitemap.xml genau wie bisher bei Schalter an den Index (Inhalt, Kopfzeilen, Fehlerverhalten), und bleiben
   die Teil-Sitemaps unverändert (keine changefreq/priority, lastmod, Bilder, 503/404/200 wie E9/E11)?
2. Verweist noch etwas auf die alte Sitemap, den Schalter oder ausMetadaten mit zwei Argumenten (Code, Tests, Workflows,
   Skripte)? Sind durch das Entfernen Funktionen nur noch tot (ungenutzt exportiert)?
3. Prüft web/tests/sitemap.test.ts nach dem Umbau nicht weniger als vorher? Insbesondere: Ersetzt die feste Liste
   DAUERHAFT den früheren Vergleich mit der alten Sitemap sachlich richtig, und fehlt eine Prüfung aus dem entfallenen
   Block „Schalter aus“, die für die Teil-Sitemaps noch gilt?
4. Sonstige Fehler oder Widersprüche zu CLAUDE.md?

Stand: vitest 1.679 grün, tsc sauber, eslint ohne Befund, Build mit Live-Daten grün; lokal gestartet gleiche
Adresszahlen je Teil-Sitemap wie live.

Schreibe das Ergebnis nach docs/cursor-pruefung-sitemap-aufraeumen-2027-01-01.md: Befunde nummeriert (G1, …) mit
Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile „pushfähig: ja“ oder
„pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```
