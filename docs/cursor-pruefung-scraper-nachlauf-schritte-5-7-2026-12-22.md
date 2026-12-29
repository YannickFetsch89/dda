# Cursor-Prüfung: Scraper-Nachlauf Schritte 5–7 (23.12.2026)

Geprüft am 23.12.2026 auf `claude/fork-scraper-6874a2`, Commits `e3c949c` und `4598564`, Diff gegen `79d2f2e`. Grundlage: `docs/plan-scraper-nachlauf-2026-12-22.md`, Schritte 5–7 und Anhang D (D5–D8). Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. `4598564` ändert nur Plan, Handoff und den Q1-Entwurf; die Umsetzung steht in `e3c949c`. Die Module `tests.test_titel_ohne_ort`, `tests.test_spielzeit` und `tests.test_visit_zeitfenster` liefen grün (27 Tests). Die Live-IDs der SQL-Dateien sind nicht nachgezählt. Die öffentliche Seite der Camden-Spielzeit antwortet unter `/event/musik/camden-chaos-roncalli-s-apollo-variete-2027-01-15` mit 200; `/event/kultur/…` leitet dorthin um.

**Ergebnis:** drei Befunde, einer mittel, zwei niedrig. pushfähig: nein.

## Schritt 5 – Ortsname im Titelvergleich

`_titel_ohne_ort_passt` streicht `ort_kern` beider Orte und `_ORTS_WOERTER`, verlangt je Titel mindestens zwei Kernwörter und danach nur Gleichheit oder Teilmenge (`pipeline/deduplication.py:218–233`). Aufgerufen wird die Funktion in `aehnliches_event` (`:293`), zusammen mit gleichem Tag, passendem Ort und den Uhrzeitregeln (`:288–301`). `_titel_passt` bleibt unverändert (`:194–215`). Die Adress-Ergänzung vergleicht weiter nur mit `_titel_passt` (`pipeline/adressen_ergaenzen.py:197`). Schritt 6 nutzt dieselbe Funktion zusätzlich in `spielzeit_treffer` (`deduplication.py:470`), wie der Plan für die Vorstellungen vorsieht.

Kurze Titel fallen an der Grenze von zwei Kernwörtern. „Kunsthalle Nacht“ und „Kunsthalle Tag“ behalten nach dem Streichen je ein Wort und bleiben getrennt (`tests/test_titel_ohne_ort.py:36–42`). Die Teilmenge bleibt die gewollte Regel: „Tim Peters in Düsseldorf“ steckt in „Tim Peters - Herzrasen Tour 2027“, gleicher Tag, gleicher Ort, gleiche Zeit. Ein Fehltreffer derselben Bauart wäre möglich, wenn zwei verschiedene Termine am selben Ort zur selben Zeit so ineinanderstecken; die Bestandsprobe und die neun SQL-Paare zeigen keinen solchen Fall. Die Probe selbst habe ich nicht wiederholt.

`database/dubletten_ortsname_2026-12-22.sql` hat neun Paare, erzeugt im Stil von `pipeline/dubletten_sql.py`. Die Titel passen zu D5: viermal „Leise rieselt der Schmäh“ VisitDüsseldorf gegen PRINZ (23., 25., 26. und 27.12.), Silvester Schleuse Zwei, Silvestermenü Zweigleisig, Tim Peters, Die Unfassbaren, London Symphony Orchestra (`:8–43`). Die Kontrolle listet die Weiterleitungen des Tages (`:48–49`). Die Datei ist ein einmaliges Aufräumen der vorhandenen IDs.

## Schritt 6 – Apollo-Vorstellungen in die Spielzeit

`SPIELZEIT_HAEUSER` enthält nur „Roncalli's Apollo Varieté“ (`pipeline/deduplication.py:440`). `ist_spielzeit` verlangt eine Laufzeit dieses Hauses; die Uhrzeit der Spielzeit zählt nicht (`:445–447`). `spielzeit_treffer` nimmt eine Vorstellung mit Uhrzeit, ohne eigene Laufzeit, Rang Portal oder schlechter, Tag in der Spanne, passenden Ort und passenden Titel (`:456–472`). Genau eine Spielzeit, sonst kein Treffer. Theater an der Kö, ein Tag außerhalb der Spanne, ein anderer Ort, eine fehlende Uhrzeit und zwei Spielzeiten sind in den Tests Gegenfälle (`tests/test_spielzeit.py:49–61`).

`_spielzeiten_mischen` läuft als zweiter Durchgang nach dem Hauptdurchgang (`:844`). Jede gemischte Vorstellung fällt aus dem Ergebnis. Die Spielzeit übernimmt die schon vereinigte Quellenliste und den Hinweis; `uhrzeit` bleibt unberührt (`:505–531`). `vorstellungen_hinweis` vereinigt Zeiten, sortiert, behält höchstens die vier frühesten und lässt einen anderen Hinweis stehen (`:489–502`). `vorstellungen_zeiten` liest die feste Form zurück (`:481–486`). Die Hinweise der SQL haben 41 und 44 Zeichen und bleiben unter der Grenze von 60.

Schritt 4c läuft nach den Schritten 0 bis 4b und nur, wenn noch keine Zeile gefunden ist (`database/client.py:886–898`). Eine Vorstellung mit Uhrzeit trifft die Spielzeit nicht über Schritt 1, weil der Tag ein anderer ist, und nicht über `spannen_treffer`, das nur Rausgegangen und den gleichen normierten Titel nimmt (`:864–875`). `_laufzeit_und_termin` hält Laufzeit und Einzeltermin mit Uhrzeit auseinander (`:213`). Bei einem Treffer aus 4c bleiben im Update nur Quellen und Hinweis (`:927–930`). Wird die Spielzeit selbst gespeichert, vereinigt `_spielzeit_hinweis_update` einen Regel-Hinweis; ein anderer Hinweis und ein geschütztes Feld bleiben (`:440–462`, `:931–932`). `_laufzeitbestand` lädt `redaktion_felder` und `uhrzeit_hinweis` (`:72–74`, `:416`).

`database/apollo_vorstellungen_2026-12-22.sql` hat 98 feste Paare: Camden Chaos 75, „Leise rieselt der Schmäh“ 23, zwei Spielzeit-IDs. Das Ziel der Camden-Zeilen ist `/event/musik/…` und entspricht der Live-Adresse. Der Wächter nimmt eine Vorstellung nur bei unverändertem Titel und sichtbarer Spielzeit (`:232–233`). Teil 2 blendet aus, schreibt die 301, löst Ketten auf, setzt die Spielzeit-Uhrzeit auf NULL und den Hinweis, jeweils mit Schutz der Redaktion (`:235–258`). Die Kontrolle prüft Sichtbarkeit, Weiterleitung, Ketten und die Hinweis-Form (`:363–385`). Teil 2 ist wiederholbar, solange Titel und Spielzeit gleich bleiben.

Die Reihenfolge zu `dubletten_ortsname_2026-12-22.sql` ist nicht egal. Acht IDs der Dubletten-SQL stehen auch in der Apollo-SQL. Läuft die Dubletten-SQL zuerst, zeigt die PRINZ-Adresse auf die Visit-Vorstellung; die Apollo-SQL zieht diese Kette danach auf die Spielzeit (`:241–245`). Läuft die Dubletten-SQL danach, setzt ihr `ON CONFLICT` das Ziel der PRINZ-Zeile wieder auf die Visit-Vorstellung (`dubletten_ortsname_2026-12-22.sql:11`). Das ist Befund 2.

## Schritt 7 – Titanic

`ist_zeitfenster_ausstellung` verlangt die Toubiz-Kategorie „ausstellung“, keine Dauerausstellung, keine Wochen- oder Tagesregel, kein `endAt`, mindestens 20 Termintage und mindestens 30 Tage Spanne (`scraper/tier1/visitduesseldorf.py:123–136`). Die Fixture trägt „Ausstellung“, `dateIntervals` vom Typ `none` und `endAt` null. Der Test mit Kategorie „Show“ bleibt bei Einzelterminen (`tests/test_visit_zeitfenster.py:33–37`). Camden Chaos und Stadtführungen fallen schon an der Kategorie. Eine zweite Ausstellungsseite mit denselben Merkmalen habe ich nicht im lokalen Cache gefunden; der Cache liegt hier nicht. D8 nennt die zweite Titanic-Seite ohne Event-JSON.

`_zeitfenster_events` liefert eine Zeile vom ersten bis zum letzten Cache-Tag, ohne Uhrzeit, Hinweis „Zeitfenster-Tickets“ (`visitduesseldorf.py:139–149`). Die Fixture hat 91 Tage vom 22.12.2026 bis 04.04.2027, keinen Tag davor. `events_aus_cache` nimmt die Regel nach der Ausstellung mit Öffnungsregeln (`:259–264`). Der Test zum wandernden Beginn zeigt: E2 findet die gespeicherte Zeile, und `_laufzeit_seite_update` lässt den früheren Beginn stehen (`tests/test_visit_zeitfenster.py:51–58`).

Die Regel zählt die Tage im aktuellen `datesCache`. Fehlen dort die vergangenen Tage, schrumpfen Anzahl und Spanne. Mit den 91 Tagen der Fixture bleibt die Spanne ab 06.03.2027 unter 30 Tagen (28 Tage bis 04.04.), ab 17.03.2027 bleiben weniger als 20 Termine. Dann liefert der Scraper wieder Tageszeilen. Das ist Befund 1.

`database/titanic_2026-12-22.sql` sucht die sichtbare Visit-Laufzeit derselben Seite ohne Uhrzeit (`:25–31`, `:48–55`). Ohne diese Zeile ändert Teil 2 nichts, und die Kontrolle meldet die fehlende Laufzeit (`:98–100`). Teil 2 blendet eintägige Titanic-Zeilen von VisitDüsseldorf, PRINZ und Kulturportal bis zum Laufzeitende aus, auch vergangene, setzt den Beginn auf den frühesten dieser Tage, setzt die Unterkategorie „ausstellungen“, schreibt die 301 und löst Ketten auf (`:57–85`). Beginn und Unterkategorie bleiben, wenn die Redaktion das Feld gesetzt hat (`:68`, `:73`). `/ausstellungen` nimmt die Unterkategorie „ausstellungen“ (`web/lib/landing-listen.ts:48`). Teil 2 ist wiederholbar: nach dem Ausblenden ist die Kopiemenge leer. Ausführen erst nach dem Lauf, der die Laufzeit speichert.

## Tests

Die drei Module decken Apollo Visit/PRINZ, LSO, Schleuse Zwei, den Gegenfall Kunsthalle, Teilmenge statt Jaccard, anderen Tag und Ort, die Hinweis-Form, das Zurücklesen der Zeiten, die Gegenfälle der Spielzeit, den zweiten Durchgang, das Speichern ohne Bild und Absage, den ergänzten Hinweis, den Redaktions-Hinweis, den Feldschutz, die Titanic-Zeile, die Kategorie, die Grenzen 19 Termine und kurze Spanne, eine Ende-Uhrzeit und das wandernde `firstDate` mit E2. Der Plan nennt für Schritt 5 zusätzlich Comedy Open Mic. Die Probe „Comedy Open Mic Düsseldorf“ gegen „Comedyflash – Open Mic“ passt mit der neuen Regel; im Test steht der Fall nicht. Das ist Befund 3. Ein Lauf, in dem der Titanic-Cache unter die Grenzen fällt, ist nicht festgehalten.

## Anhang D

D5 stimmt an der SQL: neun Paare, dieselben Titel. Die Bestandsprobe von 5.112 Zeilen habe ich nicht wiederholt.

D6 stimmt: Schritt 4c und `_spielzeiten_mischen` übernehmen nur Quellen und Hinweis; der Hinweis nimmt die vier frühesten Zeiten (`pipeline/deduplication.py:497`, `database/client.py:927–930`).

D7 stimmt an Zahl und Wächter: 98 Vorstellungen, Titel und sichtbare Spielzeit. Die Aussage, die Reihenfolge der beiden SQL-Dateien sei egal, trägt nur, wenn die Apollo-SQL zuletzt läuft.

D8 stimmt an Regel, Fixture und SQL: Kulturportal ist mitgenommen, Ketten werden aufgelöst, die SQL wartet auf die Laufzeit-Zeile. Dass die Regel an den verbleibenden Cache-Tagen hängt, steht dort nicht.

## Befunde

**Nr. 1, mittel, die Titanic-Regel fällt vor dem letzten Termin.** `ist_zeitfenster_ausstellung` zählt die Tage in `datesCache` (`scraper/tier1/visitduesseldorf.py:133–136`). Die Fixture beginnt am 22.12.2026 und enthält keinen früheren Tag, während die SQL den frühesten bekannten Tag 02.12. nennt (`database/titanic_2026-12-22.sql:17–18`). Toubiz lässt vergangene Tage also weg. Ab 06.03.2027 liegen zwischen dem ersten und dem letzten verbleibenden Tag nur noch 29 Tage, ab 17.03.2027 sind es weniger als 20 Termine. Dann ist die Regel falsch, und `events_aus_cache` schreibt wieder Tageszeilen (`visitduesseldorf.py:265–273`). Vorschlag: die Spanne aus `firstDate`/`lastDate` oder aus dem gespeicherten Ende nehmen, und einen Test mit einem Cache, dessen Rest unter 30 Tagen oder unter 20 Terminen liegt.

**Nr. 2, niedrig, die Dubletten-SQL nach der Apollo-SQL legt eine Weiterleitungskette an.** `dubletten_ortsname_2026-12-22.sql` setzt das Ziel der PRINZ-Zeile auf die Visit-Vorstellung (`:11`). `apollo_vorstellungen_2026-12-22.sql` zieht Weiterleitungen auf eine ausgeblendete Vorstellung nur beim eigenen Lauf auf die Spielzeit (`:241–245`). D7 sagt, die Reihenfolge sei egal. Vorschlag: die Apollo-SQL nach der Dubletten-SQL ausführen, oder die Dubletten-SQL danach nicht erneut laufen lassen.

**Nr. 3, niedrig, der Plan-Fall Comedy Open Mic fehlt im Test.** Schritt 5 nennt Tests für Apollo, Comedy Open Mic und LSO (`docs/plan-scraper-nachlauf-2026-12-22.md:55–56`). `tests/test_titel_ohne_ort.py` prüft Apollo, LSO und Schleuse Zwei. Die lokale Probe der beiden Open-Mic-Titel ist wahr. Vorschlag: den Fall in den Test aufnehmen.

## Was trägt

Der Ortsname fällt nur im Dublettenvergleich und in der Spielzeit-Zuordnung, nicht in der Adress-Ergänzung. Die neun SQL-Paare passen zu D5. Vorstellungen von VisitDüsseldorf und PRINZ gehen im zweiten Durchgang und in Schritt 4c in die Apollo-Spielzeit; die Uhrzeit steht nur im Hinweis, ein fremder Hinweis und die Redaktion bleiben. Die Apollo-SQL hat 98 Paare, Wächter, 301, Kettenauflösung und Kontrollblock. Die Titanic-Regel greift bei der Fixture und lässt Shows anderer Kategorie als Termine. E2 hält den früheren Beginn. Die Titanic-SQL ist nach dem Lauf wiederholbar und setzt Beginn und Unterkategorie nur ohne Redaktionsschutz.

**pushfähig: nein**

## Nachprüfung

Geprüft am 23.12.2026 auf `claude/fork-scraper-6874a2`, Commit `6cc4c2a`, gegen die Befunde 1–3 oben. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. Die Module `tests.test_titel_ohne_ort`, `tests.test_spielzeit` und `tests.test_visit_zeitfenster` liefen grün (33 Tests).

**Befund 1 ist behoben.** `scrape` lädt das Gedächtnis, gibt es an `events_aus_cache` und speichert nur URLs, die noch im Zwischenspeicher stehen (`scraper/tier1/visitduesseldorf.py:339–343`). Eine bekannte Seite bleibt eine Zeitfenster-Ausstellung, solange `_zeitfenster_art` gilt und noch ein Termin da ist (`:156–167`). `_zeitfenster_events` nimmt als Beginn den früheren von Cache-Tag und gemerktem Beginn (`:184`). Der Test mit 16 Terminen ab 20.03.2027 liefert ohne Gedächtnis 16 Tageszeilen und mit Gedächtnis eine Zeile vom 22.12.2026 bis 04.04.2027 (`tests/test_visit_zeitfenster.py:76–85`). Die Datei liegt unter `data/visitduesseldorf/zeitfenster.json` (`visitduesseldorf.py:129`). Der Scraper-Job behält diesen Ordner per `actions/cache` (`.github/workflows/scrape.yml:90–95`). `git check-ignore` ordnet die Datei `.gitignore:19` (`data/*`) zu. Fehlt die Datei oder ist das JSON kaputt oder kein Objekt, liefert `gedaechtnis_laden` ein leeres Gedächtnis (`:132–138`); dann gilt wieder die strenge Regel. Eine gemerkte Seite mit Kategorie „Show“ bleibt bei `bekannt=True` außerhalb der Regel (`tests/test_visit_zeitfenster.py:87–92`). Seiten, die aus einer vollständigen Sitemap fallen, verschwinden aus dem Zwischenspeicher (`scraper/tier1/visitduesseldorf_fuehrungen.py:479–481`) und damit aus dem Gedächtnis. Ein Netzfehler behält den alten Seitenstand (`:447–448`).

**Befund 2 ist behoben.** `database/dubletten_ortsname_2026-12-22.sql` hat fünf Paare und keine Zeile „Leise rieselt der Schmäh“ (`:4–7`, `:12–31`). Die vier PRINZ-IDs `a06e04d7`, `952c71a3`, `8146fdfa` und `5c3aac8e` und die vier Visit-IDs `70c89879`, `58a8af01`, `52b16d94` und `48660fe6` stehen in `database/apollo_vorstellungen_2026-12-22.sql` (`:99–108`) und zeigen auf die Spielzeit. Keine der fünf übrigen Dubletten-IDs kommt in der Apollo-SQL vor. Die Reihenfolge der beiden Dateien ändert diese Weiterleitungen nicht mehr.

**Befund 3 ist behoben.** `test_comedy_open_mic` prüft „Comedy Open Mic Düsseldorf“ gegen „Comedyflash - Open Mic“ am 13.12.2026: `_titel_passt` ist falsch, `_titel_ohne_ort_passt` und `aehnliches_event` sind wahr (`tests/test_titel_ohne_ort.py:37–43`).

**Anhang B und D.** U2 nennt die drei Befunde und den jeweiligen Fix zutreffend (`docs/plan-scraper-nachlauf-2026-12-22.md:157–159`). D9 beschreibt Datei, Laden, Speichern und das Aufräumen zutreffend (`:173`). Der gemerkte Beginn ist der früheste Tag, den der Scraper selbst gesehen hat; Tage davor, etwa der 02.12., setzt weiter die Titanic-SQL. D10 stimmt: die SQL hat fünf Paare ohne „Leise rieselt der Schmäh“ (`:174`). D5 beschreibt noch die ursprüngliche Probe mit neun Paaren; D10 hält die Kürzung fest. D7 trifft jetzt zu, weil die Dubletten-SQL die Apollo-Zeilen nicht mehr anfasst.

**Neue Lücke, niedrig.** Ist das Gedächtnis gültiges JSON, aber ein Eintrag kein Objekt, etwa `{"url": "2026-12-22"}`, bricht `events_aus_cache` mit `AttributeError` ab (`visitduesseldorf.py:303`). Fehlende und syntaktisch kaputte Dateien sind abgefangen. Der Scraper selbst schreibt Objekte (`:307`). Vorschlag: einen Eintrag ohne Objekt wie einen fehlenden Eintrag behandeln.

Die drei Befunde der ersten Prüfung sind behoben. Die neue Lücke ist niedrig.

**pushfähig: ja**
