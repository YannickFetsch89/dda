# Analyse Search Console – Stand 23.12.2026

Die Daten stammen aus dem Dienstkonto `statistik-lesen` (`tools/statistik.py`, Property `sc-domain:diesdas.events`, nur lesend).

**Datengrundlage**

- Suchleistung 25.11.–22.12.2026 (28 Tage) und Tagesverlauf seit 27.10.
- Sitemaps.
- URL-Prüfung für 92 Adressen: 81 zufällig aus allen zehn Teil-Sitemaps, dazu 11 feste.
- Stichprobe von 225 Sitemap-Adressen gegen die Live-Website (Status, robots-Meta, Canonical).
- Abgleich mit Code und Datenbank.

Berichte, die die API nicht liefert, sind hier nicht enthalten: die Seitenindexierung insgesamt, Core Web Vitals und Crawling-Statistiken. Sie stehen nur in der Oberfläche.

## Kurzfassung

| # | Befund | Gewicht | Wer/Was |
|---|---|---|---|
| 1 | Die meisten Sitemap-Adressen kennt Google noch gar nicht. Events werden erst um ihren Termin herum gefunden; 46 % der Event-Impressionen fallen **nach** dem Termin an | hoch | laufender Plan Crawl-Geschwindigkeit + Sitemap |
| 2 | 326 Filter-Adressen (`/entdecken?…`, `/?datum=…`) stehen im Index, obwohl sie `noindex` tragen. robots.txt sperrt sie, deshalb sieht Google das `noindex` nie | mittel | Search Console: Entfernen-Tool (Auftraggeber) |
| 3 | 57 kommende Events des Schauspielhauses haben einen unsichtbaren weichen Trennstrich im Titel („Das NEIN­horn“): stört Titel, Suche und Dublettenabgleich | mittel | Scraper-Fork |
| 4 | Seitentitel ohne Datum oder Ort: Eventseiten nur „BULLE WINTERMARKT · dies.das.düsseldorf“, Lokale ohne „Düsseldorf“ | mittel | Website (Titel-Vorlagen) |
| 5 | Viele Einzeltermine konkurrieren um dieselbe Suche, z. B. „Nachtwächterführung“ mit bis zu 21 Seiten auf Position 25–60 | mittel | Inhalt/Struktur |
| 6 | Kernbegriffe wie „Veranstaltungen heute Düsseldorf“: `/heute` steht nur auf Position 60–70 | mittel | Inhalt/Titel |
| 7 | Etwa 31 % der Impressionen sind künstlich: ein fremder Ranking-Tracker („gedenk! magazin …“, „düdodenk …“) | Hinweis | beim Lesen der Zahlen beachten |
| 8 | Reihen-JSON-LD: die Fehler „startDate/location fehlt“ sind seit heute 12:00 behoben. Gecrawlte Kopien von heute Vormittag zeigen sie noch | erledigt | Validierung in der Search Console neu starten |
| 9 | Sehr große HTML-Seiten: `/ausblick` 1,35 MB, Startseite 460 KB, `/heute` 310 KB | niedrig–mittel | Website |

Technisch sauber sind:

- alle zwölf Sitemaps (keine Fehler oder Warnungen, gelesen 20.–23.12.);
- Weiterleitungen von http und www, abschließendem Schrägstrich und unbekannten Adressen (404);
- 224 von 225 Sitemap-Stichproben (200, `index`, Canonical = eigene Adresse). Die eine Abweichung ist nur der Schrägstrich der Startseite;
- die strukturierten Daten der Eventseiten (gültig, mit Navigationspfad).

---

## 1. Gesamtbild Suchleistung

- **28 Tage:** 508 Klicks, 49.346 Impressionen, CTR 1,0 %, Ø-Position ≈ 11–12.
- **Verlauf:** Die Website ist seit Ende Oktober sichtbar und hat etwa 15–40 Klicks am Tag. Anfang Dezember gab es einen Höhepunkt (6.12.: 42 Klicks, 2.842 Impressionen) mit Weihnachtsmärkten und Wintermärkten. Seit Mitte Dezember sind es etwa 1.000–1.400 Impressionen am Tag.
- **Geräte:** Mobil hat 402 Klicks auf Ø-Position 9,3, Desktop 96 Klicks auf Position 17,1. Mobil ist die Hauptbühne.
- **Länder:** 97 % kommen aus Deutschland, der Rest ist Streuung (USA, Niederlande, Österreich, Schweiz).
- **Suchdarstellung:** „Produkt-Snippets“ zeigt Google auf 224 Eventseiten (1.244 Impressionen, 20 Klicks). Auslöser ist das `Offer` mit Preis. Das ist erwünscht, der Preis steht dann im Suchergebnis.
- **Bildersuche:** 2.863 Impressionen, 23 Klicks. Vorn liegen Weihnachtsmärkte und der Darts-Artikel.
- **Discover/News:** praktisch nichts. Bei der jungen Website ist das normal.

### Nach Seitentyp (28 Tage)

| Typ | Seiten mit Impressionen | Klicks | Impressionen | CTR | Ø-Position |
|---|---|---|---|---|---|
| Eventseiten | 1.927 | 325 | 19.673 | 1,7 % | 11,5 |
| Guides | 252 | 75 | 15.215 | 0,5 % | 9,7 |
| Orte | 89 | 20 | 5.428 | 0,4 % | 17,4 |
| Magazin | 12 | 27 | 4.552 | 0,6 % | 5,9 |
| Filter-Adressen `/entdecken?…` u. a. | 326 | 2 | 2.285 | 0,1 % | 28 |
| `/heute` | 1 | 1 | 623 | 0,2 % | 37,7 |
| Reihen | 129 | 8 | 467 | 1,7 % | 11,7 |
| Startseite | 1 | 41 | 351 | 11,7 % | 30,1 |
| Stadtteile | 13 | 6 | 289 | 2,1 % | 12,7 |

Die Zahlen für Guides und Magazin sind stark vom Tracker-Rauschen verzerrt (Befund 7). Ohne die Tracker-Anfragen liegt die CTR der Guides deutlich höher, und „Magazin auf Position 4“ ist im Wesentlichen Rauschen.

---

## 2. Befunde im Einzelnen

### Befund 1 – Google findet Events zu spät (hoch)

**URL-Prüfung der Stichprobe:**

| Teil-Sitemap | geprüft | indexiert | gefunden, nicht indexiert | Google unbekannt |
|---|---|---|---|---|
| seiten (Start, Kategorien …) | 10 | 5 | 0 | 5 |
| tage | 4 | 0 | 1 | 3 |
| stadtteile | 4 | 0 | 1 | 3 |
| guides | 14 | 5 | 3 | 6 |
| orte | 8 | 3 | 1 | 4 |
| magazin | 6 | 3 | 1 | 2 |
| weihnachtsmaerkte | 3 | 2 | 1 | 0 |
| reihen | 8 | 2 | 0 | 6 |
| events | 16 | 2 | 1 | 13 |
| ausblick | 8 | 1 | 0 | 7 |

Google kennt also selbst Seiten wie `/kategorie/musik`, `/kategorie/kultur`, `/morgen`, `/ausblick`, `/stadtteil/stadtmitte` und `/tag/…` noch nicht. Alle sind von der Startseite verlinkt, stehen seit dem 13.12. in der Sitemap und liefern sauber 200, `index` und eigenen Canonical. Technisch fehlt nichts. Google ruft schlicht zu wenig ab: eine junge Domain mit vielen Adressen und anfangs langsamer Antwortzeit.

**Folge für Events (Impressionen im Dezember nach Abstand zum Termin):**

| Abstand | Impressionen | Klicks |
|---|---|---|
| mehr als 60 Tage vorher | 817 | 8 |
| 31–60 Tage vorher | 875 | 10 |
| 8–30 Tage vorher | 959 | 14 |
| 1–7 Tage vorher | 2.028 | 43 |
| am Tag selbst | 3.013 | 79 |
| **nach dem Termin** | **6.695** | **123** |

Fast die Hälfte der Sichtbarkeit kommt, wenn das Event schon vorbei ist. Vergangene Eventseiten zeigen „bereits stattgefunden“ und gehen nach 30 Tagen auf `noindex`. Das ist richtig so, liefert aber kaum Nutzen.

**Empfehlung:**

- Der laufende Plan Crawl-Geschwindigkeit (schnelle Detailseiten) und die aufgeteilte Sitemap sind genau die richtigen Hebel. Der Erfolg zeigt sich an der Zeile „nach dem Termin“: Sie sollte schrumpfen, die Zeilen „1–30 Tage vorher“ sollten wachsen. Die Auswertung lässt sich monatlich wiederholen. Dafür eignet sich der Termin am 10.01.2027 (Plan Sitemap, Schritt 7).
- Vergangene Eventseiten sind bis zum `noindex` wertvolle Landeseiten mit 123 Klicks im Monat. Oben sollten sie gut sichtbar „Nächster Termin“ (bei Reihen) oder „Ähnliche Events demnächst“ zeigen. Teilweise gibt es das schon (Nachbarn, Reihen-Link). Es lohnt sich zu prüfen, ob das ohne Scrollen sichtbar ist.
- Interne Verlinkung zu kommenden Events stärken, z. B. „Demnächst im <Ort>“ auf Orts- und Guide-Seiten. Google folgt Links von bereits indexierten, oft gecrawlten Seiten (Startseite, Weihnachtsmärkte, beliebte Restaurants) schneller als Sitemap-Einträgen.

### Befund 2 – Filter-Adressen im Index trotz `noindex` (mittel)

- 323 Adressen `/entdecken?…`, 3× `/?datum=…` und `/stadtteile?datum=heute` hatten in 28 Tagen 2.285 Impressionen, aber nur 2 Klicks. Sie stehen meist auf Position 20–80, und Google zeigt sie ohne Beschreibung.
- **Ursache:** Seit dem 19.11. sperrt robots.txt diese Muster (Commit 6d403db, wegen zehntausender Abrufe). Die Seiten selbst tragen `noindex` oder leiten weiter, z. B. `/entdecken?stadtteil=Altstadt` → 301 `/stadtteil/altstadt`. Weil Google sie nicht mehr abrufen darf, sieht es weder das `noindex` noch die Weiterleitung. Die alten Einträge bleiben deshalb als „Indexiert, obwohl durch robots.txt blockiert“ stehen. `/entdecken?stadtteil=Altstadt` wurde zuletzt am 29.10. gecrawlt.
- **Empfehlung (ohne Code):** In der Search Console unter *Indexierung → Entfernen → Neuer Antrag* „Alle URLs mit diesem Präfix entfernen“ wählen. Das blendet die Einträge sechs Monate aus. In der Zeit fallen sie in der Regel ganz heraus, weil Google sie nicht mehr bestätigen kann.
  - **Erledigt am 29.12.2026 vom Auftraggeber:** `https://diesdas.events/entdecken?` und `https://diesdas.events/stadtteile?`. Google hat das `?` beibehalten („Beginnt mit: …entdecken?“), die Seiten ohne Parameter sind also nicht betroffen.
  - **Nicht beantragen: `https://diesdas.events/?`.** Google kürzt diese Adresse auf die Startseite und hätte die **gesamte Website** für sechs Monate entfernt. Die Warnung „Gesamte Website entfernen?“ erschien, der Antrag wurde abgebrochen. Die drei Adressen `/?datum=…` haben zusammen etwa 130 Impressionen und fallen von selbst heraus. Falls sie doch weg sollen, nur einzeln als „Nur diese URL entfernen“ beantragen.
  - `https://diesdas.events/wochenende?` ist nicht nötig, dafür gab es in 28 Tagen keine Impressionen.
- Die Sperre in robots.txt sollte bleiben. Sie aufzuheben, damit Google das `noindex` sieht, würde wieder zehntausende Abrufe kosten, und genau das soll der Crawl-Plan verhindern.

### Befund 3 – Weiche Trennstriche in Titeln (mittel)

- 57 kommende Events, alle vom Düsseldorfer Schauspielhaus, enthalten das unsichtbare Zeichen U+00AD im Titel, z. B. „Das NEIN­horn“, „STEREO­PHONIC“, „Die Verwand­lung“, „Verbren­nungen“, „Das grüne König­reich“.
- Das Zeichen landet in `<title>`, H1, JSON-LD `name`, Social-Texten und Slugs.
- **Folgen:**
  - Die Suche „neinhorn“ trifft den Titel womöglich nicht sauber.
  - Der Dublettenabgleich nach Titel + Datum + Ort erkennt „Das NEIN­horn“ (Schauspielhaus) und „Das NEINhorn“ (z. B. Rausgegangen) nicht als gleich.
  - Die Reihenzuordnung entfernt das Zeichen bereits (`pipeline/reihen_zuordnen.py:49`), der Rest der Pipeline nicht.
- **Empfehlung:**
  - Im Scraper oder zentral bei der Normalisierung U+00AD (und vorsorglich U+200B) aus Titel und Beschreibung entfernen.
  - Einmalig den Bestand per SQL bereinigen.
  - Das gehört in den Scraper-Fork. 2 Titel enthalten außerdem ein geschütztes Leerzeichen (U+00A0), was harmlos ist.

### Befund 4 – Seitentitel ohne Datum und Ort (mittel)

- **Eventseiten:** Der Titel ist nur der Eventtitel, oft in Versalien aus der Quelle, z. B. `BULLE WINTERMARKT · dies.das.düsseldorf`. Datum und Ort stehen nur in der Beschreibung, und die ersetzt Google oft durch eigenen Text. Gesucht wird aber typisch „bulle weihnachtsmarkt düsseldorf“, „aleksandra prijovic düsseldorf“, „kommödchen silvester 2026“.
  - Vorschlag: `Bulle Wintermarkt · 4.12. · Bulle Bistro Düsseldorf` mit Titel-Kasus statt Versalien, wenn der Titel ganz in Großbuchstaben steht. Länge auf etwa 60 Zeichen achten.
  - Die Eventseiten liegen im Mittel auf Position 11,5. Auf Seite 1 entscheidet der Titel über den Klick.
- **Lokale (Restaurants & Cafés):** Der Titel lautet `La Latina – Restaurant in Gerresheim`. Gesucht wird „la latina restaurant düsseldorf“: 235 Impressionen, Position 9,6, 1 Klick. Ähnlich bei „kindercafe zauberwald“ (103 Impressionen, Position 7, 0 Klicks), „brauart düsseldorf“ (212, Position 8,5, 0 Klicks), „billardzentrum düsseldorf“ (544 Impressionen auf der Ortsseite, 0 Klicks).
  - Vorschlag: Die Stadt anhängen, also „… in Gerresheim, Düsseldorf“ bzw. „Neuss“/„Ratingen“.
  - Außerdem lohnt eine kurze Beschreibung mit Nutzwert statt Atmosphäre („Öffnungszeiten, Karte, Lage“), denn danach wird gesucht: „la latina … karte“, „… menü“, „kö on ice öffnungszeiten“.
- **Listen- und Filterseiten:** H1 ist teils nur „Clubs“ oder „Heute“. Eine H1 wie „Clubs in der Altstadt“ und „Heute in Düsseldorf: Events am Mittwoch, 23.12.“ ist eindeutiger.

### Befund 5 – Viele Einzeltermine konkurrieren (mittel)

- „Nachtwächterführung/-rundgang/-tour Düsseldorf“ hat zusammen 1.187 Impressionen und 1 Klick. Google probiert bis zu 21 verschiedene Termin-Seiten auf Position 25–60, darunter vergangene. Keine Seite bündelt das Thema.
- Ähnlich bei „Halloween Düsseldorf“ (bis zu 29 Seiten, saisonal), „Stadtführungen Düsseldorf“, „Krimitour Düsseldorf“, „Afterwork Düsseldorf“ und „Party heute Düsseldorf“.
- `/kategorie/stadtfuehrung` steht auf Position 68.
- **Empfehlung:**
  - Für wiederkehrende Formate eine sammelnde Seite, die Google als die eine Antwort erkennt.
  - Die vorhandenen Reihenseiten sind dafür gedacht. Die Nachtwächter-Termine laufen aber offenbar unter verschiedenen Treffpunkten, also mehreren Reihen oder Slugs.
  - Möglich sind ein Themen-Abschnitt auf der Kategorieseite „Stadtführungen“ (Text zu Nachtwächter-, Krimi- und Kulinarik-Touren mit Terminen) oder ein Magazin-Evergreen „Nachtwächterführung in Düsseldorf: Termine, Treffpunkte, Preise“, das automatisch die kommenden Termine zeigt.
- Für saisonale Themen (Halloween, Silvester, Karneval, Weihnachtsmärkte) funktioniert das Magazin bereits: Darts-WM und Silvester haben Klicks. Diese Artikel sollten **jährlich unter derselben Adresse** aktualisiert werden, statt jedes Jahr eine neue Adresse anzulegen, damit sie Alter und Links behalten. Beispiel: `silvester-in-duesseldorf-2026` sollte für 2027 nicht neu entstehen.

### Befund 6 – „Was ist heute los“ (mittel)

- 174 Anfragen rund um „heute / heute abend / was ist los“ bringen 934 Impressionen, 3 Klicks und eine Ø-Position von 42.
- Bei „düsseldorf veranstaltung heute“ liegt `/heute` auf Position 63, die Startseite auf 55.
- Das ist der wertvollste generische Suchbegriff des Projekts. Hier konkurrieren Portale mit langer Historie (Stadt, Rheinische Post, Prinz, Rausgegangen).
- **Empfehlung:**
  - `/heute` als die Seite für diese Suche ausbauen. Titel: „Veranstaltungen heute in Düsseldorf – Mittwoch, 23.12.“ (das Datum ändert sich täglich, das ist erwünscht).
  - Ein kurzer Einleitungstext mit Tagesbezug („Heute in Düsseldorf: 85 Events, darunter …“).
  - Feste Unterabschnitte „Heute Abend“ und „Kostenlos heute“.
  - Die Startseite sollte für diese Suche nicht mit `/heute` konkurrieren. Sie ist die Markenseite.
- Das ist ein mittelfristiger Hebel. Ohne mehr Links von außen (Presse, Veranstalter, Stadtportale) wird die Seite nur langsam steigen.

### Befund 7 – Fremder Ranking-Tracker verzerrt die Zahlen (Hinweis)

- Die drei häufigsten Suchanfragen heißen „gedenk! magazin düsseldorf ausgehviertel / partymeile“, „nachtleben gedenk! magazin düsseldorf“ und „düdodenk …“. Zusammen sind das 16 Varianten mit 7.559 Impressionen (31 % aller Anfragen-Impressionen), Position 2–10 und **0 Klicks**.
- Das Muster (feste Wortfolgen, täglich gleich, keine Klicks) passt zu einem automatischen Ranking-Tracker, vermutlich von einem Mitbewerber oder einer Agentur.
- Er trifft `/guides/clubs/stadtteil/altstadt`, `/magazin`, `/magazin/willkommen-im-magazin` und `/heute`.
- Schaden entsteht keiner. Ohne ihn liegt die CTR spürbar höher, und die Position von Magazin und Clubs ist nicht so gut, wie sie aussieht.
- In der Search Console lassen sich diese Anfragen per Filter „Suchanfrage enthält nicht: gedenk“ ausblenden.

### Befund 8 – Reihen-JSON-LD (erledigt)

- Die URL-Prüfung zeigt für `/reihe/camden-chaos-…` und `/reihe/bom-bestes-open-mic-…` noch je 30 bzw. 6 Elemente mit „startDate/location fehlt“. Diese Seiten hat Google heute Vormittag bzw. am 20.12. gecrawlt, also vor der Korrektur von heute 12:00 (ff0b4bc).
- Seit dem Deploy meldet der Rich-Results-Test live: Reihenseite ohne Fehler, Eventseite 1 gültiges Ereignis.
- **Offen beim Auftraggeber:** „Fehlerbehebung überprüfen“ für beide Probleme erneut starten.
- Nebenbei aufgefallen: Camden Chaos besteht in der Datenbank inzwischen aus **einem** Eintrag (15.01.–11.04.). Die anderen Termin-Adressen leiten per 301 auf diesen weiter. Das kommt aus der Scraper-Arbeit eines anderen Forks und passt so.

### Befund 9 – Sehr große Seiten (niedrig–mittel)

- Gemessene HTML-Größen (ungezippt, Googlebot-Kennung):

  | Seite | Größe |
  |---|---|
  | `/ausblick` | 1,35 MB |
  | Startseite | 460 KB |
  | `/heute` | 310 KB |
  | `/guides/restaurants-cafes` | 305 KB |
  | `/entdecken` | 212 KB |

  Ein großer Teil davon ist der Next.js-Datenblock (RSC) für die Listen.
- Die Antwortzeiten sind gut (TTFB 0,1–0,3 s). Die Größe kostet aber Crawl-Zeit und auf dem Handy Ladezeit. Google verarbeitet ohnehin nur die ersten 15 MB, das ist hier kein Problem.
- **Empfehlung:**
  - Für `/ausblick` prüfen, ob die Liste weniger Daten je Eintrag mitschicken kann (nur Titel, Datum, Ort, Bild-ID) oder ob spätere Monate erst beim Aufklappen geladen werden.
  - In den Core-Web-Vitals-Bericht der Search Console schauen. Die API liefert ihn nicht. Bei wenig Verkehr steht dort meist „nicht genügend Daten“.

---

## 3. Was gut läuft

- **Weihnachtsmärkte:** Der Guide ist die stärkste Rubrik im Dezember, z. B. „Kiez-Advent / Markt der 1000 Lichter“ mit 23 Klicks und Position 7. Die Detailseiten tragen gültige Event-Daten.
- **Eigene Event-Nischen:** „japanischer weihnachtsmarkt düsseldorf“ steht auf Position 3–4 mit 3 % CTR, „bulle weihnachtsmarkt“ auf Position 6 mit 4,7 %. Bei Spezial-Events, die große Portale nicht führen, gewinnt die Website.
- **Magazin mit Anlass:** Darts-WM (11 Klicks, Position 7) und Silvester (8 Klicks) funktionieren.
- **Technik:** Weiterleitungen, Canonicals, robots-Meta und Sitemaps sind sauber. Die 404 für unbekannte Adressen ist korrekt. Die strukturierten Daten der Eventseiten sind gültig, die Navigationspfade werden erkannt.

## 4. Vorschlag zur Reihenfolge

1. **Sofort, ohne Code (Auftraggeber):** Validierung der Reihen-Fehler neu starten (Befund 8). Entfernen-Anträge für `entdecken?` und `stadtteile?` stellen (Befund 2, am 29.12. erledigt; **nie** `https://diesdas.events/?`). In der Search Console einen Filter gegen die Tracker-Anfragen speichern (Befund 7).
2. **Scraper-Fork:** weiche Trennstriche entfernen und den Bestand bereinigen (Befund 3). Klein, verbessert auch die Dublettenerkennung.
3. **Website, klein:** Titel-Vorlagen für Event- und Lokalseiten und `/heute` (Befunde 4 und 6). Eigener kleiner Plan mit Cursor-Prüfung, weil sich Titel auf tausenden Seiten ändern.
4. **Laufend:** Plan Crawl-Geschwindigkeit zu Ende bringen (Befund 1). Am 10.01.2027 diese Auswertung wiederholen, vor allem die Tabelle „Abstand zum Termin“ und die URL-Prüfung je Teil-Sitemap.
5. **Inhalt, mittelfristig:** sammelnde Seiten für wiederkehrende Formate (Nachtwächter, Krimitour, Afterwork) und jährlich weitergeführte Saison-Artikel (Befund 5). `/ausblick` verschlanken (Befund 9).

## Anhang – Vorgehen

- Die Skripte liegen im Scratchpad dieser Sitzung (nicht im Repo).
- Sie nutzen `tools/statistik.py` aus dem Sitemap-Worktree: `gsc_abfrage`, `gsc_sitemaps`, URL Inspection API.
- 92 URL-Prüfungen sind vom Tageskontingent von 2.000 verbraucht.
- Die Zufallsstichproben sind mit festem Startwert gezogen und damit wiederholbar.
- Die Datenbankabfragen liefen nur lesend über den anon-Schlüssel.
