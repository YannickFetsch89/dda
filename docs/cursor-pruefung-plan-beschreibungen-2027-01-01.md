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

## Nachprüfung

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `ce14b3ca`, gegen die Befunde 1–8 oben und Fassung 2 des Plans (`docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 7). Kein Code geändert. Tests, SQL, Pipeline und Datenbank habe ich nicht ausgeführt. Die Live-Zahlen des Plans habe ich nicht nachgezählt.

**Ergebnis:** Befunde 3 (Zählregeln), 4, 5, 7 und 8 sind geschlossen. Befund 6 ist in der Liste geschlossen, der Speicherweg lässt Meldungen aus. Befunde 1 und 2 bleiben teilweise offen. Fassung 2 bringt zwei neue Befunde, davon einen hoch. freigabefähig: nein.

### Die acht Befunde

**Befund 1 ist nicht geschlossen.** Fassung 2 nimmt nur Folgen von mindestens zwei großgeschriebenen Wörtern aus, lässt den Satzanfang weg und setzt die 40-%-Grenze (Plan E2). Der Satz „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ bleibt damit eine Übernahme von 9 Wörtern: „Die“ steht am Satzanfang, die übrigen großgeschriebenen Wörter stehen einzeln. Das trifft das Beispiel aus der ersten Prüfung.

Wörtliche Sätze können trotzdem durchgehen. „Ein Komma trennt die Folge nicht“ war für „Nina Petri, Andreas Petri“ gedacht und gilt genauso für großgeschriebene Substantive. Der Satz „Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss.“ hat 9 Wörter. „Malerei, Skulptur“ wird zur Namensfolge, „und“ unterbricht. Übrig bleiben 7 Wörter, die Grenze `MAX_UEBERNAHME = 7` lässt 7 zu (`pipeline/beschreibung_quellen.py:310`, `:379`). Der Namensanteil liegt unter 40 %. Ebenso wird „Öffentliche Führung“ oder „Große Ausstellung“ zur Namensfolge, obwohl das keine Namen sind. „Bald beginnt die Öffentliche Führung durch das Atelier.“ hat 8 Wörter, nach Abzug der zwei Namenswörter 6. Die heutige Prüfung schreibt alle Wörter klein (`:67–68`); die neue Regel steht nur im Plan.

**Befund 2 ist für „Öffentliche Führung“ geschlossen, für wechselnde Programme nicht.** (a) verlangt dieselbe Seite nach `_seiten_pfad` (`pipeline/beschreibung_quellen.py:557–570`). Führungen zu verschiedenen Ausstellungen mit verschiedenen Seiten bleiben getrennt. (b) nimmt „Öffentliche Führung“ und die anderen Führungstitel in `_GENERISCHE_TITEL` auf; heute fehlen sie dort (`pipeline/reihen_zuordnen.py:35–39`). Ohne eigene Seite und mit diesem Titel wird nichts übertragen.

Ein wiederkehrender Titel mit eigenem Inhalt bleibt übertragbar. „Jazzfrühschoppen“ hat mehr als ein Kernwort und steht nicht in der geplanten Generikliste. Hat nur ein Geschwister einen Quelltext, gibt es in der Gruppe eine einzige `beschreibung_quelle`, und (b) überträgt ihn auf die leeren Termine. (a) überträgt ebenso, wenn alle Termine dieselbe Serienseite haben. Die Regel „gibt es zwei verschiedene Texte, wird nichts übertragen“ greift erst, wenn schon zwei Texte da sind. Die Prüfliste vor dem Livegang bleibt eine Sichtprüfung, keine Regel im Übertragungsschritt.

**Befund 3 ist in den Zählregeln geschlossen.** Die Zahlen kommen aus `admin_beschreibung_zahlen()`, nicht aus dem 60-Tage-Pool. Gezählt werden Zeilen mit `abgelehnt = false`, `datum ≥ heute` oder `datum_bis ≥ heute`, Datum in Europe/Berlin. Laufende Ausstellungen und Dauerangebote zählen mit. Die Liste filtert heute `datum ≤ bis` und `datum ≥ von` oder `datum_bis ≥ von`, ohne `abgelehnt` nur sichtbare Zeilen (`web/app/api/admin/events/route.ts:22–26`, `:36`). Der Klick setzt `von` auf heute und `bis` auf heute + 2 Jahre. Die Scraper holen höchstens 365 Tage (`config.py:84`, `:87–98`). Eine Zeile mit Beginn nach heute + 2 Jahre käme in der Funktion vor und in der Liste nicht; die heutigen Fenster erzeugen solche Zeilen nicht. „Ohne Text“ ist in der Funktion `btrim`, in der Liste `null` oder `''`. Der Plan lässt die SQL prüfen, dass reine Leerzeichen im Bestand nicht vorkommen. Zur Freigabe der Funktion siehe Befund 9.

**Befund 4 ist geschlossen.** `robots_erlaubt` soll zusätzlich zu `urllib.robotparser` Regeln mit `*` und `$` prüfen; eine ablehnende Prüfung sperrt (`pipeline/beschreibung_quellen.py:85–99`). Die Tests nennen die Live-Fälle `?tx_foo=1`, `?cHash=abc` und `/newsdetail/…`. Der Prüfer muss Pfad und Abfrage gegen die Regel halten, sonst bleiben die beiden Sperr-Tests rot.

**Befund 5 ist geschlossen.** F2 verlangt die Kennzeichnung `vorjahr`, beschränkt den Text auf Art, Thema, Zielgruppe, Ort und Charakter und verwirft Jahreszahl, Datum, Monats- und Wochentagsnamen sowie die genannten Vorjahreswörter. Der Nachversuch nach 30 Tagen steht in F2. Der Absatz E3 nennt weiter nur Termine ohne Text oder mit kurzem Text; ein Vorjahrestext ist weder leer noch kurz. Die Öffnung dieser Zeilen muss E3 mitlesen, sonst bleibt der Vorjahrestext stehen. Das ist eine Lücke zwischen zwei Absätzen, keine offene Inhaltsschranke. Fassung 2 ist enger als die Entscheidung „F2 ja“; der Plan weist den Auftraggeber darauf hin.

**Befund 6 ist in der Liste geschlossen.** Social-Auswahl, JSON-LD-Rückfall, `themaPasst`, Längenwertung, `sprachtreffer`, `istStamm`, Symbolbild und die Python-Eingaben stehen in E9. `ohneFett` soll übrig gebliebene `**` entfernen. `_unsichtbare_entfernen` läuft zu Beginn von `events_speichern` über die Scraper-Events (`database/client.py:858–859`, `:639–640`). `beschreibung_quellen.py` schreibt direkt in die Tabelle (`pipeline/beschreibung_quellen.py:536`, `:782`) und behält die Sternchen. Die Redaktion schreibt über die Admin-Route, nicht über `client.py`. Freigegebene Meldungen ebenfalls nicht: `eventEinfuegen` legt die Zeile mit dem Meldetext an (`web/app/api/admin/meldungen/route.ts:140`, `:165`). Ein Meldetext mit `**` käme so in `events.beschreibung` und würde nach E9 auf der Eventseite fett. Der Wächter-Test sucht `.beschreibung` in `web/app`, `web/lib` und `web/components`. Die Erlaubnis für `kurzBeschreibung` trifft nur, wenn auch `web/lib/social/konfig.ts` die Sternchen entfernt; heute kürzt diese Funktion nur (`:9–15`).

**Befund 7 ist geschlossen.** F1 vergleicht `ohne_fett(neu)` Zeichen für Zeichen mit dem alten Text, einschließlich Leerraum. Nach den Paaren darf kein `**` bleiben, erlaubt sind 1–8 Hervorhebungen. Python und TypeScript nutzen denselben Ausdruck und gemeinsame Testfälle. Bearbeitet werden nur Texte ohne `**` mit Quelltext oder Redaktionstext.

**Befund 8 ist geschlossen.** „Neu“ heißt `erstellt_am ≥ lauf_start`. `lauf_start` setzt `main.py` schon für IndexNow (`main.py:253`). `status = neu` zählt nicht.

### Neue Befunde

### Hoch

**9. E10: Die SQL-Funktion ist für das Cockpit so nicht aufrufbar.** Der Plan gibt `admin_beschreibung_zahlen()` nur der Service-Rolle frei. Das Cockpit ruft RPCs mit dem Token des Admins auf (`web/lib/admin/cockpit.ts:122`, `web/app/api/admin/cockpit/route.ts:6`, `web/lib/admin/sitzung.ts:18`). Die bestehende Funktion `admin_cockpit_zahlen` ist `SECURITY DEFINER`, prüft `ist_admin()` und hat `GRANT EXECUTE` für `authenticated` (`database/admin_cockpit_2026-11-23.sql:17–24`, `:38–39`). Nur `service_role` würde den Aufruf aus dem Cockpit abweisen. Der Plan nennt weder `REVOKE` noch die Prüfung `ist_admin()`. Ohne `REVOKE` vergibt Supabase `EXECUTE` an `anon` und `authenticated`; eine `SECURITY DEFINER`-Funktion ohne Admin-Prüfung wäre dann für diese Rollen offen.

### Mittel

**10. E2 lässt wörtliche Sätze mit Namensfolgen weiter zu.** Siehe Befund 1. Die 7-Wörter-Grenze und die 40-%-Grenze fangen den Satz aus der ersten Prüfung, nicht Sätze mit zwei großgeschriebenen Substantiven hintereinander oder mit Komma dazwischen.

**11. E6 überträgt weiter bei wiederkehrenden Titeln mit wechselndem Inhalt.** Siehe Befund 2. „Öffentliche Führung“ ist abgedeckt. Ein Titel wie „Jazzfrühschoppen“ mit nur einem Quelltext in der Gruppe nicht.

### Niedrig

**12. E10: Liste und Funktion haben nicht dieselbe Obergrenze und nicht denselben Leer-Test.** Die Liste endet bei heute + 2 Jahre, die Funktion hat keine obere Datumsgrenze. Leer heißt in der Liste `''`, in der Funktion `btrim`. Beides trifft die heutigen Scraper-Fenster und den Bestand nur, solange keine fernere Zeile und kein Text nur aus Leerzeichen vorkommt.

**13. E9: Meldetexte laufen nicht durch `database/client.py`.** Das Entfernen von `**` beim Speichern trifft Scraper-Events. Freigegebene Meldungen schreibt die Admin-Route direkt (`web/app/api/admin/meldungen/route.ts:165`).

### Neue Risiken der Fassung 2

Die eigene robots-Prüfung schließt die Wildcard-Lücke, wenn sie Pfad und Abfrage prüft und die drei Tests trägt. Die Kombination „eine der beiden Prüfungen dagegen“ ist streng genug: `urllib.robotparser` allein würde `?tx_` weiter erlauben.

Das Entfernen von `**` in `client.py` trifft den Scraper-Weg und lässt die Schreibwege von `beschreibung_quellen.py` und der Event-Bearbeitung unberührt. F1 muss denselben Weg wie `beschreibung_quellen.py` nehmen; liefe F1 über `events_speichern`, fielen die neuen Sternchen wieder weg. Meldungen bleiben der offene Schreibweg (Befund 13).

`beschreibung_vorjahr` trägt den Nachversuch, wenn E3 diese Zeilen öffnet. Fehlt die Spalte, darf Schritt 1 nicht vor der SQL von Schritt 0 live gehen. Der Plan legt Schritt 0 vor Schritt 1.

Der Wächter-Test findet neue Rohtext-Stellen nur, soweit sie `.beschreibung` schreiben und nicht schon `ohneFett` oder `kurzBeschreibung` aufrufen. `kurzBeschreibung` in `web/lib/social/konfig.ts` muss dieselbe Sternchen-Regel bekommen wie `web/lib/beschreibung.ts`.

### Antworten auf die Nachprüffragen

- Nicht alle acht Befunde sind geschlossen. 4, 5, 7 und 8 sind geschlossen. 3 ist in der Zählung geschlossen, die Freigabe der Funktion nicht (Befund 9). 6 ist in der Liste geschlossen, Meldungen bleiben ein Schreibweg mit `**`. 1 und 2 bleiben teilweise offen.
- Die E2-Regel verwirft den Satz aus der ersten Prüfung. Wörtliche Sätze mit „Malerei, Skulptur“ oder „Öffentliche Führung“ können die 7-Wörter-Grenze trotzdem bestehen.
- E6 (a)/(b) hält „Öffentliche Führung“ getrennt. Wechselnde Programme mit eigenständigem Titel und nur einem Quelltext werden weiter übertragen.
- Funktion und Eventliste zählen dieselben Zeilen, soweit Beginn und Laufzeit in den heutigen Fenstern liegen und kein Text nur aus Leerzeichen besteht. Das Cockpit kann die Funktion mit der geplanten Freigabe nur für die Service-Rolle nicht aufrufen.

freigabefähig: nein

## Zweite Nachprüfung

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `ce5da2e7`, gegen die offenen und neuen Befunde der ersten Nachprüfung und Fassung 3 des Plans (`docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 7, „Nachprüfung und Fassung 3“). Kein Code geändert. Tests, SQL, Pipeline und Datenbank habe ich nicht ausgeführt.

**Ergebnis:** Befunde 5, 6/13, 9 und 12 sind geschlossen. Befunde 1/10 und 2/11 bleiben teilweise offen. freigabefähig: nein.

### Befund 9 ist geschlossen

Fassung 3 gibt die Rechte wie bei `admin_cockpit_zahlen`: `SECURITY DEFINER`, `STABLE`, `SET search_path = public, pg_temp`, Eigentümer `postgres`, Prüfung `ist_admin()` mit `ERRCODE 42501`, `REVOKE EXECUTE` von `PUBLIC` und `anon`, `GRANT EXECUTE` an `authenticated` (Plan E10; `database/admin_cockpit_2026-11-23.sql:16–24`, `:37–39`). Das Cockpit ruft RPCs mit dem Token des Admins auf (`web/lib/admin/cockpit.ts:122`, `web/app/api/admin/cockpit/route.ts:6`, `web/lib/admin/sitzung.ts:18`). Der Kontrollblock prüft `definer`, `anon_darf = false` und `authenticated_darf = true`. Die Funktion liefert nur Zahlen. „Nur Service-Rolle“ aus Fassung 2 entfällt.

### Befund 1/10 ist für die Beispielsätze geschlossen, für Sätze mit Namensliste nicht

Die Regel der Fassung 2 entfällt. Ausgenommen ist nur eine Namensliste mit mindestens zwei Einträgen zu je 2–4 großgeschriebenen Wörtern, jeder Eintrag wörtlich in `namen`. Die Großschreibung wird vor dem Kleinschreiben geprüft; die heutige Wortzerlegung schreibt alles klein (`pipeline/beschreibung_quellen.py:67–68`). Die Grenze bleibt 7 (`:310`, `:379`).

Die Beispielsätze beider Prüfungen:

| Satz | Ergebnis nach Fassung 3 |
|---|---|
| „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ | keine Liste, 9 Wörter, verworfen |
| „Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss.“ | Einträge aus je einem Wort, 9 Wörter, verworfen |
| „Bald beginnt die Öffentliche Führung durch das Atelier.“ | keine Liste, 8 Wörter, verworfen |
| „Große Ausstellung, Öffentliche Führung“ in einem Satz | nicht in `namen`, verworfen |
| „mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke“, alle vier in `namen` | besteht, so gewollt |
| dieselbe Liste, ein Name fehlt in `namen` | verworfen |

Ein wörtlicher Satz mit einer echten Namensliste kann trotzdem bestehen. „Heute Abend spielen Anna Schmidt, Peter Wolf im Hof.“ hat 9 Wörter. Stehen beide Namen in `namen`, bleiben „Heute Abend spielen im Hof“, 5 Wörter, unter der Grenze 7. „Mit Bernhard Bettermann und Nina Petri beginnt der Abend im Foyer.“ ebenso: nach Abzug der vier Namenswörter bleiben 6. Die Prüfung zählt den Rest am Stück, sieht den übernommenen Satz aber nicht mehr als Folge über 7 Wörtern. `namen` liefert dieselbe KI, die den Text schreibt. Der Plan sagt, „Öffentliche Führung“ gehöre nicht in `namen`; der Code prüft nur, ob der Eintrag in der Liste steht.

Die 40-%-Grenze bleibt. Die Besetzungsliste allein hat 9 Wörter, davon 8 Namenswörter. Steht sie in einem kurzen Text, liegt der Anteil über 40 %, und die Ausnahme gilt nicht. U2 bleibt dann für solche kurzen Texte bestehen.

### Befund 2/11 ist für Seite je Termin geschlossen, die eigene Event-Seite bleibt unbestimmt

(b) überträgt nur noch von einer Serienseite, auf die mindestens zwei Geschwister mit eigener Seite zeigen und kein Geschwister mit eigener Seite auf eine andere. „Jazzfrühschoppen“ mit einer Seite je Termin: die Geschwister zeigen auf verschiedene Seiten, nichts wird übertragen. Das schließt den Fall der ersten Nachprüfung.

(a) verlangt dieselbe Seite wie die Quelle des Textes. Das ist dieselbe Annahme wie `_stueck_schluessel`: gleicher Titel, gleicher Ort, gleicher `_seiten_pfad` (`pipeline/beschreibung_quellen.py:573–580`). `stuecke_bilden` schreibt heute schon einen Text für alle Termine einer Seite (`:598–606`). (a) dehnt das auf andere Quellen aus, wenn deren eigene Seite derselbe Pfad ist. Führungen zu verschiedenen Ausstellungen haben verschiedene Pfade und bleiben getrennt.

Fassung 3 sagt nicht, wann eine `quelle_url` eine eigene Event-Seite ist. Fassung 2 nannte Rausgegangen, Aggregator und Sammelseite als Fälle ohne eigene Seite. Rausgegangen speichert die Kachel-Adresse (`scraper/tier1/rausgegangen.py:243`, `:300`). `url_ist_eigen` hält eine Adresse für die eigene Seite, wenn Pfad oder Abfrage eine Kennnummer oder ein Titelwort tragen (`pipeline/deduplication.py:370–380`). Zählt die Rausgegangen-Adresse als eigene Seite, greift (b) nicht, und (a) scheitert, weil der Rausgegangen-Pfad nicht die Veranstalterseite ist. Dann überträgt E6 die Geschwistertexte aus U7 nicht. Der Fehler wäre ein Ausbleiben der Übertragung, kein falscher Text. Ohne die Definition bleibt offen, welcher der beiden Wege gilt.

### Befund 12 ist geschlossen

Die Funktion zählt nur `datum ≤ heute + 2 Jahre`, dieselbe Obergrenze wie der Link. `ohne_7` zählt `datum ≤ heute + 6`; der Eintrag „Zu erledigen“ verlinkt `von=<heute>&bis=<heute + 6>`. Die Liste setzt ohne Parameter schon `bis = heute + 6` (`web/app/api/admin/events/route.ts:16–18`) und nimmt laufende Termine mit (`:25–26`). „Ohne Text“ heißt in beiden `beschreibung is null or beschreibung = ''`. Die SQL zeigt Leerzeichen-Zeilen und Beginne nach heute + 2 Jahre, erwartet jeweils 0. „Heute“ ist das Berliner Datum (`web/lib/datum.ts:10–11`, `web/lib/daten.ts:341`).

„Heute + 2 Jahre“ am 29.02. soll der 28.02. sein, in SQL und TypeScript gleich, mit Test. `dateutil.relativedelta(years=2)` von 2028-02-29 ergibt 2030-02-28. `Date.setUTCFullYear` von 2028-02-29 plus zwei Jahre ergibt 2030-03-01. Der Test muss diese TypeScript-Falle festhalten; der Plan verlangt ihn.

### Befund 5 ist geschlossen

E3 öffnet Termine mit `beschreibung_vorjahr = true` nach derselben 30-Tage-Regel. Ein Vorjahrestext wird nur durch einen Text mit `vorjahr = false` ersetzt. Schritt 1 geht erst live, wenn die SQL aus Schritt 0 die Spalte angelegt hat.

### Befund 6/13 ist geschlossen

`freigeben` entfernt `**` aus dem Meldetext, bevor `eventEinfuegen` die Zeile anlegt (`web/app/api/admin/meldungen/route.ts:140`, `:165`). `kurzBeschreibung` in `web/lib/social/konfig.ts` soll zuerst `ohneFett` rufen; heute kürzt sie nur (`:9–15`). F1 schreibt direkt in die Tabelle, nicht über `events_speichern`. Die vier Wege der Planliste decken die Stellen, die `**` setzen oder durchlassen können: Scraper über `events_speichern` (`database/client.py:858–859`), `beschreibung_quellen.py` und F1, Redaktion im Admin (`web/app/api/admin/events/[id]/route.ts:114`), Meldungen.

Weitere Schreibwege ändern den Sternchen-Stand nicht neu. Die Kategorisierung setzt `beschreibung` auf `""` (`pipeline/categorizer.py:144`, `:342`). `admin_dublette_zusammenlegen` übernimmt einen vorhandenen Text nur in ein leeres Feld (`database/admin_events_2026-11-23.sql:75`). Das Rückgängig im Protokoll schreibt den vorherigen Wert zurück (`web/app/api/admin/protokoll/route.ts:64`). `quellen_nachziehen` kann eine Scraper-Beschreibung über `_anreicherungs_update_bauen` schreiben, ohne `events_speichern` (`pipeline/quellen_nachziehen.py:156`, `:204`); der Plan führt diesen Handweg nicht. Im Bestand gibt es laut Plan heute keinen Text mit `**`.

### Neue Befunde

### Mittel

**14. E2 lässt wörtliche Sätze mit einer Namensliste weiter zu.** Siehe Befund 1/10. Die Beispielsätze beider Prüfungen sind verworfen. Ein Satz, dessen Nicht-Namenswörter nach Abzug der Liste höchstens 7 sind, besteht.

**15. E6 sagt nicht, wann eine Adresse eine eigene Event-Seite ist.** Siehe Befund 2/11. Ohne diese Festlegung kann (b) für Rausgegangen-Termine ausfallen, und U7 bliebe für diese Geschwister wirkungslos.

### Niedrig

**16. `namen` kommt von derselben KI.** Die Ausnahme hängt daran, dass jeder Listeneintrag in `namen` steht. Eine falsche Aufnahme durch die KI öffnet die Ausnahme; der Plan verbietet das nur als Anweisung.

**17. `quellen_nachziehen` schreibt Scraper-Beschreibungen nicht über `events_speichern`.** Der Handweg entfernt `**` nicht an der Stelle in `client.py`. Der Lauf in `main.py` ruft ihn nicht auf.

### Antworten auf die Nachprüffragen

- Befund 9: Die Rechte der Fassung 3 entsprechen `admin_cockpit_zahlen` und dem RPC-Aufruf mit dem Admin-Token.
- Befund 1/10: Die Beispielsätze beider Prüfungen werden verworfen. Wörtliche Sätze mit einer Namensliste aus `namen` können die 7-Wörter-Grenze trotzdem bestehen.
- Befund 2/11: (b) überträgt bei Seite je Termin nicht mehr. (a) entspricht der heutigen Stück-Logik. Ob Rausgegangen-Adressen als eigene Seite gelten, sagt der Plan nicht.
- Befund 12: Funktion und Liste zählen dieselben Zeilen, auch in der 7-Tage-Spanne. Am 29.02. gilt der 28.02., sofern der Test die TypeScript-Rechnung auf den 1. März verhindert.
- Befunde 6/13: Die Schreibwege, die `**` setzen oder aus Meldetexten übernehmen können, stehen in der Liste. Leere Kategorisierung, Dublettenübernahme und Rückgängig setzen keine neuen Sternchen.

freigabefähig: nein

## Dritte Nachprüfung

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commits `f393b72c` und `4df9f29d`, gegen die Befunde 14–17 der zweiten Nachprüfung und Fassung 4 des Plans (`docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 7, „Zweite Nachprüfung und Fassung 4“). Kein Code geändert. Tests, SQL, Pipeline und Datenbank habe ich nicht ausgeführt.

**Ergebnis:** Befunde 14, 15, 16 und 17 sind geschlossen. Ein kurzer übernommener Satz mit höchstens 3 anderen Wörtern bleibt als niedriges Restrisiko. freigabefähig: ja.

### Befund 14 ist für die Sätze der drei Prüfungen geschlossen

Fassung 4 lässt eine Folge mit Namensliste nur zu, wenn außer den Listenwörtern höchstens 3 weitere Wörter aus der Quelle übernommen sind. Sonst zählt die ganze Folge gegen die Grenze 7 (`pipeline/beschreibung_quellen.py:310`). Ein `namen`-Eintrag zählt nur, wenn er wörtlich im Quelltext steht und keines seiner Wörter auf der festen Liste allgemeiner Wörter steht.

| Satz | Ergebnis nach Fassung 4 |
|---|---|
| „Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof“ | keine Liste, 9 Wörter, verworfen |
| „Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss.“ | Einträge aus je einem Wort, verworfen |
| „Bald beginnt die Öffentliche Führung durch das Atelier.“ | keine Liste, verworfen; „Führung“ steht auf der allgemeinen Liste |
| „Große Ausstellung, Öffentliche Führung“ in einem Satz | „Ausstellung“ und „Führung“ sind allgemeine Wörter, verworfen |
| „mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke“, alle vier in `namen` | 1 anderes Wort, besteht |
| dieselbe Liste, ein Name fehlt in `namen` | verworfen |
| „Heute Abend spielen Anna Schmidt, Peter Wolf im Hof.“ | 5 andere Wörter, verworfen |
| „Mit Bernhard Bettermann und Nina Petri beginnt der Abend im Foyer.“ | 6 andere Wörter, verworfen |

Die Sätze aller drei Prüfungen sind damit verworfen oder, bei der Besetzungsliste, so gewollt bestanden.

Ein kürzerer übernommener Satz kann die 3-Wörter-Grenze noch bestehen. „Es spielen Anna Schmidt und Peter Wolf.“ hat außer den Namen die Wörter „Es“ und „spielen“. Stehen beide Namen in `namen` und im Quelltext, bleibt die Folge unter der Ausnahme. Der Plan nennt das Restrisiko eine Aufzählung und nimmt es in Kauf. Der Satz ist kurz, aber ein Satz. Siehe Befund 18.

Die 40-%-Grenze bleibt. Ein kurzer Text, der fast nur aus der Besetzungsliste besteht, wird weiter verworfen.

### Befund 16 ist geschlossen

`namen` wird nicht mehr blind übernommen. Der Eintrag muss wörtlich im Quelltext stehen. Allgemeine Wörter wie Führung, Ausstellung, Konzert, Lesung, Workshop, Vortrag, Kurs, Markt, Party, Abend, Programm und Bühne nehmen den Eintrag aus der Ausnahme. Eine falsche KI-Angabe kann danach nur noch eine Folge aus mindestens zwei Einträgen zu 2–4 großgeschriebenen Wörtern und höchstens 3 weiteren Wörtern öffnen. Das restliche Risiko steht in Befund 18.

### Befund 15 ist geschlossen

„Eigene Event-Seite“ gilt, wenn `rang_gespeichert(quelle_name, quelle_url)` höchstens 2 ist, `quelle_url` gesetzt ist und der Pfad keine Sammelseite nach `sammel_pfade` ist. Rang 1 ist Haus, Rang 2 Ticketverkauf (`pipeline/quellen_rang.py:29–30`, `:166–170`). Dieselbe Grenze nutzt die Fern-Auswahl schon (`pipeline/beschreibung_quellen.py:650`). Rausgegangen ist Rang 5, auch an der URL erkannt (`pipeline/quellen_rang.py:152–153`, `:168–169`). Unbekannte gespeicherte Namen haben Rang 3 (`:149`, `:170`) und damit keine eigene Seite. `sammel_pfade` markiert Pfade mit verschiedenen Titeln und Pfade, die auf `/` enden (`pipeline/beschreibung_quellen.py:595`). Die Savoy-Startseite endet so (`scraper/tier2/savoy_theater.py:133`). `url_ist_eigen` gilt für E6 bewusst nicht.

Ein Rausgegangen-Termin hat damit keine eigene Seite und fällt unter (b). Übertragen wird nur von einer Serienseite, auf die mindestens zwei Geschwister mit eigener Seite zeigen und kein Geschwister mit eigener Seite auf eine andere. Hat jeder Haustermin seine eigene Seite, wie beim „Jazzfrühschoppen“, wird nichts übertragen. Die Übertragung auf ein anderes Programm bleibt damit gesperrt. Die Tests nennen Rausgegangen ohne eigene Seite, Haus auf Sammelseite und Haus mit Stückseite.

### Befund 17 ist geschlossen

`quellen_nachziehen` baut die Änderung mit `_anreicherungs_update_bauen` (`pipeline/quellen_nachziehen.py:156`, `database/client.py:267`). Fassung 4 entfernt `**` dort mit derselben Funktion wie `client.py` und verlangt einen Test. Die übrigen Schreibwege waren in der zweiten Nachprüfung schon eingeordnet: Scraper über `events_speichern`, `beschreibung_quellen.py` und F1, Redaktion, Meldungen, leere Kategorisierung, Dublettenübernahme und Rückgängig. Mit dem Handweg sind die Schreibwege für `events.beschreibung` abgedeckt.

### Befund 12, Hinweis zum Schaltjahr

Fassung 4 begrenzt den Tag in TypeScript auf den letzten Tag des Zielmonats und prüft 2028-02-29 → 2030-02-28 sowie 2027-01-01 → 2029-01-01. Das schließt die Falle von `setUTCFullYear`.

### Neuer Befund

### Niedrig

**18. E2 lässt einen kurzen übernommenen Satz mit höchstens 3 anderen Wörtern zu.** „Es spielen Anna Schmidt und Peter Wolf.“ besteht, wenn beide Namen in `namen` und im Quelltext stehen. Die Sätze der drei Prüfungen bestehen nicht. Der Plan nimmt Folgen mit höchstens 3 weiteren Wörtern in Kauf.

### Antworten auf die Nachprüffragen

- Befund 14/16: Die Sätze aller drei Prüfungen werden verworfen oder bestehen nur als Besetzungsliste. Ein übernommener Satz mit höchstens 3 anderen Wörtern neben der Namensliste kann noch bestehen (Befund 18). Eintrag im Quelltext und die Liste allgemeiner Wörter schließen die falsche Namensfolge aus den früheren Prüfungen.
- Befund 15: „Eigene Event-Seite“ ist über Rang 1–2, gesetzte `quelle_url` und `sammel_pfade` eindeutig. Rausgegangen hat keine eigene Seite. (b) überträgt nur von einer gemeinsamen Serienseite und nicht bei Seite je Termin.
- Befund 17: Mit `quellen_nachziehen` sind die Schreibwege für `events.beschreibung` abgedeckt.

freigabefähig: ja
