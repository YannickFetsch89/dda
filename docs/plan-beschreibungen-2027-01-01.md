# Plan: Event-Beschreibungen verbessern (01.01.2027)

Bereich Scraper. Auftrag des Auftraggebers über die Highlights-Sitzung (01.01.2027):

> „dann lass uns die beschreibungen verbessern … außerdem: auch die Events in der vorschau/ausblick also im späteren
> verlauf des jahres, sollen direkt texte erhalten, sobald wir sie in unsere datenbank aufnehmen. sonst stehen sie teils
> monate ohne text, das ist erstens nicht schön für den nutzer und zweitens schlecht für seo“
>
> „ich möchte, dass in jedem Text einige Schlagwörter per fettschrift hervorgehoben werden, um die leserlichkeit zu
> erhöhen.“
>
> Ergänzung 01.01.2027: „ich will außerdem auch auf der Startseite des Admins (Cockpit) eine kachel in der übersicbt
> haben, wie viele events ohne beschreibung sind“

Status: **F1–F3 entschieden (01.01.2027), Plan geht in die Cursor-Prüfung; danach Freigabe.** Gebaut wird erst danach, Schritt für Schritt, mit Cursor-Prüfung vor dem
Livegang. Regel bleibt: nie aus dem Titel erfinden (CLAUDE.md), nur Inhalte aus der Quelle, eigener Wortlaut.

---

## 1. Befunde (Live-DB 01.01.2027, nur lesend, sichtbare Termine ab heute)

5.161 Termine, **2.118 ohne Beschreibung (41 %)**; dazu 308 mit weniger als 80 Zeichen.

| Bereich | Termine | ohne Text | davon schon einmal gesucht |
|---|---:|---:|---:|
| nächste 60 Tage | 2.976 | 935 | 858 |
| danach (Ausblick) | 2.185 | 1.183 | 100 |

Ich habe die Ursachen selbst nachgeprüft, auch mit sechs Probeläufen an echten Seiten (nichts geschrieben). Es sind
sieben, nicht eine:

**U1 – duesseldorf.de steht auf unserer Sperrliste, obwohl robots.txt es erlaubt.** `GESPERRT` in
`pipeline/beschreibung_quellen.py` enthält `duesseldorf.de` (Stand von früher). Die robots.txt sperrt heute nur
Adressen mit `?tx_…`/`?cHash…` und `/typo3/`. Folge: **Stadtbüchereien 322 von 323 Terminen ohne Text**, Bürgerhäuser
63 von 63 (zusammen 356 „gesucht, nichts gefunden“). Probe „Bastelnachmittag in Flingern“: Seite lesbar, Text
freigegeben.

**U2 – Die Prüfung auf wörtliche Übernahme wirft gute Texte wegen Namenslisten weg.** Höchstens 7 Wörter am Stück
dürfen aus der Quelle stammen; Besetzungslisten („mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike
Linke …“) sind länger. Probe Theater an der Kö „Schuhe Taschen Männer“ und Schauspielhaus „Der Komiker“: Text passt,
Belege 5/5, aber verworfen (9 Wörter am Stück, nach der einen Nachbesserung). Betrifft vor allem Theater an der Kö,
Schauspielhaus, Luegallee, Landestheater Neuss.

**U3 – Seiten mit dem Text des Vorjahres.** VisitDüsseldorf „Mineralientage“: Die Seite beschreibt dieselbe jährliche
Messe, nennt aber noch die Tage 2026 → die KI sagt „passt nicht“. Betrifft jährliche Messen, Märkte, Feste.

**U4 – Häuser ohne eigene Seite je Stück.** Savoy (145 Termine, alle ohne Text), KaBARett FLiN (134), Bürgerhäuser
(63) und Teile von Schauspielhaus und Tonhalle verweisen nur auf Spielplan oder Startseite. Daraus wird bewusst kein
Text geschrieben (Sammelseite). Zusammen 309 Stücke.

**U5 – Einmal gesucht heißt für immer gesucht.** `beschreibung_gesucht_am` wird gesetzt und nie zurückgesetzt. Seiten,
die später Text bekommen (Vorjahrestext ersetzt, Stück neu angelegt), werden nie wieder gelesen. Ebenso alle
Fehlschläge aus U1 und U2.

**U6 – Das 60-Tage-Fenster.** Rausgegangen-Events und Veranstalter-Events werden nur in den nächsten 60 Tagen
beschrieben. Danach kommen je Lauf höchstens 100 Fern-Events dran, und zwar nur mit Rang 1–2. Der Scraper läuft nur
jeden 3. Tag. Folge: 1.183 Ausblick-Termine ohne Text. Kom(m)ödchen (107 ohne) und Kunstsammlung (79 ohne) sind
lesbar, es fehlt nur die Zeit (Probe: beide freigegeben). Die 308 sehr kurzen Texte sind meist Untertitel aus dem
Scraper (Oper 93, Tonhalle 76, d-live 71, z. B. „Tanz im Zwischenraum“) und liegen ebenfalls fast alle jenseits von
60 Tagen.

**U7 – Reihen werden nur innerhalb derselben Quelle ergänzt.** 411 Termine ohne Text haben einen Geschwistertermin
(gleicher Titel, gleicher Ort, gleiche Reihe) mit Text, oft aus einer anderen Quelle. Der Text wird bisher nur
innerhalb eines Stücks derselben Quelle übertragen.

Kleinigkeit: Theater an der Kö hat das Datum im Pfad (`…/elternabend/13-05-2027_20-00`). Jeder Termin wird deshalb
einzeln gelesen und geschrieben statt einmal je Stück (136 Termine).

**Fettschrift:** Die Website zeigt `**…**` bei Events bisher nicht an (`BeschreibungText` mit `fett` nur bei den
Weihnachtsmärkten). Die Klartext-Stellen der Website entfernen `**` schon: `kurzBeschreibung` (Meta-Description,
Karten, Social-Auswahl) und JSON-LD über `kurzBeschreibung`. Offen sind noch: Suche (`sucheTrifft`), Symbolbild-Wahl,
Sprachprüfung (`ableitungen.ts`) und die KI-Eingaben in Python (Magazin, Bekanntheit, Unterkategorien). Dort stören
die Sternchen nicht ernsthaft, sie werden der Sauberkeit halber trotzdem entfernt. Einen Newsletter mit Eventtexten
gibt es nicht. Die App ist eine Hülle um die Website und übernimmt deren Anzeige.

---

## 2. Entscheidungen (Vorschlag, E = ich entscheide so, wenn nichts dagegen spricht)

- **E1 – duesseldorf.de von der Sperrliste nehmen** (Lesen und Websuche). Die robots.txt wird weiter je Adresse geprüft;
  was `?tx_`/`?cHash` trägt, bleibt damit gesperrt. Vorher prüfe ich die Bürgerhäuser-Adressen: Das sind Listenseiten,
  sie bleiben Sammelseite (U4).
- **E2 – Namen zählen nicht als Übernahme.** Wortfolgen, deren Wörter in der Quelle großgeschrieben sind (Namen,
  Werktitel), werden bei der 7-Wörter-Grenze nicht mitgezählt. Der Prompt erlaubt Namen schon wörtlich. Ein zweiter
  Nachbesserungsversuch kommt dazu (heute einer). Die übrigen Prüfungen bleiben unverändert.
- **E3 – Einheitlicher Nachversuch.** Ein Termin ohne Text oder mit kurzem Text (< 200 Zeichen, ohne Quelltext) gilt
  wieder als offen, wenn seine letzte Suche 30 Tage oder länger zurückliegt und der Termin noch kommt. Ausgenommen sind
  Sammelseiten und von robots gesperrte Seiten. Einmalig nach dem Livegang von E1/E2 setzt eine SQL
  `beschreibung_gesucht_am` für die heute Leeren zurück, damit U1/U2 sofort wirken.
- **E4 – Neue Events zuerst, egal welches Datum (Wunsch des Auftraggebers).** Reihenfolge im Lauf:
  1. im Lauf neu aufgenommene Termine, alle Daten;
  2. die nächsten 60 Tage;
  3. danach der Rückstand im Ausblick, nach Datum.

  Die Grenze „Fern nur Rang 1–2, höchstens 100“ entfällt. Die Zeitbudgets bleiben (40 + 60 Minuten), damit der Lauf unter
  dem Workflow-Limit bleibt: heute ≈ 150 von 240 Minuten. Bei Veranstalter-Events kostet ein Stück nur einen KI-Aufruf
  für alle Termine.
- **E5 – Den Rückstand einmalig nachholen.** Heute offen: ≈ 1.000 Stücke im Ausblick und ≈ 580 in den nächsten
  60 Tagen, jeweils ohne Sammelseiten. Bei grob 10–15 s je Stück ist das mehr, als in zwei, drei Läufen Platz hat.
  Dafür gibt es einen eigenen Workflow `beschreibungen-nachholen.yml` (nur `workflow_dispatch`, Zeitlimit 4 h, gleiche
  Funktionen, gleiche Prüfungen, mit Sicherungsdatei). Er läuft nur auf dein OK, so oft wie nötig.
- **E6 – Reihen ergänzen ohne KI.** Ein Termin ohne Text übernimmt den Text eines Geschwistertermins, wenn beide
  derselben Reihe angehören, Titel (normalisiert) und Ort gleich sind und der Geschwistertext einen Quelltext
  (`beschreibung_quelle`) oder ein Redaktionstext ist. Redaktionsfelder werden nie überschrieben. Nach den Probeläufen
  sind das ≈ 410 Termine, kostenlos. Allgemeine Titel wie „Öffentliche Führung“ bleiben getrennt, weil dann die Reihe
  oder der Ort nicht passt. Vor dem Livegang prüfe ich genau diese Fälle in einer Liste.
- **E7 – Stück ohne Termin-Pfad.** `_seiten_pfad` entfernt auch `TT-MM-JJJJ(_HH-MM)`-Segmente. Dann wird Theater an der
  Kö einmal je Stück gelesen.
- **E8 – Fettschrift in neuen Texten.** Der Prompt verlangt je Text 3–6 Hervorhebungen mit `**…**`. Hervorgehoben
  werden Schlagwörter oder kurze Wortgruppen wie Namen, Programmpunkte oder Besonderheiten, nie ganze Sätze. Eine
  Prüfung im Code kommt dazu: Sind die Sternchen nicht paarig oder sind es mehr als 8 Hervorhebungen, werden alle `**`
  entfernt. Der Text bleibt dabei erhalten. Die Belegprüfung und die Übernahmeprüfung laufen wie bisher ohne Sternchen.
- **E9 – Anzeige.** Die Eventseite zeigt Fett für alle Event-Texte (`BeschreibungText fett`). Die übrigen
  Klartext-Stellen entfernen `**` (siehe Befund). Der Admin zeigt die Sternchen im Textfeld, so wie bei den
  Weihnachtsmärkten.

- **E10 – Kachel im Cockpit.** Sie steht oben im Admin-Cockpit in der Reihe der Kennzahlen, neben „Events heute“ und
  „nächste 7 Tage“. Inhalt:
  - groß die Zahl der sichtbaren künftigen Termine ohne Beschreibung, laufende Ausstellungen eingeschlossen;
  - darunter „von N (x %) – davon nächste 60 Tage: M“.

  Die Kachel führt auf die Eventliste mit dem neuen Filter `ohne_beschreibung`, nach Datum sortiert. Leer heißt: kein
  Text oder nur Leerzeichen. Sehr kurze Texte (< 80 Zeichen) zählen nicht dazu, sie stehen in der Unterzeile als
  „+ K sehr kurz“. Die Zahlen kommen aus dem Event-Pool, den das Cockpit schon lädt (`eventPoolLaden`, keine neue
  Abfrage). Nicht sichtbare Termine (abgelehnt, Dubletten) zählen nicht. Dazu kommt ein Eintrag unter „Zu erledigen“
  wie bei „Events ohne Bild (7 Tage)“: „Events ohne Beschreibung (7 Tage)“, gelb ab 1. Die Kachel zeigt den
  Fortschritt dieses Plans und kommt deshalb als erster Schritt.

## 3. Fragen an den Auftraggeber (entschieden 01.01.2027: „Ja, wie empfohlen“)

Entschieden: **F1 a** (nur Fett nachtragen), **F2 ja** (Vorjahrestexte ohne Daten), **F3 ja** (zuerst Savoy und FLiN).


- **F1 – Fett für die vorhandenen ≈ 3.000 Texte?**
  - Vorschlag a: **Nur Fett nachtragen.** Die KI bekommt den fertigen Text und setzt nur `**`. Der Code prüft, dass der
    Text ohne Sternchen Zeichen für Zeichen gleich bleibt; sonst bleibt der alte Text stehen. Die Quellen werden nicht
    neu gelesen. Die Kosten sind klein, einige Dollar (genaue Zahl aus dem Probelauf).
  - b: Komplett neu schreiben. Das ist teurer und bringt neue Fehlerquellen, für Fett ist es nicht nötig.
  - c: Nur neue Texte bekommen Fett.
  - Ich empfehle **a**.
- **F2 – Vorjahrestexte (U3).** Darf ein Text aus einer Seite entstehen, die dieselbe jährliche Veranstaltung mit den
  Daten des Vorjahres beschreibt? Dafür gelten zwei Bedingungen: Der neue Text nennt keine Daten oder Jahre, und die
  Seite ist die Eventseite derselben Quelle. Ich empfehle **ja**. Datum und Uhrzeit zeigt die Seite ohnehin aus
  unseren Daten.
- **F3 – Häuser ohne Stückseite (U4: Savoy, KaBARett FLiN, Bürgerhäuser).** Soll ich je Haus prüfen, ob es doch eine
  Einzelseite oder einen Text in der Liste gibt, und den Scraper erweitern? Das wäre ein eigener Schritt 6 mit
  Cursor-Prüfung. FLiN hat Crawl-delay 10, dort kosten Einzelseiten spürbar Laufzeit. Ich empfehle **ja, zuerst
  Savoy und FLiN**.

---

## 4. Schritte

| Schritt | Inhalt | Wirkt auf |
|---|---|---|
| 0 | E10 Cockpit-Kachel + Filter `ohne_beschreibung` in der Eventliste | Überblick |
| 1 | E1 + E2 + E7 (Lesen und Prüfen), Tests, Probelauf 30 Stücke ohne Schreiben | U1, U2, Theater an der Kö |
| 2 | E8 + E9 (Fettschrift neue Texte, Anzeige, Sternchen in Klartext entfernen), Tests | Fett |
| 3 | E3 + E4 (Nachversuch, neue zuerst, Fenster-Grenze weg) + Reset-SQL | U5, U6 |
| 4 | E6 Reihen ergänzen (mit Prüfliste vorab) | U7 |
| 5 | E5 Nachhol-Workflow, Läufe nach OK | Rückstand |
| 6 | F1 a: Fett für vorhandene Texte (Probe 30, dann alle, nach OK) | Fett Bestand |
| 7 | F3: Savoy, FLiN, Bürgerhäuser (je Haus) | U4 |

Jeder Schritt bekommt eine Cursor-Prüfung und geht erst danach live. Schritt 0 ist unabhängig und kann sofort nach
der Freigabe live gehen. Die Schritte 1 bis 3 können in einem Push live
gehen, wenn Cursor sie gemeinsam prüft.

## 5. Abnahme

- Nach Schritt 1 bis 5: Die Zahl der sichtbaren Termine ohne Text sinkt von 2.118 auf unter 700, der Rest sind
  überwiegend Sammelseiten (U4) und Rausgegangen ohne auffindbare Quelle.
- Im nächsten Scraper-Lauf bekommen neu aufgenommene Events im Ausblick ihren Text im selben Lauf (Logzeile je Gruppe:
  neu / nah / Rückstand).
- Stichprobe von 20 neuen Texten: keine erfundenen Fakten, 3–6 fette Schlagwörter, Fett auf der Eventseite sichtbar,
  in der Google-Vorschau (Meta-Description) keine Sternchen.
- Der Lauf bleibt unter 200 Minuten.
- Die Cockpit-Kachel zeigt dieselbe Zahl wie eine Zählung in der DB (± Cache). Ein Klick führt auf die gefilterte
  Eventliste.

## 6. Prompt für die Cursor-Prüfung des Plans

```
Prüfe den Plan docs/plan-beschreibungen-2027-01-01.md (Branch claude/fork-scraper-6874a2). Kein Code ändern.
Lies dazu pipeline/beschreibung_quellen.py, main.py (Schritt 3b), web/components/beschreibung-text.tsx,
web/lib/beschreibung.ts, web/lib/ableitungen.ts, web/lib/admin/cockpit.ts, web/app/admin/cockpit.tsx und
web/app/api/admin/events/route.ts.
- Stimmen die Ursachen U1–U7 mit dem Code überein (GESPERRT, MAX_UEBERNAHME, beschreibung_gesucht_am, BESCHREIBUNG_TAGE/
  FERN_BESCHREIBUNGEN, _stueck_schluessel/_seiten_pfad)? Ist duesseldorf.de laut robots.txt wirklich lesbar?
- E2: Öffnet die Namensausnahme eine Lücke für wörtliche Übernahme ganzer Sätze (z. B. großgeschriebene Substantive)?
- E3/E4: Reicht das Zeitbudget, kann der Lauf das Workflow-Limit reißen, entstehen Endlosschleifen bei dauerhaft
  leeren Seiten?
- E6: Kann ein Text auf einen Termin mit anderem Inhalt übertragen werden (allgemeine Titel, gleiche Reihe)?
- E8/E9: Alle Stellen, an denen der Text als Klartext weitergeht (Website, Python-Jobs, App)? Was passiert mit
  Scraper-Texten, die selbst „**“ enthalten?
- F1 a: Ist die Gleichheitsprüfung (Text ohne ** unverändert) dicht?
- E10: Zählt die Kachel dieselben Termine wie die Website (sichtbar, laufende Ausstellungen, Dauerangebote)?
Bericht nach docs/cursor-pruefung-plan-beschreibungen-2027-01-01.md, Befunde mit Schwere, am Ende „freigabefähig: ja/nein“.
```

## Historie

- 01.01.2027: Entwurf nach Auftrag über die Highlights-Sitzung; Befunde aus der Live-DB (lesend) und sechs
  Probeläufen (Haiku, nichts geschrieben).
- 01.01.2027: Ergänzung des Auftraggebers: Cockpit-Kachel „Events ohne Beschreibung“ (E10, Schritt 0).
- 01.01.2027: Auftraggeber entscheidet F1 a, F2 ja, F3 ja (wie empfohlen).
