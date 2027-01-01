# Plan: Dauerangebote – jederzeit machbare Touren als eine Zeile (01.01.2027)

Bereich Scraper. Anlass: Auftraggeber am 01.01.2027 mit zwei Beispielen
(`/event/stadtfuehrung/true-crime-faelle-auf-der-koe-…-2027-01-01`, `/event/stadtfuehrung/oberkassel-tour-…-2027-01-01`):
„solche Events müssen wir als ganztägig anzeigen, nicht als ‚00:00 Uhr‘ … selbst geführte Touren bzw. Touren, die man
selbst online macht, per App oder Ähnlichem, deshalb jederzeit machbar.“ Entscheidung am selben Tag: **Weg B – eine
Dauerzeile je Tour** (statt nur die Anzeige zu reparieren).

Stand: **Entwurf, wartet auf Freigabe.** Gebaut wird erst danach, Schritt für Schritt.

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

- **Q1 – Wortlaut statt Uhrzeit:** „jederzeit startbar“ (Vorschlag), „jederzeit, per App“ oder „ganztägig“?
  „Ganztägig“ klingt nach Öffnungszeiten. Diese Touren kann man aber zu jeder Uhrzeit starten, oft per App.
- **Q2 – Tageslisten:** Sollen die rund 20 Dauerangebote jeden Tag in /heute, /morgen, /wochenende und auf der
  Startseite stehen?
  - Heute tun sie das, weil jeden Tag eine neue Zeile entsteht.
  - Vorschlag: **nicht in den Tageslisten und nicht in den Empfehlungen**, aber auf der Kategorieseite
    (Stadtführungen, Familie, Outdoor), in der Suche, auf der Eventseite und gegebenenfalls auf der Ortsseite.
  - Alternative: wie Langläufer, also nur am Fokustag.
- **Q3 – Sitemap:** Die Dauerzeile ist indexierbar. Vorschlag: ja, eine Adresse je Angebot statt 26.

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

## Anhang A – Prüfauftrag Cursor (nach Schritt 3)

Folgt mit dem Bau.

## Historie

- 01.01.2027: Entwurf nach dem Befund des Auftraggebers und der Entscheidung für Weg B. Wartet auf Freigabe und die
  Antworten auf Q1–Q3.
