# Plan: Befunde der Search-Console-Analyse umsetzen

**Stand:** 29.12.2026, Entwurf zur Freigabe
**Grundlage:** `docs/analyse-search-console-2026-12-23.md` (Befunde 1–9)
**Sitzung/Branch:** Reihen-JSON-LD-Fork, `claude/reihen-jsonld`. Der Scraper-Schritt liegt im Scraper-Fork (siehe 3).

## 1. Anlass

Die Analyse vom 23.12. hat neun Befunde ergeben. Drei sind schon erledigt oder liegen beim Auftraggeber, einer gehört in einen
laufenden Plan. Dieser Plan ordnet alle neun zu und beschreibt die übrigen als einzeln abnehmbare Schritte. Jeder Schritt
geht vor dem Push in eine Cursor-Prüfung und wird einzeln deployt.

## 2. Zuordnung der neun Befunde

| # | Befund (Kurzform) | Wo | Stand |
|---|---|---|---|
| 1 | Google findet Events zu spät, 46 % der Event-Impressionen nach dem Termin | Hauptteil: Plan Crawl-Geschwindigkeit (Sitemap-Fork). Hier: Schritte 4 und 5 (interne Links) | laufend |
| 2 | Filter-Adressen im Index trotz `noindex` | Auftraggeber, Entfernen-Tool | **erledigt 29.12.** (`entdecken?`, `stadtteile?`) |
| 3 | Weicher Trennstrich (U+00AD) in 57 Schauspielhaus-Titeln | Scraper-Fork, Schritt 1 | offen |
| 4 | Seitentitel ohne Datum oder Stadt | dieser Plan, Schritt 2 | offen |
| 5 | Viele Einzeltermine konkurrieren (Nachtwächter u. a.) | dieser Plan, Schritt 6 (+ Magazin-Fork für Saisonartikel) | offen |
| 6 | „Veranstaltungen heute Düsseldorf“ auf Position 60–70 | dieser Plan, Schritt 3 | offen |
| 7 | Fremder Ranking-Tracker verzerrt die Zahlen | Auftraggeber: gespeicherter Filter in der Search Console | offen (2 Minuten) |
| 8 | Reihen-JSON-LD „startDate/location fehlt“ | erledigt (ff0b4bc). Rest: „name fehlt“ auf 2 Seiten, siehe Schritt 0 | Validierung offen |
| 9 | Sehr große HTML-Seiten (`/ausblick` 1,35 MB) | dieser Plan, Schritt 7 | offen |

Dazu Schritt 8: die Analyse am 10.01.2027 wiederholen und an diesem Plan messen.

## 3. Entscheidungen

Die Entscheidungen E1–E9 sind Vorschläge. Was der Auftraggeber anders entscheidet, wird hier eingetragen. Offene Punkte stehen als F1–F6 in Abschnitt 4.

**E1 – Ein Schritt, ein Deploy.** Jeder Schritt ist für sich nützlich und wird für sich geprüft und deployt. Titeländerungen
auf tausenden Seiten sollen nicht mit anderen Änderungen zusammenfallen, damit Effekte in der Search Console zuzuordnen sind.

**E2 – Titel-Vorlagen statt Einzelpflege.** Die Titel kommen weiter aus Code-Vorlagen (`generateMetadata` je Seitentyp,
Rahmen `template: "%s · dies.das.düsseldorf"` in `web/app/layout.tsx`). Es gibt keine Admin-Felder für Titel.

**E3 – Eventtitel (Vorschlag, F1):** `<Titel> · <Tag>.<Monat>. · <Ort>`. Beispiel: `Bulle Wintermarkt · 4.12. · Bulle Bistro`.
Dahinter steht wie bisher die Marke aus dem Rahmen.
- Kein „Düsseldorf“ (F1, Auftraggeber 29.12.). Ob Neuss oder Ratingen ergänzt wird, ist noch offen (siehe F1b).
- Mehrtägige Events: `4.12.–11.4.`
- Länge: Ist der fertige Titel ohne Marke länger als 60 Zeichen, fällt zuerst der Ort weg, dann wird der Eventtitel gekürzt.
- Der Titel wird nicht erfunden, nur zusammengesetzt (Datenregel „nie aus dem Titel erfunden“ bleibt).

**E4 – Versalien (Vorschlag, F2):** Steht ein Eventtitel komplett in Großbuchstaben und hat er mehr als vier Buchstaben, bekommt
nur `<title>` (nicht H1, nicht die Datenbank) eine Schreibweise mit großen Anfangsbuchstaben. Beispiel: „BULLE
WINTERMARKT“ → „Bulle Wintermarkt“.
- Abkürzungen bis drei Buchstaben bleiben groß („DJ“, „K20“, „DEG“).
- Gemischte Titel („STEREOPHONIC – Live“) bleiben unverändert.
- Ein Test sichert typische Fälle ab.

**E5 – Lokale und Orte: kein „Düsseldorf“ im Titel (F1, Auftraggeber 29.12.).** Die Namen der Lokale sind bewusst
vereinheitlicht: Zusätze wie „Restaurant“ oder „Düsseldorf“ wurden entfernt. Sie kommen auch nicht über den Seitentitel
zurück. „düsseldorf“ steht ohnehin im Markenanhang „· dies.das.düsseldorf“. Restaurants, Cafés, Kneipen, Clubs und
Orte bleiben unverändert. Mögliche Verbesserungen bei diesen Seiten liegen in der Beschreibung (`description`), nicht im
Titel; sie werden hier nicht umgesetzt.

**E6 – `/heute` (Vorschlag, F3):**
- Titel `Veranstaltungen heute in Düsseldorf – Mi., 23.12.`
- H1 `Heute in Düsseldorf`, darunter der vorhandene Tages-Satz, erweitert um die Anzahl und zwei, drei Höhepunkte.
- `metadata` wird dafür zu `generateMetadata` mit dem Tag aus dem Event-Pool, wie bei `/tag/[datum]`, ohne
  `new Date()` beim Rendern.
- `/morgen` und `/wochenende` bekommen dasselbe Muster.
- Die Startseite bleibt die Markenseite mit unverändertem Titel.

**E7 – Vergangene Eventseiten führen weiter.** Der Hinweis „Dieses Event hat bereits stattgefunden“
(`web/components/abgelaufen-hinweis.tsx`) verlinkt heute nur `/entdecken`. Künftig nennt er in dieser Reihenfolge, was es gibt:
1. den nächsten Termin derselben Reihe,
2. den nächsten Termin am selben Ort,
3. sonst `/entdecken`.

Die Daten liegen auf der Seite schon vor (Reihe, Nachbarn). Es entsteht keine zusätzliche Datenbankabfrage, wenn es sich vermeiden lässt.

**E8 – Sammelseiten für wiederkehrende Formate (Vorschlag, F4):** Variante A sind Themenabschnitte auf vorhandenen
Kategorieseiten. Beispiel `/kategorie/stadtfuehrung`: kurzer Text je Format (Nachtwächter-, Krimi-, Kulinarik-, Brauhaus-
Touren) mit den kommenden Terminen. Es entstehen keine neuen Adressen, und die Seite gewinnt Inhalt. Variante B
(Magazin-Evergreen je Format) wird nur genutzt, wenn A nach dem 10.01. nicht wirkt.

**E9 – `/ausblick` verschlanken (F5).** Zuerst messen, was die 1,35 MB ausmacht (sichtbares HTML vs. Datenblock).
Dann den Datenblock je Eintrag auf das Nötige kürzen. Spätere Monate werden nur dann erst beim Aufklappen geladen,
wenn das Kürzen nicht reicht. Das sichtbare Ergebnis bleibt gleich.

## 4. Fragen an den Auftraggeber

- **F1:** ~~Eventtitel mit Stadt~~ → **beantwortet 29.12.:** kein „Düsseldorf“ in Event- oder Lokal-Titeln. Offen bleibt nur
  F1b: Event-Seitentitel mit Datum und Ort (`Titel · 4.12. · Bulle Bistro`), ja oder nein?
- **F2:** Versalien nach E4 nur im Seitentitel umwandeln – einverstanden?
- **F3:** `/heute` mit Wochentag und Datum im Titel (ändert sich täglich) – einverstanden? Gilt das auch für `/morgen` und `/wochenende`?
- **F4:** Sammelseiten nach E8 Variante A (Themenabschnitte auf Kategorieseiten) – einverstanden? Welche Formate zuerst?
  Vorschlag: Nachtwächter, Krimi-Touren, Kulinarik-/Brauhaus-Touren, Afterwork.
- **F5:** `/ausblick` (Schritt 7) in diesem Plan, oder an den Fork geben, der den Ausblick gebaut hat?
- **F6:** Saisonartikel unter fester Adresse (z. B. `silvester-in-duesseldorf` statt `…-2026`): an den Magazin-Fork geben?

## 5. Schritte

### Schritt 0 – Ohne Code (Auftraggeber)

1. Search Console → Ereignisse → „Feld name fehlt“: die zwei Beispieladressen per „URL prüfen“ → „Live-URL testen“
   ansehen. Wenn live gültig: „Fehlerbehebung überprüfen“ starten. Wahrscheinliche Ursache: Abruf am 23.12. zwischen
   09:24 und 12:00 UTC, als `superEvent` ein reiner `@id`-Verweis war. Wenn live **nicht** gültig: beide Adressen an diese
   Sitzung geben.
2. Leistungsbericht: Filter „Suchanfrage enthält nicht: gedenk“ und „… düdodenk“ setzen. Die Ansicht als Lesezeichen
   speichern, denn die Search Console merkt sich Filter nur in der Adresse.

**Abnahme:** Validierung „name fehlt“ läuft oder ist bestanden. Die Lesezeichen-Ansicht zeigt die Zahlen ohne Tracker.

### Schritt 1 – Unsichtbare Zeichen in Titeln (Scraper-Fork)

- **Zentrale Bereinigung:** U+00AD (weicher Trennstrich), U+200B (Nullbreite-Leerzeichen) und U+FEFF aus `titel` und
  `beschreibung` entfernen. Das geschieht zentral vor dem Speichern, nicht nur im Schauspielhaus-Scraper, damit künftige
  Quellen mit abgedeckt sind. Die genaue Stelle legt der Scraper-Fork fest; in Frage kommen die gemeinsame
  Normalisierung und `database/client.py`.
- **Dublettenvergleich:** `pipeline/deduplication.py: titel_norm` zerlegt „nein\u00adhorn“ heute in „nein horn“. Das
  Zeichen muss vor dem Vergleich entfernt werden. Test: „Das NEIN\u00adhorn“ und „Das NEINhorn“ ergeben denselben
  Schlüssel. In `pipeline/reihen_zuordnen.py:49` ist das schon gelöst und kann als Muster dienen.
- **Bestand:** `database/titel_unsichtbare_zeichen_2026-12-xx.sql` (wiederholbar, mit Kontrollblock). Es entfernt die
  Zeichen aus `events.titel`. Slugs bleiben unverändert, die Adressen ändern sich also nicht.
- **Prüfen:** Entstehen nach der Bereinigung Dubletten (Schauspielhaus + Rausgegangen am selben Tag)? Dann den
  Dubletten-Nachlauf einmal laufen lassen, wie im Scraper-Fork üblich.

**Abnahme:** Kein kommendes Event enthält U+00AD (Abfrage aus der Analyse). Der Seitentitel `/reihe/das-neinhorn-…`
enthält das Zeichen nicht mehr. Die Python-Tests sind grün.

### Schritt 2 – Titel-Vorlagen (Befund 4)

- **Eventseiten** (`web/app/event/[kategorie]/[slug]/page.tsx`, `generateMetadata`): Titel nach E3 und E4. Die
  Bausteine kommen als reine Funktion in `web/lib/` (z. B. `seitenTitelEvent(e)`) mit Tests: kurz/lang, mehrtägig,
  Neuss/Ratingen, Versalien, Abkürzungen, `ende_offen`, abgesagt („Abgesagt: …“ vorn, F1).
- **Lokale:** keine Änderung (E5).
- **H1 der Filterseiten:** Guides-Stadtteilseiten (`/guides/clubs/stadtteil/altstadt` → H1 „Clubs in der Altstadt“,
  heute nur „Clubs“). Nur die H1 ändert sich, nicht die Gestaltung.
- **Nicht ändern:** Open-Graph- und Social-Titel. Sie bleiben beim kurzen Titel, weil Social-Folien eigene Texte haben.

**Abnahme:**
- vitest grün.
- Stichprobe von 20 Seiten je Typ live: Titel nach Vorlage, höchstens etwa 60 Zeichen ohne Marke, kein doppeltes „Düsseldorf“.
- Nach 14 Tagen: CTR der Eventseiten auf Position 1–10 im Vergleich zu den 28 Tagen vor dem Deploy (ohne Tracker-Anfragen).

### Schritt 3 – `/heute`, `/morgen`, `/wochenende` (Befund 6)

- Titel und H1 nach E6. Der Tages-Satz (`Tagesplaner`) wird erweitert um Anzahl, Höhepunkte (vorhandene Bekanntheit/Score)
  und den Hinweis auf „heute Abend“ und „kostenlos“ (Sprungmarken auf vorhandene Filter, keine neuen Adressen).
- `generateMetadata` liest den Tag aus dem gecachten Pool. Zu prüfen ist das Zusammenspiel mit `cacheComponents` und dem
  Revalidierungstakt: Der Titel darf nach Mitternacht höchstens so lange alt sein wie die Liste selbst.

**Abnahme:** Live zeigt der Titel den richtigen Wochentag (Test kurz nach Mitternacht). Die Liste ist unverändert.
Nach 4 Wochen: Position der Anfragen „heute / veranstaltung heute / was ist los“ (Basis: Ø-Position 42).

### Schritt 4 – Vergangene Eventseiten führen weiter (Befund 1, Teil)

- Umsetzung nach E7 in `AbgelaufenHinweis`: Ziel und Text kommen aus der Eventseite, etwa „Nächster Termin: Sa., 16.1.“
  oder „Demnächst im zakk: …“.
- Gilt bis zum `noindex` nach 30 Tagen (unverändert).

**Abnahme:** Drei Fälle live: Reihe mit nächstem Termin, Ort mit nächstem Termin, keins von beiden. Tests für die Auswahl.

### Schritt 5 – Interne Links auf kommende Events (Befund 1, Teil)

- Auf Guide-Detailseiten (Restaurants & Cafés, Kneipen & Bars, Clubs) mit zugeordnetem Ort gibt es einen Block
  „Demnächst hier“ mit bis zu drei kommenden Events. Nur wenn es welche gibt, sonst kein leerer Block.
- **Vorher prüfen:** Wie viele Guide-Lokale haben überhaupt kommende Events (Zuordnung Ort ↔ Lokal)? Unter etwa 20
  lohnt der Schritt nicht. Er entfällt dann und wird in der Historie vermerkt.

**Abnahme:** Stichprobe live. Die Seiten bleiben schnell (TTFB wie vorher).

### Schritt 6 – Sammelabschnitte für wiederkehrende Formate (Befund 5)

- Nach E8/F4 auf `/kategorie/stadtfuehrung`: je Format ein Abschnitt mit Überschrift („Nachtwächterführung in
  Düsseldorf“), zwei, drei Sätzen eigener Text (redaktionell, nicht KI-erfunden, Fakten aus den Terminen) und den
  kommenden Terminen. Die Formate werden über Titel- und Reihenmuster erkannt. Die Liste der Formate steht als Konstante im Code.
- Die Eventseiten eines Formats verlinken zurück auf den Abschnitt (Anker).
- **Saisonartikel unter fester Adresse:** Das gehört zum Magazin-Fork (F6). Hier steht nur der Hinweis.

**Abnahme:** Abschnitte live, interne Links vorhanden. Nach 4 Wochen: Position für „nachtwächter… düsseldorf“
(Basis: 25–60, bis zu 21 Seiten) und Zahl der Seiten, die Google je Anfrage probiert.

### Schritt 7 – `/ausblick` verschlanken (Befund 9)

- Messung: Anteil von sichtbarem HTML und Datenblock, und welche Felder je Eintrag mitkommen.
- Datenblock kürzen nach E9. Die sichtbare Seite bleibt gleich (Abnahme mit Screenshot vorher/nachher).
- Danach die Startseite (460 KB) und `/heute` (310 KB) mit derselben Messung prüfen, nur bei klarem Gewinn mit umsetzen.

**Abnahme:** `/ausblick` unter 500 KB HTML (ungezippt). Filter und Highlights funktionieren unverändert. vitest grün.

### Schritt 8 – Wiederholung am 10.01.2027

Dieselbe Auswertung wie am 23.12.:
- Seitentypen,
- Abstand zum Termin,
- URL-Prüfung je Teil-Sitemap (feste Stichprobe),
- Tracker herausgerechnet.

Das Ergebnis kommt als Nachtrag in `docs/analyse-search-console-2026-12-23.md`. Die Skripte werden dafür als lesendes
Werkzeug in `tools/` übernommen (Erweiterung von `tools/statistik.py`, z. B. Befehl `gsc-analyse`). Das ist mit dem
Sitemap-Fork abzustimmen, dem `tools/statistik.py` gehört.

## 6. Reihenfolge und Abhängigkeiten

1. **Schritt 0** sofort (Auftraggeber).
2. **Schritt 1** (Scraper-Fork) parallel, unabhängig.
3. **Schritt 2** zuerst im Code: größter Hebel, wenig Risiko.
4. **Schritt 3**, danach **4**.
5. **Schritt 6** nach Freigabe von F4.
6. **Schritt 5** nur nach der Zählung.
7. **Schritt 7** nach F5.
8. **Schritt 8** am 10.01.2027, unabhängig vom Stand.

Schritt 2 sollte nicht in denselben Tagen live gehen wie große Änderungen aus dem Plan Crawl-Geschwindigkeit, damit Effekte zuzuordnen sind (E1).

## 7. Risiken

- **Titeländerungen:** Google schreibt Titel teils selbst um. Kurzfristig können Positionen schwanken. Gegenmittel:
  Messung nach 14 Tagen. Rückweg: alte Vorlage per Schalter `TITEL_VORLAGE_NEU` in `web/lib/schalter.ts`.
- **Datum im Titel von `/heute`:** Ein veralteter Titel nach Mitternacht wirkt unseriös. Deshalb der Test in Schritt 3.
- **Sammelabschnitte:** Eigener Text ist Redaktionsarbeit. Ohne Text bringt der Abschnitt wenig. Der Umfang je Format
  ist klein zu halten (2–3 Sätze).
- **Bestandskorrektur der Titel (Schritt 1):** Kann Dubletten sichtbar machen. Deshalb der Nachlauf.

## 8. Historie

- 29.12.2026: Entwurf auf Grundlage der Analyse vom 23.12. Befund 2 durch den Auftraggeber erledigt (Entfernen-Anträge
  `entdecken?`, `stadtteile?`; `/?` bewusst nicht, weil es die ganze Website entfernt hätte).
- 29.12.2026: F1 beantwortet: kein „Düsseldorf“ in Titeln. E5 auf „unverändert“ gesetzt, E3 ohne Stadt. Rückfragen zu F2–F6 offen.

## Anhang A – Prüfauftrag für Cursor (Plan)

```
Prüfe im Repo YannickFetsch89/dda den Plan docs/plan-search-console-befunde-2026-12-29.md (Branch claude/reihen-jsonld)
gegen die Analyse docs/analyse-search-console-2026-12-23.md und den Code. Antworte auf Deutsch, Befunde nach Schwere
(hoch/mittel/niedrig), am Ende „freigabefähig: ja/nein“.

Prüffragen:
1. Sind alle neun Befunde der Analyse zugeordnet, und stimmt die Zuordnung (erledigt / Auftraggeber / anderer Fork /
   dieser Plan)? Fehlt ein Befund oder eine Abhängigkeit zum Plan Crawl-Geschwindigkeit
   (docs/plan-crawl-geschwindigkeit-2026-12-21.md)?
2. Stimmen die genannten Code-Stellen (web/app/layout.tsx Titel-Rahmen, event/[kategorie]/[slug]/page.tsx
   generateMetadata, guides/*/[slug]/page.tsx Titel, web/app/heute/page.tsx statisches metadata,
   web/components/abgelaufen-hinweis.tsx, pipeline/deduplication.py titel_norm, pipeline/reihen_zuordnen.py:49)?
3. E3/E4: Gibt es Fälle, in denen der neue Eventtitel falsch oder irreführend wird (abgesagte Events, mehrtägige
   Ausstellungen mit ende_offen, Online-Events, Titel, die Ort oder Datum schon enthalten – anzeigeTitel entfernt
   Ortsanhänge bereits)? Ist die Versalien-Regel robust (Abkürzungen, Bandnamen wie „AC/DC“, „K.I.Z“)?
4. E6/Schritt 3: Ist generateMetadata mit dem Tag aus eventPoolLaden unter cacheComponents korrekt, oder kann der Titel
   nach Mitternacht länger veraltet sein als die Liste?
5. Schritt 1: Ist die zentrale Bereinigung vor dem Speichern die richtige Stelle, und reicht die Bestands-SQL, ohne
   Slugs zu ändern? Entstehen neue Dubletten, und fängt der Nachlauf sie?
6. Fehlen Abnahmekriterien oder Risiken, insbesondere ein Rückweg je Schritt?
```
