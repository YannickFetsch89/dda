# Plan: Mehrtägige Gastspiele, die nur Rausgegangen kennt (02.01.2027)

Status: **Entwurf, wartet auf Freigabe.** Bereich Scraper (Sitzung fork-scraper). Nichts davon ist gebaut.

## 1. Anlass

„ATLANTIS – Die Artistik-Wasserwelt“ gastiert vom 14. bis 31.01.2027 auf dem Simon-Gatzweiler-Platz, laut Eventim mit
24 Vorstellungen: 18 reguläre und 6 Familienshows. Bei uns standen nur 2 Termine, beide am 14.01. (16:00 und 19:30),
beide aus Rausgegangen (Kacheln vom 20.12. und 31.12.). Der Auftraggeber möchte eine dauerhafte Lösung für solche Fälle.

DDD Main hat am 02.01. die 22 fehlenden Vorstellungen von Hand angelegt, Skript `atl_anlegen.py` in seinem Scratchpad:
- Titel, Ort, Adresse, Bild und Stadtteil wie die Rausgegangen-Zeilen;
- `quelle_name` „Eventim“, `quelle_url` = `ticket_url` = die Eventim-Seite der Vorstellung;
- Preis, Kategorie `family`, Unterkategorie; keine Beschreibung.

## 2. Ursache

- **Rausgegangen:** Die robots.txt erlaubt nur die Startseite (`scraper/tier1/rausgegangen.py`, Entscheidung C4 im
  Clubs-Plan). Jede Kachel ist ein Termin, und die Startseite zeigt von einer Show meist nur den nächsten. Die übrigen
  Termine sehen wir nie. Das steht schon im Modulkopf („Spätere Termine fehlen dadurch teils“).
- **Eventim:** Eventim ist keine Quelle. Die Seiten antworten einfachen Abrufen nicht: Serienseite und robots.txt
  liefern nach 25 s nichts (geprüft am 02.01. von hier; DDD Main hatte dasselbe mit WebFetch).
- **Ticketmaster:** Die Show steht dort nicht.
- **Mehrere Adressen:** Rausgegangen vergibt je Termin eine eigene Adresse mit Zahl (`…-wasserwelt-0/`,
  `…-wasserwelt-18/`). Zwei Adressen für denselben Titel und Ort zeigen also schon eine Serie an.

## 3. Prüfung der Korrektur von DDD Main (nächster Lauf)

Live-DB am 02.01. lesend geprüft (anon): 24 Zeilen, 2 aus Rausgegangen, 22 aus Eventim.

- **K1 – Dubletten: in Ordnung.** Eine spätere Rausgegangen-Kachel mit gleichem Titel, Datum, Ort und gleicher
  Uhrzeit landet auf der Eventim-Zeile. Rausgegangen hat Rang 5. Für „Eventim“ gilt als unbekannter gespeicherter Name
  Rang 3 (`pipeline/quellen_rang.py`). Rausgegangen füllt also nur leere Felder; Preis, Quelle und Link bleiben
  (`database/client.py`, `_anreicherungs_update_bauen`).
- **K2 – Reihe: in Ordnung.** `reihen_zuordnen` legt gleiche Titel am gleichen Ort an mindestens zwei Tagen zu einer
  Reihe zusammen. Alle 24 Termine landen in einer Reihe.
- **K3 – Kategorie: in Ordnung.** Die Zeilen haben `beschreibung = ''`. Die Kategorisierung wählt nur
  `beschreibung IS NULL` aus, also bleiben `family` und die Unterkategorien.
- **K4 – Beschreibung: hier gibt es ein Problem.**
  - Die Veranstalter-Texte (`veranstalter_nachziehen`) nehmen die 22 Eventim-Zeilen auf.
  - Jede Eventim-Adresse trägt ihre eigene Nummer. Daraus werden 22 einzelne Stücke statt einem.
  - Eventim antwortet nicht. Jedes Stück wartet deshalb etwa 32 s und bleibt ohne Text offen.
  - Das wiederholt sich in jedem Lauf bis zum 31.01.: etwa 12 Minuten je Lauf aus dem 60-Minuten-Budget. Weil die
    frühesten Stücke zuerst kommen, fehlen die 12 Minuten den übrigen Häusern.
  - Die zwei Rausgegangen-Zeilen vom 14.01. bekommen vielleicht einen Text über die Websuche, aber nur für sich.

**Sofortmaßnahme vor dem Lauf am 03.01. (Frage F0):** DDD Main setzt für die 22 Eventim-Zeilen
`beschreibung_gesucht_am = now()`. Dann überspringt der Lauf sie, und die 12 Minuten entfallen. Den Text bekommen die
Zeilen später über E4 oder von Hand im Admin.

## 4. Entscheidungen

- **E1 – Serien erkennen (automatisch, im Lauf, nur lesend).**
  - *Kandidat:* Titel und Ort, deren kommende Termine alle aus Rausgegangen stammen, und zusätzlich mindestens eins von
    beiden:
    - (a) Für denselben Titel und Ort gibt es mindestens zwei verschiedene Rausgegangen-Adressen, wie bei Atlantis
      (`-0` und `-18`).
    - (b) Die KI-Kategorisierung meldet `ist_wiederkehrend`, aber im Bestand stehen höchstens zwei Termine.
  - *Ausgabe:* eine Warnzeile im Lauf-Report (`pipeline/lauf_warnungen.py`) und ein Vorschlag der neuen Art „serie“ in
    `admin_vorschlaege`. Der Schlüssel ist der bereinigte Titel plus Ort; wie bei allen Vorschlägen kommt ein
    abgelehnter nicht wieder.
  - *Cockpit:* eine Aufgabe „Serien prüfen (Rausgegangen)“ mit Link auf die Vorschläge.
  - *Die Erkennung legt selbst keine Termine an.*
- **E2 – Termine im Admin ergänzen.**
  - *Ort:* Beim Event unter Bearbeiten und am Vorschlag „serie“ gibt es „Weitere Termine anlegen“.
  - *Eingabe:* eine Zeile je Termin, „TT.MM.JJJJ HH:MM“. Dazu kommen für alle Termine Link und Name der Quelle (z. B.
    die Eventim-Seite der Serie), Preis und Unterkategorie; Preis und Unterkategorie lassen sich je Zeile ändern.
  - *Kopie:* Titel, Ort, Adresse, Bild, Stadtteil und Kategorie kommen vom Event, wie im Skript von DDD Main.
    `beschreibung` bleibt leer (`''`), damit die Kategorisierung die Kategorie nicht ändert.
  - *Slug:* `slugErzeugen` und `slugMitSuffix` aus `web/lib/admin/meldungen.ts`, dieselbe Regel wie in Python.
  - *Schutz:* Schon vorhandene Termine (gleiches Datum und gleiche Uhrzeit) werden übersprungen, und eine Vorschau zeigt
    vor dem Anlegen, was neu entsteht.
  - Angelegt wird über eine Admin-API mit dem Admin-Token, wie bei der Freigabe von Meldungen.
- **E3 – Rang für Eventim und andere Ticketverkäufe.** `quellen_rang.py` nennt Eventim schon als „später“ Rang 2.
  Eventim, Reservix und ADticket kommen deshalb als gespeicherte Namen mit Rang 2 (Ticketverkauf) in die Tabelle, in
  Python und in `web/lib/quellen-rang.ts`, gegen `tests/fixtures/quellen_rang.json`. Ein Haus (Rang 1) löst sie weiter
  ab, Rausgegangen nicht.
- **E4 – Text für die ganze Reihe.**
  - *Regel:* Termine ohne Text bekommen den geprüften Quellentext (`beschreibung_quelle` gesetzt) eines anderen Termins
    derselben Reihe. Das gilt für Termine ohne eigene lesbare Veranstalter-Seite: Rausgegangen, gesperrte Domains,
    Redaktion.
  - *Ausnahme:* Reihen, deren Termine auf mehrere verschiedene Veranstalter-Seiten zeigen, bleiben außen vor. Das
    betrifft z. B. die „Öffentliche Führung“ je Ausstellung; die Regel nutzt dafür dieselbe Stückbildung wie heute.
  - Ein vorhandener Text wird nie ersetzt.
- **E5 – eventim.de in die Sperrliste der Beschreibungs-Pipeline (`GESPERRT`).** Die Seiten antworten nicht. Ein
  Stück mit Eventim-Adresse gilt dann sofort als gesucht, statt in jedem Lauf 32 s zu warten. Ein Text kommt über E4
  oder, bei Rausgegangen-Zeilen, über die Websuche. Die Bild-Sperrliste des Social-Plans nennt Eventim schon.
- **E6 – Eventim wird nicht abgerufen.** Bot-Schutz und eine nicht lesbare robots.txt schließen nach den Projektregeln
  das Scraping aus. Ein offizieller Datenzugang (Partner-Programm mit Produkt-Feed) wäre ein eigener Plan und bräuchte
  eine Anmeldung durch den Auftraggeber (Frage F1).
- **E7 – Verworfen: Termine aus der KI-Websuche.** Die Daten ließen sich nicht selbst gegen die Seite prüfen, weil
  Eventim und Rausgegangen nicht abrufbar sind. Falsche Termine wären schlimmer als fehlende. Die Termine trägt deshalb
  die Redaktion im Admin ein (E2).

## 5. Fragen an den Auftraggeber

- **F0 – Sofortmaßnahme: erledigt am 02.01.2027.** DDD Main hat `beschreibung_gesucht_am` für die 22 Eventim-Zeilen
  gesetzt; lesend geprüft: 22 von 22 gesetzt, die 2 Rausgegangen-Zeilen unverändert. Text später über E4.
- **F1 – Eventim-Partnerprogramm:** Soll ich später prüfen, ob es einen offiziellen Feed gibt, der ohne Scraping
  auskommt, und was die Anmeldung verlangt? Empfehlung: ja, als eigener Plan nach diesem.
- **F2 – Reihenfolge:** Empfehlung: E5 + E3 zuerst (klein, zusammen mit Beschreibungen Schritt 1 live), dann E1, dann E2,
  dann E4.

## 6. Schritte

| Schritt | Inhalt | Prüfung |
|---|---|---|
| 1 | E5 (eventim.de gesperrt) + E3 (Rang 2 für Ticketverkäufe, Python und TS) | Tests, Cursor |
| 2 | E1 Erkennung: Warnzeile, Vorschlag „serie“ (SQL: Art zulassen, wiederholbar mit Kontrollblock), Cockpit-Aufgabe | Probelauf lesend gegen den Bestand, Cursor |
| 3 | E2 „Weitere Termine anlegen“ im Admin (API, Vorschau, Slugs, Dubletten-Schutz) | Tests, Sichtprüfung durch den Auftraggeber, Cursor |
| 4 | E4 Text für die ganze Reihe | Probelauf ohne Schreiben, Cursor |

Jeder Schritt geht erst nach Freigabe und Cursor-Prüfung live.

## 7. Abnahme

- Ein Fall wie Atlantis steht nach dem ersten Lauf als Vorschlag „serie“ im Admin und als Warnzeile im Lauf-Report.
- Die Redaktion legt 22 Termine in wenigen Minuten im Admin an. Der nächste Lauf lässt Preis, Quelle und Kategorie
  stehen (wie K1–K3), und alle Termine hängen an einer Reihe.
- Kein Stück mit Eventim-Adresse kostet im Lauf mehr Zeit als die Prüfung der Sperrliste.
- Hat ein Termin der Reihe einen geprüften Text, haben nach dem nächsten Lauf alle Termine ohne Text denselben.

## 8. Prompt für die Cursor-Prüfung des Plans

```
Prüfe den Plan docs/plan-serien-rausgegangen-2027-01-02.md auf Branch claude/fork-scraper-6874a2. Kein Code ändern.
- Stimmt die Prüfung K1–K4 mit dem Code überein (database/client.py _anreicherungs_update_bauen,
  pipeline/quellen_rang.py, pipeline/reihen_zuordnen.py, pipeline/categorizer.py Auswahl,
  pipeline/beschreibung_quellen.py offene_veranstalter_events/stuecke_bilden/stueck_bearbeiten)?
- E1: Erkennt die Regel Atlantis, und wie viele Fehlalarme wären im heutigen Bestand zu erwarten?
  Gibt es ein besseres Signal?
- E2: Welche Risiken hat das Anlegen im Admin (Slugs, Dubletten, Feldschutz, Reihe, Sitemap/IndexNow)?
- E3: Folgen von Rang 2 für Eventim/Reservix/ADticket für bestehende Zeilen?
- E4: Kann ein falscher Text auf fremde Termine übertragen werden (allgemeine Titel, verschiedene Stücke einer Reihe)?
- E5/E6: robots und Projektregeln eingehalten?
Bericht nach docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md, Befunde mit Schwere,
am Ende „freigabefähig: ja/nein“.
```

## Historie

- 02.01.2027: Entwurf nach Meldung des Auftraggebers über DDD Main (Fall Atlantis).
- 02.01.2027: F0 erledigt (DDD Main, lesend geprüft).
