# Cursor-Prüfung: Plan Event-Beschreibungen (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `770b41cd`. Grundlage: `docs/plan-beschreibungen-2027-01-01.md`. Kein Code geändert, keine Datenbank abgefragt. Die Live-Zahlen des Plans (5.161 Termine, 2.118 ohne Text, die Tabellenzeilen und die Ursachen-Zählungen) sind nicht nachgezählt. Öffentlich gelesen: `https://www.duesseldorf.de/robots.txt` und `https://duesseldorf.de/robots.txt`. Die Wildcard-Regeln habe ich gegen `urllib.robotparser` der Projekt-Python geprüft.

**Ergebnis:** acht Befunde, davon drei hoch und drei mittel. freigabefähig: nein.

## Was hält

### U1–U7 gegen den Code

**U1.** `GESPERRT` enthält `duesseldorf.de` (`pipeline/beschreibung_quellen.py:52–54`). `_gesperrt` vergleicht den Host ohne `www.` (`:77–79`). Die Websuche schließt dieselbe Domain zusätzlich aus (`:245`). `seite_laden` bricht bei Sperre oder robots ab (`:106–108`). Die robots.txt von `www.duesseldorf.de` und `duesseldorf.de` sperrt am 01.01.2027 nur `Disallow:/*?tx_*`, `Disallow:/*?cHash*`, `/typo3/` und `/typo3conf/` (mit einer Allow-Ausnahme). Gewöhnliche Seiten ohne diese Parameter sind erlaubt. Die Stadtbüchereien lesen `https://www.duesseldorf.de/stadtbuechereien/veranstaltungen` und Detailseiten `/newsdetail/…` (`scraper/tier2/stadtbuechereien.py:31–32`, `:297`). Die Bürgerhäuser lesen die fünf Programm-URLs unter `/buergerhaeuser/…` (`scraper/tier2/buergerhaeuser.py:53–76`). Beide Adressarten sind laut robots.txt lesbar. Die Zählungen 322/323 und 63/63 habe ich nicht nachgezählt. Zur Lücke der Wildcard-Prüfung siehe Befund 4.

**U2.** `MAX_UEBERNAHME = 7` (`pipeline/beschreibung_quellen.py:310`). `_woerter` schreibt alles klein (`:67–68`), deshalb zählt die Prüfung Namen und großgeschriebene Wörter mit. `umschreiben` macht heute einen ersten Versuch und eine Nachbesserung (`:354–371`). Die Freigabe verlangt `uebernahme_woerter <= 7` (`:377–379`). Der Prompt erlaubt Eigennamen schon wörtlich (`:297`). Die Ursache trifft den Code. Die genannten Probestücke habe ich nicht wiederholt.

**U3.** Der Prompt verlangt, dass die Seite genau dieses Event beschreibt (`:292–293`). Eine Seite mit den Tagen des Vorjahres kann `passt=false` auslösen. Die Mineralientage-Seite habe ich nicht neu gelesen.

**U4.** Savoy setzt `quelle_url` auf die Startseite (`scraper/tier2/savoy_theater.py:133`). KaBARett FLiN setzt die Programmseite (`scraper/tier2/kabarett_flin.py:117`). Die Bürgerhäuser setzen die jeweilige Programmseite (`scraper/tier2/buergerhaeuser.py:246`). `sammel_pfade` markiert Seiten, auf die Termine mit verschiedenen Titeln zeigen (`pipeline/beschreibung_quellen.py:583–595`). `veranstalter_nachziehen` schreibt daraus keinen Text (`:752–756`). Die Ursache trifft den Code. Die Stückzahlen habe ich nicht nachgezählt.

**U5.** Beide offenen Abfragen verlangen `beschreibung_gesucht_am` leer (`:478`, `:637`). Nach einem Versuch setzen beide Schreibwege das Feld (`:526`, `:773`). Ein späterer Text auf derselben Seite wird nicht erneut gelesen. Das trifft den Code.

**U6.** `BESCHREIBUNG_TAGE = 60`, `FERN_BESCHREIBUNGEN = 100` (`:458–460`). Rausgegangen bleibt im 60-Tage-Fenster (`:477`). Veranstalter-Ferntermine nur ab Tag 61, nur Rang bis `TICKETVERKAUF`, höchstens 100 (`:649–652`). Der Scraper-Lauf hat `timeout-minutes: 240` und läuft alle drei Tage (`.github/workflows/scrape.yml:9`, `:82`). Die Ursache trifft den Code.

**U7.** Ein Stück ist Titel, Ort und `_seiten_pfad` derselben `quelle_url` (`:573–580`). Der Text geht nur an die Termine dieses Stücks (`:772–776`). Geschwister mit gleichem Titel und Ort, aber anderer Quelle oder anderer Seite, bekommen ihn nicht. Das trifft den Code.

**Kleinigkeit Theater an der Kö.** `_seiten_pfad` entfernt nur Segmente `YYYY-MM(-DD)` (`:566`). Ein Segment `13-05-2027_20-00` bleibt stehen. Jeder Termin bleibt ein eigenes Stück. Das trifft den Code.

### E3 und E4, Zeit und Schleifen

Schritt 3b bleibt bei 40 + 60 Minuten (`main.py:417–419`). Beide Nachzieh-Funktionen hören nach `max_sekunden` auf (`pipeline/beschreibung_quellen.py:517–519`, `:747–749`). Eine größere Warteschlange verlängert den Beschreibungsteil deshalb nicht über diese Budgets. Das Workflow-Limit von 240 Minuten reißt durch E4 allein nicht, solange die übrigen Schritte in ihrem heutigen Rahmen bleiben. Die Planangabe „heute ≈ 150 von 240 Minuten“ habe ich nicht an einem Lauf gemessen.

Eine im Lauf dauerhaft leere, aber lesbare Seite wird heute als gelesen markiert, sobald HTML kam (`:691–695`, `:771–773`). E3 öffnet sie nach 30 Tagen erneut und markiert sie nach dem nächsten Fehlschlag wieder. Innerhalb eines Laufs entsteht daraus keine Endlosschleife. Netzfehler bleiben schon heute offen und kommen im nächsten Lauf wieder (`:767–770`); das ist der bestehende Weg, keine neue Schleife. Sammelseiten und robots-Sperren schließt E3 aus.

E5 als eigener `workflow_dispatch`-Lauf mit 4 Stunden liegt außerhalb des Scraper-Limits.

### E7

Die geplante Erweiterung von `_seiten_pfad` um `TT-MM-JJJJ(_HH-MM)` trifft die Kö-URLs, die `_seiten_pfad` heute stehen lässt (`:566`).

### E8, Anzeige und App

Die Eventseite ruft `BeschreibungText` ohne `fett` auf (`web/app/event/[kategorie]/[slug]/page.tsx:334`). `BeschreibungText` zeigt Sternchen nur bei `fett` (`web/components/beschreibung-text.tsx:11`). `kurzBeschreibung` in `web/lib/beschreibung.ts` entfernt `**` über `ohneFett` (`:41–42`, `:59–60`). Meta-Description und Karten nutzen diese Funktion. Die App unter `app/` enthält keine eigene Beschreibungsanzeige; sie übernimmt die Website. Einen Newsletter mit Eventtexten habe ich in `pipeline/` und den Mail-Routen nicht gefunden. Das Admin-Textfeld darf die Sternchen zeigen (E9); die Bearbeitung liest `beschreibung` (`web/app/api/admin/events/[id]/route.ts:16`).

`LISTENPUNKT` verlangt Leerraum nach `*` (`web/lib/beschreibung.ts:6`). `**Wort**` wird dadurch nicht zur Liste.

### Was E3/E4 und U1 sonst noch tragen

Die Bürgerhäuser-Adressen sind Listenseiten mit vielen Titeln. Nach E1 bleiben sie Sammelseite, wie der Plan unter E1 und U4 sagt. F3 kann das später ändern; das ist ein eigener Schritt.

## Befunde

### Hoch

**1. E2: Großschreibung in der Quelle ist keine Namensprüfung.** E2 nimmt Wortfolgen aus der 7-Wörter-Grenze, „deren Wörter in der Quelle großgeschrieben sind“. `_woerter` kennt heute keine Großschreibung (`pipeline/beschreibung_quellen.py:67–68`). Im Deutschen sind Substantive und der Satzanfang großgeschrieben. Ein Satz wie „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ hat in der Quelle die großgeschriebenen Wörter Die, Ausstellung, Werke, Künstler, Ehrenhof. Bleiben nur die kleingeschriebenen Wörter in der Lauflänge, ist die längste Folge 1. Der wörtlich übernommene Satz bestünde die Prüfung. Der Plan nennt keinen anderen Algorithmus (keine Namensliste, kein Ausschluss von Satzanfang und Substantiv). Die Lücke trifft die Regel „eigener Wortlaut“ in CLAUDE.md und im Prompt (`:295–297`).

**2. E6: Gleicher Titel, gleicher Ort und gleiche Reihe reichen nicht.** Eine Reihe entsteht aus bereinigtem Titel und Ort, sobald der Titel nicht in `_GENERISCHE_TITEL` steht (`pipeline/reihen_zuordnen.py:35–39`, `:79–84`). „Öffentliche Führung“ steht dort nicht. Alle Termine mit diesem Titel am Kunstpalast können dieselbe `reihe_id` tragen, auch wenn jede Ausstellung eine eigene Seite und einen eigenen Inhalt hat. `_stueck_schluessel` hält sie heute über den Seitenpfad getrennt (`pipeline/beschreibung_quellen.py:573–580`). E6 lässt den Seitenpfad weg und überträgt den Text, sobald Reihe, Titel und Ort passen. Die Planbegründung „weil dann die Reihe oder der Ort nicht passt“ trifft den Reihen-Code nicht. Dieselbe Lücke gilt für wiederkehrende Titel mit wechselndem Programm. Die angekündigte Prüfliste vor dem Livegang ist keine Regel im Übertragungsschritt.

**3. E10: Die Kachel kann die genannten Termine aus dem Event-Pool nicht zählen.** `eventPoolLaden` lädt den Pool bis Tag 60, laufende Termine mit `datum_bis` eingeschlossen (`web/lib/daten.ts:52`, `:191–197`, `:217`, `:334–343`). Der Ausblick liegt im Fernpool ab Tag 61 (`:358–359`, `:380`). Der Plan selbst zählt 2.118 leere Termine ab heute und 1.183 davon im Ausblick, und die Unterzeile sagt „davon nächste 60 Tage: M“. Beides setzt eine Menge voraus, die größer ist als der 60-Tage-Pool. „Die Zahlen kommen aus dem Event-Pool (`eventPoolLaden`, keine neue Abfrage)“ widerspricht dieser Menge.

Dazu drei Zählfragen, die der Plan offenlässt. Das Cockpit zählt Lücken heute aus `pool.events`, also nach `buendeln` (`web/lib/admin/cockpit.ts:187`, `web/lib/termine.ts:99`). Mehrere Uhrzeiten desselben Titels am selben Tag werden ein Eintrag. Die Abnahme verlangt dieselbe Zahl wie eine Zählung in der DB. Dauerangebote liegen im Pool, erscheinen aber nicht in Tageslisten (`web/lib/datum.ts:283–293`); der Plan sagt nicht, ob sie mitzählen. Laufende Ausstellungen liegen im Pool; `eventLuecken` zählt die 7-Tage-Woche ohne `mitLanglaeufern` (`web/lib/admin/ampeln.ts:104`), Langläufer also nur am Starttag. Die große Kachel sagt „laufende Ausstellungen eingeschlossen“.

Der Klick auf die Eventliste trifft die Kachelzahl ebenfalls nicht. Ohne `von`/`bis` setzt die Liste heute bis heute+6 (`web/app/api/admin/events/route.ts:17–18`). `LISTEN_SPALTEN` enthält kein `beschreibung` (`:9–11`), `LISTEN_FILTER` kein `ohne_beschreibung` (`web/lib/admin/events.ts:228`). Der Eintrag „Zu erledigen“ für 7 Tage kann dem Muster „Events ohne Bild (7 Tage)“ folgen (`web/lib/admin/cockpit.ts:239`). Die große Kachel braucht einen weiteren Zeitraum in der Adresse.

### Mittel

**4. E1: `robots_erlaubt` sperrt `?tx_` und `?cHash` nicht.** E1 sagt, solche Adressen blieben über die robots-Prüfung gesperrt. `robots_erlaubt` nutzt `urllib.robotparser` (`pipeline/beschreibung_quellen.py:85–99`). Mit den Live-Regeln liefert `can_fetch` für `…/veranstaltungen?tx_foo=1` und `…/foo?cHash=abc` jeweils erlaubt; `/typo3/` und `/typo3conf/` bleiben gesperrt. Heute deckt `GESPERRT` die ganze Domain. Nach dem Streichen von `duesseldorf.de` würde `seite_laden` eine TYPO3-Adresse mit diesen Parametern abrufen, falls die Websuche sie liefert. Die Scraper-Adressen der Stadtbüchereien und Bürgerhäuser tragen diese Parameter nicht.

**5. F2: „keine Daten oder Jahre im neuen Text“ schützt Vorjahresseiten nicht.** Der Prompt lässt die KI heute `passt=false` setzen, wenn die Seite ein anderes Datum nennt. F2 lockert das, wenn der neue Text keine Daten und keine Jahre enthält. Monatsnamen, „im September“, „letztes Jahr“ und ein inzwischen anderes Programm derselben jährlichen Seite bleiben möglich. Die zweite Bedingung „Eventseite derselben Quelle“ hält die Seite fest, nicht den Inhalt dieses Jahres. Datum und Uhrzeit auf unserer Seite ersetzen den fehlenden Abgleich des Programms nicht.

**6. E8/E9: Die Liste der Klartext-Stellen ist unvollständig, und die Social-Auswahl entfernt `**` nicht.** Der Plan nennt Meta-Description, Karten, Social-Auswahl, JSON-LD, Suche, Symbolbild, Sprachprüfung und die Python-Eingaben. Die Social-Auswahl importiert `kurzBeschreibung` aus `web/lib/social/konfig.ts` (`web/app/api/intern/social-auswahl/route.ts:23`, `:172`). Diese Funktion kürzt nur und entfernt keine Sternchen (`web/lib/social/konfig.ts:9–16`). Nach E8 könnten `**` in `beschreibung_kurz` stehen. JSON-LD setzt `kurzBeschreibung(…) ?? e.beschreibung` (`web/lib/json-ld.ts:156`); liefert die Kürzung `null`, ginge der Rohtext weiter. Weitere Stellen mit Rohtext: `themaPasst` (`web/lib/ableitungen.ts:164–165`), die Längenwertung der Beliebtheit (`:61`), `istStamm` (`:571`). Die Python-Eingaben Magazin, Bekanntheit und Unterkategorien nennt der Plan (`pipeline/magazin.py:476`, `pipeline/bekanntheit.py:71`, `pipeline/unterkategorien.py:82`).

E9 schaltet `fett` für alle Event-Texte ein. Ein gespeicherter Scraper-Text, der selbst `**` enthält, würde auf der Eventseite dann fett erscheinen. Ob solche Texte im Bestand liegen, habe ich nicht in der Datenbank geprüft. `ohneFett` entfernt nur paarige `**…**` (`web/lib/beschreibung.ts:38–42`); unpaarige Sternchen blieben in Meta und Karten stehen.

### Niedrig

**7. F1 a: Die Gleichheitsprüfung ist nur dicht, wenn beide Seiten gleich behandelt werden.** „Text ohne Sternchen Zeichen für Zeichen gleich“ trägt, wenn alter und neuer Text mit derselben Funktion von `**` befreit und dann unverändert verglichen werden. Der Plan nennt weder `ohneFett` noch den Umgang mit unpaarigen Sternchen, vorhandenen `**` im alten Text und abweichendem Leerraum. Eine Änderung außer den Sternchen muss den alten Text stehen lassen; das sagt der Plan. Die fehlende Festlegung ist die Lücke, nicht die Idee der Prüfung.

**8. E4: „im Lauf neu aufgenommene Termine“ ist nicht definiert.** `neuSeitLauf` im Cockpit zählt `erstellt_am` seit dem letzten Lauf (`web/lib/admin/cockpit.ts:250`). Der Event-Status `neu` ist ein Altwert. Ohne Festlegung kann die erste Gruppe leer bleiben oder alte Zeilen mitnehmen.

## Antworten auf die Prüffragen

- U1–U7 treffen den Code. duesseldorf.de ist laut robots.txt für gewöhnliche Seiten lesbar. Die Wildcard-Sperren wertet der vorhandene robots-Prüfer nicht aus (Befund 4).
- E2 öffnet die Lücke für wörtlich übernommene Sätze mit großgeschriebenen Substantiven (Befund 1).
- Die Budgets 40 + 60 Minuten halten den Beschreibungsteil. Das Workflow-Limit reißt dadurch nicht. Dauerhaft leere Seiten erzeugen mit der 30-Tage-Regel keine Schleife im Lauf.
- E6 kann einen Text auf einen Termin mit anderem Inhalt übertragen (Befund 2).
- Klartext geht an mehr Stellen als der Plan nennt; die Social-Auswahl entfernt `**` heute nicht. Scraper-Texte mit `**` würden nach E9 auf der Eventseite fett (Befund 6). Die App hat keine eigene Anzeige.
- F1 a ist dicht, sobald beide Texte gleich von Sternchen befreit und sonst unverändert verglichen werden (Befund 7).
- F2 reicht als Schutz bei Vorjahresseiten nicht (Befund 5).
- Die Kachel zählt mit `eventPoolLaden` nicht dieselben Termine wie „sichtbare künftige Termine“ und nicht den Ausblick. Laufende Ausstellungen liegen im Pool; Dauerangebote und die Bündelung sind unbenannt (Befund 3).

freigabefähig: nein
