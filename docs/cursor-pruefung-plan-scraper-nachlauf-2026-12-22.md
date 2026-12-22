# Cursor-Prüfung: Plan Scraper-Nachlauf (22.12.2026)

Geprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `b3bd12e`. Grundlage: `docs/plan-scraper-nachlauf-2026-12-22.md`. Kein Code geändert, keine Datenbank abgefragt. Laufzahlen aus dem Job (521 Seiten, 183 wartend, 142 min) und die Bestandsprobe „37 Paare / 7.980 Zeilen“ sind nicht nachgezählt. Öffentliche Seiten von VisitDüsseldorf, FFT, diesdas.events und Philara wurden gelesen.

**Ergebnis:** fünf Befunde, davon drei mittel. baufertig: nein.

## Befunde N1–N5

**N1 Titanic.** Die heutige Visit-Regel verlangt Kategorie „ausstellung“, Beginn vor Ende und wiederkehrende Öffnungsregeln (`scraper/tier1/visitduesseldorf.py:95–106`). Ohne Regeln bleibt `ist_ausstellung_mit_laufzeit` falsch, und jeder `datesCache`-Tag wird eine eigene Zeile mit `startAt` als Uhrzeit (`:216–238`). Die Live-Seite ist als Ausstellung geführt, der nächste Termin ist der 22.12.2026. Auf diesdas.events stehen Tageszeilen, darunter der 22.12. mit 10:00 und zwei Titelfassungen. Titanic steht nicht auf `/ausstellungen`. Die Planangabe „täglich 10:00“ trifft die gespeicherten Zeilen; die Visit-Seite nennt am 22.12. „ab 16:00“. Der wandernde Beginn folgt daraus, dass der nächste Termin der Seite der heutige Tag ist. Die Aussage „einzige Ausstellung unter den langen Terminlisten“ habe ich nicht über den ganzen Visit-Bestand nachgezählt. Der Code-Pfad stimmt.

**N2a Ortsname im Titel.** `_titel_passt` vergleicht Kerne ohne die Ortsnamen zu streichen (`pipeline/deduplication.py:194–215`). Lokal passen „Leise rieselt der Schmäh 2026 – Roncalli's Apollo Varieté“ und „Leise rieselt der Schmäh - Wiener Kaffeehausgeschichten“ nicht (Jaccard 0,38). Die 37 Paare der Bestandsprobe sind nicht nachgezählt. Nebenwirkung siehe Befund 1.

**N2b Tonhalle.** Bei `span.range` setzt der Scraper `datum_bis` auf das letzte Datum und schreibt diesen Wert an jeden Einzeltermin (`scraper/tier2/tonhalle.py:199–202`, `:268`). Live steht „Brahms“ am 15.01.2027 als „15. Januar bis 18.01.“ Ein anderer Scraper, der das Reihenende an jeden Einzeltermin hängt, ist in `scraper/` nicht zu sehen. Andere `datum_bis`-Stellen sind echte Laufzeiten einer Zeile (Ausstellung, Festival, Philara-Zeitraum).

**N2c Apollo.** Der Zeitraum wird mit `datum = max(start, heute)` gespeichert (`scraper/tier2/apollo_variete.py:187`). Der Speicher sucht Titel + Datum + Ort (`database/client.py:725–731`). Ein neuer Beginn ist deshalb eine neue Zeile. Live stehen drei Spannen derselben Show: 30.11.–10.01. ohne Uhrzeit (`/event/kultur/leise-rieselt-der-schmaeh-roncalli-s-apollo-variete-2026-11-30`), 20.12.–10.01. mit 14:00 (`…-2026-12-20`) und 22.12.–10.01. ohne Uhrzeit (`…-2026-12-22`). `classic_remise.py:292` nutzt `max(start, heute)` nur, um Einzeltermine zu erzeugen, nicht als gespeicherten Laufzeitbeginn. `laufzeit.py:118` setzt so nur ein vorläufiges Ende. Die Aussage „sonst kein Scraper“ stimmt für den Beginn einer Spanne.

**N3 Visit-Grenze.** `MAX_NEU_JE_LAUF = 200` steht in `scraper/tier1/visitduesseldorf_fuehrungen.py:371`, die Wartemeldung in `:463–465`. Die Konstante liegt nicht in `visitduesseldorf.py`. Die Job-Zahlen selbst habe ich nicht im Laufprotokoll nachgelesen.

**N4 Q1.** Die genannten Häuser lassen Ausstellungen aus. Die Planzeilen zeigen teils auf den Modulkopf oder die Konstante, der Aufruf sitzt daneben: Goethe-Museum überspringt mehrtägige Zeiträume in `goethe_museum.py:80–81` (Plan `:14`), OSLM filtert in `:122` (Konstante `:47`, Plan `:17`), Hombroich ruft `_nur_ausstellung` in `:125` (Definition `:72`), Hauptmann-Haus in `:103` (Konstante `:52`), Cromford in `:95` (Konstante `:54`), Bilker Bunker im Kopf `:12`, Ratingen in `:216` (Grenze `:56`, Plan `:54`). Der Befund stimmt, die Zeilen sind nicht überall die Code-Stelle.

**N5a FFT.** `scrape()` lädt nur `PROGRAMM_URL` `/spielplan` (`scraper/tier2/fft_duesseldorf.py:30`, `:594`). Der Tagesblock-Leser steht in `:387`. Live endet `/spielplan` am 18.12.2026. `/spielplan/?date=2027-01-01&kategorie=` beginnt am 06.01.2027. Schauspielhaus, Oper und das Rheinische Landestheater laden Folgemonate bereits selbst (`schauspielhaus.py:1145–1161`, `oper_am_rhein.py:38–39`, `rheinisches_landestheater.py:188–192`). Kom(m)ödchen und Theater an der Kö laden je eine Spielplanseite (`kommoedchen.py:214`, `theater_an_der_koe.py:124`); live stehen dort Termine bis Mai bzw. Juni 2027, also über ihr Fenster von 365 Tagen (`config.py:92`, `:95`). FFT hat 120 Tage (`config.py:103`) und ist der Fall, der nur den laufenden Monat liest.

**N5b–d.** Philara: `philara.py:166` lässt Tage vor heute weg. Die Programmseite nennt Termine bis 13.12.2026 und keinen Termin 2027. „Jüngstes Datum März 2026“ stimmt nicht; „kein kommendes Programm“ schon. Tor 3: die abgerufene Seite `tor3-club.com/home-2` zeigte keine Termine 08./09.10.; der Befund bleibt unbelegt. Kleine Weihnachtsmärkte: Saisonende ist plausibel, nicht einzeln nachgezählt. Eine feste Liste saisonaler Quellen gibt es nicht. Saisonal wird eine Quelle, wenn ihr Log „saison“ enthält (`pipeline/lauf_report.py:34`, `:66–67`, Status `:175–176`). W2 greift nur bei Status `leer` (`pipeline/lauf_warnungen.py:96`); W4 zählt `saisonal` nicht mit (`:109–110`). E8 trifft das mit „falls es diese Liste gibt“.

## Lösen E1–E8 die Befunde?

E4, E5, E6, E7 und E8 treffen ihre Befunde. E4 muss `datum_bis` leeren und `ist_wiederkehrend` lassen (`tonhalle.py:269`). Die Tonhalle ist Musik; `ganztaegigAutomatisch` gilt für Musik ohnehin nicht (`web/lib/datum.ts:96`). `/ausstellungen` nimmt nur Kultur-Langläufer (`web/lib/landing-listen.ts:46–49`). E6 muss bis `vorschau_ende` laden, nicht nur Januar: das FFT-Fenster ist 120 Tage (`config.py:103`), vom 25.12. bis etwa 24.04. E5 allein reicht nicht: ein Beginn in der Vergangenheit findet die gespeicherte Zeile mit späterem Beginn nicht (`database/client.py:725–731`). E2 muss deshalb im selben Schritt liegen. Das tut Schritt 3.

E1 und E2 sind unvollständig, E3 ist unscharf, Schritt 6 trägt F4 = A nicht.

Nebenwirkungen, die der Plan nicht festzieht:

- E2 greift in `events_speichern`. Heute gibt es keinen Abgleich über gleiche `quelle_url` und überlappende Laufzeit. `_laufzeit_update` ändert nur das Ende einer schon gefundenen Zeile (`database/client.py:151–189`). Die Suche über Titel + Tag findet die Apollo-Zeile mit anderem Beginn nicht (`:725–731`).
- E3 sitzt in `_titel_passt`. Dieselbe Funktion nutzt die Adress-Ergänzung, nur mit gleichem Datum, ohne Ortsvergleich (`pipeline/adressen_ergaenzen.py:194–198`). Der Plan sagt, Ort- und Uhrzeitregeln blieben. Für die Dubletten stimmt das (`pipeline/deduplication.py:265–277`). Für den Adressweg nicht.
- Titanic als Laufzeit ohne Uhrzeit und mit Hinweis erscheint nicht als „ganztägig“, weil `uhrzeit_hinweis` vorgeht (`web/lib/datum.ts:117–119`). Auf `/ausstellungen` erscheint sie nur mit Unterkategorie `ausstellungen` oder als Kultur-Langläufer (`landing-listen.ts:46–49`). Schritt 7 nennt die Unterkategorie. Gut so.
- Sitemap und 301: Schritt 7 verweist auf die bestehende Tageszeilen-SQL. `istAbgelaufen` nimmt `datum_bis` (`web/lib/abgelaufen.ts:12–13`). E5 blendet die übrigen Apollo-Spannen aus und leitet per 301 weiter. E4 setzt bei der Tonhalle nur `datum_bis = NULL` und nennt keine Weiterleitung; der Slug bleibt, die Tagesadresse bleibt dieselbe.

## Reihenfolge bis 25.12.

Der nächste reguläre Lauf ist der 25.12. Schritte 1–4 müssen vorher live sein: sonst bleibt FFT bei 0, die Tonhalle schreibt weiter `datum_bis`, Apollo legt eine weitere Spanne an, Visit bleibt bei 200. Abschnitt 3 sagt zuerst „Schritte 1–3“, der Push-Absatz danach „Schritte 1–4“ (`docs/plan-scraper-nachlauf-2026-12-22.md:44`, `:68`). Maßgeblich ist der Push-Absatz. Schritt 3 ohne vorher ausgeführte Apollo-SQL lässt mehrere überlappende Spannen stehen; E2 muss dann festlegen, welche Zeile bleibt. Schritt 5 und 6 nach dem Lauf ist möglich. Schritt 7 nach dem Lauf am 25.12. passt, weil E1 die Titanic-Seite erst danach als Laufzeit liefert. Die SQL führt der Auftraggeber nach dem Push aus (`:69`). Das passt.

## F4 = A und Schritt 6

Schritt 6 ist für die entschiedene Variante A nicht vollständig (`docs/plan-scraper-nachlauf-2026-12-22.md:58–59`).

`spannen_treffer` nimmt nur eine Laufzeit ohne Uhrzeit, Rang höchstens Portal, und denselben `titel_norm` (`pipeline/deduplication.py:393–415`). Live heißen die Zeilen verschieden: Haus „Leise rieselt der Schmäh“, Visit „Leise rieselt der Schmäh - Wiener Kaffeehausgeschichten“, dazu die PRINZ-Fassung mit „2026“ und dem Ortsnamen. Der genaue Titel trifft nicht. Der Haus-Titel ist Teilmenge des Visit-Titels, deshalb `_titel_passt` schon heute wahr; `spannen_treffer` nutzt das nicht.

Aufgerufen wird der Rückfall nur für Rausgegangen: im Lauf `pipeline/deduplication.py:674–676`, beim Speichern `database/client.py:783–788`. VisitDüsseldorf ist Portal (Rang 3), PRINZ Aggregator (Rang 4) (`pipeline/quellen_rang.py:45`, `:49`). Beide erreichen Schritt 4 nicht. `_tagesbestand` lädt nur den Starttag der neuen Vorstellung (`database/client.py:426–433`). Die Spanne liegt am Beginn-Tag, nicht am Vorstellungstag. `_spannenbestand` lädt Laufzeiten mit `datum_bis` ab heute (`:412–413`). Diesen Bestand nutzt Schritt 4 heute nur für Rausgegangen.

`laufzeit_und_termin` hält Laufzeit und Termin mit Uhrzeit getrennt (`pipeline/deduplication.py:373–382`, `database/client.py:208–225`). Ohne erweiterten Rückfall bleiben die Vorstellungen neben der Spanne. Schritt 5 räumt das nicht ab: `dubletten_sql` vergleicht über `bester_treffer` am selben Tag (`pipeline/dubletten_sql.py:115`, `:124`), und `bester_treffer` lässt Laufzeit und Termin mit Uhrzeit getrennt (`pipeline/deduplication.py:426`).

Die Spanne vom 20.12. trägt live 14:00 Uhr. `spannen_treffer` überspringt jede Spanne mit Uhrzeit (`pipeline/deduplication.py:407`). Schritt 6 muss sagen, ob solche Zeilen vorher die Uhrzeit verlieren.

Eine Unterkategorie „Varieté“ gibt es nicht. Kultur kennt `theater`, `oper-tanz`, `ausstellungen`, `film`, `lesungen`, `comedy` (`web/lib/unterkategorien.json:3–9`). Der Apollo-Scraper setzt keine Unterkategorie (`apollo_variete.py` ohne dieses Feld). Die Anzeige behandelt „Leise rieselt der Schmäh“ als `comedy` (`web/tests/ganztaegig-ausstellungen.test.ts:216`, `:267`). `/ausstellungen` schließt `theater`, `oper-tanz`, `film` und `comedy` aus (`web/lib/datum.ts:89`, `landing-listen.ts:39`); die Show steht dort am 22.12. nicht. Schritt 6 muss den vorhandenen Slug `comedy` nennen und das Haus Apollo, und Schauspielhaus, Oper und Kom(m)ödchen ausnehmen. Heute setzen diese Scraper `datum_bis` auf `None` (`schauspielhaus.py:585`, `oper_am_rhein.py:391`, `kommoedchen.py:299`).

Rang: das Haus ist Rang 1 (`pipeline/quellen_rang.py:9`, `:82`). Eine Vorstellung darf die Hauptquelle nicht übernehmen. Uhrzeitschutz: die Uhrzeit der Vorstellung darf nicht an die Spanne (`database/client.py:817–818`). Mehrere Uhrzeiten eines Tages müssen in den Hinweis: live am 18.12. 17:00 und 21:00, am 19.12. 16:00 und 20:00, am 26.12. 14:00 und 18:00. `uhrzeit_hinweis` darf höchstens 60 Zeichen haben (`database/uhrzeit_hinweis_2026-11-26.sql:7–9`). Der Beispielsatz „Vorstellungen u. a. 14, 18, 19.30 Uhr“ passt; eine längere Liste nicht. Schritt 6 nennt weder die 60 Zeichen noch das Sammeln mehrerer Zeiten noch den Speicher-Rückfall für Visit und PRINZ.

Solange mehrere Apollo-Spannen derselben Show sichtbar sind, liefert `spannen_treffer` bei mehreren Treffern `None` (`pipeline/deduplication.py:399`, `:415`). Schritt 6 setzt die Apollo-SQL aus Schritt 3 voraus und sagt das nicht.

## Befunde

**Nr. 1, mittel, E3 sagt nicht, welcher Vergleich nach dem Streichen gilt.** Nach Abzug der Ortswörter über zwei Buchstaben liegt Jaccard beim Apollo-Paar PRINZ/Visit bei 0,60 und bei „Comedy Open Mic Düsseldorf“ / „Comedyflash – Open Mic“ bei 0,67, beide unter 0,75. Treffer entstehen nur, wenn danach die Teilmengenregel greift (`pipeline/deduplication.py:211–214`). `ort_kern` würde „duesseldorf“ gar nicht streichen (`:93–94`, `:112–114`); das Comedy-Paar bliebe dann getrennt. E3 sagt nur „ein Vergleich“ und „Wörter der Ortsnamen“ (`docs/plan-scraper-nachlauf-2026-12-22.md:35`). `_titel_passt` gilt auch für die Adress-Ergänzung ohne Ortsprüfung (`pipeline/adressen_ergaenzen.py:194–198`). Vorschlag: E3 festlegen, dass die Ortswörter die Wörter des Ortsnamens über zwei Buchstaben sind, nicht `ort_kern`, und dass danach Gleichheit, Teilmenge und Jaccard wie heute gelten, jeder Rest mindestens zwei Wörter behält. Die Adress-Ergänzung verlangt denselben Ort, oder E3 gilt dort nicht. Die Gegenfälle und die Bestandsprobe vor dem Bau wiederholen.

**Nr. 2, mittel, E2 lässt mehrere Treffer und den Suchweg offen.** Live gibt es drei überlappende Apollo-Spannen derselben Show (30.11., 20.12., 22.12., jeweils bis 10.01.). E2 sagt „diese Zeile“, nicht welche, wenn mehrere passen (`docs/plan-scraper-nachlauf-2026-12-22.md:34`). Die heutige Suche geht über den neuen Beginn-Tag (`database/client.py:725–731`) und findet die ältere Spanne nicht. Vorschlag: E2 sucht sichtbare Laufzeiten derselben Quelle und `quelle_url` unabhängig vom neuen `datum`, nimmt bei mehreren Treffern die mit dem frühesten Beginn, schreibt deren `datum` nicht nach hinten und nicht nach vorn, und die Apollo-SQL läuft vor dem nächsten Speichern oder E2 kommt mit den drei Zeilen klar.

**Nr. 3, mittel, Schritt 6 setzt F4 = A nicht um.** Der Schritt nennt nur die Erweiterung von `spannen_treffer` (`docs/plan-scraper-nachlauf-2026-12-22.md:58–59`). Diese Funktion verlangt gleichen `titel_norm` und eine Spanne ohne Uhrzeit (`pipeline/deduplication.py:407–409`). Die Aufrufer gelten nur für Rausgegangen (`pipeline/deduplication.py:674`, `database/client.py:784`). Visit und PRINZ fallen durch. Die Live-Titel der Apollo-Show sind nicht gleich. Eine Unterkategorie Varieté gibt es nicht (`web/lib/unterkategorien.json:3–9`); die Show ist in der Anzeige `comedy` (`web/tests/ganztaegig-ausstellungen.test.ts:216`). Die Spanne vom 20.12. hat schon 14:00. Vorschlag: Schritt 6 um Titelregel (Teilmenge oder E3), Aufruf für Visit und PRINZ im Lauf und in `events_speichern` über den Spannenbestand, Uhrzeit der Vorstellung nur in `uhrzeit_hinweis` (höchstens 60 Zeichen, mehrere Zeiten eines Tages), Hauptquelle bleibt das Haus, Abgrenzung über Haus Apollo und Unterkategorie `comedy`, Theater-Spannen mit `theater` bleiben draußen, vorher genau eine Spanne ohne Uhrzeit. Tests für abweichende Titel, zwei Uhrzeiten an einem Tag, PRINZ-Rang und eine Theater-Spanne, die nicht geschluckt wird.

**Nr. 4, niedrig, N1 und N5c nennen ungenaue Live-Daten.** Die Visit-Seite der Titanic zeigt am 22.12. „ab 16:00“, nicht durchgängig 10:00. Die gespeicherten Tageszeilen stehen auf 10:00. Philara listet Termine bis 13.12.2026, nicht nur bis März 2026; kommend ist davon nichts. Vorschlag: N1 den frühesten `startAt` der Seite nehmen, N5c auf „kein Termin ab heute“ korrigieren.

**Nr. 5, niedrig, E1 muss den Beginn aus den Terminen nehmen, und PRINZ-Tageszeilen der Titanic bleiben.** `firstDate` der Visit-Seite ist der nächste Termin. `datesCache` liefert im Scraper nur Tage ab heute (`scraper/tier1/visitduesseldorf.py:226`). „Erster bis letzter Termin“ darf weder `firstDate` noch den ersten Cache-Tag nehmen, sonst beginnt die Laufzeit am Ladetag. Schritt 7 setzt den Beginn per SQL auf den 02.12. (`docs/plan-scraper-nachlauf-2026-12-22.md:62–63`). PRINZ führt eigene Titanic-Tageszeilen, live am 16.12., 18.12. und 23.12., jeweils 10:00, Quelle PRINZ.de Düsseldorf. Die Visit-SQL trifft die nicht. Vorschlag: E1 `datum` = frühester bekannter Termintag, auch vor heute, sonst SQL wie in Schritt 7; PRINZ-Zeilen derselben Ausstellung in Schritt 7 mit aufräumen oder als eigenen Rest vermerken.

## Was trägt

N2b, N2c, N3 und N5a sind am Code und, wo öffentlich sichtbar, live belegt. E4, E5, E6 und E8 sind der richtige Schnitt. Schritte 1–4 vor dem 25.12. sind die richtige Reihenfolge, sobald E2 die Mehrfachtreffer festlegt. F4 = A ist mit dem heutigen `spannen_treffer` und Schritt 4 nicht erreichbar.

**baufertig: nein**

## Nachprüfung

Nachgeprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `60f4dc2`, gegen den Plan `docs/plan-scraper-nachlauf-2026-12-22.md` und die Befunde 1–5 oben. Kein Code geändert, keine Datenbank abgefragt. Die neue Bestandsprobe „41 Paare“ ist nicht nachgezählt. Die Regel aus E3 habe ich lokal mit den Titelkernen nachgerechnet. Öffentliche Seiten der Apollo-Vorstellungen und der Titanic-Zeilen wurden gelesen.

**Ergebnis:** Befunde 1, 2, 4 und 5 sind behoben. Befund 3 ist in Titel, Hausliste, Uhrzeitschutz und Aufräum-SQL nachgezogen; die Reihenfolge der Quellen lässt den Hinweis auf dem wirksamen Weg offen. Ein neuer Befund, mittel. baufertig: nein.

### Befunde 1–5

**Nr. 1, E3.** Die neue Funktion `_titel_ohne_ort_passt` streicht `ort_kern` beider Orte und `_ORTS_WOERTER`, verlangt danach je zwei Kernwörter und nimmt nur Gleichheit oder Teilmenge (`docs/plan-scraper-nachlauf-2026-12-22.md:35`). `_ORTS_WOERTER` gibt es schon und enthält `duesseldorf` (`pipeline/deduplication.py:131–132`). `ort_kern` von „Comedy Club Düsseldorf“ ist nur `{comedy}` (`:93–94`, `:112–114`); erst mit `_ORTS_WOERTER` fällt „Düsseldorf“. Lokal: PRINZ/Visit der Apollo-Show wird Teilmenge `{leise, rieselt, schmaeh}` in `{kaffeehausgeschichten, leise, rieselt, schmaeh, wiener}`; „Comedy Open Mic Düsseldorf“ / „Comedyflash – Open Mic“ wird Teilmenge `{mic, open}` in `{comedyflash, mic, open}`; „Kunsthalle Nacht“ / „Kunsthalle Tag“ behält je ein Wort und trifft nicht. Der Aufruf steht nur in der Dubletten-Prüfung (`:275`), die gleichen Tag, Ort und Uhrzeit verlangt (`:270–282`). Die Adress-Ergänzung ruft weiter nur `_titel_passt` (`pipeline/adressen_ergaenzen.py:197`). `dubletten_sql` geht über `bester_treffer` und damit über dieselbe Dubletten-Prüfung (`pipeline/dubletten_sql.py:124`, `pipeline/deduplication.py:430`). Befund 1 ist behoben.

**Nr. 2, E2.** Bei mehreren überlappenden Spannen derselben Quelle und `quelle_url` gilt die Zeile mit dem frühesten Beginn, bei gleichem Beginn die ältere `erstellt_am`; die übrigen bleiben beim Speichern stehen und fallen per SQL in Schritt 3 (`docs/plan-scraper-nachlauf-2026-12-22.md:34`, `:52`). Der Beginn wandert nie nach hinten. Die Suche hängt am überlappenden Zeitraum, nicht am neuen Beginn-Tag; die heutige Suche über Titel + Tag fände die ältere Spanne weiter nicht (`database/client.py:725–731`). Befund 2 ist behoben.

**Nr. 3, Schritt 6.** `spannen_treffer` bleibt für Ausstellungen. `spielzeit_treffer` nimmt nur Häuser aus `SPIELZEIT_HAEUSER`, zunächst das Apollo, ohne Unterkategorie (`docs/plan-scraper-nachlauf-2026-12-22.md:60–62`). Die Titelregel trifft die Live-Titel: der Hauskern liegt im Visit-Titel und, nach Abzug der Ortswörter, im PRINZ-Titel. Die Uhrzeit der Vorstellung kommt nie nach `uhrzeit`. Rang Portal oder schlechter umfasst VisitDüsseldorf, PRINZ, AllEvents und Rausgegangen (`pipeline/quellen_rang.py:31–32`, `:45`, `:49`, `:51`). Der Speicher-Rückfall ist ein eigener Zweig, nicht an Rausgegangen gebunden (`docs/plan-scraper-nachlauf-2026-12-22.md:73–74`). Die Aufräum-SQL läuft erst nach Schritt 3, blendet die Vorstellungszeilen aus, leitet per 301 weiter und setzt die Spielzeit-Uhrzeit auf NULL (`:77–79`). Die Spanne vom 20.12. trägt weiter 14:00; Schritt 3 behält die Zeile vom 30.11. ohne Uhrzeit. Was Schritt 6 noch offen lässt, steht in Befund 6.

**Nr. 4, N1 und N5c.** N1 nennt die gespeicherte 10:00 und „ab 16:00“ am 22.12. (`docs/plan-scraper-nachlauf-2026-12-22.md:14`). N5c nennt die letzten Termine bis 13.12.2026 (`:22`). Befund 4 ist behoben.

**Nr. 5, E1 und Schritt 7.** E1 nimmt `firstDate` und den ersten Cache-Tag nur als vorläufigen Beginn einer neuen Zeile; E2 schiebt ihn nie nach hinten; die SQL setzt den frühesten bekannten Tag aller Kopien (`docs/plan-scraper-nachlauf-2026-12-22.md:33`). Schritt 7 schreibt eine eigene SQL für die Visit-Tageszeilen derselben Seite und die PRINZ-Tageszeilen, setzt den Beginn und die Unterkategorie `ausstellungen` (`:81–85`). Live tragen die PRINZ-Zeilen vom 16.12. und die Visit-Zeile vom 23.12. denselben langen Titel und den Ort Story Hall. Befund 5 ist behoben.

### Neue Lücke

**Nr. 6, mittel, Schritt 6 sammelt die Uhrzeiten im Lauf, die Vorstellung kommt aber vor der Spielzeit.** VisitDüsseldorf, PRINZ und AllEvents stehen in `QUELLEN` vor dem Apollo (`main.py:135`, `:139–140`, `:170`). `deduplizieren` läuft in dieser Reihenfolge und legt eine Laufzeit erst an, wenn sie drankommt (`pipeline/deduplication.py:654`, `:700–701`). Das heutige `spannen_treffer` greift nur für Rausgegangen, weil diese Quelle zuletzt kommt (`:672–674`, `main.py:218–220`). Ein Aufruf von `spielzeit_treffer` an derselben Stelle sieht die Apollo-Zeile desselben Laufs noch nicht. `_events_mergen` füllt eine leere `uhrzeit` der Spielzeit sonst aus der Vorstellung (`pipeline/deduplication.py:580–581`, Feld in `:30`).

Der Speicher kann die Vorstellung trotzdem in eine schon gespeicherte Spanne legen, wenn Schritt 4 den eigenen Bestand nutzt. `_spannenbestand` lädt nur Spannen ohne Uhrzeit (`database/client.py:419`); der Plan verlangt einen eigenen Bestand, weil die Uhrzeit der Spielzeit nicht zählen soll. Schritt 4 läuft nur, wenn Schritt 1 keine Zeile gefunden hat (`:783–784`). Eine schon gespeicherte Vorstellungszeile bleibt deshalb bis zur Aufräum-SQL stehen.

Der Hinweis hängt am Lauf: „der Lauf sammelt die Uhrzeiten je Spielzeit und schreibt `uhrzeit_hinweis`“ (`docs/plan-scraper-nachlauf-2026-12-22.md:70–71`). Beim Speichern sagt der Plan nur, die Vorstellung falle weg wie in Schritt 4 (`:68–69`). Schritt 4 nimmt heute die Uhrzeit aus dem Update (`database/client.py:817–818`) und schreibt keinen Hinweis. `uhrzeit_hinweis` wird nur ergänzt, wenn das Feld leer ist (`:49`). Die Aufräum-SQL setzt die Spielzeit-Uhrzeit auf NULL und nennt den Hinweis nicht (`docs/plan-scraper-nachlauf-2026-12-22.md:77–79`). Ohne Sammlung im Speicher-Rückfall und ohne Hinweis in der SQL bleibt die eine Spielzeit-Zeile ohne die Uhrzeiten, die F4 verlangt.

Live stehen an den kommenden Tagen mehrere Zeiten: 23.12. und 30.12. 19:30, 25.–27.12. und 03.01. 14:00 und 18:00, 02.01. 16:00 und 20:00. Das sind fünf Zeiten. „Vorstellungen u. a. 14, 16, 18, 19.30 und 20 Uhr“ hat 48 Zeichen und bleibt unter der Grenze von 60 (`database/uhrzeit_hinweis_2026-11-26.sql:7–9`). Die Grenze von vier Zeiten lässt eine davon weg.

Vorschlag: Schritt 6 die Vorstellung erst nach allen Quellen in die Spielzeit legen, oder den Speicher-Rückfall als den Weg festlegen, der auch die Uhrzeit sammelt. Derselbe Rückfall schreibt `uhrzeit_hinweis`, lässt `uhrzeit` der Spielzeit unverändert und hängt den Hinweis auch an, wenn er schon von dieser Regel stammt. Die Aufräum-SQL schreibt denselben Hinweis aus den ausgeblendeten Vorstellungen. `_events_mergen` darf die Uhrzeit der Vorstellung nicht in die Spielzeit übernehmen. Ein Test: Visit-Vorstellung vor der Apollo-Zeile im selben Lauf, danach eine Spielzeit ohne Uhrzeit und mit Hinweis.

F1 nennt weiter den Hinweis „Zeitfenster-Tickets, ab 10 Uhr“ (`docs/plan-scraper-nachlauf-2026-12-22.md:29`). E1 setzt „Zeitfenster-Tickets“ ohne Uhrzeit, weil die Zeiten wechseln (`:33`). Das ist dieselbe Korrektur wie in Befund 4 und gehört in F1 nachgezogen; für den Bau gilt E1.

### Was trägt

E3, E2, der Beginn in E1 und die Titanic-SQL einschließlich PRINZ sind jetzt so beschrieben, dass der Bau sie umsetzen kann. Schritt 6 grenzt das Apollo über die Hausliste ab, hält Theater draußen und schützt die Uhrzeit der Spielzeit. Die eine Zeile mit den Uhrzeiten als Hinweis entsteht erst, wenn der Hinweis auf dem Weg geschrieben wird, den Visit und PRINZ tatsächlich nehmen.

**baufertig: nein**

## Nachprüfung 2

Nachgeprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `1f1d2a4`, gegen Befund 6 oben und den Plan `docs/plan-scraper-nachlauf-2026-12-22.md`. Kein Code geändert, keine Datenbank abgefragt.

**Ergebnis:** Befund 6 ist in Reihenfolge, gemeinsamer Hinweis-Funktion und F1 nachgezogen. Beim Speichern der Spielzeit bleibt ein schon gefüllter Regel-Hinweis stehen. Ein neuer Befund, mittel. baufertig: nein.

### Befund 6

Der zweite Durchgang steht nach dem Hauptdurchgang von `deduplizieren` (`docs/plan-scraper-nachlauf-2026-12-22.md:73–76`). VisitDüsseldorf, PRINZ und AllEvents laufen vor dem Apollo, Rausgegangen danach (`main.py:135`, `:139–140`, `:170`, `:220`). Nach dem Hauptdurchgang sind Spielzeit und Vorstellungen beide im Ergebnis. Der Speicher-Rückfall bleibt für Spielzeiten aus früheren Läufen (`docs/plan-scraper-nachlauf-2026-12-22.md:76`).

`vorstellungen_hinweis(alt, zeiten)` gilt für Lauf, Speicher-Rückfall und Aufräum-SQL (`:77–82`). Sie vereinigt die Zeiten mit einem vorhandenen Hinweis, der mit „Vorstellungen“ beginnt, und lässt jeden anderen Hinweis stehen. Der Rückfall schreibt nur, wenn sich der Hinweis ändert. Die SQL bildet dieselbe Form nach und prüft sie in der Kontrolle.

F1 nennt den Hinweis „Zeitfenster-Tickets“ ohne Uhrzeit (`:29`), gleich wie E1 (`:33`).

### Was der zweite Durchgang sonst braucht

`deduplizieren` gibt `[index[s] for s in reihenfolge]` zurück (`pipeline/deduplication.py:728`). Eine gemischte Vorstellung darf in `reihenfolge` nicht stehen bleiben, sonst wird sie gespeichert. Der Plan sagt, sie fällt weg und wird nicht gespeichert (`docs/plan-scraper-nachlauf-2026-12-22.md:68`).

Nach dem Hauptdurchgang kann eine Vorstellung schon Visit und PRINZ in `QUELLEN_FELD` tragen (`pipeline/deduplication.py:559–560`). `_events_mergen` vereinigt diese Liste. Beim Speichern vereinigt der Abgleich `quellen` der Spielzeit mit der gespeicherten Liste (`database/client.py:350–353`, `:697`). Der zweite Durchgang muss die ganze Liste der Vorstellung übernehmen, nicht nur `quelle_name`.

`spannen_treffer` verlangt denselben `titel_norm` (`pipeline/deduplication.py:409`). Die Live-Titel von Visit und PRINZ weichen vom Haustitel ab, dieser Weg nimmt sie nicht. Rausgegangen kommt nach dem Apollo; eine Rausgegangen-Vorstellung mit genau dem Haustitel würde schon im Hauptdurchgang in die Spanne gehen (`:674–678`). Eine solche Zeile habe ich auf diesdas.events nicht gefunden. `_events_mergen` lässt die Uhrzeit einer Laufzeit ohne Uhrzeit unverändert (`:600–603`).

### Neue Lücke

**Nr. 7, mittel, der Hinweis des zweiten Durchgangs erreicht die gespeicherte Spielzeit beim nächsten Lauf nicht.** Der zweite Durchgang schreibt `uhrzeit_hinweis` auf die Spielzeit dieses Laufs (`docs/plan-scraper-nachlauf-2026-12-22.md:79–80`). Der Apollo-Scraper liefert keinen Hinweis. Die Spielzeit steht nach Schritt 3 schon in der Datenbank. Beim Speichern findet der Abgleich diese Zeile. `_anreicherungs_update_bauen` übernimmt `uhrzeit_hinweis` nur, wenn das gespeicherte Feld leer ist (`database/client.py:315–316`, Feld in `:49`). Der Speicher-Rückfall mit `vorstellungen_hinweis` gilt für eine Vorstellung, die nicht schon im Lauf gemischt wurde (`docs/plan-scraper-nachlauf-2026-12-22.md:76`, `:80–81`). Nach dem zweiten Durchgang sind die Vorstellungen dieses Laufs weg und erreichen den Rückfall nicht. Der erste Lauf nach Schritt 6 kann den leeren Hinweis füllen. Jeder weitere Lauf bringt neue Zeiten, der gespeicherte Regel-Hinweis bleibt der alte. Die Vorstellungen an den kommenden Tagen haben fünf Zeiten (14, 16, 18, 19.30, 20 Uhr); der Hinweis soll die Zeiten vereinigen (`:78`).

Vorschlag: Beim Speichern der Spielzeit den Regel-Hinweis mit `vorstellungen_hinweis` aus dem gespeicherten Hinweis und dem Hinweis dieses Laufs bilden und schreiben, wenn er sich ändert. Einen Hinweis der Redaktion oder einer anderen Quelle weiter stehen lassen. Test: gespeicherte Spielzeit mit „Vorstellungen u. a. 14 und 18 Uhr“, Lauf liefert zusätzlich 19.30, danach steht 19.30 im Hinweis und `uhrzeit` bleibt leer.

### Was trägt

Der zweite Durchgang sieht die Spielzeit desselben Laufs, auch wenn Visit und PRINZ vorher kommen. Die gemeinsame Funktion und die SQL decken Rückfall und Altbestand ab. F1 und E1 nennen denselben Hinweis. Der Hinweis der Folge-Läufe kommt erst an, wenn das Speichern der Spielzeit den Regel-Hinweis fortschreibt.

**baufertig: nein**

## Nachprüfung 3

Nachgeprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `ff18ed6`, gegen Befund 7 oben und den Plan `docs/plan-scraper-nachlauf-2026-12-22.md`. Kein Code geändert, keine Datenbank abgefragt. Seit `1f1d2a4` ändert der Plan nur Schritt 6.

**Ergebnis:** Befund 7 ist behoben. Ein neuer Befund, niedrig. Schritte 1–5 und Schritt 6 sind baufertig.

### Befund 7

Der zweite Durchgang nimmt jede gemischte Vorstellung aus der Rückgabe von `deduplizieren` (`docs/plan-scraper-nachlauf-2026-12-22.md:83–84`). Die Rückgabe ist heute `[index[s] for s in reihenfolge]` (`pipeline/deduplication.py:728`); was dort fehlt, wird nicht gespeichert. Die Spielzeit übernimmt die schon vereinigte Quellenliste der Vorstellung über `quellen_vereinigen` und `QUELLEN_FELD`, einschließlich Quellen, die der Hauptdurchgang schon in die Vorstellung gemischt hatte (`docs/plan-scraper-nachlauf-2026-12-22.md:84–86`, `pipeline/quellen_rang.py:204`, `pipeline/deduplication.py:559–560`). Beim Speichern vereinigt der Abgleich diese Liste mit der gespeicherten (`database/client.py:350–353`, `:697`). Die Spielzeit übernimmt außerdem den Hinweis aus `vorstellungen_hinweis` (`docs/plan-scraper-nachlauf-2026-12-22.md:86`).

`spannen_treffer` bleibt unverändert und wird für die Spielzeit nicht gebraucht (`:86–87`). Die Live-Titel von Visit und PRINZ haben einen anderen `titel_norm` als die Hauszeile (`pipeline/deduplication.py:409`).

Beim Speichern einer bestehenden Spielzeit aus `SPIELZEIT_HAEUSER` wird ein Regel-Hinweis mit Anfang „Vorstellungen“ mit dem neuen Hinweis vereinigt und geschrieben, wenn sich etwas ändert (`docs/plan-scraper-nachlauf-2026-12-22.md:88–91`). Ein anderer Hinweis bleibt. Das schließt die Lücke, dass `_anreicherungs_update_bauen` `uhrzeit_hinweis` nur in ein leeres Feld schreibt (`database/client.py:49`, `:315–316`). Der Test verlangt einen zweiten Lauf mit neuer Zeit, einen stehenbleibenden Redaktions-Hinweis und den Vorrang von `redaktion_felder` (`docs/plan-scraper-nachlauf-2026-12-22.md:91–93`). Der Feldschutz streicht geschützte Felder am Ende des Updates (`database/client.py:362–364`). Die Apollo-Quelle heißt „Roncalli's Apollo Varieté“ (`scraper/tier2/apollo_variete.py:39`), derselbe Name kann in `SPIELZEIT_HAEUSER` stehen.

Befund 7 ist behoben.

### Neue Lücke

**Nr. 8, niedrig, beim Speichern liegt der neue Hinweis als Text vor, `vorstellungen_hinweis` erwartet Zeiten.** Die Funktion ist als `vorstellungen_hinweis(alt, zeiten)` festgelegt (`docs/plan-scraper-nachlauf-2026-12-22.md:77`). Nach dem zweiten Durchgang trägt die Spielzeit den Hinweis als `uhrzeit_hinweis`. `events_speichern` entfernt interne Felder mit führendem `_` (`database/client.py:691–693`). Der Speicher-Rückfall hat die eine Uhrzeit der Vorstellung. Das Fortschreiben der bestehenden Spielzeit hat den neuen Hinweistext (`docs/plan-scraper-nachlauf-2026-12-22.md:89–91`). Die Form „Vorstellungen u. a. 14, 18 und 19.30 Uhr“ ist festgelegt (`:70–71`), die Zeiten lassen sich daraus lesen. Vorschlag: Schritt 6 sagen, dass das Speichern die Zeiten aus dem Regel-Hinweis liest und dann `vorstellungen_hinweis` aufruft.

### Schritte 1–5

Schritte 1–5 hängen nicht an Schritt 6. E2 erkennt die Laufzeit derselben Seite wieder und nimmt bei mehreren Treffern den frühesten Beginn (`docs/plan-scraper-nachlauf-2026-12-22.md:34`). E3 gilt nur in der Dubletten-Prüfung (`:35`). E4, E5 und E6 sind unverändert. Der Push-Absatz nimmt Schritte 1–4 vor den Lauf am 25.12. (`:109`). Schritt 5 folgt danach (`:109`). Die SQL führt der Auftraggeber nach dem jeweiligen Push aus (`:110`).

### Was trägt

Der zweite Durchgang, die Quellenliste, der Hinweis und das Fortschreiben eines Regel-Hinweises sind so beschrieben, dass Schritt 6 gebaut werden kann. Schritte 1–5 waren nach den Befunden 1, 2, 4 und 5 schon der richtige Schnitt und sind in diesem Commit unverändert.

**baufertig Schritte 1–5: ja**

**baufertig Schritt 6: ja**
