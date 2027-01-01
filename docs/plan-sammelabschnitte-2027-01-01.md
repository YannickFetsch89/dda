# Teilplan: Sammelabschnitte für wiederkehrende Touren (Search-Console-Plan, Schritt 6a)

**Stand:** 01.01.2027, Fassung 2a. Freigegeben sind S1–S5 und die Änderungen aus Fassung 2. Die Befunde SA1–SA9, SB1 und SB2 der Cursor-Prüfung sind eingearbeitet. Gehört zu `docs/plan-search-console-befunde-2026-12-29.md` (Befund 5,
E8, F4 Variante A). Gebaut wird erst nach Freigabe durch den Auftraggeber und nach der Cursor-Prüfung.

## 1. Anlass

- Search Console (Analyse vom 23.12.2026, Befund 5): „Nachtwächterführung/-rundgang/-tour Düsseldorf“ hat 1.187
  Impressionen und 1 Klick.
- Google probiert bis zu 21 verschiedene Terminseiten auf Position 25–60, darunter vergangene. Keine Seite bündelt das
  Thema.
- Das Gleiche droht bei allen Touren mit vielen Terminen.

Variante A (F4, freigegeben 29.12.): Themenabschnitte auf der vorhandenen Kategorieseite `/kategorie/stadtfuehrung`.
Es entsteht keine neue Adresse, und die Seite gewinnt eigenen Inhalt.

## 2. Bestand (Datenbank, 01.01.2027, Kategorie Stadtführung, nicht abgelehnt)

- 1.168 kommende Stadtführungen (Startdatum ab heute), dazu eine noch laufende.
- Davon beginnen 623 in den nächsten 60 Tagen (bis 02.03.2027).

**Maßgeblich ist das 60-Tage-Fenster des Pools** (`eventPoolLaden`, gebündelte Einträge wie in der Liste), weil die
Seite nur diesen Pool liest (Abschnitt 6). Die Zahlen aller kommenden Termine stehen nur zur Einordnung daneben.

| Format | Einträge im Pool (60 Tage, gebündelt) | alle kommenden (roh) | Touren im Pool (Einträge) | ab-Preis im Pool |
|---|---|---|---|---|
| Nachtwächter-Führung | 43 | 88 | Nachtwächter-Führung, Eingang Kunstakademie (39) · Kaiserswerth (4) | 22 € |
| Krimitour | 66 | 154 | Die Krimitour Düsseldorf (61) · 5 einzelne Krimi-/True-Crime-Touren (je 1) | 5 € |
| Altbier- und Brauhaus-Touren | 146 | 375 | Altstadt und Altbier Tour (61) · Altbier-Safari (52) · Kneipen-Kult-Tour (23) · Brauhaustour (5) · Night Pub Crawl (2) · Altstadt Kneipentour, PubCrawl Weekend Pass, Altbier-Craftbeer-Tour (je 1) | 15 € |
| Kulinarische Touren | 77 | 152 | Flingern kulinarisch (61) · XFood Tour Flingern (5) · Carlstadt – Genuss (5) · Düsseldorfs kulinarische Seele (4) · Kulturklüngels Kulinarische Asienreise, Moveat Food-Hopping (je 1) | 35 € |
| *(später, S2)* Japanviertel | Streifzug Little Tokyo 15 · Manga & Mochi 7 | 56 · 16 | – | – |

Erkennung über den **Titel**, nur in der Kategorie Stadtführung. Die Reihen tragen denselben Titel wie ihre Termine, ein
eigenes Reihenmuster (Hauptplan Schritt 6) ist im heutigen Bestand nicht nötig. Die Treffer oben entstehen genau mit
diesen Mustern:

| Format | Anker | Muster (ohne Groß-/Kleinschreibung) | ausgenommen |
|---|---|---|---|
| Nachtwächter-Führung | `#nachtwaechter` | `nachtw(ä\|a\|ae)chter` | – |
| Krimitour | `#krimitour` | `krimi`, `true crime` | – |
| Altbier- und Brauhaus-Touren | `#altbier-touren` | `altbier`, `brauhaus`, `kneipen-?kult`, `kneipentour`, `pub ?crawl` | – |
| Kulinarische Touren | `#kulinarische-touren` | `kulinar`, `food[ -]?(tour\|hopping)`, `genuss` | `little tokyo`, `klein-tokio`, `japan`, `mochi` (Japanviertel, S2) |

- Ein Termin gehört zum ersten passenden Format in dieser Reihenfolge. Im heutigen Bestand trifft kein Titel zwei
  Formate.
- Keine Krimi-Lesung liegt in dieser Kategorie. „Genuss“ trifft nur die Carlstadt-Tour.
- Die Liste steht als Konstante im Code (E8). Tests mit den Titeln oben.

## 3. Entwurf

### 3.1 Kategorieseite `/kategorie/stadtfuehrung`

Neu zwischen Feinfilter und der bisherigen Liste:

1. **„Beliebte Touren“:** Chip-Zeile mit Sprunglinks zu den Abschnitten, die gerade gezeigt werden.
2. **Je Format ein Abschnitt**, wenn das Format im Pool **mindestens 3 Einträge** hat:
   - Überschrift (h2) „Nachtwächter-Führung in Düsseldorf“ usw. Das „in Düsseldorf“ steht hier bewusst, weil genau das
     gesucht wird. F1 gilt für Event- und Lokaltitel, nicht für diese Überschriften.
   - Zwei, drei Sätze **redaktioneller Text** (Abschnitt 4), fest im Code, nur aus den Beschreibungen der Anbieter.
   - **Faktenzeile**, berechnet aus den Einträgen des Formats im Pool (Regeln R1–R3).
   - **Bis zu vier Terminzeilen** im Stil der Liste darunter (Regel R4).
   - **Links „Alle Termine: …“** auf die Reihenseiten der größten Touren (Regel R5).
3. Darunter die Überschrift „Alle Stadtführungen der nächsten 30 Tage“ und die **unveränderte bisherige Liste**.

**Regeln** (reine Funktionen, je Regel Tests):

- **Grundlage:** die Einträge des 60-Tage-Pools (`pool.events`, gebündelt wie die Liste: ein Eintrag je Tour, Tag und
  Ort), Kategorie stadtfuehrung, nicht abgesagt, nicht vorbei.
  - Fernpool und 30-Tage-Liste zählen nicht.
  - **Tour** = Slug der Reihe des Eintrags, ohne Reihe der Titel (klein, ohne Rand-Leerzeichen).
- **R1 – Preis:** „ab X €“ mit dem kleinsten Betrag des Formats.
  - Beträge sind alle Zahlen vor „€“ im Preistext („12,00 €“ → 12, „36,50 €“ → 36,50, „12–20 €“ → 12).
  - Leerer Preis, „keine Preisangabe“ und Texte ohne Betrag zählen nicht.
  - **Kostenlos** ist ein Eintrag genau dann, wenn `istKostenlos` (`web/lib/ableitungen.ts`) ihn so einstuft. Das ist
    dieselbe Regel wie beim Filter „kostenlos“: Wörter wie „kostenlos“, „Eintritt frei“ oder „gratis“, oder der
    ganze Preis „0 €“/„0,00 €“. Solche Einträge zählen nicht als Betrag. Gibt es mindestens einen, kommt „auch
    kostenlos“ hinzu. „5,00 €“, „15,00 €“ oder „20 €“ bleiben Beträge (SB1). Im Pool vom 01.01. ist keiner der vier
    Formate kostenlos.
  - Ohne verwertbaren Preis fehlt die Angabe.
  - Anzeige ohne „,00“: 15 €, 36,50 €.
- **R2 – Touren:** „N Touren“, wenn das Format mehr als eine Tour hat.
- **R3 – Termine:** „N Termine in den nächsten 60 Tagen“ (Einträge im Pool).
- **Nicht in der Faktenzeile:**
  - Treffpunkt und Uhrzeit. Sie gehören zur einzelnen Tour und stehen in den Terminzeilen. Bei mehreren Touren wären
    sie irreführend (SA2).
  - Uhrzeiten 00:00 spielen damit keine Rolle. Die Terminzeilen zeigen wie die Liste nur den Tag.
- **R4 – Terminzeilen:**
  - Je Tour zählt ihr nächster Eintrag.
  - Die Touren werden sortiert nach der Zahl ihrer Einträge (absteigend). Bei Gleichstand gilt der frühere nächste
    Eintrag (Datum, dann Uhrzeit), dann der Titel (A–Z).
  - Die ersten vier Touren werden gezeigt, nach Datum und Uhrzeit sortiert.
  - So steht die Haupttour immer dabei, und keine Tour steht doppelt. Bei der Krimitour zeigte die reine Datumsfolge
    vier Nebentouren vom 01.01.
- **R5 – Links „Alle Termine“:**
  - Verlinkt werden bis zu drei Touren mit Reihe und mindestens 2 Einträgen, in der Reihenfolge von R4.
  - Linktext ist der Reihentitel bis zum ersten „ | “.
  - Ohne solche Tour gibt es keinen Link.
  - Das ersetzt die Halbregel und den Feinfilter-Link aus Fassung 1 (SA3). Beispiele:
    - Nachtwächter verlinkt Altstadt und Kaiserswerth.
    - Krimitour verlinkt nur die Krimitour.
    - Altbier verlinkt Altstadt und Altbier Tour, Altbier-Safari und Kneipen-Kult-Tour.
    - Kulinarisch verlinkt Flingern, XFood und Carlstadt.

**Verhältnis zur Reihenseite:** Der Abschnitt ist der Einstieg zum Format, etwa „Nachtwächter-Führung in Düsseldorf“
mit beiden Touren, Text und Faktenzeile. Die Reihenseite `/reihe/<slug>` bleibt die volle Terminliste einer Tour, Titel
„… – alle Termine“. Beide verlinken sich gegenseitig: der Abschnitt über R5, die Reihe über ihre Termine und deren
Rückverweis (3.2). Welche Seite Google für die Suche nimmt, zeigt die Messung (Abnahme). Die Terminzeilen wiederholen
Termine der Liste auf derselben Adresse. Das ist kein zweites Dokument und hinnehmbar.

### 3.2 Eventseite (Rückverweis)

Unter „Alle Termine dieser Reihe“ steht ein zweiter Link im selben Stil: „Mehr über Nachtwächter-Führungen in
Düsseldorf →“ auf `/kategorie/stadtfuehrung#nachtwaechter`. Er erscheint nur, wenn beides zutrifft:

- Der Termin ist einem Format zugeordnet.
- Das Format hat nach dem **60-Tage-Pool** gerade einen Abschnitt, also mindestens 3 Einträge.

Das gilt auch für Eventseiten ab Tag 61, die zusätzlich den Fernpool laden. Maßgeblich bleibt der 60-Tage-Pool, damit
der Link nie auf einen Abschnitt zeigt, den die Kategorieseite nicht zeigt (SA7).

Linktexte:

| Format | Linktext |
|---|---|
| Nachtwächter-Führung | „Mehr über Nachtwächter-Führungen in Düsseldorf“ |
| Krimitour | „Mehr über Krimitouren in Düsseldorf“ |
| Altbier- und Brauhaus-Touren | „Mehr über Altbier- und Brauhaus-Touren in Düsseldorf“ |
| Kulinarische Touren | „Mehr über kulinarische Touren in Düsseldorf“ |

### 3.3 Mockups

- `docs/mockups/sammelabschnitte-kategorie.html`
- `docs/mockups/sammelabschnitte-eventseite.html`

Die Dateien sind aus den Live-Seiten vom 01.01.2027 erzeugt und nutzen das Live-CSS. Direkt im Browser öffnen
(Internet nötig), für das Handy die Entwicklertools auf 375 px stellen.

- **Fassung 2:** Faktenzeilen, Terminzeilen und Links sind mit den Regeln R1–R5 aus den 60-Tage-Daten berechnet, nicht
  von Hand gesetzt (SA6).
- **Skripte entfernt:** Dadurch klappt die Kategorie-Leiste im Mockup auf dem Handy nicht ein (103 statt 45 px). Ein
  Sprung auf `#krimitour` landet dort knapp unter der Leiste.
  - Auf der Website reicht der vorhandene `scroll-padding-top` (Unterkante der eingeklappten Leiste + 12 px) plus das
    Innenpolster des Abschnitts.
  - Das zusätzliche `scroll-margin-top` aus Fassung 1 ist gestrichen, weil es sich mit `scroll-padding-top` addierte
    (SA8).
- **Rückverweis im Eventseiten-Mockup:** Er zeigt absichtlich auf die Mockup-Datei. Auf der Website zeigt er auf
  `/kategorie/stadtfuehrung#…`.

## 4. Texte (Fassung 2, nach SA5 nur mit belegten Aussagen)

- **Nachtwächter-Führung in Düsseldorf:** „Mit Laterne durch die Altstadt: Bei der Nachtwächter-Führung gehst du an der
  Seite des Nachtwächters durch Düsseldorfs historisches Zentrum, vorbei an Lambertuskirche, Burgplatz und Schlossturm.
  Eine eigene Nachtwächter-Führung gibt es in Kaiserswerth, durch die Gassen von Düsseldorfs ältestem Stadtteil bis zur
  Ruine der Kaiserpfalz.“
- **Krimitour in Düsseldorf:** „Rätseln statt nur zuhören: Bei der Krimitour Düsseldorf erschüttert ein mysteriöser Fall
  die Altstadt. Ein Schauspieler führt dich zu den entscheidenden Orten, und du befragst Zeugen und Verdächtige – oder
  schaust einfach zu. Wer echte Fälle mag, findet True-Crime-Touren, etwa zu wahren Kriminalfällen auf der Kö oder zu
  Peter Kürten.“
- **Altbier- und Brauhaus-Touren in Düsseldorf:** „Die längste Theke der Welt hat ihre eigenen Führungen: Die
  Altbier-Safari führt zu den fünf Hausbrauereien der Altstadt und lässt dich fünf Altbiere probieren. Die
  Altstadt-und-Altbier-Tour verbindet Anekdoten und ein paar Brocken Düsseldorfer Platt mit einer Einkehr ins Brauhaus,
  die Kneipen-Kult-Tour erzählt, wie aus dem Dorf das heutige Kneipenviertel wurde.“
- **Kulinarische Touren in Düsseldorf:** „Probieren statt nur anschauen: Bei „Flingern kulinarisch“ kehrst du in bis zu
  fünf internationalen Lokalen ein, mit je einer Kostprobe. Andere Touren führen rund um den Carlsplatz in der Carlstadt
  oder zu Brauhaus, Bäckerei und Senfladen in der Altstadt.“

Belege aus den gespeicherten Beschreibungen:

| Format | Belegte Aussagen | Quelle (Tour) |
|---|---|---|
| Nachtwächter | Schein der Laternen, historisches Zentrum, an der Seite des Nachtwächters, Lambertuskirche/Burgplatz/Schlossturm | Nachtwächter-Führung (Altstadt) |
| | Düsseldorfs ältester Stadtteil, Gassen, Ruine der Kaiserpfalz | Kaiserswerth |
| Krimitour | mysteriöser Fall in der Altstadt, Theaterschauspieler, entscheidende Orte, Zeugen und Verdächtige, „mitermitteln oder beobachten“ | Die Krimitour Düsseldorf |
| | wahre Kriminalfälle an der Kö | Titel der Kö-Tour |
| | Peter Kürten | Titel der Kürten-Tour |
| Altbier | fünf Hausbrauereien, fünf Altbiere | Altbier-Safari |
| | Anekdoten, Düsseldorfer Platt, Brauhaus mit Altbier-Verkostung, längste Theke | Altstadt und Altbier Tour |
| | vom Dorf zum heutigen Kneipenviertel | Kneipen-Kult-Tour |
| Kulinarisch | bis zu fünf internationale Lokale, je eine Kostprobe | Flingern |
| | Carlsplatz | Carlstadt, Titel |
| | Brauhaus, Bäckerei, Senfladen | Kulinarische Seele |

Gestrichen gegenüber Fassung 1:

- der „erfundene Fall“;
- Kostproben für alle Touren;
- Little Tokyo in den kulinarischen Touren (S2);
- „Anekdoten“ bei der Altstadt-Nachtwächterführung. Das Wort steht nur in der Kaiserswerth-Beschreibung.

**Pflege:** Die Texte nennen einzelne Touren. Fällt eine genannte Tour dauerhaft weg, muss der Text angepasst werden.
Das wird bei der Wiederholung der Analyse (Hauptplan Schritt 8) und danach vierteljährlich geprüft. Der Abschnitt selbst
verschwindet erst unter 3 Einträgen.

## 5. Entscheidungen (freigegeben 01.01.2027, alle wie vorgeschlagen)

- **S1 – Position:** die Abschnitte **vor** der langen Liste (Vorschlag, wie im Mockup) oder **danach**. Davor sehen
  Besucher und Google das Thema sofort. Die Liste rutscht auf dem Handy dafür um etwa vier Bildschirmhöhen nach unten.
- **S2 – Formate:** die vier Formate oben (Vorschlag). Das Japanviertel kommt später, wenn die Wirkung am 10.01. bzw.
  nach vier Wochen sichtbar ist.
- **S3 – Termine je Abschnitt:** vier Listenzeilen, höchstens eine je Tour (Vorschlag). Alternative: drei Bildkarten.
- **S4 – Rückverweis auf den Eventseiten:** ja (Vorschlag), Text wie in 3.2.
- **S5 – Texte:** Entwürfe aus Abschnitt 4 freigeben oder ändern.

Nach der Cursor-Prüfung geändert und dem Auftraggeber vorgelegt:

- die Texte (SA5);
- die Faktenzeile ohne Treffpunkt und Uhrzeit (SA2);
- S3 mit einer festen Tour-Reihenfolge (R4);
- die Links auf die Reihen statt Halbregel und Feinfilter (SA3).

## 6. Umsetzung (6b, nach Freigabe)

- **Neue Dateien:**
  - `web/lib/sammelabschnitte.ts`: Formate als Konstante, Zuordnung, R1–R5, reine Funktionen;
  - `web/components/sammelabschnitte.tsx`;
  - Tests `web/tests/sammelabschnitte.test.ts`: Muster mit den Titeln aus Abschnitt 2, Preistexte, Gleichstände,
    Mindestzahl 3, Linktexte.
- **Kategorieseite:** nur für `stadtfuehrung`, nur aus dem schon geladenen 60-Tage-Pool, keine neue Abfrage. JSON-LD,
  noindex-Regel, Feinfilter und Reihen-Chips bleiben unverändert und zählen weiter die 30-Tage-Liste.
- **Eventseite:** Der Rückverweis ergibt sich aus Titel, Kategorie und dem 60-Tage-Pool (`pool.events`), nie aus dem
  Fernpool.
- **Schalter** `SAMMELABSCHNITTE_AKTIV` in `web/lib/schalter.ts`:
  - beim Bau und bei der lokalen Prüfung `true`;
  - der Deploy-Commit geht mit `true` live, wie bei `TITEL_VORLAGE_NEU`;
  - Rückweg: `false` + Deploy.
- **Cache:** Es gibt keine neue Abfrage und keinen neuen Cache-Eintrag. Beide Seiten hängen weiter am Tag `events` und
  werden im bisherigen Takt erneuert.
- **Crawl-Plan:** Etappe A4 (Index) und A5 (Kategorieseiten werfen bei Pool-Fehler) plant der Crawl-Fork auf seinem
  Branch, auf diesem Branch stehen sie noch nicht. Der Plan hier ändert nichts an der Abfrage und verträgt beide. Nach
  A5 verschwinden die Abschnitte bei einem Pool-Fehler mit der ganzen Liste, statt leer zu erscheinen.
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
- 01.01.2027: **Cursor-Prüfung** `docs/cursor-pruefung-sammelabschnitte-plan-2027-01-01.md`: „baufähig: nein“, 5 mittel,
  4 niedrig. **Fassung 2** arbeitet alles ein:
  - **SA1:** Alles zählt im 60-Tage-Pool. Die Tabelle in Abschnitt 2 ist neu gemessen.
  - **SA2:** Regeln R1–R4 festgelegt. Die Faktenzeile enthält nur noch Preis, Touren und Termine, Treffpunkt und Uhrzeit
    entfallen.
  - **SA3:** R5 verlinkt die Reihen der größten Touren statt der Halbregel und des Feinfilters. Das Verhältnis zur
    Reihenseite ist beschrieben.
  - **SA4:** Die Muster treffen jetzt auch „PubCrawl“, „Kneipenkult“ und „Food-Hopping“. Das Japanviertel ist
    ausgenommen.
  - **SA5:** Texte nur mit belegten Aussagen, Belege in Abschnitt 4.
  - **SA6:** Mockup aus den Regeln berechnet.
  - **SA7:** Grundstellung des Schalters, 60-Tage-Pool auch auf der Eventseite, Verhältnis zu A4/A5.
  - **SA8:** `scroll-margin-top` gestrichen, die Abweichung im Mockup ist erklärt.
  - **SA9:** Zahlen korrigiert, Titel- statt Reihenmuster begründet.
  - Nächster Schritt: Nachprüfung (Anhang B).
- 01.01.2027: **Nachprüfung Fassung 2** (Bericht, Abschnitt „Nachprüfung Fassung 2“): „baufähig: nein“. SA1 und
  SA3–SA8 sind erledigt, offen waren SA2/SB1 (mittel) und SA9/SB2 (niedrig). **Fassung 2a:**
  - **SB1:** R1 nutzt für „kostenlos“ die bestehende Funktion `istKostenlos`. Damit bleiben „5,00 €“ oder „15,00 €“
    Beträge.
  - **SB2:** Die Japan-Zeile ist jetzt gebündelt, Streifzug 15 statt 24.
  - **R4:** „Früherer nächster Eintrag“ heißt ausdrücklich Datum und Uhrzeit.
- 01.01.2027: **Schlussprüfung Fassung 2a** (Bericht): SB1 und SB2 erledigt, kein neuer Befund, „baufähig: ja“. Der
  Auftraggeber hat die Schlussprüfung beauftragt und damit die Änderungen aus Fassung 2 angenommen.
- 01.01.2027: **6b gebaut** (lokal, nicht gepusht):
  - `web/lib/sammelabschnitte.ts`, `web/components/sammelabschnitte.tsx`, Tests `web/tests/sammelabschnitte.test.tsx`;
  - Einbau in `app/kategorie/[slug]/page.tsx` und `app/event/[kategorie]/[slug]/page.tsx`;
  - Schalter `SAMMELABSCHNITTE_AKTIV` (an), CSS in `globals.css`.
  - Nächster Schritt: Cursor-Prüfung des Codes (Anhang C).
- 01.01.2027: **Cursor-Prüfung des Codes** `docs/cursor-pruefung-sammelabschnitte-code-2027-01-01.md`: „pushfähig: ja“,
  ein Befund niedrig.
  - **SC1:** „Nicht vorbei“ war als Startdatum ab heute umgesetzt. Jetzt gilt `(datum_bis ?? datum) >= heute` wie bei
    `istAbgelaufen`, mit Test.
  - Am 01.01. ändert das nichts an der Seite: Der einzige laufende Eintrag trifft kein Muster.
- 01.01.2027: **Vor dem Deploy main hereingeholt.** Neu dort ist der Plan Dauerangebote (`docs/plan-dauerangebote-2027-01-01.md`):
  - Jederzeit machbare Rausgegangen-Touren werden zu einer Zeile mit Laufzeit und dem Hinweis „jederzeit“
    (`istDauerangebot`).
  - Der Beginn dieser Zeilen liegt in der Vergangenheit.
  - Anpassung in R4: Dauerangebote zählen als ein Eintrag und stehen hinter den Terminen. Untereinander sind sie nach
    Titel sortiert. Die Terminzeile zeigt „jederzeit“ statt eines Datums. Dazu ein Test.
  - Ohne SC1 wären sie ganz weggefallen.
  - Der Konflikt in `lib/schalter.ts` war nur ein Nebeneinander neuer Schalter.
- 01.01.2027: **Live** (Deploy 6635b3a auf Freigabe des Auftraggebers „Ja, deployen“).
  - `/kategorie/stadtfuehrung` zeigt die vier Abschnitte mit 43/66/146/77 Terminen und die Listenüberschrift.
  - Die Nachtwächter-Eventseite verweist auf `#nachtwaechter`.
  - Konsole ohne Fehler.
  - Offen: Abnahme nach vier Wochen (Position „nachtwächter… düsseldorf“, Seiten je Anfrage) und die Texte
    vierteljährlich prüfen.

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

## Anhang B – Nachprüfung für Cursor (Fassung 2)

```
Nachprüfung im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal):
Teilplan docs/plan-sammelabschnitte-2027-01-01.md, Fassung 2, und Mockup docs/mockups/sammelabschnitte-kategorie.html
nach deiner Prüfung docs/cursor-pruefung-sammelabschnitte-plan-2027-01-01.md (SA1–SA9). Nur lesen, nichts ändern.
Ergänze den Bericht um einen Abschnitt „Nachprüfung Fassung 2“: je Befund erledigt/offen, neue Befunde nach Schwere,
am Ende „baufähig: ja/nein“. Antworte auf Deutsch.

Schwerpunkte:
1. Stimmen die Pool-Zahlen in Abschnitt 2 (60 Tage, gebündelt) und treffen die Muster samt Ausnahme genau diese Touren?
2. Sind R1–R5 eindeutig und testbar, und ergibt das Mockup (Faktenzeilen, Terminzeilen, Links) genau das, was die Regeln
   aus den Daten vom 01.01.2027 liefern?
3. Sind alle Aussagen der Texte in Abschnitt 4 durch die gespeicherten Beschreibungen oder Titel gedeckt?
4. Passt das Verhältnis Abschnitt ↔ Reihenseite und der Rückverweis nur nach dem 60-Tage-Pool?
```

## Anhang C – Prüfauftrag für Cursor (Code 6b)

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal, nicht
gepusht) die Umsetzung von Schritt 6b aus docs/plan-sammelabschnitte-2027-01-01.md (Fassung 2a, baufähig laut
docs/cursor-pruefung-sammelabschnitte-plan-2027-01-01.md). Nur lesen, nichts ändern. Bericht:
docs/cursor-pruefung-sammelabschnitte-code-2027-01-01.md, Befunde nach Schwere (hoch/mittel/niedrig), am Ende
„pushfähig: ja/nein“. Antworte auf Deutsch.

Dateien: web/lib/sammelabschnitte.ts, web/components/sammelabschnitte.tsx, web/tests/sammelabschnitte.test.tsx,
web/app/kategorie/[slug]/page.tsx, web/app/event/[kategorie]/[slug]/page.tsx, web/lib/schalter.ts
(SAMMELABSCHNITTE_AKTIV), web/app/globals.css (.sa*, .reihen-link--sammel). Diff: git diff HEAD~1.

Prüffragen:
1. Setzt der Code die Regeln R1–R5, die Mindestzahl 3, die Muster samt Ausnahme und die Reihenfolge der Formate genau
   wie im Plan um? Stimmen die Texte wörtlich mit Abschnitt 4 überein?
2. Nur 60-Tage-Pool: Die Kategorieseite und der Rückverweis der Eventseite nutzen pool.events (nie den Fernpool), keine
   neue Abfrage, kein neuer Cache-Eintrag. Was passiert bei Beispieldaten (pool.quelle ≠ "supabase")?
3. Bleiben JSON-LD, noindex-Regel, Feinfilter, Reihen-Chips und die Liste der Kategorieseite unverändert? Andere
   Kategorien ohne Änderung?
4. HTML und Barrierefreiheit: Überschriftenfolge, eindeutige ids, Sprunglinks, Landepunkt unter der klebenden Leiste
   (mobil und ab 1200 px), kein seitliches Überlaufen bei 375 px.
5. Schalter aus: verschwinden Abschnitte, Listenüberschrift und Rückverweis vollständig?
6. Reichen die Tests (Muster mit echten Titeln, Preistexte inkl. istKostenlos, Gleichstände, R5, Komponente)?
```
