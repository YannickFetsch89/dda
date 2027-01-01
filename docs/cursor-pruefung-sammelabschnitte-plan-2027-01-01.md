# Cursor-Prüfung: Teilplan Sammelabschnitte (Search-Console-Plan, Schritt 6a)

Geprüft am 01.01.2027, nur gelesen. Stand `31fb237` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Kein Plan, kein Mockup und kein Code geändert, nichts committet, nichts gepusht. Die Datenbank ist nur gelesen (Kategorie `stadtfuehrung`, `abgelehnt = false`, kommende Termine ab 01.01.2027). Maßstab: Teilplan `docs/plan-sammelabschnitte-2027-01-01.md`, Hauptplan Schritt 6, E8 und F4, dazu der Bestand von Kategorieseite, Eventseite und Reihenseite. „baufähig: ja“ nur ohne offene Befunde hoch oder mittel.

## Umfang

- Plan `docs/plan-sammelabschnitte-2027-01-01.md`
- Mockups `docs/mockups/sammelabschnitte-kategorie.html` und `docs/mockups/sammelabschnitte-eventseite.html`, im Browser bei Desktopbreite und bei etwa 375 px
- `web/app/kategorie/[slug]/page.tsx`, `web/app/event/[kategorie]/[slug]/page.tsx`, `web/app/reihe/[slug]/page.tsx`
- `web/lib/daten.ts` (Pool 60 Tage, Fernpool, Cache-Tag `events`), `web/lib/landing-listen.ts`, `web/lib/termine.ts`, `web/lib/schalter.ts`, `web/app/globals.css`
- Crawl-Plan auf diesem Branch: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` endet bei Etappe A3

## Befunde

### Hoch

Keine.

### Mittel

**SA1 – Zählfenster von Abschnitt 2 und Mockup passt nicht zu Abschnitt 6.** Abschnitt 2 und die Faktenzeilen im Mockup zählen alle kommenden Termine bis 30.04. bzw. 24.04. („88 Termine bis 30.04.“, „154 Termine bis 24.04.“, „374 Termine bis 30.04.“, „168 Termine bis 30.04.“). Abschnitt 6 begrenzt die Umsetzung auf den schon geladenen Pool. `eventPoolLaden()` reicht bis `heute + 60 Tage`, am Prüftag bis 02.03.2027, und liefert gebündelte Einträge (`pool.events`), keine Rohzeilen. Ohne neue Abfrage sieht die Seite den April nicht.

Im 60-Tage-Fenster, Rohzeilen mit Startdatum im Pool: Nachtwächter 43, Krimitour 110, Altbier 187, Kulinarisch 85. Gebündelt wie die Website: Krimitour 66, Altbier 145, Kulinarisch 83. Die Liste der Kategorieseite zählt das 30-Tage-Fenster gebündelt: 274, dieselbe Zahl wie im Mockup-Kopf. Drei Fenster stehen nebeneinander, und der Plan sagt nicht, welches für Zahl, letzten Termin, Treffpunkt-Anteil und Halbregel gilt. Die Beschriftung in Abschnitt 6 („Termine in den nächsten 60 Tagen“) und die Mockup-Zeile („bis 30.04.“) widersprechen sich.

**SA2 – Faktenzeile und Terminauswahl sind so nicht testbar, Mockup und Tabelle folgen den eigenen Regeln nicht.**

- Treffpunkt ab 20 %, höchstens zwei. Im 60-Tage-Fenster erreichen das nur: Nachtwächter „Eingang Kunstakademie“ (39 von 43; Kaiserswerth 4 von 43), Krimitour „vor der Neanderkirche“, Altbier Schlossturm und Heinrich-Heine-Allee (Bolkerstraße 29 von 187, unter 20 %), Kulinarisch nur die lange Flingern-Schreibweise (61 von 85). Die zweite Flingern-Schreibweise „S- und U-Bahnhof Flingern“ (5) bleibt ein eigener Ort. Tabelle und Mockup nennen trotzdem Kaiserswerth, Bolkerstraße, Carlstadt und Little Tokyo.
- „ab“ aus dem kleinsten Preis. Offen bleibt, wie „12,00 €“, „36,50 €“, „5,00 €“, leerer Preis und „keine Preisangabe“ gelesen werden. Im 60-Tage-Fenster ist der kleinste Altbier-Preis 15,00 € („Altstadt Kneipentour …“), Tabelle und Mockup sagen „ab 23 €“. Das Mockup setzt bei der Krimitour „ab 24 €“, die Tabelle „ab 5 €“; der kleinste Preis im Bestand ist 5,00 €. Nachtwächter im Pool: 22 €. Die eine 12-€-Führung „Nachtwächter-Führung DEKT“ liegt am 24.04. außerhalb des Pools.
- Uhrzeiten. Die Datenbank liefert `00:00:00`, der Pool macht daraus `00:00`. Vier Krimi-Nebentermine und die Kneipentour stehen so. Der Plan schließt `00:00` und fehlende Uhrzeit nicht aus. Abschnitt 7 nennt das Anzeigeproblem, die Faktenregel nicht.
- „Höchstens ein Termin je Tour.“ Abschnitt 2 zählt Touren als Titel. Abschnitt 3.1 sagt nicht, ob Tour der Titel oder die Reihe ist. Ebenfalls offen: gebündelter Listeneintrag oder jede Uhrzeit, und ob die vier Zeilen aus dem 30-Tage-Fenster oder aus dem 60-Tage-Pool kommen. Das Krimi-Mockup zeigt den Zustand, den S3 verhindern soll; das sagt der Plan. Altbier und Kulinarisch wiederholen dieselbe Tour an mehreren Tagen, ohne diesen Hinweis.
- Gleichstand. Bei gleich vielen Terminen zweier Uhrzeiten oder Treffpunkte fehlt die Reihenfolge.

**SA3 – Der Link „Alle Termine …“ und die Halbregel passen nicht zu jedem Format.** Die Halbregel trägt, wenn eine Reihe das Format fast allein stellt: Nachtwächter-Altstadt 39 von 43, Krimitour 105 von 110. Sie trägt nicht, sobald der Abschnitt mehrere Touren bündelt.

- Kulinarisch: Flingern stellt im Pool 61 von 85, mehr als die Hälfte. Die Regel führt dann auf die Flingern-Reihe. Das Mockup führt auf `/entdecken?kategorie=stadtfuehrung&unter=kulinarisch&datum=alle`. Im 60-Tage-Fenster haben alle 85 kulinarischen Treffer die Unterkategorie `kulinarisch`; der Mockup-Link deckt den Pool, die geschriebene Regel nicht.
- Nachtwächter: „Alle Termine der Nachtwächter-Führung“ führt auf die Altstadt-Reihe. Kaiserswerth (eigene Reihe, 4 Termine im Pool) fehlt in diesem Link, steht aber in Überschrift und Text.
- Altbier: die größte Reihe stellt 88 von 187, unter der Hälfte. Der Mockup-Link auf den Feinfilter `kneipentouren` deckt im Pool alle 187 Treffer. Außerhalb des Pools haben 102 Altbier-Termine keine Unterkategorie; das trifft die Umsetzung nur, wenn das Fenster über den Pool hinausgeht.

Die Reihenseite `/reihe/<slug>` bleibt indexierbar, Titel „{Titel} – alle Termine“. Die neue Überschrift „Krimitour in Düsseldorf“ und „Nachtwächter-Führung in Düsseldorf“ zielt auf dieselbe Suche wie die Reihenseite. Der Plan sagt nicht, dass der Abschnitt der Einstieg ist und die Reihenseite die volle Terminliste einer Tour bleibt. Auf derselben Kategorieseite wiederholen die Abschnitte Termine, die darunter in der Liste stehen. Das ist dieselbe Adresse, kein zweites Dokument. JSON-LD bleibt die 30-Tage-Liste, die noindex-Regel zählt weiter diese Liste. Feinfilter-Chips und Reihen-Chips können stehen bleiben. Der Rückverweis sitzt im Mockup unter `.reihen-link` und passt zur Eventseite, sofern der Abschnitt gerade existiert.

**SA4 – Die Titelmuster treffen den Bestand nicht so, wie Abschnitt 2 ihn beschreibt.** Keine Lesung mit „Krimi“ liegt in der Kategorie Stadtführung. „Genuss“ trifft nur „Carlstadt - Genuss rund um den Carlsplatz“. „Nachtwächter“ trifft die Kaiserswerth-Führung.

Abweichungen:

- Die Tabelle nennt Moveat. Der Titel lautet „Moveat 💛 Food-Hopping durch Düsseldorf“ und trifft weder `food tour` noch `foodtour`. Die Muster liefern 167 kulinarische Termine, die Tabelle sagt 168.
- `mochi` und `kulinar` nehmen „Manga, Mochi & mehr – Düsseldorfs Little Tokyo kulturell & kulinarisch“ (16 Termine) in die kulinarischen Touren. S2 stellt das Japanviertel zurück. „Japanviertel - Ein Streifzug durch Little Tokyo“ (56) und „Konnichiwa in Klein-Tokio …“ (1) bleiben außerhalb, weil der Streifzug keines der Muster trägt.
- `pub crawl` trifft „Düsseldorf Night Pub Crawl: 4 Locations“ (2). „PubCrawl Düsseldorf – Weekend Pass“ (mindestens der Termin am 01.01., ohne Leerzeichen) trifft das Muster nicht. Der Titel steht in der Mockup-Liste.
- Die Tabelle nennt zwei Nachtwächter-Touren. Dazu kommt „Nachtwächter-Führung DEKT“ (1 Termin, 24.04., 12 €).
- „Kulturklüngels Kulinarische Asienreise“ (1) trifft `kulinar` und fehlt in der Tabelle. Die Beschreibung ist leer.

Kein Titel traf zwei Formate. Die Reihenfolge „erster Treffer gewinnt“ ist damit im heutigen Bestand ohne Wirkung, als Regel aber eindeutig.

**SA5 – Zwei Aussagen der Textentwürfe stehen nicht in den Anbieterbeschreibungen.** Tonfall sonst: du, kurze Sätze, kein Clickbait, nah an den übrigen Kategoriesätzen.

- Krimitour: Der Entwurf sagt „löst du … einen erfundenen Fall“. Die gespeicherte Beschreibung von „Die Krimitour Düsseldorf“ spricht von einem mysteriösen Fall, von Haferkamp und von Orten in der Altstadt. „erfunden“ und „Die Stadt ohne Spuren“ kommen darin nicht vor. Abschnitt 4 führt beides als Fakt aus den Beschreibungen. Die Kö-Tour nennt Kriminalfälle an der Kö; die Ermittler dort heißen in der Beschreibung erfunden. Die Kürten-Tour ist gedeckt.
- Kulinarisch: „Unterwegs gibt es Kostproben aus den Läden und Lokalen des Viertels“ gilt im Entwurf für Flingern, Carlsplatz und Little Tokyo. Flingern nennt Kostproben. Die Carlstadt-Beschreibung ist ein Streifzug zu Stadthäusern und Marktständen und nennt keine Kostprobe. Little Tokyo ist gedeckt, wenn die Mochi-Tour gemeint ist (vier Kostproben); der Streifzug durch Little Tokyo nennt Aromen, keine Kostprobe, und liegt außerhalb des Musters.

Gedeckt sind Laterne, historisches Zentrum und Altstadt bei der Nachtwächter-Führung, Kaiserswerth als ältester Stadtteil, die fünf Hausbrauereien der Altbier-Safari, die längste Theke und die Kneipen-Kult-Tour über ihren Titel. Die Altstadt-Beschreibung der Nachtwächter sagt „Geschichten“, „Anekdoten“ steht in der Kaiserswerth-Beschreibung.

### Niedrig

**SA6 – Das Mockup ist als Freigabebild unvollständig.** Abschnitt 3.3 sagt, die Faktenzeile sei von Hand gesetzt. Die Terminzeilen sind als echte Termine beschrieben, zeigen aber weder die Regel „ein Termin je Tour“ noch die berechnete Faktenzeile. Wer das Mockup freigibt, sieht andere Treffpunkte, Preise und Zahlen als die Regeln in 3.1 und das Fenster in Abschnitt 6.

**SA7 – Schalter, Rückweg und Pool der Eventseite sind nur teilweise festgelegt.** `SAMMELABSCHNITTE_AKTIV` und „Schalter aus + Deploy“ stehen im Plan. Die Grundstellung beim ersten Deploy fehlt. Die Eventseite lädt immer den 60-Tage-Pool und, bei Terminen ab Tag 61, zusätzlich den Fernpool. „Pool der Seite“ muss den 60-Tage-Pool meinen, sonst kann ein ferner Termin einen Abschnitt sehen, den die Kategorieseite aus dem 60-Tage-Pool gerade nicht zeigt. Eine neue Abfrage braucht es dafür nicht. Beide Pools hängen am Cache-Tag `events`. Der Plan sagt „Cache unverändert“; das trägt, wenn der Rückverweis in der gespeicherten Eventseite nur diesen Pool liest. Etappe A4 und A5 stehen auf diesem Branch nicht im Crawl-Plan. Der Entwurf ändert weder die Pool-Abfrage noch den Seitenspeicher, solange keine eigene Abfrage dazukommt.

**SA8 – Ankerabstand und Mockup-Link.** Die Überschriftenfolge im Kategorie-Mockup ist h1, danach h2 („Beliebte Touren“, die vier Formate, die Liste). Die Sprunglinks liegen in einer Navigation. Auf dem Handy umbrechen die Chips, die Seite läuft nicht seitlich über. Nach dem Sprung auf `#krimitour` lag die Überschrift unter der klebenden Leiste: mobil Leistenunterkante 103 px, Überschrift bei 220 px; Desktop Kopfzeile bei 73 px, Überschrift bei 203 px. Ursache ist die Summe aus dem vorhandenen `scroll-padding-top` (mobil 57 px, Desktop 84 px) und dem zusätzlichen `scroll-margin-top: 90px`. Der Abstand reicht, er ist nur größer als die Leiste. Der Rückverweis im Event-Mockup zeigt auf die lokale Datei `sammelabschnitte-kategorie.html#nachtwaechter`. Für die Umsetzung nennt der Plan den richtigen Pfad `/kategorie/stadtfuehrung#nachtwaechter`.

**SA9 – Kleinere Abweichungen in Abschnitt 2.** „1.168 kommende“ trifft die Zeilen mit `datum >= 2027-01-01`. Mit `datum_bis` ist eine weitere Zeile noch laufend (1.169). „In den nächsten 60 Tagen 623“ trifft die Startdaten bis 02.03.2027. Die Japan-Zeile „24 + 16“ mischt zwei Fenster: 24 ist der Streifzug im 60-Tage-Fenster, 16 sind alle kommenden Mochi-Termine (im 60-Tage-Fenster 7). Japan ist nicht Teil des ersten Schritts. Der Hauptplan Schritt 6 nennt Titel- und Reihenmuster; der Teilplan erkennt nur über den Titel. Im heutigen Bestand reichen die Titel.

## Prüffragen

1. 1.168 und 623 stimmen. Nachtwächter 88, Krimitour 154 und Altbier 374 stimmen als Rohzeilen aller kommenden Termine. Kulinarisch sind es 167 nach den Mustern, 168 nur mit dem nicht getroffenen Moveat. Falsche Krimi-Lesungen gibt es in dieser Kategorie nicht. Genuss trifft nur die Carlstadt-Tour. Kaiserswerth wird getroffen. Moveat, PubCrawl ohne Leerzeichen und die Zuordnung der Mochi-Tour widersprechen Tabelle und S2 (SA4, SA9).
2. Die meisten Sätze sind gedeckt, der Ton passt. „Erfundener Fall“ und die Kostproben am Carlsplatz sind in den gespeicherten Beschreibungen nicht belegt (SA5).
3. Die Abschnitte lassen sich zwischen Feinfilter und Liste setzen, ohne JSON-LD, noindex, Feinfilter oder Reihen-Chips zu ändern. Doppelte Terminzeilen auf derselben Seite sind hinnehmbar. Die Halbregel ist für Krimitour und Nachtwächter-Altstadt brauchbar und für Kulinarisch und den Nachtwächter-Sammelabschnitt so nicht (SA3).
4. Die Regeln sind noch nicht eindeutig und nicht testbar. 20 %, „ab“, `00:00`, Bündelung und „Tour“ sind offen, und Tabelle plus Mockup folgen ihnen nicht (SA2).
5. Pool ohne neue Abfrage, Schalter und Rückweg sind angelegt. Unvollständig sind Grundstellung, die Wahl zwischen 60-Tage-Pool und Fernpool und das Zählfenster (SA1, SA7). A4, A5 und der Seitenspeicher werden nicht berührt, wenn keine Abfrage dazukommt.
6. Stil und mobile Darstellung passen zum Live-CSS. h1 vor h2 und die Sprungnavigation stimmen. Der Anker bleibt unter der klebenden Leiste, mit zusätzlichem Abstand (SA8).

## Ergebnis

baufähig: nein

## Nachprüfung Fassung 2

Nachgeprüft am 01.01.2027, nur gelesen. Stand `49119ae` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`. Plan `docs/plan-sammelabschnitte-2027-01-01.md` Fassung 2, Mockup `docs/mockups/sammelabschnitte-kategorie.html`, dazu das Eventseiten-Mockup für den Rückverweis. Die Datenbank ist nur gelesen (Kategorie `stadtfuehrung`, `abgelehnt = false`). Gezählt wie die Website: Pool bis 02.03.2027, gebündelt mit `buendeln` (Titel, Tag, Ort), abgesagte Einträge dieses Pools: 0. Code und Plan unverändert. Nicht committet.

Maßstab unverändert: „baufähig: ja“ nur ohne offenen Befund hoch oder mittel.

### Stand der Befunde

**SA1 · erledigt.** Abschnitt 2, die Faktenzeile und die Abnahme zählen den 60-Tage-Pool, gebündelt. Die Zahlen der vier Formate stimmen: Nachtwächter 43, Krimitour 66, Altbier 146, Kulinarisch 77. Die Rohzahlen daneben stimmen ebenfalls: 88, 154, 375, 152. 1.168 kommende und 623 mit Start in den nächsten 60 Tagen stimmen; dazu kommt die eine noch laufende Zeile. Die Japan-Zeile derselben Tabelle ist noch die Rohzahl (SB2).

**SA2 · offen.** Tour, Bündelung, Mindestzahl, Gleichstand, Terminwahl und die Preisbeispiele „12,00 €“ → 12 und „36,50 €“ → 36,50 sind festgelegt. Die Faktenzeile nennt weder Treffpunkt noch Uhrzeit. Offen bleibt R1: „Enthält ein Preistext … ‚0 €‘“ trifft im Bestand „5,00 €“, „12,00 €“, „15,00 €“ und „36,50 €“. Die Website selbst erkennt kostenlos nur mit `istKostenlos` und einem Muster, das `0 €` als ganzen Preis verlangt. Mockup und Tabelle zeigen „ab 5 €“, „ab 15 €“ und „ab 35 €“ ohne „auch kostenlos“. Wörtlich gelesen wäre die Faktenzeile von Krimitour, Altbier und Kulinarisch falsch (SB1).

**SA3 · erledigt.** Die Halbregel und der Feinfilter-Link sind durch R5 ersetzt. Der Abschnitt ist der Einstieg zum Format, die Reihenseite bleibt die volle Terminliste einer Tour. Die Links im Mockup führen auf die Reihen der größten Touren.

**SA4 · erledigt.** Die Muster treffen Moveat über `food[ -]?(tour|hopping)`, PubCrawl über `pub ?crawl` und die Kneipen-Kult-Tour über `kneipen-?kult`. Die Ausnahme nimmt die Mochi-Tour aus den kulinarischen Touren. Kein Pool-Titel trifft zwei Formate. „Genuss“ trifft nur die Carlstadt-Tour. „Krimi“ liegt in dieser Kategorie nicht bei einer Lesung. „Nachtwächter-Führung DEKT“ liegt am 24.04. außerhalb des Pools und zählt in den 88 kommenden mit.

**SA5 · erledigt.** „Erfundener Fall“ und die Kostproben für alle Touren sind gestrichen. Die Sätze in Abschnitt 4 stehen in den gespeicherten Beschreibungen oder in den Titeln der Kö-Tour und der Kürten-Tour.

**SA6 · erledigt.** Faktenzeilen, Terminzeilen und Links im Kategorie-Mockup entsprechen R2–R5 und der Preislesart der Beispiele, nicht der wörtlichen „0 €“-Regel.

**SA7 · erledigt.** Der Schalter steht beim ersten Deploy auf `true`, Rückweg `false` plus Deploy. Der Rückverweis liest nur den 60-Tage-Pool, auch auf Eventseiten ab Tag 61.

**SA8 · erledigt.** Das zusätzliche `scroll-margin-top` fehlt im Kategorie-Mockup. Der Plan erklärt die höhere Leiste ohne Skript. Der Rückverweis im Event-Mockup zeigt weiter absichtlich auf die Mockup-Datei; der Plan nennt den Website-Pfad.

**SA9 · offen.** 1.168, die laufende Zeile, 623 und die Japan-Rohzahlen 56 und 16 stimmen. Die Pool-Spalte sagt gebündelt; die Japan-Zeile nennt für den Streifzug weiter 24. Gebündelt sind es 15 (SB2).

### Schwerpunkte

1. Die Pool-Zahlen der vier Formate und die Tourenlisten in Abschnitt 2 treffen den Bestand vom 01.01.2027. Die Muster samt Ausnahme liefern genau diese Titel. Offen ist nur die Japan-Zahl in derselben Tabelle.
2. R2–R5 sind eindeutig genug und am Mockup prüfbar. Die vier Terminzeilen und die Links stimmen, wenn „früherer nächster Eintrag“ Datum und Uhrzeit meint: die Krimi-Nebentermine um 00:00 stehen vor der Krimitour um 11:00, Kaiserswerth um 18:00 vor der Altstadt um 19:00. R1 ist so nicht eindeutig (SB1).
3. Die Aussagen in Abschnitt 4 sind gedeckt: Laterne, historisches Zentrum, Lambertuskirche, Burgplatz und Schlossturm in der Altstadt-Beschreibung; Kaiserswerth, Gassen und Kaiserpfalz dort; mysteriöser Fall, Schauspieler, Zeugen und Verdächtige, Mitermitteln oder Beobachten in der Krimitour-Beschreibung; Kö und Kürten in den Titeln; fünf Hausbrauereien und fünf Altbiere in der Safari; Anekdoten, Platt, Brauhaus und längste Theke in der Altstadt-und-Altbier-Tour; Dorf und Kneipenviertel in der Kneipen-Kult-Tour; fünf internationale Lokale und je eine Kostprobe bei Flingern; Carlsplatz im Carlstadt-Titel; Brauhaus, Bäckerei und Senfladen in der kulinarischen Seele.
4. Der Abschnitt verweist über R5 auf die Reihen. Die Eventseite verweist nur zurück, wenn das Format im 60-Tage-Pool mindestens 3 Einträge hat. Der Fernpool entscheidet nicht. Das Mockup zeigt den Link auf der Nachtwächter-Seite vom 02.01.

### Neue Befunde

#### Mittel

**SB1 – R1 liest „0 €“ und „frei“ als Teil des Preises.** Abschnitt 3.1, R1: „Enthält ein Preistext ‚kostenlos‘, ‚frei‘ oder ‚0 €‘, heißt es ‚auch kostenlos‘.“ Als Teilzeichenfolge trifft „0 €“ jeden Preis, der auf 0 und „ €“ endet. Im 60-Tage-Pool der Stadtführungen sind das unter anderem „5,00 €“, „12,00 €“, „15,00 €“, „36,50 €“, „10 €“ und „20 €“. Keiner dieser Preise ist kostenlos; der Pool enthält daneben den eigenen Preistext „kostenlos“. `istKostenlos` in `web/lib/ableitungen.ts` verlangt dafür den ganzen Preis `0 €` oder `0,00 €`. Nach dem Wortlaut zeigten Krimitour, Altbier und Kulinarisch „auch kostenlos“, obwohl alle Einträge einen Betrag haben. Das Mockup zeigt das nicht. Die Regel und das Freigabebild widersprechen sich, und ein Test mit „5,00 €“ hätte zwei mögliche Erwartungen.

#### Niedrig

**SB2 – Die Japan-Zeile zählt den Streifzug roh.** Abschnitt 2, Spalte „Einträge im Pool (60 Tage, gebündelt)“: „Streifzug Little Tokyo 24“. 24 sind die Rohzeilen bis 02.03.2027. Gebündelt bleiben 15 Einträge. Manga & Mochi bleibt 7, roh und gebündelt. Das Japanviertel ist nicht Teil des ersten Schritts; die Zahl steht trotzdem unter der gebündelten Spalte.

### Ergebnis der Nachprüfung

SA1 und SA3–SA8 sind eingearbeitet. Die Pool-Zahlen der vier Formate, die Muster, die Texte und der Rückverweis tragen. SA2 und SA9 bleiben offen. Vor der Freigabe muss R1 sagen, wann ein Preis kostenlos ist, und zwar so, dass „5,00 €“ und „15,00 €“ Beträge bleiben. Die Japan-Zahl ist die kleinere Lücke.

baufähig: nein

## Schlussprüfung Fassung 2a

Geprüft am 01.01.2027, nur gelesen. Stand `b2e566f` auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`. Plan `docs/plan-sammelabschnitte-2027-01-01.md`, Fassung 2a. Geprüft sind nur SB1, SB2 und ob die Änderung etwas Neues erzeugt. Die Datenbank ist erneut nur gelesen, Pool bis 02.03.2027, gebündelt. Code unverändert. Nicht committet.

Maßstab unverändert: „baufähig: ja“ nur ohne offenen Befund hoch oder mittel.

### SB1 · erledigt

R1 stuft einen Eintrag genau dann als kostenlos ein, wenn `istKostenlos` in `web/lib/ableitungen.ts` das tut. Die Funktion verlangt unter anderem den ganzen Preis „0 €“ oder „0,00 €“. „5,00 €“, „15,00 €“ und „20 €“ sind danach keine kostenlosen Preise. Kostenlose Einträge zählen nicht als Betrag; gibt es mindestens einen, kommt „auch kostenlos“ hinzu.

Im Pool vom 01.01.2027 ist keiner der vier Formate kostenlos. Nachtwächter 43, Krimitour 66, Altbier 146, Kulinarisch 77. Die Preise sind Beträge, leer oder „keine Preisangabe“. `istKostenlos` trifft „5,00 €“, „15,00 €“ und „20 €“ nicht, „0 €“ und „kostenlos“ schon. Im selben Pool gibt es kostenlose Stadtführungen, etwa St. Andreas und „After Work im Landtag“; keines der Muster nimmt sie in die vier Formate. Das Mockup zeigt weiter „ab 22 €“, „ab 5 €“, „ab 15 €“ und „ab 35 €“, ohne „auch kostenlos“.

### SB2 · erledigt

Die Japan-Zeile nennt in der gebündelten Spalte Streifzug Little Tokyo 15 und Manga & Mochi 7. Nachgezählt: 15 und 7. Die Rohzahlen 56 und 16 stehen weiter in der Spalte aller kommenden Termine.

### SA2 und SA9

Beide waren nur wegen SB1 und SB2 offen. Mit der neuen R1 und der gebündelten Japan-Zahl sind sie erledigt.

### Neu

Die Änderung an R4 („früherer nächster Eintrag“ heißt Datum, dann Uhrzeit) schreibt die Lesart fest, nach der das Mockup schon sortiert. Ein neuer Widerspruch entsteht daraus nicht.

Kein neuer Befund.

### Ergebnis der Schlussprüfung

SB1 und SB2 sind eingearbeitet. SA2 und SA9 sind damit erledigt. Die Freigabe der inhaltlichen Änderungen aus Fassung 2 durch den Auftraggeber steht im Plan weiter aus; das ist keine Lücke der Regeln.

baufähig: ja
