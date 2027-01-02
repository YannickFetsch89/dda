# Cursor-Prüfung: Beschreibungen Schritt 1, Lesen und Prüfen (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `e3847d0b`. Grundlage: `docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 8, E1, E2 mit Fassungen 3/4, E7, F2 Fassung 2, D2 und D3. Kein Code geändert, kein Probelauf mit der KI, nichts in die Datenbank geschrieben. Öffentlich gelesen: `https://www.duesseldorf.de/robots.txt` und `https://duesseldorf.de/robots.txt` (gleicher Inhalt, Stand 01.01.2027). `python -m unittest tests.test_beschreibungen_schritt1 tests.test_beschreibung_quellen tests.test_beschreibung_veranstalter`: 43 Tests grün. Einzelne Regeln habe ich zusätzlich mit kurzen Aufrufen gegen `pipeline/beschreibung_quellen.py` gehalten.

**Ergebnis:** ein Befund mittel, zwei niedrig. pushfähig: nein.

## Was hält

### E1: eigene robots-Prüfung und Sperrliste

`duesseldorf.de` steht nicht mehr in `GESPERRT` (`pipeline/beschreibung_quellen.py:54–56`). Die Websuche sperrt nur noch `rausgegangen.de` (`:302`). `_gesperrt` lässt die Stadt-Domain durch (`tests/test_beschreibung_quellen.py:40–41`).

`robots_regeln` liest nur Gruppen mit `User-agent: *`. Mehrere aufeinanderfolgende User-agent-Zeilen gehören zu einer Gruppe; eine neue User-agent-Zeile nach Regeln beginnt die nächste Gruppe (`pipeline/beschreibung_quellen.py:101–108`). Eine Googlebot-Gruppe mit `Disallow: /` liefert keine Regel, die Gruppe `*` mit `/intern/` schon (`tests/test_beschreibungen_schritt1.py:54–57`). Leere `Disallow`-Werte fallen weg (`:107`).

`_muster_passt` setzt `*` als beliebige Zeichenfolge und `$` nur am Musterende als Adressende (`:112–117`). `robots_regeln_erlaubt` prüft Pfad und Abfrage (`:126`), nimmt den längsten Treffer und bei gleicher Länge Allow (`:127–133`). `/*.pdf$` trifft `/a/b.pdf` und nicht `/a/b.pdf?x=1`; `/frei` als Allow und Disallow gleicher Länge bleibt erlaubt (`tests/test_beschreibungen_schritt1.py:48–52`).

Die live gelesene robots.txt ist dieselbe wie in der Testdatei: `Disallow:/*?tx_*`, `Disallow:/*?cHash*`, `/typo3/`, `/typo3conf/`, Allow für `/typo3conf/ext/site_duesseldorf/Resources/Public/`. Die eigene Prüfung sperrt `/veranstaltungen?tx_foo=1`, `?cHash=abc` und `/typo3/index.php` und erlaubt `/newsdetail/…`, `/stadtbuechereien/veranstaltungen` und `?seite=2` (`tests/test_beschreibungen_schritt1.py:35–46`). `urllib.robotparser` lässt `?tx_` durch, weil es `*` nicht auswertet; `robots_erlaubt` sperrt, sobald eine der beiden Prüfungen dagegen ist (`pipeline/beschreibung_quellen.py:156`, Test `:59–65`). Eine Adresse, die diese robots.txt sperrt und deren Abfrage mit `tx_` oder `cHash` beginnt, rutscht darüber nicht durch. Die Muster sind wie bei Google auf den Abfrageanfang bezogen: `?id=1&tx_news=1` trifft `/*?tx_*` nicht. Das ist die geschriebene Regel, keine Lücke der Umsetzung.

Die Allow-Ausnahme unter `/typo3conf/` wertet die eigene Prüfung richtig aus. `robots_erlaubt` gibt sie trotzdem nicht frei, siehe Befund 2.

### E2: Namenslisten, D2, D3, Fettschrift, 40 %

`gueltige_namen` verlangt 2–4 Wörter, Großschreibung (Zusätze wie `von` klein, nicht am Anfang), kein Wort aus `_ALLGEMEINE_WOERTER` und eine Fundstelle in der Quelle (`pipeline/beschreibung_quellen.py:409–437`). Die Suche in der Quelle ignoriert Groß- und Kleinschreibung; an der Fundstelle müssen die Wörter großgeschrieben sein, Großbuchstaben zählen (`:430–432`, D3). `HUGO EGON BALDER` gilt, `anna schmidt` in der Quelle nicht (`tests/test_beschreibungen_schritt1.py:154–164`). Ein Name, der nicht in der Quelle steht, fällt weg (`:166–167`). `Madonna` mit einem Wort gilt nicht (`:170–172`).

`namens_stellen` braucht mindestens zwei Einträge. Fehlt einer in der gültigen Liste, bleibt die Menge leer (`pipeline/beschreibung_quellen.py:479–481`). Nur der erste Eintrag darf vorangestellte Wörter abstreifen (`:472–478`, D2): in „Regisseurin Anna Schmidt, Peter Wolf und Lisa Klein“ gehört `regisseurin` nicht zur Liste (`tests/test_beschreibungen_schritt1.py:174–181`). Sternchen um einen Eintrag sind erlaubt (`pipeline/beschreibung_quellen.py:444`, Test `:110–112`).

`_gewertete_uebernahmen` zählt eine Folge mit Namensliste nur mit den übrigen Wörtern, wenn das höchstens 3 sind; sonst die ganze Folge (`:522–525`). Über 40 % Namenswörter entfällt die Ausnahme (`:517–520`). Ohne `namen` bleibt die alte Zählung (`tests/test_beschreibungen_schritt1.py:188–191`).

Die Sätze der Planprüfungen bleiben draußen: „Die Ausstellung zeigt … Ehrenhof“, „Malerei, Skulptur und Fotografie“, „Öffentliche Führung“, „Große Ausstellung, Öffentliche Führung“, „Heute Abend spielen Anna Schmidt, Peter Wolf im Hof.“ (5 andere Wörter, gewertet 9) und „Mit Bernhard Bettermann und Nina Petri beginnt der Abend im Foyer.“ (gewertet 11) (`:118–144`). Fehlt ein Name in `namen`, zählt die Besetzungsliste wieder voll (`:114–116`). Ein Text, der fast nur aus der Liste besteht, fällt an der 40-%-Grenze (`:183–186`, gewertet 9). „Heute spielen Anna Schmidt und Peter Wolf im Hof.“ hat 4 andere Wörter und wird mit 9 gewertet. Fettschrift ändert die Wertung des Abendsatzes nicht (weiter 9).

Das Restrisiko aus Befund 18 bleibt: „Es spielen Anna Schmidt und Peter Wolf.“ hinter einem eigenen Einstieg wird mit 2 gewertet (`:146–150`). Derselbe Satz allein fällt an der 40-%-Grenze (`:152`). Darüber hinaus habe ich keinen übernommenen Satz gefunden, der die Ausnahme öffnet. Die fehlende Wortgrenze in `gueltige_namen` steht in Befund 3; sie öffnet die Übernahmeprüfung nicht.

### F2: Freigabe nur auf der eigenen Event-Seite, Schreibwege

`umschreiben` gibt einen Vorjahrestext nur frei, wenn `vorjahr_erlaubt` gilt und `vorjahr_verstoesse` leer ist (`pipeline/beschreibung_quellen.py:619–625`). Eine Zeitangabe aus der Planliste löst zuerst eine Nachbesserung aus (`:600–603`). Der Veranstalter-Weg ruft `vorjahr_erlaubt=True` (`:955–956`). Der Rausgegangen-Weg ruft `umschreiben` ohne dieses Flag (`:682`); `vorjahr=true` wird dort nicht freigegeben (`tests/test_beschreibungen_schritt1.py:234–236`). `nur_umschreiben` bleibt beim Standard `False` (`:1074`).

Beim Schreiben setzt der Rausgegangen-Weg `beschreibung_vorjahr = False` (`:776`). Der Veranstalter-Weg setzt `beschreibung_vorjahr` auf den Wert der Antwort, zusammen mit der neuen Beschreibung (`:1043–1047`). Ohne Freigabe wird das Feld nicht angefasst.

`vorjahr_verstoesse` findet Jahreszahl, Datum, Monat, Wochentag und die genannten Zeitbezüge, auch hinter `**` (`:548–560`, Tests `:195–204`). „Im März …“ wird nach zwei Nachbesserungen verworfen (`:238–243`). Welche Zeitangaben die Muster nicht treffen, steht in Befund 1.

### E7 und D3: Seitenpfad

`_TERMIN_SEGMENT` entfernt ganze Segmente `YYYY-MM`, `YYYY-MM-DD`, `TT-MM-JJJJ` und `TT-MM-JJJJ_HH-MM` (`pipeline/beschreibung_quellen.py:808`). `cHash` steht in `_NUR_TERMIN_PARAMETER` (`:804`). Kö-Termine desselben Stücks fallen auf denselben Pfad, mit und ohne `cHash` (`tests/test_beschreibungen_schritt1.py:73–83`). `13-05-27` und `12345` bleiben stehen (`:90–92`). zakk-Kennungen in der Abfrage bleiben verschieden (`tests/test_beschreibung_veranstalter.py:39–44`).

Zwei verschiedene Stücke mit eigenem Pfadstamm bleiben getrennt: `/stueck-a/13-05-2027` und `/stueck-b/14-05-2027` ergeben verschiedene Pfade. RSH-Adressen tragen das Datum im längeren Segment `2026-11-25-…`; das Segment ist kein reines Datum und bleibt. `cHash` allein unterscheidet dort keine zwei Stücke. Gleicher Titel, gleicher Ort und URLs, die sich nur im entfernten Datumssegment oder in `cHash` unterscheiden, werden ein Stück. Das ist die Absicht von E7. Trügen zwei verschiedene Titel nach dem Kürzen denselben Pfad, greift `sammel_pfade` (`pipeline/beschreibung_quellen.py:848–849`) und es wird kein Text geschrieben.

### Nachbesserung

`NACHBESSERUNGEN = 2` (`:569`). Die Schleife läuft höchstens dreimal (`:583`). Bei `passt=false` oder im letzten Versuch bricht sie ab (`:591–592`). Ohne Hinweis bricht sie ab (`:604–605`). Sonst folgt eine Nachbesserung (`:607–611`). Gewertet wird die letzte Antwort (`:614–625`). Bleibt der Monat im Vorjahrestext, gibt es 3 Aufrufe, `nachgebessert = 2` und keine Freigabe; die zweite Antwort kann freigeben (`tests/test_beschreibungen_schritt1.py:238–246`). Ohne Beanstandung bleibt es bei einem Aufruf (`:248–252`).

## Befunde

### 1. mittel – Vorjahrestext mit anderen Zeitangaben wird freigegeben

F2 Fassung 2 verlangt, dass ein Vorjahrestext nur sagt, was die Veranstaltung ist, ohne Öffnungszeiten und ohne Angaben, die sich seit dem Vorjahr geändert haben können. Die Code-Prüfung nennt Jahreszahl, Datum, Monat, Wochentag und Wörter wie „Vorjahr“ und „nächstes Jahr“ (`docs/plan-beschreibungen-2027-01-01.md:357–358`). `vorjahr_verstoesse` trifft diese Liste (`pipeline/beschreibung_quellen.py:548–555`).

Nicht getroffen werden unter anderem Jahreszeiten, Uhrzeiten, „Wochenende“, „Spielzeit“ und „kommendes Jahr“. „Nächstes Jahr wieder.“ wird gefunden (`tests/test_beschreibungen_schritt1.py:199`), „Kommendes Jahr wieder Steine.“ nicht. Ein Text „Im Sommer dreht sich alles um Steine, täglich von 10 bis 18 Uhr.“ mit `vorjahr=true` und `vorjahr_erlaubt=True` hat keine Funde und wird freigegeben. Derselbe Text bleibt im Rausgegangen-Weg gesperrt, weil dort `vorjahr_erlaubt` fehlt. Der Veranstalter-Weg schreibt ihn mit `beschreibung_vorjahr = true`.

### 2. niedrig – `robots_erlaubt` sperrt die Allow-Ausnahme von duesseldorf.de

Die eigene Prüfung erlaubt `/typo3conf/ext/site_duesseldorf/Resources/Public/bild.jpg`, weil Allow länger ist als `Disallow: /typo3conf/` (`tests/test_beschreibungen_schritt1.py:44–45`). `urllib.robotparser.can_fetch` liefert für dieselbe Adresse False, auch ohne die `*`-Zeilen. `robots_erlaubt` verlangt beide Prüfungen (`pipeline/beschreibung_quellen.py:156`) und sperrt die Adresse. Der Plan nennt die Allow-Ausnahme als erlaubt (`docs/plan-beschreibungen-2027-01-01.md:538–539`). Die Event-Seiten von Schritt 1 liegen unter `/newsdetail/…` und den Programm-Pfaden ohne diesen Präfix; die bleiben frei. Gesperrt wird hier zu viel, nicht zu wenig.

### 3. niedrig – `gueltige_namen` sucht ohne Wortgrenze

Die Fundstelle ist `klein.startswith(name.lower(), i)` an jeder Zeichenposition (`pipeline/beschreibung_quellen.py:430–431`). `Anna Schmidt` gilt damit auch in der Quelle `SUSANNA SCHMIDT spielt`, weil der Ausschnitt `ANNA SCHMIDT` großgeschrieben ist. In `Susanna Schmidt` scheitert die Großschreibung des Ausschnitts. Die Übernahme zählt Wörter: `susanna` und `anna` sind verschieden. Ein übernommener Satz kommt darüber nicht durch. Die Namensliste kann aber einen Namen freigeben, der so nicht als eigenes Wort in der Quelle steht.

## Antworten auf die Prüffragen

- E1: `robots_regeln` und `robots_regeln_erlaubt` folgen der Google-Regel für Gruppen mit `*`, `*` und `$`, längsten Eintrag, Allow bei Gleichstand sowie Pfad und Abfrage. Eine Adresse, die die robots.txt von duesseldorf.de mit `?tx_…`, `?cHash…` oder `/typo3/` sperrt, rutscht nicht durch. Die Allow-Ausnahme unter `/typo3conf/` sperrt `robots_erlaubt` wegen `urllib.robotparser` (Befund 2).
- E2: Die genannten Fälle (Großbuchstaben in der Quelle, vorangestelltes Wort, Fettschrift, fehlender Name, 40 %) halten. Ein übernommener Satz über Befund 18 hinaus kommt nicht durch. Befund 3 betrifft die Namensliste, nicht die Satzübernahme.
- F2: Freigabe nur mit `vorjahr_erlaubt=True` im Veranstalter-Weg. `beschreibung_vorjahr` setzt der Rausgegangen-Weg auf false, der Veranstalter-Weg auf den Wert der Antwort. Zeitangaben der Planliste fehlen nicht; Jahreszeit, Uhrzeit, „Wochenende“ und „kommendes Jahr“ fehlen (Befund 1).
- E7/D3: Datumssegment und `cHash` legen Termine desselben Stücks zusammen. Verschiedene Pfadstämme bleiben getrennt. Zwei verschiedene Titel auf dem gekürzten Pfad würden zur Sammelseite.
- Nachbesserung: höchstens zwei Nachbesserungen, gewertet wird die letzte Antwort.

pushfähig: nein

## Nachprüfung

Geprüft am 02.01.2027 auf `claude/fork-scraper-6874a2`, Commit `ee216291`, gegen die Befunde 1–3 und D4 in `docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 8. Kein Code geändert, kein Probelauf mit der KI, nichts in die Datenbank geschrieben. Öffentlich gelesen: `https://www.duesseldorf.de/robots.txt` (unverändert gegenüber dem 01.01.2027). `python -m unittest tests.test_beschreibungen_schritt1 tests.test_beschreibung_quellen tests.test_beschreibung_veranstalter`: 45 Tests grün. Einzelne Regeln habe ich zusätzlich mit kurzen Aufrufen gegen `pipeline/beschreibung_quellen.py` gehalten.

**Ergebnis:** Befunde 1, 2 und 3 sind geschlossen. Ein niedriges Restrisiko bleibt bei engeren Zeitangaben. pushfähig: ja.

### Befund 1 ist für die genannten Zeitangaben geschlossen

`vorjahr_verstoesse` hat eigene Muster für Jahreszeit, Uhrzeit, Öffnungszeit, Wochenende und Spielzeit; der Zeitbezug kennt jetzt auch „kommendes Jahr“ (`pipeline/beschreibung_quellen.py:554–564`). Die Fälle aus Befund 1 treffen:
- „Im Sommer … täglich von 10 bis 18 Uhr“ → Jahreszeit, Uhrzeit, Öffnungszeit
- „Kommendes Jahr wieder Steine.“ → Zeitbezug
- „Einlass um 19:30.“ → Uhrzeit
- „Am Wochenende ist viel los.“ → Wochenende
- „Die neue Spielzeit beginnt.“ und „Zum Saisonstart …“ → Spielzeit
- „Geöffnet ab 10.“ und „Die Öffnungszeiten stehen online.“ → Öffnungszeit
- „In den Herbstferien …“ und „Im Winter …“ → Jahreszeit

Dieselben Fälle stehen im Test (`tests/test_beschreibungen_schritt1.py:216–221`). Ein Fund gilt weiter nur bei `vorjahr = true` und führt zuerst zur Nachbesserung (`pipeline/beschreibung_quellen.py:614`, `:634–636`).

Die zeitlose Mineralientage-Beschreibung bleibt ohne Fund (`tests/test_beschreibungen_schritt1.py:223–226`). Ebenfalls ohne Fund: „Die Winterreise von Schubert.“, „Uhrmacherkunst im Museum.“, „Ein Sommerfest für die ganze Familie.“, „Armbanduhren und Taschenuhren.“ Die Wortgrenze verhindert, dass „Winter“ in „Winterreise“ oder „Uhr“ in „Uhrmacherkunst“ greift. Die Liste sperrt diese zeitlosen Texte nicht zu Unrecht.

Engere Zeitangaben ohne die neuen Stichwörter fehlen noch, siehe Befund 4.

### Befund 2 ist geschlossen

`robots_erlaubt` lädt die robots.txt, legt nur `robots_regeln` in den Cache und gibt `robots_regeln_erlaubt` zurück (`pipeline/beschreibung_quellen.py:136–152`). `urllib.robotparser` wird nicht mehr aufgerufen. Mit der robots.txt von duesseldorf.de sperrt `robots_erlaubt` weiter `?tx_news=5`, `?cHash=abc`, `/?tx_foo=1`, `/typo3/`, `/typo3/index.php` und `/typo3conf/anderes`. Frei sind `/newsdetail/x`, `/stadtbuechereien/veranstaltungen`, `?seite=2` und die Allow-Ausnahme unter `/typo3conf/ext/site_duesseldorf/Resources/Public/` (`tests/test_beschreibungen_schritt1.py:59–69`). Keine von dieser robots.txt gesperrte Adresse wird dadurch frei. Frei wird nur, was die Google-Regel erlaubt und der alte Parser zu Unrecht sperrte.

### Befund 3 ist geschlossen

`gueltige_namen` nimmt eine Fundstelle nur, wenn davor und danach kein Buchstabe und keine Ziffer steht (`pipeline/beschreibung_quellen.py:426–432`). „Anna Schmidt“ gilt nicht in „SUSANNA SCHMIDT“ und nicht in „ANNA SCHMIDTKE“, wohl aber in „Mit ANNA SCHMIDT, Peter Wolf“, allein und in Klammern (`tests/test_beschreibungen_schritt1.py:201–208`). „Anne-Sophie Mutter“ und „Nina Petri,“ bleiben ganze Wörter. Die Großschreibung an der Fundstelle gilt weiter.

### Neuer Befund

### Niedrig

**4. Einige engere Zeitangaben fehlen in `vorjahr_verstoesse`.** Ohne Uhr, „täglich“ oder „geöffnet“ bleiben etwa „Die Messe ist von 10 bis 18.“, „Einlass ab 18.“, „Jeden Tag.“, „Abends ist Einlass.“, „Vormittags für Schulen.“, „Zu Ostern.“, „Über Weihnachten.“ und „In den Ferien.“ ohne Fund. Ein Vorjahrestext mit solchen Angaben kann freigegeben werden. Die Fälle aus Befund 1 sind getroffen. Die Liste gilt nur bei `vorjahr = true`.

### Antworten auf die Nachprüffragen

- Befund 1: Jahreszeit, Uhrzeit, Öffnungszeiten, Wochenende, Spielzeit und „kommendes Jahr“ werden getroffen. Zeitlose Texte wie die Mineralientage und „Winterreise“ bleiben frei. Engere Angaben ohne diese Stichwörter fehlen noch (Befund 4).
- Befund 2: `robots_erlaubt` entscheidet allein nach `robots_regeln_erlaubt`. Die von duesseldorf.de gesperrten Adressen bleiben gesperrt; die Allow-Ausnahme ist frei.
- Befund 3: Eine Fundstelle gilt nur noch als ganzes Wort.

pushfähig: ja

## Zweite Nachprüfung

Geprüft am 02.01.2027 auf `claude/fork-scraper-6874a2`, Commit `cae09bda`, gegen Befund 4 und D5 in `docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 8. Kein Code geändert, kein Probelauf mit der KI, nichts in die Datenbank geschrieben. `python -m unittest tests.test_beschreibungen_schritt1 tests.test_beschreibung_quellen tests.test_beschreibung_veranstalter`: 46 Tests grün. Einzelne Sätze habe ich zusätzlich mit kurzen Aufrufen gegen `vorjahr_verstoesse` gehalten.

**Ergebnis:** Befund 4 ist für die genannten Angaben geschlossen. Die neuen Muster sperren einige zeitlose Alters-, Preis- und Anzahlspannen. Ein Befund mittel. pushfähig: nein.

### Befund 4 ist für die genannten Angaben geschlossen

`vorjahr_verstoesse` hat die Muster Zeitspanne, Tageszeit und Feiertag (`pipeline/beschreibung_quellen.py:561–573`). Die Fälle aus Befund 4 treffen:
- „Die Messe ist von 10 bis 18.“ → Zeitspanne „von 10 bis 18“
- „Einlass ab 18.“ → Zeitspanne „ab 18“
- „Jeden Tag.“ und „Der Markt ist jeden Tag offen.“ → Tageszeit
- „Abends ist Einlass.“ und „Vormittags für Schulen.“ → Tageszeit
- „Zu Ostern.“ und „Über Weihnachten.“ → Feiertag
- dazu „von 10–18“, „von 10-18“, „Start um 20.“, „Jeden Abend Musik.“, „In der Adventszeit …“, „Über die Osterferien …“

Dieselben und ähnliche Fälle stehen im Test (`tests/test_beschreibungen_schritt1.py:221–225`). Ein Fund gilt weiter nur bei `vorjahr = true`.

„In den Ferien.“ ohne Feiertags- oder Jahreszeitwort bleibt ohne Fund. D5 nennt Osterferien und Adventszeit, nicht das bloße Wort Ferien. Das ändert die genannten Fälle nicht.

### Die Test-Gegenbeispiele bleiben frei

`test_keine_falschen_treffer` und `test_zeitlose_beschreibung` bleiben ohne Fund (`tests/test_beschreibungen_schritt1.py:228–239`): „Für Kinder ab 6 Jahren.“, „Tickets gibt es ab 12 Euro.“, „Bis 20 Personen je Gruppe.“, „Ab 18 J. erlaubt.“, „Um 50 % reduziert.“, Weihnachtsmarkt, Osterausstellung, Karnevalssitzung, „Schuberts Winterreise mit Klavier.“ und die Mineralientage. Weitere Namen ohne Zeit-Endung bleiben frei: Adventskalender, Pfingstkonzert, Sommerfest.

Die Ausnahme für Alter, Preis und Anzahl gilt nur hinter `ab`, `bis`, `um` und `gegen` (`pipeline/beschreibung_quellen.py:562–563`). Die Spanne `von … bis …` hat diese Ausnahme nicht (`:561`). Siehe Befund 5.

### Neuer Befund

### Mittel

**5. Die Zeitspanne `von … bis …` trifft Alter, Preise und Anzahlen.** `von\s+\d{1,2}\s*(?:bis|–|-)\s*\d{1,2}` (`pipeline/beschreibung_quellen.py:561`) prüft nicht, ob danach Jahre, Euro oder Personen stehen. Ohne Fund bleiben die Testfälle mit `ab`/`bis`. Mit Fund:
- „Für Kinder von 6 bis 12 Jahren.“ → „von 6 bis 12“
- „Tickets von 10 bis 20 Euro.“ → „von 10 bis 20“
- „Gruppen von 5 bis 15 Personen.“ → „von 5 bis 15“

F2 verlangt im Vorjahrestext gerade Zielgruppe und Charakter, keine Zeiten. Eine solche Angabe ist zeitlos. Bei `vorjahr = true` führt der Fund zur Nachbesserung; bleibt die Spanne stehen, wird der Text verworfen. Zusätzlich treffen `ab`/`um` ohne Einheit Fälle wie „FSK ab 12.“, „Kinder ab 3.“ und „Um 3 Säle erweitert.“ Die Tests nennen diese Formen nicht.

### Antworten auf die Nachprüffragen

- Zeitspanne, Tageszeit und Feiertag: „von 10 bis 18“, „jeden Tag“, „zu Ostern“ und die ähnlichen Angaben aus Befund 4 werden getroffen.
- Zeitlose Texte: die Beispiele in `test_keine_falschen_treffer` und `test_zeitlose_beschreibung` bleiben frei, darunter Weihnachtsmarkt, Osterausstellung, Karnevalssitzung und Winterreise. Alters-, Preis- und Anzahlspannen mit „von … bis …“ werden zu Unrecht getroffen (Befund 5).

pushfähig: nein

## Dritte Nachprüfung

Geprüft am 02.01.2027 auf `claude/fork-scraper-6874a2`, Commit `37d89622`, gegen Befund 5 und D6 in `docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 8. Kein Code geändert, kein Probelauf mit der KI, nichts in die Datenbank geschrieben. `python -m unittest tests.test_beschreibungen_schritt1 tests.test_beschreibung_quellen tests.test_beschreibung_veranstalter`: 46 Tests grün. Einzelne Sätze habe ich zusätzlich mit kurzen Aufrufen gegen `vorjahr_verstoesse` gehalten.

**Ergebnis:** Befund 5 ist geschlossen. Zwei niedrige Restpunkte. pushfähig: ja.

### Befund 5 ist geschlossen

`_KEINE_ZEIT` gilt jetzt für beide Zweige der Zeitspanne: `von … bis …` und `ab`/`bis`/`um`/`gegen` (`pipeline/beschreibung_quellen.py:550–551`, `:564–565`). Die Fälle aus Befund 5 bleiben ohne Fund:
- „Für Kinder von 6 bis 12 Jahren.“
- „Tickets von 10 bis 20 Euro.“
- „Gruppen von 5 bis 15 Personen.“
- dazu „Touren von 60 bis 90 Minuten.“, „Für Kinder von 6–12 J.“, „Eintritt von 8 bis 12 Euro.“, „Alter von 16 bis 99 Jahren.“, „von 10 bis 18 Personen.“

Dieselben Spannen mit Jahren, Euro, Personen und Minuten stehen im Test (`tests/test_beschreibungen_schritt1.py:234–236`). Zeitspannen ohne solche Einheit treffen weiter: „Die Messe ist von 10 bis 18.“, „Geöffnet von 10 bis 18.“, „Die Halle ist von 10–18 offen.“, „von 10-18“, „Einlass ab 19.“, „Start um 20.“

Die bloße Form „10–18“ oder „10-18“ ohne `von`/`bis`/`ab`/`um`/`gegen` trifft das Muster nicht. Siehe Befund 6.

### Zeitlose Tests bleiben frei

`test_keine_falschen_treffer` und `test_zeitlose_beschreibung` bleiben ohne Fund (`tests/test_beschreibungen_schritt1.py:228–242`), einschließlich der neuen Spannen und der Namen Weihnachtsmarkt, Osterausstellung, Karnevalssitzung und Winterreise. Weitere Namen ohne Zeit-Endung bleiben frei: Adventskalender, Pfingstkonzert, Sommerfest.

### Neue Befunde

### Niedrig

**6. Die Spanne „10–18“ ohne Einleitungswort wird nicht gefunden.** D5 nennt „10–18“ als Zeitspanne ohne „Uhr“ (`docs/plan-beschreibungen-2027-01-01.md:515`). Das Muster verlangt `von` vor der Spanne oder `ab`/`bis`/`um`/`gegen` vor der Zahl (`pipeline/beschreibung_quellen.py:564–565`). „Die Halle ist von 10–18 offen.“ wird gefunden, „10–18“ und „10-18“ allein nicht. „10–18 Uhr“ trifft weiter die Uhrzeit.

**7. Zeitlose Angaben ohne Einheit in `_KEINE_ZEIT` treffen weiter.** Die Ausnahme greift nur, wenn nach der Zahl ein Wort wie Jahr, Euro oder Person steht. Ohne Fund bleiben die Testfälle mit diesen Wörtern. Mit Fund, Muster Zeitspanne oder Tageszeit:
- „FSK ab 12.“, „Kinder ab 3.“, „Ab 18 erlaubt.“
- „Für Kinder von 6 bis 12.“ ohne „Jahren“
- „Um 3 Säle erweitert.“, „Klasse 5 bis 8.“, „Saal 2 bis 4.“
- „jeden Monat ein Konzert.“

Das sind Alter, Anzahl oder Reihenrhythmus, keine Uhrzeit. Bei `vorjahr = true` führt der Fund zur Nachbesserung. Die Formen mit Einheit aus D6 bleiben frei.

### Antworten auf die Nachprüffragen

- Die Spanne „von … bis …“ nimmt Jahre, Euro, Personen und die übrigen Angaben aus `_KEINE_ZEIT` aus. „von 10 bis 18“ und „von 10–18“ werden weiter gefunden. Die bloße Form „10–18“ nicht (Befund 6).
- Zeitlose Sätze mit Einheit, die Testnamen und die Mineralientage bleiben frei. Ohne Einheit treffen Zeitspanne und Tageszeit noch einzelne zeitlose Sätze (Befund 7). Feiertag trifft die geprüften Namen nicht.

pushfähig: ja
