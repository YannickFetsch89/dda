# Teilplan: Sammelabschnitte für wiederkehrende Touren (Search-Console-Plan, Schritt 6a)

**Stand:** 01.01.2027, vom Auftraggeber freigegeben (S1–S5 wie vorgeschlagen), Cursor-Prüfung des Plans steht aus. Gehört zu `docs/plan-search-console-befunde-2026-12-29.md` (Befund 5,
E8, F4 Variante A). Gebaut wird erst nach Freigabe durch den Auftraggeber und nach der Cursor-Prüfung.

## 1. Anlass

- Search Console (Analyse vom 23.12.2026, Befund 5): „Nachtwächterführung/-rundgang/-tour Düsseldorf“ hat 1.187
  Impressionen und 1 Klick.
- Google probiert bis zu 21 verschiedene Terminseiten auf Position 25–60, darunter vergangene. Keine Seite bündelt das
  Thema.
- Das Gleiche droht bei allen Touren mit vielen Terminen.

Variante A (F4, freigegeben 29.12.): Themenabschnitte auf der vorhandenen Kategorieseite `/kategorie/stadtfuehrung`.
Es entsteht keine neue Adresse, und die Seite gewinnt eigenen Inhalt.

## 2. Bestand (Datenbank, 01.01.2027, alle kommenden Termine der Kategorie Stadtführung)

1.168 kommende Stadtführungen, davon in den nächsten 60 Tagen 623.

| Format | Kommende Termine | Touren (Titel) | Anbieter/Quelle | Treffpunkt(e) | Preis |
|---|---|---|---|---|---|
| Nachtwächter-Führung | 88 bis 30.04. | 2 (Altstadt, Kaiserswerth), 2 Reihen | VisitDüsseldorf | Eingang Kunstakademie; Denkmal in Kaiserswerth | 22 € |
| Krimitour | 154 bis 24.04. | „Die Krimitour Düsseldorf“ (149) + 5 einzelne True-Crime-/Krimi-Touren | VisitDüsseldorf, Rausgegangen | vor der Neanderkirche (149) | ab 5 € (Hauptour 24 €) |
| Altbier- und Brauhaus-Touren | 374 bis 30.04. | Altbier-Safari (171), Altstadt und Altbier Tour (120), Kneipen-Kult-Tour (74), Brauhaustour (5), Pub Crawl, Craftbeer | VisitDüsseldorf, Auf ins Viertel, PRINZ, Rausgegangen | Burgplatz, Heinrich-Heine-Allee, Bolkerstraße | ab 23 € |
| Kulinarische Touren | 168 bis 30.04. | Flingern kulinarisch (120), Carlstadt (17), Little Tokyo (16), Kulinarische Seele (8), XFood, Moveat | VisitDüsseldorf, Auf ins Viertel, PRINZ | Flingern, Carlsplatz, Immermannstraße | verschieden |
| *(nicht im ersten Schritt)* Japanviertel | 24 + 16 | Streifzug Little Tokyo, Manga & Mochi | VisitDüsseldorf | Immermannstraße | – |

Erkennung über Titelmuster, nur in der Kategorie Stadtführung (Treffer oben mit genau diesen Mustern):

| Format | Anker | Muster (ohne Groß-/Kleinschreibung) |
|---|---|---|
| Nachtwächter-Führung | `#nachtwaechter` | `nachtw(ä|a)chter` |
| Krimitour | `#krimitour` | `krimi` oder `true crime` |
| Altbier- und Brauhaus-Touren | `#altbier-touren` | `altbier`, `brauhaus`, `kneipen-kult`, `kneipentour`, `pub crawl` |
| Kulinarische Touren | `#kulinarische-touren` | `kulinar`, `food tour`/`foodtour`, `genuss`, `mochi` |

Ein Termin gehört zum ersten passenden Format in dieser Reihenfolge (eine Altstadt-Kneipentour mit „Krimi“ im Titel wäre
also Krimitour). Die Liste steht als Konstante im Code (E8).

## 3. Entwurf

### 3.1 Kategorieseite `/kategorie/stadtfuehrung`

Neu zwischen Feinfilter und der bisherigen Liste:

1. **„Beliebte Touren“:** eine Chip-Zeile mit Sprunglinks zu den vier Abschnitten.
2. **Je Format ein Abschnitt:**
   - Überschrift (h2) „Nachtwächter-Führung in Düsseldorf“ usw. Hier mit „in Düsseldorf“, weil genau das gesucht wird.
     F1 gilt für Event- und Lokaltitel, nicht für diese Überschriften.
   - Zwei, drei Sätze **redaktioneller Text** (Entwürfe in Abschnitt 4), fest im Code, nur aus den Beschreibungen der
     Anbieter abgeleitet und nichts erfunden.
   - **Faktenzeile**, automatisch aus den kommenden Terminen des Formats berechnet:
     - Treffpunkt(e): nur die, die mindestens 20 % der Termine stellen, höchstens zwei;
     - Preis „ab …“ aus dem kleinsten Preis;
     - häufigste Uhrzeiten (höchstens zwei);
     - Zahl der Termine und letzter Termin.
   - **Die nächsten vier Termine** als Listenzeilen wie in der Liste darunter, **höchstens ein Termin je Tour**. Sonst
     zeigt „Krimitour“ an einem Tag vier Nebentouren und nicht die Hauptour (im Mockup zu sehen).
   - **Link „Alle Termine …“:** Hat das Format eine Reihe mit mindestens der Hälfte der Termine, führt er auf die
     Reihenseite (Nachtwächter, Krimitour). Sonst führt er auf `/entdecken` mit dem passenden Feinfilter.
3. Darunter eine Überschrift „Alle Stadtführungen der nächsten 30 Tage“ und die **unveränderte bisherige Liste**.

Ein Format ohne kommende Termine fällt samt Sprunglink weg, es gibt keinen leeren Abschnitt.

### 3.2 Eventseite (Rückverweis)

Unter „Alle Termine dieser Reihe“ steht ein zweiter Link im selben Stil: „Mehr über Nachtwächter-Führungen in
Düsseldorf →“ auf `/kategorie/stadtfuehrung#nachtwaechter`. Er steht nur bei Terminen, die einem Format zugeordnet sind
und deren Format gerade einen Abschnitt hat.

### 3.3 Mockups

- `docs/mockups/sammelabschnitte-kategorie.html`
- `docs/mockups/sammelabschnitte-eventseite.html`

Beide sind aus den Live-Seiten vom 01.01.2027 erzeugt und nutzen das Live-CSS. Die Dateien direkt im Browser öffnen
(Internet nötig). Handy: Entwicklertools, Gerätebreite 375 px. Die Faktenzeile ist im Mockup von Hand gesetzt, in der
Umsetzung wird sie berechnet. Die Termine im Mockup sind echte Termine der Live-Liste.

## 4. Textentwürfe (zur Freigabe)

- **Nachtwächter-Führung in Düsseldorf:** „Mit Laterne durch die Altstadt: Bei der Nachtwächter-Führung begleitest du
  den Nachtwächter auf seinem abendlichen Gang durch Düsseldorfs historisches Zentrum und hörst Anekdoten aus der
  Stadtgeschichte. Eine eigene Nachtwächter-Führung gibt es in Kaiserswerth, durch die Gassen von Düsseldorfs ältestem
  Stadtteil.“
- **Krimitour in Düsseldorf:** „Rätseln statt nur zuhören: Bei der Krimitour Düsseldorf löst du mitten in der Altstadt
  einen erfundenen Fall. Wer echte Fälle mag, findet True-Crime-Touren, etwa zu Kriminalfällen an der Kö oder auf den
  Spuren von Peter Kürten.“
- **Altbier- und Brauhaus-Touren in Düsseldorf:** „Die längste Theke der Welt hat ihre eigenen Führungen: Die
  Altbier-Safari geht durch die Hausbrauereien der Altstadt, andere Touren verbinden Altbier mit Stadtgeschichte oder
  ziehen als Kneipen-Kult-Tour durch die ursprüngliche Altstadt.“
- **Kulinarische Touren in Düsseldorf:** „Probieren statt nur anschauen: Food-Touren führen durch Flingern, rund um den
  Carlsplatz in der Carlstadt oder durch Little Tokyo. Unterwegs gibt es Kostproben aus den Läden und Lokalen des
  Viertels.“

Die Fakten stammen aus den Beschreibungen der Anbieter in der Datenbank (Laternenschein, Altstadt-Anekdoten, Kaiserswerth
als ältester Stadtteil, erfundener Fall „Die Stadt ohne Spuren“, Kö-Kriminalfälle, Peter Kürten, Hausbrauereien,
Kneipen-Kult-Tour, Flingern/Carlsplatz/Little Tokyo). Nicht belegt und deshalb weggelassen: Dauer, Teilnehmerzahl,
Sprache.

## 5. Entscheidungen (freigegeben 01.01.2027, alle wie vorgeschlagen)

- **S1 – Position:** die Abschnitte **vor** der langen Liste (Vorschlag, wie im Mockup) oder **danach**. Davor sehen
  Besucher und Google das Thema sofort. Die Liste rutscht auf dem Handy dafür um etwa vier Bildschirmhöhen nach unten.
- **S2 – Formate:** die vier Formate oben (Vorschlag). Das Japanviertel kommt später, wenn die Wirkung am 10.01. bzw.
  nach vier Wochen sichtbar ist.
- **S3 – Termine je Abschnitt:** vier Listenzeilen, höchstens eine je Tour (Vorschlag). Alternative: drei Bildkarten.
- **S4 – Rückverweis auf den Eventseiten:** ja (Vorschlag), Text wie in 3.2.
- **S5 – Texte:** Entwürfe aus Abschnitt 4 freigeben oder ändern.

## 6. Umsetzung (6b, nach Freigabe)

- **Neue Dateien:**
  - `web/lib/sammelabschnitte.ts`: Formate als Konstante, Zuordnung, Faktenzeile, Auswahl der Termine, reine Funktionen
    mit Tests;
  - `web/components/sammelabschnitte.tsx`.
- **Kategorieseite:** nur für `stadtfuehrung` und nur aus dem schon geladenen Pool (`eventPoolLaden`), keine neue
  Abfrage. Für die Faktenzeile zählen die Termine im Pool (60 Tage), nicht das ganze Jahr. Die Zahl heißt deshalb
  „… Termine in den nächsten 60 Tagen“.
- **Eventseite:** Der Rückverweis ergibt sich aus Titel und Kategorie des Termins. Ob das Format gerade Termine hat,
  liefert der Pool der Seite.
- **Schalter** `SAMMELABSCHNITTE_AKTIV` in `web/lib/schalter.ts`. Rückweg: Schalter aus + Deploy.
- **Cache:** unverändert. Die Kategorieseite und die Eventseite lesen denselben Pool wie bisher. Erneuert werden sie im
  bisherigen Takt.
- **JSON-LD:** unverändert. Die Liste der Kategorieseite bleibt die Quelle.
- **Cursor-Prüfung** des Codes vor dem Push.

**Abnahme (aus dem Hauptplan):** Abschnitte live, interne Links vorhanden. Nach vier Wochen: Position für
„nachtwächter… düsseldorf“ (Basis 25–60, bis zu 21 Seiten) und die Zahl der Seiten, die Google je Anfrage probiert.

## 7. Nebenbefund (nicht Teil dieses Plans)

Rausgegangen-Termine ohne Uhrzeit erscheinen in der Liste als „Heute · 00:00“ (z. B. „Altstadt Kneipentour:
Biergeschichten …“, „Die Kö: etwas andere Stadtführung …“). Das gehört zum Scraper-Fork.

## Historie

- 01.01.2027: Entwurf mit Bestand, Mockups und Textentwürfen (Fork Reihen-JSON-LD).
- 01.01.2027: Vom Auftraggeber freigegeben: S1 vor der Liste, S2 vier Formate, S3 vier Zeilen mit höchstens einer je
  Tour, S4 Rückverweis ja, S5 Texte wie Abschnitt 4. Nächster Schritt: Cursor-Prüfung des Plans (Anhang A).

## Anhang A – Prüfauftrag für Cursor (Plan)

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) den
Teilplan docs/plan-sammelabschnitte-2027-01-01.md (Schritt 6a aus docs/plan-search-console-befunde-2026-12-29.md,
Befund 5, E8/F4) samt Mockups docs/mockups/sammelabschnitte-kategorie.html und -eventseite.html. Nur lesen, nichts
ändern. Bericht: docs/cursor-pruefung-sammelabschnitte-plan-2027-01-01.md. Antworte auf Deutsch, Befunde nach Schwere
(hoch/mittel/niedrig), am Ende „baufähig: ja/nein“.

Prüffragen:
1. Stimmen die Zahlen in Abschnitt 2 mit der Datenbank (Kategorie stadtfuehrung, kommende Termine, abgelehnt=false)?
   Treffen die Titelmuster alle gemeinten Touren und keine falschen (z. B. „Krimi“ in Lesungen, die als Stadtführung
   eingeordnet sind; „Genuss“ oder „Food“ in anderen Führungen; Nachtwächter in Kaiserswerth)?
2. Sind die Textentwürfe (Abschnitt 4) durch die Beschreibungen der Anbieter gedeckt, nichts erfunden, Tonfall wie die
   übrige Website (du, locker, kein Clickbait)?
3. Passt der Entwurf zum Bestand von web/app/kategorie/[slug]/page.tsx (Liste, Feinfilter, Reihen-Chips, JSON-LD,
   noindex-Regel) und zur Eventseite (reihen-link)? Entstehen doppelte Inhalte oder Konflikte mit der Reihenseite
   /reihe/<slug> (gleiche Suchanfrage, zwei Seiten)? Ist die Regel „Link auf die Reihe, wenn sie die Hälfte der
   Termine stellt“ sinnvoll?
4. Faktenzeile und Terminauswahl (Abschnitt 3.1): Sind die Regeln eindeutig und testbar (20-%-Regel für Treffpunkte,
   „ab“-Preis bei Preistexten wie „12,00 €“ oder „keine Preisangabe“, Uhrzeiten 00:00, höchstens ein Termin je Tour)?
5. Cache und Last: nur der geladene Pool, keine neue Abfrage, Schalter SAMMELABSCHNITTE_AKTIV, Rückweg – vollständig?
   Berührt der Plan den Crawl-Plan (Etappe A4/A5, Seitenspeicher der Eventseiten)?
6. Mockups: Stil, mobile Darstellung, Barrierefreiheit (Überschriften-Reihenfolge h1 → h2, Sprunglinks, Anker mit
   scroll-margin unter der klebenden Leiste).
```
