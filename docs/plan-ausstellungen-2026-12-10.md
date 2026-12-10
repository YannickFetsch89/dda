# Plan: Laufende Ausstellungen – einmal gespeichert, mit Beginn und Ende, auf der Website auffindbar – erste Fassung

Status: **Entwurf vom 10.12.2026, nicht freigegeben.** Cursor-Prüfung Runde 1 erledigt und von Claude geprüft (Anhang B); Rückfrage
Nr. 10 entschieden (Q7, 4.7). Runde 2 prüft Nr. 11 und 4.7. Dann entscheidet der Auftraggeber die Fragen in Abschnitt 3. Gebaut wird danach Schritt für Schritt
(Abschnitt 5), jeder Schritt mit eigenem OK. Jeder Push ist ein Live-Deploy; SQL führt der Auftraggeber im
Supabase-SQL-Editor aus.

Auslöser: Frage des Auftraggebers zur Warnung W7 bei K21 (10.12.2026). Dabei zeigte sich, dass laufende Ausstellungen bei
uns fast nie auffindbar sind.

Ziel: Jede laufende Ausstellung der abgefragten Häuser steht **einmal** bei uns, mit echtem Beginn und Ende, am
richtigen Haus. Sie ist bis zum letzten Tag auf der Website zu finden und bekommt Beschreibung und Kategorie wie jedes
andere Event. Rausgegangen liefert keine Tageskopien dazu, und W7 meldet keine Scheinlücken mehr.

---

## 1. Ausgangslage (geprüft am 10.12.2026)

### 1.1 Beispiel

„Franz Marc – Die Suche nach einer besseren Welt“ läuft laut Kunstsammlung vom 12.9.2026 bis 24.1.2027 im K20
(Detailseite `kunstsammlung.de/de/exhibitions/franz-marc-2026`: „12.9.2026 — 24.1.2027“). Bei uns stehen drei Einträge,
je einer pro Scraper-Lauf, jeweils nur für den Tag des Laufs und am Ort „Kunstsammlung NRW“:

- `/event/kultur/franz-marc-die-suche-nach-einer-besseren-welt-kunstsammlung-nrw-2026-12-03` („Donnerstag, 3. Dezember 2026“)
- `…-2026-12-06` und `…-2026-12-09`. Am 10.12. zeigt die Seite vom 09.12. schon „Dieses Event hat bereits stattgefunden“.

Lauf 09.12. (GitHub-Lauf 48377077371): „Ausstellungsliste: 4 Events gefunden“. Der Speicherabgleich sucht
`datum=eq.2026-12-09`. Zwischen zwei Läufen ist die Ausstellung auf der Website nicht zu finden. Zu finden sind nur Termine
dazu, etwa „Ausstellungsführung Franz Marc“ am 10. und 12.12.

### 1.2 Wie die Quellen Ausstellungen heute behandeln

| Quelle | Verhalten heute | Beleg |
|---|---|---|
| Kunstsammlung NRW (K20/K21) | Die Liste nennt nur „ab 12.9.2026“. Liegt der Beginn in der Vergangenheit, wird `datum = heute`, `datum_bis = None`; der Ort kommt aus `ORT_MAP` über den Titel, sonst „Kunstsammlung NRW“. Der JSON-LD-Zweig verwirft Einträge mit Beginn vor heute. Das Ende steht nur auf der Detailseite. Am 10.12.: 4 laufende Ausstellungen (Franz Marc, Playground, Thomas Schütte, Julia Phillips) | `scraper/tier2/kunstsammlung.py:284–287`, `:302–307`, `:327`, `:194` |
| Kulturportal | Liest das Ende (`itemprop="endDate"`), verwirft aber jeden Eintrag mit Beginn vor heute. **Laufende Ausstellungen fehlen ganz**; künftige kommen mit Ende | `scraper/tier1/kulturportal.py:169`, `:211–215`, `:242` |
| Kunsthalle, Stadtbüchereien, Filmmuseum (JSON-LD-Zweig) | Lesen `endDate`, verwerfen aber Beginn vor heute | `kunsthalle.py:179–183`, `stadtbuechereien.py:181–185`, `filmmuseum.py:183–187` |
| Kunsthalle (HTML-Zweig) | Beginn vor heute verworfen, kein Ende | `kunsthalle.py:289`, `:335` |
| Kunstpalast | wie Kunsthalle; **im Admin abgeschaltet** (403, 10.12.) | `kunstpalast.py:152–157`, `:312`, `:414` |
| NRW-Forum | liest `/veranstaltungen`, Beginn vor heute verworfen, kein Ende. Ob Ausstellungen darin stehen, ist **offen (Schritt 0)** | `nrw_forum.py:7`, `:199`, `:238` |
| VisitDüsseldorf | eine Zeile je Termin aus `datesCache` im 120-Tage-Fenster. Hat eine Ausstellung tägliche Termine, entsteht je Öffnungstag eine Zeile. Wie viele Ausstellungen das betrifft, ist **offen (Schritt 0)** | `scraper/tier1/visitduesseldorf.py:89–125` |
| Rausgegangen | führt Ausstellungen als Tagestermine („heute …“), ohne Ende. Beispiel: Reihe „Thomas Schütte: Eintritt frei von 15–18 Uhr“ am K21 | `scraper/tier1/rausgegangen.py:74–75`, `:247` |
| Philara | liest Spannen (`_daten` gibt `datum_bis` zurück), speichert aber **je Tag** im Fenster und setzt dasselbe `datum_bis` auf jede Tageszeile | `philara.py:152`, `:165–166`, `:192–193` |
| bewusst ausgelassen | Goethe-Museum (Sonderausstellungen über mehrere Tage), Oberschlesisches Landesmuseum, Insel Hombroich, Gerhart-Hauptmann-Haus, LVR Cromford, Bilker Bunker, Stadt Ratingen („Dauerausstellung“) | `goethe_museum.py:14`, `oberschlesisches_landesmuseum.py:17`, `insel_hombroich.py:72`, `gerhart_hauptmann_haus.py:52`, `lvr_cromford.py:54`, `bilker_bunker.py:12`, `stadt_ratingen.py:54` |

Weitere Scraper, die Beginn vor heute verwerfen (kein „heute“-Ersatz wie die Kunstsammlung): u. a. typische Venue-/Tier-2-/Tier-3-Kalender
(`zakk.py:371`, `stahlwerk.py:99`, `tanzhaus_nrw.py:128`, `startplatz.py:95`, …). Einziger Treffer für
`datum = heute.isoformat()` bei vergangenem Beginn in den Event-Scrapern: `kunstsammlung.py:286–287`. Rausgegangen setzt
„heute“ nur als Datumsparser für den Text „heute …“ (`rausgegangen.py:74–75`), nicht als Ersatz für ein altes Startdatum.

Randbefund, nicht Teil dieses Plans: Die Messe behält Einträge mit Beginn in der Vergangenheit, solange das Ende ≥ heute
ist (`messe.py:198`), speichert aber **kein** Feld `datum_bis` im Event-Dict (`messe.py:217–233`). Auf der Website gilt
das Event deshalb ab dem Tag nach `datum` als vergangen (`web/lib/abgelaufen.ts:12–13`).

### 1.3 Pipeline: Schritte nach dem Speichern sehen nur Events mit Beginn ab heute

Speichert man eine Ausstellung mit echtem Beginn (in der Vergangenheit), bekäme sie heute **keine** Kategorisierung,
keine Beschreibung und keine Unterkategorie. Diese Abfragen filtern auf `datum >= heute` statt auf „läuft noch“:

| Schritt | Stelle |
|---|---|
| Kategorisierung und KI-Beschreibung | `pipeline/categorizer.py:197` |
| Beschreibung aus der Quelle | `pipeline/beschreibung_quellen.py:474`, `:630`, `:667` |
| Unterkategorien | `pipeline/unterkategorien.py:132`, `:227` |
| Adressen ergänzen | `pipeline/adressen_ergaenzen.py:359`, `:409` |
| Reihen zuordnen | `pipeline/reihen_zuordnen.py:119` |
| Quellen nachziehen, Rausgegangen nachziehen | `pipeline/quellen_nachziehen.py:74`, `pipeline/rausgegangen_nachziehen.py:25` |
| Admin-Vorschläge | `pipeline/vorschlaege.py:271`, `:284` |
| Kennzahl „künftige Events“ | `pipeline/quellen_kennzahlen.py:60` |

Vollständig für `pipeline/`, `main.py`, `database/` und `web/lib/admin/` (grep `.gte("datum"` / `datum.gte`): Die Tabelle
oben deckt alle Pipeline-Stellen ab, die laufende Ausstellungen mit Beginn in der Vergangenheit heute ausschließen.
`main.py` filtert selbst nicht nach Datum. `database/` hat keine solchen Abfragen. `web/lib/admin/` filtert Events nicht
über `datum >= heute` für Aufbereitung (SEO nutzt abgelaufene Grenzen anders, `web/lib/admin/seo.ts:79–82`).

**Bewusst so lassen (brauchen kein „läuft noch“ für diesen Plan):**
- **Fernpool** (`web/lib/daten.ts:144–145`): nur Termine, die am Ferntag **beginnen** – Absicht für `/ausblick`.
- **Social / Magazin / Geburtstags-Tipps:** lesen den Website-Event-Pool bzw. `filtern(…, { mitLanglaeufern: true })`,
  nicht die Pipeline-`datum >= heute`-Abfragen (`web/lib/social/auswahl.ts:170`, `web/lib/magazin-auswahl.ts:112`).
- **Adressen-Stamm** (`adressen_ergaenzen.py:359`): Lookup bekannter Adressen ab einem Stichtag, keine Event-Aufbereitung.

Nebenbefund Pipeline: Sobald `datum_bis` gesetzt ist, setzt der Categorizer `ist_wiederkehrend` fest auf wahr
(`pipeline/categorizer.py:247–251`, Signal 1). Das trifft auch Ausstellungen – im Plan so hinnehmen (Anzeige/Logik
nutzen vor allem `datum_bis` / Langläufer).

Andere Stellen fragen schon „läuft noch“ ab: `pipeline/indexnow.py:215`, `pipeline/meldung_mail.py:212`,
`web/lib/daten.ts:146`, `web/lib/reihen.ts:43`.

### 1.4 Website: laufende Events kann sie schon

- Der Event-Pool enthält laufende Events (`datum >= heute` oder `datum_bis >= heute`, `web/lib/daten.ts:146`).
- Karten zeigen „läuft bis …“ (`web/lib/datum.ts:90`). „Abgelaufen“ richtet sich nach `datum_bis`
  (`web/lib/abgelaufen.ts:12–13`), und JSON-LD setzt `endDate` (`web/lib/json-ld.ts:103`).
- **Langläufer** sind Events mit mehr als 7 Tagen Laufzeit, außer Kategorien `nightlife` und `food` (Kommentar im Code:
  „Party und Food“, `web/lib/datum.ts:80–86`). In Tageslisten zählen sie nur am Starttag
  (`web/lib/datum.ts:212–215`), damit Ausstellungen nicht jede Tagesliste füllen.
- **Mit** `mitLanglaeufern: true` sind sie in Wochen-/Monats-Highlights, Zeitraumfiltern und Startseiten-Kandidaten
  (`web/lib/ableitungen.ts:361–362`, `:400`, `:858`; Startseite `web/lib/startseite.ts:44`).
- **Einschränkung Wochenende-Tipps:** `wochenendTipps` filtert nach `mitLanglaeufern: true`, verlangt danach aber
  **`uhrzeit` und `amFokustag`** (`ableitungen.ts:343–345`). Ausstellungen ohne Uhrzeit erscheinen dort **nicht**.
- Ortsseite: Events mit `datum_bis > datum` laufen als eigene „Läufer“-Gruppe (`web/app/orte/[slug]/page.tsx:146–147`).
- Folge: **Eine Ausstellung, die schon begonnen hat, erscheint in keiner klassischen Tagesliste** und nicht in den
  Wochenend-Tipps ohne Uhrzeit. Auffindbar: Zeiträume/Highlights, Ortsseite, Suche, Unterkategorie
  (`web/app/kategorie/[slug]/[unter]`), Sitemap über denselben Pool (`web/app/sitemap.ts:70`).
- Die Unterkategorie „Ausstellungen“ gibt es schon (`web/lib/unterkategorien.json:6`).
- Eine eigene Übersicht „Ausstellungen jetzt“ gibt es nicht.

### 1.5 Dubletten und W7

- Gleich ist ein Event bei gleichem Titel, Datum und Ort (`database/client.py:379` ff.). Ändert sich das Datum mit jedem
  Lauf (Kunstsammlung heute), entsteht je Lauf eine neue Zeile.
- W7 (`pipeline/quellen_kennzahlen.py:32–49`) zählt einen Rausgegangen-Termin als Lücke, wenn die Direktquelle an diesem
  **Tag** am selben Haus nichts hat. `datum_bis` spielt dabei keine Rolle. Deshalb meldet W7 die Tageskopien von
  Rausgegangen als Lücken (W7 K21, Lauf 30.11.).

---

## 2. Grundidee

1. **Eine Zeile je Ausstellung:** `datum` = echter Beginn, `datum_bis` = echtes Ende, `uhrzeit` leer, Ort = das Haus
   (K20 oder K21 statt „Kunstsammlung NRW“). Das Datum ändert sich nicht mehr von Lauf zu Lauf, damit greift der normale
   Dublettenabgleich.
2. **„Läuft noch“ statt „beginnt ab heute“:** Scraper behalten Ausstellungen, deren Ende heute oder später ist. Die
   Pipeline-Schritte aus 1.3 sehen sie ebenfalls.
3. **Rausgegangen-Tageskopien** einer Ausstellung, die wir direkt mit Spanne haben, werden nicht als eigene Events
   gespeichert (Abschnitt 4.4).
4. **W7** zählt jeden Tag zwischen Beginn und Ende einer Direktquelle als abgedeckt.
5. **Website:** Ausstellungen sind bis zum letzten Tag auffindbar. Wie prominent, entscheidet Q4.

---

## 3. Fragen an den Auftraggeber (Vorschläge von Claude)

| Nr. | Frage | Vorschlag | Abschnitt |
|---|---|---|---|
| Q1 | Welche Quellen in diesem Plan? | Kunstsammlung, Kunsthalle, Stadtbüchereien und Filmmuseum (gemeinsames JSON-LD-Muster), NRW-Forum (falls Schritt 0 Ausstellungen findet), Kulturportal, VisitDüsseldorf (Tageszeilen einer Ausstellung zusammenfassen). Kunstpalast bleibt abgeschaltet. Die bewusst ausgelassenen Häuser (Goethe-Museum, Insel Hombroich, Oberschlesisches Landesmuseum …) später in einem zweiten Schritt | 1.2, 4.1 · **entschieden 10.12.2026: wie vorgeschlagen** |
| Q2 | Ausstellung ohne erkennbares Ende? | **Offen (Rückfrage des Auftraggebers 10.12.2026), Entscheidung nach Schritt 0.** (a) wie vorgeschlagen: Beginn in der Zukunft → nur der Eröffnungstag (danach „bereits stattgefunden“); schon begonnen → nicht speichern, im Lauf-Report zählen. Folge: Die Ausstellung ist nur am Eröffnungstag sichtbar (auch nur dann Kandidat für Social), danach nicht mehr. (b) rollierendes Ende: solange die Quelle sie führt, `datum_bis` bei jedem Lauf auf etwa Lauftag + 7 Tage setzen und statt „läuft bis …“ „Ende offen“ zeigen (braucht eine Markierung, z. B. `ende_offen`); fällt sie aus der Quelle, läuft sie spätestens nach 7 Tagen ab. Schritt 0 zählt, wie viele Ausstellungen ohne Ende es gibt | 4.1 |
| Q3 | Dauerausstellungen und Sammlungen („K21 Sammlung“, „Ständige Sammlung“)? | nicht als Event. Sie gehören auf die Ortsseite (Orte-Guide), nicht in den Kalender | 4.1 · **entschieden 10.12.2026: wie vorgeschlagen** |
| Q4 | Wie sichtbar auf der Website? | (a) wie heute: Langläufer in Wochen-/Monats-Highlights und Zeiträumen, auf der Ortsseite, in der Suche und in der Unterkategorie „Ausstellungen“ (Wochenend-Tipps: siehe Q7); **plus** (b) eine eigene Seite `/ausstellungen` („Ausstellungen in Düsseldorf – jetzt laufend“, sortiert nach Ende, mit „läuft bis …“). Wird oft gesucht. Keine Box auf der Startseite | 1.4, 4.5 · **entschieden 10.12.2026: wie vorgeschlagen** |
| Q5 | Alte Tageszeilen (Kunstsammlung-Ausstellungen mit dem Datum eines Laufs, alle vergangen)? | per SQL ausblenden (`abgelehnt = true`), damit keine Seite „bereits stattgefunden“ zu einer laufenden Ausstellung im Index bleibt. Genaue Auswahl in Schritt 0 | 4.6 · **entschieden 10.12.2026: wie vorgeschlagen** |
| Q6 | KI-Kontingent | laufende Ausstellungen zählen in die 600 je Lauf (`main.py:125`). Laufende werden nach den Events der nächsten Tage kategorisiert. Schritt 0 misst die Menge | 4.2 · **entschieden 10.12.2026: wie vorgeschlagen** |
| Q7 | „Ganztägig“ (Antwort des Auftraggebers auf Rückfrage Nr. 10, 10.12.2026: **ja**, als eigene Angabe, nicht nur für Ausstellungen, auch für Stadtführungen zum Selbermachen und andere Angebote, die den ganzen Tag offen sind)? | Wie wird ein Event ganztägig, und wo wirkt das? Vorschlag: siehe 4.7 | 4.7 · **entschieden 10.12.2026: wie vorgeschlagen** |

---

## 4. Umsetzung

### 4.1 Scraper

- **Kunstsammlung:** für jede Ausstellung der Liste die Detailseite holen (4–8 Abrufe, 2 s Abstand nach
  `scraper/utils/http_client.py`). Spanne „T.M.JJJJ — T.M.JJJJ“ lesen, das Haus (K20/K21) von der Detailseite oder aus
  dem Titel. Ende vor heute → weglassen. Ohne Ende → Q2. „K21 Sammlung“ und Ähnliches → Q3. Der JSON-LD-Zweig
  (`:194`) behält Einträge mit Ende ab heute.
- **Gemeinsamer Baustein** `scraper/utils/laufzeit.py`: `laeuft_noch(beginn, ende, heute)` und
  `spanne_parsen(text)` für die üblichen deutschen Schreibweisen („12.9.2026 — 24.1.2027“, „bis 24. Januar 2027“,
  „12.09.–24.01.2027“). Tests mit Beispielen aus allen Quellen.
- **JSON-LD-Häuser** (Kunsthalle, Stadtbüchereien, Filmmuseum; Kunstpalast beim Wiedereinschalten): Beginn vor heute
  nur noch verwerfen, wenn kein `endDate` ab heute da ist.
- **Kulturportal:** Bei `:169` ebenso. Das Fenster gilt für den Beginn künftiger Ausstellungen (`vorschau_ende`), nicht für
  laufende.
- **VisitDüsseldorf:** Liegen mehrere `datesCache`-Termine eines Events ohne Uhrzeit (`startAt` leer,
  `visitduesseldorf.py:103`) an aufeinanderfolgenden Tagen **und** die Toubiz-Kategorien enthalten das Wort
  „ausstellung“ (`_kategorien` / `rootlineNames`+`secondaryCategories`, `:60–63`, Map-Eintrag `:40`), wird daraus
  **eine** Zeile mit Spanne. Nicht die DDA-Kategorie `kultur` allein – die treffen auch Theater, Film, Lesung
  (`:38–40`). Termine mit Uhrzeit (Führungen, Vorstellungen) bleiben einzelne Zeilen. Die Regel prüft Schritt 0 an
  echten Daten; Risiko Märkte/Festivals: Toubiz-Kategorie und fehlende Uhrzeit gegenprüfen.
- **NRW-Forum:** nur, wenn Schritt 0 Ausstellungen in der Quelle findet (Modultext nennt Ausstellungen,
  `nrw_forum.py:1–3`; Liste ist `/veranstaltungen`, `:7` / `LISTE_URL`).

### 4.2 Pipeline

- Die Abfragen aus 1.3 filtern auf `datum >= heute` **oder** `datum_bis >= heute` (wie `pipeline/indexnow.py:215`),
  sortiert weiter nach `datum`. Kategorisierung: erst Events ab heute, dann laufende (Q6).
- Prüfen, ob es weitere Stellen mit `datum`-Grenze gibt, die laufende Events brauchen (Anhang A, Punkt 2).

### 4.3 W7

`luecken_berechnen` (`pipeline/quellen_kennzahlen.py:32–49`) merkt sich je Haus alle Tage zwischen `datum` und
`datum_bis` (sonst nur `datum`) der Direktquelle (`quellen_rang == HAUS`). So deckt eine Ausstellung mit Spanne die
Rausgegangen-Tageskopien an Zwischentagen ab. Die Website-Warnregeln (`web/lib/admin/warnregeln.ts:81–85`) lesen nur
das gespeicherte Feld `scraper_laeufe.luecken` – **keine eigene Änderung** nötig, sobald die Kennzahl stimmt.

### 4.4 Rausgegangen-Tageskopien

Ein Rausgegangen-Event ohne Uhrzeit, dessen Tag in der Spanne einer Direktquellen-Ausstellung am selben Haus liegt und
dessen Titel ähnlich ist (`pipeline/deduplication.py` `aehnliches_event` / `_titel_passt`, `:231` ff.), wird nicht neu
gespeichert. Es zählt als Treffer der Ausstellung: Dubletten-Pfad in `database/client.py` `events_speichern` (Anreicherung,
`quellen` vereinigen, `:493–500`), Rang bleibt beim Haus.

**Problem heute:** `_tagesbestand` lädt nur Events mit **gleichem** `datum` (`client.py:264–280`). `bester_treffer`
(`deduplication.py:336`, Aufruf `client.py:478`) sieht eine Ausstellung mit Beginn 12.9. am Tag 10.12. deshalb nicht.

**Festlegung für die Umsetzung (zwei Stellen, Claude Runde 1, Nr. 11):**
1. **Im Lauf, vor dem Speichern:** `deduplizieren` (`pipeline/deduplication.py`, Aufruf `main.py:295`) vergleicht
   ähnliche Events nur innerhalb desselben Datums (`pro_datum`, `deduplication.py:549`). Die Ausstellung der Hausquelle
   (Beginn 12.9.) und die Rausgegangen-Kopie (10.12.) kommen aber im **selben Lauf** an; die Ortszuordnung mit
   `_haus_id` läuft vorher (`main.py:285`, `pipeline/ort_zuordnung.py:216–220`). `deduplizieren` legt deshalb zusätzlich
   einen Index der Spannen je Haus an (Events mit `datum_bis > datum`). Ein Rausgegangen-Event **ohne** Uhrzeit, dessen
   Tag in einer Spanne desselben Hauses liegt und dessen Titel passt, wird hineingemischt wie eine Dublette (Quellen
   vereinigt, Rang bleibt beim Haus). Das ist der Normalfall, weil die Hausquelle in jedem Lauf mitläuft.
2. **Beim Speichern, als Rückfall:** Liefert die Hausquelle in einem Lauf nichts (Ausfall), steht die Ausstellung nur in
   der Datenbank. Dann lädt `events_speichern` vor dem Insert für Rausgegangen-Events ohne Uhrzeit einen Spannen-Bestand:
   aktive Events desselben Hauses mit `datum <= Tag` und `datum_bis >= Tag`, einmal je Haus und Lauf geladen (wie
   `_tagesbestand`). Darauf `bester_treffer` bzw. Titelähnlichkeit. Treffer → Anreichern, kein Insert.

Rausgegangen-Termine **mit** Uhrzeit bleiben in beiden Fällen eigene Events.

### 4.5 Website (nur nach Q4 b)

- Neue Seite `/ausstellungen`: alle laufenden und in den nächsten 30 Tagen beginnenden Events mit Unterkategorie
  „Ausstellungen“ oder Langläufer der Kategorie Kultur. Sortierung: läuft bald aus, dann neu eröffnet. Je Karte das Haus
  und „läuft bis …“. Daten aus `eventPoolLaden` (Tag `EVENTS_CACHE_TAG` in `web/lib/daten.ts` – kein Extra-Cache).
  Canonical, Sitemap-Eintrag (wie andere Listenseiten in `web/app/sitemap.ts`), Link bei den Event-Links
  (`web/components/rahmen.tsx`). In `web/proxy.ts` die Route analog zu `/ausblick` bzw. Listenpfaden in Matcher und
  ggf. Bremse aufnehmen (`proxy.ts:67–68`, `:168`).
- Tageslisten bleiben wie heute (Langläufer nur am Starttag). Wochenend-Tipps: siehe 4.7 („ganztägig“).
- Hinweis „Ausstellung, läuft bis …“ auf der Eventseite, falls noch nicht vorhanden (prüfen; Meta-Zeile kann „läuft bis“
  schon, `datum.ts:90`).

### 4.7 „Ganztägig“ (nach Q7)

Heute hat ein Event entweder eine Uhrzeit oder keine. „Keine Uhrzeit“ heißt aber zweierlei: unbekannt (die Quelle nennt
sie nicht) oder den ganzen Tag offen (Ausstellung, Stadtführung zum Selbermachen, Rätselrallye, Lichtinstallation).
Nur das zweite soll „ganztägig“ heißen. Eine solche Angabe gibt es im Code noch nicht (grep „ganztägig“ ohne Treffer).

Vorschlag (Cursor prüft die Belege):
- **Datenbank:** neue Spalte `events.ganztaegig` (boolean, `null` = automatisch). SQL-Datei `ganztaegig_<datum>.sql`,
  wiederholbar, mit Kontrollblock. Die Pipeline schreibt die Spalte nie; sie ist nur für die Redaktion (Feldschutz wie
  `redaktion_felder`).
- **Automatisch ganztägig** (eine Funktion in `web/lib/datum.ts`, dieselbe Regel in Python für Tests und Social): keine
  Uhrzeit **und** mehrtägig (`datum_bis > datum`) **und** nicht `nightlife`/`food` (wie bei den Langläufern). Das trifft
  laufende Ausstellungen aus diesem Plan. Eintägige Angebote ohne Uhrzeit (etwa eine Stadtführung zum Selbermachen an
  einem Tag) bleiben „ohne Uhrzeit“, bis die Redaktion sie markiert. Scraper, die „ganztägig“ ausdrücklich lesen können
  (Toubiz-Feld, Text „ganztägig“), sind ein späterer Schritt, kein Teil dieses Plans.
- **Admin:** in der Event-Bearbeitung ein Schalter „ganztägig“ (automatisch / ja / nein).
- **Anzeige:** In der Zeitspalte steht „ganztägig“ statt nichts (`zeitKurz`/`zeitLang`, `web/lib/termine.ts:143–150`),
  in der Meta-Zeile „ganztägig · läuft bis …“. JSON-LD bleibt beim Datum ohne Uhrzeit.
- **Wochenend-Tipps** (`web/lib/ableitungen.ts:343–345`): ganztägige Events zählen wie Events mit Uhrzeit, aber
  höchstens **einer** je Tag, sortiert hinter die Termine mit Uhrzeit, damit die Tipps Termine bleiben. Bei Langläufern
  gilt weiter `amFokustag`; zu prüfen ist, ob das eine laufende Ausstellung am Samstag zulässt (Cursor, Anhang A).
- **Tageslisten:** unverändert (Langläufer nur am Starttag, siehe 1.4); eintägige ganztägige Events stehen dort mit
  „ganztägig“.

### 4.6 Alte Daten (nach Q5)

`database/ausstellungen_aufraeumen_<datum>.sql`: blendet die Kunstsammlung-Zeilen der laufenden Ausstellungen mit
Laufdatum aus (Auswahl über `quelle_name`, Titel der Ausstellungen aus Schritt 0, `datum < heute`). Wiederholbar, mit
Kontrollblock. Ausführen erst nach dem Deploy von Schritt 2.

---

## 5. Schritte

| Schritt | Inhalt | SQL | Abnahme |
|---|---|---|---|
| **0** | Messung, nur lesen: Scraper lokal ohne Datenbank laufen lassen und zählen. Wie viele laufende Ausstellungen liefern Kunstsammlung, Kunsthalle, Stadtbüchereien, Filmmuseum, NRW-Forum, Kulturportal und VisitDüsseldorf? Wie viele davon ohne Ende? Wie viele Rausgegangen-Tageskopien hängen daran (Website-Pool, anon-Schlüssel)? Ergebnis als Anhang C | – | Zahlen je Quelle; Q1–Q6 entschieden |
| **1** | Baustein `laufzeit.py`, Pipeline-Filter (4.2), W7 (4.3), Tests | – | Tests grün; Scraper unverändert. **Hinweis:** W7 kann sich für bereits mehrtägige Direktquellen-Events mit `datum_bis` ändern (weniger Scheinlücken). Pipeline greift für neue Zeilen mit vergangenem Beginn erst ab Schritt 2 |
| **2** | Kunstsammlung (4.1) | – | Lauf mit „Quelle testen“: 4 laufende Ausstellungen mit Spanne und Haus; beim nächsten Lauf keine neue Zeile |
| **3** | Kunsthalle, Stadtbüchereien, Filmmuseum, NRW-Forum (4.1) | – | je Quelle laufende Ausstellungen mit Ende, keine Dubletten |
| **4** | Kulturportal (4.1) | – | Anzahl wie in Schritt 0, KI-Kontingent hält |
| **5** | VisitDüsseldorf zusammenfassen (4.1) und Rausgegangen-Tageskopien (4.4) | – | Ausstellung eine Zeile; W7 für K21 ohne Scheinlücken |
| **6** | Website `/ausstellungen` (Q4 b) und „ganztägig“ (Q7, 4.7) | `ganztaegig_<datum>.sql` | Seite zeigt Franz Marc bis 24.1.2027; Sitemap; Zeitspalte „ganztägig“; Wochenend-Tipps mit höchstens einem ganztägigen Event je Tag; Schalter im Admin |
| **7** | Altlasten (Q5) | `ausstellungen_aufraeumen_<datum>.sql` | alte Tageszeilen ausgeblendet |

Cursor-Prüfungen: dieser Plan vor der Freigabe (Anhang A/B); die Umsetzung nach Schritt 1 + 2 und nach Schritt 5.
Rückweg je Schritt: Commit zurücknehmen. Die Daten sind nur neue Zeilen; Schritt 7 lässt sich per SQL umkehren
(`abgelehnt = false`).

## 6. Risiken

- **Laufzeit:** Der Lauf vom 09.12. brauchte 185 von 240 min. Detailseiten der Kunstsammlung: etwa 10–20 s.
  Kulturportal und VisitDüsseldorf brauchen keine zusätzlichen Abrufe.
- **KI-Kosten:** Mehr Events ohne Beschreibung. Laufende Ausstellungen werden aber nur einmal beschrieben, nicht je Lauf
  neu (heute entsteht je Lauf eine neue Zeile). Schritt 0 misst.
- **Falsches Zusammenfassen** bei VisitDüsseldorf oder Rausgegangen (z. B. ein Festival mit täglichen Programmpunkten):
  nur Termine ohne Uhrzeit, nur bei Ausstellungs-Kategorie, Tests mit echten Beispielen.
- **Tageslisten** zeigen eine laufende Ausstellung weiterhin nicht (bewusst, `web/lib/datum.ts:80`). Auffindbar ist sie
  über `/ausstellungen` (Q4 b), Zeiträume, Ortsseite und Suche.

## 7. Tests

- `tests/test_laufzeit.py`: Spannen in allen Schreibweisen; Ende vor heute; ohne Ende; Jahreswechsel.
- Kunstsammlung mit Fixtures (Liste und Detailseite vom 10.12.2026): 4 Ausstellungen, Spanne, K20/K21; „K21 Sammlung“
  entfällt.
- Pipeline: eine laufende Ausstellung mit Beginn gestern wird kategorisiert und beschrieben (Abfrage-Filter).
- W7: Ausstellung 12.9.–24.1. plus Rausgegangen-Tageskopien am 10.12. → keine Lücke; Konzert nur bei Rausgegangen → Lücke.
- Rausgegangen-Tageskopie ohne Uhrzeit in der Spanne, **im selben Lauf** wie die Ausstellung → `deduplizieren` mischt
  sie hinein (ein Event, beide Quellen); mit Uhrzeit → eigenes Event.
- Dasselbe **ohne** Hausquelle im Lauf → `events_speichern` findet die Ausstellung über den Spannen-Bestand, kein Insert
  (Mock); Bestand nur mit gleichem `datum` reicht nicht (Regression).
- VisitDüsseldorf: Zusammenfassen nur bei Toubiz-Kategorie mit „ausstellung“ und ohne `startAt`; Gegenbeispiel Theater/Markt.
- Website (vitest): `/ausstellungen` filtert und sortiert; Langläufer-Regel unverändert; Proxy/Sitemap-Pfad vorhanden.

---

## Anhang A: Prüfliste für Cursor

```
Prüfe den Plan docs/plan-ausstellungen-2026-12-10.md kritisch gegen den Code. Mindestens:
1. Abschnitt 1.2: Stimmt die Tabelle für jede Quelle (Belege Datei:Zeile)? Gibt es weitere Scraper, die Ausstellungen
   oder andere mehrtägige Events liefern und Beginn vor heute verwerfen oder das Datum auf „heute“ setzen
   (grep nach „< heute“, „heute.isoformat()“, „datum_bis“ in scraper/)? Stimmt der Randbefund zur Messe?
2. Abschnitt 1.3/4.2: Vollständige Liste aller Abfragen in pipeline/, main.py, database/ und web/lib/admin/, die auf
   `datum >= heute` filtern und laufende Events brauchen würden. Welche dürfen bewusst so bleiben (z. B. Social, Magazin,
   Newsletter), und warum? Folgen für KATEGORIEN_LIMIT (main.py:125) und max_sekunden.
3. Abschnitt 4.4: Wo im Speicherablauf (database/client.py `speichern`, `_tagesbestand`, `bester_treffer`;
   pipeline/deduplication.py) lässt sich „Rausgegangen-Tageskopie in der Spanne einer Ausstellung“ sauber erkennen?
   Der Tagesbestand lädt nur Events mit gleichem `datum` (client.py:264–280): Wie findet man die Ausstellung mit früherem
   Beginn? Was passiert mit `events.quellen`, Rang und `nur_rausgegangen`?
4. Abschnitt 4.3: Reicht die Änderung in `luecken_berechnen`, oder brauchen auch die Website-Warnregeln
   (web/lib/admin/warnregeln.ts) etwas?
5. Abschnitt 1.4/4.5: Stimmt die Beschreibung der Langläufer-Logik (web/lib/datum.ts, web/lib/ableitungen.ts)? Wo
   erscheint eine laufende Ausstellung mit Beginn in der Vergangenheit heute konkret (Seiten, Sitemap, Suche, Ortsseite,
   Reihen)? Passt eine Seite /ausstellungen zu Cache (EVENTS_CACHE_TAG), Bremse (web/proxy.ts) und Sitemap?
6. Abschnitt 4.1 VisitDüsseldorf: Ist „aufeinanderfolgende Termine ohne Uhrzeit + Ausstellungs-Kategorie“ aus dem
   Toubiz-JSON (datesCache, Kategorien) sicher erkennbar? Risiko für Märkte und Festivals?
7. Widersprüche, fehlende Tests, Reihenfolge der Schritte, Rückweg je Schritt, SQL (wiederholbar, Kontrollblock).
8. Runde 2 – Abschnitt 4.4 (Befund Nr. 11): Trägt der Abgleich in `deduplizieren` (Spannen-Index je Haus, `_haus_id`
   aus der Ortszuordnung vor dem Abgleich, main.py:285/295)? Reihenfolge der Events im Lauf, Rang, `quellen`.
9. Runde 2 – Abschnitt 4.7 „ganztägig“: Wo muss die Angabe überall ankommen (Zeitspalten, Meta-Zeile, Wochenend-Tipps
   mit `amFokustag`, Admin-Bearbeitung, Feldschutz, Social/Newsletter, JSON-LD)? Passt die Regel „ohne Uhrzeit und
   mehrtägig, nicht nightlife/food“, oder trifft sie Falsches (Märkte, Festivals, Messen)?
```

## Anhang B: Prüfschleife Cursor ↔ Claude

Ablauf wie beim Quellen-Ausbau: Cursor prüft den kompletten Plan kritisch gegen den Code und **ändert den Plan selbst**.
Danach meldet Cursor die Änderungen; der Auftraggeber gibt die Meldung an Claude weiter. Claude prüft jede Änderung
gegen den Code und nimmt sie an, passt sie an oder nimmt sie mit Begründung zurück. Das geht hin und her, bis eine Runde
keine kritischen und keine mittleren Befunde mehr bringt.

Regeln für beide Seiten:
- Arbeitsordner: Worktree `C:\Claude_DDD\.claude\worktrees\fork-scraper-6874a2` (Branch `claude/fork-scraper-6874a2`).
  Andere Ordner nicht anfassen.
- Geändert wird nur diese Plan-Datei. Kein Code, kein SQL ausführen, kein Commit, kein Push. Claude committet nach seiner
  Prüfung; gepusht wird erst mit OK des Auftraggebers.
- Q1–Q6 sind Vorschläge; entscheiden muss der Auftraggeber. Hält Cursor einen Vorschlag technisch für falsch, kommt er als
  „Rückfrage an den Auftraggeber“ in die Runde.
- Jede Tatsachenbehauptung über den Code mit `Datei:Zeile` belegen. Keine Zahlen erfinden; Unbekanntes als offen
  kennzeichnen.
- Sprache: Deutsch, Projektbegriffe wie im Plan, „Button“ statt „Knopf“, Nutzertexte per du.

### Runden

| Runde | Wer | Nr. | Schweregrad | Abschnitt | Befund | Änderung im Plan | Status |
|---|---|---|---|---|---|---|---|
| 1 | Cursor | 1 | mittel | 1.4, Q4 | `wochenendTipps` (`ableitungen.ts:343–345`) setzt `mitLanglaeufern: true`, filtert danach aber auf **`uhrzeit` und `amFokustag`**. Ausstellungen ohne Uhrzeit erscheinen dort nicht; der Plan sprach pauschal von „Wochenendansicht“. Wochen-/Monats-Highlights (`:361–362`) sind davon nicht betroffen. | 1.4 und Q4-Vorschlag präzisiert; Tageslisten vs. Tipps vs. Zeiträume getrennt | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 2 | mittel | 4.4 | `_tagesbestand` (`client.py:264–280`) lädt nur `eq("datum", …)`. `bester_treffer` (`client.py:478`, `deduplication.py:336`) findet eine Ausstellung mit früherem Beginn am Rausgegangen-Tag nicht. Ohne Extra-Abfrage würde 4.4 wirkungslos bleiben bzw. Dubletten weiter speichern. | 4.4: Spannungs-Bestand (Haus + `datum`/`datum_bis` deckt Tag) vor Insert festgeschrieben; Tests ergänzt | angepasst (Claude: Belege geprüft; ergänzt um den Abgleich im Lauf, siehe Nr. 11) |
| 1 | Cursor | 3 | mittel | 4.1 VisitDüsseldorf | DDA-Kategorie nach Map ist bei „ausstellung“ nur `kultur` (`visitduesseldorf.py:40`, `:66–72`) – dasselbe wie Theater/Film. „Ausstellungs-Kategorie“ allein ist unsicher für Märkte/Festivals/Reihen. | Regel auf Toubiz-Text „ausstellung“ in `_kategorien` + fehlendes `startAt` umgestellt; Gegenbeispiel in Tests | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 4 | mittel | 5 Schritt 1 | Abnahme „nichts ändert sich“ stimmt nicht für W7: `luecken_berechnen` würde bestehende Direktquellen mit `datum_bis` (Spanne) schon vor Scraper-Änderungen anders bewerten. | Abnahme Schritt 1: W7-Hinweis; Pipeline-Wirkung erst ab Schritt 2 | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 5 | gering | 1.2 Messe | Randbefund: Filter `ende_datum < heute` (`messe.py:198`) korrekt; im Append (`:217–233`) fehlt `datum_bis` komplett – Beleg war zu eng. | Beleg und Formulierung korrigiert | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 6 | gering | 1.2, Anhang A.1 | Weitere Scraper verwerfen Beginn vor heute, setzen aber nicht auf „heute“; einziger `datum = heute` bei vergangenem Start: Kunstsammlung. Philara schreibt `datum_bis` auf jede Tageszeile (`:192–193`). | Absatz ergänzt; Philara-Zeile präzisiert | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 7 | gering | 1.3 / 4.2 | Liste der `datum >= heute`-Abfragen in pipeline/ ist vollständig (grep). Bewusst auslassen: Fernpool, Social/Magazin über Website-Pool. Categorizer Signal 1 setzt bei `datum_bis` immer `ist_wiederkehrend` (`categorizer.py:247–251`). | Abschnitt 1.3 um Vollständigkeit, Ausnahmen und Signal-1 ergänzt | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 8 | gering | 4.3 | `warnregeln.ts:81–85` rechnet W7 nicht neu, zeigt nur `luecken` aus dem Lauf. | 4.3: keine Änderung an warnregeln nötig | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 9 | gering | 4.5 | Neue Seite braucht Sitemap/Proxy-Anschluss; Cache über `eventPoolLaden`/`EVENTS_CACHE_TAG`. Meta „läuft bis“ existiert schon (`datum.ts:90`). | 4.5 um Cache, Proxy, Meta-Hinweis ergänzt | angenommen (Claude: Belege geprüft) |
| 1 | Cursor | 10 | Rückfrage Auftraggeber | Q4 / 1.4 | Sollen laufende Ausstellungen (ohne Uhrzeit) irgendwann in den Wochenend-Tipps erscheinen, oder reichen Zeiträume + `/ausstellungen` (Q4 b)? Technisch wären Tipps mit Pflicht-`uhrzeit` heute ausgeschlossen. | – | Q7 und 4.7 neu | entschieden (Auftraggeber 10.12.: ja, „ganztägig“ als eigene Angabe, auch für Stadtführungen zum Selbermachen u. a.) |
| 1 | Claude | 11 | mittel | 4.4 | Die Hausquelle läuft in jedem Lauf mit; die Rausgegangen-Kopien kommen im selben Lauf. `deduplizieren` vergleicht nur innerhalb eines Datums (`deduplication.py:549`), deshalb landen beide bis zum Speichern als getrennte Events. Ein Spannen-Bestand nur aus der Datenbank sähe die Ausstellung desselben Laufs nicht, solange sie noch nicht gespeichert ist. Ortszuordnung mit `_haus_id` läuft vorher (`main.py:285`, `ort_zuordnung.py:216–220`). | 4.4: Hauptweg im Lauf (`deduplizieren` mit Spannen-Index je Haus), Datenbank-Bestand nur als Rückfall bei Ausfall der Hausquelle; Tests für beide Wege | angenommen |
| 1 | Claude | 12 | gering | 1.3 | Zu Nr. 7: `ist_wiederkehrend` wird auf der Website nicht gelesen (grep in `web/lib`, `web/app`, `web/components`). „Hinnehmen“ ist damit unschädlich. | – | angenommen |

Status-Werte: `geändert` (Cursor) · `angenommen` / `angepasst` / `zurückgenommen` (Claude, mit Begründung) ·
`Rückfrage Auftraggeber`.

## Historie

- 10.12.2026: erste Fassung (Claude), nach der Frage des Auftraggebers zu W7 bei K21. Der Auftraggeber hat Variante B
  (Plan mit Cursor-Prüfung) statt einer direkten Reparatur gewählt.
- 10.12.2026: Cursor-Prüfung Runde 1 (gegen Code im Worktree `fork-scraper-6874a2` @ `d542b5a`). Plan-Datei angepasst;
  Runden-Tabelle Anhang B. Kein Commit durch Cursor.
- 10.12.2026: Claude prüft Runde 1: Nr. 1, 3–9 angenommen, Nr. 2 angepasst (Abgleich im Lauf, Nr. 11), Nr. 12 ergänzt; Nr. 10 an den Auftraggeber. Keine kritischen Befunde; nächste Cursor-Runde prüft Nr. 11.
- 10.12.2026: Auftraggeber zu Nr. 10: „ganztägig“ als eigene Angabe (auch Stadtführungen zum Selbermachen). Neu: Q7, Abschnitt 4.7, Schritt 6 erweitert.
- 10.12.2026: Auftraggeber entscheidet Q1, Q3–Q7 wie vorgeschlagen. Q2 offen (Rückfrage zur Folge ohne Ende); Variante (b) „rollierendes Ende“ ergänzt, Entscheidung nach der Messung in Schritt 0.
