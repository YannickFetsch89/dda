# Cursor-Prüfung: Plan Mehrtägige Gastspiele, die nur Rausgegangen kennt (02.01.2027)

Geprüft am 02.01.2027 auf `claude/fork-scraper-6874a2`, Commit `97db059b`. Grundlage: `docs/plan-serien-rausgegangen-2027-01-02.md`. Kein Code geändert, nichts in die Datenbank geschrieben. Live-DB lesend mit dem Anon-Schlüssel. Öffentlich gelesen: `https://rausgegangen.de/robots.txt`. Eventim habe ich mit dem Projekt-Client (`httpx`, Timeout 25 s, Browser-Kopf) abgerufen.

**Ergebnis:** sieben Befunde, davon zwei hoch und drei mittel. freigabefähig: nein.

## Was hält

### Ursache

Rausgegangen ruft nur `https://rausgegangen.de/duesseldorf/` ab (`scraper/tier1/rausgegangen.py:7–8`, `:28`). Die robots.txt vom 02.01.2027 setzt für `User-agent: *` `Disallow: /`. Ticketmaster steht nicht als Quelle der 24 Atlantis-Zeilen. Die zwei Rausgegangen-Adressen enden auf `-0/` und `-18/` (`https://rausgegangen.de/events/atlantis-die-artistik-wasserwelt-0/` und `…-18/`).

Eventim antwortet dem Projekt-Client nicht: `https://www.eventim.de/robots.txt` und `https://www.eventim.de/` liefen am 02.01.2027 nach 25 s in `ReadTimeout`. `robots_erlaubt` wertet eine nicht erreichbare robots.txt als erlaubt (`pipeline/beschreibung_quellen.py:136–138`). Danach lädt `seite_abrufen` mit Timeout 30 s und 2 s Wartezeit (`scraper/utils/http_client.py:47–50`). Ein Stück ohne Antwort bleibt `abruf = fehler` und ohne `beschreibung_gesucht_am` (`pipeline/beschreibung_quellen.py:975–976`, `:1066–1068`).

### K1, K2, K4 und F0

**K1.** Duplikat ist gleicher Titel, Datum, Ort und gleiche oder fehlende Uhrzeit (`database/client.py:917–942`). Alle 24 Atlantis-Zeilen tragen denselben Titel `ATLANTIS - Die Artistik-Wasserwelt` und denselben Ort `Simon-Gatzweiler-Platz`. `Eventim` steht nicht in `RANG_GESPEICHERT`, unbekannter Name ist Rang 3 (`pipeline/quellen_rang.py:149`, `:166–170`). Rausgegangen ist Rang 5 (`:168–169`). Quellenwechsel nur bei strikt besserem Rang (`database/client.py:333–341`). Eine spätere Rausgegangen-Kachel mit gleichem Titel, Datum, Ort und gleicher Uhrzeit füllt nur leere Felder.

**K2.** `reihen_bilden` fasst die 24 Zeilen zu einem Schlüssel `atlantis die artistik wasserwelt|simon gatzweiler platz` zusammen, weil Titel und Ort gleich sind und die Termine an mehr als einem Tag liegen (`pipeline/reihen_zuordnen.py:26`, `:88–95`). `reihe_id` ist heute bei allen 24 noch leer; die Zuordnung kommt mit dem nächsten Lauf von `reihen_zuordnen`.

**K4.** `offene_veranstalter_events` nimmt Zeilen ohne Rausgegangen-Namen und ohne Rausgegangen-URL, mit `quelle_url`, ohne `beschreibung_quelle` und ohne `beschreibung_gesucht_am` (`pipeline/beschreibung_quellen.py:919–929`). Die 22 Eventim-Zeilen wären ohne F0 dabei. `_stueck_schluessel` nimmt Titel, Ort und `_seiten_pfad` (`:857–864`). Jede Eventim-Adresse trägt eine eigene Nummer (`…-22266895/` bis `…-22266917/`); `_seiten_pfad` lässt diese Nummer stehen (`:840–854`). Daraus werden 22 Stücke. `stuecke_bilden` sortiert die frühesten zuerst (`:882–890`). `veranstalter_nachziehen` hat 60 Minuten Budget (`main.py:419`).

**F0.** Lesend: 22 von 22 Eventim-Zeilen haben `beschreibung_gesucht_am`, die zwei Rausgegangen-Zeilen nicht. `offene_veranstalter_events` überspringt die 22 damit. Die zwei Rausgegangen-Zeilen bleiben im Weg der Websuche (`offene_rausgegangen_events`, `:745–760`).

### E3, E5, E6, E7 soweit der Code sie trägt

`quellen_rang.py` nennt Eventim, Reservix und ADticket schon als späteren Rang 2 (`:10`). `RANG_GESPEICHERT` und `web/lib/quellen-rang.ts` kennen die drei Namen heute nicht. Im kommenden Bestand steht `quelle_name` `Eventim` 22-mal, Reservix und ADticket nicht. `eventim.de` steht nicht in `GESPERRT` (`pipeline/beschreibung_quellen.py:54–57`). `_gesperrt` trifft Host und Subdomain (`:79–81`). Ein gesperrtes Stück gilt als gesucht (`:970–972`). Die Social-Sperrliste nennt Eventim (`CLAUDE.md`). E7 (keine Termine aus der Websuche) passt zu den robots-Sperren und zu den Timeouts.

E1 Schlüssel aus bereinigtem Titel plus Ort entspricht `reihen_schluessel` (`pipeline/reihen_zuordnen.py:79–85`). `admin_vorschlaege` hält `(art, schluessel)` eindeutig; `vorschlaege_schreiben` lässt bestehende und abgelehnte Zeilen liegen (`pipeline/vorschlaege.py:296–299`, `database/admin_grundlagen_2026-11-23.sql:63`). Die Art `serie` erfüllt schon `CHECK (art ~ '^[a-z_]{2,40}$')` (`:50`).

## Befunde

### Hoch

**1. K3 trifft den Bestand nicht: die 22 Eventim-Zeilen haben `beschreibung` NULL, nicht `''`.** Der Plan sagt, die Zeilen hätten `beschreibung = ''`, deshalb wähle die Kategorisierung sie nicht (`pipeline/categorizer.py:249–250`, `:276–277`). Lesend am 02.01.2027: alle 22 Eventim-Zeilen haben `beschreibung` NULL, `status` `neu`, Kategorie `family`. Die zwei Rausgegangen-Zeilen haben `beschreibung = ''`. Die Kategorisierung lädt genau diese 22 Zeilen; andere kommende Zeilen mit `status = neu` und `beschreibung` NULL gibt es heute nicht. Positionen 1–22 der offenen Liste. Der Lauf am 03.01. kategorisiert sie, schreibt einen Titeltext und kann `family` ändern (`:353–358`). F0 schützt nur die Beschreibungssuche.

Dieselbe Lücke trifft die Unterkategorie. `vereinheitlichen` gleicht gleichen Titel, Ort und Kategorie an die Mehrheit an (`pipeline/unterkategorien.py:223–244`, `main.py:392`). Atlantis steht 18-mal auf `ausfluege` und 6-mal auf `kindertheater`. Die Mehrheit setzt die sechs Familienshows auf `ausfluege`. E2 muss `beschreibung = ''` schreiben; der Plan sagt das für neue Zeilen, der Bestand der 22 Zeilen bleibt NULL.

**2. E4 mit der heutigen Stückbildung überträgt auf Atlantis keinen Text.** E4 schließt Reihen aus, deren Termine auf mehrere Veranstalter-Seiten zeigen, und will dafür dieselbe Stückbildung wie heute. `_stueck_schluessel` sieht bei Atlantis 24 verschiedene Pfade: zwei Rausgegangen-Adressen und 22 Eventim-Adressen. Die Ausnahme würde die Reihe treffen, für die E4 gedacht ist. Rausgegangen-Kacheln und gesperrte Ticket-Adressen sind keine lesbaren Veranstalter-Seiten. Ohne eine engere Ausnahme bleibt die Abnahme „alle Termine ohne Text denselben“ für diesen Fall leer. Umgekehrt darf die Ausnahme nicht so weit fallen, dass „Öffentliche Führung“ mit einer Seite je Ausstellung denselben Text bekommt (`pipeline/beschreibung_quellen.py:859–861`). „Öffentliche Führung“ steht nicht in `_GENERISCHE_TITEL` (`pipeline/reihen_zuordnen.py:35–39`).

### Mittel

**3. E1 Regel (b) trifft im heutigen Bestand 50 Gruppen, fast nur wiederkehrende Einzeltermine.** Lesend, kommende sichtbare Zeilen, Gruppe über `reihen_schluessel`: 147 Gruppen, deren kommende Termine alle von Rausgegangen stammen. Davon hat genau eine Gruppe zwei verschiedene Rausgegangen-Adressen: NachtYard am RheinRiff, 16.01. und 13.02. Regel (a) allein wäre ein Vorschlag. Regel (b) (`ist_wiederkehrend` und höchstens zwei Termine) trifft 50 Gruppen, davon 49 mit nur einem kommenden Termin, darunter ComedySLAM, Dart Night, Wochenmarkt, Repair Café. Das sind keine fehlenden Gastspiel-Tage. Zusammen mit (a) wären es 50 Vorschläge. Atlantis selbst erkennt E1 heute nicht, weil 22 Termine `Eventim` tragen; vor der Handkorrektur hätten die zwei Adressen `-0` und `-18` Regel (a) erfüllt.

Besseres Signal: nur (a), kommende Termine, verschiedene Rausgegangen-Adressen zum gleichen Titel und Ort. (b) höchstens, wenn zusätzlich mindestens zwei Termine oder zwei Adressen da sind. Ein abgelehnter Vorschlag zu NachtYard käme nicht wieder; die 50 aus (b) schon.

**4. E2 lässt Annehmen, Cache und IndexNow offen.** Die Vorschlagsliste zeigt für jede Art „Annehmen“ (`web/app/admin/vorschlaege/liste.tsx:179–181`). `admin_vorschlag_annehmen` kennt `serie` nicht und bricht mit `admin_vorschlag_art_unbekannt` ab (`database/admin_vorschlaege_orte_2026-11-23.sql:136–137`). Schritt 2 braucht entweder einen Zweig in dieser Funktion oder eine Liste ohne Annehmen. Die Art-Prüfung in der Tabelle muss dafür nicht geändert werden.

Neue Events der Melde-Freigabe rufen `eventsVerwerfen` (`web/app/api/admin/meldungen/route.ts:275`). Ohne denselben Aufruf bleiben Listen und Eventseiten bis zum Cache-Takt alt (`web/lib/daten.ts:284–286`). IndexNow meldet nur Zeilen mit `erstellt_am` seit Laufbeginn (`pipeline/indexnow.py:166–176`, `main.py:435–436`). Termine, die die Redaktion zwischen zwei Läufen anlegt, fallen aus diesem Fenster. Die Sitemap folgt dem Event-Pool, nicht IndexNow.

Der Dubletten-Schutz nennt nur Datum und Uhrzeit. Eindeutig ist `(titel, datum, ort, uhrzeit)` (`database/schema.sql:39`). Zwei Vorstellungen am selben Tag brauchen `slugMitSuffix` (`web/lib/admin/meldungen.ts:28–34`); das steht im Plan. `reihe_id` setzt erst der nächste Lauf; die Abnahme sagt das.

**5. Nach der ersten Eventim-Zeile fällt die Reihe aus E1.** E1 verlangt, dass alle kommenden Termine aus Rausgegangen stammen. Sobald E2 einen Teil der fehlenden Tage anlegt, ist die Gruppe nicht mehr nur Rausgegangen. Fehlen danach noch Tage, entsteht kein neuer Vorschlag, und ein schon abgelehnter Schlüssel kommt nicht wieder. Die Erkennung braucht einen Zustand „Serie unvollständig“ oder der Vorschlag bleibt offen, bis die Redaktion ihn schließt.

### Niedrig

**6. E3: Rang 2 ändert bestehende Eventim-Zeilen nicht rückwirkend, Ticketmaster löst sie danach nicht mehr ab.** Heute Rang 3, Ticketmaster Rang 2: ein späterer Ticketmaster-Treffer würde Quelle und Link wechseln (`database/client.py:333–341`). Nach Rang 2 bleibt bei gleichem Rang die gespeicherte Quelle. Ein Haus (Rang 1) löst weiter ab, Rausgegangen nicht. Fern-Beschreibungen ab Tag 61 nehmen Rang bis 2 (`pipeline/beschreibung_quellen.py:903–904`, `:936`). Die 22 Atlantis-Zeilen liegen im Januar, also im 60-Tage-Fenster. Reservix und ADticket stehen heute nicht als `quelle_name`. `quellen.rang` alter Listeneinträge bleibt, bis ein Lauf die Liste neu schreibt.

**7. Die Lauf-Warnung ist keine der Regeln W1–W7.** `pipeline/lauf_warnungen.py` und `web/lib/admin/warnregeln.ts` rechnen dieselben Regeln gegen `tests/fixtures/lauf_warnungen.json`. Eine neue Warnzeile braucht denselben Weg auf beiden Seiten, sonst fehlt sie im Cockpit. Ein Log-Satz im Lauf-Report reicht, wenn das Cockpit die Zahl aus offenen `serie`-Vorschlägen nimmt.

## Antworten auf die Prüffragen

- K1, K2 und K4 treffen den Code. K4 gilt für den Lauf am 03.01. nur wegen F0. K3 trifft den Code nur für `beschreibung = ''`; die 22 Eventim-Zeilen haben NULL (Befund 1).
- E1 erkennt Atlantis über Regel (a), solange nur die zwei Rausgegangen-Adressen da sind. Im heutigen Bestand liefert (a) einen Treffer (NachtYard), (b) 50 Gruppen (Befund 3). Besseres Signal: (a) ohne (b).
- E2: Annehmen scheitert an der unbekannten Art; Cache und IndexNow fehlen im Plan; der Dubletten-Schlüssel braucht Titel und Ort (Befund 4). Nach dem ersten Ergänzen endet E1 (Befund 5).
- E3: bestehende Eventim-Zeilen behalten Quelle und Link gegenüber Rausgegangen; Ticketmaster wechselt danach nicht mehr auf Rang 2 (Befund 6).
- E4: mit Stückbildung über `_seiten_pfad` bleibt Atlantis außen vor (Befund 2). Ohne die Ausnahme kann ein Text einer Führung auf andere Ausstellungen derselben Reihe gehen.
- E5/E6: Rausgegangen sperrt `*`. Eventim antwortet dem Projekt-Client nicht; `robots_erlaubt` würde den Abruf trotzdem versuchen. `eventim.de` in `GESPERRT` hält die Projektregel ein, keine Seite abzurufen, die nicht antwortet. Ein Feed bleibt F1.

freigabefähig: nein
