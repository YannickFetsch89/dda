# Cursor-Prüfung – Bauplan Social Stufe 2a, 02.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md` vor dem Bau, gegen das Konzept (Abschnitte 3, 4, 4.1, 5, 10.1), den Plan Stufe 1, das ausgeführte SQL, den bestehenden Code und die Entwürfe. Kein Code geändert. Es gibt noch keine Umsetzung von Stufe 2a.

Was trägt: Der Takt kennt keine Slot-Namen, nur `typ`. `UNIQUE (slot, tag)` erlaubt `story-abend` am Freitag und am Samstag. Das Reel bleibt an `wochenende` mit `tag + 1` gekoppelt. Die Magazin-Slots und ihre 12-Stunden-Regel bleiben außen vor. Neue Slots brauchen aber mehr als den CHECK.

## Befunde

### 1 · mittel · Plan Abschnitt 2, 4 und 5; `web/lib/social/pruefen.ts:28-58`; `web/lib/social/schnappschuss.ts`

**Befund.** Für Collage, Liste und Zeitleiste ist nicht festgelegt, was eine Folie ist und was mit einem inzwischen ungültigen Event passiert. Heute ist jede Event-Folie genau ein Event. `vorabPruefen` sieht nur `art === "event"` und vergleicht dabei Datum und Ort. `schnappschussErstellen` zeichnet vor der Freigabe ein JPEG. Die Marke `"-"` überspringt danach eine ganze Story-Folie, sie baut sie nicht neu. Der Plan sagt, jedes genannte Event in L2, L4 und L6 werde geprüft, und L3, L5 und der Papierschnitt brauchten kein Foto. Er sagt nicht:

- ob L2 eine Titelfolie mit drei Fotos plus weitere Event-Folien ist, oder ob das Karussell nur aus Collagen besteht (Ziel sind 8 Events, der Entwurf zeigt 3 Fotos auf einer Folie)
- ob L4 eine einzige Listenfolie ist (so der Entwurf, 3 runde Bilder) oder ein Karussell
- ob L6 ein Foto und drei Textschritte ist (so der Entwurf) oder je Schritt ein Bild (so Abschnitt 5)
- ob ein abgesagtes Event in einer schon gezeichneten Collage den ganzen Post auf `fehler` setzt oder nur dieses Foto entfällt

Ohne diese Wahl bleibt ein abgesagtes Event auf dem JPEG, oder eine Story, die nur aus dem Plakat L3 besteht, fällt an der heutigen Regel „mindestens eine Event-Folie“ durch und wird nie gepostet. Grafik-Folien ohne Event-Bezug laufen heute durch `vorabPruefen`, brauchen in `aenderungenPruefen` aber eine eigene `art`. Dort wird eine Nicht-Event-Folie über die erste Folie derselben `art` wiedergefunden. Zwei Folien mit derselben `art` würden dabei zusammenfallen.

**Vorschlag.** Je Serie die Folienfolge festschreiben (Titel-Layout, danach eine Event-Folie je Event, oder eine Liste als eine Folie). In jeder Mehrbild-Folie jedes Event mit `event_id`, `datum` und `ort` speichern. Schlägt die Vorab-Prüfung für eines davon fehl, wird der Post `fehler` und nicht veröffentlicht. Eine reine Grafik (L5, Papierschnitt) hat keine Event-Folie und darf die Story-Regel „mindestens eine Event-Folie“ nicht auslösen, außer die Folie nennt Events.

### 2 · mittel · Plan Abschnitt 2, 5 und 6; `pipeline/social.py:68` und `:639`

**Befund.** Wer den Rückfall entscheidet, steht doppelt da. Abschnitt 5 legt die Ranglisten in die Auswahl-Route, inklusive `serie` in der Antwort. Abschnitt 6 legt die Serienwahl in den Job (Do R2 oder klassisch, Mi R4/R6, Rückfall). `social_vorschlag_setzen` kann auf demselben Slot eine andere `serie` und einen anderen `typ` speichern, solange der Post `vorschlag` und unbearbeitet ist. Das ist konsistent, wenn nur eine Stelle entscheidet. Entscheiden beide, überschreibt der zweite Lauf die Serie der Route.

Dazu kommt der Typ. `mitte-woche` steht in der Tabelle als Karussell, R6 aber als Feed-Einzelbild. Der Job setzt `typ` heute aus `SLOT_TYP`, nicht aus der Serie. Ein R6-Mittwoch würde dann als Karussell gespeichert, die SQL-Freigabe verlangt so viele Bilder wie Folien. Eine Zahlenfolie allein passt dazu nur, wenn der Job für diesen Tag ausdrücklich `typ = feed` schreibt.

**Vorschlag.** Die Route entscheidet Serie, Typ und ob der Slot entfällt, und gibt das in der Antwort zurück. Der Job speichert nur. R6 auf `mitte-woche` ist `feed`, R4 ist `karussell`. Derselbe Slot, anderes `typ` und andere `serie`, ist beim Auffrischen eines unbearbeiteten Vorschlags erlaubt und im Selbsttest festzuhalten.

### 3 · mittel · Plan Abschnitt 3, Zeile R6; `web/lib/social/auswahl.ts:108-114`; `web/lib/ableitungen.ts:328-340`

**Befund.** „Alle Events Fr–So je Kategorie“ ist nicht der Bestand, den die Website zeigt. Der Pool der Route enthält, was nicht `abgelehnt` ist, im Gebiet Düsseldorf/Neuss/Ratingen (das filtert schon der Scraper, `pipeline/gebiet.py`). `/wochenende` zeigt daraus nur das kuratierte Programm: nicht abgesagt, mit Uhrzeit, Stufe, ohne Stamm-Orte. Die Social-Regeln nehmen zusätzlich Abgesagte, `nicht_empfehlen`, die Sensibel-Menge und Events ohne Ort heraus. Der Plan sagt nur „nicht nur mit Bild“. Eine Zahl daraus wäre höher als die Liste auf `/wochenende` und könnte Abgesagte und sensible Events mitzählen. Die drei Beispiel-Links der Caption haben im Plan keine `event_ids`. `/links` liest nur `event_ids` und würde sie nicht zeigen.

**Vorschlag.** Dieselbe Menge wie `/wochenende` zählen: nicht abgesagt, nicht abgelehnt, mit Ort, ohne Sensibel-Menge, ohne `nicht_empfehlen`. Neuss und Ratingen nur mitzählen, wenn sie auf `/wochenende` stehen. Die drei Beispiele als `event_ids` speichern. Die Zahl setzt der Code auf die Folie, nicht das Modell.

### 4 · mittel · Plan Abschnitt 6; Konzept Abschnitt 4, Zeile 100

**Befund.** Die Rotationsregel ist eine andere als im Konzept und lässt die Status offen. Das Konzept: zwei aufeinanderfolgende Feed-Posts haben nie dasselbe Layout. Der Plan: nur wenn die beiden letzten Feed-Posts dasselbe Titel-Layout haben wie der neue, wird das Ersatz-Layout genommen. Dann darf auf L1 wieder L1 folgen, sobald dazwischen ein anderes Layout lag. „Die beiden letzten“ sagt nicht, welche Status zählen. Im Modus `vorschau` ist noch nichts `gepostet`. Ein Lauf über 7 Tage sieht die Posts, die er gerade anlegt, nur wenn er Vorschläge mitzählt und sie vor dem nächsten Slot schon geschrieben sind. Verworfene, neu erzeugte und bearbeitete Posts können die Reihe verschieben oder einfrieren. Das Layout steht nur in den Folien. `aenderungenPruefen` kann es heute nicht ändern, und der Plan erlaubt beim Layout nur Kürzen und Umsortieren. Ein Umsortieren kann eine andere Folie nach vorn setzen und damit das Titel-Layout ändern, ohne dass die Regel das sieht.

**Vorschlag.** Die Konzeptregel nehmen: das Titel-Layout darf nicht das des unmittelbar vorigen Feed-Posts sein, egal ob dazwischen ein anderes lag. Gezählt werden Vorschläge, freigegebene und bereite Posts nach `geplant_fuer`. Verworfen und verfallen zählen nicht. Die Titel-Folie ist nicht umsortierbar. Ersatz-Layout je Serie in eine Tabelle schreiben.

### 5 · mittel · Plan Abschnitt 6; `pipeline/social.py:697-698`

**Befund.** `story_auto` gibt heute jede Story frei, nicht nur `story-heute`. Der Plan stellt die neuen Stories unter dieselbe Überschrift „Stories bekommen weiterhin keinen KI-Text“ und sagt nicht, ob `story-abend` und `story-stadtteil` denselben Schalter nutzen. Steht er auf an, gehen Last-Minute und Stadtteil-Abend ohne Blick in den Admin hinaus. Die Erinnerungsmail sieht nur Status `vorschlag` und würde sie nicht nennen. Das Konzept sagt, die Freigabe bleibe.

**Vorschlag.** `story_auto` nur für `story-heute`. Last Minute und Stadtteil bleiben `vorschlag`, bis jemand sie freigibt.

### 6 · mittel · Plan Abschnitt 4; `.github/workflows/social.yml:62`; `web/lib/social/auswahl.ts:20-35`; `pipeline/social.py:67-76`; `web/lib/admin/social.ts:18-25`

**Befund.** Der SQL-Abschnitt erweitert den CHECK, die Spalte `serie` und `social_vorschlag_setzen`. Damit ist die Datenbank noch nicht erreichbar. Dieselben Slot-Namen stehen fest an vier weiteren Stellen, die der Plan nicht nennt. Ein Anstoß mit `slot=mitte-woche` endet in `social.yml` mit „Unbekannter Slot“. Die Auswahl-Route antwortet 400, weil `slotGueltig` die neue Liste nicht kennt. `termine()` überspringt Slots, die nicht in `SLOTS` stehen, auch wenn sie im `wochenplan` stehen. `SLOT_TEXT` zeigt sonst den rohen Schlüssel in Admin und Erinnerungsmail. `admin_social_bearbeiten` und die Reel-Kopplung müssen nicht geändert werden, solange nur `wochenende` das Reel zurücksetzt. Ein Selbsttest für den neuen CHECK, für `serie` und für den Wechsel R4 → R6 auf demselben Tag fehlt im SQL-Abschnitt.

**Vorschlag.** Die vier Listen in denselben Schritt schreiben wie das SQL. Kontrollabfrage: ein Vorschlag `mitte-woche` mit `serie=zahlen` und `typ=feed` lässt sich anlegen und als unbearbeiteter Vorschlag auf `serie=unter10` und `typ=karussell` auffrischen. Ein bearbeiteter Post bleibt `unveraendert`.

### 7 · gering · Plan Abschnitt 6, Aufhänger; Konzept Abschnitt 3, Zeile 80

**Befund.** Der Aufhänger hat kein Feld. Die strukturierte Ausgabe nennt `aufhaenger`, die SQL-Spalten nicht, die Folien nur allgemein `layout`. `aenderungenPruefen` lässt an einer Titel-Folie heute keinen Text zu. Länge 60 und die bestehenden Caption-Prüfungen fangen Datum, Preis in Ziffern, Clickbait und die Zählungs-Muster. Eine Frage ist erlaubt und stößt auf keine dieser Regeln. „die nichts kosten“ steht im Entwurf von L4 und im Konzept-Aufhänger von R4, die Gratis-Prüfung kennt die Wendung nicht. R4 darf Events bis 10 € enthalten. Der Satz wäre dann falsch und bliebe grün.

**Vorschlag.** `aufhaenger` an die Titel-Folie, in der Freigabe-Liste nur dieses eine Textfeld, höchstens 60 Zeichen, dieselben Prüfungen wie die Caption, plus „nichts kosten“ nur wenn jedes genannte Event `istKostenlos` ist. Die große Zahl von R6 setzt der Code, nicht das Modell.

### 8 · gering · Plan Abschnitt 2, Zeile Mi; ISO-Woche

**Befund.** „Gerade / ungerade Kalenderwoche“ ist mit der ISO-Woche eindeutig, auch über den Jahreswechsel. 2026 hat eine Woche 53. Die ist ungerade, Woche 1 von 2027 auch. Der 30.12.2026 und der 6.1.2027 wären beide R6, ohne R4 dazwischen. Der Plan sagt das nicht.

**Vorschlag.** ISO-Woche festschreiben und den Doppel-R6 an der Grenze Woche 53 / Woche 1 als gewollt nennen oder die Serie dann aus der Vorwoche fortschreiben.

### 9 · gering · Plan Abschnitt 5 und 7; `web/lib/bild-proxy.ts:206-209`; `docs/social-stufe2-entwuerfe/papierschnitt-duesseldorf.jpg`

**Befund.** Drei Bilder in einer Folie sprengen die Warteschlange, wenn das Rendern einen Platz hält und jedes Bild wieder `mitBildPlatz` nimmt. Genau das verbietet der Kommentar dort. Der Papierschnitt liegt als 1376×768 in `docs/social-stufe2-entwuerfe/`, nicht in `web/public/social/`. Das ist eine eigene Illustration, S6 passt, ein KI-Hinweis ist im Plan zu Recht nicht vorgesehen. Die Datei muss ins Repo an den genannten Pfad, der Renderer zeichnet die Schrift darüber, wie `papierschnitt.mjs` es schon tut. Ein Test, dass L2 bei einem zu kleinen Bild die ganze Version löscht, steht in Abschnitt 7. Ein Test, dass die Warteschlange dabei nicht verschachtelt wird, fehlt.

**Vorschlag.** Bilder einer Folie nacheinander laden und verkleinern, den Platz für Satori erst danach nehmen. Die Motivdatei nach `web/public/social/` übernehmen und die Größe im Test begrenzen.

## Durchgespielt, ohne weiteren Befund

**Was nicht bricht.** Der Zustandsautomat, der Meta-Client und `/links` hängen nicht an den Slot-Namen. Ein neuer Slot mit `typ` `feed`, `karussell` oder `story` läuft durch Beanspruchen, Schnappschuss und Takt, sobald die Allowlists ihn kennen. Das Reel liest weiter das Karussell vom Vortag. Die Magazin-Slots bleiben an der Veröffentlichung. Die Erinnerungsmail nennt unbekannte Slots heute schon beim Rohnamen und bricht nicht ab.

**Ranglisten.** `istKostenlos` ist ein Muster auf dem Preistext, kein eigenes Feld. Leerer Preis, „Spende“ und „zehn Euro“ zählen nicht als gratis. `preisBetrag` nimmt den niedrigsten nicht ermäßigten Betrag. „ab 9 €“ zählt für R4, „12 € / ermäßigt 8 €“ zählt als 12 und fällt heraus, „ca. zehn Euro“ ergibt `null` und fällt heraus. `stadtteil` kann leer sein. Diese Events können R5 nicht füllen. Eine fehlende Uhrzeit erfüllt „ab 18 Uhr“ und „ab 17 Uhr“ nicht und gehört nicht in R3 oder R5. Ein Mehrtages-Event zählt an jedem Tag, an dem es stattfindet, aber nur mit seiner einen Uhrzeit. Gleichstand zweier Stadtteile ist nicht festgelegt. Vorschlag im Bau: den alphabetisch ersten nehmen und das im Test festschreiben. Das ist eng genug, dass es kein eigener Befund ist.

**Mehr Posts.** Freitag bis Samstag sind höchstens drei Stories und ein Reel. Eine Story veröffentlicht jede Folie einzeln, heute schon bis zu sechs. Drei solcher Stories bleiben unter dem im Plan Stufe 1 genannten Rahmen von 50–100 Veröffentlichungen in 24 Stunden. Der Takt nimmt drei Posts und bricht nach 45 Sekunden ab. Eine Story mit sechs Folien braucht deshalb mehrere Takte. Das ist schon so. Samstag liegen die drei Stories um 8:30, 10:00 und 17:00, also nicht im selben Takt. Die Auswahl läuft je Slot bis zu 40 Bildprüfungen, über sieben Tage sind das mehr Aufrufe als heute. Der erste Lauf ist der langsame, danach greift `social_bildpruefung`. Das Workflow-Limit von 30 Minuten bleibt damit der Rand, nicht ein Grund, den Plan abzulehnen. Claude kommt weiterhin nicht bei Stories zum Zug. Neu ist eine Caption plus Aufhänger für den Mittwoch. Der Bucket bleibt bei 100 MB je Datei. Mehr JPEGs fallen unter dieselbe Löschfrist.

**Papierschnitt und Konzept 4.1.** Monats-Tipps und die Story am Freitag und Samstag entsprechen der Entscheidung E12, die Häufigkeit später zu prüfen. Reel-Signatur und Saison-Varianten gehören zu 2h, nicht in diesen Bau. E4 (Remotion) ist nicht Teil von 2a. Der ffmpeg-Reel bleibt.

## Gesamturteil

**Freigabefähig: nein.**

Der Sendeplan und die Entscheidung, bei Satori und den bestehenden Bildregeln zu bleiben, tragen. Vor dem Bau fehlen die Folienfolge je Serie, die eine Stelle, die den Rückfall entscheidet, die Zählmenge für R6, die Rotationsregel aus dem Konzept und die Ausnahme von `story_auto`. Ohne diese fünf Sätze baut der erste Schritt am bestehenden Verhalten vorbei.
