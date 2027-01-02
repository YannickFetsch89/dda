# Plan: Mehrtägige Gastspiele, die nur Rausgegangen kennt (02.01.2027)

Status: **Fassung 3, Cursor „freigabefähig: ja“, vom Auftraggeber freigegeben am 02.01.2027.** Gebaut wird Schritt für Schritt. Bereich Scraper (Plan angelegt in fork-scraper,
Fassungen 2 und 3 in der Sitzung fork-serien, Branch `claude/fork-serien-4c87b8`). Nichts davon ist gebaut.
Fassung 1 und Fassung 2 bekamen von Cursor „freigabefähig: nein“
(`docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md`). Was sich geändert hat, steht je Befund in
Abschnitt 9 (Fassung 2) und 9b (Fassung 3).

## 1. Anlass

„ATLANTIS – Die Artistik-Wasserwelt“ gastiert vom 14. bis 31.01.2027 auf dem Simon-Gatzweiler-Platz. Laut Eventim gibt
es 24 Vorstellungen: 18 reguläre und 6 Familienshows. Bei uns standen nur 2 Termine, beide am 14.01. (16:00 und 19:30),
beide aus Rausgegangen (Kacheln vom 20.12. und 31.12.). Der Auftraggeber möchte eine dauerhafte Lösung für solche Fälle.

DDD Main hat am 02.01. die 22 fehlenden Vorstellungen von Hand angelegt, Skript `atl_anlegen.py` in seinem Scratchpad:
- Titel, Ort, Adresse, Bild und Stadtteil wie die Rausgegangen-Zeilen;
- `quelle_name` „Eventim“, `quelle_url` = `ticket_url` = die Eventim-Seite der Vorstellung;
- Preis, Kategorie `family`, Unterkategorie; keine Beschreibung (`beschreibung` NULL, siehe K3).

## 2. Ursache

- **Rausgegangen:** Die robots.txt erlaubt nur die Startseite (`scraper/tier1/rausgegangen.py`, Entscheidung C4 im
  Clubs-Plan). Jede Kachel ist ein Termin, und die Startseite zeigt von einer Show meist nur den nächsten. Die übrigen
  Termine sehen wir nie. Das steht schon im Modulkopf („Spätere Termine fehlen dadurch teils“).
- **Eventim:** Eventim ist keine Quelle. Die Seiten antworten einfachen Abrufen nicht: Serienseite und robots.txt
  liefern nach 25 s nichts (geprüft am 02.01. von hier, von DDD Main mit WebFetch und von Cursor mit dem Projekt-Client).
- **Ticketmaster:** Die Show steht dort nicht.
- **Nummern in den Adressen:** Rausgegangen vergibt je Termin eine eigene Adresse aus einem festen Stamm und einer
  laufenden Zahl (`…/events/atlantis-die-artistik-wasserwelt-0/`, `…-18/`). Die Zahl verrät, dass es zu diesem Stamm
  auch die Nummern 1 bis 17 gibt. Diese Termine kennen wir nicht. Das nutzt E1.

## 3. Prüfung der Korrektur von DDD Main (nächster Lauf)

Live-DB am 02.01. lesend geprüft (anon): 24 Zeilen, 2 aus Rausgegangen, 22 aus Eventim.

- **K1 – Dubletten: in Ordnung.** Eine spätere Rausgegangen-Kachel mit gleichem Titel, Datum, Ort und gleicher
  Uhrzeit landet auf der Eventim-Zeile. Rausgegangen hat Rang 5. Für „Eventim“ gilt als unbekannter gespeicherter Name
  Rang 3 (`pipeline/quellen_rang.py`). Rausgegangen füllt also nur leere Felder; Preis, Quelle und Link bleiben
  (`database/client.py`, `_anreicherungs_update_bauen`).
- **K2 – Reihe: in Ordnung.** `reihen_zuordnen` legt gleiche Titel am gleichen Ort an mindestens zwei Tagen zu einer
  Reihe zusammen. Alle 24 Termine landen mit dem nächsten Lauf in einer Reihe (heute ist `reihe_id` noch leer).
- **K3 – Kategorie: in Fassung 1 falsch, korrigiert.**
  - *Fassung 1 sagte:* Die Zeilen haben `beschreibung = ''`, also wählt die Kategorisierung sie nicht. Das stimmte
    nicht. Die 22 Eventim-Zeilen hatten `beschreibung` NULL. Nur die zwei Rausgegangen-Zeilen hatten `''`. Die frühere
    Leseprüfung hatte NULL mit `or ''` verdeckt (Cursor Befund 1).
  - *Folge ohne Abhilfe im Lauf am 03.01.:* `pipeline/categorizer.py` wählt `status = 'neu'` und `beschreibung IS NULL`.
    Die KI hätte die Kategorie `family` ändern können; eine Beschreibung schreibt sie nur als `''`.
  - *Zweite Lücke, unabhängig von der Beschreibung:* `vereinheitlichen` (`pipeline/unterkategorien.py`) setzt gleiche
    Titel am gleichen Ort und in gleicher Kategorie auf die Mehrheit. Es stand 18 × `ausfluege` gegen 6 × `kindertheater`.
    Damit wären die sechs Familienshows zu `ausfluege` geworden, die Rausgegangen-Zeile vom 14.01. eingeschlossen.
    `beschreibung = ''` allein hätte das nicht verhindert.
  - *Abhilfe F0b, am 02.01. ausgeführt:* `database/atlantis_schutz_2027-01-02.sql` setzt `beschreibung = ''` für die
    22 Eventim-Zeilen. Außerdem nimmt es `unterkategorie` in `redaktion_felder` aller 24 Termine auf: Geschützte Zeilen
    zählen bei der Mehrheit mit, werden aber nicht geändert. Der Auftraggeber hat es im SQL-Editor ausgeführt, alle
    5 Kontrollzeilen „ok“. Lesend nachgeprüft: 24 × `''`, 24 × `['unterkategorie']`, 18/6 unverändert, F0 bleibt.
  - *Für neue Zeilen:* E2 schreibt `beschreibung = ''` und schützt Kategorie und Unterkategorie (siehe dort).
- **K4 – Beschreibung: hier gibt es ein Problem.**
  - Die Veranstalter-Texte (`veranstalter_nachziehen`) nehmen die 22 Eventim-Zeilen auf.
  - Jede Eventim-Adresse trägt ihre eigene Nummer. Daraus werden 22 einzelne Stücke statt einem.
  - Eventim antwortet nicht. Jedes Stück wartet deshalb etwa 32 s und bleibt ohne Text offen.
  - Das wiederholt sich in jedem Lauf bis zum 31.01.: etwa 12 Minuten je Lauf aus dem 60-Minuten-Budget. Weil die
    frühesten Stücke zuerst kommen, fehlen die 12 Minuten den übrigen Häusern.
  - Sofortmaßnahme F0 (erledigt): `beschreibung_gesucht_am` für die 22 Zeilen gesetzt, der Lauf überspringt sie.
  - *Nachtrag 02.01., Highlights-Sitzung über DDD Main:* Alle 24 Termine tragen jetzt denselben geprüften Text
    (`umschreiben()`, Quellen mvp.de und Eventim-Text). `beschreibung_quelle` und `beschreibung_gesucht_am` sind
    gesetzt; `reihen_zuordnen` hat die Reihe `atlantis-die-artistik-wasserwelt-simon-gatzweiler-platz` angelegt.
    Lesend geprüft: 24 Zeilen, ein Text, eine Reihe; `redaktion_felder` = `{unterkategorie}` und 18/6 blieben. Für
    Atlantis braucht es E4 damit nicht mehr. Der Bestandseintrag in E1a bleibt nur, damit die Serie als bestätigt gilt.

## 4. Entscheidungen

- **E1 – Serien erkennen: Nummernlücke in den Rausgegangen-Adressen (automatisch, im Lauf, nur lesend).**
  - *Gruppe:* `reihen_schluessel` aus Titel und Ort (`pipeline/reihen_zuordnen.py`), wie die Reihen.
  - *Adress-Stamm:* die Rausgegangen-Adresse ohne die Zahl am Ende (`…/events/atlantis-die-artistik-wasserwelt`). Die
    Gruppe braucht mindestens zwei kommende Rausgegangen-Termine mit Zahl, alle mit demselben Stamm. Bei mehreren
    Stämmen in einer Gruppe gibt es keinen Vorschlag.
  - *Lücken:* die Zahlen zwischen der kleinsten und der größten Zahl der kommenden Rausgegangen-Termine, die im
    Bestand bei keiner Rausgegangen-Zeile mit diesem Stamm vorkommen. Vergangene und abgelehnte Zeilen zählen dabei als
    bekannt, auch Zeilen in anderen Gruppen (z. B. ein anderer Ort desselben Hauses).
  - *Fehlend:* Lücken minus kommende Termine der Gruppe aus anderen Quellen (verschiedene Datum-Uhrzeit-Paare).
    Damit zählen Termine, die die Redaktion oder eine andere Quelle schon ergänzt hat (Befund 5).
  - *Vorschlag ab `fehlend ≥ 2`* (Auftraggeber 02.01., F4; Fassung 2 hatte 3). Konstante `SERIE_FEHLEND_AB = 2`.
    Die Regel verlangt nicht mehr, dass alle kommenden Termine aus Rausgegangen stammen.
    Regel (b) aus Fassung 1 (`ist_wiederkehrend`) entfällt ersatzlos (Befund 3).
  - *Probe gegen den Bestand, lesend am 02.01.:* Für die Probe liefen die Läufe alle 3 Tage vom 01.11.2026 bis
    02.01.2027 nach, mit `erstellt_am` als Sichtbarkeit.

    | Regel | Vorschläge in 2 Monaten | davon Gastspiele mit fehlenden Tagen |
    |---|---|---|
    | (a) aus Fassung 1: zwei verschiedene Adressen, alles Rausgegangen | 21 | 3 (Weihnachtscircus, dessen Family-Angebot, Atlantis) |
    | (b) aus Fassung 1, nur am 02.01. gezählt (Cursor) | 50 | 0 |
    | Nummernlücke, fehlend ≥ 3 (Fassung 2) | 3 | 2 (+1) |
    | **Nummernlücke, fehlend ≥ 2 (gewählt)** | **5** | **3 (+2)** |
    | Nummernlücke, fehlend ≥ 1 | 9 | 3 |

    Treffer bei ≥ 2:
    - Weihnachtscircus Düsseldorf: ab 19.12., 13 fehlend; im Bestand standen nur 11 Termine aus Rausgegangen.
    - Weihnachtscircus Düsseldorf Family & Friends Angebot: ab 22.12., 2 fehlend (am 22.12. kommende Zahlen 1 und 4, Lücken 2 und 3; heute kennt der
      Bestand 0, 1, 3 und 4).
      Diesen Fall hätte ≥ 3 übersehen.
    - Atlantis: ab 31.12., 17 fehlend.
    - „Nachklang – eine Stunde Theater der Klänge“ (Resonanzraum): ab 10.12., 14 fehlend. Eine Wochenreihe, deren übrige
      Termine Rausgegangen kennt und wir nicht. Ein echter Fall, aber kein Gastspiel; die Redaktion entscheidet.
    - Trödel- und Antikmarkt Aachener Platz: ab 07.12., 2 fehlend. Ein regelmäßiger Markt mit zwei Terminen, die wir
      nicht kennen; die Redaktion entscheidet.

    Cursor hat die Probe nachgestellt (Nachprüfung Fassung 2) und dieselben Fälle gefunden (3 bei ≥ 3, 9 bei ≥ 1).

    Am 02.01.: NachtYard 0 fehlend; Atlantis −5, also vollständig, weil die Eventim-Zeilen zählen.
  - *Grenzen:* Eine Show mit nur einer sichtbaren Rausgegangen-Adresse fällt durch. Bei Tourneen kann der Stamm
    Termine anderer Städte zählen; die Redaktion lehnt dann ab. 6 von 3.112 Rausgegangen-Zeilen haben keine Zahl.
  - *Ausgabe:* ein Vorschlag der neuen Art `serie` in `admin_vorschlaege` mit `vorschlag` =
    `{reihe, titel, ort, stamm, termine: [datum uhrzeit adresse], fehlend, luecken, andere, vorlage: <event-id>}`.
    `vorlage` ist der früheste kommende Rausgegangen-Termin.
  - *Schlüssel (Befund 5, Wiederkehr):* `<reihen_schluessel>|<JJJJ-MM des ersten Vorschlags>`. Gibt es zum selben
    `reihen_schluessel` einen Vorschlag `serie` (gleich welcher Status), der jünger als 120 Tage ist, entsteht kein
    neuer. Ein Gastspiel im nächsten Jahr bekommt so einen neuen Vorschlag; ein Dezember–Januar-Gastspiel nur einen.
  - *Offene Vorschläge bleiben aktuell (Befund 5):* Für offene Vorschläge `serie` schreibt jeder Lauf `termine`,
    `fehlend`, `luecken` und `andere` neu, wie `ortsname_schreiben` in `pipeline/vorschlaege.py`. Der Vorschlag bleibt
    offen, bis die Redaktion ihn schließt, auch wenn noch Tage fehlen oder schon alle da sind. Die Liste zeigt dann
    „noch etwa N Termine fehlen“ oder „vollständig“.
  - *Die Erkennung legt selbst keine Termine an.*
- **E1a – Annehmen, Lauf-Report, Cockpit (Befunde 4 und 7).**
  - *Annehmen heißt „erledigt, ist eine Serie“:* Neuer Zweig `serie` in `admin_vorschlag_annehmen`, SQL
    `database/serien_vorschlag_2027-01-xx.sql`, wiederholbar, mit Kontrollblock. Der Zweig ändert keine Events. Er
    schreibt `admin_protokoll` (Aktion `vorschlag_serie`) und setzt den Status. Knopftext „Erledigt“, nicht in
    `SAMMEL_ARTEN`. Die Art-Prüfung der Tabelle (`^[a-z_]{2,40}$`) lässt `serie` schon zu.
  - *Ansicht:* Die Vorschlagsliste zeigt Titel, Ort, bekannte Termine, „fehlend“ und einen Link „Termine ergänzen“.
    Der Link führt auf „Bearbeiten“ des Vorlage-Events, nach Schritt 3 direkt auf „Weitere Termine anlegen“.
  - *Keine Seite verwerfen, aber auch kein Notfall (Befund 8):* `vorschlagFolgen` (`web/lib/admin/seiten-verwerfen.ts`)
    bekommt einen eigenen Fall `serie` mit leeren Folgen: `{ events: [], orte: [], orteListe: false, bild: null }`.
    `null` geht nicht: `vorschlaegeVerwerfen` wertet `null` als Notfall und würde nach jedem „Erledigt“ alle
    gespeicherten Event- und Ortsseiten verwerfen. Test in `web/tests/admin-seiten-verwerfen.test.ts`: `serie` liefert
    leere Folgen, eine unbekannte Art weiter `null`.
  - *Art bekannt machen (Befund 9):* `serie` kommt in `VORSCHLAG_ARTEN` (`web/lib/admin/vorschlaege.ts`, Text
    „Serien“, Marke „Serie“) und in die Menge `ARTEN` der API (`web/app/api/admin/vorschlaege/route.ts`). Nicht in
    `SAMMEL_ARTEN`: Jede Serie wird einzeln erledigt.
  - *Lauf-Report:* nur eine Logzeile „Serien: N neue Vorschläge, M offen“. **Keine neue Warnregel W8.** So braucht es
    keinen zweiten Weg in `web/lib/admin/warnregeln.ts` und keine neue Fixture (Befund 7).
  - *Cockpit:* eigene Zeile „Serien prüfen“ in `web/lib/admin/cockpit.ts`: Zahl der offenen Vorschläge `serie`, gelb
    ab 1, Link `/admin/vorschlaege?art=serie`. Die Seite (`web/app/admin/vorschlaege/liste.tsx`) übernimmt `art` beim
    Laden aus der Adresse, wenn es eine bekannte Art ist; heute ist `art` nur ein Zustand der Seite. Die Zeile
    „Offene Vorschläge“ zählt sie weiter mit.
  - *Bestand:* Dieselbe SQL legt für Atlantis einen Vorschlag `serie` mit Status `angenommen` an (Schlüssel
    `atlantis die artistik wasserwelt|simon gatzweiler platz|2027-01`). Die Vorlage ist die Rausgegangen-Zeile vom
    14.01., 16:00. So gilt Atlantis als bestätigte Serie für E4.
- **E2 – Termine im Admin ergänzen.**
  - *Ort:* Beim Event unter „Bearbeiten“ und über den Link am Vorschlag `serie` gibt es „Weitere Termine anlegen“.
  - *Eingabe:* eine Zeile je Termin, „TT.MM.JJJJ HH:MM“. Dazu kommen für alle Termine Link und Name der Quelle (z. B.
    die Eventim-Seite der Serie), Preis und Unterkategorie; Preis und Unterkategorie lassen sich je Zeile ändern.
  - *Kopie vom Vorlage-Event:* Titel, Ort, `ort_id`, Adresse, Bild, Stadtteil, Kategorie. Bei einem Ticketverkauf ist
    `ticket_url` gleich der Quelle.
  - *Feldschutz (Lehre aus K3):* `beschreibung = ''`, nie NULL; `redaktion_felder` = `{kategorie, unterkategorie}`.
    Die Kategorisierung überspringt die Zeilen, und `vereinheitlichen` ändert sie nicht. Hat die Vorlage einen geprüften
    Text (`beschreibung_quelle` gesetzt), kommt er mit Quelle gleich mit (wie E4).
  - *Slug:* `slugErzeugen` und `slugMitSuffix` aus `web/lib/admin/meldungen.ts`, dieselbe Regel wie in Python. Bei
    zwei Vorstellungen an einem Tag hängt `slugMitSuffix` etwas an; der eindeutige Index `idx_events_slug` sichert ab.
  - *Dubletten-Schutz (Befund 4):* Ein Termin wird übersprungen, wenn es schon eine Zeile mit gleichem Titel, gleichem
    Ort, gleichem Datum und gleicher Uhrzeit gibt, oder wenn bei einer der beiden die Uhrzeit fehlt. Das ist dieselbe
    Regel wie `database/client.py`, Schritt 1. Der eindeutige Schlüssel `(titel, datum, ort, uhrzeit)`
    (`database/schema.sql`) fängt den Rest ab; ein Fehler 23505 zählt als „übersprungen“ und bricht nicht ab.
  - *Vorschau:* Vor dem Anlegen zeigt sie, was neu entsteht und was übersprungen wird.
  - *Bestätigung:* Das Anlegen schreibt einen Vorschlag `serie` mit Status `angenommen` und Schlüssel `vorlage:<id>`,
    falls es für diese Vorlage noch keinen gibt. So kennt E4 auch Serien, die ohne Erkennung ergänzt wurden.
  - *Cache (Befund 4):* Die API ruft danach `eventsVerwerfen` mit den neuen IDs, wie die Freigabe von Meldungen
    (`web/app/api/admin/meldungen/route.ts`). Dazu kommt die Vorlage, weil ihre Seite „weitere Termine“ zeigt.
  - *IndexNow (Befund 4):* Die Website meldet selbst nichts an IndexNow. `nach_lauf_melden` (`pipeline/indexnow.py`)
    nimmt heute nur Zeilen mit `erstellt_am` ab Start des eigenen Laufs. Neu beginnt das Fenster beim `beendet_am`
    des vorigen Laufs (`scraper_laeufe`); fehlt der, gilt wie bisher der Start des eigenen Laufs. So meldet der nächste
    Lauf auch Termine aus dem Admin und aus Meldungen. Die Sitemap folgt dem Event-Pool ohnehin.
  - *Reihe:* `reihe_id` setzt der nächste Lauf (`reihen_zuordnen`).
  - Angelegt wird über eine Admin-API mit dem Admin-Token, wie bei der Freigabe von Meldungen.
  - *Rausgegangen-Termine der Serie mit umstellen (Auftraggeber 02.01.: „alle Termine direkt auf Eventim verlinken,
    nicht erst auf Rausgegangen“):* Die Vorschau bietet an, die vorhandenen Rausgegangen-Termine der Serie auf dieselbe
    Quelle umzustellen: `quelle_name`, `quelle_url` = `ticket_url` = Link je Termin, Preis. Dazu kommen `preis` und
    `ticket_url` in `redaktion_felder`. `quelle_url` und `quelle_name` kann der Admin heute nicht bearbeiten. Die API
    setzt sie nur in diesem Fall, mit Protokoll. Eine spätere Rausgegangen-Kachel landet als Dublette auf der Zeile und
    füllt nur leere Felder (Rang 5 gegen Rang 2).
- **E3 – Rang 2 für Eventim und andere Ticketverkäufe, bewusst gleichrangig mit Ticketmaster (Befund 6).**
  - Eventim, Reservix und ADticket kommen als gespeicherte Namen mit Rang 2 (Ticketverkauf) in die Tabelle. Das gilt in
    Python (`pipeline/quellen_rang.py`) und in `web/lib/quellen-rang.ts`, geprüft gegen
    `tests/fixtures/quellen_rang.json`. `quellen_rang.py` nennt das schon als „später“.
  - *Folgen, bewusst gewollt:*
    - Ein Haus (Rang 1) löst Eventim weiter ab, Rausgegangen nicht.
    - Ticketmaster löst Eventim-Zeilen nicht mehr ab. Bei gleichem Rang bleibt die gespeicherte Quelle, Ticketmaster
      füllt nur Lücken.
    - Begründung: Beide sind Ticketverkäufe. Eine Eventim-Zeile hat die Redaktion bewusst angelegt. Der Eventim-Link
      taugt als Partnerlink, weil Awin eventim zugesagt hat (`docs/handoff/scraper.md`). Ein Wechsel brächte keinen
      besseren Link, nur Unruhe.
  - *Rückwirkung:* keine. Die 22 Atlantis-Zeilen liegen im 60-Tage-Fenster, die Fern-Beschreibungen (Rang ≤ 2 ab
    Tag 61) berühren sie nicht. Reservix und ADticket stehen heute nicht als `quelle_name`. `quellen.rang` alter
    Listeneinträge ändert sich erst, wenn ein Lauf die Liste neu schreibt.
  - *Nur zusammen mit E5:* Mit Rang 2 nehmen die Fern-Beschreibungen (ab Tag 61) Eventim-Zeilen auf. Ohne Sperre von
    eventim.de würde jedes solche Stück wieder 32 s warten. Deshalb gehen E3 und E5 in Schritt 1 gemeinsam live.
    *Nachtrag 02.01. (fork-scraper):* E5 steht als Commit `7e52075` auf `claude/fork-scraper-6874a2` und geht mit dessen
    Beschreibungen-Schritt 3 live. Der streicht die Fern-Abfrage und das 60-Tage-Fenster; danach kommen Eventim-Zeilen
    unabhängig vom Rang in die Suche, und E5 fängt sie ab. Der Rang spielt für die Beschreibungen dann keine Rolle
    mehr. **E3 geht erst nach dem Push von Beschreibungen-Schritt 3 live** (Plan `docs/plan-beschreibungen-2027-01-01.md`, D11).
  - *Wirkung auf der Website, beim Bauen gefunden:* `rangGespeichert` nutzen drei Stellen, die Rang 2 anders behandeln
    als Rang 3.
    - Eventseite (`web/app/event/[kategorie]/[slug]/page.tsx`): Der Haupt-Button einer Zeile mit Rang 2 läuft über
      `partnerLink` (`web/lib/tickets.ts`). Für Eventim heißt das: Awin-Partnerlink mit Kennzeichnung, wenn
      `PARTNERLINKS_AKTIV` und `AWIN_PUBLISHER_ID` gesetzt sind (eventim ist zugesagt). Ticket-Links der Häuser auf
      eventim.de laufen heute schon so.
    - `ticketZiel` (`web/lib/ticket-button.ts`): kein zweiter „Tickets“-Button, weil der Haupt-Button schon der
      Ticketverkauf ist. Heute (Rang 3) entfällt er bei Atlantis auch, weil `ticket_url` gleich der Quelle ist.
    - Ausblick (`web/lib/ausblick.ts`): Zeilen mit Rang ≤ 2 können aus dem Fernpool in den Ausblick, wenn der Ort eine
      Ortsseite hat und das Event groß ist. Eventim-Zeilen werden damit ausblickfähig, wie Ticketmaster-Zeilen.
    Das ist gewollt: Eventim-Zeilen verhalten sich wie Ticketmaster-Zeilen.
  - Vom Auftraggeber am 02.01. bestätigt (F3).
  - *Schritt 1, gebaut am 02.01.:* `RANG_GESPEICHERT` in `pipeline/quellen_rang.py` und `web/lib/quellen-rang.ts`,
    Prüfdaten `tests/fixtures/quellen_rang.json` (auch ein gemeinsamer Fall Eventim), Tests
    `TicketverkaufOhneScraperTest` in `tests/test_quellen_rang.py`. Python-Tests und vitest grün.
- **E4 – Text für die ganze Reihe, nur bei bestätigten Serien (Befund 2).**
  - *Warum die Regel aus Fassung 1 nicht trug:* Sie wollte Reihen mit mehreren Veranstalter-Seiten ausschließen und
    dafür die heutige Stückbildung (`_stueck_schluessel`, Titel, Ort und Seitenpfad) nutzen. Die sieht bei Atlantis 24
    verschiedene Pfade, also hätte die Ausnahme genau diese Reihe getroffen.
  - *Neue Voraussetzung:* Die Reihe ist eine bestätigte Serie. Das heißt: Es gibt einen Vorschlag `serie` mit Status
    `angenommen`, und seine Vorlage gehört zu dieser Reihe (`reihe_id` der Vorlage). Das kommt aus E1a oder E2; der
    Bestand Atlantis ist über E1a eingetragen. Ohne diese Bestätigung wandert kein Text. Das schließt allgemeine Titel wie
    „Öffentliche Führung“ aus, auch wenn sie nur aus Rausgegangen kommen und denselben Adress-Stamm tragen.
  - *Zusätzliche Sperre:* Die Termine der Reihe mit lesbarer Veranstalter-Seite bilden höchstens ein Stück. Lesbar
    heißt: eine `quelle_url`, die weder Rausgegangen ist noch eine Domain aus `GESPERRT`. Gezählt werden die Stücke mit
    `_stueck_schluessel`. Sonst bleibt die Reihe außen vor, auch wenn sie bestätigt ist.
  - *Spender:* ein Termin der Reihe mit nicht leerem Text und gesetzter `beschreibung_quelle`, nicht
    `beschreibung_vorjahr`. Nennen die Spender verschiedene Texte, wandert keiner; das steht als Logzeile im Lauf.
  - *Empfänger:* Termine der Reihe ohne Text (NULL, `''` oder nur Leerzeichen), ohne `beschreibung` in
    `redaktion_felder` und ohne `beschreibung_quelle`, deren Seite nicht lesbar ist: Rausgegangen, gesperrte Domain
    (nach E5 auch Eventim) oder ohne `quelle_url`.
  - *Schreiben:* `beschreibung`, `beschreibung_quelle` und `beschreibung_vorjahr` des Spenders, dazu
    `beschreibung_gesucht_am`. Über `beschreibung_quelle` behält die Anreicherung den Text (`database/client.py`).
  - Ein vorhandener Text wird nie ersetzt.
  - *Ort im Code:* eigenes Modul `pipeline/reihen_text.py`, aufgerufen nach `veranstalter_nachziehen`. Es liest
    `GESPERRT` und `_stueck_schluessel` aus `pipeline/beschreibung_quellen.py`, ändert die Datei aber nicht (dort baut
    fork-scraper gerade Beschreibungen Schritt 2).
- **E5 – eventim.de in die Sperrliste der Beschreibungs-Pipeline (`GESPERRT`).** Die Seiten antworten nicht. Ein
  Stück mit Eventim-Adresse gilt dann sofort als gesucht, statt in jedem Lauf 32 s zu warten. Ein Text kommt über E4
  oder, bei Rausgegangen-Zeilen, über die Websuche. Die Bild-Sperrliste des Social-Plans nennt Eventim schon.
  **Abstimmung:** Die Zeile liegt in `pipeline/beschreibung_quellen.py`, an der fork-scraper gerade arbeitet. Vor dem
  Bauen wird mit fork-scraper abgestimmt, wer sie einträgt, am einfachsten fork-scraper im Zuge von Schritt 2.
- **E6 – Eventim wird nicht abgerufen.** Bot-Schutz und eine nicht lesbare robots.txt schließen nach den Projektregeln
  das Scraping aus. Ein offizieller Datenzugang (Partner-Programm mit Produkt-Feed) wäre ein eigener Plan und bräuchte
  eine Anmeldung durch den Auftraggeber (Frage F1).
- **E7 – Verworfen: Termine aus der KI-Websuche.** Die Daten ließen sich nicht selbst gegen die Seite prüfen, weil
  Eventim und Rausgegangen nicht abrufbar sind. Falsche Termine wären schlimmer als fehlende. Die Termine trägt deshalb
  die Redaktion im Admin ein (E2).

## 5. Fragen an den Auftraggeber

- **F0 – Sofortmaßnahme Beschreibungssuche: erledigt am 02.01.2027.** DDD Main hat `beschreibung_gesucht_am` für die
  22 Eventim-Zeilen gesetzt; lesend geprüft: 22 von 22 gesetzt, die 2 Rausgegangen-Zeilen unverändert.
- **F0b – Sofortmaßnahme Kategorie und Unterkategorie: erledigt am 02.01.2027** (K3,
  `database/atlantis_schutz_2027-01-02.sql`, vom Auftraggeber ausgeführt, 5 × „ok“, lesend nachgeprüft).
- **F1 – Eventim-Partnerprogramm:** Soll ich später prüfen, ob es einen offiziellen Feed gibt, der ohne Scraping
  auskommt, und was die Anmeldung verlangt? Empfehlung: ja, als eigener Plan nach diesem.
- **F2 – Reihenfolge:** Empfehlung: Schritt 1 (E5 + E3) zuerst, klein, nach Abstimmung mit fork-scraper. Dann E1/E1a,
  dann E2, dann E4. **E4 geht erst live, wenn E5 live ist:** Ohne `eventim.de` in `GESPERRT` wären die 22
  Eventim-Adressen lesbare Seiten und 22 Stücke, und eine Reihe wie Atlantis bliebe trotz Bestätigung außen vor
  (Cursor-Nachprüfung, E4). Ebenso geht E3 nur mit E5 (siehe E3).
- **F3 – Rang 2 (E3): entschieden am 02.01.2027.** Der Auftraggeber stimmt zu: Ticketmaster löst von der Redaktion
  angelegte Eventim-Zeilen nicht mehr ab.
- **F4 – Schwelle (E1): entschieden am 02.01.2027, `fehlend ≥ 2`.** Vorgeschlagen war 3. Mit 2 kamen in der Probe
  5 Vorschläge in zwei Monaten statt 3, zusätzlich das Family-&-Friends-Angebot des Weihnachtscircus (echte Lücke) und
  der Trödel- und Antikmarkt Aachener Platz.

## 6. Schritte

| Schritt | Inhalt | Prüfung |
|---|---|---|
| 1 | E5 (eventim.de gesperrt, nach Abstimmung mit fork-scraper) + E3 (Rang 2, Python und TS, Fixture) | Tests, Cursor |
| 2 | E1 Erkennung (Nummernlücke, `fehlend ≥ 2`, Schlüssel mit Monat, Aktualisieren offener Vorschläge) + E1a (SQL: Zweig `serie` in `admin_vorschlag_annehmen`, Atlantis als bestätigte Serie; `serie` in `VORSCHLAG_ARTEN` und API-`ARTEN`, nicht in `SAMMEL_ARTEN`; `vorschlagFolgen` mit leeren Folgen statt `null`; Liste mit „Erledigt“ und Link; `?art=` aus der Adresse; Cockpit-Zeile; Logzeile) | Tests (Python und vitest, u. a. `admin-seiten-verwerfen`), Probelauf lesend gegen den Bestand (Ergebnis wie 4.E1), Cursor |
| 3 | E2 „Weitere Termine anlegen“ (API, Vorschau, Slugs, Dubletten-Schutz mit Titel und Ort, Feldschutz, Bestätigung, `eventsVerwerfen`) + IndexNow-Fenster ab Ende des vorigen Laufs | Tests, Sichtprüfung durch den Auftraggeber, Cursor |
| 4 | E4 Text für bestätigte Serien (`pipeline/reihen_text.py`), erst nach E5 live | Tests, Probelauf ohne Schreiben, Cursor |

Jeder Schritt geht erst nach Freigabe und Cursor-Prüfung live. SQL führt der Auftraggeber aus, vor dem Deploy des
jeweiligen Schritts.

## 7. Abnahme

- Ein Fall wie Atlantis (zwei Rausgegangen-Adressen, `fehlend ≥ 2`) steht nach dem ersten Lauf als Vorschlag
  `serie` im Admin und in der Cockpit-Zeile „Serien prüfen“; der Lauf-Report nennt die Zahl. Der Link der Cockpit-Zeile
  zeigt nur die Serien.
- Ergänzt die Redaktion einen Teil der Termine, zeigt der offene Vorschlag nach dem nächsten Lauf die kleinere Zahl
  „fehlend“. „Erledigt“ schließt ihn, ohne Events zu ändern und ohne gespeicherte Seiten zu verwerfen.
- Die Redaktion legt 22 Termine in wenigen Minuten im Admin an. Die neuen Seiten sind sofort erreichbar (kein altes 404).
  Der nächste Lauf lässt Preis, Quelle, Kategorie und Unterkategorie stehen (K1–K3), meldet die Seiten an IndexNow, und
  alle Termine hängen an einer Reihe.
- Kein Stück mit Eventim-Adresse kostet im Lauf mehr Zeit als die Prüfung der Sperrliste.
- Hat ein Termin einer bestätigten Serie einen geprüften Text, haben nach dem nächsten Lauf alle Termine ohne Text und
  ohne lesbare Seite denselben. Bei nicht bestätigten Reihen wandert kein Text.

## 8. Prompt für die Cursor-Prüfung von Fassung 1 (erledigt)

Bericht: `docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md`, „freigabefähig: nein“, sieben Befunde.

## 9. Einarbeitung der Cursor-Prüfung (Fassung 2)

| Befund | Schwere | Einarbeitung |
|---|---|---|
| 1 – K3: `beschreibung` NULL statt `''` | hoch | K3 korrigiert. Zweite Lücke über `vereinheitlichen` gefunden. Abhilfe F0b vor dem Lauf am 03.01. ausgeführt. E2 schreibt `''` und schützt Kategorie und Unterkategorie. |
| 2 – E4-Ausnahme trifft Atlantis | hoch | E4 gilt nur noch für bestätigte Serien (Vorschlag `serie` angenommen), dazu höchstens ein Stück unter den lesbaren Seiten. Rausgegangen- und gesperrte Adressen zählen nicht als Seiten. |
| 3 – E1 Regel (b): 50 Fehlalarme | mittel | (b) gestrichen, (a) ersetzt durch die Nummernlücke: 3 statt 21 Vorschläge in zwei Monaten, beide Gastspiele mit fehlenden Tagen erkannt. |
| 4 – Annehmen, Cache, IndexNow, Dubletten | mittel | Zweig `serie` in `admin_vorschlag_annehmen` (E1a). `eventsVerwerfen` nach dem Anlegen. IndexNow-Fenster ab Ende des vorigen Laufs. Dubletten mit Titel, Ort, Datum und Uhrzeit wie `database/client.py`. |
| 5 – Reihe fällt nach erster Eventim-Zeile aus E1 | mittel | „Fehlend“ zieht andere Quellen ab, statt „alles Rausgegangen“ zu verlangen. Offene Vorschläge werden je Lauf aktualisiert und bleiben offen bis „Erledigt“. Der Schlüssel enthält den Monat, mit 120-Tage-Sperre. |
| 6 – Rang 2: Ticketmaster löst Eventim nicht mehr ab | niedrig | Bewusst so entschieden, mit Begründung in E3; Bestätigung über F3. |
| 7 – Lauf-Warnung nicht in W1–W7 | niedrig | Keine neue Warnregel; Logzeile im Lauf-Report und Cockpit-Zeile aus offenen Vorschlägen `serie`. |

### 9b. Einarbeitung der Nachprüfung von Fassung 2 (Fassung 3)

Cursor-Nachprüfung: Befunde 1, 2, 3, 5, 6 und 7 getragen, Befund 4 bis auf `vorschlagFolgen` getragen, zwei neue
Befunde, „freigabefähig: nein“.

| Befund | Schwere | Einarbeitung |
|---|---|---|
| 4 (Rest) / 8 – `vorschlagFolgen` liefert `null` für `serie` → Notfall, alle Seiten kalt | mittel | E1a: eigener Fall `serie` mit leeren Folgen, Test; `null` bleibt nur für unbekannte Arten. |
| 9 – `?art=serie` kommt an der API nicht an | niedrig | E1a: `serie` in `VORSCHLAG_ARTEN` und API-`ARTEN`, die Liste übernimmt `art` aus der Adresse. Nicht in `SAMMEL_ARTEN`. |
| Hinweis E4 – hängt an E5 | – | F2 und Schritt 4: E4 erst nach E5 live. |

Dazu die Entscheidungen des Auftraggebers vom 02.01.: F3 (Rang 2) ja, F4 Schwelle 2 statt 3 (Probe in 4.E1 ergänzt).

Stand der Live-DB, nach der Nachprüfung lesend geprüft: Die Highlights-Sitzung hat allen 24 Atlantis-Terminen einen
geprüften Text mit `beschreibung_quelle` gegeben (Nachtrag in K4). Die Angaben der Nachprüfung zu `beschreibung = ''`
und „keine Atlantis-Zeile hat `beschreibung_quelle`“ beschreiben den Stand davor. Am Plan ändert das nichts. 4 der
24 Eventseiten zeigten danach noch eine gespeicherte Fassung ohne Text; beim nächsten Abruf am 02.01. zeigten sie ihn, sie haben sich also selbst erneuert.

## 10. Prompt für die Cursor-Nachprüfung von Fassung 2 (erledigt)

Bericht als Nachtrag „Nachprüfung Fassung 2“ in der Prüfdatei, „freigabefähig: nein“.

<details><summary>Prompt</summary>


```
Nachprüfung des Plans docs/plan-serien-rausgegangen-2027-01-02.md (Fassung 2) auf Branch claude/fork-serien-4c87b8.
Kein Code ändern, nichts in die Datenbank schreiben (Live-DB nur lesend mit dem Anon-Schlüssel).
Grundlage: dein Bericht docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md (Fassung 1, 7 Befunde).
Prüfe je Befund, ob Abschnitt 9 ihn trägt, und zusätzlich:
- K3/F0b: Schützt database/atlantis_schutz_2027-01-02.sql (ausgeführt) die 24 Atlantis-Zeilen im Lauf vor
  pipeline/categorizer.py (Auswahl) und pipeline/unterkategorien.py (nachtragen, vereinheitlichen)? Gibt es weitere
  Schritte im Lauf, die beschreibung NULL/'' oder redaktion_felder anders behandeln?
- E1 Nummernlücke: Stimmt die Rechnung (Stamm, Lücken über alle Rausgegangen-Zeilen des Stamms, minus andere Quellen)?
  Stell die Probe in 4.E1 gegen den Bestand nach (Läufe alle 3 Tage 01.11.2026–02.01.2027, erstellt_am als
  Sichtbarkeit). Vergibt Rausgegangen die Zahlen wirklich je Stamm, und wo liefert die Regel Fehlalarme oder
  übersieht Fälle? Tragen der Schlüssel mit Monat und die 120-Tage-Sperre?
- E1a: Reicht ein Zweig `serie` in admin_vorschlag_annehmen (database/admin_vorschlaege_orte_2026-11-23.sql) ohne
  Event-Änderung? Passen vorschlagFolgen (web/lib/admin/seiten-verwerfen.ts), Sammel-Annehmen und die Cockpit-Zeile?
- E2: Dubletten-Regel gleich database/client.py Schritt 1? Feldschutz, Slugs, eventsVerwerfen, Bestätigung
  `vorlage:<id>`. IndexNow-Fenster ab beendet_am des vorigen Laufs: Lücken oder Doppelmeldungen?
- E3: Folgen von Rang 2 richtig beschrieben (database/client.py Quellenwechsel, Fern-Beschreibungen)?
- E4: Kann ein Text noch auf fremde Termine wandern (Reihen mit mehreren Stücken, allgemeine Titel, Vorlage in
  falscher Reihe, reihe_id ändert sich)? Stimmt die Liste der Empfänger?
- E5: Nur Abstimmung mit fork-scraper offen, keine Änderung an pipeline/beschreibung_quellen.py in diesem Plan?
Bericht als Nachtrag „Nachprüfung Fassung 2“ an das Ende von
docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md, Befunde mit Schwere, am Ende „freigabefähig: ja/nein“.
```

</details>

## 11. Prompt für die Cursor-Nachprüfung (Fassung 3)

```
Zweite Nachprüfung des Plans docs/plan-serien-rausgegangen-2027-01-02.md (Fassung 3) auf Branch
claude/fork-serien-4c87b8. Kein Code ändern, nichts in die Datenbank schreiben (Live-DB nur lesend mit dem Anon-Schlüssel).
Grundlage: docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md (Fassung 1 und Nachtrag „Nachprüfung Fassung 2“).
Prüfe, ob Abschnitt 9b die offenen Punkte trägt:
- Befund 4 (Rest) und 8: Reicht der Fall `serie` mit leeren Folgen in vorschlagFolgen
  (web/lib/admin/seiten-verwerfen.ts), damit vorschlaegeVerwerfen nach „Erledigt“ weder Seiten verwirft noch den
  Notfall auslöst? Bleibt `null` für unbekannte Arten und für bekannte Arten ohne Pflicht-IDs?
- Befund 9: Genügen `serie` in VORSCHLAG_ARTEN (web/lib/admin/vorschlaege.ts) und in ARTEN
  (web/app/api/admin/vorschlaege/route.ts) und das Übernehmen von `art` aus der Adresse in
  web/app/admin/vorschlaege/liste.tsx, damit /admin/vorschlaege?art=serie nur Serien zeigt? Nutzt sonst noch etwas
  VORSCHLAG_ARTEN (Chips, Marken, Sammel-Knöpfe, andere Routen), das durch die neue Art anders wird?
- F4, Schwelle fehlend ≥ 2: Stell die Probe in 4.E1 für ≥ 2 nach (5 Vorschläge in zwei Monaten erwartet:
  Trödel- und Antikmarkt Aachener Platz, Nachklang Resonanzraum, Weihnachtscircus, dessen Family-&-Friends-Angebot,
  Atlantis). Gibt es bei ≥ 2 Fehlalarme, die ≥ 3 nicht hatte, außer dem Trödelmarkt?
- F2/Schritt 4: Ist die Reihenfolge E5 vor E4 (und E3 nur mit E5) überall im Plan eindeutig?
- Ist durch die Änderungen von Fassung 3 etwas von dem gekippt, was die Nachprüfung von Fassung 2 als getragen gemeldet
  hat (Befunde 1, 2, 3, 5, 6, 7; E1a, E2, E3, E4, E5)?
Bericht als Nachtrag „Nachprüfung Fassung 3“ an das Ende von
docs/cursor-pruefung-plan-serien-rausgegangen-2027-01-02.md, Befunde mit Schwere, am Ende „freigabefähig: ja/nein“.
```

## Historie

- 02.01.2027: Entwurf (Fassung 1) nach Meldung des Auftraggebers über DDD Main (Fall Atlantis).
- 02.01.2027: F0 erledigt (DDD Main, lesend geprüft).
- 02.01.2027: Cursor-Prüfung Fassung 1: „freigabefähig: nein“, 7 Befunde.
- 02.01.2027: Plan an die Sitzung fork-serien übergeben. **K3 korrigiert:** Die Aussage „`beschreibung = ''`, die
  Kategorie bleibt“ war falsch (NULL bei den 22 Eventim-Zeilen). Dazu kam die Lücke über `vereinheitlichen`.
  Sofortmaßnahme F0b (`database/atlantis_schutz_2027-01-02.sql`) dem Auftraggeber vorgelegt, von ihm ausgeführt, alle
  Kontrollen „ok“, lesend nachgeprüft.
- 02.01.2027: **Fassung 2.**
  - E1 auf die Nummernlücke umgestellt, Regel (b) gestrichen, Probe gegen den Bestand.
  - E1a neu (Annehmen-Zweig, Cockpit, keine W8).
  - E2 ergänzt: Feldschutz, Dubletten mit Titel und Ort, Bestätigung, Cache, IndexNow-Fenster.
  - E3 bewusst entschieden (F3).
  - E4 nur für bestätigte Serien, eigenes Modul.
  - E5 mit Abstimmung fork-scraper.
  - F0b, F3 und F4 neu; Schritte und Abnahme angepasst; Prompt für die Nachprüfung (Abschnitt 10).
- 02.01.2027: Nachtrag K4: Atlantis hat Text und Reihe (Highlights-Sitzung), lesend geprüft. Der Plan ändert sich
  dadurch nicht.
- 02.01.2027: Ergänzung E3: nur zusammen mit E5 live (Fern-Beschreibungen ab Tag 61).
- 02.01.2027: Cursor-Nachprüfung Fassung 2: „freigabefähig: nein“. Befund 4 bis auf `vorschlagFolgen` getragen, neu
  Befund 8 (mittel) und Befund 9 (niedrig).
- 02.01.2027: **Fassung 3.**
  - F3 vom Auftraggeber bestätigt (Rang 2).
  - F4 vom Auftraggeber entschieden: Schwelle `fehlend ≥ 2` statt 3. Probe in 4.E1 um ≥ 2 ergänzt (5 Vorschläge).
  - E1a: Fall `serie` mit leeren Folgen in `vorschlagFolgen` (Befund 8); `serie` in `VORSCHLAG_ARTEN` und API-`ARTEN`,
    `art` aus der Adresse (Befund 9).
  - F2 und Schritt 4: E4 erst nach E5 live.
  - Abschnitt 9b und Prompt für die zweite Nachprüfung (Abschnitt 11).
- 02.01.2027: Cursor-Nachprüfung Fassung 3: „freigabefähig: ja“. Ein niedriger Befund: Die Zahlenklammer beim
  Family-&-Friends-Angebot beschrieb den heutigen Bestand statt den 22.12.; in 4.E1 korrigiert.
- 02.01.2027: **Vom Auftraggeber freigegeben.** Ergänzung E2 auf seinen Wunsch: Rausgegangen-Termine der Serie lassen
  sich auf die Quelle der Serie umstellen. Das ist eine Erweiterung von Schritt 3; die Cursor-Prüfung von Schritt 3
  prüft sie mit. Atlantis: Die beiden Termine vom 14.01. werden per SQL auf Eventim umgestellt
  (`database/atlantis_eventim_14-01_2027-01-02.sql`). Preise nach Rückfrage wie Eventim: 16:00 „ab 29,37 €“, 19:30
  „ab 41,45 €“. Zuerst war „ab 20,00 €“ gewünscht; die Zahl stammt aber aus der Rausgegangen-Kachel.
- 02.01.2027: **Schritt 1:** E5 von fork-scraper eingetragen (`7e52075`, geht mit Beschreibungen-Schritt 3 live),
  E3 auf `claude/fork-serien-4c87b8` gebaut. Dazu E3 um die Wirkung auf der Website ergänzt (Partnerlink,
  Tickets-Button, Ausblick) und die Live-Reihenfolge nach Beschreibungen-Schritt 3. Prompt für die Cursor-Prüfung in
  Abschnitt 12.

## 12. Prompt für die Cursor-Prüfung von Schritt 1 (E3)

```
Prüfe Schritt 1 des Plans docs/plan-serien-rausgegangen-2027-01-02.md (E3: Rang 2 für Eventim, Reservix, ADticket) auf
Branch claude/fork-serien-4c87b8, Diff gegen claude/setup-project-structure-5QNOf. Kein Code ändern, nichts in die
Datenbank schreiben (Live-DB nur lesend mit dem Anon-Schlüssel).
- Stimmen pipeline/quellen_rang.py, web/lib/quellen-rang.ts und tests/fixtures/quellen_rang.json überein? Tragen die Tests
  (tests/test_quellen_rang.py TicketverkaufOhneScraperTest, web/tests/quellen-rang.test.ts)?
- Folgen im Lauf: database/client.py _anreicherungs_update_bauen (Quellenwechsel nur bei strikt besserem Rang),
  pipeline/deduplication.py (Vorrang, ist_sammelquelle, spannen_treffer/spielzeit_treffer), pipeline/dubletten_sql.py,
  pipeline/quellen_kennzahlen.py, pipeline/categorizer.py. Ändert sich für die 24 Atlantis-Zeilen (quelle_name Eventim)
  oder andere Bestandszeilen etwas Ungewolltes?
- Beschreibungen: Auf diesem Branch nimmt die Fern-Abfrage in pipeline/beschreibung_quellen.py Rang ≤ 2. Auf
  claude/fork-scraper-6874a2 (Beschreibungen Schritt 3) entfällt sie, und eventim.de steht in GESPERRT (Commit 7e52075).
  Trägt die Regel im Plan „E3 erst nach dem Push von Beschreibungen-Schritt 3 live“? Welche Reihenfolge der Merges ist
  sicher, und wo entstehen Konflikte?
- Website: Eventseite (Haupt-Button über partnerLink bei Rang 2), web/lib/ticket-button.ts (ticketZiel),
  web/lib/ausblick.ts (Rang ≤ 2 im Fernpool), Admin (web/lib/admin/events.ts). Stimmt die Beschreibung im Plan (E3,
  „Wirkung auf der Website“)? Ist die Partner-Kennzeichnung auf der Eventseite auch beim Haupt-Button gegeben?
- quellen.rang in bestehenden Listen (Spalte events.quellen) bleibt alt, bis ein Lauf sie neu schreibt: Folgen?
Bericht nach docs/cursor-pruefung-serien-schritt1-2027-01-02.md, Befunde mit Schwere, am Ende „pushfähig: ja/nein“.
```
