# Plan: Dauerangebote – jederzeit machbare Touren als eine Zeile (01.01.2027)

Bereich Scraper. Anlass: Auftraggeber am 01.01.2027 mit zwei Beispielen
(`/event/stadtfuehrung/true-crime-faelle-auf-der-koe-…-2027-01-01`, `/event/stadtfuehrung/oberkassel-tour-…-2027-01-01`):
„solche Events müssen wir als ganztägig anzeigen, nicht als ‚00:00 Uhr‘ … selbst geführte Touren bzw. Touren, die man
selbst online macht, per App oder Ähnlichem, deshalb jederzeit machbar.“ Entscheidung am selben Tag: **Weg B – eine
Dauerzeile je Tour** (statt nur die Anzeige zu reparieren).

Stand: **freigegeben 01.01.2027** (Q1 „jederzeit“, Q2 und Q3 wie vorgeschlagen). Schritte 1–3 live 01.01.2027 (aa28357), Schritt 5 SQL ausgeführt (5× ok). D7 (Block „Jederzeit machbar“) live. Offen: Schritt 6 (Lauf), Schritt 7 (Abnahme).

## 1. Befund (Bestand 01.01.2027, anon gelesen)

- Rausgegangen schreibt bei diesen Angeboten „00:00 Uhr“ in die Kachel. `scraper/tier1/rausgegangen._uhrzeit_parsen`
  übernimmt das als echte Uhrzeit.
- Rausgegangen setzt sie **immer auf den nächsten Tag** und gibt jedem Tag eine neue Adresse
  (`…/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone-883/`, `…-924/` …). Jeder Scraper-Lauf legt deshalb eine
  neue Zeile mit eigener Eventseite an.
- Insgesamt 397 Rausgegangen-Zeilen mit 00:00, aus 31 URL-Stämmen (Pfad ohne die angehängte Zahl). **17 Stämme tauchen
  an mehreren Tagen auf, mit 383 Zeilen.** Bis zu 26 Zeilen je Angebot seit April 2026, alle mit „Datum = Tag nach dem
  Anlegen“.
  - 9 Smartphone-Stadtführungen (Kaiserswerth, Peter Kürten, Bahnhofsviertel, Klein-Tokio, Medienhafen, True Crime
    Kö, Kö, Kneipentour, Kuriose Fakten)
  - 6 Spiele (Escape the City ×4, Questies, Outdoor-Gameshow)
  - die KI-Krimitour
  - „Geschlossen“ (KIT, Nebenbefund, siehe E9)
- Neu am 01.01. (erst einmal gesehen): Oberkassel, Gerresheim, „Immer der Düssel nach“ und neue Titel für bekannte
  Touren. Bei einer Umbenennung bleibt der URL-Stamm gleich.
- Auch die 14 einmaligen 00:00-Zeilen (Weinabende, Ausstellungen, Eisbaden, MEDICA) haben keine echte Mitternacht.
  „00:00“ heißt bei Rausgegangen also „keine Uhrzeit angegeben“.
- Kein bestehender Plan behandelt das. Die „ganztägig“-Regel (Plan Ausstellungen D27) gilt nur, wenn die Quelle einen
  Termin ausdrücklich ganztägig nennt.

## 2. Ziel

Jedes jederzeit machbare Angebot steht **einmal** auf der Website: eine Eventseite und eine Kachel. Statt einer Uhrzeit
steht dort ein Hinweis (Q1), dazu „Ende offen“. Spätere Läufe legen keine neuen Zeilen an, sondern halten die eine Zeile
aktuell. Die alten Tageskopien leiten per 301 auf diese Zeile.

## 3. Entscheidungen (Vorschlag, zur Freigabe)

| Nr. | Entscheidung |
|---|---|
| E1 | **„00:00 Uhr“ von Rausgegangen = keine Uhrzeit.** `_uhrzeit_parsen` gibt dafür `None` zurück. Ausnahme: nightlife und musik, dort kann Mitternacht echt sein (Party ab 0 Uhr). Gilt auch für einmalige Zeilen: Die Weinabende zeigen dann keine Uhrzeit mehr statt „00:00“. |
| E2 | **Erkennung:** Eine Rausgegangen-Zeile ohne Uhrzeit, deren ursprüngliche Kachel „00:00“ zeigte (Merker im Scraper, z. B. `_dauer_kandidat`, nicht gespeichert), ist ein Dauerangebot, wenn im Bestand **derselbe URL-Stamm an einem früheren Tag** liegt. Der URL-Stamm ist der Pfad ohne die Zahl am Ende. Gilt nicht für nightlife und musik. Die erste Sichtung bleibt eine Tageszeile (ohne Uhrzeit), ab der zweiten greift E3. |
| E3 | **Eine Dauerzeile je Stamm:** Aus der Zeile der ersten Sichtung wird die Dauerzeile. Sie erhält datum = Tag der ersten Sichtung, `datum_bis` = letzte Sichtung + 14 Tage, `ende_offen` = true, uhrzeit null und den Hinweis aus Q1 in `uhrzeit_hinweis`. Titel, Bild, Preis und `quelle_url` kommen von der neuesten Sichtung, außer die Redaktion hat sie gesetzt (`redaktion_felder`). Kategorie und Beschreibung bleiben. |
| E4 | **Spätere Sichtungen** gehen in die Dauerzeile auf: `datum_bis` wird verlängert und die Felder aus E3 werden aktualisiert. Es entsteht keine neue Zeile. Das geschieht als eigener Schritt in `database/client.events_speichern` vor Schritt 1 (Titel + Datum + Ort) und trifft über den URL-Stamm, weil Titel und Adresse wechseln. Log: „Dauerangebot verlängert“ bzw. beim ersten Mal die Warnzeile „Dauerangebot erkannt“ (Lauf-Report). |
| E5 | **Ende:** Taucht ein Stamm nicht mehr auf, läuft die Zeile 14 Tage nach der letzten Sichtung ab, wie jede abgelaufene Laufzeit. Es gibt keine Löschung und keine Sonderbehandlung. |
| E6 | **Kategorie:** Sie bleibt, wie sie ist (stadtfuehrung, family, outdoor). Der Kategorie-Schutz D10 (Häuser-Plan 2) greift nicht, weil Rausgegangen kein Haus ist. |
| E7 | **Anzeige:** Die Eventseite zeigt den Hinweis (Q1) und „Ende offen“, aber kein Datum als Termin. Die Kachel zeigt den Hinweis, so wie heute Öffnungszeiten aus `uhrzeit_hinweis`. In welchen Listen die Zeile steht, regelt Q2. Die Website behandelt Laufzeiten schon: `istMehrtaegig`, Fokustag für Empfehlungen (`web/lib/ableitungen.ts`). |
| E8 | **Bestand aufräumen (SQL):** Je Stamm mit ≥ 2 Tagen wird die neueste Zeile zur Dauerzeile (E3). Alle übrigen Zeilen des Stamms, vergangen wie künftig, werden ausgeblendet und per 301 auf die Dauerzeile umgeleitet (`event_seo_entscheidungen`), mit Wächtern und Teil 1 zum Ansehen wie in den Aufräum-SQL der Ausstellungen. Für die einmaligen 00:00-Zeilen (E1) wird uhrzeit auf null gesetzt. |
| E9 | **Nebenbefund „Geschlossen“** (KIT, 24.12. und 31.12.): Das ist ein Schließhinweis, kein Event. Er wird mit der SQL aus E8 ausgeblendet, und der Titel „Geschlossen“ wird für Rausgegangen künftig übersprungen. |

## 4. Offene Fragen an den Auftraggeber

- **Q1 – Wortlaut statt Uhrzeit:** **entschieden: „jederzeit“** (Auftraggeber 01.01.2027). Zur Wahl standen „jederzeit startbar“, „jederzeit, per App“ und „ganztägig“.
  „Ganztägig“ klingt nach Öffnungszeiten. Diese Touren kann man aber zu jeder Uhrzeit starten, oft per App.
- **Q2 – Tageslisten:** **entschieden wie vorgeschlagen** (nicht in Tageslisten und Empfehlungen). Frage war: Sollen die rund 20 Dauerangebote jeden Tag in /heute, /morgen, /wochenende und auf der
  Startseite stehen?
  - Heute tun sie das, weil jeden Tag eine neue Zeile entsteht.
  - Vorschlag: **nicht in den Tageslisten und nicht in den Empfehlungen**, aber auf der Kategorieseite
    (Stadtführungen, Familie, Outdoor), in der Suche, auf der Eventseite und gegebenenfalls auf der Ortsseite.
  - Alternative: wie Langläufer, also nur am Fokustag.
- **Q3 – Sitemap:** **entschieden: ja**, die Dauerzeile ist indexierbar, eine Adresse je Angebot statt 26.

## 5. Schritte

1. **Scraper (E1, E2, E9):** `rausgegangen.py`: „00:00“ → keine Uhrzeit (außer nightlife/musik), Merker
   `_dauer_kandidat`, „Geschlossen“ überspringen. Dazu Tests mit einer Kachel aus dem Bestand, Gegenprobe.
2. **Speichern (E3–E5):** neuer Baustein `pipeline/dauerangebote.py` (URL-Stamm, Treffer, Felder der Aktualisierung)
   und ein Schritt in `events_speichern`. Tests: erste Sichtung, zweite Sichtung (Umwandlung), dritte Sichtung
   (Verlängerung), Titelwechsel, Redaktionsschutz, nightlife ausgenommen. Gegenproben.
3. **Website (E7, Q2):** Hinweis und „Ende offen“ auf Kachel und Eventseite prüfen. Dauerangebote in den Tageslisten
   und Empfehlungen je nach Q2, erkennbar an `ende_offen` + `uhrzeit_hinweis` aus Rausgegangen oder an einem eigenen
   Merkmal, das in diesem Schritt festgelegt wird. Dazu Tests.
4. **Cursor-Prüfung** der Schritte 1–3 (Prompt Anhang A), danach Push nach Rückfrage.
5. **SQL (E8, E9):** `database/dauerangebote_aufraeumen_<datum>.sql`, wiederholbar, Teil 1 ansehen, Teil 2 ausführen,
   Kontrolle mit „ok“-Zeilen, ohne temporäre Tabellen. Vor dem Ausführen prüft Cursor die SQL.
6. **Nächster Scraper-Lauf:** Die Warnzeilen „Dauerangebot erkannt/verlängert“ ansehen. Prüfen, dass keine neuen
   Tageszeilen der 17 Stämme entstanden sind und die neuen Touren (Oberkassel, Gerresheim …) umgewandelt wurden.
7. **Abnahme** durch den Auftraggeber.

## 6. Abnahme

- Die beiden Beispiel-Adressen leiten per 301 auf je eine Dauerzeile. Dort steht der Hinweis (Q1), keine Uhrzeit,
  „Ende offen“.
- Die Suche nach „True Crime Kö“ findet einen Eintrag, nicht mehrere.
- Nach dem nächsten Lauf gibt es je Stamm genau eine sichtbare Zeile.
- /heute, /morgen und die Startseite zeigen die Angebote so, wie Q2 es entscheidet.
- Die Weinabende und die übrigen einmaligen 00:00-Zeilen zeigen keine Uhrzeit mehr.

## 7. Risiken

- **Rausgegangen ändert das Muster** (andere Adressen, echte Uhrzeiten): Dann trifft E2 nicht mehr, und es entstehen
  wieder Tageszeilen. Die Warnzeile fehlt dann. Das fällt bei der Laufauswertung auf.
- **Ein echtes Event mit „00:00“ außerhalb von nightlife/musik** würde ohne Uhrzeit angezeigt, aber nicht zur
  Dauerzeile, solange es nur an einem Tag auftaucht.
- **Zwei verschiedene Angebote mit gleichem URL-Stamm:** unwahrscheinlich, weil Rausgegangen die Zahl hochzählt. Im Test
  wird geprüft, dass zusätzlich der Ort passen muss.

## Anhang D – Umsetzungsnotizen (Abweichungen und Festlegungen beim Bau)

| Nr. | Schritt | Notiz |
|---|---|---|
| D1 | 2 | E3 „Zeile der ersten Sichtung“ umgesetzt als **jüngste frühere Tageszeile** desselben URL-Stamms und Orts (`pipeline/dauerangebote.passende`). Im laufenden Betrieb ist das dieselbe Zeile; im Bestand vor der SQL (Schritt 5) sind die älteren Zeilen vergangen und nur noch über ihre Adresse erreichbar, die SQL leitet sie um. Die SQL nimmt ebenfalls die jüngste Zeile, damit Code und SQL dieselbe Zeile wählen. datum der Dauerzeile = datum dieser Zeile. |
| D2 | 2 | Merkmal der Dauerzeile in der Datenbank: `uhrzeit_hinweis = 'jederzeit'` und keine Uhrzeit. Keine neue Spalte. Bestand beim Speichern (`database/client._dauerbestand`, einmal je Lauf): alle Rausgegangen-Dauerzeilen (auch abgelaufene, sie leben wieder auf) und Rausgegangen-Tageszeilen der letzten 60 Tage ohne Laufzeit, ohne Uhrzeit oder mit 00:00. Der Schritt läuft vor Schritt 0; bei einem Fehler geht das Event den normalen Weg (Tageszeile ohne Uhrzeit). Log: Warnung „Dauerangebot erkannt“, Info „Dauerangebot verlängert“, Summe am Ende. |
| D3 | 1 | Merker `_dauer_kandidat` nur bei „00:00“ und einer Rausgegangen-Kategorie außer nightlife/musik (Kategorie aus der Kachel, vor der KI). „Geschlossen“ (auch mit Punkt oder Ausrufezeichen) wird übersprungen, „Geschlossene Gesellschaft“ nicht. |
| D4 | 3 | Website erkennt Dauerangebote an `istDauerangebot` (`web/lib/datum.ts`: Hinweis „jederzeit“, ohne Uhrzeit, mit Laufzeit). `findetStatt` nimmt sie nur mit `mitDauerangeboten` mit. Gesetzt ist das für die Kategorie- und Unterkategorieseiten (`kategorieEvents`, dort hinter den Terminen) und für /entdecken nur bei einer Suche. Alle Tageslisten, Startseite, Empfehlungen, Social, Magazin, Stadtteile und Für-dich lassen sie weg. Die Ortsseite (`programmLaden`) und die Eventseite zeigen sie. |
| D5 | 3 | Anzeige: Kachel „jederzeit · Ende offen“ (`metaZeile`), Eventseite „Jederzeit“ und darunter „Ende offen“ statt Beginn und Uhrzeit. |
| D6 | 5 | Reihenfolge: Die SQL (Schritt 5) soll vor dem nächsten Scraper-Lauf nach dem Push laufen. Läuft der Scraper vorher, wandelt er je Stamm die jüngste Zeile um; die älteren bleiben vergangen stehen, bis die SQL sie umleitet. Das ist unschädlich. |
| D7 | 3 | Nachtrag nach Schritt 5 (Live-Prüfung 01.01.): Die Kategorieseite zeigt höchstens 80 Events (`EventListe`, `max`); die Dauerangebote standen am Ende der Liste und fielen bei 274 Stadtführungs-Events weg. `web/components/landing.tsx` zeigt sie jetzt in einem eigenen Block „Jederzeit machbar“ unter den Terminen (Karten, nicht gegen `max` gezählt, auch wenn es keine Termine gibt). Gilt für Kategorie- und Unterkategorieseiten; die anderen Nutzer von `EventListe` (Kostenlos, Stadtteil) bekommen keine Dauerangebote. |

## Anhang A – Prüfauftrag Cursor (nach Schritt 3)

Folgt mit dem Bau.

## Historie

- 01.01.2027: Entwurf nach dem Befund des Auftraggebers und der Entscheidung für Weg B. Wartet auf Freigabe und die
  Antworten auf Q1–Q3.
- 01.01.2027: Freigabe durch den Auftraggeber: Q1 „jederzeit“, Q2 und Q3 wie vorgeschlagen. Bau beginnt.
- 01.01.2027: Schritte 1–3 gebaut (Anhang D1–D6), Python-Tests 1.626, Web-Tests 1.586 grün, Gegenproben rot. Cursor-Prüfung offen.
- 01.01.2027: Cursor-Prüfung Schritte 1–3 (docs/cursor-pruefung-dauerangebote-und-d13-2027-01-01.md) „pushfähig: ja“ ohne Befund; live gepusht (aa28357, Deploy 53127032921 success). Schritt 5: `database/dauerangebote_aufraeumen_2027-01-01.sql` gebaut (16 URL-Stämme als feste Liste, Stamm-Ausdruck wie `url_stamm`; Bestand vorab gelesen: 397 sichtbare 00:00-Zeilen, alle mit Slug, kein Unique-Konflikt).
- 01.01.2027: Cursor-Prüfung der SQL (docs/cursor-pruefung-dauerangebote-sql-2027-01-01.md) „ausführbar: ja“, keine Befunde (Stamm-Ausdruck an allen 3.854 Rausgegangen-Adressen gleich wie url_stamm).
- 01.01.2027: Schritt 5 SQL vom Auftraggeber ausgeführt, Kontrolle 5× ok (16 Dauerzeilen, 365 Weiterleitungen). Live geprüft: Eventseite Kö-Tour „Jederzeit“/„Ende offen“, alte Tagesadressen 301 auf die Dauerzeile, KIT „Geschlossen“ 410, Tour nicht mehr auf /heute. Lücke: auf /kategorie/stadtfuehrung fehlten die Touren (max 80) → D7 gebaut.
- 01.01.2027: Cursor-Prüfung D7 (docs/cursor-pruefung-dauerangebote-d7-2027-01-01.md) „pushfähig: ja“, Befund niedrig behoben: Bei nur Touren (z. B. /kategorie/outdoor/touren) kein Leer-Hinweis mehr, Satz der Unterkategorie „… ein Angebot, das du jederzeit machen kannst“, Link „mit Filtern“ auf /entdecken nur, wenn es Termine gibt (dort zeigt /entdecken Touren nur bei einer Suche).
- 01.01.2027: D7 live (1e3bd80, mit den Sammelabschnitten vom Hauptbranch gemergt, Deploy 53134304615 success). Live geprüft: /kategorie/stadtfuehrung mit Block „Jederzeit machbar“, /kategorie/outdoor/touren mit Satz „… ein Angebot, das du jederzeit machen kannst“ ohne Leer-Hinweis.
- 01.01.2027: **Abnahme Teil Website durch den Auftraggeber** (Schritt 7, Teil 1): Überschrift „Jederzeit machbar“ und Platz unter den Terminen passen so. Offen: Lauf 03.01. auswerten (Schritt 6), danach Abschluss.
