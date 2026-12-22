# Plan: Laufende Ausstellungen – einmal gespeichert, mit Beginn und Ende, auf der Website auffindbar – erste Fassung

Status: **Freigegeben am 18.12.2026** (Auftraggeber). Cursor-Prüfung Runde 1 bis 6 erledigt und von Claude geprüft
(Anhang B); Q1–Q7, Nr. 16, Nr. 24 und Nr. 29–31 (aus Schritt 0, Anhang C) entschieden. Schritt 0 erledigt, Schritt 1
und 2 gebaut; Cursor-Prüfung der Umsetzung erledigt („pushfähig: ja“ nach der zweiten Nachprüfung), Befunde 32–38 behoben; Push auf den Hauptbranch am 18.12.2026 mit OK des Auftraggebers. **Schritt 3 gebaut und am 18.12.2026 gepusht, mit Umsetzungsnotiz D12 (Anhang D, Abschnitt Schritt 3); Cursor-Prüfung „pushfähig: ja“, keine Befunde (`docs/cursor-pruefung-ausstellungen-schritt-3-2026-12-18.md`).** **Schritt 4 (Kulturportal) gebaut, nicht gepusht (Anhang D, Abschnitt Schritt 4).** *(Stand 21.12.2026: Schritte 4–7 und D26–D28 gepusht; Selbstprüfung und Cursor-Gesamtprüfung vom 21.12. mit D29–D32 in Anhang D, Abschnitt „Prüfung 21.12.“ – Stand siehe Historie.)* Gebaut wird Schritt für Schritt (Abschnitt 5), jeder Schritt mit eigenem OK. Jeder Push ist ein Live-Deploy;
SQL führt der Auftraggeber im Supabase-SQL-Editor aus.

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
| VisitDüsseldorf | eine Zeile je Termin aus `datesCache` im 120-Tage-Fenster. Hat eine Ausstellung tägliche Termine, entsteht je Öffnungstag eine Zeile – **auch mit Uhrzeit** (Öffnungszeit als `startAt`, Beispiel Nr. 24: Adolf Bierbrauer im Maxhaus, Di–Sa 11:00, je Öffnungstag eine Zeile, auf der Website als Reihe). Wie viele Ausstellungen das betrifft, ist **offen (Schritt 0)** | `scraper/tier1/visitduesseldorf.py:89–125` |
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

- Gleich ist ein Event bei gleichem Titel, Datum und Ort und gleicher oder fehlender Uhrzeit (`database/client.py:541–559`).
  Ändert sich das Datum mit jedem Lauf (Kunstsammlung heute), entsteht je Lauf eine neue Zeile. Schritt 1b (geänderte Uhrzeit,
  `client.py:561–568`, Commit `0a82f0a`) trifft eine Kopie an einem anderen Tag nicht: anderes `datum`, keine Umstellung.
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
| Q2 | Ausstellung ohne erkennbares Ende? | **Entschieden 10.12.2026: Variante (b) „rollierendes Ende“**, unabhängig davon, wie oft es vorkommt (Auftraggeber: „sauber“). Solange die Quelle die Ausstellung führt, bekommt sie ein vorläufiges Ende (Lauftag + `ROLL_TAGE`) und die Markierung `ende_offen`; die Website zeigt „Ende offen“ statt „läuft bis …“. Fällt sie aus der Quelle, läuft sie spätestens nach `ROLL_TAGE` ab. Nennt die Quelle später ein Ende, gilt das echte Ende. Verworfen: (a) nur Eröffnungstag bzw. weglassen – dann wäre die Ausstellung nur am Eröffnungstag sichtbar. Umsetzung 4.8 | 4.1, 4.8 |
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
  dem Titel. Ende vor heute → weglassen. Ohne Ende → rollierendes Ende (Q2, 4.8). Ausgeschlossen: nur „Dauerausstellung“, „Ständige Sammlung“, Titel, die nur „<Haus> Sammlung“ heißen (z. B. „K21 Sammlung“), und Einträge ohne Ende (Q3, präzisiert Nr. 29). Der JSON-LD-Zweig
  (`:194`) behält Einträge mit Ende ab heute.
- **Gemeinsamer Baustein** `scraper/utils/laufzeit.py`: `laeuft_noch(beginn, ende, heute)`, `rollierendes_ende(beginn, heute)` (4.8) und
  `spanne_parsen(text)` für die üblichen deutschen Schreibweisen („12.9.2026 — 24.1.2027“, „bis 24. Januar 2027“,
  „12.09.–24.01.2027“). Tests mit Beispielen aus allen Quellen.
- **JSON-LD-Häuser** (Kunsthalle, Stadtbüchereien, Filmmuseum; Kunstpalast beim Wiedereinschalten): Beginn vor heute
  nur noch verwerfen, wenn kein `endDate` ab heute da ist. *(Kunstpalast mit D32 schon jetzt umgestellt, 21.12.2026.)* Laut Anhang C liefert derzeit keines dieser Häuser JSON-LD.
- **Stadtbüchereien (Nr. 31):** Der HTML-Zweig liest die Spanne der Liste („28.09.2026 - 18.12.2026“, `spanne_parsen`).
  Ausstellung = Kategorie „Ausstellung“ oder „Ausstellung“ im Titel; andere Einträge mit Spanne (Adventtreff) bleiben
  wie heute. Ausstellungen der Zentralbibliothek kommen auch über VisitDüsseldorf („Zentralbibliothek im KAP1“): der
  Spannen-Abgleich in `deduplizieren` (4.4, Teil 1) führt gleiche Titel mit überlappender Spanne am selben Haus
  zusammen, die Stadtbüchereien gehen als Haus vor.
- **Kulturportal:** Bei `:169` ebenso. Das Fenster gilt für den Beginn künftiger Ausstellungen (`vorschau_ende`), nicht für
  laufende.
- **VisitDüsseldorf** (neu gefasst nach Nr. 24, 18.12.2026): Das Toubiz-JSON (`data-tb-detail-event`) nennt je Event
  `firstDate`/`lastDate` (Beginn und Ende) und `dateIntervals` mit Wiederholungsregel, Öffnungszeiten (`startAt`/`endAt`)
  und Schließtagen (`disabledDates`). Beispiel Bierbrauer: `firstDate` 01.10.2026, `lastDate` 23.01.2027, zwei Regeln
  „Jeden Di, Mi, Do, Fr“ 11–18 Uhr und „Jeden Sa“ 11–17 Uhr, Weihnachtspause als Schließtage; 69 Termine, alle mit
  `startAt` 11:00. **Regel:** Toubiz-Kategorie enthält „ausstellung“ (`_kategorien`, `visitduesseldorf.py:60–63`;
  nicht die DDA-Kategorie `kultur`, die auch Theater, Film, Lesung trifft) **und** `firstDate.date` < `lastDate.date`
  **und** die Termine stammen aus wiederkehrenden `dateIntervals` (Regel `weekly`/`daily`, nicht nur Einzeltermine)
  → **eine** Zeile: `datum` = `firstDate`, `datum_bis` = `lastDate` (echtes Ende, `ende_offen = false`),
  `uhrzeit` = null. Die Uhrzeit ist hier Öffnungszeit, kein Beginn – sie ist **kein** Ausschlusskriterium mehr. Die
  Öffnungszeiten kommen als `uhrzeit_hinweis` mit („Di–Fr 11–18 Uhr, Sa 11–17 Uhr“, höchstens 60 Zeichen,
  `database/uhrzeit_hinweis_2026-11-26.sql:8`). Höchstens drei Regeln; sind es mehr, ein kurzer Hinweis
  („Öffnungszeiten auf der Seite des Hauses“), nicht leer. Leer würde auf der Karte zu „ganztägig“ (4.7), obwohl
  es Öffnungszeiten gibt. Steht der Hinweis, zeigt die Meta-Zeile ihn, nicht das Wort „ganztägig“. Die
  Wochenend-Tipps bleiben für den Langläufer ohne Uhrzeit (Nr. 16). Lücken durch Ruhe- und Schließtage ändern nichts.
  **Lesen:** Der Kalender sieht nur den gekürzten Zwischenspeicher (`visitduesseldorf.py:84`, `datesCache` `:89`).
  `_event_lesen` behält `firstDate`, `lastDate`, `dateIntervals` und `endAt` heute nicht
  (`visitduesseldorf_fuehrungen.py:221–234`, `datesCache` nur `date`/`startAt`/`active`/`isCancelled`/`closed`/`soldOut`).
  Die Regel ergänzt diese Felder dort. Fehlen sie im Roh-JSON, bleiben die Tageszeilen. **Nachladen (Nr. 27, Runde 6):**
  `CACHE_VERSION` (`visitduesseldorf_fuehrungen.py:97`) wird **nicht** erhöht – eine neue Version leert den ganzen
  Zwischenspeicher (`_cache_laden` `:107–108`), und mit `MAX_NEU_JE_LAUF = 200` (`:301`) fehlten VisitDüsseldorf-Events
  dann über mehrere Läufe. `seiten_laden` überspringt eine Seite, deren `lastmod` schon im Zwischenspeicher steht
  (`:333–334`). Ausstellungs-Seiten ohne den Schlüssel `firstDate` im `roh` werden trotzdem nachgeladen, Führungen
  nicht (`ist_fuehrung`). Der Merker ist der **Schlüssel**, nicht ein gefülltes Datum: nach dem Laden steht
  `firstDate` im `roh`, auch wenn der Wert leer ist, sonst käme dieselbe Seite jeden Lauf wieder. Geänderte Seiten
  (neuer `lastmod`) gehen **vor** dem Nachladen; das Nachladen füllt nur den Rest des Kontingents 200. „Vorrangig“
  würde sonst einen ganzen Lauf nur mit Ausstellungs-Seiten füllen und neue Termine liegen lassen (`:337–339`).
  *(Geändert mit D29, 21.12.2026: Jeder Lauf hatte über 200 geänderte Seiten, das Nachladen kam nie dran. Jetzt fester
  Vorrang von bis zu 30 Seiten (`NACHLADEN_VORRANG`) vor den geänderten Seiten, der Rest wie bisher danach.)*
  Bis die Seite nachgeladen ist, bleiben die Tageszeilen. Die Spanne kommt nicht aus
  `datesCache` im Fenster `heute` bis `vorschau_ende` (`visitduesseldorf.py:96`): `firstDate` darf vor heute liegen,
  `lastDate` hinter den 120 Tagen. Sonst wanderte `datum` jeden Lauf und es entstünde eine neue Zeile.
  `dateIntervals` steht im Roh-Attribut (Weihnachtsmarkt-Plan, dort als Feld genannt); `endAt` unterscheidet Sa 11–17
  von Di–Fr 11–18, `startAt` allein nicht. Theater, Markt, Festival ohne das Wort „ausstellung“ in den
  Toubiz-Kategorien bleiben Einzelzeilen (`KATEGORIE_MAP` `:38–42` mappt sie auf kultur/food/musik, der Text enthält
  „ausstellung“ nicht). Draußen bleiben nur „Dauerausstellung“, „Ständige Sammlung“, Titel, die nur „<Haus> Sammlung“ heißen (z. B. „K21 Sammlung“), und Einträge ohne Ende (Q3, präzisiert Nr. 29); „Sammlung“ in einem Titel mit echtem Ende ist eine Sonderausstellung (Porzellan-Sammlung van Meeteren, Hetjens). Ein
  Einzeltermin mit anderer Uhrzeit neben der Wochenregel (Vernissage) bleibt eine eigene Zeile. Führungen schließt
  der Scraper ohnehin aus (`ist_fuehrung`, `:75–77`, vor der Terminschleife `:87`). Schritt 0 zählt an echten Daten,
  wie viele Events die Regel trifft, und listet sie zur Sichtprüfung.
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

Ein Rausgegangen-Event, dessen Tag in der Spanne einer Direktquellen-Ausstellung am selben Haus liegt und dessen Titel
normalisiert **gleich** ist, wird nicht neu gespeichert – mit oder ohne Uhrzeit (Nr. 30: die Kopien tragen die Öffnungszeit
11:00, Anhang C). Nicht `_titel_passt` (`pipeline/deduplication.py:182–198`): das träfe auch „K21 Ausstellungseröffnung:
Thomas Schütte“. `aehnliches_event`
(`:231`, Datumsgleichheit `:239`) scheidet aus, weil Beginn und Tageskopie verschiedene Daten haben. Der Treffer läuft
über den Dubletten-Pfad in `events_speichern` (Anreicherung `database/client.py:610–616`, `quellen` schon im Lauf
vereinigt). Der Rang bleibt beim Haus.

**Problem heute:** `_tagesbestand` lädt nur Events mit **gleichem** `datum` (`client.py:264–280`; die Zeilen stehen auch nach
Commit `0a82f0a`, der Block davor ist unverändert). `bester_treffer` (`deduplication.py:336`, Aufruf `client.py:592`) sieht
eine Ausstellung mit Beginn 12.9. am Tag 10.12. deshalb nicht. `aehnliches_event` verlangt dasselbe Datum
(`deduplication.py:239`) und taugt für den Spannen-Abgleich nicht. Die Anreicherung eines Treffers steht bei
`client.py:610–616`.

**Festlegung für die Umsetzung (zwei Stellen, Claude Runde 1, Nr. 11; Runde 2 präzisiert):**
1. **Im Lauf, vor dem Speichern:** `deduplizieren` (`pipeline/deduplication.py`, Aufruf `main.py:295`) vergleicht
   ähnliche Events nur innerhalb desselben Datums (`pro_datum.get(datum)`, `deduplication.py:579`). Die Ausstellung der Hausquelle
   (Beginn 12.9.) und die Rausgegangen-Kopie (10.12.) kommen im **selben Lauf** an. Die Ortszuordnung setzt `_haus_id`
   vorher (`main.py:280–287`, `zuordnen_alle` → `annotieren`, `pipeline/ort_zuordnung.py:215–222`; `_haus_id` ist
   `parent_id` oder die eigene `ort_id`, `:129`). Rausgegangen steht in `QUELLEN` **zuletzt** (`main.py:218–220`), die
   Hauszeile ist im Index also schon da, wenn die Kopie drankommt. Der Abgleich läuft an der Kopie, nicht umgekehrt.
   Index: Haus-Zeilen **ohne Uhrzeit** mit `datum_bis > datum` und Rang Haus (`quellen_rang == HAUS`, wie
   `quellen_kennzahlen.py:38`). Eine Rausgegangen-Zeile (Uhrzeit egal, Nr. 30), deren Tag in **genau einer** solchen Spanne
   desselben Hauses liegt und deren Titel normalisiert gleich ist (wie `_titel_norm`, `database/client.py`; nicht
   `_titel_passt`, nicht `aehnliches_event`), wird hineingemischt (`_events_mergen`, `:446`). Die **Uhrzeit der Kopie
   wird nicht übernommen** – heute bekamen so 34 Kunstsammlung-Zeilen 11:00 (Anhang C). Fehlt `_haus_id` (Zuordnung „kein“ oder „mehrdeutig“,
   `ort_zuordnung.py:169–171`), gilt `_ort_passt` (`deduplication.py:167–179`). Mehrere passende Spannen: nicht mischen.
   Das Haus hat Rang 1, Rausgegangen Rang 5 (`quellen_rang.py:29`, `:33`): die Basis bleibt das Haus (`:463–471`),
   `datum` und `datum_bis` bleiben (nicht in `_ANREICHERBARE_FELDER`, `:26–36`), `quellen` werden vereinigt (`:475–476`)
   und beim Speichern geschrieben (`client.py:521–522`). Die Zeile zählt danach nicht als `nur_rausgegangen`
   (`quellen_kennzahlen.py:65`).
2. **Beim Speichern, als Rückfall:** Liefert die Hausquelle in einem Lauf nichts, steht die Ausstellung nur in der
   Datenbank. Dann lädt `events_speichern` vor dem Insert für Rausgegangen-Events einen Spannen-Bestand:
   sichtbare Events (`abgelehnt = false`) mit `datum <= Tag` und `datum_bis >= Tag`, einmal je Haus und Lauf, Zeilen
   mit `annotieren` (`ort_zuordnung.py:215`) wie `_tagesbestand` (`client.py:275–276`). Treffer nach derselben Regel wie
   in 1 (`_titel_passt`, genau eine Spanne), nicht über `bester_treffer`. *(Umgesetzt mit normiertem Titelvergleich, `deduplication.py`, Nr. 30.)* Treffer → Anreichern (`client.py:610–616`),
   kein Insert.

Rausgegangen-Termine mit **eigenem** Titel (Eröffnung, Sneak Peek, Führung, „Eintritt frei von 15–18 Uhr“, meet+talk) bleiben in beiden Fällen eigene Events, auch in der Spanne. Philara-Tageszeilen tragen schon
`datum_bis` (`philara.py:192–193`); mehrere Zeilen derselben Spanne lösen keinen Mix aus (Regel „genau eine“).

### 4.5 Website (nur nach Q4 b)

- Neue Seite `/ausstellungen`: alle laufenden und in den nächsten 30 Tagen beginnenden Events mit Unterkategorie
  „Ausstellungen“ oder Langläufer der Kategorie Kultur. Sortierung: läuft bald aus, dann neu eröffnet. Je Karte das Haus
  und „läuft bis …“; bei `ende_offen` „Ende offen“ ohne Datum (4.8). Daten aus `eventPoolLaden` (Tag `EVENTS_CACHE_TAG` in `web/lib/daten.ts` – kein Extra-Cache).
  Canonical, Sitemap-Eintrag (wie andere Listenseiten in `web/app/sitemap.ts`), Link bei den Event-Links
  (`web/components/rahmen.tsx`). In `web/proxy.ts` die Route analog zu `/ausblick` bzw. Listenpfaden in Matcher und
  ggf. Bremse aufnehmen (`proxy.ts:67–68`, `:168`).
- Tageslisten bleiben wie heute (Langläufer nur am Starttag). Wochenend-Tipps: siehe 4.7 („ganztägig“).
- Hinweis „Ausstellung, läuft bis …“ auf der Eventseite, falls noch nicht vorhanden (prüfen; Meta-Zeile kann „läuft bis“
  schon, `datum.ts:90`). Bei `ende_offen` ohne Datum, wie in 4.8.

### 4.7 „Ganztägig“ (nach Q7)

Heute hat ein Event entweder eine Uhrzeit oder keine. „Keine Uhrzeit“ heißt aber zweierlei: unbekannt (die Quelle nennt
sie nicht) oder den ganzen Tag offen (Ausstellung, Stadtführung zum Selbermachen, Rätselrallye, Lichtinstallation).
Nur das zweite soll „ganztägig“ heißen. Ein Schalter dieses Namens existiert nicht. Es gibt schon `uhrzeit_hinweis`
(Zeitfenster, `database/uhrzeit_hinweis_2026-11-26.sql`, Eventseite `web/app/event/[kategorie]/[slug]/page.tsx:213`):
der Hinweis ersetzt „Uhrzeit siehe Veranstalter“. Das Wort „ganztägig“ steht dort nur im SQL-Kommentar zu den Listen.

Vorschlag (Runde 2):
- **Datenbank:** neue Spalte `events.ganztaegig` (boolean, `null` = automatisch). SQL-Datei `ganztaegig_<datum>.sql`,
  wiederholbar, mit Kontrollblock. ~~Die Pipeline schreibt die Spalte nie.~~ *(Geändert mit D27, 21.12.2026: Scraper setzen `true`, wenn die Quelle einen Termin ausdrücklich ganztägig nennt – nur bei `null`, nie `false`; Anhang D.)* Der Admin nimmt sie in `BEARBEITBAR` auf
  (`web/lib/admin/events.ts:9–14`); eine gesetzte Ja/Nein-Wahl landet in `redaktion_felder` wie die anderen Felder
  (`updateBauen`). Die Website liest sie im Event-Pool mit (`web/lib/daten.ts:21`, neben `uhrzeit_hinweis`).
- **Automatisch ganztägig** (eine Funktion in `web/lib/datum.ts`, dieselbe Regel in Python für Tests): keine Uhrzeit
  **und** Langläufer (`istLanglaeufer`, `datum.ts:84–86`: `datum_bis`, mehr als 7 Tage, nicht `nightlife`/`food`).
  Das trifft die Ausstellungen dieses Plans. „Mehrtägig“ allein (`datum_bis > datum`) trifft auch kurze Märkte ohne
  Uhrzeit, zum Beispiel den Handmade-Adventsmarkt 28.–29.11., Kategorie `community`
  (`data/weihnachtsmaerkte/kleine_maerkte.csv`, Zeile „Handmade-Adventsmarkt“). Food-Märkte bleiben wegen der Kategorie
  draußen. Messen haben heute keine Uhrzeit und Kategorie `community` (`messe.py:35`, `:221`), speichern aber kein
  `datum_bis` (`:217–233`) und werden deshalb nicht automatisch ganztägig. Ein Markt ohne Uhrzeit, der länger als sieben
  Tage läuft, bliebe ganztägig; in der CSV der kleinen Märkte ist keiner so. Eintägige Angebote ohne Uhrzeit (Stadtführung
  zum Selbermachen) bleiben „ohne Uhrzeit“, bis die Redaktion sie markiert. Scraper, die „ganztägig“ ausdrücklich lesen,
  sind ein späterer Schritt. *(Umgesetzt als D27, 21.12.2026, Anhang D.)* *(Geändert mit D30, 21.12.2026: Langläufer
  der Kategorie `musik` und Kultur mit Unterkategorie theater/oper-tanz/film/comedy sind **nicht** automatisch ganztägig
  – Tonhalle-Konzertreihen und Varieté-Shows ohne Uhrzeit hießen sonst „ganztägig“; `ganztaegigAutomatisch`.)*
- **Vorrang:** Steht `uhrzeit_hinweis`, zeigen Eventseite und Meta-Zeile den Hinweis, nicht das Wort „ganztägig“.
  Eine Uhrzeit schlägt beides. Die Wochenend-Tipps (Langläufer ohne Uhrzeit) bleiben.
- **Admin:** Schalter „ganztägig“ (automatisch / ja / nein) in `web/app/admin/events/[id]/bearbeiten.tsx`. `updateBauen`
  (`web/lib/admin/events.ts:158`) schreibt gesetzte Felder nach `redaktion_felder` (`:164`).
- **Anzeige:** Zeitspalte `zeitKurz`/`zeitLang` (`web/lib/termine.ts:143–150`); Meta-Zeile `metaZeile`
  (`datum.ts:89–93`, laufende Events zeigen heute nur „läuft bis …“, die Uhrzeit fällt weg) wird zu
  „ganztägig · läuft bis …“, solange das Event schon läuft. Bei `ende_offen` steht dort „Ende offen“ statt des
  vorläufigen Datums (4.8), also „ganztägig · Ende offen“. Eventseite: das leere „Uhrzeit siehe Veranstalter“
  (`page.tsx:213`) wird „ganztägig“, wenn die Regel greift und kein `uhrzeit_hinweis` da ist. JSON-LD bleibt beim Datum
  ohne Uhrzeit (`json-ld.ts:34–36`, `startDatum`). Social-Folien: `wannText` lässt eine leere Uhrzeit weg
  (`web/lib/social/folien.tsx:166–169`); dort dasselbe Wort, die Python-Seite reicht die Uhrzeit nur durch
  (`pipeline/social.py:336`). Meldungs-Mail: `termin_text` (`pipeline/meldung_mail.py:85–92`) nennt ohne Uhrzeit keinen
  Zusatz; ganztägig ergänzt das Wort. Ein Newsletter-Layout mit eigener Uhrzeit-Zeile gibt es daneben nicht.
- **Wochenend-Tipps** (Funktion `wochenendProgramm`, `ableitungen.ts:328–349`; die Prüfliste nennt sie `wochenendTipps`).
  Die Auswahl mit Uhrzeit bleibt: `e.uhrzeit && breite >= 1 && amFokustag` (`:343–345`), dann `vielfaeltig`
  (`:262–286`, Plätze Fr 3 / Sa 4 / So 3, `:317`). `vielfaeltig` sortiert nach Bild und Kategorie, nicht nach Uhrzeit.
  `nachZeit` (`:346`, fehlende Uhrzeit wie „99“, `:104`) sortiert nur die schon gewählte Menge. Ein ganztägiger
  Langläufer in derselben Kandidatenliste würde deshalb einen Termin mit Uhrzeit verdrängen. **Bau:** die bisherigen
  Kandidaten zuerst. Ist danach noch ein Platz frei, höchstens **ein** ganztägiger Langläufer dazu (Stufe mindestens 1,
  nicht in `benutzt`), ans Ende. `benutzt` (`:334`, `:347`) sperrt dieselbe Id am nächsten Wochenendtag. Volle Tage
  bleiben bei den Terminen; die Ausstellung rückt auf den nächsten Tag mit freiem Platz, nicht auf alle drei.
  `beliebtheitOhneFlaggen` gibt für eine Uhrzeit +3 (`:57`); ganztägig bekommt diese Punkte nicht. Keine künstliche
  Uhrzeit speichern.
- **Fokustag (Nr. 16, entschieden 10.12.2026):** `amFokustag` (`ableitungen.ts:687–688`) und `fokustag` (`:680–684`)
  bleiben, wie sie sind. Die Ausnahme steht nur in `wochenendProgramm`. Unverändert bleiben damit die fünf Plätze
  (`startPlaetze`, `:771`, Fokustag `:780`; Aufruf `startseite.ts:44`), „Beliebt“ (`beliebtAuswahl`, `:839–842`),
  „Für dich“ (`fuer-dich.ts:111`) und `tippGilt` (`:695`). Die Wochenend-Box der Startseite (`startseite.ts:50`) und
  `/wochenende` (`web/app/wochenende/page.tsx:47`) nutzen `wochenendProgramm` und zeigen die Ausstellung damit.
  Social hängt an derselben Funktion: `wochenendKandidaten` (`web/lib/social/auswahl.ts:175–178`) stellt die Tipps
  vor den Rest, `wochenendZahlen` (`ableitungen.ts:864`) nimmt je Tag das erste Beispiel. Beide filtern danach weiter
  auf `e.uhrzeit`, sonst rutscht die Ausstellung ins Karussell und in „Wochenende in Zahlen“. `tagesRang`
  (`auswahl.ts:171`) verlangt Uhrzeit und Fokustag schon selbst. Magazin ruft `wochenendProgramm` nicht auf.
  Bei rollierendem Ende (4.8) würde `fokustag` mit jedem Lauf springen (Nr. 17); die Tipps-Ausnahme umgeht das.
  Auf Startseiten-Plätzen und in „Für dich“ bleibt der Sprung, weil dort `amFokustag` gilt. Das ist die Entscheidung
  Nr. 16, kein zweiter Weg.
- **Tageslisten:** unverändert (Langläufer nur am Starttag, `datum.ts:212–215`). Eintägige Events, die die Redaktion
  auf ganztägig setzt, stehen dort mit „ganztägig“.

### 4.8 Rollierendes Ende (Q2 b)

- **Regel im Scraper** (über `laufzeit.py`): Ausstellung mit bekanntem Beginn, ohne Ende, von der Quelle aktuell geführt →
  `datum` = Beginn, `datum_bis` = max(Beginn, Lauftag) + `ROLL_TAGE`, `ende_offen = true`. `ROLL_TAGE = 10` bleibt.
  Der Job läuft nur, wenn der Unix-Tag durch 3 teilbar ist (`scrape.yml:27–28`), also alle 3 Tage. *(Seit 17.12.2026
  nach Abstand zum letzten Lauf, weiter etwa alle 3 Tage; `scrape.yml`.)* `datum_bis` liegt
  10 Tage nach dem letzten erfolgreichen Lauf. Sichtbar ist die Ausstellung, solange das Ende nicht vor heute liegt
  (`istAbgelaufen`, `web/lib/abgelaufen.ts:12–13`). Ein ausgefallener Lauf lässt 6 Tage bis zum nächsten, zwei lassen 9:
  beides liegt unter 10. Drei ausgefallene Läufe (12 Tage) nehmen sie einen Tag von der Website; der nächste Lauf
  findet dieselbe Zeile (Titel + Beginn + Ort) und zieht `datum_bis` nach. Es entsteht keine zweite Zeile.
  `istLanglaeufer` verlangt mehr als 7 Tage (`datum.ts:33–35`, `:84–86`). 10 Tage sind das auch bei Beginn heute,
  deshalb ist eine offene Ausstellung vom ersten Tag an Langläufer und kann ganztägig sein (4.7). 7 Tage oder weniger
  würden die Automatik und die Tipps-Ausnahme verfehlen. **Ohne Beginn und ohne Ende** (nur „aktuell“) wird nichts
  gespeichert und im Lauf-Report gezählt: `datum` wäre sonst der Lauftag und jeder Lauf erzeugte eine neue Zeile
  (genau der heutige Fehler der Kunstsammlung).
- **Datenbank:** Spalte `events.ende_offen` (boolean, `not null default false`), SQL `ausstellungen_ende_offen_<datum>.sql`,
  wiederholbar, mit Kontrollblock; ausführen **vor** dem Deploy des ersten Scrapers, der sie setzt. Fehlt die Spalte,
  speichert `events_speichern` ohne sie weiter und zieht `datum_bis` nicht nach (Muster `_spalte_pruefen`,
  `database/client.py:84–111`, Feld weglassen wie `ticket_url` bei `:524–525`).
- **Speichern** (`events_speichern`, `_anreicherungs_update_bauen`, `client.py:138–235`): Heute füllt die Anreicherung
  nur leere Felder (`:189`); `datum_bis` steht nicht in `_ANREICHERBARE_FELDER` (`:38–47`) und wird nicht nachgezogen.
  Die Abgleich-Select lädt das Ende heute nicht (`_ABGLEICH_SPALTEN`, `:64–67`, `_abgleich_spalten` `:78–81`).
  `datum_bis` und `ende_offen` müssen in diese Select, sonst sieht der zweite Lauf das gespeicherte Ende nicht.
  `ende_offen` kommt nicht in `_ANREICHERBARE_FELDER`: `not db_wert` (`:189`) nähme `false` für leer und würde ein
  echtes Ende wieder aufklappen. Neu, vor dem Feldschutz (`:232–234`, der schützt am Schluss auch diese Felder):
  Hat die Zeile `ende_offen` und liefert **dieselbe** `quelle_name` oder eine Quelle mit strikt besserem Rang
  (`rang_neu < rang_alt`, wie der Quellenwechsel `:200`) ein **späteres** vorläufiges Ende → `datum_bis` nachziehen.
  Gleicher Rang einer anderen Quelle zieht nicht nach. Liefert dieselbe oder eine bessere Quelle ein **echtes** Ende
  (`ende_offen` aus, `datum_bis` gesetzt) → `datum_bis` wird dieses Ende, auch wenn es **früher** ist als das
  vorläufige, und `ende_offen = false`. Danach wird nicht wieder rolliert. Im Lauf bleibt die Haus-Spanne die Basis
  (4.4, `deduplication.py:26–36`); der Speicher-Rückfall nur mit Rausgegangen hat Rang 5 und zieht `datum_bis` nicht nach.
  Der Abgleich (Titel + `datum` + Ort, `:541–559`) bleibt stabil, weil `datum` der echte Beginn ist.
- **Website:** Die Spalte muss im Event-Pool stehen (`web/lib/daten.ts:15`, Mapping neben `datum_bis` `:69`) und auf
  `DddEvent` (`web/lib/typen.ts:21`). Meta-Zeile „Ende offen“ statt „läuft bis …“ (`datum.ts:90`); die Karten lesen
  nur diese Zeile (`web/components/karten.tsx:108`, ebenso `:135`, `:180`, `:197`). Die Eventseite baut das Datum
  extra (`web/app/event/[kategorie]/[slug]/page.tsx:98`, „bis {Ende}“) und muss bei `ende_offen` ebenfalls „Ende offen“
  sagen, nicht das vorläufige Datum. JSON-LD ohne `endDate`, wenn `ende_offen` (`web/lib/json-ld.ts:103`; dasselbe auf
  der Ortsseite `web/lib/spielstaetten-json-ld.ts:41`). Sitemap nennt kein Ende: sie filtert mit `istAbgelaufen`
  (`web/app/sitemap.ts:109`). `/ausstellungen` sortiert `ende_offen` hinter die Ausstellungen mit bekanntem Ende.
  Social-Texte bekommen `datum_bis` als wäre es echt (`pipeline/social.py:733`); bei `ende_offen` das Feld weglassen
  oder „Ende offen“ setzen, falls so eine Ausstellung doch in einen Beitrag kommt. Meldungs-Mail `termin_text`
  (`pipeline/meldung_mail.py:90–92`) ebenso, sonst steht dort das vorläufige „bis …“. „Abgelaufen“ bleibt an
  `datum_bis`. „ganztägig“ und die Langläufer-Regel bleiben (4.7): die Spanne ist länger als 7 Tage, die Meta-Zeile
  wird „ganztägig · Ende offen“. Diese Anzeige (Pool, Meta-Zeile, Eventseite, JSON-LD) geht mit dem ersten Scraper
  live (Schritt 2). Bis dahin zeigen `metaZeile` (`datum.ts:90`) und `endDate` (`json-ld.ts:103`) das vorläufige Datum
  als echtes Ende. `/ausstellungen`, „ganztägig“ und die Wochenend-Tipps bleiben Schritt 6.
- **Admin:** `ende_offen` in `BEARBEITBAR` (`web/lib/admin/events.ts:9`; `datum_bis` steht schon `:12`) und in der
  Event-Bearbeitung sichtbar. Setzt die Redaktion ein Ende, schreibt derselbe Speichervorgang `ende_offen = false`.
  `updateBauen` (`:158–164`) schützt nur Felder, die sich in diesem Speichern ändern. Beide müssen sich ändern,
  sonst zeigt die Website weiter „Ende offen“, obwohl ein Datum gesetzt ist.

### 4.6 Alte Daten (nach Q5)

`database/ausstellungen_aufraeumen_<datum>.sql`: blendet die Kunstsammlung-Zeilen der laufenden Ausstellungen mit
Laufdatum aus (Auswahl über `quelle_name`, Titel der Ausstellungen aus Schritt 0, `datum < heute`). Wiederholbar, mit
Kontrollblock. Ausführen erst nach dem Deploy von Schritt 2.

Nach Schritt 5 (VisitDüsseldorf, Nr. 24) bleiben die **künftigen Tageszeilen** zusammengefasster Ausstellungen sonst
neben der neuen Spannen-Zeile stehen (Bierbrauer: Tageszeilen bis 23.01.2027 plus eine Zeile 01.10.–23.01.).
`database/ausstellungen_visit_tageszeilen_<datum>.sql` blendet sie aus und leitet weiter wie bei den Uhrzeit-Fällen
(`abgelehnt = true` + `event_seo_entscheidungen`, 301 auf die Spannen-Zeile; Muster `uhrzeit_verlegt_2026-12-10.sql`).
Auswahl: `quelle_name` VisitDüsseldorf, gleiche `quelle_url` wie die Spannen-Zeile, `datum_bis` leer. Das trifft auch
vergangene Tageszeilen derselben Seite (nicht nur die künftigen); die sollen ebenfalls auf die Spanne zeigen, sonst
bleibt eine Seite „bereits stattgefunden“. Wiederholbar, mit Kontrollblock; ausführen nach dem ersten Lauf mit Schritt 5. Sensibel-Kennzeichnung: Die Spannen-Zeile wird neu
geprüft; ein Fehltreffer ist dann **ein** Klick (Ausnahmen der Tageszeilen gehen nicht mit über).

---

## 5. Schritte

| Schritt | Inhalt | SQL | Abnahme |
|---|---|---|---|
| **0** | Messung, nur lesen: Scraper lokal ohne Datenbank laufen lassen und zählen. Wie viele laufende Ausstellungen liefern Kunstsammlung, Kunsthalle, Stadtbüchereien, Filmmuseum, NRW-Forum, Kulturportal und VisitDüsseldorf? Wie viele davon ohne Ende? Wie viele Rausgegangen-Tageskopien hängen daran (Website-Pool, anon-Schlüssel)? Ergebnis als Anhang C | – | Zahlen je Quelle (auch: wie viele ohne Ende, wie viele ohne Beginn und Ende) |
| **1** | Baustein `laufzeit.py` inkl. rollierendem Ende, Spalte `ende_offen` und Speicherlogik (4.8), Pipeline-Filter (4.2), W7 (4.3), Tests | `ausstellungen_ende_offen_<datum>.sql` (vor dem Deploy) | Tests grün; Scraper unverändert. **Hinweis:** W7 kann sich für bereits mehrtägige Direktquellen-Events mit `datum_bis` ändern (weniger Scheinlücken). Pipeline greift für neue Zeilen mit vergangenem Beginn erst ab Schritt 2 |
| **2** | Kunstsammlung (4.1) und Anzeige „Ende offen“ (4.8: Pool, Meta-Zeile, Eventseite, JSON-LD inkl. Ortsseite, Admin-Schalter `ende_offen`) | – | Lauf mit „Quelle testen“: 4 laufende Ausstellungen mit Spanne und Haus; beim nächsten Lauf keine neue Zeile. Ausstellung ohne Ende: Karte und Eventseite „Ende offen“, JSON-LD ohne `endDate` |
| **3** | Stadtbüchereien (HTML-Spanne, Nr. 31); Kunsthalle, Filmmuseum, NRW-Forum nur die JSON-LD-Regel (derzeit ohne Ausstellungen, Anhang C) (4.1) | – | je Quelle laufende Ausstellungen mit Ende, keine Dubletten |
| **4** | Kulturportal (4.1) | – | Anzahl wie in Schritt 0, KI-Kontingent hält |
| **5** | VisitDüsseldorf zusammenfassen (4.1, Regel nach Nr. 24) und Rausgegangen-Tageskopien (4.4) | `ausstellungen_visit_tageszeilen_<datum>.sql` (4.6, nach dem ersten Lauf) | Ausstellung eine Zeile, Bierbrauer 01.10.2026–23.01.2027 mit Öffnungszeiten; alte Tageszeilen leiten per 301 weiter; W7 für K21 ohne Scheinlücken |
| **6** | Website `/ausstellungen` (Q4 b) und „ganztägig“ (Q7, 4.7), inklusive Wochenend-Tipps und Social-Filter | `ganztaegig_<datum>.sql` (vor dem Deploy; die Spalte steht im Event-Pool, eine fehlende Spalte lässt die Pool-Abfrage scheitern) | Seite zeigt Franz Marc bis 24.1.2027; Sitemap; Zeitspalte „ganztägig“; Wochenend-Tipps höchstens ein ganztägiger Langläufer je Tag und nicht zweimal am selben Wochenende, volle Tage bleiben bei den Terminen; Social-Karussell ohne diese Ausstellung; Schalter „ganztägig“ im Admin. „Ende offen“ ist seit Schritt 2 live |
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
  bei VisitDüsseldorf nur Toubiz-Kategorie „ausstellung“ mit Spanne aus wiederkehrenden Regeln (4.1, Nr. 24), bei
  Rausgegangen nur Termine ohne Uhrzeit *(nach Nr. 30: gleicher Titel, Uhrzeit der Kopie zählt nicht)*; Tests mit echten Beispielen, Sichtprüfung der Trefferliste aus Schritt 0.
- **Tageslisten** zeigen eine laufende Ausstellung weiterhin nicht (bewusst, `web/lib/datum.ts:80`). Auffindbar ist sie
  über `/ausstellungen` (Q4 b), Zeiträume, Ortsseite und Suche.

## 7. Tests

- `tests/test_laufzeit.py`: Spannen in allen Schreibweisen; Ende vor heute; ohne Ende → rollierendes Ende
  (Beginn gestern/in einer Woche); ohne Beginn und Ende → nichts; Jahreswechsel.
- Speichern (4.8): zweiter Lauf derselben Quelle zieht `datum_bis` nach, keine zweite Zeile; die Abgleich-Select enthält
  `datum_bis` und `ende_offen`; andere Quelle gleichen Rangs zieht nicht nach; strikt bessere Quelle darf das Ende setzen,
  auch ein früheres echtes; schlechtere Quelle (Rausgegangen, Rang 5), auch der Rückfall aus 4.4, zieht weder das
  vorläufige noch ein echtes Ende nach; danach kein Rollieren; Redaktion hat `datum_bis` und `ende_offen` gesetzt →
  beides bleibt; ohne Spalte `ende_offen` → Speichern wie bisher, `datum_bis` unverändert.
- Website (vitest): „Ende offen“ in Meta-Zeile, Karte und Eventseite (nicht das vorläufige Datum); bei ganztägig
  „ganztägig · Ende offen“; JSON-LD ohne `endDate` (Event und Ortsseite); Sortierung auf `/ausstellungen`.
- Kunstsammlung mit Fixtures (Liste und Detailseite vom 10.12.2026): 4 Ausstellungen, Spanne, K20/K21; „K21 Sammlung“
  entfällt.
- Pipeline: eine laufende Ausstellung mit Beginn gestern wird kategorisiert und beschrieben (Abfrage-Filter).
- W7: Ausstellung 12.9.–24.1. plus Rausgegangen-Tageskopien am 10.12. → keine Lücke; Konzert nur bei Rausgegangen → Lücke.
- Rausgegangen-Tageskopie mit gleichem Titel in der Spanne, **im selben Lauf** wie die Ausstellung (Hauszeile vorher in der
  Liste, wie `QUELLEN`) → `deduplizieren` mischt sie hinein (ein Event, Haus bleibt Basis, beide Quellen), mit 11:00
  ebenso wie ohne Uhrzeit (Nr. 30); die Ausstellung bekommt keine Uhrzeit. „K21 Ausstellungseröffnung: Thomas Schütte“
  und „Thomas Schütte: Eintritt frei von 15–18 Uhr“ → eigene Events. Zwei passende Spannen → kein Mix. `aehnliches_event` darf den Test nicht
  tragen (gleiches Datum).
- Dasselbe **ohne** Hausquelle im Lauf → `events_speichern` findet die Ausstellung über den Spannen-Bestand, kein Insert
  (Mock); Bestand nur mit gleichem `datum` reicht nicht (Regression).
- Ganztägig: Langläufer ohne Uhrzeit ja (auch Spanne von genau 10 Tagen); Handmade-Adventsmarkt (zwei Tage, `community`)
  nein; mit `uhrzeit_hinweis` gewinnt der Hinweis. Wochenend-Tipp: voller Tag verdrängt die Ausstellung nicht; freier
  Platz nimmt eine, nicht am zweiten Tag; `startPlaetze` und `amFokustag` unverändert; Social-Kandidaten ohne sie.
- VisitDüsseldorf (Nr. 24): Fixture ist das Roh-JSON vor `_event_lesen`, inklusive `firstDate`/`lastDate`/`dateIntervals`
  mit `endAt`. Bierbrauer (Ausstellung, wöchentliche Regeln, `startAt` 11:00, Sa anderes `endAt`, Schließtage, Beginn
  vor heute) → eine Zeile 01.10.2026–23.01.2027, `uhrzeit` leer, `uhrzeit_hinweis` „Di–Fr 11–18 Uhr, Sa 11–17 Uhr“.
  Dieselbe Seite ohne diese Felder im Zwischenspeicher → weiter Tageszeilen, Spanne nicht aus dem 120-Tage-Fenster.
  Nachladen (Nr. 27): Ausstellungs-Seite ohne den Schlüssel `firstDate` bei gleichem `lastmod` wird neu geladen,
  danach nicht wieder (Schlüssel gesetzt, Wert darf leer sein); Führung und andere Seiten mit gleichem `lastmod`
  nicht. Geänderte Seiten gehen vor, das Nachladen füllt nur den Rest von 200. Version 3 bleibt.
  Gegenbeispiele bleiben Einzelzeilen: Theater/Markt/Festival (Kategorie ohne „ausstellung“), Vernissage als einziger
  Termin, Ausstellung nur mit Einzelterminen, Vernissage mit anderer Uhrzeit neben der Wochenregel, „Dauerausstellung“,
  „K21 Sammlung“ (Nr. 29). „In glänzender Gesellschaft – Die Porzellan-Sammlung van Meeteren“ (Ende 30.05.2027) trifft.
- Stadtbüchereien (Nr. 31): Listen-HTML mit „28.09.2026 - 18.12.2026“ → Spanne; Adventtreff mit Spanne bleibt wie heute;
  Fotobuchpreis aus Stadtbüchereien und VisitDüsseldorf → ein Event, Haus Stadtbüchereien. Mehr als drei Regeln → kurzer Hinweis, nicht leer. Meta-Zeile zeigt den Hinweis, nicht
  „ganztägig“.
- Website (vitest): `/ausstellungen` filtert und sortiert; Langläufer-Regel unverändert; Proxy/Sitemap-Pfad vorhanden.

---

## Anhang C: Messung Schritt 0 (18.12.2026, nur gelesen)

Vorgehen: Die Häuser-Scraper lokal ohne Datenbank, ihre Auswertungsfunktionen mit einem frühen „heute“ (2020-01-01) und
weitem Fenster aufgerufen – so bleibt sichtbar, was der Filter „Beginn vor heute“ heute verwirft. Kunstsammlung: dazu die
vier Detailseiten. VisitDüsseldorf: 44 Seiten mit mindestens fünf künftigen Tageszeilen im Bestand ermittelt, die 29 ohne
Führungen bei VisitDüsseldorf geladen und die Regel aus 4.1 (Nr. 24–28) angewendet. Bestand: Website-Pool über den
anon-Schlüssel (nur lesen), 12.522 Zeilen ab 01.09.2026, davon 5.587 ab heute. Abstand 2 s je Abruf, nichts geschrieben.

| Quelle | Laufende Ausstellungen | davon mit Ende | Befund |
|---|---|---|---|
| Kunstsammlung NRW | 4 (Franz Marc, Playground, Thomas Schütte, Julia Phillips) | 4 – **nur auf der Detailseite** („12.9.2026 — 24.1.2027“, „25.4.2026 — 9.5.2027“, „14.11.2026 — 11.4.2027“, „9.10.2026 — 29.8.2027“); Liste und JSON-LD nennen kein Ende | wie 4.1 geplant. Im Bestand **72 Lauftags-Zeilen** dieser vier seit 27.10. (je Lauf eine), 34 davon mit 11:00 aus dem Mischen mit Rausgegangen → Aufräumen 4.6 |
| Stadtbüchereien | 7 laufend, 5 künftig (Fotoclub72, „Dankbar für …“, Brabczewski, „Wo Farben den Winter berühren“, Fotobuchpreis, „Wege ins Ausland“, Adventtreff; ab Januar Dehne, Fitzner, QUERulant, Rock im Apollo, „Nicht gegeneinander …“) | alle – als Spanne **im HTML der Liste** („28.09.2026 - 18.12.2026“) | JSON-LD ist leer, der Scraper nutzt den HTML-Zweig und liest das Ende nicht: künftige Ausstellungen stehen nur am ersten Tag, laufende fehlen. 8 Bestandszeilen „Ausstellung“, keine mit `datum_bis` → **Nr. 31** |
| Kunsthalle (Kalender) | 0 (einziger Eintrag mit vergangenem Beginn: „Verlängerte Öffnungszeiten“) | – | Die Kunsthallen-Ausstellungen (Gregor Schneider, Julia Reisinger) kommen über VisitDüsseldorf |
| Filmmuseum | 0 (Kinoprogramm, Einzeltermine) | – | nichts zu tun |
| NRW-Forum | 0 (30 Einträge, alle Einzeltermine ab heute) | – | bleibt nach Q1 draußen |
| Kulturportal | 0 (12 Teaser, keiner mit `endDate`) | – | Änderung aus 4.1 schadet nicht, bringt derzeit nichts |
| VisitDüsseldorf | **17 Seiten** treffen die Regel, mit **571 künftigen Tageszeilen** im Bestand (Gregor Schneider 89, Substantial Changes/KAI 10 94, Dirck Schey 57, GYM 54, Fotobuchpreis 39, Ruth Weber 33, Reisinger 27, „Nicht gegeneinander …“ 27, „I, etcetera“ 24, Aoki/Troesser 23, Rock im Apollo 21, Hexenkessel 19, Brigitte Dams 17, Seitenwechsel 16, Bierbrauer 13, Silberblick 11, Glück der Zukunft 7) | alle (`firstDate`/`lastDate`); Öffnungsregeln: 10× zwei, 4× eine, 3× drei – keine über drei | Gegenbeispiele richtig „nein“: Kom(m)ödchen, NeinHorn, Winter Village (Markt), Glöckner, Stereophonic, Sonntagsorgel, Hamlet. **Falsch „nein“:** „In glänzender Gesellschaft – Die Porzellan-Sammlung van Meeteren“ (Hetjens, 03.12.2026–30.05.2027, 77 Zeilen) wegen „Sammlung“ im Titel → **Nr. 29**. Drei Ausstellungen der Zentralbibliothek stehen zusätzlich bei den Stadtbüchereien (Fotobuchpreis, Rock im Apollo, „Nicht gegeneinander …“) → Abgleich über Titel und Ort nötig (Nr. 31) |
| Rausgegangen | Tageskopien der Ausstellungen: 15 mit exakt dem Ausstellungstitel (Franz Marc 7, Playground 7, Thomas Schütte 1), jeweils am Lauftag | – | **alle mit 11:00** (Öffnungszeit), keine ohne Uhrzeit → die Bedingung „ohne Uhrzeit“ aus 4.4 trifft 0 von 15 → **Nr. 30**. Echte Termine mit eigenem Titel (Eröffnung, Sneak Peek, „Eintritt frei von 15–18 Uhr“, meet+talk, Führungen) sind keine Kopien und bleiben |

**Menge (Q6):** Statt heute rund 570 künftiger VisitDüsseldorf-Tageszeilen plus vier neuer Kunstsammlung-Zeilen je Lauf
entstehen etwa 4 + 12 + 18 = **34 Ausstellungs-Zeilen** (Kunstsammlung, Stadtbüchereien, VisitDüsseldorf inkl. Porzellan nach Nr. 29; ohne
Dubletten zwischen Stadtbüchereien und VisitDüsseldorf weniger). Das KI-Kontingent wird entlastet, nicht belastet.
Ohne Beginn und Ende (nur „aktuell“) war in keiner Quelle ein Eintrag; „Ende offen“ (4.8) kommt derzeit nicht vor.

**Befunde aus der Messung (Vorschläge, Auftraggeber entscheidet):**
- **Nr. 29 (mittel), Q3 genauer fassen:** Das Wort „Sammlung“ im Titel schließt auch Sonderausstellungen über eine
  Sammlung aus (Porzellan-Sammlung van Meeteren, mit Ende 30.05.2027). Vorschlag: ausgeschlossen werden nur
  „Dauerausstellung“, „Ständige Sammlung“ und Titel, die nur „<Haus> Sammlung“ heißen (z. B. „K21 Sammlung“), sowie
  Einträge ohne Ende. „Sammlung“ in einem Titel mit echtem Ende ist eine Sonderausstellung.
- **Nr. 30 (mittel), 4.4 Rausgegangen:** Kopien tragen die Öffnungszeit (11:00), nicht „keine Uhrzeit“. Vorschlag:
  gemischt wird bei **gleichem** Titel (normalisiert, wie `_titel_norm`) und passendem Haus/Ort, Tag in der Spanne –
  unabhängig von der Uhrzeit. Abweichende Titel bleiben eigene Events. Gleicher Titel mit anderer Uhrzeit als der
  Öffnung (z. B. 19:00) ist selten; er wird ebenfalls gemischt, die Ausstellung behält ihre Spanne.
- **Nr. 31 (mittel), 4.1 Stadtbüchereien:** Nicht JSON-LD, sondern die Spanne „TT.MM.JJJJ - TT.MM.JJJJ“ der Liste im
  HTML-Zweig lesen (`spanne_parsen`); Kategorie „Ausstellung“ oder „Ausstellung“ im Titel. Der Adventtreff (Spanne, aber
  keine Ausstellung) bleibt wie heute. Drei Ausstellungen der Zentralbibliothek kommen auch über VisitDüsseldorf: der
  Abgleich in `deduplizieren` muss gleiche Titel mit unterschiedlicher Ortsschreibweise („Zentralbibliothek im KAP1“)
  über die Spanne zusammenführen; Stadtbüchereien als Haus gehen vor.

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
   Der Tagesbestand lädt nur Events mit gleichem `datum` (client.py:264–280; Aufruf von `bester_treffer` steht nach
   Commit 0a82f0a bei client.py:592, Anreicherung bei :610–616): Wie findet man die Ausstellung mit früherem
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
10. Runde 2 – Abschnitt 4.8 „rollierendes Ende“ (Q2 b, entschieden): Trägt die Speicherlogik (Nachziehen von
   `datum_bis`, Wechsel zu echtem Ende, Feldschutz, fehlende Spalte)? Wo liest die Website `datum_bis` und müsste
   `ende_offen` beachten (Meta-Zeile, Karten, JSON-LD, Sitemap, abgelaufen, Social/Newsletter)? Reicht `ROLL_TAGE = 10`?
11. Runde 3 – Abschnitt 4.7 Wochenend-Tipps (Nr. 16, entschieden): Lässt sich „ganztägige Langläufer ohne `amFokustag`,
   höchstens einer je Tag, nicht zweimal je Wochenende“ in `wochenendTipps` (`ableitungen.ts`) sauber bauen, ohne andere
   Nutzer von `amFokustag`/`fokustag` (Startseite, Social, Magazin, Für dich) zu verändern?
12. Runde 5 – Abschnitt 4.1 VisitDüsseldorf, neu gefasst (Nr. 24): Trägt die Erkennung über Toubiz-Kategorie
   „ausstellung“ + `firstDate`/`lastDate` + wiederkehrende `dateIntervals` (Beispiel-JSON im Plan beschrieben;
   Abruf und Parser `scraper/tier1/visitduesseldorf_fuehrungen.py:212`)? Passen `uhrzeit_hinweis` aus den Regeln und
   das Aufräumen der Tageszeilen (4.6, 301) zu 4.7, 4.8 und Abschnitt 5?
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
- Q1–Q7 sind entschieden (10.12.2026); hält Cursor eine Entscheidung technisch für falsch, als Rückfrage eintragen. Hält Cursor einen Vorschlag technisch für falsch, kommt er als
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
| 2 | Cursor | 13 | gering | 1.5, 4.4 | Nach Commit `0a82f0a` (Uhrzeit-Fix, Merge in diesen Branch): `_tagesbestand` bleibt `client.py:264–280`. Der Gleichheitsabgleich ist `client.py:541–559` (der Plan zitierte `:379`, das ist jetzt die Titelprüfung in `_verlegter_termin`). `bester_treffer`-Aufruf `:592`, Anreicherung `:610–616`. Schritt 1b trifft eine Tageskopie mit anderem Datum nicht. | Belege in 1.5 und 4.4 auf diese Zeilen gestellt | angenommen (Claude: Belege geprüft – `main.py:218–220`, `deduplication.py:239`, `kleine_maerkte.csv` Z. 5, `page.tsx:213`) |
| 2 | Cursor | 14 | mittel | 4.4 | Der Spannen-Abgleich trägt so nicht, wenn man `aehnliches_event`/`bester_treffer` nimmt: die verlangen dasselbe Datum (`deduplication.py:239`). Der Index muss an der Rausgegangen-Zeile laufen, und die steht in `QUELLEN` zuletzt (`main.py:218–220`); käme sie vorher, wäre die Haus-Spanne noch nicht im Index. Mehrere passende Spannen dürfen nicht in eine beliebige Ausstellung gemischt werden. Ohne `_haus_id` (Zuordnung „kein“/„mehrdeutig“, `ort_zuordnung.py:169–171`) braucht es `_ort_passt`. Anker nur Haus-Rang, ohne Uhrzeit, `datum_bis > datum`. Mischen über `_events_mergen`: Haus bleibt Basis (Rang 1 gegen 5), `datum`/`datum_bis` bleiben, `quellen` vereinigt, nicht `nur_rausgegangen`. | 4.4 entsprechend festgezogen; Tests ergänzt | angenommen (Claude: Belege geprüft – `main.py:218–220`, `deduplication.py:239`, `kleine_maerkte.csv` Z. 5, `page.tsx:213`) |
| 2 | Cursor | 15 | mittel | 4.7 | „Mehrtägig und keine Uhrzeit, nicht nightlife/food“ trifft den Handmade-Adventsmarkt (28.–29.11., `community`, ohne Uhrzeit, `kleine_maerkte.csv`). `uhrzeit_hinweis` gibt es schon und muss vor „ganztägig“ stehen (`page.tsx:213`). Die Anzeige fehlt in `metaZeile` (`datum.ts:89–93`), auf der Eventseite, in `wannText` (`folien.tsx:166–169`) und in `termin_text` (`meldung_mail.py:85–92`). Die Spalte muss in den Event-Pool (`daten.ts:21`) und nach `BEARBEITBAR` (`admin/events.ts:9`). JSON-LD bleibt ohne Uhrzeit (`json-ld.ts:34–36`). | Automatik an `istLanglaeufer` plus fehlende Uhrzeit gebunden; Vorrang `uhrzeit_hinweis`; Stellenliste in 4.7; Test gegen den Markt | angenommen (Claude: Belege geprüft – `main.py:218–220`, `deduplication.py:239`, `kleine_maerkte.csv` Z. 5, `page.tsx:213`) |
| 2 | Cursor | 16 | Rückfrage Auftraggeber | 4.7, Q7 | `amFokustag` (`ableitungen.ts:687–688`) lässt Franz Marc nur an einem Hash-Tag der gesamten Spanne in die Wochenend-Tipps (`fokustag`, `:680–684`), nicht an jedem Samstag. Q7 will Ausstellungen über „ganztägig“ in den Tipps. Beides zugleich zeigt eine laufende Ausstellung an fast keinem Wochenende. | Fakt in 4.7 festgehalten; Vorschlag unverändert, bis der Auftraggeber wählt | entschieden (Auftraggeber 10.12.: ganztägige Langläufer an jedem Wochenendtag, höchstens einer je Tag, nicht zweimal je Wochenende; 4.7) |
| 2 | Claude | 17 | mittel | 4.7, 4.8, Nr. 16 | Mit dem rollierenden Ende (Q2 b, 4.8) wächst `datum_bis` bei jedem Lauf. `fokustag` rechnet `hash(id) % Laufzeit` (`ableitungen.ts:680–684`) – der Fokustag einer Ausstellung mit offenem Ende springt damit alle 3 Tage. Spricht zusätzlich dafür, ganztägige Langläufer in den Tipps nicht über `amFokustag` zu steuern. | Hinweis bei Nr. 16; Entscheidung beim Auftraggeber | angenommen |
| 3 | Cursor | 18 | mittel | 4.8 | Das Nachziehen sieht das gespeicherte Ende nicht: die Abgleich-Select lädt `datum_bis` und `ende_offen` nicht (`client.py:64–67`, `:78–81`). `ende_offen` darf nicht in `_ANREICHERBARE_FELDER` (`:38–47`), weil `not db_wert` (`:189`) `false` überschreibt. „Gleicher Rang“ wäre jede andere Rang-1-Quelle; der Quellenwechsel ist strikt besser (`:200`). Ein echtes Ende kann vor dem vorläufigen liegen. Der Feldschutz läuft am Schluss der Funktion (`:232–234`). Fehlt die Spalte, darf `datum_bis` nicht mitwandern (`:84–111`, `:524–525`). | 4.8: Select, Rang, früheres echtes Ende, Feldschutz, fehlende Spalte | angenommen (Claude: Belege geprüft, u. a. `client.py:64–67`, `:189`) |
| 3 | Cursor | 19 | mittel | 4.8, 4.7 | Karten hängen an `metaZeile` (`karten.tsx:108`). Die Eventseite zeigt das Ende extra (`page.tsx:98`). Der Pool lädt `ende_offen` nicht (`daten.ts:15`, `typen.ts:21`). `endDate` setzen `json-ld.ts:103` und `spielstaetten-json-ld.ts:41`. Social-Eingabe (`social.py:733`) und `termin_text` (`meldung_mail.py:90–92`) würden das vorläufige Datum als echtes Ende nennen. Zusammen mit 4.7 müsste die Zeile „ganztägig · Ende offen“ heißen, nicht „läuft bis …“. Die Sitemap filtert nur über `istAbgelaufen` (`sitemap.ts:109`) und nennt kein Ende. | Stellen in 4.8; Anzeige in 4.7 angeglichen | angenommen (Claude: Belege geprüft, u. a. `page.tsx:98`, `daten.ts:15`) |
| 3 | Cursor | 20 | gering | 4.8 | `ROLL_TAGE = 10` reicht. Läufe alle 3 Tage (`scrape.yml:27–28`): ein Ausfall sind 6 Tage, zwei sind 9, drei (12) lassen die Ausstellung einen Tag verschwinden, dieselbe Zeile kommt beim nächsten Lauf zurück. 10 Tage sind mehr als die Langläufer-Schwelle (`datum.ts:84–86`, `tageZwischen` `:33–35`); 7 oder weniger würde „ganztägig“ und die Tipps-Ausnahme bei Beginn heute verfehlen. | Beleg und die Schwelle in 4.8 | angenommen (Claude: Belege geprüft, u. a. `scrape.yml:27–28`) |
| 3 | Cursor | 21 | mittel | 4.7 | `vielfaeltig` (`ableitungen.ts:262–286`) verdrängt einen Termin, `benutzt` (`:347`) verhindert nur dieselbe Id am nächsten Tag. Die Ausnahme darf `amFokustag` nicht ändern: Start-Plätze (`startseite.ts:44`, `startPlaetze` `:780`), „Beliebt“ (`:842`) und „Für dich“ (`fuer-dich.ts:111`) blieben sonst mitbetroffen. Die Wochenend-Box (`startseite.ts:50`, `wochenende/page.tsx:47`) soll sich ändern. Social übernimmt die Tipps (`auswahl.ts:178`, `wochenendZahlen` `:864`) und muss auf Uhrzeit filtern. | Bau: erst Termine, dann höchstens ein ganztägiger Langläufer bei freiem Platz; Social-Filter; `amFokustag` unangetastet | angenommen (Claude: Belege geprüft, u. a. `ableitungen.ts:262–286`) |
| 4 | Cursor | 22 | mittel | 5, 4.5, 4.8 | Die Anzeige „Ende offen“ und das Weglassen von `endDate` stehen in Schritt 6, der erste Scraper mit rollierendem Ende in Schritt 2. Bis dahin zeigen `metaZeile` (`datum.ts:90`) und `endDate` (`json-ld.ts:103`, ebenso die Eventseite `page.tsx:98`) das vorläufige Datum als echtes Ende. 4.5 sagt für `/ausstellungen` nur „läuft bis …“. | Anzeige und Admin-Schalter `ende_offen` nach Schritt 2; 4.5 verweist auf 4.8; `ganztaegig`-SQL in Schritt 6 vor dem Deploy | angenommen (Claude: `datum.ts:90`, `json-ld.ts:103` geprüft; reine Umstellung der Schritt-Reihenfolge, keine neue Festlegung) |
| 4 | Cursor | 23 | gering | 7, 4.4, 4.8 | Abschnitt 7 prüft „gleicher Rang zieht nicht nach“ und das frühere echte Ende, nicht die strikt bessere Quelle und nicht die schlechtere (Rausgegangen, auch der Rückfall aus 4.4). Tipps-Bau und Social-Filter stehen schon in Abschnitt 7. 4.4 lässt die Haus-Spanne im Lauf stehen; das widerspricht dem Nachziehen in der Datenbank nicht, solange Rang 5 es nicht anstößt. | Tests um bessere und schlechtere Quelle ergänzt; Satz in 4.8 | angenommen |
| 5 | Claude | 24 | mittel | 1.2, 4.1, 4.6, 5, 6, 7 | Befund aus dem Admin (Sensible Events, 18.12.2026): „Adolf Bierbrauer: Das innere Gesicht auf Reisen“ (Maxhaus) kommt von VisitDüsseldorf je Öffnungstag als Zeile **mit** `startAt` 11:00 – die bisherige Regel („ohne `startAt`, aufeinanderfolgende Tage“) hätte sie nicht erfasst (Ruhetage Mo/So, Weihnachtspause). Das Toubiz-JSON nennt `firstDate`/`lastDate` und `dateIntervals` mit Öffnungszeiten. Folge heute auch: jede Tageszeile wird einzeln als „Gesundheit“ gekennzeichnet (Stichwörter Psychotherapeut/Patienten), der Fehltreffer-Knopf gilt je Zeile. | 4.1 neu gefasst (Kategorie + Spanne + wiederkehrende Regeln, Uhrzeit kein Ausschluss, Öffnungszeiten als `uhrzeit_hinweis`); 4.6 Aufräumen der Tageszeilen mit 301; Schritt 5, Risiken, Tests; Prüfpunkt 12 für Cursor-Runde 5. Auftraggeber hat die Korrektur am 18.12. freigegeben | eingetragen, Cursor-Runde 5 erledigt |
| 5 | Cursor | 25 | mittel | 4.1 | `firstDate`, `lastDate`, `dateIntervals` und `endAt` stehen nicht im Zwischenspeicher. `_event_lesen` kopiert sie nicht (`visitduesseldorf_fuehrungen.py:221–234`); der Kalender liest nur dieses `roh` (`visitduesseldorf.py:84`) und `datesCache` (`:89`) im Fenster `heute` bis `vorschau_ende` (`:96`). Eine Spanne aus diesem Fenster verschöbe `datum` bei Beginn vor heute jeden Lauf. `endAt` fehlt, Sa 11–17 wäre von Di–Fr 11–18 nicht zu unterscheiden. `dateIntervals` ist im Roh-Attribut belegt (Weihnachtsmarkt-Plan), im Scraper nirgends gelesen. | Regel liest die Felder erst nach Ergänzung der Whitelist; fehlen sie, bleiben Tageszeilen; Spanne nicht aus dem Fenster | angenommen (Claude: `visitduesseldorf_fuehrungen.py:221–234` geprüft – `_event_lesen` behält nur ausgewählte Felder) |
| 5 | Cursor | 26 | gering | 4.1, 4.6, 4.7 | Theater, Markt und Festival ohne das Wort „ausstellung“ fasst die Regel nicht zusammen (`KATEGORIE_MAP` `:38–42`). „Sammlung“/„Dauerausstellung“ würde sie treffen (Q3). Ein Einzeltermin neben der Wochenregel ist nicht genannt. Leerer Hinweis bei mehr als drei Regeln wird auf der Karte „ganztägig“, obwohl es Öffnungszeiten sind; die Eventseite zeigt einen gesetzten Hinweis (`page.tsx:213`), die Meta-Zeile bisher das Wort. Die SQL-Auswahl `datum_bis` leer trifft auch vergangene Tageszeilen derselben `quelle_url`. | Ausschluss Sammlung; Vernissage bleibt eigene Zeile; Hinweis immer gesetzt (≤ 60 Zeichen) und in der Meta-Zeile; Aufräumen nennt die vergangenen Zeilen; Tests ergänzt | angenommen |
| 5 | Claude | 27 | mittel | 4.1, 7 | Folge aus Nr. 25: Die neuen Felder kommen erst mit neu geladenen Seiten in den Zwischenspeicher. Seiten mit unverändertem `lastmod` lädt `seiten_laden` nie neu; eine höhere `CACHE_VERSION` (`visitduesseldorf_fuehrungen.py:96–97`) leert den ganzen Speicher (`:107–108`), bei `MAX_NEU_JE_LAUF = 200` (`:301`) fehlten dann über mehrere Läufe Events. | 4.1: gezieltes Nachladen von Ausstellungs-Seiten ohne `firstDate`, Version bleibt; Test in Abschnitt 7. Cursor prüft das mit der Umsetzung von Schritt 5 | angenommen |
| 6 | Cursor | 28 | mittel | 4.1, Nr. 27 | Das Nachladen ist nötig (`seiten_laden` überspringt gleichen `lastmod`, `:333–334`). „Vorrangig“ im Kontingent 200 (`:301`, `:337–339`) kann einen Lauf nur mit Ausstellungs-Seiten füllen; geänderte Seiten warten dann. „Noch kein `firstDate`“ als leerer Wert lädt eine Seite ohne das Feld jeden Lauf neu. Führungen enthalten „ausstellung“ im Namen (`ausstellungsführung`) und brauchen die Felder nicht. | Geänderte Seiten zuerst, Nachladen nur den Rest; Merker ist der Schlüssel, auch bei leerem Wert; Führungen ausnehmen; Test entsprechend | angenommen (Claude: `visitduesseldorf_fuehrungen.py:331–339` geprüft – Schleife nach `lastmod` absteigend, Kontingent zählt alle Abrufe) |
| 0 | Claude | 29 | mittel | Anhang C | Q3 genauer: „Sammlung“ im Titel schloss die Sonderausstellung Porzellan-Sammlung van Meeteren aus | 4.1, Tests | entschieden (Auftraggeber 18.12.: wie vorgeschlagen) |
| 0 | Claude | 30 | mittel | Anhang C | Rausgegangen-Kopien tragen 11:00, Regel „ohne Uhrzeit“ traf 0 von 15 | 4.4 auf gleichen Titel umgestellt, Uhrzeit der Kopie nicht übernehmen, Tests | entschieden (Auftraggeber 18.12.: wie vorgeschlagen) |
| 0 | Claude | 31 | mittel | Anhang C | Stadtbüchereien: Spanne steht im Listen-HTML, JSON-LD leer; Dubletten mit VisitDüsseldorf | 4.1, Schritt 3, Tests | entschieden (Auftraggeber 18.12.: wie vorgeschlagen) |
| U1 | Cursor | 32 | hoch | Umsetzung 1+2 | Kunstsammlung: Liste mit Detailseiten lief nur, wenn JSON-LD leer war | angenommen, behoben: `_ausstellungen_lesen` liest die Liste immer, JSON-LD ergänzt nur fremde Titel; Test |
| U1 | Cursor | 33 | mittel | Umsetzung 1+2 | Admin: „Ende offen“ ließ sich nicht abwählen (abgewähltes Kontrollfeld fehlt im Formular) | angenommen, behoben: Vergleich wie bei „abgesagt“, nur wenn die Spalte geladen wurde |
| U1 | Cursor | 34 | niedrig | Umsetzung 1+2 | Merk-Dialog und Magazin-Eingabe nannten das vorläufige Ende | angenommen, behoben: Dialog „Ein Ende steht noch nicht fest“, Magazin `datum_bis = null` bei `ende_offen` |
| U1 | Cursor | 35 | niedrig | Umsetzung 1+2 | Termin mit Uhrzeit und gleichem Titel am Beginn-Tag lief in die Ausstellung | angenommen, behoben: `_laufzeit_und_termin` in `events_speichern`; Tests (auch durch events_speichern) |
| U2 | Cursor | 36 | mittel | Nachprüfung 1+2 | Eröffnung am Beginn-Tag lief über den gleichen Slug (`_slug_pruefen`) doch in die Ausstellung | angenommen, behoben: `_laufzeit_und_termin` auch in `_slug_pruefen`, Eröffnung bekommt Slug -b; Test mit Slug durch events_speichern |
| U2 | Cursor | 37 | niedrig | Nachprüfung 1+2 | JSON-LD-Ausstellung ohne Untertitel („Playground“) kam zusätzlich zur Listenzeile | angepasst angenommen: gleicher Titelanfang zählt als schon gelesen, aber nur bei mehrtägigen JSON-LD-Einträgen (sonst fiele „Thomas Schütte – Dialogführung“ weg); Tests beider Fälle |
| U3 | Cursor | 38 | niedrig | 2. Nachprüfung 1+2 | Eröffnung lief nach einer Redaktionsänderung über Schritt 0 (`_abgleich_redaktion`) in die Ausstellung | angenommen, behoben: `_laufzeit_und_termin` auch in Schritt 0 (lädt `datum` der Zeile); Tests mit Gegenprobe |
| S3 | Cursor | – | – | Prüfung Schritt 3 inkl. D12 | keine Befunde; D12c/d nur für das Haus selbst bzw. dieselbe Seite, Eröffnungen mit eigener Seite bleiben getrennt | pushfähig: ja |
| S4/5 | Cursor | – | – | Prüfung Schritt 4 + 5 inkl. D13–D18 und SQL 4.6 | keine Befunde; Bericht `docs/cursor-pruefung-ausstellungen-schritt-4-5-2026-12-18.md` | pushfähig: ja |
| S6 | Cursor | 41 | mittel | Prüfung Schritt 6, 4.7 | Wochenend-Tipps: `vergangeneWochenendEvents` lud nur `datum ≥ Freitag`; eine laufende Ausstellung vom Freitag fehlte am Samstag in `benutzt` und kam wieder; `/wochenende` übergab die vergangenen Tage nicht | angenommen, behoben: Abfrage zusätzlich `datum_bis ≥ Freitag` (Beginn vor heute); `/wochenende` rechnet mit den vergangenen Tagen, zeigt sie aber wie bisher nicht; Tests mit Sa/So und Gegenprobe |
| S6 | Cursor | 42 | mittel | Prüfung Schritt 6, Admin | Rückgängig der ersten Wahl „ganztägig“ (vorher `null`) wurde zu leerem Text und von `eingabenPruefen` abgewiesen | angenommen, behoben: `alsEingabe` lässt `null` für `ganztaegig`, `eingabenPruefen` nimmt leeren Text als automatisch; Tests mit Gegenprobe |
| S7 | Cursor | 43 | mittel | Prüfung Schritt 7 (SQL nach Ausführung) | Titelregel prüft weder Ort noch Haus: ein gleichnamiger vergangener Termin („Franz Marc“) an einem anderen Ort würde auf die Kunstsammlung umgeleitet | angenommen, behoben: Titelregel nur, wenn Ort/Adresse das Haus nennt (K20, K21, Kunstsammlung, Grabbeplatz, Ständehaus) oder kein Ort bekannt ist („Düsseldorf“ ohne Adresse). Die Ausführung vom 21.12. betraf das nicht: die 32 Titel-Treffer waren laut Simulation vorher Rausgegangen mit Ort K20/K21 und die VisitDüsseldorf-/Kulturportal-Seiten der Ausstellungen |
| S7 | Cursor | 44 | niedrig | Prüfung Schritt 7, Kontrolle | Kontrolle der Weiterleitungen sah nur Zeilen mit der Seite der Ausstellung, nicht die Titel-Treffer | angenommen, behoben: Kontrolle nimmt dieselbe Auswahl wie Teil 2 (ausgeblendet, ohne Weiterleitung) |
| S7 | Cursor | 45 | niedrig | Nachprüfung Schritt 7 / Gesamtprüfung | Hausregel zu weit: „Grabbeplatz“ trifft auch die Kunsthalle, „Ständehaus“ die Ständehausanlagen; „Düsseldorf“ ohne Adresse galt für jede Quelle | angenommen, behoben: nur K20/K21 (als Wort) oder Kunstsammlung; „Düsseldorf“ ohne Adresse nur bei VisitDüsseldorf und Kulturportal |
| Gesamt | Cursor | 46 | niedrig | Gesamtprüfung der Umsetzung | Am Eröffnungstag fehlt „läuft bis“ auf der Karte unter „Läuft gerade“ (Plan 4.5: Ende auf jeder Karte) | angenommen, behoben: `metaZeile` zeigt am ersten Tag eines Mehrtages-Events „Heute · … · läuft bis …“ (bzw. „Ende offen“); Test mit Gegenprobe |
| P21 | Claude | 49 | hoch | Selbstprüfung 21.12., 4.1/Schritt 5 | Nachladen der Visit-Ausstellungsseiten kam nie dran (17.12.: 216, 20.12.: 204 geänderte Seiten bei Kontingent 200; „0 von 19 nachgeladen“); Schritt-5-Abnahme nicht erfüllt, ~14 Ausstellungen weiter als Tageszeilen | angenommen (Auftraggeber 21.12.: „1-3 beheben“), behoben: D29; Cursor nannte denselben Punkt |
| P21 | Claude | 50 | mittel | Selbstprüfung 21.12., 4.7 | „ganztägig“ automatisch auch bei Tonhalle-Konzertreihen und Varieté-Shows ohne Uhrzeit (22 Zeilen, live auf der Eventseite) | angenommen (Auftraggeber 21.12.), Planänderung D30 |
| P21 | Claude | 51 | mittel | Selbstprüfung 21.12., D26 | Ausstellungs-Hinweis im Unterkategorie-Prompt galt für alle Kategorien („kein Konzert“ bei Musikreihen) | angenommen, behoben: D31; Cursor nannte denselben Punkt |
| P21 | Cursor | 52 | niedrig | Gesamtprüfung 21.12., D27 | Craft Studio und RSH ohne direkte Tests | angenommen, behoben: Tests in `tests/test_ganztaegig_quellen.py` |
| P21 | Cursor | 53 | niedrig | Gesamtprüfung 21.12., 4.1 | Kunstpalast verwirft weiter Beginn vor heute, keine ISO-Uhrzeit | angenommen, behoben: D32 |
| P21 | Cursor | 54 | niedrig | Gesamtprüfung 21.12., Plantext | Kopf, 4.4, 4.7, 4.8, Abschnitt 6 und Historie mit altem Stand | angenommen: sichtbare Vermerke an den Stellen (nicht still umgeschrieben) |
| P21 | Cursor | 55 | – | Gesamtprüfung 21.12., live | „Heavy Hearts“ (salonj75) auf `/ausstellungen` mit „läuft bis 08.01.“ – echte Laufzeit? | geprüft: Event-Meldung, Gruppenausstellung 11.12.2026–08.01.2027, Unterkategorie „ausstellungen“ – richtig, keine Änderung |
| P21 | Cursor | – | – | Gesamtprüfung 21.12., Q1 | Zweiter Häuser-Schritt (Goethe-Museum, Hombroich, OSLM u. a.) entschieden, aber nicht geplant | offen: eigener Plan, Vorschlag an den Auftraggeber |
| D29–32 | Cursor | 56 | mittel | Prüfung D29–D32 (`docs/cursor-pruefung-ausstellungen-d29-d32-2026-12-21.md`) | `ganztaegigAnzeigen` gab die Unterkategorie nicht an `istGanztaegig` weiter: Comedy-/Bühnen-Laufzeit ohne Uhrzeit zeigte in Meta-Zeile, Zeitspalte und Eventseite weiter „ganztägig“ | angenommen, behoben: Unterkategorie durchgereicht (`web/lib/datum.ts`); Tests über `metaZeile`, `zeitKurz`, `zeitLang`, `ganztaegigAnzeigen` mit Gegenprobe |
| P22 | Claude | 57 | – | Selbstprüfung 22.12., Schritt 5 | Abnahme Schritt 5 noch offen. Vorab geprüft: drei echte Visit-Seiten (Gregor Schneider, Bierbrauer, Porzellan) ergeben je eine Zeile mit Beginn, Ende, Öffnungszeiten; liegt der Beginn auf einer bestehenden Tageszeile derselben Seite, wird sie zur Laufzeit (D12d); keine der Tageszeilen ausgeblendet; Zwischenspeicher wird je Lauf gesichert | Lauf 22.12. (Run 51033055789, 142 min): „19 von 19 Seiten nachgeladen“, 21 Ausstellungen von VisitDüsseldorf mit Laufzeit (Gregor Schneider, Substantial Changes, Porzellan per D12d, Bierbrauer neu ab 01.10. …), 3 Rausgegangen-Kopien gemischt (D33); Tageszeilen-SQL würde 667 Tageszeilen ausblenden, 14 Einzeltermine (Führungen, Abende) bleiben. Titanic bleibt Tageszeilen: Zeitfenster-Tickets ohne Öffnungsregeln (Nr. 24) | offen: Tageszeilen-SQL, dann Abnahme |
| P22 | Claude | 58 | niedrig | Selbstprüfung 22.12., 4.6 | Tageszeilen-SQL blendet nur Visit-Tageszeilen mit Öffnungsbeginn als Uhrzeit aus: bei mehr als drei Regeln (`HINWEIS_VIELE`) keine; vergangene Kopien anderer Quellen (Rausgegangen, PRINZ, Kulturportal) bleiben mit „bereits stattgefunden“ – für die Kunstsammlung hat Schritt 7 das erledigt, für Visit-Ausstellungen fehlt es | `database/ausstellungen_visit_kopien_2026-12-22.sql` Teil A: 13 Kopien mit gleichem Titel (Kulturportal, Rausgegangen), feste Liste; Kopien mit eigenem Titel (Führungen, meet+talk) bleiben. `HINWEIS_VIELE` trat im Lauf nicht auf |
| P22 | Claude | 59 | niedrig | Selbstprüfung 22.12., 4.4 | Rausgegangen-Kopien nur gegen Laufzeiten von Häusern; Ausstellungen ohne Hausquelle (nur Visit) ungeschützt | angenommen (Auftraggeber 22.12.: „punkt 3 direkt mit rein“), behoben: D33 |
| P22 | Claude | 60 | niedrig | Selbstprüfung 22.12., 4.5 | Laufzeit-Zeile erbt die Unterkategorie der Tageszeile, aus der sie wird (Titanic teils „keine“/„film“ → mit „film“ nicht auf `/ausstellungen`) | Ursache: `vereinheitlichen` gleicht per Mehrheit an, die Tageszeilen („lesungen“) überstimmen die Ausstellung. Fünf betroffen; `ausstellungen_visit_kopien_2026-12-22.sql` Teil B, NACH der Tageszeilen-SQL |
| P22 | Cursor | 61 | niedrig | `ausstellungen_visit_kopien_2026-12-22.sql` Teil 2 | prüft Titel nicht erneut, nur feste Kennungen | behoben: Titelvergleich ohne Satzzeichen als Wächter (alle 13 Paare bestehen ihn); Bericht `docs/cursor-pruefung-ausstellungen-visit-kopien-2026-12-22.md` „ausführbar: ja“ |

Status-Werte: `geändert` (Cursor) · `angenommen` / `angepasst` / `zurückgenommen` (Claude, mit Begründung) ·
`Rückfrage Auftraggeber`.

## Anhang D: Cursor-Prüfung der Umsetzung, Schritt 1 + 2 (18.12.2026)

Umsetzungsnotizen von Claude (Abweichungen und Auslegungen, zur Prüfung):
- **D1 Nr. 29 „Einträge ohne Ende“:** ausgelegt als „ohne jede Laufzeit“ (K21 Sammlung: Liste und Detailseite ohne
  Datum). Ein Eintrag mit Beginn, aber ohne Ende bekommt das rollierende Ende (Q2) – sonst widersprächen sich Q2 und Nr. 29.
- **D2 Detailseite nicht ladbar:** die Ausstellung fehlt in diesem Lauf. Ohne Detailseite fehlt das Haus; mit dem
  Ersatzort „Kunstsammlung NRW“ entstünde eine zweite Zeile (Abgleich Titel + Beginn + Ort). Die gespeicherte Zeile hat
  ihr echtes Ende und bleibt sichtbar; eine neue Ausstellung kommt im nächsten Lauf.
- **D3 Haus:** aus der Klasse am Kopfbereich der Detailseite (`<div class="k21">`, Icon `icon-k21-…`); das aria-label
  des Links sagt bei beiden Häusern „Ausstellungen K20“.
- **D4 Titel:** Zeilen der Liste mit „. “ verbunden („Franz Marc. Die Suche nach einer besseren Welt“), Schreibweise wie
  Rausgegangen – Vorbereitung für Nr. 30 (Schritt 5). Bisher „Franz Marc Die Suche …“; die Altzeilen räumt Schritt 7 auf.
- **D5 `_ENDE_SPALTE`:** Standard „nicht da“, erst die Spaltenprobe in `events_speichern` schaltet ein. So scheitern
  `quellen_nachziehen`/`rausgegangen_nachziehen` (nutzen `_abgleich_spalten()` ohne Probe) nie an der Spalte.
- **D6 Kategorisierung:** zweite Abfrage nach den Events ab heute (`datum < heute`, `datum_bis >= heute`, sortiert nach
  `datum_bis`), im selben Kontingent; scheitert sie, geht es mit den Events ab heute weiter (Q6).
- **D7 Lauf-Report:** „ohne Beginn“ wird nur geloggt (Logzeile der Quelle), nicht in `scraper_laeufe` gezählt.
- **D8 Meldungs-Mail** (`termin_text`) unverändert: `ende_offen` setzt nur der Scraper, gemeldete Events haben es nie;
  die RPC `meldung_mail_beanspruchen` liefert die Spalte nicht.
- **D9 Social:** die Auswahl-Route gibt `ende_offen` mit, `pipeline/social.py` gibt der KI dann `datum_bis = null` und
  `ende_offen = true`. `erlaubte_tage` rechnet weiter mit dem vorläufigen Ende (Texte dürfen die Laufzeit nutzen).
- **D10 Admin:** `ende_offen` in `BEARBEITBAR`, Schalter in der Bearbeitung (nur sichtbar, wenn die Spalte geladen
  wurde). Ein neues `datum_bis` bei offenem Ende setzt `ende_offen = false` im selben Speichern (`updateBauen`), außer
  der Schalter wird selbst mitgeschickt (Rückgängig). `admin/protokoll` lädt die Spalte für das Rückgängig.
- **D11 Reihen:** `reihen_zuordnen` lädt Rückblick wie bisher plus alles, was noch läuft.

```
Prüfe die Umsetzung von Schritt 1 und 2 des Plans docs/plan-ausstellungen-2026-12-10.md auf dem Branch
claude/fork-scraper-6874a2 (Commits ab 7e82dcc, Diff gegen claude/setup-project-structure-5QNOf). Die SQL
database/ausstellungen_ende_offen_2026-12-18.sql ist ausgeführt. Belege bitte mit Datei:Zeile, Befunde nummeriert ab 32
mit Schwere (hoch/mittel/niedrig) und Vorschlag. Mindestens:

1. scraper/utils/laufzeit.py: spanne_parsen für alle Schreibweisen aus Plan 4.1 und Anhang C (Geviertstrich, „ - “,
   „bis“, Monatsnamen, Beginn ohne Jahr über den Jahreswechsel). Falsche Treffer möglich (Uhrzeiten „15.30“, Daten in
   Fließtext, „31.02.“)? laufzeit_felder: Ende vor heute, ohne Beginn, Ende vor Beginn, rollierendes Ende > 7 Tage.
2. database/client.py: _laufzeit_update und _anreicherungs_update_bauen gegen Plan 4.8 (Cursor Nr. 18, 23): nachziehen
   nur bei gleicher quelle_name oder strikt besserem Rang; echtes Ende auch früher; danach kein Rollieren; Feldschutz der
   Redaktion; ende_offen nicht in _ANREICHERBARE_FELDER. Was passiert, wenn quelle_name gleich ist, der Rang aber
   schlechter (z. B. umbenannte Quelle)? Fehlt die Spalte: speichert events_speichern ohne ende_offen, und lädt
   _abgleich_spalten() sie nirgends ohne Probe (D5)? Was passiert bei einem Netzfehler in der Spaltenprobe?
3. Pipeline-Filter (4.2): Sind alle Stellen aus Plan 1.3 umgestellt (categorizer, beschreibung_quellen x3,
   unterkategorien x2, adressen_ergaenzen, reihen_zuordnen, quellen_nachziehen, rausgegangen_nachziehen?, vorschlaege
   x2, quellen_kennzahlen)? Hinweis: pipeline/rausgegangen_nachziehen.py ist bewusst NICHT umgestellt (nur
   Rausgegangen-Zeilen, die nie eine Laufzeit-Ausstellung sind) – stimmt das? PostgREST-Syntax von .or_() mit
   anderen Filtern (and-Verknüpfung), auch in reihen_zuordnen (f-String). Kategorisierung (D6): Kontingent, Reihenfolge,
   Fehlerfall; ändert sich die Laufzeit des Jobs spürbar?
4. W7 (4.3, pipeline/quellen_kennzahlen.py): Spanne deckt Zwischentage ab; nur Direktquelle (Rang 1); Grenzen
   (erster/letzter Tag) eingeschlossen. Kann eine lange Spanne einer Rang-1-Quelle echte Lücken verdecken (z. B. ein
   Festival-Event über Wochen am selben Haus)? Ist das hinnehmbar?
5. scraper/tier2/kunstsammlung.py (4.1): Liste + Detailseiten (Abstand 2 s über seite_abrufen), Haus (D3), Titel (D4),
   Dauerausstellungen (Q3/Nr. 29, D1), Detailseite fehlt (D2), JSON-LD-Zweig (Beginn vor heute nur ohne Ende ab heute).
   Fixture tests/fixtures/kunstsammlung_ausstellungen.json. Entsteht beim nächsten Lauf eine neue Zeile, wenn die
   Kunstsammlung den Titel oder das Haus ändert? Kollidiert die Ausstellung mit den Kalender-Terminen derselben Quelle
   (Führungen) in deduplizieren?
6. Website (4.8): ende_offen im Pool (neue Spaltenvariante zuerst, spaltenFehlt erkennt „ende_offen“), metaZeile
   („Ende offen“), Eventseite (zeitText), JSON-LD Event und Ortsseite ohne endDate. Gibt es weitere Stellen, die
   datum_bis als echtes Ende anzeigen (Karten, Reihenseite, Ausblick, Newsletter, Geburtstagsmail, Kalender-Export .ics,
   Magazin)? Stimmt die Sitemap (istAbgelaufen)?
7. Admin (D10): eingabenPruefen/updateBauen, Formular (bearbeiten.tsx), Route (eventLaden mit Rückfall), Protokoll und
   Rückgängig einer Ende-Änderung (vorher/nachher enthalten ende_offen?).
8. Social (D9) und Meldungs-Mail (D8): Auslegung richtig? Folien (web/lib/social) – zeigen sie datum_bis irgendwo als
   „bis …“?
9. Tests: tests/test_laufzeit.py, tests/test_kunstsammlung_ausstellungen.py, web/tests/ende-offen.test.ts und die
   angepassten Ersatz-Datenbanken (test_quellen_liste, test_redaktion_feldschutz, test_lauf_2026_11_25_fixes). Fehlen
   Fälle aus Plan Abschnitt 7?
10. Reihenfolge beim Deploy: SQL ist ausgeführt; kann der erste Lauf nach dem Deploy etwas kaputt machen (bestehende
   Kunstsammlung-Altzeilen mit Lauftag als Datum, Rausgegangen-Kopien bis Schritt 5)? Passt die Abnahme aus Abschnitt 5
   („beim nächsten Lauf keine neue Zeile“)?

Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md und gib am Ende an:
„pushfähig: ja/nein“.
```

**Nachprüfung der Korrekturen 32–35 (Commit `2de4796`):**

```
Nachprüfung zu docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md auf dem Branch claude/fork-scraper-6874a2,
Commit 2de4796 (Diff gegen c7698d7). Kein Code ändern. Prüfe je Befund, ob er behoben ist, mit Datei:Zeile:

32. scraper/tier2/kunstsammlung.py: _ausstellungen_lesen liest die Ausstellungsliste mit Detailseiten immer; JSON-LD
    ergänzt nur Einträge, deren Titel (_titel_schluessel: nur Buchstaben/Ziffern, klein) die Liste nicht hat.
    __NEXT_DATA__ nur, wenn beides leer ist. Test JsonLdVerdraengtListeNichtTest. Kann der Titelschlüssel zwei
    verschiedene Ausstellungen gleichsetzen oder ein JSON-LD-Doppel durchlassen (z. B. Untertitel nur in einer Quelle)?
33. web/app/admin/events/[id]/bearbeiten.tsx: „Ende offen“ geht in beide Richtungen (Vergleich wie bei „abgesagt“), nur
    wenn die Spalte geladen wurde (e.ende_offen !== undefined). Zusammenspiel mit updateBauen (neues Ende bei
    angehaktem Schalter → Server schaltet aus; Schalter abgewählt + neues Ende → false wird mitgeschickt).
34. Merk-Dialog: lib/wann.ts (endeOffen), components/client.tsx (HerzButton), components/karten.tsx, Eventseite,
    components/push.tsx (Dialogtext und „Tag ändern“ aus der Merkliste). Magazin: lib/magazin-auswahl.ts gibt bei
    ende_offen datum_bis = null an die KI. Bleiben Stellen, die das vorläufige Ende nennen? Hinweis: Die Erinnerung
    „ohne Tag am Abend vor dem letzten Tag“ rechnet weiter mit datum_bis – bei offenem Ende rollt das mit jedem Lauf
    weiter; ist das tragbar?
35. database/client.py: _laufzeit_und_termin / _ist_laufzeit im Abgleich von events_speichern (datum kommt aus dem
    Suchwert, weil die Abgleich-Select es nicht lädt). Ohne geladenes datum_bis (Spalte fehlt) bisherige Regel.
    Tests: tests/test_laufzeit.py (LaufzeitUndTerminTest), tests/test_uhrzeit_verlegt_2026_12_10.py
    (AusstellungSpeichernTest, durch events_speichern). Trifft die neue Regel andere mehrtägige Events (Festivals,
    Märkte mit datum_bis und einem Einzeltermin mit Uhrzeit am ersten Tag) ungewollt – und ist das richtig so?

Außerdem: Haben die Korrekturen etwas anderes aus der ersten Prüfung verschlechtert (Punkte 1–10)? Neue Befunde
nummeriert ab 36. Ergänze den Bericht docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md um einen
Abschnitt „Nachprüfung“ und gib am Ende an: „pushfähig: ja/nein“.
```

**Zweite Nachprüfung (Korrekturen 36–37):**

```
Zweite Nachprüfung zu docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md auf dem Branch
claude/fork-scraper-6874a2 (neuester Commit, Diff gegen 24de8b5). Kein Code ändern. Prüfe mit Datei:Zeile:

36. database/client.py: _slug_pruefen bekommt das neue Event (datensatz) und überspringt Kandidaten, bei denen
    _laufzeit_und_termin greift (datum aus dem neuen Event, weil der Slug den Tag enthält und die Select es nicht lädt).
    Die Eröffnung bekommt dann den freien Slug (-b). Test AusstellungSpeichernTest.
    test_eroeffnung_ueber_den_slug_bleibt_eigenes_event (tests/test_uhrzeit_verlegt_2026_12_10.py) mit gesetztem Slug.
    Gibt es weitere Stellen in events_speichern, über die ein Einzeltermin mit Uhrzeit in eine Laufzeit-Zeile ohne
    Uhrzeit läuft (Schritt 0 _abgleich_redaktion, Schritt 1b _verlegter_termin, Schritt 3 Ähnlichkeitsabgleich
    bester_treffer/_tagesbestand)? Belege oder Gegenbelege.
37. scraper/tier2/kunstsammlung.py, _ausstellungen_lesen: JSON-LD-Eintrag entfällt bei gleichem Titelschlüssel oder –
    nur wenn er mehrtägig ist (datum_bis > datum) und der Schlüssel ≥ 5 Zeichen hat – bei gleichem Titelanfang in
    eine der beiden Richtungen. Bewusst abweichend vom Vorschlag „steckt im Schlüssel“: ein Termin „Thomas Schütte –
    Dialogführung“ beginnt mit dem Ausstellungstitel und bleibt. Tests JsonLdKurzerTitelTest. Tragbar?

Außerdem: Modulkommentar kunstsammlung.py (Strategie) jetzt aktuell? Verschlechtert sich etwas aus der ersten Prüfung
oder der Nachprüfung? Neue Befunde ab 38. Ergänze den Bericht um „Zweite Nachprüfung“ und gib an: „pushfähig: ja/nein“.
```

### Schritt 3 (18.12.2026, nicht gepusht)

Umsetzung wie 4.1, dazu eine Ergänzung der Speicherlogik (**D12**), die der Plan nicht vorsah – hier offen vermerkt:

- **D12a Stadtbüchereien (Nr. 31):** `ausstellung_laufzeit` liest die Spanne vor dem Titel („28.09.2026 - 18.12.2026 |“,
  `spanne_parsen`), Ausstellung = Rubrik „Ausstellung“ oder „Ausstellung“ im Titel. Eine Zeile von Beginn bis Ende,
  `uhrzeit` None, `kategorie` kultur, `ende_offen` false; vorbei → weg. Adventtreff und Einzeltermine wie bisher.
  Lokaler Lauf 18.12. (nur lesend): 11 Ausstellungen mit Spanne und Bücherei, 339 Events gesamt.
- **D12b JSON-LD-Regel:** Baustein `json_ld_zeitfelder` (`laufzeit.py`) in Kunsthalle, Filmmuseum, Stadtbüchereien und
  Kunstsammlung: Beginn vor heute nur ohne Ende ab heute verwerfen; laufend → echter Beginn, `uhrzeit` None,
  `ende_offen` false; Beginn ab heute unverändert. NRW-Forum hat keinen JSON-LD-Zweig (Playwright), dort nichts zu tun.
  Kunstpalast bleibt bis zum Wiedereinschalten unverändert.
- **D12c Eintageszeile wird Laufzeit (`_laufzeit_update`):** Der Bestand hat die künftigen Ausstellungen der Büchereien
  nur am ersten Tag (8 Zeilen ohne `datum_bis`, drei davon mit einer Uhrzeit aus VisitDüsseldorf/Rausgegangen: Fotobuchpreis
  09:00, Rock im Apollo 18:00, „Nicht gegeneinander …“ 09:00). Ohne Ergänzung bekämen sie nie ein Ende. Neu: Zeile mit
  `ende_offen` false und ohne `datum_bis` nach dem Beginn, neue Lieferung mit `ende_offen`-Angabe und Laufzeit, gleiche
  Quelle oder strikt besserer Rang → `datum_bis` und `ende_offen` übernehmen; nennt das Haus keine Uhrzeit, wird die
  fremde Uhrzeit geleert. Ohne geladene Spalte oder ohne Laufzeit-Angabe des Scrapers: nichts. Feldschutz gilt weiter.
- **D12d Gleiche Quell-Seite (`_gleiche_quellseite`):** `_laufzeit_und_termin` (Befunde 35, 36, 38) trennt nicht, wenn der
  neue Eintrag von einer Seite kommt, die die Zeile schon als `quelle_url` oder in `quellen` hat – sonst entstünde für
  die drei Zeilen mit fremder Uhrzeit eine zweite Zeile. Eröffnungen haben eigene Seiten und bleiben getrennt.
- **D12e Zusammenführen im Lauf (`_events_mergen`):** Eine Laufzeit ohne Uhrzeit übernimmt die Uhrzeit einer Tageszeile
  am Beginn-Tag nicht mehr (so kam Rock im Apollo zu 18:00). Andere Felder werden weiter ergänzt.
- **Noch nicht „keine Dubletten“:** Die VisitDüsseldorf-Tageszeilen der drei Zentralbibliotheks-Ausstellungen
  (Fotobuchpreis, Rock im Apollo, „Nicht gegeneinander …“) bleiben neben der Spanne stehen, bis Schritt 5 sie
  zusammenfasst – wie im Plan (4.1 Stadtbüchereien → Spannen-Abgleich 4.4 Teil 1).
- **Nebenbefund (nicht behoben):** `_uhrzeit_parsen` in Kunsthalle, Filmmuseum, Stadtbüchereien erkennt die Zeit in
  ISO-Angaben „2026-12-19T19:30“ nicht (keine Wortgrenze vor der Stunde) – JSON-LD-Termine kämen ohne Uhrzeit.
  Derzeit liefert keines der Häuser JSON-LD (Anhang C).

Tests: `tests/test_stadtbuechereien_ausstellungen.py` (Liste vom 18.12. als Vorlage
`tests/fixtures/stadtbuechereien_liste_2026-12-18.html`, JSON-LD-Regel je Haus, D12c/d/e), `AusstellungSpeichernTest.
test_eintageszeile_des_hauses_wird_laufzeit` (scheitert ohne D12d). Python 1.362 grün.

Prüfauftrag für Cursor (Schritt 3, vor dem Push, weil D12 die Speicherlogik ändert):

```
Prüfe Schritt 3 des Plans docs/plan-ausstellungen-2026-12-10.md auf dem Branch claude/fork-scraper-6874a2 (neuester
Commit, Diff gegen claude/setup-project-structure-5QNOf). Kein Code ändern. Belege mit Datei:Zeile, Befunde ab 39 mit
Schwere und Vorschlag. Mindestens:
1. scraper/tier2/stadtbuechereien.py ausstellung_laufzeit/_events_aus_html: Spanne, Rubrik/Titel-Regel, vorbei → weg,
   Adventtreff und Einzeltermine unverändert, Fenster vorschau_ende nur für den Beginn.
2. scraper/utils/laufzeit.py json_ld_zeitfelder und die vier JSON-LD-Zweige (kunsthalle, filmmuseum, stadtbuechereien,
   kunstsammlung): gleiches Verhalten wie vorher für Beginn ab heute?
3. database/client.py _laufzeit_update (D12c): Kann eine Zeile zu Unrecht zur Laufzeit werden oder ihre Uhrzeit
   verlieren (andere Quelle, Rang, Feldschutz redaktion_felder, Schritt 1b verlegter Termin, Schritt 3 Ähnlichkeit)?
4. _gleiche_quellseite in _laufzeit_und_termin (D12d): Hebt das die Befunde 35/36/38 für einen echten Fall wieder auf
   (Eröffnung oder Führung mit derselben URL wie die Ausstellung, z. B. Quellen, die für alle Termine nur die
   Listen-URL setzen)? Prüfe die Scraper, deren quelle_url für mehrere Events gleich ist.
5. pipeline/deduplication.py _events_mergen (D12e): Nebenwirkungen auf Festivals/Märkte mit datum_bis ohne Uhrzeit?
6. Die drei Bestandszeilen mit fremder Uhrzeit (Fotobuchpreis, Rock im Apollo, „Nicht gegeneinander …“): ergibt der
   nächste Lauf je eine Zeile mit Spanne und ohne Uhrzeit?
Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-schritt-3-2026-12-18.md und gib an: „pushfähig: ja/nein“.
```

### Schritt 4 (18.12.2026, nicht gepusht)

- **D13 Kulturportal:** `endDate` wird vor der Datumsprüfung gelesen; dieselbe Regel `json_ld_zeitfelder` wie in den
  JSON-LD-Zweigen (Beginn vor heute nur ohne Ende ab heute verwerfen; laufend: echter Beginn, keine Uhrzeit,
  `ende_offen` false). Laufend nur mit Datum **mit Jahr** (Microdata `startDate` oder Text „1.11. | 2026“): das beim Text
  ohne Jahr geschätzte Jahr könnte zwischen zwei Läufen kippen und eine neue Zeile erzeugen. Die Jahresschätzung nutzt
  jetzt das übergebene `heute` statt `date.today()` (im Lauf derselbe Tag, in Tests fest). Das Fenster `vorschau_ende`
  gilt weiter nur für den Beginn.
- **Abnahme:** lokaler Lauf 18.12. (nur lesend): 12 Teaser, 0 mit Ende – wie Schritt 0 (Anhang C). Das KI-Kontingent
  ändert sich nicht. Tests `tests/test_kulturportal_laufzeit.py`; Python 1.370 grün.
- Keine Änderung der Speicherlogik; eigene Cursor-Prüfung laut Abschnitt 5 erst nach Schritt 5 (zusammen mit 3–5).

### Schritt 5 (18.12.2026, nicht gepusht)

Umsetzung wie 4.1 (VisitDüsseldorf), 4.4 (Rausgegangen-Kopien) und 4.6 (SQL), mit folgenden Abweichungen und Ergänzungen:

- **D14 Ausstellung und Termin bleiben getrennt – auch im Lauf:** `laufzeit_und_termin` (`pipeline/deduplication.py`,
  Gegenstück zu `_laufzeit_und_termin` in `client.py`, Befunde 35/36/38) gilt jetzt auch in `deduplizieren` und
  `bester_treffer`: Eine Laufzeit und ein Eintagestermin **mit Uhrzeit** werden nicht zusammengeführt. Sonst ginge die
  Vernissage „11 Jahre Rock im Apollo“ 02.02. 18:00 (VisitDüsseldorf) in der Bücherei-Ausstellung unter. Der Test
  `DeduplizierenUhrzeitTest` aus Schritt 3 (D12e) ist entsprechend angepasst: Termin mit 18:00 bleibt eigene Zeile, die
  Rausgegangen-Kopie gibt ihre Uhrzeit nicht weiter.
- **D12d nur in einer Richtung:** Die Ausnahme „gleiche Quell-Seite“ in `_laufzeit_und_termin` gilt nur, wenn die
  gespeicherte Zeile der Eintagestermin ist und die neue Lieferung die Laufzeit (Bücherei-Zeile wird Laufzeit). Umgekehrt
  – gespeicherte Laufzeit, neuer Termin mit Uhrzeit von derselben VisitDüsseldorf-Seite (Vernissage) – bleibt getrennt.
- **D15 Seitenformat VisitDüsseldorf vom 18.12.2026 (neu, betrifft den Live-Scraper):** Zwischen Vormittag und
  Nachmittag des 18.12. hat visitduesseldorf.de das Attribut `data-tb-detail-event` gekürzt: **kein `datesCache` mehr**
  (alle Seiten, geprüft an Bierbrauer und einem Benefizkonzert). Das vollständige JSON steht jetzt im Vue-Element
  `<tb-w-event-detail :event='…'>`. Der Code auf dem Hauptbranch liest nur das Attribut: Jede neu geladene Seite ergäbe
  **keine Termine**, und weil `lastmod` dann im Zwischenspeicher steht, käme sie nicht wieder. `_event_json` liest
  zuerst das Vue-Element, dann das Attribut (bevorzugt die Fassung mit `datesCache`). Seiten, die ohne Termine gelesen
  wurden (kein `firstDate`, kein `datesCache`), lädt `seiten_laden` im Rest des Kontingents einmal nach
  (`ohne_termine_gelesen`, nach den Ausstellungs-Seiten). `scraper/weihnachtsmaerkte/toubiz_lesen.py` (lokales
  Werkzeug) liest ebenfalls nur das Attribut – nicht geändert (Saison endet).
- **D16 VisitDüsseldorf-Regel:** `ist_ausstellung_mit_laufzeit` = Toubiz-Kategorie „ausstellung“, `firstDate` < `lastDate`,
  keine Dauerausstellung (`ist_dauerausstellung`, nach `laufzeit.py` verschoben), mindestens eine `weekly`/`daily`-Regel.
  Fenster: Beginn ≤ `vorschau_ende` und Ende ≥ heute. `uhrzeit_hinweis` aus den Regeln (Tage zusammengefasst „Di–Fr“,
  Zeiten „11–18 Uhr“, „ab 10 Uhr“), mehr als drei Regeln oder über 60 Zeichen → „Öffnungszeiten auf der Seite des
  Hauses“. Einzeltermine (Regel `none`) mit einer Uhrzeit, die nicht Beginn einer Wochenregel ist, bleiben eigene Zeilen
  im Fenster: an echten Daten (25 Seiten) die Vernissagen Rock im Apollo 02.02. 18:00 und „Nicht gegeneinander …“ 02.03.
  18:30, dazu die **Sonderöffnungen** Dams 11.04. 15:00 und GYM 01.01. 13:00 (kein Weg, sie von Vernissagen zu
  unterscheiden; sie bleiben als Termin stehen). Ergebnis: 18 Ausstellungen als je eine Zeile, z. B. Bierbrauer
  01.10.2026–23.01.2027 „Di–Fr 11–18 Uhr, Sa 11–17 Uhr“. `uhrzeit_hinweis` steht jetzt in `_ANREICHERBARE_FELDER` (Lauf
  und Speichern; nur wenn leer).
- **D17 Rausgegangen-Kopien:** Regel „Titel normalisiert **gleich**“ (`titel_norm`: Kleinschreibung, Umlaute, nur
  Buchstaben/Ziffern), nicht `_titel_passt` – der Text in 4.4 Teil 2 nennt dort versehentlich `_titel_passt`, gemeint ist
  „dieselbe Regel wie in 1“. Nur Spannen von Häusern (Rang 1), ohne Uhrzeit, Tag in der Spanne, gleiches Haus
  (`_haus_id`, sonst `_ort_passt`), genau ein Treffer. Im Lauf: Log „Rausgegangen-Tageskopien in Ausstellungen der Häuser
  gemischt“. Beim Speichern (Teil 2): ein Spannen-Bestand **einmal je Lauf** (nicht je Haus): sichtbare Zeilen mit
  `datum_bis ≥ heute`, Laufzeit, ohne Uhrzeit, mit `annotieren`; Rang über `rang_gespeichert`. Treffer → Anreicherung
  ohne `uhrzeit`, kein Insert. Ohne Spalte `ende_offen` wird nichts geladen.
- **D18 SQL 4.6 (`database/ausstellungen_visit_tageszeilen_2026-12-18.sql`):** Auswahl wie 4.6, aber die Spanne muss
  VisitDüsseldorf nur in `quellen` haben (beim Fotobuchpreis ist die Bücherei Hauptquelle), und je Seite genau eine
  Spanne. Tageszeilen mit Uhrzeit werden nur ausgeblendet, wenn die Uhrzeit Beginn einer Öffnungsregel im
  `uhrzeit_hinweis` ist – Vernissagen und Sonderöffnungen bleiben (der Scraper liefert sie weiter). Steht nur „Öffnungszeiten
  auf der Seite des Hauses“, bleiben Zeilen mit Uhrzeit. Teil 1 zeigt je Ausstellung, was ausgeblendet wird und was
  bleibt. Ausführen nach dem ersten Lauf mit Schritt 5.

Tests: `tests/test_visit_ausstellungen.py` (19, Vorlage `tests/fixtures/visitduesseldorf_ausstellungen_2026-12-18.json`:
Seitenformat alt/neu, Bierbrauer, Rock im Apollo mit Vernissage, Porzellan-Sammlung, Hamlet bleibt Tageszeilen, Fenster,
Öffnungszeiten-Grenzen, Nachladen, Kopien im Lauf und beim Speichern, D12d-Richtung). Gegenproben: die Tests zu
Kopien, D14, D12d-Richtung und Seitenformat scheitern ohne die jeweilige Regel. Python 1.390 grün.

Prüfauftrag für Cursor (Umsetzung Schritt 3–5, laut Abschnitt 5; Schritt 3 ist live und geprüft, Schwerpunkt 4 und 5):

```
Prüfe die Umsetzung der Schritte 4 und 5 des Plans docs/plan-ausstellungen-2026-12-10.md auf dem Branch
claude/fork-scraper-6874a2 (Diff gegen claude/setup-project-structure-5QNOf; Schritt 3 ist dort schon enthalten). Kein
Code ändern. Belege mit Datei:Zeile, Befunde ab 39 mit Schwere und Vorschlag. Mindestens:
1. scraper/tier1/kulturportal.py (D13): laufende Ausstellungen nur mit Jahr, Fenster nur für den Beginn, sonst
   unverändert?
2. scraper/tier1/visitduesseldorf_fuehrungen.py _event_json/_event_lesen (D15): liest beide Seitenformate; was passiert
   bei Seiten ohne Termine, Führungen, Seiten mit kaputtem JSON? seiten_laden: Reihenfolge geänderte Seiten → Ausstellungen
   ohne firstDate → Seiten ohne Termine, Kontingent 200, kein Endlos-Nachladen (Merker firstDate), lastmod bleibt.
3. scraper/tier1/visitduesseldorf.py ist_ausstellung_mit_laufzeit/_ausstellung_events/oeffnungszeiten (D16): Trifft die
   Regel etwas, das keine Ausstellung ist? Fenster, abgesagte/geschlossene Regeln, Einzeltermine, 60 Zeichen.
4. pipeline/deduplication.py laufzeit_und_termin, spannen_treffer, deduplizieren (D14, D17): Kann ein echtes Event
   (Festival, Markt, Philara-Tageszeilen mit datum_bis, Eröffnung mit eigenem Titel) zu Unrecht verschluckt oder
   getrennt werden? Reihenfolge der Quellen (Rausgegangen zuletzt).
5. database/client.py _laufzeit_und_termin (D12d-Richtung), _spannenbestand und Rückfall vor dem Insert (D17): Feldschutz,
   abgelehnte Zeilen, Uhrzeit der Ausstellung bleibt, Zähler/Log, Laufzeit ohne Spalte ende_offen.
6. database/ausstellungen_visit_tageszeilen_2026-12-18.sql (D18): Syntax (PostgreSQL/Supabase-Editor), Auswahl (keine
   Vernissage, keine Zeile einer anderen Seite, genau eine Spanne je Seite), Weiterleitungsziel /event/<kategorie>/<slug>,
   wiederholbar, Kontrollblock.
7. Abnahme Schritt 5 im Plan (Abschnitt 5): erfüllbar? Bierbrauer, 301, W7 K21.
Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-schritt-4-5-2026-12-18.md und gib an: „pushfähig: ja/nein“.
```

### Schritt 6 (21.12.2026, nicht gepusht)

Umsetzung nach 4.5 und 4.7. SQL `database/ganztaegig_2026-12-21.sql` (Spalte `events.ganztaegig`, null = automatisch)
**vor dem Deploy**. Abweichungen und Auslegungen:

- **D19 Auswahl `/ausstellungen` (4.5):** „Ausstellung“ = `datum_bis` nach `datum` **und** (Unterkategorie
  „Ausstellungen“ **oder** Kultur-Langläufer, der nicht als Theater, Oper & Tanz, Film oder Comedy einsortiert ist)
  (`web/lib/landing-listen.ts`, `istAusstellung`). Grund (Bestand 21.12., anon gelesen): Die Unterkategorie trifft 303
  Termine in 30 Tagen, davon 285 eintägige Führungen, Workshops und Öffnungstage mit Uhrzeit – sie haben kein
  „läuft bis …“, das 4.5 je Karte verlangt, und bleiben in den Tageslisten. Unter den 15 Kultur-Langläufern ist die
  Varieté-Show „Leise rieselt der Schmäh“ (Apollo, Unterkategorie Comedy). „Thomas Schütte“ und „Julia Phillips“ (K20/K21)
  stehen fälschlich als „Lesungen“ – deshalb schließt die Regel nur Bühnen- und Film-Unterkategorien aus, nicht alle
  anderen. Fenster: läuft heute oder beginnt in den nächsten 30 Tagen (`LANDING_TAGE`). Zwei Abschnitte „Läuft gerade“
  (nach Ende, „Ende offen“ dahinter) und „Eröffnet bald“ (nach Beginn, Karte mit „läuft bis …“/„Ende offen“ als Zusatzzeile).
  Indexierbar und in der Sitemap (Gruppe `seiten`, alte Sitemap ebenso) ab 5 Einträgen wie `/kostenlos`. Proxy: Matcher
  und Bremse wie `/ausblick`. Links: Menü „Events“ (Desktop `EVENT_LINKS`, Mobil-Popover); nicht in der Chip-Leiste
  `EventsUmschalter` (die Leiste ist nach Zeiträumen gebaut).
- **D20 Zwei Fragen statt einer (4.7):** `istGanztaegig` (Regel: Uhrzeit → nein, Redaktion ja/nein, sonst Langläufer)
  für die Wochenend-Tipps; `ganztaegigAnzeigen` (zusätzlich: kein `uhrzeit_hinweis`) für das Wort. Die Meta-Zeile zeigt
  ohne Uhrzeit den Hinweis an der Stelle des Worts – „Mo–Fr 9–21 Uhr … · läuft bis 26.02.“ –, wie in Befund 26 angenommen;
  das gilt für jedes Event mit Hinweis ohne Uhrzeit (Bestand: 4 Zeilen, 3 Bücherei-Ausstellungen und ein Markt „zwischen
  09:00–23:00 Uhr“). Die Zeitspalte der Listen (44 px) zeigt nur „ganztägig“, nie den Hinweis.
- **D21 Wochenend-Tipps:** Kandidat für den freien Platz: an dem Tag laufend, `istLanglaeufer` und `istGanztaegig`,
  Stufe ≥ 1, nicht in `benutzt`; Auswahl über `vielfaeltig(…, 1)` (Bild zuerst, dann `nachEmpfehlung`). Eintägige Events,
  die die Redaktion auf ganztägig setzt, sind keine Langläufer und bekommen keinen Tipp-Platz. Social und „Wochenende in
  Zahlen“ filtern die Tipps auf `e.uhrzeit`.
- **D22 Meldungs-Mail und Social-Folien:** `termin_text` bekommt „, ganztägig“ nach der Regel in `pipeline/ganztaegig.py`.
  Die RPC `meldung_mail_beanspruchen` liefert weder `ganztaegig` noch `uhrzeit_hinweis`; die Mail nutzt deshalb nur die
  Automatik (keine SQL-Änderung an der RPC). Social: `/api/intern/social-auswahl` liefert `ganztaegig`
  (= `ganztaegigAnzeigen`), `pipeline/social.py` schreibt das Feld in Event-Folie und Stand **nur, wenn wahr** – ältere
  Folien und die gemeinsamen Testfälle bleiben gleich. `wannText` schreibt „· ganztägig“ ohne Uhrzeit.
- **D23 Admin und Datenbank:** Auswahl „automatisch / ja / nein“ (nur, wenn die Spalte geladen wurde), Feld in
  `BEARBEITBAR`, `redaktion_felder` wie die anderen; zurück auf „automatisch“ (null) ist auch eine Änderung. Das
  Protokoll-Rückgängig lädt `ganztaegig` ohne Rückfall (wie `ende_offen`) – deshalb die SQL vor dem Deploy. Der Event-Pool
  hat eine Rückfall-Variante ohne die Spalte. Die Spalte steht nicht im Trigger `events_inhalt_geaendert`
  (`database/sitemap_lastmod_2026-12-12.sql`) – wie `ende_offen` und `bild_fokus`; eine Redaktionswahl ändert also kein
  `lastmod`.

Tests: `web/tests/ganztaegig-ausstellungen.test.ts` (23: Regel inkl. 10 Tage, Handmade-Markt, 7 Tage, Food/Nightlife,
Uhrzeit/Redaktion/Hinweis; Meta-Zeile, Zeitspalte, Folie, Pool; Admin; Tipps: voller Tag, freier Platz nur einmal, je Tag
höchstens einer, Redaktion nein/Stamm/eintägig, Fokustag und Startplätze unverändert, Social und Zahlen ohne Ausstellung;
`/ausstellungen` Auswahl und Sortierung; Proxy/Sitemap/Menü), `tests/test_ganztaegig.py` (6). Angepasst:
`web/tests/ende-offen.test.ts` (Meta-Zeile jetzt mit „ganztägig · “), `web/tests/ausblick-highlights-regeln.test.ts`
(die Attrappe meldet die fehlende Spalte, solange eine Variante sie enthält; mit der neuen ersten Variante ein Versuch mehr).

Prüfauftrag für Cursor (Umsetzung Schritt 6):

```
Prüfe die Umsetzung von Schritt 6 des Plans docs/plan-ausstellungen-2026-12-10.md (Abschnitte 4.5, 4.7, Anhang D
„Schritt 6“, D19–D23) auf dem Branch claude/fork-scraper-6874a2 (Diff gegen claude/setup-project-structure-5QNOf). Kein
Code ändern. Belege mit Datei:Zeile, Befunde ab 41 mit Schwere und Vorschlag. Mindestens:
1. database/ganztaegig_2026-12-21.sql: wiederholbar, Kontrollblock, Spalte nullable ohne Standard; reicht das für
   Event-Pool (web/lib/daten.ts, Rückfall-Variante, spaltenFehlt), Admin-Route und Protokoll-Rückgängig?
2. web/lib/datum.ts istGanztaegig/ganztaegigAnzeigen/metaZeile, web/lib/termine.ts zeitKurz/zeitLang, Eventseite
   (app/event/[kategorie]/[slug]/page.tsx): Vorrang Uhrzeit > uhrzeit_hinweis > „ganztägig“; „Ende offen“ nie mit Datum;
   Stellen, die metaZeile/zeitKurz nutzen und jetzt anders aussehen (Startseite, Zeitleiste, Merkliste, Highlights).
3. web/lib/ableitungen.ts wochenendProgramm: volle Tage unverändert, höchstens ein ganztägiger Langläufer je Tag, nie
   zweimal am Wochenende, vergangene Tage (Sonntag), abgesagte/nicht empfohlene; startPlaetze, beliebtAuswahl, Für dich,
   tippGilt unverändert (Nr. 16). wochenendZahlen und web/lib/social/auswahl.ts wochenendKandidaten ohne die Ausstellung.
4. /ausstellungen (app/ausstellungen/page.tsx, lib/landing-listen.ts, D19): Auswahl, Fenster, Sortierung, „Ende offen“,
   noindex unter 5, Canonical, JSON-LD, Sitemap (lib/sitemap-gruppen.ts, lib/sitemap-alt.ts), proxy.ts Matcher/Bremse,
   Menü-Links (components/client.tsx, components/rahmen.tsx).
5. Admin (lib/admin/events.ts, app/admin/events/[id]/bearbeiten.tsx, app/api/admin/events/[id]/route.ts,
   app/api/admin/protokoll/route.ts): ja/nein/automatisch, redaktion_felder, Formular ohne Spalte.
6. Social und Mail: app/api/intern/social-auswahl/route.ts, pipeline/social.py event_folie/_stand, lib/social/folien.tsx
   wannText; pipeline/ganztaegig.py gleich zur TS-Regel; pipeline/meldung_mail.py termin_text (D22).
7. Abnahme Schritt 6 (Abschnitt 5): erfüllbar? Franz Marc bis 24.1.2027 auf /ausstellungen, Sitemap, Zeitspalte,
   Wochenend-Tipps, Karussell, Admin-Schalter.
Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-schritt-6-2026-12-21.md und gib an: „pushfähig: ja/nein“.
```

Cursor-Prüfung 21.12.: „pushfähig: nein“, Befunde 41 und 42 (Anhang B), beide behoben. Nachprüfauftrag:

```
Prüfe auf dem Branch claude/fork-scraper-6874a2 nach, ob die Befunde 41 und 42 aus
docs/cursor-pruefung-ausstellungen-schritt-6-2026-12-21.md behoben sind (Diff gegen den letzten geprüften Commit 4bb5775).
Kein Code ändern. Belege mit Datei:Zeile, neue Befunde ab 43 mit Schwere und Vorschlag.
1. Nr. 41: web/lib/daten.ts vergangeneWochenendEvents (Abfrage datum_bis ≥ Freitag, Beginn vor heute, Seitenzahl,
   Spaltenvarianten), web/app/wochenende/page.tsx (rechnet mit vergangenen Tagen, zeigt sie nicht; JSON-LD, Satz, Tabs
   unverändert), Startseite. Kann eine Ausstellung am Wochenende noch zweimal erscheinen? Ändert sich sonst etwas an den
   Tipps vergangener Tage (Langläufer mit Uhrzeit und Fokustag Freitag)?
2. Nr. 42: web/lib/admin/rueckgaengig.ts alsEingabe, web/lib/admin/events.ts eingabenPruefen: Rückgängig null↔true/false,
   erwartet-Bedingung im UPDATE.
3. Tests web/tests/ganztaegig-ausstellungen.test.ts (Abschnitte „Vergangene Wochenendtage“, „Rückgängig“).
Ergänze den Bericht docs/cursor-pruefung-ausstellungen-schritt-6-2026-12-21.md um „Nachprüfung“ und gib an:
„pushfähig: ja/nein“.
```

### Schritt 7 (21.12.2026, SQL ausgeführt vor der Cursor-Prüfung)

`database/ausstellungen_aufraeumen_2026-12-21.sql` (4.6, Q5). Bestand 21.12. (anon gelesen, Simulation der Auswahl):
4 Kunstsammlung-Ausstellungen mit Laufzeit, **104 vergangene Altzeilen** – 72 Laufdatum-Zeilen der Kunstsammlung (gleiche
Seite, wie Anhang C) und 32 Tageszeilen anderer Quellen mit gleichem Titel in der Laufzeit (Rausgegangen 15,
VisitDüsseldorf 15, Kulturportal 2). Keine Führung, kein Workshop, keine Eröffnung darunter (eigene Titel bzw. vor dem
Beginn: Schütte-Eröffnung 13.11.).

| Nr. | Abweichung / Ergänzung | Grund |
|---|---|---|
| D24 | Ausgeblendet wird mit **301 auf die Ausstellung** (`event_seo_entscheidungen`), nicht nur `abgelehnt = true`; dazu auch **Tageszeilen anderer Quellen** mit gleichem Titel (oder nur dem Teil vor dem ersten Punkt: „Franz Marc“) und einem Tag in der Laufzeit | Nur ausgeblendet liefen die Adressen auf 404; der 301 hält Links und Index bei der laufenden Ausstellung (wie die Tageszeilen-SQL aus Schritt 5). Die Rausgegangen-/VisitDüsseldorf-Tageszeilen derselben Ausstellungen zeigen sonst weiter „bereits stattgefunden“ – genau das soll Q5 verhindern |
| D25 | Dieselbe SQL setzt bei den Kunstsammlung-Ausstellungen die Unterkategorie **„ausstellungen“** (Schütte und Phillips standen auf „lesungen“), außer die Redaktion hat das Feld selbst gesetzt | Die KI sieht nur „Thomas Schütte · K21“ und rät „Lesung“. Die Pipeline füllt nur leere Unterkategorien, der Wert bleibt also stehen. Ursache (die KI kennt die Laufzeit nicht) ist nicht behoben – Vorschlag für später: Laufzeit im Prompt nennen |
| D26 | Umgesetzt am 21.12. (Auftrag des Auftraggebers): `pipeline/unterkategorien.py` nennt im Prompt die **Laufzeit** („Laufzeit: 14.11.2026–11.04.2027 (149 Tage)“) und gibt ab 7 Tagen den Hinweis, dass solche Events fast immer Ausstellungen/Dauerangebote sind und ein Personenname als Titel meist der Künstlername ist. `nachtragen` lädt dafür `datum`, `datum_bis` | Ursache von D25. Probe mit Haiku 21.12.: Schütte, Phillips → „ausstellungen“, eine echte Lesung → „lesungen“. Wirkt nur auf Events ohne Unterkategorie (bestehende Werte bleiben); Tests `tests/test_unterkategorien_laufzeit.py` |
| D27 | **„Ganztägig“ aus den Scrapern** (Auftrag 21.12., ändert 4.7 „die Pipeline schreibt die Spalte nie“): Scraper setzen `ganztaegig = true`, wenn die Quelle einen Termin ausdrücklich ganztägig nennt – Tribe-Kalender `all_day` (Insel Hombroich), iCal mit reinem Datum (Oberschlesisches Landesmuseum), Wix `allDay` (The Craft Studio), „ganztägig“ im Zeittext (Robert Schumann Hochschule). Nie `false`. `database/client.py`: neue Zeilen nur mit `true`, bestehende nur von `null` auf `true` (eine Wahl der Redaktion und der Feldschutz bleiben), Spaltenprobe wie bei `ende_offen`; `_events_mergen` behält den Wert. Im Admin steht so ein Termin dann auf „ja“ statt „automatisch“ | Plan 4.7 nannte das „einen späteren Schritt“. EKŌ-Haus „0:00“ bleibt außen vor (dort heißt es „ganztägig oder keine Angabe“), ebenso eine Uhrzeit 00:00 bei Hombroich/OSLM. Tests `tests/test_ganztaegig_quellen.py` |
| D28 | **Uhrzeit aus ISO-Angaben** (Nebenbefund zu D12): `_uhrzeit_parsen` in Kunsthalle, Filmmuseum, Stadtbüchereien liest „2026-12-19T19:30“ (auch mit Zone, umgerechnet in Ortszeit) über `iso_uhrzeit` aus `scraper/utils/jsonld_events.py` | Die Wortgrenze vor der Stunde fehlte nach dem „T“. Derzeit liefert keines der Häuser JSON-LD; die Regel greift, sobald eines es tut |
| D27/D28 Cursor | Nachträgliche Cursor-Prüfung `docs/cursor-pruefung-ganztaegig-quellen-iso-uhrzeit-2026-12-21.md` „pushfähig: ja“, Befunde 47 und 48 (niedrig), beide behoben: **Nr. 47** – mit Zeitzone wurde nur die Uhrzeit umgerechnet, der Tag blieb der Rohtag („…T23:30:00Z“ → 19.12., 00:30); jetzt Tag und Uhrzeit zusammen über `iso_tag`/`iso_uhrzeit` (auch `endDate`). **Nr. 48** – Abschnitt 4.7, `pipeline/ganztaegig.py` und der Kopf von `database/ganztaegig_2026-12-21.sql` sagten noch „die Pipeline schreibt die Spalte nie“; mit Verweis auf D27 nachgezogen | Test „über Mitternacht“ für alle drei Häuser mit Gegenprobe |

Cursor-Prüfauftrag (erste Runde):

```
Prüfe auf dem Branch claude/fork-scraper-6874a2 die SQL database/ausstellungen_aufraeumen_2026-12-21.sql
(Plan docs/plan-ausstellungen-2026-12-10.md, Abschnitt 4.6, Q5, Anhang D „Schritt 7“, D24/D25). Kein Code ändern.
Belege mit Datei:Zeile, Befunde ab 43 mit Schwere und Vorschlag.
1. Auswahl: Kann Teil 2 etwas anderes treffen als Altzeilen der vier Ausstellungen (Führungen, Eröffnungen, künftige
   Termine, Zeilen mit datum_bis, Ausstellungen anderer Häuser mit gleichem Titel)? Ist die Kurztitel-Regel (Teil vor dem
   ersten Punkt) zu weit? Trifft eine Zeile zwei Ausstellungen?
2. Teil 1, Teil 2 und Kontrolle wählen identisch aus; Teil 2 ist eine Anweisung (atomar) und wiederholbar
   (ON CONFLICT, abgelehnt = false als Bedingung); der Kontrollblock meldet „ok“ nur, wenn alles erledigt ist.
3. Weiterleitungen: Ziel-Pfad /event/<kategorie>/<slug> wie in ausstellungen_visit_tageszeilen_2026-12-18.sql;
   Verhalten in web/proxy.ts und web/lib/seo-entscheidungen.ts (Ketten, Ziel ausgeblendet).
4. Unterkategorie (D25): Feldschutz redaktion_felder, Pipeline pipeline/unterkategorien.py überschreibt nicht.
5. Postgres-Syntax (Supabase, Postgres 15): datenändernde CTEs, DISTINCT ON, regexp_replace mit Umlauten.
Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-schritt-7-2026-12-21.md und gib an: „pushfähig: ja/nein“.
```

Cursor 21.12. (nachträglich, SQL lief schon): „pushfähig: nein“, Nr. 43 und 44 (Anhang B), beide in der SQL-Datei
behoben. Teil 2 muss nicht erneut laufen (die Regel wird nur enger); die neue Kontrolle kann zur Bestätigung einmal laufen.
Nachprüfauftrag:

```
Prüfe auf dem Branch claude/fork-scraper-6874a2 nach, ob die Befunde 43 und 44 aus
docs/cursor-pruefung-ausstellungen-schritt-7-2026-12-21.md in database/ausstellungen_aufraeumen_2026-12-21.sql behoben
sind (Diff gegen c759835). Kein Code ändern. Belege mit Datei:Zeile, neue Befunde ab 45 mit Schwere und Vorschlag.
1. Nr. 43: Ort-/Hausbedingung der Titelregel in Teil 1, Teil 2 und Kontrolle gleich? Zu eng oder zu weit (Rausgegangen
   „K20 Grabbeplatz / Kunstsammlung NRW“, „K21 / Kunstsammlung NRW“, VisitDüsseldorf/Kulturportal „Düsseldorf“ ohne
   Adresse; Umlaut in „Ständehaus“ mit ~*)?
2. Nr. 44: ohne_ziel nimmt dieselbe Auswahl wie Teil 2 (auch Titel-Treffer); falsche Alarme durch früher aus anderem Grund
   ausgeblendete Zeilen?
3. Hätte die Ausführung vom 21.12. (alte Fassung) nach den Daten in Anhang D „Schritt 7“ etwas Falsches getroffen?
Ergänze den Bericht um „Nachprüfung“ und gib an: „pushfähig: ja/nein“.
```

### Prüfung 21.12.2026 (Selbstprüfung Claude und Cursor-Gesamtprüfung, Auftrag „1-3 beheben“)

| Nr. | Abweichung / Ergänzung | Grund |
|---|---|---|
| D29 | **Nachladen mit festem Vorrang** (ändert 4.1 / Nr. 28): `seiten_laden` lädt zuerst bis zu `NACHLADEN_VORRANG = 30` Seiten aus der Nachlade-Liste (Ausstellungen ohne `firstDate`, dann Seiten ohne Termine), dann die geänderten Seiten (neueste zuerst), dann im Rest des Kontingents 200 die übrigen Nachlade-Seiten. Eine nachgeladene Seite übernimmt den `lastmod` der Sitemap und wird in derselben Runde nicht noch einmal geladen | Nr. 49. Das Kontingent bleibt 200; 30 Seiten ≈ 2 min. Nach dem nächsten Lauf mit Spannen muss `ausstellungen_visit_tageszeilen_2026-12-18.sql` erneut laufen (deckt alle Visit-Ausstellungen ab, nicht nur Bierbrauer) |
| D30 | **Automatisch „ganztägig“ nur noch ohne Konzertreihen und Spielzeiten** (ändert 4.7): `ganztaegigAutomatisch` (`web/lib/datum.ts`) = Langläufer, aber nicht `musik` und nicht Kultur mit Unterkategorie theater/oper-tanz/film/comedy (`BUEHNE_UNTERKATEGORIEN`, dieselbe Menge wie `/ausstellungen`); Python-Spiegel `pipeline/ganztaegig.py`. Eine gespeicherte Wahl (Redaktion, Quelle D27) gilt weiter für jede Kategorie | Nr. 50. Wirkt auf Karten, Eventseite, Wochenend-Tipps (`ableitungen.ts`), Social-Auswahl. Die Meldungs-Mail bekommt keine Unterkategorie (`meldung_mail_beanspruchen`): dort greift nur der Ausschluss `musik` – gemeldete Bühnen-Langläufer ohne Uhrzeit sind selten, SQL dafür nicht nötig |
| D31 | Der D26-Hinweis („fast immer eine Ausstellung …“) nur noch bei Kategorie `kultur`; die Laufzeit steht weiter in jeder Zeile | Nr. 51. Tonhalle-Reihen (musik) wären sonst eher „keine“ statt „klassik“ geworden |
| D32 | **Kunstpalast** wie die anderen JSON-LD-Häuser: `iso_tag`/`iso_uhrzeit`, laufende Ausstellung über `json_ld_zeitfelder` (mit `ende_offen`) | Nr. 53. Das Haus ist im Admin aus (403); Wiedereinschalten genügt jetzt |

Prüfauftrag für Cursor:

```
Prüfe auf dem Branch claude/fork-scraper-6874a2 die Umsetzungsnotizen D29–D32 aus
docs/plan-ausstellungen-2026-12-10.md (Anhang D, „Prüfung 21.12.2026“; Befunde 49–55 in Anhang B), Diff gegen adb90f6.
Kein Code ändern. Belege mit Datei:Zeile, neue Befunde ab 56 mit Schwere und Vorschlag.
1. D29 scraper/tier1/visitduesseldorf_fuehrungen.py seiten_laden: Reihenfolge Vorrang → geänderte → Rest; zählt
   neu_geladen richtig gegen MAX_NEU_JE_LAUF; kann eine Seite doppelt geladen werden; bleibt eine nachgeladene Seite mit
   neuem lastmod danach „unverändert“; Fehlversuche (roh None) – Endlosschleife oder Dauer-Nachladen; Log
   „x von y nachgeladen“ korrekt.
2. D30 web/lib/datum.ts ganztaegigAutomatisch/istGanztaegig, web/lib/landing-listen.ts, pipeline/ganztaegig.py: gleiche
   Regel in TS und Python; alle Aufrufer (termine.ts, Eventseite, ableitungen.ts Wochenend-Tipps, social-auswahl,
   meldung_mail.py) haben kategorie/unterkategorie; Ausstellung ohne Unterkategorie bleibt ganztägig.
3. D31 pipeline/unterkategorien.py prompt_bauen: Hinweis nur bei kultur.
4. D32 scraper/tier2/kunstpalast.py wie kunsthalle.py (iso_tag, json_ld_zeitfelder, ende_offen).
5. Tests: tests/test_visit_ausstellungen.py, test_ganztaegig.py, test_ganztaegig_quellen.py (Craft/RSH/Kunstpalast),
   test_unterkategorien_laufzeit.py, web/tests/ganztaegig-ausstellungen.test.ts – prüfen sie das Richtige?
Schreibe den Bericht nach docs/cursor-pruefung-ausstellungen-d29-d32-2026-12-21.md und gib an: „pushfähig: ja/nein“.
```

Cursor 21.12.: „pushfähig: nein“, Nr. 56 (Anhang B) – behoben. Nachprüfauftrag:

```
Prüfe auf dem Branch claude/fork-scraper-6874a2 nach, ob Befund 56 aus
docs/cursor-pruefung-ausstellungen-d29-d32-2026-12-21.md behoben ist (Diff gegen 5395007). Kein Code ändern. Belege mit
Datei:Zeile, neue Befunde ab 57 mit Schwere und Vorschlag.
1. web/lib/datum.ts ganztaegigAnzeigen reicht unterkategorie an istGanztaegig weiter; gibt es weitere Stellen, die
   „ganztägig“ ohne Unterkategorie berechnen (TS: termine.ts, metaZeile, Eventseite, social-auswahl, ableitungen.ts;
   Python: pipeline/ganztaegig.py, meldung_mail.py, social.py)?
2. Tests web/tests/ganztaegig-ausstellungen.test.ts „Anzeige folgt D30“: prüfen sie Meta-Zeile, Zeitspalte und
   Eventseiten-Logik?
Ergänze den Bericht um „Nachprüfung“ und gib an: „pushfähig: ja/nein“.
```

### Prüfung 22.12.2026 (Selbstprüfung vor dem Handstart des Scrapers)

| Nr. | Abweichung / Ergänzung | Grund |
|---|---|---|
| D33 | **Rausgegangen-Kopien auch in Laufzeiten von VisitDüsseldorf** (ändert 4.4 „Rang Haus“): `spannen_treffer` nimmt Laufzeiten bis Rang Portal (Haus, Ticketverkauf, Portal), Sammelquellen (PRINZ, AllEvents) und Rausgegangen selbst nicht. Gilt im Lauf (`deduplizieren`) und beim Speichern (Rückfall). Die Uhrzeit der Kopie kommt nie an die Laufzeit (`_events_mergen`: Laufzeit ohne Uhrzeit wird nicht ergänzt; beim Speichern `aus_spanne`) | Nr. 59. Ausstellungen ohne eigene Hausquelle (Gregor Schneider, Substantial Changes, Ruth Weber …) kommen nur über VisitDüsseldorf; deren Rausgegangen-Kopien wären sonst weiter Tageszeilen. Übrige Regeln bleiben: gleicher normierter Titel, Tag in der Spanne, dasselbe Haus, genau eine Spanne |

## Historie

- 10.12.2026: erste Fassung (Claude), nach der Frage des Auftraggebers zu W7 bei K21. Der Auftraggeber hat Variante B
  (Plan mit Cursor-Prüfung) statt einer direkten Reparatur gewählt.
- 10.12.2026: Cursor-Prüfung Runde 1 (gegen Code im Worktree `fork-scraper-6874a2` @ `d542b5a`). Plan-Datei angepasst;
  Runden-Tabelle Anhang B. Kein Commit durch Cursor.
- 10.12.2026: Claude prüft Runde 1: Nr. 1, 3–9 angenommen, Nr. 2 angepasst (Abgleich im Lauf, Nr. 11), Nr. 12 ergänzt; Nr. 10 an den Auftraggeber. Keine kritischen Befunde; nächste Cursor-Runde prüft Nr. 11.
- 10.12.2026: Auftraggeber zu Nr. 10: „ganztägig“ als eigene Angabe (auch Stadtführungen zum Selbermachen). Neu: Q7, Abschnitt 4.7, Schritt 6 erweitert.
- 10.12.2026: Cursor-Prüfung Runde 2 (Worktree `fork-scraper-6874a2` @ `0a82f0a`, gegen den Code nach dem Uhrzeit-Fix). Punkte 1–7
  ohne neuen Widerspruch, außer den Zeilen in `client.py` (Nr. 13). Nr. 14 und 15 im Plan geändert, Nr. 16 Rückfrage.
  Kein Code, kein SQL, kein Commit.
- 10.12.2026: Auftraggeber entscheidet Q1, Q3–Q7 wie vorgeschlagen. Q2 offen (Rückfrage zur Folge ohne Ende); Variante (b) „rollierendes Ende“ ergänzt, Entscheidung nach der Messung in Schritt 0.
- 10.12.2026: Q2 entschieden: Variante (b) rollierendes Ende. Neu Abschnitt 4.8, Schritte 0/1/6 und Tests angepasst, Prüfpunkt 10 für Cursor.
- 10.12.2026: Claude prüft Runde 2: Nr. 13–15 angenommen, Nr. 17 ergänzt (Fokustag springt bei rollierendem Ende); Nr. 16 an den Auftraggeber.
- 10.12.2026: Auftraggeber entscheidet Nr. 16 wie vorgeschlagen (ganztägige Langläufer an jedem Wochenendtag, höchstens einer je Tag). Prüfpunkt 11 für Runde 3.
- 10.12.2026: Cursor-Prüfung Runde 3 (Worktree `fork-scraper-6874a2`, Prüfpunkte 10 und 11, Zusammenspiel 4.7/4.8). Nr. 18–21 im Plan geändert. `ROLL_TAGE = 10` bleibt. Keine Rückfrage. Kein Code, kein SQL, kein Commit.
- 10.12.2026: Claude prüft Runde 3: Nr. 18–21 angenommen. Kurze Runde 4 (Abschnitte 4.7, 4.8) als Abschluss der Prüfschleife.
- 10.12.2026: Cursor-Prüfung Runde 4 (nur 4.7 und 4.8 gegen 4.1, 4.4, 4.5, Abschnitt 5 und 7). Nr. 22 und 23. Tipps-Bau und Social-Filter sind in den Tests schon benannt. Keine Rückfrage. Kein Code, kein SQL, kein Commit.
- 10.12.2026: Claude prüft Runde 4: Nr. 22 (Schritt-Reihenfolge) und Nr. 23 (Tests) angenommen. Plan zur Freigabe vorgelegt.
- 18.12.2026: Befund Nr. 24 (Claude, aus dem Admin „Sensible Events“): VisitDüsseldorf-Regel in 4.1 neu gefasst (Toubiz `firstDate`/`lastDate`/`dateIntervals`, Uhrzeit kein Ausschluss), Aufräumen der Tageszeilen in 4.6, Schritt 5, Risiken, Tests, Prüfpunkt 12. Fehltreffer Bierbrauer separat per `database/sensibel_ausnahme_bierbrauer_2026-12-18.sql`.
- 18.12.2026: Cursor-Prüfung Runde 5 (nur Nr. 24, gegen `visitduesseldorf.py` und `visitduesseldorf_fuehrungen.py`). Nr. 25 und 26. Theater, Markt und Festival ohne „ausstellung“ bleiben Einzelzeilen. Keine Rückfrage. Kein Code, kein SQL, kein Commit.
- 18.12.2026: Claude prüft Runde 5: Nr. 25 und 26 angenommen; Nr. 27 ergänzt (gezieltes Nachladen der Ausstellungs-Seiten, `CACHE_VERSION` bleibt). Plan zur Freigabe.
- 18.12.2026: Cursor-Prüfung Runde 6 (gesamter Plan nach der Überarbeitung). Abschnitte 1–4.8 und 5–7 ohne neuen Widerspruch zu den angenommenen Befunden. Nr. 28 zum Nachladen. Keine Rückfrage. Kein Code, kein SQL, kein Commit.
- 18.12.2026: Claude prüft Runde 6: Nr. 28 angenommen. Auftraggeber gibt den Plan frei und beauftragt Schritt 0.
- 18.12.2026: Schritt 0 gemessen (Anhang C): Kunstsammlung 4, Stadtbüchereien 7+5, VisitDüsseldorf 17 Ausstellungen; Rausgegangen-Kopien mit 11:00. Befunde Nr. 29–31 zur Entscheidung.
- 18.12.2026: Auftraggeber übernimmt Nr. 29–31 wie vorgeschlagen; in 4.1, 4.4, Schritt 3 und Tests eingearbeitet. Schritt 1 beginnt.
- 18.12.2026: Schritt 1 gebaut (Baustein `laufzeit.py`, Spalte `ende_offen` + Speicherlogik 4.8, Pipeline-Filter 4.2, W7 4.3, `tests/test_laufzeit.py`; 1.324 Tests grün). Nicht gepusht: Cursor-Prüfung nach Schritt 1 + 2.
- 18.12.2026: SQL `ausstellungen_ende_offen` und Bierbrauer-Ausnahme vom Auftraggeber ausgeführt. Schritt 2 gebaut (Kunstsammlung mit Detailseiten, Anzeige „Ende offen“ in Pool, Meta-Zeile, Eventseite, JSON-LD, Admin-Schalter, Social-Eingabe); Umsetzungsnotizen D1–D11 und Prüfauftrag in Anhang D.
- 18.12.2026: Cursor-Prüfung der Umsetzung 1+2 (`docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md`, „pushfähig: nein“): Nr. 32–35 angenommen und behoben, Tests ergänzt (Python 1.337 grün, vitest grün bis auf 5 Social-Tests mit fehlendem lokalem Paket).
- 18.12.2026: Prompt für die Cursor-Nachprüfung der Korrekturen 32–35 in Anhang D.
- 18.12.2026: Cursor-Nachprüfung (Bericht ergänzt, „pushfähig: nein“): 32–34 behoben bestätigt; Nr. 36 behoben, Nr. 37 angepasst behoben; Prompt für die zweite Nachprüfung in Anhang D. Python 1.340 Tests grün.
- 18.12.2026: Zweite Cursor-Nachprüfung „pushfähig: ja“; Nr. 38 behoben, Docstring `scrape` angepasst (Python 1.342 grün). Auftraggeber: „befund beheben, dann pushen“ – Schritt 1 + 2 auf den Hauptbranch.
- 18.12.2026: Schritt 3 gebaut (Stadtbüchereien-Spanne, JSON-LD-Regel, Umsetzungsnotiz D12 zur Speicherlogik), nicht gepusht; Prüfauftrag für Cursor in Anhang D.
- 18.12.2026: Cursor-Prüfung Schritt 3 „pushfähig: ja“, keine Befunde.
- 18.12.2026: Schritt 3 mit OK des Auftraggebers auf den Hauptbranch gepusht (Deploy erfolgreich).
- 18.12.2026: Schritt 4 gebaut (Kulturportal, D13), nicht gepusht; Abnahme wie Schritt 0 (12 Teaser, 0 mit Ende).
- 18.12.2026: Schritt 5 gebaut (VisitDüsseldorf zusammengefasst, Rausgegangen-Kopien im Lauf und beim Speichern, SQL 4.6; Umsetzungsnotizen D14–D18). Nebenbefund D15: VisitDüsseldorf hat am 18.12. das Seitenformat geändert (Attribut ohne Termine) – behoben auf dem Branch. Nicht gepusht; Prüfauftrag für Cursor (Schritt 4+5) in Anhang D.
- 18.12.2026: Cursor-Prüfung Schritt 4 + 5 „pushfähig: ja“, keine Befunde.
- 18.12.2026: Schritt 4 + 5 mit OK des Auftraggebers auf den Hauptbranch gepusht (Deploy erfolgreich). SQL 4.6 nach dem ersten Lauf.
- 21.12.2026: Schritt 6 umgesetzt (Claude, nicht gepusht): `/ausstellungen`, „ganztägig“, Wochenend-Tipps, Social-Filter, Admin-Schalter; Umsetzungsnotizen D19–D23 in Anhang D, SQL `database/ganztaegig_2026-12-21.sql`.
- 21.12.2026: Cursor-Prüfung Schritt 6 „pushfähig: nein“ (Nr. 41, 42); beide behoben, Nachprüfauftrag in Anhang D.
- 21.12.2026: Cursor-Nachprüfung Schritt 6 „pushfähig: ja“, keine neuen Befunde.
- 21.12.2026: SQL `ganztaegig_2026-12-21.sql` und `ausstellungen_visit_tageszeilen_2026-12-18.sql` ausgeführt (Kontrolle ok; 3 Bücherei-Ausstellungen, 92 Tageszeilen mit 301); Schritt 6 mit OK des Auftraggebers auf den Hauptbranch gepusht (Deploy 50776219719 ok). Live: `/ausstellungen` 200, Franz Marc „ganztägig · läuft bis 24.01.“, Sitemap-Eintrag, 301 der Tageszeilen. Offen: Schritt 7.
- 21.12.2026: Schritt 7 gebaut: `database/ausstellungen_aufraeumen_2026-12-21.sql` (104 Altzeilen → 301, Unterkategorie Schütte/Phillips; D24, D25); Cursor-Prüfung und Ausführung stehen aus.
- 21.12.2026: `ausstellungen_aufraeumen_2026-12-21.sql` vom Auftraggeber ausgeführt (Kontrolle 4× ok): 104 Weiterleitungen, Unterkategorie der vier Ausstellungen „ausstellungen“; live 301 geprüft (nach dem 10-Minuten-Zwischenspeicher). Cursor-Prüfung folgt nachträglich.
- 21.12.2026: Cursor-Prüfung Schritt 7 „pushfähig: nein“ (Nr. 43, 44); beide in der SQL-Datei behoben (Titelregel an Haus/Ort gebunden, Kontrolle vollständig), Nachprüfauftrag in Anhang D.
- 21.12.2026: Cursor-Nachprüfung Schritt 7 „pushfähig: ja“, Gesamtprüfung der Umsetzung (`docs/cursor-pruefung-ausstellungen-umsetzung-gesamt-2026-12-21.md`) „pushfähig: ja“; Nr. 45 (SQL-Hausregel) und Nr. 46 („läuft bis“ am Eröffnungstag) behoben, mit OK des Auftraggebers auf den Hauptbranch gepusht.
- 21.12.2026: D26 – Laufzeit im Unterkategorie-Prompt (`pipeline/unterkategorien.py`), Tests grün, nicht gepusht (mit dem nächsten Eintrag gepusht).
- 21.12.2026: D27 („ganztägig“ aus den Scrapern) und D28 (ISO-Uhrzeit) umgesetzt; mit D26 auf Auftrag des Auftraggebers auf den Hauptbranch gepusht.
- 21.12.2026: Cursor-Prüfung D27/D28 „pushfähig: ja“, Befunde 47 (ISO-Tag mit Zeitzone) und 48 (Doku „schreibt nie“) behoben.
- 21.12.2026: Selbstprüfung (Claude) und Cursor-Gesamtprüfung: Schritt 5 wirkt live nicht (Nr. 49), „ganztägig“ bei Konzertreihen (Nr. 50), D26-Hinweis zu breit (Nr. 51), dazu Nr. 52–55. Auftraggeber: „1-3 beheben“. D29–D32 umgesetzt, Plantext mit Vermerken nachgezogen, nicht gepusht; Prüfauftrag in Anhang D.
- 21.12.2026: Cursor-Prüfung D29–D32 „pushfähig: nein“ (Nr. 56: Anzeige ohne Unterkategorie); behoben, Nachprüfauftrag in Anhang D.
- 22.12.2026: Cursor-Nachprüfung D29–D32 „pushfähig: ja“ (Nr. 56 behoben, keine neuen Befunde; Meldungs-Mail bleibt bewusst wie in D30 beschrieben).
- 22.12.2026: D29–D32 und Nr. 47/48/56 mit OK des Auftraggebers auf den Hauptbranch gepusht (Deploy 51008785518 ok). Live: „Von Sternen zu Stars“ zeigt „Uhrzeit siehe Veranstalter“ statt „ganztägig“, `/ausstellungen` unverändert. Offen: Lauf 23.12. (Log „nachgeladen“), dann Tageszeilen-SQL erneut.
- 22.12.2026: Selbstprüfung vor dem Handstart des Scrapers (Nr. 57–60, echte Visit-Seiten geprüft); Nr. 59 als D33 umgesetzt (Auftraggeber: „punkt 3 direkt mit rein und auf live pushen“), Nr. 58/60 nach dem Lauf per SQL.
- 22.12.2026: Handstart des Scrapers (Run 51033055789) erfolgreich, Ergebnisse in Nr. 57; Aufräum-SQL `ausstellungen_visit_kopien_2026-12-22.sql` für Nr. 58/60 (nach der Tageszeilen-SQL auszuführen).
- 22.12.2026: Auftraggeber hat `ausstellungen_visit_tageszeilen_2026-12-18.sql` und `ausstellungen_visit_kopien_2026-12-22.sql` ausgeführt (alle Kontrollen ok, 21 Ausstellungen, 12 Einzeltermine bleiben). Live geprüft: Suche „Substantial Changes“ ein Treffer, alte Tagesadresse 301 auf die Ausstellung. Offen: Bestätigung durch den Lauf am 25.12. (Unterkategorie bleibt, keine neuen Tageszeilen).
