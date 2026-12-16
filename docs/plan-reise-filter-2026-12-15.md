# Plan: Reiseangebote erkennen und aussortieren

**Stand:** 15.12.2026 · **Status:** vom Auftraggeber beauftragt („dann den Filter bauen“, 15.12.2026, beide Stufen wie
vorgeschlagen) · Umsetzung lokal, vor dem Push Cursor-Prüfung (Anhang A) · **Bereich:** Scraper/Pipeline (Hauptsitzung)

---

## 1. Anlass

Über AllEvents.in standen Reisen eines Reiseanbieters für Studierende („Uniflucht“) als Events auf der Website,
z. B. „Christmas Special: Interlaken, Lauterbrunnen, Grindelwald, Chamonix & Geneva“ oder „New Year Special: Paris
Escape (1 Night Stay)“. Als Ort trägt AllEvents.in die Firmenadresse ein (Rochusstraße 44, 40479 Düsseldorf), die
Kategorie war „outdoor“ oder „stadtfuehrung“. Der Auftraggeber hat drei gemeldet; insgesamt waren es 18 (11 kommende,
7 vergangene). Alle 18 sind am 15.12.2026 ausgeblendet (`abgelehnt = true`, `redaktion_felder` um „abgelehnt“ ergänzt –
derselbe Weg wie im Admin; ein Löschen hätte der Scraper beim nächsten Lauf rückgängig gemacht).

Warum der Gebietsfilter (`pipeline/gebiet.py`) sie nicht abfing: Die Titel-Regeln (Regel 5) laufen nur, wenn die
Adresse keine PLZ im Gebiet hat, und die Städteliste kennt fast nur Städte der Region. Eine Aufzählung von Reisezielen
ohne Reisewort („Carnival Special: Como, Milan, Florence, Pisa & Venice“) erkennt keine Regel.

## 2. Ziel

Reiseangebote – Reisen, Ausflüge und Trips, die in Düsseldorf/Neuss/Ratingen nur beginnen oder gebucht werden –
kommen nicht mehr auf die Website. Events, die hier **stattfinden** und nur von Reisen handeln (Reise-Diashow im Savoy,
„Musikalische Reise nach Italien“, „London Symphony Orchestra in Düsseldorf“), bleiben.

## 3. Entscheidungen

| Nr. | Frage | Entscheidung |
|---|---|---|
| E1 | Wie, in zwei Stufen? | **Stufe 1:** feste Regel „Reiseangebot“ im Gebietsfilter (kostenlos, sofort, nachvollziehbar, wirkt vor dem Speichern). **Stufe 2:** Sicherheitsnetz in der KI-Kategorisierung für neue Anbieter und Formulierungen, die keine Regel kennt. |
| E2 | Regel Stufe 1 | Ein Event ist ein Reiseangebot, wenn (a) Titel oder Ort einen bekannten Reiseanbieter nennt (`REISE_ANBIETER`, zunächst „Uniflucht“), **oder** – nur wenn der Titel nicht selbst Düsseldorf/Neuss/Ratingen nennt – (b) der Titel **drei verschiedene** Reiseziele nennt (bis zur Cursor-Prüfung: zwei, siehe Historie) oder (c) **ein** Reiseziel **und** ein Reisemerkmal. Reiseziele: Städte, Länder und Regionen außerhalb der Region (`REISE_ZIELE`, deutsch und englisch, z. B. Paris, Salzburg, Interlaken, Venedig/Venice, Norwegen/Norway, Alpen/Alps). Reisemerkmale: Getaway, Escape (nicht „Escape Room/Game“), Day Trip, Trip to, Roadtrip, Weekend Trip, Adventure, Journey, Rundreise, Busreise, Städtereise, Tagesfahrt, Tagesausflug, Kurztrip, Wochenendtrip, Night Stay, „2 Nights/Nächte/Übernachtungen“, Datumsspanne wie „24–28 December“. **Bewusst nicht** das deutsche Wort „Reise“ allein und nicht „Tour“: „Musikalische Reise nach Italien“ und Konzert-Tourneen sind Events hier. |
| E3 | Wo gilt Stufe 1? | Nur für **Sammelquellen** (Tier 1: AllEvents.in, Meetup.com, PRINZ.de, Rausgegangen, Kulturportal, VisitDüsseldorf, Stagedates, Ticketmaster, Resident Advisor sowie die abgeschalteten Eventbrite, eventfinder.de, meinestadt.de, Bandsintown, Songkick). Häuser (Tier 2/3) verkaufen keine Reisen; so kann ein Theaterabend „Von Paris nach London“ nie herausfallen. Ohne `quelle_name` (andere Aufrufer von `grund_ausserhalb`) greift die Regel nicht. |
| E4 | Stufe 2 | Wie Stufe 1 nur für Sammelquellen (E3): bei Häusern wird nur ins Log geschrieben („Haus-Quelle – bleibt sichtbar“), damit sich Fehlurteile der KI beobachten lassen. Die Kategorisierung (`pipeline/categorizer.py`, Claude Haiku, ohnehin ein Aufruf je neuem Event) bekommt eine dritte Frage „REISE: ja/nein“ mit klarer Abgrenzung (hier stattfindend = nein). Bei „ja“ wird das Event ausgeblendet (`abgelehnt = true`), außer die Redaktion hat `abgelehnt` geschützt (`redaktion_felder`) – dann bleibt ihre Entscheidung. Kein Eintrag in `redaktion_felder`: es ist keine Redaktionsentscheidung, die Redaktion kann das Event im Admin wieder einblenden. |
| E5 | Sichtbarkeit | Jede Ausblendung steht im Job-Log: Stufe 1 in der Zeile „Gebietsfilter: … verworfen“ (je Quelle gezählt; Einzelheiten auf Debug-Ebene wie bisher), Stufe 2 als Warnzeile „Reiseangebot erkannt (KI) – ausgeblendet: …“. Im Admin finden sich die Events über den Filter „abgelehnt“. Eine eigene Kennzahl oder Mail gibt es nicht (bräuchte eine DB-Spalte). |
| E6 | Schalter | Notaus wie `VORSCHAU_NOTAUS`: GitHub-Variable `REISE_FILTER_AUS=1` schaltet Stufe 1 ab, `REISE_KI_AUS=1` Stufe 2 (die KI wird dann nicht gefragt). Standard: beide an. Beide Variablen in `scrape.yml` durchgereicht. |
| E7 | Kosten | Stufe 1 keine. Stufe 2: eine Zeile mehr Prompt und Antwort je Event (Haiku), bei bis zu 600 Events je Lauf vernachlässigbar. |

### Fragen an den Auftraggeber

Keine offen. (Ob eine Mail bei KI-Ausblendungen gewünscht ist, kann später entschieden werden – E5.)

## 4. Schritte

1. Stufe 1 in `pipeline/gebiet.py` (`reiseangebot()`, Aufruf am Ende von `grund_ausserhalb`), Tests in `tests/test_gebiet.py`.
2. Probelauf (nur lesend) gegen alle Events ab 01.11.2026: alle 18 Uniflucht-Reisen erkannt, jeder weitere Treffer einzeln geprüft.
3. Stufe 2 in `pipeline/categorizer.py`, Tests.
4. Schalter in `scrape.yml`, Doku (`CLAUDE.md` Aktueller Stand, `docs/handoff/scraper.md`).
5. Python-Tests komplett, Cursor-Prüfung (Anhang A), Befunde einarbeiten.
6. Push nur mit OK des Auftraggebers; Abnahme beim nächsten Scraper-Lauf.

## 5. Abnahme

1. Probelauf: 18 von 18 Uniflucht-Reisen erkannt, keine falschen Treffer (oder jeder begründet).
2. Python-Tests grün.
3. Nächster Scraper-Lauf: Job grün; Zeile „Gebietsfilter“ im Log nennt AllEvents.in mit den neu verworfenen Reisen
   (sofern AllEvents.in wieder welche listet); keine Warnzeile „Reiseangebot erkannt (KI)“ für ein Event, das hier stattfindet.

## 6. Risiken und Rückweg

- **Falsche Treffer Stufe 1:** durch E3 (nur Sammelquellen) und den Düsseldorf-Ausschluss klein; Probelauf zeigt sie.
  Rückweg: `REISE_FILTER_AUS=1` oder Liste anpassen.
- **Falsche Treffer Stufe 2:** die KI blendet ein echtes Event aus. Sichtbar im Log, rückgängig im Admin (Filter
  „abgelehnt“, wieder einblenden – das schützt das Feld dauerhaft). Rückweg: `REISE_KI_AUS=1`.
- **Neue Anbieter:** Stufe 2 fängt sie; wiederkehrende Anbieter kommen in `REISE_ANBIETER`.
- Stufe 2 sieht nur Titel, Ort, Datum und Preis (die Beschreibung kommt später) – Reisen ohne erkennbaren Titel rutschen
  durch und werden wie heute von Hand ausgeblendet.

## 7. Historie

- 15.12.2026: Anlass gemeldet, 18 Reisen ausgeblendet, Vorschlag (zwei Stufen) vom Auftraggeber beauftragt. Probelauf
  des Regel-Entwurfs gegen 11.171 Events ab 01.11.2026: 18/18 Uniflucht erkannt, ein weiterer Treffer – ebenfalls eine
  Reise („Christmas Under the Northern Lights: Finland to Norway Arctic Roadtrip“, Meetup.com, Treffpunkt Flughafen).
- 15.12.2026: **Umsetzung lokal** (nicht gepusht). Stufe 1: `reiseangebot()` in `pipeline/gebiet.py`, letzte Regel in
  `grund_ausserhalb` (Grund „Reiseangebot (…)“), Tests `tests/test_gebiet.py` (`ReiseangebotTest`: 14 echte und
  gebaute Reisen raus; 12 Fallen drin – „Musikalische Reise nach Italien“, „Escape Room: Mission Paris“, „London
  Symphony Orchestra in Düsseldorf“, Häuser mit zwei Zielen, Tournee mit Datumsspanne; ohne `quelle_name`; Notaus).
  Probelauf mit dem fertigen Modul gegen 11.171 Events ab 01.11.: 19 Treffer = 18 Uniflucht + Meetup-Roadtrip, kein
  falscher; keiner davon wäre schon durch eine andere Regel gefallen. Den Roadtrip (vergangen, noch sichtbar) ebenfalls
  ausgeblendet → 19 Reisen von Hand ausgeblendet. Stufe 2: Frage 3 „REISE: ja/nein“ im Prompt der Kategorisierung
  (`max_tokens` 60 → 80), Rückgabe jetzt vier Werte, Ausblenden nur bei Sammelquellen und ohne Redaktionsschutz;
  Tests `tests/test_reise_filter_ki.py`, zwei Attrappen in `tests/test_lauf_2026_11_25_fixes.py` auf vier Werte
  umgestellt. Lokal nicht live gegen Claude geprüft (kein Schlüssel in `.env`) → Abnahme 3 beim ersten Lauf: die
  Warnzeilen „Reiseangebot erkannt (KI)“ einzeln ansehen. Schalter in `scrape.yml` und `quelle-testen.yml`.
- 15.12.2026: **Cursor-Prüfung** (`docs/cursor-pruefung-reise-filter-2026-12-15.md`): „pushfähig: nein“, ein Befund mittel,
  zwei niedrig – alle eingearbeitet. (1, mittel) KI-Antwort zu eng gelesen („REISE: Ja.“, „JA!“, „reise: ja“, führendes
  Leerzeichen) → Zeilen werden jetzt robust gelesen (Schlüssel ohne Groß-/Kleinschreibung und Markdown-Sternchen, erstes
  Wort ohne Satzzeichen, `_ist_ja()`), gilt auch für KATEGORIE und WIEDERKEHREND; Tests für sechs Ja- und vier
  Nein-Schreibweisen. (2, niedrig) Zwei Reiseziele ohne Merkmal hätten „Berlin meets Hamburg: Indie Night“ getroffen →
  **E2 geändert: drei Ziele** (die Uniflucht-Routen nennen drei bis fünf); Tests ergänzt. Probelauf danach unverändert
  19/19, kein falscher Treffer; ohne den Anbieternamen erkennt Stufe 1 noch 13 der 18 Uniflucht-Titel – die fünf mit nur
  zwei Zielen („Colmar & Strasbourg“) fängt bei einem neuen Anbieter Stufe 2. (3, niedrig) Kopf der Datei von
  `python -m pipeline.gebiet --sql` nennt jetzt auch die Reiseangebote. Python-Tests 1.166/1.166.

---

## Anhang A – Prüfauftrag für Cursor (Plan und Umsetzung)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) den Plan docs/plan-reise-filter-2026-12-15.md und seine
lokale Umsetzung (nicht gepusht; jeder Push auf den Hauptbranch ist ein Live-Deploy – also nicht pushen). Grundlage
außerdem CLAUDE.md. Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile).

Geänderte Dateien: pipeline/gebiet.py (REISE_QUELLEN, REISE_ANBIETER, REISE_ZIELE, _REISE_MERKMAL, reiseangebot(),
Aufruf am Ende von grund_ausserhalb), pipeline/categorizer.py (Frage „REISE“, vier Rückgabewerte, Ausblenden in
kategorisieren), tests/test_gebiet.py (ReiseangebotTest), tests/test_reise_filter_ki.py,
tests/test_lauf_2026_11_25_fixes.py, .github/workflows/scrape.yml und quelle-testen.yml (Schalter), docs/handoff/scraper.md.

Prüfe:
1. Stufe 1 (E2/E3): Fängt die Regel Reiseangebote zuverlässig, ohne Events zu treffen, die hier stattfinden? Suche
   gezielt nach Fallen: englische Wörter in REISE_ZIELE, die auch Namen oder normale Wörter sind (Como, Rom, Basel,
   Bremen, Paris, London, Berlin als Bandname …), Reisemerkmale in Event-Titeln („Adventure“ bei Kinder-Events,
   „Journey“-Tribute-Band, „Escape“ ohne Room, Datumsspannen bei Festivals), Titel mit Düsseldorf. Ist die Beschränkung
   auf REISE_QUELLEN vollständig (alle Tier-1-Namen aus scraper/tier1/*.py QUELLE_NAME, StartupDorf in Tier 3?) und
   richtig? Welche anderen Aufrufer von grund_ausserhalb gibt es (pipeline/vorschlaege.py, quellen_nachziehen.py,
   adressen_ergaenzen.py, scraper/orte/…, tier1/stagedates.py, ticketmaster.py, tier2/rheinisches_landestheater.py) und
   ändert sich dort etwas ungewollt? Was macht python -m pipeline.gebiet --sql jetzt mit Reiseangeboten?
2. Stufe 2 (E4): Ist der Prompt eindeutig (Abgrenzung Reise vs. hier stattfindend, Stadtführungen)? Wird die Antwort
   robust gelesen (Groß-/Kleinschreibung, „REISE: Ja.“, fehlende Zeile)? Greift der Redaktionsschutz und die
   Beschränkung auf Sammelquellen? Bleiben alle anderen Wege von kategorisieren() unverändert (Fehler → status fehler,
   Feldschutz Kategorie, ist_wiederkehrend)? Gibt es weitere Aufrufer von _event_kategorisieren_und_beschreiben, die
   noch drei Werte erwarten (auch in .github/, tools/, scripts)?
3. Schalter (E6): Wirken REISE_FILTER_AUS und REISE_KI_AUS wie beschrieben, auch in quelle-testen.yml?
4. Tests: ausreichend? Was fehlt?
5. Widersprüche zwischen Plan und Code, offene Fragen.

Führe die Python-Tests aus: .venv\Scripts\python.exe -m unittest discover -s tests
Schreibe den Bericht nach docs/cursor-pruefung-reise-filter-2026-12-15.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „pushfähig: ja/nein“ – „ja“ nur, wenn kein Befund mit
Schwere hoch oder mittel offen ist.
```

---

## Anhang B – Nachprüfung für Cursor

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) nach, ob die Befunde deiner Prüfung
docs/cursor-pruefung-reise-filter-2026-12-15.md richtig eingearbeitet sind (Plan docs/plan-reise-filter-2026-12-15.md,
Historie, Eintrag „Cursor-Prüfung“). Nicht pushen, nichts ändern außer deinem Bericht.

1. Befund 1: pipeline/categorizer.py – Zeilen-Schleife und _ist_ja(). Werden alle Schreibweisen aus deinem Bericht und
   „**REISE: ja**“ erkannt, „REISE: nein, …“, „REISE:“ und „jain“ nicht? Hat sich das Lesen von KATEGORIE und
   WIEDERKEHREND unbeabsichtigt geändert (z. B. „KATEGORIE: Kultur.“, unbekannte Kategorie, Zeilen ohne Doppelpunkt)?
2. Befund 2: pipeline/gebiet.py reiseangebot() – drei Ziele statt zwei; Plan E2 angepasst und in der Historie
   begründet? Tests in tests/test_gebiet.py.
3. Befund 3: Kopf von sql_erzeugen.
4. Neue Probleme durch die Änderungen?

Python-Tests: .venv\Scripts\python.exe -m unittest discover -s tests
Bericht nach docs/cursor-nachpruefung-reise-filter-2026-12-15.md, am Ende „pushfähig: ja/nein“.
```
