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

Status: **F1–F3 entschieden (01.01.2027). Cursor-Prüfung „freigabefähig: nein“ (Fassung 2), Nachprüfung
„freigabefähig: nein“ → Fassung 3; zweite Nachprüfung „freigabefähig: nein“ (Befunde 14–17) → Fassung 4
(Abschnitt 7); dritte Nachprüfung „freigabefähig: ja“ (Restrisiko Befund 18 bewusst in Kauf genommen). Plan vom
Auftraggeber freigegeben (01.01.2027, „Ja, Schritt 0“). Schritt 0 live seit 01.01.2027 (Deploy 53185759762, Abschnitt 8); Schritt 1 live seit 02.01.2027 (97db059); Schritt 2 live seit 02.01.2027 (e1b78e0); Schritt 3 gebaut 02.01.2027, Cursor-Prüfung offen.** Gebaut wird erst danach, Schritt für Schritt, mit Cursor-Prüfung vor dem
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

- **E1 – duesseldorf.de von der Sperrliste nehmen** (Lesen und Websuche). Die Bürgerhäuser-Adressen sind Listenseiten
  und bleiben Sammelseite (U4).

  **Fassung 2 (Cursor 4):** Der robots-Prüfer von Python wertet `*` in `Disallow` nicht aus. `robots_erlaubt` bekommt
  deshalb eine eigene Prüfung für Regeln mit `*` und `$` (Google-Regel: der längste passende Eintrag gewinnt, Allow vor
  Disallow bei gleicher Länge). Sie gilt für alle Domains und zusätzlich zu `urllib.robotparser`. Ist eine der beiden
  Prüfungen dagegen, ist die Seite gesperrt. Tests nutzen die echte robots.txt von duesseldorf.de:
  - `…/veranstaltungen?tx_foo=1` ist gesperrt;
  - `…?cHash=abc` ist gesperrt;
  - `/newsdetail/…` ist erlaubt.
- **E2 – Namen zählen nicht als Übernahme.** Der Prompt erlaubt Namen schon wörtlich. Ein zweiter
  Nachbesserungsversuch kommt dazu (heute einer). Die übrigen Prüfungen bleiben unverändert.

  **Fassung 2 (Cursor 1):** Einfache Großschreibung reicht nicht als Merkmal, weil im Deutschen jedes Substantiv groß
  beginnt. Als Name gilt deshalb nur eine **Folge von mindestens zwei unmittelbar aufeinanderfolgenden Wörtern, die in
  der Quelle großgeschrieben sind**. Dabei gelten drei Einschränkungen:
  - Ein Wort am Satz- oder Zeilenanfang zählt nicht als großgeschrieben.
  - Ein Komma trennt die Folge nicht. So bleibt „Nina Petri, Andreas Petri“ eine Namensliste.
  - Ein Punkt und Wörter wie „und“ oder „mit“ unterbrechen die Folge.

  Nur solche Wörter nimmt die Prüfung aus. Die übrigen Wörter einer übernommenen Wortfolge werden weiter am Stück
  gezählt, die Grenze bleibt 7. Beispiele, die als Tests kommen:
  - Cursors Satz „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ bleibt eine Übernahme von 9 Wörtern
    und wird verworfen. „Die“ steht am Satzanfang, „Ausstellung“, „Werke“ und „Künstler“ stehen einzeln.
  - „mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke“ wird zu „mit“ (1 Wort) und besteht.

  Dazu gibt es eine Obergrenze: Sind mehr als 40 % der Wörter eines Texts solche Namenswörter aus der Quelle, gilt die
  Ausnahme nicht.

  **Fassung 3 (Cursor-Nachprüfung, Befunde 1/10):** Eine Folge großgeschriebener Wörter reicht noch nicht. „Malerei,
  Skulptur“ oder „Öffentliche Führung“ würden sonst zu Namen. Die Regel der Fassung 2 entfällt. Ausgenommen werden nur
  noch Wörter einer **Namensliste**, und dafür müssen alle Bedingungen gelten:
  - Die Liste hat **mindestens zwei Einträge**, getrennt durch Komma, „und“ oder „&“. Die Trenner gehören zur Liste.
  - Jeder Eintrag besteht aus **2 bis 4 Wörtern**, die in der Quelle großgeschrieben sind. Ein Namenszusatz wie „von“,
    „van“ oder „de“ darf dazwischen stehen. Ein Eintrag aus einem einzigen Wort („Malerei“) ist kein Name.
  - Jeder Eintrag steht **wörtlich in der Liste `namen`**, die die KI neu im JSON mit zurückgibt: Personen, Ensembles,
    Bands aus der Quelle. „Öffentliche Führung“ oder „Große Ausstellung“ gehören nicht dorthin; ein Eintrag, der dort
    fehlt, nimmt die ganze Liste aus der Ausnahme.
  - Die Großschreibung wird am **Quelltext vor dem Kleinschreiben** geprüft. Die heutige Prüfung schreibt alles klein
    (`pipeline/beschreibung_quellen.py`, Wortzerlegung); die Ausnahme wird vorher bestimmt.

  Einzelne Namen („mit Nina Petri in der Rolle …“) sind nicht ausgenommen, wie heute. Der Rest der Wortfolge zählt
  weiter am Stück, die Grenze bleibt 7, die 40-%-Grenze bleibt. Tests:
  - „Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss.“ → 9 Wörter, verworfen (Einträge aus je einem
    Wort).
  - „Bald beginnt die Öffentliche Führung durch das Atelier.“ → 8 Wörter, verworfen (keine Liste).
  - Ein wörtlicher Satz mit „Große Ausstellung, Öffentliche Führung“ → verworfen (nicht in `namen`).
  - „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ → verworfen.
  - „mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke“ mit allen vier in `namen` → besteht.
  - Dieselbe Besetzungsliste, ein Name fehlt in `namen` → verworfen.

  **Fassung 4 (zweite Nachprüfung, Befunde 14/16):** Fassung 3 ließ noch Sätze durch, die aus einer Namensliste und
  wenigen eigenen Wörtern bestehen, etwa „Heute Abend spielen Anna Schmidt, Peter Wolf im Hof.“ Deshalb gilt
  zusätzlich:
  - **Höchstens 3 andere Wörter.** Eine wörtlich übernommene Folge mit Namensliste besteht nur, wenn außer den
    Listenwörtern höchstens 3 weitere Wörter aus der Quelle übernommen sind, zum Beispiel „mit“, „Regie:“ oder
    „sowie“. Sonst zählt die ganze Folge ohne Ausnahme gegen die Grenze 7.
    - „Heute Abend spielen Anna Schmidt, Peter Wolf im Hof.“ hat außer den Namen 5 Wörter und wird verworfen.
    - „Mit Bernhard Bettermann und Nina Petri beginnt der Abend im Foyer.“ hat 6 und wird verworfen.
    - „mit Bernhard Bettermann, Nina Petri, …“ hat 1 und besteht.
  - **`namen` wird nicht blind übernommen.** Ein Eintrag zählt nur, wenn er wörtlich im Quelltext steht. Er zählt auch
    nicht, wenn eines seiner Wörter auf einer festen Liste allgemeiner Wörter steht, etwa Führung, Ausstellung,
    Konzert, Lesung, Workshop, Vortrag, Kurs, Markt, Party, Abend, Programm oder Bühne, ebenfalls mit Test.
  - **Was eine falsche KI-Angabe noch kosten kann:** Sie öffnet höchstens eine Folge aus mindestens zwei Einträgen zu
    2–4 großgeschriebenen Wörtern und höchstens 3 weiteren Wörtern. Das ist eine Aufzählung, kein übernommener
    Satz. Dieses Restrisiko nehme ich in Kauf.
  - **Kurze Texte:** Die 40-%-Grenze bleibt. Ein sehr kurzer Text, der fast nur aus einer Besetzungsliste besteht,
    wird weiter verworfen. Das ist gewollt, denn so ein Text beschreibt das Stück nicht. U2 betrifft die normalen
    Texte von 400–1.200 Zeichen, dort liegt der Namensanteil weit unter 40 %.
- **E3 – Einheitlicher Nachversuch.** Ein Termin ohne Text oder mit kurzem Text (< 200 Zeichen, ohne Quelltext) gilt
  wieder als offen, wenn seine letzte Suche 30 Tage oder länger zurückliegt und der Termin noch kommt. Ausgenommen sind
  Sammelseiten und von robots gesperrte Seiten. Einmalig nach dem Livegang von E1/E2 setzt eine SQL
  `beschreibung_gesucht_am` für die heute Leeren zurück, damit U1/U2 sofort wirken.

  **Fassung 3 (Cursor-Nachprüfung, Befund 5):** Der Nachversuch öffnet auch Termine mit `beschreibung_vorjahr = true`,
  gleiche 30-Tage-Regel. Ein Vorjahrestext wird nur durch einen Text mit `vorjahr = false` ersetzt. Meldet die Seite
  weiter das Vorjahr, bleibt der Text, und nur `beschreibung_gesucht_am` wird neu gesetzt.
- **E4 – Neue Events zuerst, egal welches Datum (Wunsch des Auftraggebers).** Reihenfolge im Lauf:
  1. im Lauf neu aufgenommene Termine, alle Daten. **Fassung 2 (Cursor 8):** „Neu“ heißt `erstellt_am ≥ lauf_start`
     (Beginn des Laufs in `main.py`, derselbe Zeitpunkt wie für IndexNow). Der Altwert `status = neu` zählt nicht.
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
  (`beschreibung_quelle`) oder ein Redaktionstext ist. Redaktionsfelder werden nie überschrieben.

  **Fassung 2 (Cursor 2):** Reihe, Titel und Ort allein reichen nicht, „Öffentliche Führung“ bildet eine Reihe über
  alle Ausstellungen. Dazu kommt deshalb eine der beiden Bedingungen:
  - (a) **Gleiche Seite:** Der Termin hat eine eigene Event-Seite (`quelle_url`), und sie ist nach `_seiten_pfad`
    dieselbe Seite wie die Quelle des Textes (`beschreibung_quelle`) oder wie die `quelle_url` des Geschwisters.
    Kunstpalast-Führungen zu verschiedenen Ausstellungen haben verschiedene Seiten und bleiben getrennt.
  - (b) **Eindeutig:** Der Termin hat keine eigene Event-Seite, etwa weil er von Rausgegangen, einem Aggregator oder
    einer Sammelseite stammt. Dann darf es in der Gruppe nur **einen** Quelltext geben, also eine einzige
    `beschreibung_quelle`. Der Titel hat mindestens zwei Kernwörter und steht nicht in `_GENERISCHE_TITEL`; dort
    kommen allgemeine Wörter wie „Führung“, „Öffentliche Führung“, „Kuratorenführung“, „Familienführung“ und
    „Sonntagsführung“ dazu.

  Gibt es zwei verschiedene Texte, wird nichts übertragen. Übertragene Texte bekommen die `beschreibung_quelle` des
  Geschwisters, dadurch bleibt nachvollziehbar, woher sie stammen. Vor dem Livegang lege ich die Liste aller
  Übertragungen vor (Titel, Ort, Quelle des Textes), und Cursor prüft sie. Nach meiner Zählung sind es höchstens
  ≈ 410 Termine; die Zahl sinkt durch (a) und (b).

  **Fassung 3 (Cursor-Nachprüfung, Befunde 2/11):** „Nur ein Quelltext in der Gruppe“ schützt nicht vor wechselndem
  Programm. Bei „Jazzfrühschoppen“ mit einer Seite je Termin und nur einem Text würde (b) diesen Text übertragen.
  (b) wird deshalb ersetzt:
  - **(b) Serienseite:** Der Termin hat keine eigene Event-Seite. Übertragen wird nur, wenn der Quelltext von einer
    Seite stammt, auf die **mindestens zwei Geschwister mit eigener Seite** verweisen (nach `_seiten_pfad` gleich), und
    **kein Geschwister mit eigener Seite auf eine andere** verweist. Dann führt das Haus alle Termine auf einer Seite,
    und die Seite beschreibt die Reihe, nicht einen einzelnen Abend.
  - Hat jeder Termin seine eigene Seite, wie beim „Jazzfrühschoppen“ mit wechselndem Programm, wird nichts übertragen.
  - Die Bedingungen „nur ein Quelltext“, mindestens zwei Kernwörter und die erweiterte `_GENERISCHE_TITEL` bleiben als
    zusätzliche Sperre.

  (a) bleibt: Ist die eigene Seite des Termins dieselbe wie die Quelle des Textes, gilt genau die Annahme, die das
  Stück heute schon macht, nämlich ein Text für alle Termine einer Seite, nur jetzt über Quellen hinweg. Die Prüfliste
  vor dem Livegang bleibt zusätzlich, ist aber nicht mehr die einzige Sicherung. Die Tests decken ab: Führungen zu
  verschiedenen Ausstellungen (getrennt), Jazzfrühschoppen mit Seite je Termin (getrennt), Reihe mit einer Serienseite
  und einem Rausgegangen-Termin ohne Seite (übertragen).

  **Fassung 4 (zweite Nachprüfung, Befund 15): Wann hat ein Termin eine eigene Event-Seite?** Für E6 gilt das, wenn
  alle drei Bedingungen erfüllt sind:
  - Die Quelle hat Rang 1 oder 2, also Haus oder Ticketverkauf nach `rang_gespeichert(quelle_name, quelle_url)` in
    `pipeline/quellen_rang.py`. Dieselbe Grenze nutzt heute die Fern-Auswahl.
  - `quelle_url` ist gesetzt.
  - Ihr Pfad ist keine Sammelseite nach `sammel_pfade`.

  Alles andere zählt als **ohne eigene Seite**: Rausgegangen (Rang 5, auch an der URL erkannt), Aggregatoren wie
  PRINZ und AllEvents (Rang 4), Portale wie VisitDüsseldorf und Kulturportal (Rang 3) sowie Häuser mit Sammelseite.
  `url_ist_eigen` aus der Dublettenerkennung gilt hier bewusst nicht, denn es hält auch Rausgegangen-Adressen für
  eigene Seiten. Ein Rausgegangen-Termin fällt damit unter (b) und bekommt den Text, wenn die Geschwister des Hauses
  eine gemeinsame Serienseite haben. Tests:
  - Rausgegangen-Termin → ohne eigene Seite;
  - Haus-Termin auf einer Sammelseite → ohne eigene Seite;
  - Haus-Termin mit Stückseite → eigene Seite.
- **E7 – Stück ohne Termin-Pfad.** `_seiten_pfad` entfernt auch `TT-MM-JJJJ(_HH-MM)`-Segmente. Dann wird Theater an der
  Kö einmal je Stück gelesen.
- **E8 – Fettschrift in neuen Texten.** Der Prompt verlangt je Text 3–6 Hervorhebungen mit `**…**`. Hervorgehoben
  werden Schlagwörter oder kurze Wortgruppen wie Namen, Programmpunkte oder Besonderheiten, nie ganze Sätze. Innerhalb
  der Sternchen stehen keine Gender-Sternchen. 168 Texte im Bestand enthalten einzelne `*`, etwa „Künstler*innen“.
  Eine Prüfung im Code kommt dazu: Nach dem Entfernen der paarigen `**…**` darf kein `**` übrig bleiben, und es dürfen
  höchstens 8 Hervorhebungen sein. Sonst werden alle `**` entfernt, der Text bleibt erhalten. Die Belegprüfung und die
  Übernahmeprüfung laufen wie bisher ohne Sternchen.
- **E9 – Anzeige.** Die Eventseite zeigt Fett für alle Event-Texte (`BeschreibungText fett`). Der Admin zeigt die
  Sternchen im Textfeld, so wie bei den Weihnachtsmärkten.

  **Fassung 2 (Cursor 6):**
  - **Nur unsere Texte tragen `**`.** Beim Speichern entfernt `database/client.py` in Scraper-Texten jedes `**`, an
    derselben Stelle wie die unsichtbaren Zeichen. Nur `pipeline/beschreibung_quellen.py` und die Redaktion schreiben
    Sternchen. Im Bestand gibt es heute keinen Text mit `**` (geprüft 01.01.); die Reset-SQL aus E3 prüft das noch einmal.
  - **`ohneFett` wird strenger.** Nach den Paaren entfernt es auch übrig gebliebene `**`. Einzelne `*`, etwa in
    Gender-Sternchen, bleiben stehen.
  - **Vollständige Liste der Klartext-Stellen.** Sie bekommen alle `ohneFett` bzw. die Python-Entsprechung:
    - Social-Auswahl: eigenes `kurzBeschreibung` in `web/lib/social/konfig.ts`;
    - JSON-LD-Rückfall `?? e.beschreibung` in `web/lib/json-ld.ts`;
    - in `web/lib/ableitungen.ts` Suche (`sucheTrifft`), `themaPasst`, Längenwertung, `sprachtreffer`, `istStamm`;
    - Symbolbild;
    - Python-Eingaben Magazin, Bekanntheit, Unterkategorien;
    - die Kürzung „beschreibung_kurz“ in `pipeline/social.py`, falls sie Rohtext erhält.
  - **Ein Wächter-Test** durchsucht `web/app`, `web/lib` und `web/components` nach `.beschreibung` von Events. Er
    schlägt fehl, wenn eine Stelle außerhalb einer kurzen Erlaubnisliste den Rohtext nutzt, ohne `ohneFett` oder
    `kurzBeschreibung`. Erlaubt sind `BeschreibungText`, das Admin-Textfeld und das Laden der Daten. So fällt eine
    neue Stelle später auf.

  **Fassung 3 (Cursor-Nachprüfung, Befunde 6/13):**
  - **Meldungen:** `freigeben` in `web/app/api/admin/meldungen/route.ts` entfernt `**` aus dem Meldetext, bevor
    `eventEinfuegen` die Zeile anlegt, mit derselben Regel wie `ohneFett`, und bekommt dafür einen Test. Die Redaktion
    darf `**` setzen, das ist gewollt. Meldende dürfen es nicht.
  - **Social-Auswahl:** `kurzBeschreibung` in `web/lib/social/konfig.ts` ruft zuerst `ohneFett` auf und kürzt dann,
    ebenfalls mit Test. Erst danach gilt die Erlaubnis des Wächter-Tests für diese Funktion.
  - **Schreibweg F1:** F1 schreibt wie `beschreibung_quellen.py` direkt in die Tabelle, nie über `events_speichern`.
    Sonst entfernte `client.py` die neuen Sternchen wieder.
  - Alle Schreibwege für `events.beschreibung` auf einen Blick:
    - Scraper über `events_speichern`: `**` wird entfernt.
    - `beschreibung_quellen.py` und F1: `**` bleibt.
    - Redaktion im Admin: `**` bleibt.
    - Meldungen: `**` wird entfernt.
    - **Fassung 4 (Befund 17):** Der Handweg `pipeline/quellen_nachziehen.py` entfernt `**` ebenfalls, und zwar in
      `_anreicherungs_update_bauen`, mit derselben Funktion wie `client.py`. Dazu kommt ein Test. Kategorisierung,
      Dublettenübernahme und Rückgängig setzen keine neuen Sternchen (zweite Nachprüfung).

- **E10 – Kachel im Cockpit.** Sie steht oben im Admin-Cockpit in der Reihe der Kennzahlen, neben „Events heute“ und
  „nächste 7 Tage“. Inhalt:
  - groß die Zahl der sichtbaren künftigen Termine ohne Beschreibung, laufende Ausstellungen eingeschlossen;
  - darunter „von N (x %) – davon nächste 60 Tage: M · + K sehr kurz“.

  Dazu kommt ein Eintrag unter „Zu erledigen“ wie bei „Events ohne Bild (7 Tage)“: „Events ohne Beschreibung
  (7 Tage)“, gelb ab 1. Die Kachel zeigt den Fortschritt dieses Plans und kommt deshalb als erster Schritt.

  **Fassung 2 (Cursor 3):** Der Event-Pool des Cockpits reicht nur 60 Tage und bündelt Termine. Die Zahlen kommen
  deshalb **aus einer SQL-Funktion**, nicht aus dem Pool:
  - **Funktion:** `public.admin_beschreibung_zahlen()` in `database/beschreibung_zahlen_2027-01-xx.sql`, die du
    ausführst. Sie ist `security definer` und nur für die Service-Rolle freigegeben. Das Cockpit ruft sie per RPC auf.
  - **Gezählt werden Zeilen**, also Termine, nicht gebündelt:
    - sichtbar heißt `abgelehnt = false`;
    - künftig heißt `datum ≥ heute` oder `datum_bis ≥ heute`, dadurch zählen laufende Ausstellungen und Dauerangebote
      mit;
    - „heute“ ist das Datum in Europe/Berlin.
  - **Ohne Text** heißt `beschreibung` ist null oder nach `btrim` leer. **Sehr kurz** heißt 1–79 Zeichen nach `btrim`
    und ohne `**`.
  - **Rückgabe:** `gesamt`, `ohne`, `ohne_60` (Beginn oder Laufzeit in den nächsten 60 Tagen), `ohne_7` (für „Zu
    erledigen“, gleiche Regel mit 7 Tagen) und `kurz`.
  - **Ohne Funktion:** Fehlt sie noch, zeigt die Kachel „–“ und den Hinweis „SQL ausstehend“. Das Cockpit bleibt
    heil.

  **Eventliste:** Der neue Filter `ohne_beschreibung` heißt `beschreibung is null or beschreibung = ''` (reine
  Leerzeichen kommen im Bestand nicht vor, das prüft die SQL mit). Er kommt in `LISTEN_FILTER` und in
  `web/app/api/admin/events/route.ts`. Der Klick von der großen Kachel führt auf
  `/admin/events?filter=ohne_beschreibung&von=<heute>&bis=<heute + 2 Jahre>`, der Eintrag „Zu erledigen“ auf die
  7-Tage-Liste. Die Liste nimmt bei `von`/`bis` laufende Termine schon mit (`datum ≤ bis` und `datum ≥ von` oder
  `datum_bis ≥ von`, `abgelehnt = false`, geprüft in `route.ts`). Mit dieser Spanne zählt sie damit dieselben Zeilen
  wie die Funktion.

  **Fassung 3 (Cursor-Nachprüfung, Befunde 9/12):**
  - **Rechte wie bei `admin_cockpit_zahlen`** (`database/admin_cockpit_2026-11-23.sql`). Das Cockpit ruft RPCs mit dem
    Token des Admins auf, „nur Service-Rolle“ aus Fassung 2 entfällt deshalb. Die Funktion ist:
    - `SECURITY DEFINER`, `STABLE`, mit `SET search_path = public, pg_temp` und Eigentümer `postgres`;
    - am Anfang mit `IF NOT public.ist_admin() THEN RAISE EXCEPTION … USING ERRCODE = '42501'` abgesichert;
    - mit `REVOKE EXECUTE … FROM PUBLIC, anon` und `GRANT EXECUTE … TO authenticated` freigegeben.

    Sie liefert nur Zahlen, keine Inhalte. Der Kontrollblock prüft `sicherheit = definer`, `anon_darf = false` und
    `authenticated_darf = true`.
  - **Dieselben Grenzen wie die Liste.** Die Funktion zählt nur `datum ≤ heute + 2 Jahre`, die Obergrenze des Links.
    `ohne_7` zählt `datum ≤ heute + 6`, der Eintrag „Zu erledigen“ verlinkt `von=<heute>&bis=<heute + 6>`, so wie
    `eventLuecken` die Woche zählt. `ohne_60` ist nur eine Teilzahl der Kachel und hat keinen eigenen Link.
  - **Derselbe Leer-Test.** „Ohne Text“ heißt in der Funktion wie in der Liste `beschreibung is null or
    beschreibung = ''`, ohne `btrim`. Teil 1 der SQL zeigt, wie viele Zeilen nur aus Leerzeichen bestehen und wie viele
    nach heute + 2 Jahre beginnen, erwartet jeweils 0.
  - **Dasselbe „heute“.** Die Website berechnet `<heute>` für den Link mit demselben Berliner Datum wie das Cockpit
    (`pool.heute`). „Heute + 2 Jahre“ bilden SQL und TypeScript auf dieselbe Weise, gleiches Datum zwei Jahre später, am
    29.02. der 28.02. Ein Test hält das fest.
    **Fassung 4:** `Date.setUTCFullYear` ergäbe vom 29.02.2028 aus den 01.03.2030. Die TypeScript-Rechnung begrenzt
    den Tag deshalb auf den letzten Tag des Zielmonats. Der Test prüft 2028-02-29 → 2030-02-28 und zum Vergleich
    2027-01-01 → 2029-01-01.

## 3. Fragen an den Auftraggeber (entschieden 01.01.2027: „Ja, wie empfohlen“)

Entschieden: **F1 a** (nur Fett nachtragen), **F2 ja** (Vorjahrestexte ohne Daten), **F3 ja** (zuerst Savoy und FLiN).


- **F1 – Fett für die vorhandenen ≈ 3.000 Texte?**
  - Vorschlag a: **Nur Fett nachtragen.** Die KI bekommt den fertigen Text und setzt nur `**`. Der Code prüft, dass der
    Text ohne Sternchen Zeichen für Zeichen gleich bleibt; sonst bleibt der alte Text stehen. Die Quellen werden nicht
    neu gelesen. Die Kosten sind klein, einige Dollar (genaue Zahl aus dem Probelauf).

    **Fassung 2 (Cursor 7), genaue Regel:**
    - **Bearbeitet werden** nur Texte ohne `**` und mit `beschreibung_quelle` oder von der Redaktion. Redaktionstexte
      nur, wenn das Feld nicht geschützt ist (`redaktion_felder`).
    - **Prüfung:** `ohne_fett(neu)` nimmt genau die Paare `**…**` heraus, wie `ohneFett` auf der Website. Das Ergebnis
      muss **Zeichen für Zeichen gleich** dem alten Text sein, auch bei Leerraum und Zeilenumbrüchen. Nach den Paaren
      darf kein `**` übrig sein, und es sind 1–8 Hervorhebungen erlaubt. Sonst bleibt der alte Text.
    - **Gleiche Funktion auf beiden Seiten:** Python und TypeScript nutzen denselben Ausdruck. Ein gemeinsamer Satz von
      Testfällen in beiden Sprachen stellt das sicher.
  - b: Komplett neu schreiben. Das ist teurer und bringt neue Fehlerquellen, für Fett ist es nicht nötig.
  - c: Nur neue Texte bekommen Fett.
  - Ich empfehle **a**.
- **F2 – Vorjahrestexte (U3).** Darf ein Text aus einer Seite entstehen, die dieselbe jährliche Veranstaltung mit den
  Daten des Vorjahres beschreibt? Dafür gelten zwei Bedingungen: Der neue Text nennt keine Daten oder Jahre, und die
  Seite ist die Eventseite derselben Quelle. Ich empfehle **ja**. Datum und Uhrzeit zeigt die Seite ohnehin aus
  unseren Daten.

  **Fassung 2 (Cursor 5), strenger als beschlossen:** Die Bedingung „keine Daten“ allein lässt Monate und das
  Programm des Vorjahres durch. Deshalb gilt:
  - **Kennzeichnung:** Die KI meldet solche Fälle ausdrücklich (`vorjahr = true`).
  - **Inhalt:** Sie beschreibt dann nur, **was die Veranstaltung ist**: Art, Thema, Zielgruppe, Ort, Charakter. Es
    kommen keine Programmpunkte, Mitwirkenden, Preise, Öffnungszeiten oder Anzahlen vor, denn die können sich seit dem
    Vorjahr geändert haben.
  - **Prüfung im Code:** Der Text darf keine Jahreszahl, kein Datum, keinen Monats- oder Wochentagsnamen und keine
    Wörter wie „Vorjahr“, „letztes/nächstes Jahr“, „diesmal“ oder „erstmals“ enthalten. Sonst wird er verworfen.
  - **Nachversuch:** Diese Texte werden markiert, mit der neuen Spalte `events.beschreibung_vorjahr` (boolean) aus
    derselben SQL wie E10. Der Nachversuch aus E3 öffnet sie nach 30 Tagen wieder. Sobald die Seite den Text des
    neuen Jahres trägt, ersetzt ein normaler Text den Vorjahrestext.

  Das ist enger als deine Antwort „ja“, aber im selben Sinn. Bist du damit nicht einverstanden, bleibt es bei
  `passt = false` für solche Seiten.
- **F3 – Häuser ohne Stückseite (U4: Savoy, KaBARett FLiN, Bürgerhäuser).** Soll ich je Haus prüfen, ob es doch eine
  Einzelseite oder einen Text in der Liste gibt, und den Scraper erweitern? Das wäre ein eigener Schritt 6 mit
  Cursor-Prüfung. FLiN hat Crawl-delay 10, dort kosten Einzelseiten spürbar Laufzeit. Ich empfehle **ja, zuerst
  Savoy und FLiN**.

---

## 4. Schritte

| Schritt | Inhalt | Wirkt auf |
|---|---|---|
| 0 | E10 Cockpit-Kachel (SQL-Funktion + Spalte `beschreibung_vorjahr`) + Filter `ohne_beschreibung` | Überblick |
| 1 | E1 + E2 + E7 + F2 (Lesen und Prüfen), Tests, Probelauf 30 Stücke ohne Schreiben | U1, U2, U3, Kö |
| 2 | E8 + E9 (Fettschrift neue Texte, Anzeige, Sternchen in Klartext entfernen), Tests | Fett |
| 3 | E3 + E4 (Nachversuch, neue zuerst, Fenster-Grenze weg) + Reset-SQL | U5, U6 |
| 4 | E6 Reihen ergänzen (mit Prüfliste vorab) | U7 |
| 5 | E5 Nachhol-Workflow, Läufe nach OK | Rückstand |
| 6 | F1 a: Fett für vorhandene Texte (Probe 30, dann alle, nach OK) | Fett Bestand |
| 7 | F3: Savoy, FLiN, Bürgerhäuser (je Haus) | U4 |

Jeder Schritt bekommt eine Cursor-Prüfung und geht erst danach live. Schritt 0 ist unabhängig und kann sofort nach
der Freigabe live gehen. Die Schritte 1 bis 3 können in einem Push live
gehen, wenn Cursor sie gemeinsam prüft. Schritt 1 geht erst live, wenn die SQL aus Schritt 0 ausgeführt ist, denn
F2 schreibt die Spalte `beschreibung_vorjahr` (Fassung 3).

## 5. Abnahme

- Nach Schritt 1 bis 5: Die Zahl der sichtbaren Termine ohne Text sinkt von 2.118 auf unter 700, der Rest sind
  überwiegend Sammelseiten (U4) und Rausgegangen ohne auffindbare Quelle.
- Im nächsten Scraper-Lauf bekommen neu aufgenommene Events im Ausblick ihren Text im selben Lauf (Logzeile je Gruppe:
  neu / nah / Rückstand).
- Stichprobe von 20 neuen Texten: keine erfundenen Fakten, 3–6 fette Schlagwörter, Fett auf der Eventseite sichtbar,
  in der Google-Vorschau (Meta-Description) keine Sternchen.
- Der Lauf bleibt unter 200 Minuten.
- Die Cockpit-Kachel zeigt dieselbe Zahl wie eine Zählung in der DB, weil beide über dieselbe SQL-Funktion laufen. Ein
  Klick führt auf die gefilterte Eventliste im Zeitraum ab heute.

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

## 7. Cursor-Prüfung des Plans und Fassung 2

Bericht `docs/cursor-pruefung-plan-beschreibungen-2027-01-01.md` (01.01.2027, Commit 770b41c): „freigabefähig: nein“.
U1–U7 treffen laut Bericht den Code, und die Zeitbudgets halten. Die acht Befunde sind eingearbeitet, jeweils als
„Fassung 2“ am Punkt:

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 1 Großschreibung ist keine Namensprüfung | hoch | E2 (Namensfolgen ≥ 2 Wörter, Satzanfang zählt nicht, 40-%-Grenze, Tests) |
| 2 Reihe + Titel + Ort reicht nicht | hoch | E6 (gleiche Seite oder eindeutiger Quelltext, generische Titel, Prüfliste) |
| 3 Event-Pool zählt nur 60 Tage, gebündelt | hoch | E10 (SQL-Funktion, Zeilen, Regeln benannt, Liste mit Zeitraum) |
| 4 robots-Prüfer kennt `*` nicht | mittel | E1 (eigene Wildcard-Prüfung, Tests) |
| 5 Vorjahresseiten: Monate, altes Programm | mittel | F2 (Kennzeichnung, nur „was es ist“, Wortprüfung, Nachversuch) |
| 6 Klartext-Stellen unvollständig, Scraper-`**` | mittel | E9 (Scraper-`**` beim Speichern entfernen, Liste, Wächter-Test) |
| 7 Gleichheitsprüfung F1 a nicht festgelegt | niedrig | F1 (genaue Regel, gemeinsame Testfälle) |
| 8 „neu aufgenommen“ nicht definiert | niedrig | E4 (`erstellt_am ≥ lauf_start`) |

### Nachprüfung und Fassung 3

Die Nachprüfung steht im selben Bericht (Abschnitt „Nachprüfung“, Commit ce14b3c) und lautet „freigabefähig: nein“.
Geschlossen sind die Befunde 4, 5, 7 und 8. Offen oder neu sind die folgenden, eingearbeitet als „Fassung 3“ am Punkt:

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 9 Funktion nur Service-Rolle, Cockpit ruft mit Admin-Token | hoch | E10 (Rechte wie `admin_cockpit_zahlen`: `ist_admin()`, REVOKE anon, GRANT authenticated) |
| 1/10 Komma und zwei Substantive werden zur Namensfolge | mittel | E2 (nur Namenslisten: ≥ 2 Einträge zu 2–4 Wörtern, jeder Eintrag in `namen` der KI) |
| 2/11 Ein Quelltext wird auf wechselndes Programm übertragen | mittel | E6 ((b) nur von einer Serienseite, auf die ≥ 2 Geschwister verweisen und kein anderes) |
| 12 Obergrenze und Leer-Test von Liste und Funktion verschieden | niedrig | E10 (≤ heute + 2 Jahre, `= ''` in beiden, 7 Tage = heute + 6) |
| 6/13 Meldetexte und Social-`kurzBeschreibung` behalten `**` | niedrig | E9 (Meldung entfernt `**`, Social ruft `ohneFett`, Schreibwege-Liste) |
| 5 (Hinweis) E3 öffnet Vorjahrestexte nicht | – | E3 (Nachversuch auch für `beschreibung_vorjahr`) |

### Zweite Nachprüfung und Fassung 4

Die zweite Nachprüfung (Commit ce5da2e) lautet „freigabefähig: nein“. Geschlossen sind die Befunde 5, 6/13, 9 und 12.
Offen oder neu sind die folgenden, eingearbeitet als „Fassung 4“:

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 14 Satz aus Namensliste + ≤ 7 eigenen Wörtern besteht | mittel | E2 (höchstens 3 andere Wörter neben der Liste) |
| 15 Unklar, wann ein Termin eine eigene Seite hat | mittel | E6 (Rang 1–2, `quelle_url` gesetzt, keine Sammelseite; Rausgegangen/Portale/Aggregatoren ohne) |
| 16 `namen` kommt von derselben KI | niedrig | E2 (Eintrag muss im Quelltext stehen, keine allgemeinen Wörter, Restrisiko begrenzt) |
| 17 `quellen_nachziehen` entfernt `**` nicht | niedrig | E9 (gleiche Funktion in `_anreicherungs_update_bauen`) |
| 12 (Hinweis) `setUTCFullYear` am 29.02. | – | E10 (Tag auf Monatsende begrenzen, Test) |

## 8. Umsetzung

### Schritt 0 – Cockpit-Kachel (live 01.01.2027, Deploy 53185759762)

- **SQL** `database/beschreibung_zahlen_2027-01-01.sql`:
  - Spalte `events.beschreibung_vorjahr` (boolean, not null, Standard false);
  - Funktion `admin_beschreibung_zahlen()` mit den Rechten wie `admin_cockpit_zahlen`;
  - Teil 1 zeigt Leerzeichen-Texte, Termine nach heute + 2 Jahre und Texte mit `**`, erwartet jeweils 0;
  - Kontrollblock mit drei „ok“-Zeilen.
- **Cockpit:**
  - `web/lib/admin/beschreibung-zahlen.ts` liest die Antwort und erkennt eine fehlende Funktion (PGRST202/42883 →
    „SQL ausstehend“). Daraus entstehen die Links und der Eintrag „Events ohne Beschreibung (7 Tage)“.
  - `web/lib/admin/cockpit.ts` ruft die Funktion auf, `web/app/admin/cockpit.tsx` zeigt die Kachel neben „nächste
    7 Tage“.
- **Eventliste:** Filter `ohne_beschreibung`, also `beschreibung.is.null` oder `beschreibung.eq.` (in `LISTEN_FILTER`,
  der Route und den Chips). Der Kopf der Liste nennt das Jahr, wenn `von` und `bis` in verschiedenen Jahren liegen.
- **Live-Probe, lesend mit anon, 01.01.:** Die Listenregel zählt 5.163 sichtbare künftige Termine bis heute + 2 Jahre,
  davon 2.118 ohne Text. Das passt zu den Befunden in Abschnitt 1.
- **Tests:** `web/tests/admin-beschreibung-zahlen.test.ts` (15 Tests); Web gesamt 1.696 grün, ESLint ohne neue
  Warnung, `tsc` ohne neue Fehler.

**D1 – Grenzdaten aus der Funktion statt TypeScript-Rechnung (Abweichung von E10, Fassungen 3/4).** Die Funktion gibt
`heute`, `bis` (heute + 2 Jahre) und `bis_7` (heute + 6) mit zurück. Die Website baut die Links nur daraus und
rechnet selbst nicht. So gibt es nur eine Rechnung, die in PostgreSQL. Die Falle mit `setUTCFullYear` am 29.02. kann
deshalb nicht auftreten. Der Test hält fest, dass der Link am 29.02.2028 das Datum der Funktion übernimmt
(2030-02-28). Ohne Funktion gibt es keine Zahl und keinen Link, also auch kein eigenes Datum.

**Prompt für die Cursor-Prüfung von Schritt 0:**

```
Prüfe Schritt 0 des Plans docs/plan-beschreibungen-2027-01-01.md (Abschnitt 8, E10 mit Fassungen 2–4) auf Branch
claude/fork-scraper-6874a2. Kein Code ändern.
Dateien: database/beschreibung_zahlen_2027-01-01.sql, web/lib/admin/beschreibung-zahlen.ts, web/lib/admin/cockpit.ts,
web/app/admin/cockpit.tsx, web/lib/admin/events.ts (LISTEN_FILTER), web/app/api/admin/events/route.ts,
web/app/admin/events/liste.tsx, web/tests/admin-beschreibung-zahlen.test.ts.
- SQL: Rechte wie database/admin_cockpit_2026-11-23.sql (definer, search_path, ist_admin(), REVOKE PUBLIC/anon, GRANT
  authenticated)? Wiederholbar? Ist ADD COLUMN … NOT NULL DEFAULT false auf events unbedenklich? Prüft der
  Kontrollblock das Richtige?
- Zählen Funktion und Liste (filter=ohne_beschreibung, von/bis aus der Funktion) dieselben Zeilen: abgelehnt = false,
  datum ≤ bis, datum ≥ heute oder datum_bis ≥ heute, null oder ''? Verträgt sich das zweite .or() mit dem Datums-.or()?
- D1: Links aus den Grenzdaten der Funktion statt eigener Rechnung – ist das dicht, auch am 29.02.?
- Cockpit: Bleibt es heil, wenn die Funktion fehlt (PGRST202/42883) oder einen anderen Fehler liefert?
Bericht nach docs/cursor-pruefung-beschreibungen-schritt0-2027-01-01.md, Befunde mit Schwere, am Ende „pushfähig: ja/nein“.
```

### Schritt 1 – Lesen und Prüfen (gebaut 01.01.2027, Cursor „nein“, nachgebessert 02.01.2027, Nachprüfung „ja“, Restrisiko geschlossen, zweite Nachprüfung „nein“, nachgebessert, dritte Nachprüfung „ja“, live 02.01.2027)

**Live 02.01.2027** (Merge 97db059, Deploy 53297194400 success). Wirkt ab dem nächsten Scraper-Lauf (03.01.).
Restpunkte der dritten Nachprüfung (niedrig) kommen in Schritt 2: Punkt 6 bloße Spanne „10–18“ ohne Vorwort,
Punkt 7 Fehlalarme ohne Einheit („FSK ab 12“, „Kinder ab 3“, „jeden Monat“).

**D5 – Restrisiko der Nachprüfung geschlossen** (auf Wunsch des Auftraggebers vor dem Livegang):
- `vorjahr_verstoesse` findet zusätzlich:
  - Zeitspannen ohne „Uhr“ („von 10 bis 18“, „10–18“, „ab 19“, „um 20“). Alter, Preise und Anzahlen wie „ab 6
    Jahren“, „ab 12 Euro“ oder „bis 20 Personen“ bleiben frei.
  - Tageszeiten („jeden Tag“, „jeden Abend“, „abends“, „tagsüber“).
  - Feiertage als Zeitangabe („zu Ostern“, „an Weihnachten“, „Adventszeit“, „Osterferien“, „Rosenmontag“).
    Namen wie „Weihnachtsmarkt“, „Osterausstellung“ oder „Karnevalssitzung“ bleiben frei.
- Dazu gibt es Tests mit Gegenbeispielen, alle 1.717 Python-Tests sind grün.

**D6 – Nach der zweiten Nachprüfung** (Befund mittel): Die Spanne „von … bis …“ nimmt jetzt dieselben Ausnahmen
wie „ab/bis/um …“ (gemeinsame Konstante `_KEINE_ZEIT`: Jahre, Euro, Prozent, Personen, Minuten, Stunden …). „Für
Kinder von 6 bis 12 Jahren“, „Tickets von 10 bis 20 Euro“, „Gruppen von 5 bis 15 Personen“ und „Touren von 60 bis 90
Minuten“ bleiben frei, „Geöffnet von 10 bis 18“ wird weiter gefunden. Dazu gibt es Tests, alle 1.717 Python-Tests
sind grün.

**Prompt für die dritte Nachprüfung von Schritt 1:**

```
Dritte Nachprüfung Schritt 1 des Plans docs/plan-beschreibungen-2027-01-01.md auf Branch claude/fork-scraper-6874a2
(D6 in Abschnitt 8). Kein Code ändern. Grundlage: dein zweiter Nachtrag in
docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md.
- Nimmt die Spanne „von … bis …“ jetzt Jahre, Euro, Personen und ähnliche Angaben aus (_KEINE_ZEIT), und findet sie
  Zeitspannen wie „von 10 bis 18“ und „10–18“ weiter?
- Gibt es noch einen zeitlosen Satz, den die Muster Zeitspanne, Tageszeit oder Feiertag zu Unrecht treffen?
Bericht als dritter Nachtrag in docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md, am Ende „pushfähig: ja/nein“.
```

**Prompt für die zweite Nachprüfung von Schritt 1 (erledigt):**

```
Zweite Nachprüfung Schritt 1 des Plans docs/plan-beschreibungen-2027-01-01.md auf Branch claude/fork-scraper-6874a2
(D5 in Abschnitt 8). Kein Code ändern. Grundlage: das Restrisiko aus deinem Nachtrag in
docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md.
- Trifft vorjahr_verstoesse jetzt „von 10 bis 18“, „jeden Tag“, „zu Ostern“ und ähnliche Angaben (Muster
  Zeitspanne, Tageszeit, Feiertag)?
- Sperren die neuen Muster zeitlose Texte zu Unrecht (Alter, Preise, Anzahlen, Namen wie „Weihnachtsmarkt“,
  Werktitel)? Die Tests test_keine_falschen_treffer und test_zeitlose_beschreibung nennen Beispiele.
Bericht als zweiter Nachtrag in docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md, am Ende „pushfähig: ja/nein“.
```

**D4 – Nach der Cursor-Prüfung** (`docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md`, „pushfähig: nein“):
- **Befund 1 (mittel):** `vorjahr_verstoesse` findet jetzt auch Jahreszeiten (auch „Herbstferien“, nicht
  „Winterreise“), Uhrzeiten („10 bis 18 Uhr“, „19:30“), Öffnungszeiten („geöffnet“, „täglich“, „werktags“),
  „Wochenende“/„Woche“, „Spielzeit“/„Saison“/„Spielplan“ und weitere Zeitbezüge („kommendes/folgendes/neues Jahr“,
  „heute“, „morgen“, „bald“, „ab sofort“). Die Liste fasst lieber zu viel: ein Fund führt nur zur Nachbesserung,
  und sie gilt nur für Texte mit `vorjahr = true`.
- **Befund 2 (niedrig):** `robots_erlaubt` folgt allein der eigenen Prüfung nach der Google-Regel.
  `urllib.robotparser` fällt weg, weil es die Allow-Ausnahme unter `/typo3conf/` sperrte (erster statt längster
  Treffer).
- **Befund 3 (niedrig):** `gueltige_namen` nimmt nur Fundstellen als ganzes Wort („Anna Schmidt“ nicht in „SUSANNA
  SCHMIDT“ oder „ANNA SCHMIDTKE“).
- Dazu gibt es Tests, alle 1.716 Python-Tests sind grün.

**Prompt für die Nachprüfung von Schritt 1:**

```
Nachprüfung Schritt 1 des Plans docs/plan-beschreibungen-2027-01-01.md auf Branch claude/fork-scraper-6874a2
(D4 in Abschnitt 8). Kein Code ändern. Grundlage: dein Bericht
docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md.
- Befund 1: Trifft vorjahr_verstoesse jetzt Jahreszeit, Uhrzeit, Öffnungszeiten, Wochenende, Spielzeit und
  „kommendes Jahr“? Fehlt noch eine Zeitangabe, die einen Vorjahrestext falsch macht? Sperrt die Liste zeitlose
  Texte (z. B. die Mineralientage) zu Unrecht?
- Befund 2: Entscheidet robots_erlaubt allein nach robots_regeln_erlaubt, und wird keine von duesseldorf.de
  gesperrte Adresse dadurch frei?
- Befund 3: Gilt eine Fundstelle in gueltige_namen nur noch als ganzes Wort?
Bericht als Nachtrag in docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md, am Ende „pushfähig: ja/nein“.
```

**Prompt für die Cursor-Prüfung von Schritt 1:**

```
Prüfe Schritt 1 des Plans docs/plan-beschreibungen-2027-01-01.md (Abschnitt 8, E1, E2 mit Fassungen 3/4, E7, F2
Fassung 2, D2, D3) auf Branch claude/fork-scraper-6874a2. Kein Code ändern.
Dateien: pipeline/beschreibung_quellen.py, tests/test_beschreibungen_schritt1.py, tests/test_beschreibung_quellen.py.
- E1: Stimmt robots_regeln/robots_regeln_erlaubt mit der Google-Regel überein (Gruppen, * und $, längster Eintrag,
  Allow bei Gleichstand, Pfad + Abfrage)? Kann eine gesperrte Adresse von duesseldorf.de durchrutschen?
- E2: Lässt gueltige_namen/namens_stellen/_gewertete_uebernahmen einen übernommenen Satz durch, der über das
  Restrisiko (Befund 18) hinausgeht? Fälle: Großbuchstaben in der Quelle (D3), vorangestellte Wörter beim ersten
  Eintrag (D2), Fettschrift, ein Eintrag fehlt in namen, 40-%-Grenze.
- F2: Wird ein Vorjahrestext nur im Veranstalter-Weg (vorjahr_erlaubt=True) freigegeben und nie mit Zeitangaben?
  Wird beschreibung_vorjahr in beiden Schreibwegen richtig gesetzt? Fehlen Muster in vorjahr_verstoesse?
- E7/D3: Kann das Entfernen von TT-MM-JJJJ-Segmenten und cHash zwei verschiedene Stücke zusammenlegen?
- Nachbesserung: Bricht die Schleife richtig ab (höchstens 2 Nachbesserungen, Ergebnis der letzten Antwort)?
Bericht nach docs/cursor-pruefung-beschreibungen-schritt1-2027-01-01.md, Befunde mit Schwere, am Ende „pushfähig: ja/nein“.
```

Alles in `pipeline/beschreibung_quellen.py`, Tests in `tests/test_beschreibungen_schritt1.py`.

- **E1:**
  - `duesseldorf.de` ist aus `GESPERRT` und aus `blocked_domains` der Websuche entfernt.
  - `robots_regeln` liest die Regeln der Gruppe „User-agent: *“, `robots_regeln_erlaubt` prüft `*` und `$` (der
    längste Eintrag gewinnt, bei Gleichstand Allow, geprüft werden Pfad und Abfrage).
  - `robots_erlaubt` sperrt, wenn `urllib.robotparser` oder die eigene Prüfung dagegen ist.
  - Die Tests nutzen die echte robots.txt von duesseldorf.de (`?tx_…`, `?cHash…`, `/typo3/` gesperrt, `/newsdetail/…`
    und die Allow-Ausnahme unter `/typo3conf/` erlaubt).
- **E7:** `_seiten_pfad` entfernt auch Segmente `TT-MM-JJJJ` und `TT-MM-JJJJ_HH-MM` sowie den Parameter `cHash`
  (D3).
- **E2, Fassungen 3/4:**
  - `gueltige_namen` prüft die KI-Liste `namen`: wörtlich in der Quelle, 2–4 großgeschriebene Wörter (Namenszusätze
    wie „von“ klein), kein allgemeines Wort.
  - `namens_stellen` findet Aufzählungen aus mindestens zwei Einträgen. Jeder Eintrag muss gültig sein, sonst fällt
    die ganze Aufzählung aus der Ausnahme.
  - `_gewertete_uebernahmen` zählt eine übernommene Folge mit Namensliste nur mit ihren anderen Wörtern, wenn das
    höchstens 3 sind. Sonst zählt die ganze Folge. Über 40 % Namenswörter gilt keine Ausnahme.
  - `laengste_uebernahme` und `zu_lange_uebernahmen` nehmen `namen` als drittes Argument, ohne Argument bleibt alles
    wie bisher.
  - Es gibt zwei Nachbesserungen statt einer (`NACHBESSERUNGEN = 2`).
- **F2:**
  - Das Schema bekommt `namen` und `vorjahr`, der Prompt Punkt 4 und 5.
  - `vorjahr_verstoesse` findet Jahreszahl, Datum, Monat, Wochentag und Zeitbezüge („Vorjahr“, „letztes/nächstes/
    dieses Jahr“, „diesmal“, „erstmals“ …).
  - Ein Vorjahrestext wird nur freigegeben, wenn `umschreiben(…, vorjahr_erlaubt=True)` aufgerufen wurde, also nur
    bei Veranstalter-Stücken aus der eigenen Event-Seite, und der Text keine Zeitangabe enthält. Eine Zeitangabe löst
    zuerst eine Nachbesserung aus.
  - Geschrieben wird `beschreibung_vorjahr` zusammen mit jeder neuen Beschreibung. Im Rausgegangen-Weg ist es immer
    false.
- **Probelauf:** `--probe-veranstalter N --probe-quellen a,b` nimmt gleich viele Stücke je Quelle, auch schon
  gesuchte, und schreibt nichts (`offene_veranstalter_events(…, auch_gesuchte=True)` nur dafür).

**D2 – Einzelheiten der Namenserkennung (zu E2).**
- Ein Eintrag besteht aus großgeschriebenen Wörtern ohne Punkt, damit „Wolf.“ am Satzende „Wolf“ bleibt.
- Nur vor dem ersten Eintrag dürfen großgeschriebene Wörter stehen, die nicht zum Namen gehören, etwa „Regisseurin
  Anna Schmidt, …“. Sie zählen nicht zur Liste.
- Die Liste allgemeiner Wörter ist etwas länger als die Beispiele in Fassung 4, zum Beispiel mit „Öffentliche“,
  „Große“, „Festival“ und „Museum“.
- Die 40-%-Grenze bezieht sich auf alle Wörter des Texts.

**D3 – Nach dem Probelauf (zu E7 und E2).**
- Das Theater an der Kö hängt an jeden Termin eine eigene TYPO3-Prüfsumme `?cHash=…`. Die Termine wurden deshalb
  trotz E7 einzeln gelesen. `cHash` ist jetzt ein reiner Termin-Parameter (`_NUR_TERMIN_PARAMETER`).
- Die Kö schreibt die Besetzung in Großbuchstaben („mit HUGO EGON BALDER, …“), die KI schreibt „Hugo Egon Balder“.
  `gueltige_namen` sucht den Namen deshalb ohne Rücksicht auf Groß- und Kleinschreibung. An der Fundstelle in der
  Quelle müssen die Wörter aber großgeschrieben sein, Großbuchstaben erfüllen das. Kleingeschriebene Fundstellen
  zählen nicht.
- Beides hat Tests.

**Probelauf, 01.01.2027, nichts geschrieben:** 30 Stücke aus Stadtbüchereien, Theater an der Kö, Schauspielhaus,
Luegallee, Landestheater, VisitDüsseldorf, Kom(m)ödchen und Kunstsammlung, auch schon gesuchte.
- **Ergebnis: 26 von 30 freigegeben.** Vorher war es 0 bei den Stadtbüchereien (gesperrt), und Kö und Schauspielhaus
  scheiterten an der Besetzungsliste.
- **Stadtbüchereien:** 4 von 4, die Seiten liegen unter duesseldorf.de/…/newsdetail/….
- **Schauspielhaus:** 4 von 4, „Der Komiker“ mit 8 Namen ist jetzt freigegeben.
- **Theater an der Kö:** 1 von 4, die drei „ERBE GUT“-Termine wegen 9 Wörtern Besetzung in Großbuchstaben. Nach D3
  ergibt die Nachprobe 4 von 4 Stücken, „ERBE GUT“ jetzt als ein Stück mit 7 Terminen, „SCHUHE TASCHEN MÄNNER“ mit
  25 Terminen.
- **Luegallee:** 3 von 4. „Improtheater mit der Phönixallee“ passt nicht, weil die Seite nur Termine 2026 nennt. Die
  KI meldet das als Vorjahr, verwirft es aber mit `passt = false`, das ist vorsichtig und richtig.
- **Landestheater:** 4 von 4. **VisitDüsseldorf:** 4 von 4. **Kom(m)ödchen:** 4 von 4. **Kunstsammlung:** 2 von 2.
- **Nachbesserungen:** 17 Texte brauchten eine, 4 zwei.
- **Vorjahr:** Es kam kein freigegebener Vorjahrestext vor, die Mineralientage waren nicht in der Stichprobe.

**Nebenwirkung:** `scraper/orte/clubs_profil.py` und `scraper/spielplaetze/profil.py` nutzen `_gesperrt` und
`seite_laden` mit. Diese lokalen Werkzeuge dürfen duesseldorf.de jetzt auch lesen, robots-konform. Die Websuche
in `clubs_profil.py` sperrt duesseldorf.de weiter selbst. Am Verhalten im täglichen Lauf ändert das nichts.

### Schritt 2 – Fettschrift (gebaut 02.01.2027, Cursor „pushfähig: ja“, live 02.01.2027)

**Live 02.01.2027** (Merge e1b78e0, Deploy 53302180695 success; Startseite, /heute, Eventseite 200, Kneipen-JSON-LD ohne `**`).
Erste fette Texte entstehen im Lauf am 03.01. Restpunkt niedrig (→ Schritt 3): die bloße Spanne trifft zeitlose
Zahlenbereiche („Saal 1-2“, „für 6-12“, „Platz 3-4“), ebenso „Ab 18 erlaubt“, „Klasse 5 bis 8“, „Saal 2 bis 4“.

**E8 (Python):**
- Neues Modul `pipeline/fett.py`: `ohne_fett` (Paare auflösen, übrige `**` entfernen, einzelne `*` bleiben),
  `fett_anzahl`, `fett_pruefen` (Rest-`**` oder mehr als `MAX_FETT = 8` Paare → alle `**` weg, der Text bleibt).
- Der Prompt (`SYSTEM`, Punkt 2) verlangt 3–6 Hervorhebungen mit `**…**`, nie ganze Sätze, keine Sternchen darin.
- `umschreiben` ruft nach der letzten Antwort `fett_pruefen` auf und legt `daten["fett"]` ab. Belege, Übernahme,
  Namen und Vorjahr prüfen wie bisher ohne Sternchen. Der Probelauf-Bericht zeigt „Fett: N“.

**E9 (Schreibwege und Klartext):**
- `database/client.py`: `_unsichtbare_entfernen` entfernt `**` in jedem Scraper-Text beim Speichern;
  `_anreicherungs_update_bauen` (auch der Handweg `quellen_nachziehen`) entfernt `**` aus dem neuen Text, ohne die
  Eingabe zu verändern.
- KI-Eingaben ohne `**`: `pipeline/bekanntheit.py`, `pipeline/unterkategorien.py`, `scraper/orte/clubs_profil.py`
  (Kurztext der Events), Magazin über `web/lib/magazin-auswahl.ts`.
- Website:
  - `ohneFett` (`web/lib/beschreibung.ts`) ist strenger: nach den Paaren fallen übrige `**` weg, dieselbe Regel wie
    `ohne_fett`, mit gleichen Testfällen.
  - Die Eventseite zeigt Fett (`<BeschreibungText … fett />`).
  - Ohne `**` sind: Social `kurzBeschreibung` (`web/lib/social/konfig.ts`), JSON-LD-Rückfall (`web/lib/json-ld.ts`),
    Suche, Themen, Beliebtheit, Sprachhinweis und Stammformat (`web/lib/ableitungen.ts`), Symbolbild.
  - Meldungen: `freigeben` entfernt `**` aus dem Meldetext (`kuerzen(ohneFett(…))`).
- **Wächter-Test** `web/tests/beschreibung-fett.test.ts`: Jede Zeile in `web/app`, `web/lib` und `web/components`,
  die `.beschreibung` liest, nutzt `ohneFett`, `kurzBeschreibung` oder `BeschreibungText` oder steht mit Grund in
  der Erlaubnisliste. Veraltete Einträge der Liste fallen ebenfalls auf.

**D7 – Neben dem Plan:** Das JSON-LD der Kneipen und Bars (`web/lib/kneipen-json-ld.ts`) gab die Fettschrift der
Kneipentexte als `**` in `description` aus. Das ist kein Event-Thema, aber dieselbe Regel; die Zeile nutzt jetzt
`ohneFett`.

**D8 – Restpunkte 6/7 der dritten Nachprüfung zu Schritt 1 (`vorjahr_verstoesse`):**
- Punkt 6: Die bloße Spanne „10–18“ wird gefunden (nicht nach einer Zahl, einem Punkt oder Doppelpunkt).
- Punkt 7: Altersangaben („FSK ab 12“, „Kinder ab 3“, „für Kinder von 6 bis 12“, „Jugendliche 12–16“) werden vor
  der Suche entfernt. Eine Zahl vor einem großgeschriebenen Wort („um 3 Säle“, „30-40 Werke“) gilt nicht als
  Uhrzeit. „jeden Monat“ zählt nicht mehr als Tageszeit.

**Tests:** Python 1.731 grün (14 neu in `tests/test_beschreibungen_schritt2.py`, Fälle in
`tests/test_beschreibungen_schritt1.py` ergänzt), Web 1.706 grün (11 neu), TypeScript und ESLint ohne neue Meldung.

**Probelauf, 02.01.2027, nichts geschrieben:** 8 Stücke aus Schauspielhaus, Stadtbüchereien, Landestheater und
Kom(m)ödchen.
- 7 von 8 sind freigegeben, mit 1–4 Hervorhebungen je Text, alle gültig (keine entfernt). Hervorgehoben sind Namen
  und Stichwörter wie „**Kleidern und Schuhen**“ oder „**Geschichten erfinden**“.
- Nicht freigegeben ist „Die Glasmenagerie“ (12 Wörter übernommen): Die Besetzung enthält Rollennamen aus einem
  Wort („Laura, Amanda, Jim“). Das ist die bekannte Grenze der Namenslisten (E2), nicht Folge von Schritt 2.
- Die KI setzt teils weniger als 3 Hervorhebungen. Das ist erlaubt, die Prüfung verlangt nur höchstens 8.

**Prompt für die Cursor-Prüfung von Schritt 2:**

```
Prüfe Schritt 2 des Plans docs/plan-beschreibungen-2027-01-01.md (E8, E9 mit Fassungen 2–4, Abschnitt 8 „Schritt 2“,
D7, D8) auf Branch claude/fork-scraper-6874a2. Kein Code ändern.
Dateien: pipeline/fett.py, pipeline/beschreibung_quellen.py, database/client.py, pipeline/bekanntheit.py,
pipeline/unterkategorien.py, scraper/orte/clubs_profil.py, web/lib/beschreibung.ts, web/lib/social/konfig.ts,
web/lib/json-ld.ts, web/lib/ableitungen.ts, web/lib/symbolbild.ts, web/lib/magazin-auswahl.ts,
web/lib/kneipen-json-ld.ts, web/app/api/admin/meldungen/route.ts, web/app/event/[kategorie]/[slug]/page.tsx,
web/components/beschreibung-text.tsx, tests/test_beschreibungen_schritt2.py, web/tests/beschreibung-fett.test.ts.
- E8: Hält fett_pruefen die Regel (Rest-**, höchstens 8, Text bleibt)? Stimmen ohne_fett und ohneFett überein?
- E9: Gibt es einen Schreibweg, auf dem ein Scraper- oder Meldetext ** behält, oder einen, der unsere ** entfernt
  (beschreibung_quellen, Redaktion)? Gibt es eine Klartext-Stelle (Website, Python-Jobs, Mails, Social, App) mit
  Rohtext, die der Wächter-Test nicht sieht?
- Wächter-Test: Ist die Erlaubnisliste begründet und eng genug?
- D8: Verfehlen die neuen Regeln in vorjahr_verstoesse eine Zeitangabe, oder treffen sie zeitlose Sätze?
Bericht nach docs/cursor-pruefung-beschreibungen-schritt2-2027-01-02.md, Befunde mit Schwere, am Ende „pushfähig: ja/nein“.
```

### Schritt 3 – Nachversuch und Reihenfolge (gebaut 02.01.2027, Cursor-Prüfung offen)

**E3 – Nachversuch** (`pipeline/beschreibung_quellen.py`):
- `nachversuch_offen(event, grenze)`: offen ist ein Termin, der noch nie gesucht wurde, oder dessen letzte Suche
  30 Tage oder länger zurückliegt (`NACHVERSUCH_TAGE = 30`, Tag der Suche in UTC) und der einen Vorjahrestext trägt
  oder keinen Quellentext und weniger als `KURZ` (200) Zeichen hat.
- `_offene_zeilen(db, rausgegangen)`: eine gemeinsame Abfrage für beide Wege. Sichtbar, läuft noch, kein
  Redaktionstext, `beschreibung_quelle IS NULL ODER beschreibung_vorjahr`, `beschreibung_gesucht_am IS NULL ODER
  < Grenze`, seitenweise, sortiert nach Datum und id. Die Textlänge prüft Python (PostgREST kann sie nicht filtern).
  Neu für Rausgegangen: `abgelehnt = false` (vorher fehlte der Filter; abgelehnte Termine wurden unnötig gesucht).
- `nachversuch_sinnvoll(stueck, sammel)`: Ein reiner Nachversuch (alle Termine schon gesucht) entfällt auf einer
  Sammelseite und bei gesperrter Domain (`GESPERRT`). Erstsuchen bleiben drin, damit sie markiert werden.
- `text_ersetzen(termin, eintrag)` (Fassung 3, Befund 5): Ein Vorjahrestext wird nur durch einen Text mit
  `vorjahr = false` ersetzt, dann auch durch einen kürzeren. Meldet die Seite weiter das Vorjahr, wird nur
  `beschreibung_gesucht_am` neu gesetzt. Sonst gilt wie bisher `ersetzen_erlaubt`.

**E4 – Reihenfolge:**
- `gruppe(termine, neu_ab)` und `reihenfolge(...)`: neu (ein Termin mit `erstellt_am ≥ lauf_start`) → nah (frühester
  Termin bis heute + 60, laufende Ausstellungen eingeschlossen) → Rückstand, innerhalb nach Datum. Gilt für Stücke
  (Veranstalter) und einzelne Termine (Rausgegangen).
- `main.py` gibt `neu_ab=lauf_start` an beide Wege weiter, denselben Zeitpunkt wie für IndexNow.
- `FERN_BESCHREIBUNGEN` und die zweite Fern-Abfrage entfallen. Die Zeitbudgets bleiben (40 + 60 Minuten).
- Logzeile je Weg: „… offen – neu N, nah N, Rückstand N (Plan E4)“ (Abnahme Abschnitt 5).

**Reset-SQL** `database/beschreibung_nachversuch_2027-01-02.sql` (E3, einmalig, wiederholbar): setzt
`beschreibung_gesucht_am = NULL` für sichtbare, laufende Termine ohne Quellentext und Redaktionstext mit weniger als
200 Zeichen. Nur diese Spalte ändert sich. Teil 1 zählt vorab, dazu die Prüfung „kein fremder Text mit `**`“ (E9).
Kontrollblock mit 3 × „ok“. Ausführen nach dem Deploy und vor dem nächsten Scraper-Lauf.

**D9 – Restpunkt der Cursor-Prüfung Schritt 2 (zeitlose Zahlenbereiche):**
- `_ZAEHLWORT` wird vor der Suche entfernt: Zahl oder Bereich hinter Saal, Platz, Reihe, Raum, Halle, Bühne,
  Kapitel, Nummer/Nr., Klasse, Stufe, Band, Teil, Akt, Folge, Runde, Level, Gruppe, für. Hat die Zahl eine
  Uhrzeit-Fortsetzung („für 19:30“), greift die Regel nicht. „Saal 1 ab 19“ bleibt ein Fund, denn nur „Saal 1“ fällt weg.
- `_ALTERSANGABE` zusätzlich: „ab 18 (Jahren) erlaubt/freigegeben/zugelassen/geeignet“.
- `_KEINE_ZEIT` zusätzlich: Werk, Säle, Räume, Stück, Bild, Objekt, Arbeit, Künstler, Song, Lied, Titel hinter der
  Zahl (auch kleingeschrieben: „30-40 werke“, „um 3 säle erweitert“).
- Bleibt Fund: „10–18“, „Geöffnet 10-18“, „von 10 bis 18“, „Einlass ab 18.“, „Saal 2 um 20“. Restrisiko: „für 20 bis 22“
  ohne „Uhr“ bleibt frei. Steht „Uhr“ dahinter, greift die Uhrzeit-Regel.

**D10 – Abweichungen und Grenzen:**
- Robots-gesperrte Seiten sind vom Nachversuch nicht ausgenommen, anders als E3 sagt. Ihr Nachversuch kostet nur den
  robots-Abruf (einmal je Domain und Lauf zwischengespeichert), keinen KI-Aufruf. Die Sperre kann sich auch ändern
  (Schritt 1: duesseldorf.de).
- Netzfehler (z. B. HTTP 503 bei LVR) markieren weiter nicht. Die Seite wird in jedem Lauf neu abgerufen, ohne KI.
  Das war schon so, durch E4 gilt es jetzt für alle Daten. Eine Endlosschleife mit Kosten entsteht nicht.
- Zeitbudget: Der Probelauf zählt 1.282 offene Stücke (210 nah, 1.072 Rückstand) und 66 Rausgegangen-Termine. Bei
  ≈ 10–15 s je Stück schafft ein Lauf ≈ 240–360 Stücke in 60 Minuten. Der Rest kommt in den nächsten Läufen oder über
  den Nachhol-Workflow (Schritt 5). Das Workflow-Limit bleibt unberührt, denn die Budgets sind gleich.

**D11 – eventim.de gesperrt (Plan Serien E5, auf Bitte von fork-serien 02.01.2027):** `GESPERRT` enthält jetzt
`eventim.de`. Ein Stück mit Eventim-Adresse gilt beim ersten Versuch als gesucht („gesperrt“), der Nachversuch lässt es
aus (`nachversuch_sinnvoll`), und die Websuche nimmt Eventim nicht als Quelle. E3 des Serien-Plans (Rang 2 für
Eventim) geht erst live, wenn diese Zeile live ist.

**Tests:**
- `tests/test_beschreibungen_schritt3.py` (28 Tests, dazu Eventim gesperrt): Nachversuch mit Grenztag, Reihenfolge, Vorjahr ersetzen, kein
  Nachversuch auf Sammelseiten, Filter der Abfrage, Lauf mit Vorjahr, Aufruf in `main.py`, Reset-SQL, Zahlenbereiche.
- `tests/test_vorschau.py` ist auf E4 umgestellt: kein Fenster, alle Ränge, mehr als 1.000 Zeilen.
- Python 1.761 Tests OK.

**Probelauf** (02.01.2027, 12 Stücke, breite Stichprobe, nichts geschrieben): 9 von 12 freigegeben mit 0–8
Hervorhebungen. Nicht freigegeben: „Karnevalistischer Stammtisch“ (Seite ohne Inhalt), „Der König der Löwen“
(Ticketshop-Fehlerseite). „Entgrenzungen“ scheiterte an HTTP 503 und bleibt offen. Lesend gezählt für die Reset-SQL:
≈ 1.000 Termine, davon ≈ 780 in den letzten 30 Tagen gesucht, ≈ 750 ganz ohne Text. Fremde Texte mit `**`: 0.

**Prompt für die Cursor-Prüfung Schritt 3:**
```
Prüfe Schritt 3 des Plans docs/plan-beschreibungen-2027-01-01.md (Abschnitt 8, E3, E4, Reset-SQL, D9, D10) auf Branch
claude/fork-scraper-6874a2. Kein Code ändern.
Dateien: pipeline/beschreibung_quellen.py (nachversuch_offen, _offene_zeilen, gruppe, reihenfolge,
offene_rausgegangen_events, offene_veranstalter_events, nachversuch_sinnvoll, text_ersetzen, veranstalter_nachziehen,
beschreibungen_nachziehen, _ZAEHLWORT, _ALTERSANGABE, _KEINE_ZEIT), main.py (Schritt 3b),
database/beschreibung_nachversuch_2027-01-02.sql, tests/test_beschreibungen_schritt3.py, tests/test_vorschau.py.
- E3: Stimmt die 30-Tage-Regel in Python und in der PostgREST-Abfrage überein (Grenztag, UTC)? Kann ein Termin mit
  Redaktions- oder gutem Quellentext wieder geöffnet oder überschrieben werden? Wird ein Vorjahrestext nur durch einen
  Text des neuen Jahres ersetzt?
- E4: Wirkt „neu zuerst“ auch für ferne Termine? Reicht das Zeitbudget, kann der Lauf das Workflow-Limit reißen?
  Entstehen Schleifen mit Kosten (KI) bei dauerhaft leeren oder fehlerhaften Seiten?
- Reset-SQL: Trifft sie genau die Termine der Regel? Ändert sie nur beschreibung_gesucht_am? Ist sie wiederholbar, und
  sind die „ok“-Zeilen echte Prüfungen?
- D9: Verfehlen _ZAEHLWORT, _ALTERSANGABE oder _KEINE_ZEIT eine echte Zeitangabe eines Vorjahrestexts?
- D10: Sind die Abweichungen vertretbar?
- D11: Sperrt "eventim.de" in GESPERRT nur Eventim (nicht z. B. eventim-light.com) und alle Wege (Stück, Websuche,
  Nachversuch)?
Bericht nach docs/cursor-pruefung-beschreibungen-schritt3-2027-01-02.md, Befunde mit Schwere, am Ende „pushfähig: ja/nein“.
```

## Historie

- 01.01.2027: Entwurf nach Auftrag über die Highlights-Sitzung; Befunde aus der Live-DB (lesend) und sechs
  Probeläufen (Haiku, nichts geschrieben).
- 01.01.2027: Ergänzung des Auftraggebers: Cockpit-Kachel „Events ohne Beschreibung“ (E10, Schritt 0).
- 01.01.2027: Auftraggeber entscheidet F1 a, F2 ja, F3 ja (wie empfohlen).
- 01.01.2027: Cursor-Prüfung des Plans „freigabefähig: nein“ (8 Befunde); Fassung 2 arbeitet alle ein (Abschnitt 7).
  F2 ist dabei enger gefasst als beschlossen, der Auftraggeber wird darauf hingewiesen.
- 01.01.2027: Cursor-Nachprüfung „freigabefähig: nein“ (Befunde 9–13, 1/2 teilweise offen); Fassung 3 arbeitet sie ein
  (Abschnitt 7, „Nachprüfung und Fassung 3“).
- 01.01.2027: Zweite Cursor-Nachprüfung „freigabefähig: nein“ (Befunde 14–17); Fassung 4 arbeitet sie ein
  (Abschnitt 7, „Zweite Nachprüfung und Fassung 4“).
- 01.01.2027: Dritte Cursor-Nachprüfung „freigabefähig: ja“. Befunde 14–17 geschlossen; Befund 18 (niedrig): ein kurzer
  übernommener Satz mit höchstens 3 anderen Wörtern neben einer echten Namensliste kann bestehen, etwa „Es spielen Anna
  Schmidt und Peter Wolf.“ Das ist das in E2, Fassung 4, benannte Restrisiko, es bleibt so.
- 01.01.2027: Auftraggeber gibt den Plan frei („Ja, Schritt 0“). Schritt 0 gebaut (Abschnitt 8), Cursor-Prüfung offen.
- 01.01.2027: Cursor-Prüfung Schritt 0 `docs/cursor-pruefung-beschreibungen-schritt0-2027-01-01.md` „pushfähig: ja“;
  SQL `database/beschreibung_zahlen_2027-01-01.sql` vom Auftraggeber ausgeführt, Kontrollblock 3 × „ok“.
- 01.01.2027: Schritt 1 gebaut (Abschnitt 8), Probelauf 26/30 und Nachprobe Kö 4/4, Cursor-Prüfung offen.
- 02.01.2027: Cursor Schritt 1 „pushfähig: nein“ (1 mittel, 2 niedrig), alle drei nachgebessert (D4), Nachprüfung
  offen.
- 02.01.2027: Nachprüfung „pushfähig: ja“ mit niedrigem Restrisiko; Restrisiko vor dem Livegang geschlossen (D5),
  zweite Nachprüfung offen.
- 02.01.2027: Zweite Nachprüfung „pushfähig: nein“ (von-bis-Spanne ohne Ausnahmen), nachgebessert (D6), dritte
  Nachprüfung offen.
- 02.01.2027: Dritte Nachprüfung „pushfähig: ja“ (Restpunkte 6/7 niedrig → Schritt 2); Schritt 1 live (97db059).
- 02.01.2027: Schritt 2 gebaut (Fettschrift, Klartext ohne **, Wächter-Test, D7, D8), Probelauf 7/8, Cursor-Prüfung offen.
- 02.01.2027: Cursor Schritt 2 „pushfähig: ja“ (Restpunkt niedrig → Schritt 3); Schritt 2 live (e1b78e0).
- 02.01.2027: Schritt 3 gebaut (E3, E4, Reset-SQL, D9 Zahlenbereiche, D10), Probelauf 9/12, Cursor-Prüfung offen.
- 02.01.2027: D11 – eventim.de in GESPERRT (Plan Serien E5, Abstimmung mit fork-serien), geht mit Schritt 3 live.
- 01.01.2027: Schritt 0 live (f43c1cd, Deploy 53185759762 success). Website 200, Cockpit-API ohne Anmeldung 401,
  Funktion für anon gesperrt (42501 „permission denied“). Sichtprüfung der Kachel durch den Auftraggeber offen.
