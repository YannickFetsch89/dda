# Cursor-Prüfung: Ausstellungen, Schritt 6

Geprüft am 21.12.2026 auf `claude/fork-scraper-6874a2`, Commit `4bb5775`, Diff gegen `claude/setup-project-structure-5QNOf`. Plan `docs/plan-ausstellungen-2026-12-10.md`, Abschnitte 4.5 und 4.7, Umsetzungsnotizen D19–D23. Kein Code geändert. SQL nicht ausgeführt.

**Ergebnis:** zwei Befunde, beide mittel (Nr. 41 und 42). pushfähig: nein.

Python `tests.test_ganztaegig`: 6 Tests grün. Vitest `ganztaegig-ausstellungen.test.ts` und `ende-offen.test.ts`: 33 Tests grün. Die Wochenend-Tests setzen `heute` auf Mittwoch (`ganztaegig-ausstellungen.test.ts:104`) und rufen `wochenendProgramm` ohne vergangene Tage. Das Rückgängig steht in diesen Tests nicht.

## 1. SQL und Spalte

`database/ganztaegig_2026-12-21.sql` ist wiederholbar (`ADD COLUMN IF NOT EXISTS`, `:16–17`). Die Spalte ist `BOOLEAN`, darf leer sein und hat keinen Standard (`:31`). Der Kontrollblock erwartet zwei Zeilen; die erste prüft Typ, Nullbarkeit und fehlenden Standard (`:26–31`), die zweite zählt die Werte (`:33–37`). `NOTIFY pgrst` steht davor (`:23`).

Der Event-Pool liest `ganztaegig` in der ersten Spaltenvariante (`daten.ts:21`). Fehlt die Spalte, erkennt `spaltenFehlt` das Wort (`:122`) und die nächste Variante lädt ohne sie (`:23`, `:169–172`). `normalisieren` setzt nur `true`/`false`, sonst `null` (`:94`). Dieselbe Variantenliste nutzt `magazinPoolLaden` über `ausSupabaseLaden` (`:320–321`, `:159`). Der Pool nimmt laufende Events mit (`datum.gte.heute` oder `datum_bis.gte.heute`, `:163`) und `datum` bis heute plus 60 Tage (`:51`, `:165`). Eine Ausstellung mit Beginn im September und Ende im Januar bleibt darin.

Die Admin-Route lädt `ganztaegig` und fällt zurück, wenn die Fehlermeldung das Wort enthält (`route.ts:27–32`). Das Formular zeigt den Schalter nur, wenn das Feld geladen wurde (`bearbeiten.tsx:127`, `:249`).

Das Protokoll-Rückgängig lädt `ganztaegig` ohne Rückfall (`protokoll/route.ts:21–22`). Fehlt die Spalte, scheitert jedes Rückgängig einer Event-Änderung, nicht nur das von „ganztägig“. D23 und der SQL-Kopf verlangen die Datei vor dem Deploy. Das trägt, sobald die SQL gelaufen ist. Der Satz in Abschnitt 5, eine fehlende Spalte lasse die Pool-Abfrage scheitern, trifft auf den Code nicht zu: der Pool hat den Rückfall (D23).

Die Pipeline schreibt die Spalte nicht (`database/client.py` ohne `ganztaegig`). Der Trigger `events_inhalt_geaendert` nennt sie nicht (`sitemap_lastmod_2026-12-12.sql:116–119`), wie D23 sagt.

## 2. Anzeige „ganztägig“ und „Ende offen“

`istGanztaegig`: Uhrzeit oder `uhrzeiten` → nein; sonst die Redaktionswahl; sonst Langläufer (`datum.ts:94–97`). `ganztaegigAnzeigen` verlangt zusätzlich Datum und Kategorie und lässt einen `uhrzeit_hinweis` vorgehen (`:104–106`). `metaZeile` nimmt ohne Uhrzeit den Hinweis, sonst das Wort (`:115`). Läuft das Event schon (`datum < heute`), steht „Ende offen“ oder „läuft bis …“, nie das vorläufige Datum bei offenem Ende (`:116–119`). Vor dem Beginn steht der Tag und gegebenenfalls „ganztägig“ (`:121–123`).

`zeitKurz` und `zeitLang` halten dieselbe Reihenfolge (`termine.ts:144–152`). Die Eventseite zeigt Uhrzeit, sonst den Hinweis, sonst „ganztägig“, sonst „Uhrzeit siehe Veranstalter“ (`page.tsx:212–216`). Das Datum der Eventseite sagt bei `ende_offen` „Ende offen“ (`:99–101`).

Karten, Merkliste, Startseite, Entdecken und Ausblick-Highlights lesen `metaZeile` (`karten.tsx:109`, `:136`, `:181`, `:197`; `merkliste.tsx:142`; `page.tsx:439`, `:450`; `entdecken/page.tsx:303`, `:356`; `ausblick-highlights.tsx:164`). Eine laufende Ausstellung ohne Uhrzeit und ohne Hinweis steht dort als „ganztägig · läuft bis …“ bzw. „ganztägig · Ende offen“. Die Zeitspalte der Listen und der Wochenend-Box nimmt `zeitKurz` (`karten.tsx:154`; `page.tsx:343`; `wochenende/page.tsx:98`). Die Spalte ist 44 px breit, ohne Umbruchschutz (`globals.css:442`). „ganztägig“ ist länger als „20:00“; `div. Zeiten` steht dort schon (`termine.ts:145`). Die Zeitleiste zeigt das Wort, weil nur `HH:MM` als `<time>` gesetzt wird (`zeitleiste.tsx:50–53`). Tageslisten führen Langläufer weiter nur am Starttag.

## 3. Wochenend-Tipps

An einem Tag, der noch nicht vorbei ist, kommen zuerst Termine mit Uhrzeit, Stufe ≥ 1 und Fokustag (`ableitungen.ts:353–355`). Ist danach ein Platz frei, kommt höchstens ein Langläufer mit `istGanztaegig` und Stufe ≥ 1 ans Ende (`:359–362`). `vielfaeltig` überspringt Ids in `benutzt` (`:278`). Danach wandern alle gewählten Ids nach `benutzt` (`:363`). Abgesagt und „nicht empfehlen“ haben keine Stufe (`:645–646`), Stamm hat Stufe 0 (`:656`). Volle Tage bleiben bei den Terminen. `startPlaetze` (`:806` ff.), `beliebtAuswahl`, `tippGilt` und `amFokustag` sind in diesem Commit unverändert; der Diff von `ableitungen.ts` betrifft `wochenendProgramm`. „Für dich“ ruft weiter `amFokustag` (`fuer-dich.ts:111`).

`wochenendZahlen` nimmt je Tag das erste Beispiel mit Uhrzeit (`ableitungen.ts:901–902`). `wochenendKandidaten` filtert die Tipps auf `e.uhrzeit` (`auswahl.ts:184`). `tagesRang` verlangt die Uhrzeit selbst (`:176`).

Die Tests decken den vollen Tag, den freien Platz nur einmal, höchstens einen Langläufer je Tag, Redaktion „nein“, „nicht empfehlen“, eintägig „ja“, unveränderten Fokustag und Social ohne die Ausstellung (`ganztaegig-ausstellungen.test.ts:110–161`). Der Testtitel nennt Stamm, der Rumpf setzt kein Stamm-Event (`:132–136`); die Stufe 0 hält Stamm trotzdem draußen.

Vergangene Tage sind der Befund Nr. 41.

## 4. Seite `/ausstellungen`

`istAusstellung` verlangt `datum_bis` nach `datum` und entweder die Unterkategorie `ausstellungen` oder einen Kultur-Langläufer außerhalb von Theater, Oper/Tanz, Film und Comedy (`landing-listen.ts:46–49`, `:39`). Abgesagtes fällt raus (`:47`). Das Fenster ist `datum_bis >= heute` und `datum <= heute + LANDING_TAGE - 1` (`:58–59`, `landing.ts:12`). Laufende stehen nach Ende, „Ende offen“ dahinter; kommende nach Beginn (`:61–64`). Die Seite lädt `eventPoolLaden` (`ausstellungen/page.tsx:23`, `:40`) und zeigt zwei Abschnitte (`:74–93`). Kommende Karten bekommen „läuft bis …“ oder „Ende offen“ als Zusatzzeile (`:35–36`, `:89`). Unter fünf Einträgen, ohne freigegebenen Text oder ohne Supabase-Pool ist die Seite `noindex` (`:30`, `landing-listen.ts:68–70`, `landing.ts:10`). Indexierbar setzt `seitenMetadaten` das Canonical (`seo.ts:118–119`). Die Liste zeichnet ItemList und Brotkrumen, ohne `endDate` (`listen-json-ld.ts:15–30`).

Die Sitemap-Gruppe `seiten` und die alte Sitemap nehmen `/ausstellungen` nur bei Indexierbarkeit auf (`sitemap-gruppen.ts:121–122`, `:237`; `sitemap-alt.ts:179–181`). Proxy: Bremse und Matcher (`proxy.ts:69`, `:171`). Menü Desktop und Mobil (`client.tsx:463`, `rahmen.tsx:104`); der Pfad zählt zur Event-Welt (`client.tsx:341`). Die Chip-Leiste bleibt ohne den Punkt (`events-umschalter.tsx:8–14`), wie D19.

D19 weicht von 4.5 ab: eintägige Termine der Unterkategorie „Ausstellungen“ fehlen, Kultur-Langläufer ohne diese Unterkategorie kommen dazu, außer den vier Bühnen- und Film-Unterkategorien. Die Abweichung steht in Anhang D und ist im Code so gebaut. Franz Marc (12.9.2026–24.1.2027, Kultur, Laufzeit) erfüllt `istAusstellung`, sobald die Zeile im Pool steht (`ganztaegig-ausstellungen.test.ts:168–169`). Den Live-Bestand habe ich nicht gelesen.

## 5. Admin

`ganztaegig` steht in `BEARBEITBAR` (`admin/events.ts:31`). `eingabenPruefen` nimmt `true`, `false` und `null` (`:115–118`). `updateBauen` schreibt nur geänderte Felder und ergänzt `redaktion_felder` (`:185`, `:194`, `:197`). Zurück auf `null` ist eine Änderung, wenn bisher `true` oder `false` stand (`ganztaegig-ausstellungen.test.ts:97–98`). Das Formular schickt die Wahl nur bei geladener Spalte (`bearbeiten.tsx:127–131`) und zeigt automatisch / ja / nein (`:249–258`). Speichern protokolliert den alten Wert, bei leerer Spalte als `null` (`route.ts:115–116`).

Das Rückgängig ist Befund Nr. 42.

## 6. Social und Mail

Die Social-Route setzt `ganztaegig` aus `ganztaegigAnzeigen` (`social-auswahl/route.ts:163`). `pipeline/social.py` schreibt das Feld in Folie und Stand nur, wenn es wahr ist (`:341–342`, `:353–354`). `wannText` setzt „· ganztägig“ nur ohne Uhrzeit (`folien.tsx:170–174`); die Folie ruft das mit `f.ganztaegig` (`:392`).

`pipeline/ganztaegig.py` folgt derselben Regel (`:33–44`). Die Python-Fassung prüft `uhrzeiten` nicht; die Mail-Zeile ist ein einzelnes Event. `meldung_mail_beanspruchen` liefert `datum`, `datum_bis`, `uhrzeit` und `kategorie`, weder `ganztaegig` noch `uhrzeit_hinweis` (`meldung_vorhanden_2026-11-30.sql:20–22`). `mail_bauen` ruft deshalb `ganztaegig_anzeigen` auf der RPC-Zeile (`meldung_mail.py:111–112`). Eine Ausstellung ohne Uhrzeit bekommt „, ganztägig“ (`:92–95`). Eine Redaktionswahl und ein Öffnungszeiten-Hinweis wirken in der Mail nicht. Das ist D22.

## 7. Abnahme

Nach SQL und Deploy kann `/ausstellungen` Franz Marc bis 24.1.2027 zeigen, die Sitemap den Pfad ab fünf Einträgen aufnehmen, die Zeitspalte „ganztägig“ schreiben, das Karussell die Ausstellung weglassen und der Admin den Schalter speichern. Die Wochenend-Regel „nicht zweimal am selben Wochenende“ hält am Samstag und Sonntag nicht (Nr. 41). Das Rückgängig der ersten Schalterwahl scheitert (Nr. 42).

## Befunde

**Nr. 41, mittel, Wochenend-Tipps an vergangenen Tagen.** `wochenendProgramm` nimmt für einen vergangenen Tag nur `vergangene` (`ableitungen.ts:352`). `vergangeneWochenendEvents` lädt `datum >= Freitag` und `datum < heute` (`daten.ts:205–206`). Eine laufende Ausstellung mit Beginn vor dem Freitag fehlt dort. Die Startseite übergibt diese Liste (`startseite.ts:50`). Am Samstag ist der Freitag leer, `benutzt` kennt die Ausstellung nicht, und der Samstag nimmt sie aus dem Pool, der laufende Events enthält (`daten.ts:163`). Nachgestellt mit Franz Marc, freiem Platz und `heute` 18., 19. und 20.12.2026: Freitag `[["marc"], [], []]`; Samstag ohne die Ausstellung in `vergangene` `[[], ["marc"], []]`; Samstag mit ihr in `vergangene` `[["marc"], [], []]`. `/wochenende` ruft `wochenendProgramm(pool)` ohne die Liste (`wochenende/page.tsx:49`); vergangene Tage bleiben dort leer, der heutige Tag kann die Ausstellung erneut zeigen. Die Abnahme in Abschnitt 5 verlangt, dass derselbe ganztägige Langläufer nicht zweimal am Wochenende steht. Vorschlag: `vergangeneWochenendEvents` zusätzlich Zeilen laden, deren `datum_bis` den Freitag noch erreicht und deren `datum` vor heute liegt; `/wochenende` dieselbe Liste übergeben wie die Startseite. Ein Test mit `heute` am Samstag und der Ausstellung nur in `vergangene`.

**Nr. 42, mittel, Rückgängig auf „automatisch“.** Die erste Wahl schreibt `vorher.ganztaegig = null` (`route.ts:115`). `rueckgaengigPlan` macht aus `null` einen leeren Text, außer bei den Schaltern `abgesagt`, `abgelehnt`, `nicht_empfehlen` und `aktiv` (`rueckgaengig.ts:35`). `eingabenPruefen` weist den leeren Text ab (`admin/events.ts:117`). Die Protokoll-Route antwortet dann 400 (`protokoll/route.ts:58–59`). Nachgestellt: Plan `{ ganztaegig: "" }`, Prüfung `ganztaegig: ja, nein oder leer (automatisch).` Der Weg von „ja“ zurück auf „nein“ bleibt prüfbar, weil der alte Wert ein Boolean ist. `ausblick_highlight` kommt mit demselben leeren Text durch, weil `text()` ihn als `null` liest (`admin/events.ts:121–122`). Vorschlag: `ganztaegig` in `alsEingabe` als `null` lassen, oder in `eingabenPruefen` den leeren Text wie bei `ausblick_highlight` als `null` nehmen. Test: Rückgängig von `null` auf `true`.

## pushfähig: nein

## Nachprüfung

Geprüft am 21.12.2026, Commit `6d2750a`, Diff gegen `4bb5775`. Kein Code geändert. Vitest `ganztaegig-ausstellungen.test.ts`, `ende-offen.test.ts`, `admin-rest.test.ts` und `empfehlungen.test.ts`: 124 Tests grün.

**Befund 41: behoben. Befund 42: behoben.** Keine neuen Befunde.

### Nr. 41

`vergangeneWochenendEvents` lädt weiter nur nicht abgelehnte Zeilen mit Beginn vor heute, jetzt aber mit `datum ≥ Freitag` oder `datum_bis ≥ Freitag` (`daten.ts:207–209`). Eine Ausstellung mit Beginn im September und Ende nach dem Freitag kommt damit in die Liste. Eine Zeile ohne `datum_bis` bleibt an `datum ≥ Freitag` gebunden. Die Schleife bleibt bei fünf Seiten à 1000 (`:203`, `:52`), die Spaltenvarianten und der Rückfall bei fehlender Spalte ebenfalls (`:206`, `:213–216`). Sortiert wird weiter nach `datum`, dann `id` (`:210–211`).

`wochenendProgramm` nimmt für einen vergangenen Tag diese Liste (`ableitungen.ts:352`). Steht die Ausstellung dort und hatte der Freitag einen freien Platz, wandert ihre Id nach `benutzt` (`:363`) und `vielfaeltig` lässt sie am Samstag und Sonntag aus (`:278`). Die Startseite übergibt die Liste weiter (`page.tsx:70`, `startseite.ts:50`) und zeigt die vergangenen Tage. `/wochenende` lädt dieselbe Liste (`wochenende/page.tsx:36`), rechnet damit (`:52`) und leert danach die Events der vergangenen Tage. Tabs, Satz und JSON-LD lesen weiter `tage`, `!t.vergangen` und `gewaehlt.events` (`:56`, `:62`, `:64–69`). Ein vergangener Tab bleibt leer und zeigt „Dieser Tag ist schon vorbei.“ (`:122`). Der Samstag sieht die Ausstellung nicht noch einmal, weil die Freitagsrechnung vorher `benutzt` gefüllt hat.

Eine Ausstellung kann am Wochenende noch zweimal stehen, wenn der Lader fehlschlägt und eine leere Liste liefert (`daten.ts:222–224`). Das galt schon vorher für jeden vergangenen Tag. Bei erfolgreichem Laden und weniger als 5000 Treffern bleibt sie an dem Tag, an dem sie zuerst einen freien Platz bekam. War der Freitag voll, kommt sie am nächsten freien Tag, nicht zusätzlich.

Die weiteren Tipps vergangener Tage ändern sich dort, wo ein Termin mit Uhrzeit vor dem Freitag begonnen hat und der Freitag noch in seiner Spanne liegt. Bisher fehlte er in der Freitagsliste vom Samstag. Jetzt ist er Kandidat, sofern sein Fokustag der Freitag ist (`ableitungen.ts:354`, `datum.ts:722–723`). Ein Langläufer mit Uhrzeit und Fokustag Freitag kann damit in der Freitagsspalte der Startseite wieder stehen, so wie am Freitag selbst aus dem Pool. Am Samstag erscheint er nicht, weil der Fokustag ein anderer Tag ist. Die Abfrage holt keine Zeile mit Beginn ab heute.

### Nr. 42

`alsEingabe` lässt `null` bei `ganztaegig` stehen (`rueckgaengig.ts:36`). `eingabenPruefen` nimmt `null` und den leeren Text und speichert den leeren Text als `null` (`events.ts:117–118`). Rückgängig von `null` auf `true` liefert damit `felder.ganztaegig = null`, und die Prüfung nimmt das an. `true` und `false` bleiben unverändert (`rueckgaengig.ts:37`).

Die `erwartet`-Bedingung ist unverändert: `null`, fehlend oder leer wird zu `null` (`rueckgaengig.ts:53`), die Route schreibt dann `.is("ganztaegig", null)`, sonst `.eq` (`protokoll/route.ts:63`). Rückgängig auf automatisch prüft also, dass die Spalte noch leer ist. `updateBauen` behandelt `null` als leer (`events.ts:177`) und schreibt die Änderung.

### Tests

„Vergangene Wochenendtage“ setzt Freitag, Samstag und Sonntag und übergibt die Ausstellung in der Liste der vergangenen Tage (`ganztaegig-ausstellungen.test.ts:174–178`). Erwartet ist die Ausstellung nur am Freitag. Der zweite Test liest die neue Abfrage und den Aufruf auf `/wochenende` im Quelltext (`:181–188`); das Leeren der vergangenen Tage prüft er nicht, der Code tut es (`wochenende/page.tsx:52`). „Rückgängig“ nimmt `null` auf `true` zurück und prüft `erwartet` sowie den leeren Text (`:196–206`).

pushfähig: ja
