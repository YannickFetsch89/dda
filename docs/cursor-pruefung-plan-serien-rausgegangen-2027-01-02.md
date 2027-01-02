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

## Nachprüfung Fassung 2

Geprüft am 02.01.2027 auf `claude/fork-serien-4c87b8`, Commit `7a6f92dd`, gegen Fassung 2 von `docs/plan-serien-rausgegangen-2027-01-02.md` und die sieben Befunde oben. Kein Code geändert, nichts in die Datenbank geschrieben. Live-DB lesend mit dem Anon-Schlüssel. `scraper_laeufe` und abgelehnte Events liefert der Anon-Schlüssel nicht; die Lauf-Probe nutzt deshalb den Kalender alle 3 Tage vom 01.11.2026 und nur sichtbare Zeilen.

**Ergebnis:** Befunde 1, 2, 3, 5, 6 und 7 trägt Abschnitt 9. Befund 4 bleibt in einem Punkt offen. Zwei neue Befunde, davon einer mittel. freigabefähig: nein.

### Die sieben Befunde

**1 ist geschlossen.** Lesend: 24 Atlantis-Zeilen, 22 Eventim und 2 Rausgegangen, alle `beschreibung = ''`, keine NULL. `unterkategorie` steht bei allen 24 in `redaktion_felder`, Kategorie `family`, 18 × `ausfluege`, 6 × `kindertheater`, F0 unverändert. Die Kategorisierung lädt `status = 'neu'` und `beschreibung IS NULL` (`pipeline/categorizer.py:249–250`); die offene Liste ab heute ist leer. Die KI schreibt nur `''` (`:144`). `nachtragen` lädt nur `unterkategorie` NULL (`pipeline/unterkategorien.py:166`); die 24 Zeilen haben eine Unterkategorie. `vereinheitlichen` zählt geschützte Zeilen mit und ändert sie nicht (`:280–281`). `kategorie` steht nicht in `redaktion_felder`; das trägt, solange `beschreibung` nicht wieder NULL wird. Kein Lauf-Schritt setzt `beschreibung` auf NULL. `bekanntheit` und `nachtragen` lesen NULL und `''` gleich (`pipeline/bekanntheit.py:71`, `pipeline/unterkategorien.py:82`). Die Website macht aus beidem `null` (`web/lib/daten.ts:57–60`). Rausgegangen liefert `beschreibung: None` (`scraper/tier1/rausgegangen.py:297`); die Anreicherung füllt `''` damit nicht.

**2 ist geschlossen, mit der Reihenfolge aus F2.** E4 gilt nur für eine angenommene Serie, deren Vorlage zur Reihe gehört. Rausgegangen und `GESPERRT` zählen nicht als lesbare Seite. Ohne `eventim.de` in `GESPERRT` wären die 22 Eventim-Adressen 22 Stücke, und Atlantis bliebe trotz Bestätigung außen vor. Schritt 1 legt E5 vor E4.

**3 ist geschlossen.** Regel (b) ist gestrichen. Die Nummernlücke mit `fehlend ≥ 3` trifft in der Probe dieselben drei Fälle wie die Tabelle in 4.E1.

**4 ist teilweise geschlossen.** Dubletten mit Titel, Ort, Datum und Uhrzeit, `eventsVerwerfen` und das IndexNow-Fenster stehen in E2. Der Zweig `serie` in `admin_vorschlag_annehmen` steht in E1a. `vorschlagFolgen` ist nicht geschlossen, siehe Befund 8.

**5 ist geschlossen.** „Fehlend“ zieht andere Quellen ab. Am 02.01. hat Atlantis die Lücken 1–17 und 22 andere Datum-Uhrzeit-Paare, `fehlend = −5`. Offene Vorschläge bleiben und werden je Lauf neu geschrieben. Der Schlüssel trägt den Monat, dazu die 120-Tage-Sperre.

**6 ist geschlossen.** E3 beschreibt den Quellenwechsel richtig: nur strikt besserer Rang (`database/client.py:333–341`). Nach Rang 2 löst Ticketmaster Eventim nicht mehr ab, ein Haus weiter, Rausgegangen nicht. F3 holt die Bestätigung.

**7 ist geschlossen.** Keine neue Warnregel. Logzeile und Cockpit-Zeile aus offenen Vorschlägen `serie`.

### K3/F0b und der Lauf

F0b schützt die 24 Zeilen vor der Auswahl der Kategorisierung und vor `vereinheitlichen`. `nachtragen` fasst sie nicht an, weil die Unterkategorie schon steht. Weitere Schritte unterscheiden NULL und `''` bei der Beschreibung nicht als Auswahlmerkmal, außer der Kategorisierung.

### E1 Nummernlücke

Die Rechnung trägt für Atlantis: Stamm `…/atlantis-die-artistik-wasserwelt`, kommende Zahlen 0 und 18, bekannte Zahlen nur 0 und 18, Lücken 1–17. Nach Abzug der 22 Eventim-Termine `fehlend = −5`.

Probe, Läufe alle 3 Tage vom 01.11.2026 bis 31.12.2026 (der 02.01.2027 liegt nicht auf diesem Raster), Sichtbarkeit über `erstellt_am` in Europe/Berlin. Am 02.01. selbst liefert die Regel keinen Vorschlag:

| Regel | Vorschläge | Fälle |
|---|---|---|
| (a) Fassung 1 | 21 | dieselben 21 Gruppen wie in der Planprobe, darunter Flohmarkt, Ghorban, NachtYard |
| Nummernlücke `≥ 3` | 3 | Nachklang ab 10.12. (Zahlen 19 und 36), Weihnachtscircus ab 19.12. (130 und 144), Atlantis ab 31.12. (0 und 18) |
| Nummernlücke `≥ 1` | 9 | dieselben neun wie in der Plantabelle |

Rausgegangen hängt die Zahl an den Stamm (`…-0/`, `…-18/`). 6 von 3.487 sichtbaren Rausgegangen-Zeilen haben keine Zahl am Ende, dieselbe Sechs wie im Plan; die Gesamtzahl ist höher als die 3.112 im Plan, die Sechs bleibt. 820 Stämme beginnen nicht bei 0; die Regel nimmt kleinste und größte kommende Zahl, das trägt. 26 Stämme haben dieselbe Zahl an mehr als einem Termin, oft weil der Stamm wiederverwendet wird. Die Lücke zählt Zahlen, nicht Termine; eine doppelte Zahl verdeckt höchstens eine Lücke.

Übersehen: eine Show mit nur einer kommenden nummerierten Adresse. Heute haben 32 Gruppen mit einer kommenden Zahl im Stamm mindestens drei fehlende Zahlen über den ganzen Stamm; die Regel verlangt zwei kommende Zahlen und nimmt nur Lücken dazwischen. Das ist die genannte Grenze. `≥ 3` lässt das Family-Angebot des Weihnachtscircus mit `fehlend = 2` aus; F4 hält die Schwelle.

Bei `≥ 3` kommt Nachklang mit, wie der Plan selbst nennt; die Redaktion entscheidet. Mehrere Stämme in einer Gruppe geben keinen Vorschlag.

Schlüssel mit Monat und 120-Tage-Sperre: ein Dezember–Januar-Gastspiel bekommt einen Schlüssel und innerhalb von 120 Tagen keinen zweiten. Ein Gastspiel im nächsten Jahr liegt außerhalb der Sperre. „Erledigt“ bei noch fehlenden Tagen sperrt 120 Tage; das ist die Entscheidung der Redaktion.

### Neue Befunde

### Mittel

**8. `vorschlagFolgen` für `serie` darf nicht `null` liefern.** E1a sagt, `vorschlagFolgen` gebe für `serie` nichts zurück. Heute liefert die Funktion für jede unbekannte Art `null` (`web/lib/admin/seiten-verwerfen.ts:110–111`). `vorschlaegeVerwerfen` wertet `null` als Notfall und verwirft die Sammel-Tags `events` und `orte` sofort (`:119–123`). Die Route ruft das nach jedem Annehmen (`web/app/api/admin/vorschlaege/[id]/route.ts:19–21`). „Erledigt“ würde dann alle gespeicherten Event- und Ortsseiten kalt machen, obwohl keine Zeile sich ändert. Der Zweig braucht `serie` mit leeren ID-Listen, nicht `null`. Der Test erwartet `null` nur für eine unbekannte Art (`web/tests/admin-seiten-verwerfen.test.ts:111`).

### Niedrig

**9. `?art=serie` kommt an der API nicht an.** Die Liste setzt `art` nur im Seitenzustand (`web/app/admin/vorschlaege/liste.tsx:93`, `:101`). Die API filtert nur die fünf bekannten Arten (`web/app/api/admin/vorschlaege/route.ts:5`, `:16`). E1a nennt das Lesen der Adresse auf der Seite. Ohne `serie` in `VORSCHLAG_ARTEN` und in der API-Menge `ARTEN` zeigt `/admin/vorschlaege?art=serie` weiter alle offenen Vorschläge. Die Cockpit-Zeile selbst kann die offenen `serie` zählen (`web/lib/admin/cockpit.ts:120`). Sammel-Annehmen bleibt aus, solange `serie` nicht in `SAMMEL_ARTEN` steht (`web/lib/admin/vorschlaege.ts:15`).

### E1a, E2, E3, E4, E5

**E1a.** Ein Zweig `serie`, der nur `admin_protokoll` schreibt und den Status setzt, reicht. Die Funktion endet heute bei unbekannter Art mit `admin_vorschlag_art_unbekannt` (`database/admin_vorschlaege_orte_2026-11-23.sql:136–137`). Die Tabellenprüfung lässt `serie` zu. Knopf „Erledigt“ und kein Sammel-Annehmen passen, sobald die Liste die Art kennt. Zu `vorschlagFolgen` und `?art=` siehe Befunde 8 und 9. Der Atlantis-Eintrag mit Status `angenommen` macht die Reihe für E4 zur bestätigten Serie. `reihe_id` ist heute noch leer; `reihen_zuordnen` läuft in Schritt 2a (`main.py:355–358`), E4 danach.

**E2.** Die Dubletten-Regel gleicht Schritt 1: gleicher Titel, Ort, Datum und gleiche oder fehlende Uhrzeit (`database/client.py:917–942`). 23505 als „übersprungen“ passt zum eindeutigen Schlüssel. `beschreibung = ''` und `redaktion_felder` mit Kategorie und Unterkategorie schließen dieselbe Lücke wie F0b. Slugs wie bei den Meldungen, `idx_events_slug` ist eindeutig (`database/schema.sql:79`). `eventsVerwerfen` mit den neuen IDs und der Vorlage entspricht der Melde-Freigabe. `vorlage:<id>` als zweiter Schlüssel neben dem Erkennungs-Schlüssel ist eindeutig.

IndexNow: `beendet_am` setzt `abschliessen` (`pipeline/lauf_report.py:213–220`). Das Fenster ab Ende des vorigen Laufs nimmt Admin-Termine zwischen zwei Läufen mit. Termine des vorigen Laufs liegen vor dessen `beendet_am` und kommen nicht doppelt, weil der vorige Lauf sie ab seinem Start schon gemeldet hat. Fehlt `beendet_am`, bleibt das heutige Fenster. Eine Lücke bleibt für eine Zeile, die nach IndexNow und vor `beendet_am` entsteht; Schritt 3e danach legt keine Events an.

**E3.** Die Folgen stimmen. Fern-Beschreibungen ab Tag 61 nehmen Rang bis 2 (`pipeline/beschreibung_quellen.py:936`). Die 22 Atlantis-Zeilen liegen im Januar. Spätere Eventim-Zeilen ab Tag 61 kämen in diese Schlange; mit E5 gelten sie sofort als gesucht.

**E4.** Ohne angenommene Serie wandert kein Text, auch nicht bei „Öffentliche Führung“. Die Zusatzsperre zählt nur lesbare Seiten. Die Empfängerliste trifft Rausgegangen, gesperrte Domains und Zeilen ohne `quelle_url`; Eventim-Zeilen haben eine URL und brauchen E5. Spender brauchen Text, `beschreibung_quelle` und kein `beschreibung_vorjahr`. Verschiedene Spender-Texte: keiner wandert. `reihe_id` setzt `reihen_zuordnen` nur, wo sie fehlt (`pipeline/reihen_zuordnen.py:170–181`). Eine falsche Vorlage in einer anderen Reihe würde deren Termine füllen; die Bestätigung hängt an der Vorlage. Heute hat keine Atlantis-Zeile `beschreibung_quelle`; ohne Spender kopiert E4 nichts.

**E5.** `GESPERRT` auf diesem Branch enthält `eventim.de` nicht (`pipeline/beschreibung_quellen.py:54–57`). Der Plan lässt die Zeile bei fork-scraper und ändert `pipeline/beschreibung_quellen.py` in diesem Vorhaben nicht. E4 liest `GESPERRT` nur.

### Antworten auf die Nachprüffragen

- Abschnitt 9 trägt die Befunde 1, 2, 3, 5, 6 und 7. Befund 4 trägt bei Dubletten, Cache und IndexNow; `vorschlagFolgen` nicht (Befund 8).
- F0b schützt die 24 Zeilen vor Kategorisierung und `vereinheitlichen`. `nachtragen` greift nicht, weil die Unterkategorie steht.
- Die Nummernlücke trifft Atlantis, Weihnachtscircus und Nachklang. Die Probe liefert 3, 9 und 21 wie die Plantabelle. Zahlen gelten je Stamm, mit den genannten Grenzen.
- Der Zweig `serie` ohne Event-Änderung reicht. `vorschlagFolgen` muss leere Folgen liefern, nicht `null`. `?art=serie` braucht Seite und API.
- E2 gleicht Schritt 1. Das IndexNow-Fenster ab `beendet_am` schließt die Lücke zwischen den Läufen, ohne die Lauftermine doppelt zu melden.
- E3 ist richtig beschrieben. E4 wandert nur in bestätigten Serien mit höchstens einem lesbaren Stück. E5 bleibt die Abstimmung mit fork-scraper.

freigabefähig: nein

## Nachprüfung Fassung 3

Geprüft am 02.01.2027 auf `claude/fork-serien-4c87b8`, Commit `c02998b2`, gegen Fassung 3 von `docs/plan-serien-rausgegangen-2027-01-02.md` und den Nachtrag „Nachprüfung Fassung 2“. Kein Code geändert, nichts in die Datenbank geschrieben. Live-DB lesend mit dem Anon-Schlüssel. Abgelehnte Events liefert der Anon-Schlüssel nicht; die Lauf-Probe nutzt deshalb den Kalender alle 3 Tage vom 01.11.2026 und nur sichtbare Zeilen, `erstellt_am` in Europe/Berlin. „Kommend“ einmal als `datum ≥ Laufdatum` und einmal als `laeuft_noch`; beide Wege liefern dieselben Treffer.

**Ergebnis:** Abschnitt 9b trägt die Befunde 4 (Rest), 8 und 9. Die Probe zu F4 trifft die fünf genannten Fälle. Ein Befund niedrig zur Zahlenangabe beim Family-Angebot. Was die Nachprüfung von Fassung 2 als getragen gemeldet hat, bleibt stehen. freigabefähig: ja.

### Befund 4 (Rest) und 8: `vorschlagFolgen`

Heute liefert `vorschlagFolgen` für jede unbekannte Art `null` (`web/lib/admin/seiten-verwerfen.ts:110–111`). `vorschlaegeVerwerfen` wertet jedes `null` als Notfall und verwirft die Sammel-Tags `events` und `orte` sofort (`:119–123`). Die Route ruft das nach jedem Annehmen (`web/app/api/admin/vorschlaege/[id]/route.ts:19–21`).

E1a setzt für `serie` den eigenen Fall mit leeren Folgen `{ events: [], orte: [], orteListe: false, bild: null }` und den Test: `serie` liefert leere Folgen, eine unbekannte Art weiter `null`. Leere Folgen sind kein `null`. `vorschlaegeVerwerfen` ruft dann `eventsVerwerfen([])`: keine Einzel-Tags, Sammel-Tag `events` nur mit `'max'` (`web/lib/admin/seiten-verwerfen.ts:34–42`, `:126`). `orteListe` ist falsch und die Ortsliste leer, `orteVerwerfen` bleibt aus (`:127–128`). Der Notfall mit `{ expire: 0 }` bleibt aus. „Erledigt“ ändert keine Events; die Abnahme „ohne gespeicherte Seiten zu verwerfen“ trifft diesen Weg.

`null` bleibt für unbekannte Arten über den `default`-Zweig. Dieselbe Funktion liefert `null` weiter für bekannte Arten ohne die Pflicht-IDs (`:89–108`); der bestehende Test hält das fest (`web/tests/admin-seiten-verwerfen.test.ts:111–119`). E1a und der genannte Test ändern diese Fälle nicht. Die kürzere Zeile in 9b („`null` bleibt nur für unbekannte Arten“) lässt die Pflicht-IDs unerwähnt; maßgeblich bleibt E1a.

### Befund 9: `?art=serie`

Heute setzt die Liste `art` nur im Zustand (`web/app/admin/vorschlaege/liste.tsx:93`). `laden` hängt `?art=` nur an, wenn der Zustand gesetzt ist (`:101`). Die API filtert nur die fünf bekannten Arten (`web/app/api/admin/vorschlaege/route.ts:5`, `:16`); ein unbekanntes `art` lässt den Filter weg und liefert alle offenen Vorschläge.

E1a nimmt `serie` in `VORSCHLAG_ARTEN` (Text „Serien“, Marke „Serie“) und in die Menge `ARTEN` der API. Die Liste übernimmt `art` beim Laden aus der Adresse, wenn es eine bekannte Art ist. Dann setzt `/admin/vorschlaege?art=serie` den Chip, `laden` fragt `?art=serie`, und die API filtert `art = serie`. Die drei Stellen zusammen reichen für die Cockpit-Zeile.

`VORSCHLAG_ARTEN` speist in der Liste die Chips und die Marken (`liste.tsx:19–20`, `:153`, `:176`). Ein neuer Eintrag bringt Chip „Serien“ und Marke „Serie“; das ist gewollt. `SAMMEL_ARTEN` bleibt `ortsname`, `ort_id`, `adresse` (`web/lib/admin/vorschlaege.ts:15`). Die Sammel-Knöpfe erscheinen nur bei diesen Arten (`liste.tsx:143`). Die Sammel-Route weist jede andere Art ab (`web/app/api/admin/vorschlaege/sammel/route.ts:20`). `serie` bleibt Einzelentscheidung. Die API-Menge `ARTEN` ist eine eigene Liste, kein Import von `VORSCHLAG_ARTEN`; E1a nennt beide. Der Test `web/tests/admin-vorschlaege-orte.test.ts:7` erwartet heute genau die fünf Werte; Schritt 2 sieht vitest vor. Die Unterzeile der Liste (`liste.tsx:149`) und `ANNEHMEN_TEXT` (`:21–27`) lesen `VORSCHLAG_ARTEN` nicht; E1a setzt Knopf „Erledigt“ und die Ansicht mit Titel, Ort, Terminen, „fehlend“ und Link. Weitere Leser von `VORSCHLAG_ARTEN` gibt es nicht. Die Cockpit-Zeile „Offene Vorschläge“ zählt weiter alle Arten (`web/lib/admin/cockpit.ts:120`).

### F4: Probe `fehlend ≥ 2`

Lesend: 13.518 sichtbare Events, 3.487 Rausgegangen-Zeilen, 6 ohne Zahl am Ende, dieselbe Sechs wie in der Nachprüfung von Fassung 2.

| Regel | Vorschläge | Fälle |
|---|---|---|
| Nummernlücke `≥ 3` | 3 | Nachklang ab 10.12., Weihnachtscircus ab 19.12., Atlantis ab 31.12. |
| Nummernlücke `≥ 2` | 5 | dieselben drei, dazu Trödel- und Antikmarkt Aachener Platz ab 07.12. (`fehlend = 2`, kommende Zahlen 197 und 200) und Family & Friends ab 22.12. (`fehlend = 2`) |
| Nummernlücke `≥ 1` | 9 | dieselben neun wie in der Plantabelle |

Am 02.01. selbst liefert die Regel keinen Vorschlag. Atlantis hat die Lücken 1–17 und 22 andere Datum-Uhrzeit-Paare, `fehlend = −5`.

Gegenüber `≥ 3` kommen genau die zwei Fälle dazu, die 4.E1 nennt. Das Family-Angebot ist eine echte Lücke: Zahl 2 fehlt im Stamm bis heute. Der Trödelmarkt ist der genannte regelmäßige Markt; zwischen 197 und 200 fehlten am 07.12. die Zahlen 198 und 199, 198 kam am 17.12. Weitere Fehlalarme hat `≥ 2` nicht. Nachklang bleibt der Fall, den schon `≥ 3` hatte; die Redaktion entscheidet.

### F2 und Schritt 4

F2: Schritt 1 (E5 + E3) zuerst, dann E1/E1a, dann E2, dann E4; E4 geht erst live, wenn E5 live ist; E3 nur mit E5. E3 wiederholt „nur zusammen mit E5“ und Schritt 1 gemeinsam. Schritt 1 ist E5 + E3. Schritt 4 ist E4, erst nach E5 live. Abschnitt 9b wiederholt denselben Satz. E4 nennt E5 in der Empfängerliste („nach E5 auch Eventim“). Die Reihenfolge ist in F2 und in der Schritttabelle dieselbe.

### Was Fassung 2 getragen hat

**1, F0b.** Lesend: 24 Atlantis-Zeilen, 22 Eventim und 2 Rausgegangen, alle mit Text und `beschreibung_quelle`, eine Reihe, `redaktion_felder` = `{unterkategorie}`, 18 × `ausfluege`, 6 × `kindertheater`. Der Schutz aus F0b steht. Der Nachtrag in K4 beschreibt denselben Stand.

**2, E4.** Weiter nur bestätigte Serien, höchstens ein lesbares Stück. Die Abhängigkeit von E5 steht jetzt in F2 und Schritt 4.

**3, E1.** Regel (b) bleibt gestrichen. Die Nummernlücke ist dieselbe Rechnung; nur die Schwelle ist 2 statt 3, nach F4.

**5.** „Fehlend“ zieht andere Quellen ab. Schlüssel mit Monat und 120-Tage-Sperre unverändert. Offene Vorschläge bleiben und werden je Lauf neu geschrieben.

**6, E3.** Rang 2 unverändert, F3 bestätigt.

**7.** Weiter Logzeile und Cockpit-Zeile, keine W8.

**E1a, E2, E5.** E1a ergänzt die Fälle aus 8 und 9. E2 unverändert. `GESPERRT` auf diesem Branch enthält `eventim.de` weiter nicht (`pipeline/beschreibung_quellen.py:54–57`); E5 bleibt die Abstimmung mit fork-scraper.

### Befunde

### Niedrig

**10. Die Zahlenangabe zum Family-Angebot trifft den heutigen Bestand, nicht den Lauf am 22.12.** 4.E1 schreibt „Zahlen 0, 1, 3, 4; die 2 fehlt“. Am 22.12. waren die kommenden Zahlen 1 und 4; Zahl 0 lag am 17.12. schon zurück, Zahl 3 entstand erst am 25.12. Bekannt waren 0, 1 und 4, die Lücken 2 und 3, `fehlend = 2`. Heute fehlt im Stamm nur noch die 2. Der Treffer ab 22.12. und die Schwelle 2 bleiben richtig.

### Antworten auf die Nachprüffragen

- Der Fall `serie` mit leeren Folgen reicht: „Erledigt“ löst den Notfall nicht aus und macht keine Seite mit `{ expire: 0 }` kalt. `null` bleibt für unbekannte Arten und für bekannte Arten ohne Pflicht-IDs.
- `serie` in `VORSCHLAG_ARTEN` und in API-`ARTEN`, dazu `art` aus der Adresse, reichen für `/admin/vorschlaege?art=serie`. Chips und Marken bekommen den Eintrag „Serien“/„Serie“. Sammel-Knöpfe bleiben an `SAMMEL_ARTEN` gebunden.
- Die Probe zu `≥ 2` liefert die fünf genannten Fälle. Zusätzliche Fehlalarme gegenüber `≥ 3` gibt es außer dem Trödelmarkt nicht. Die Zahlenklammer zum Family-Angebot beschreibt den heutigen Bestand (Befund 10).
- E5 vor E4 und E3 nur mit E5 stehen in F2, in E3 und in der Schritttabelle gleich.
- Befunde 1, 2, 3, 5, 6, 7 sowie E1a, E2, E3, E4 und E5 sind durch Fassung 3 nicht gekippt.

freigabefähig: ja
