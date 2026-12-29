# Cursor-Prüfung: Ausstellungen Häuser 2, Schritt 1 Gerhart-Hauptmann-Haus (29.12.2026)

Geprüft am 29.12.2026 auf `claude/fork-scraper-6874a2`, Commit `5c581da`. Grundlage: `docs/plan-ausstellungen-haeuser-2-2026-12-22.md`, E1, E2, E3, Schritt 1, Testliste und Anhang D D1–D3. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. `tests.test_gerhart_hauptmann_haus` und `tests.test_laufzeit_seite` liefen grün (26 Tests), die volle Python-Suite ebenfalls (1.549 Tests). Öffentlich gelesen: `g-h-h.de/ausstellung`, die Monatsseiten Dezember 2026, Januar 2027 und Februar 2027 sowie die Visit-Seite der Ausstellung Taras Polataiko.

**Ergebnis:** ein Befund, niedrig. pushfähig: ja.

## Was hält

### Liste und Laufzeit-Zeilen

`_ausstellungen_aus_html` liest je `.news-list-item` Beginn und Ende nur als Datum aus `datetime` (`scraper/tier2/gerhart_hauptmann_haus.py:146–151`, `:165–166`). Die Uhrzeiten der Liste sind Platzhalter; die Zeile setzt `uhrzeit` immer auf None (`:198`). Ohne Beginn, ohne Ende oder mit Ende ≤ Beginn fällt der Eintrag weg und wird gezählt (`:175–178`, `:210–211`). Das Fenster folgt E1: `laufzeit_felder` verwirft ein Ende vor heute (`scraper/utils/laufzeit.py:121–138`), ein Beginn nach `enddatum` fällt zusätzlich weg (`gerhart_hauptmann_haus.py:179–181`). Ein Beginn vor heute bleibt. Titel kommt aus `header`/`h2`, sonst aus `title` (`:167–172`); der abgeschnittene Untertitel der Liste wird nicht angehängt, wie D1 festhält und wie die Termine den Titel schon bilden (`:107`). Die Adresse verliert das Monatssuffix (`:182`). Das Bild gilt nur, wenn die absolute Adresse mit `https://www.g-h-h.de` beginnt (`:188–191`).

Die Live-Liste am 29.12. liefert dieselben drei Zeilen wie die Fixture: Taras Polataiko 20.11.2026–29.01.2027, Diary. Sammlung neu entdeckt VI. 16.02.–29.03.2027, „Nicht gegeneinander …“ 03.03.–31.03.2027, jeweils ohne Uhrzeit, Link ohne Monatssuffix, Bild unter `/fileadmin/`. Die Detailseite von Taras Polataiko nennt im Fließtext ein Ende am 31.01.; die Liste und `dateEnd` bleiben beim 29.01. Der Scraper folgt der Liste, wie Schritt 1 es verlangt.

### Einbau in `scrape()`

Nach den Monatsseiten holt `scrape()` die Liste mit einer Anfrage und `PAUSE_S` = 2 (`gerhart_hauptmann_haus.py:52`, `:277`). `seite_abrufen` wartet diese Zeit vor dem Abruf (`scraper/utils/http_client.py:47`). Ist die Liste nicht erreichbar, warnt der Lauf und behält die Termine (`:278–279`). Die Ausstellungen kommen danach in dieselbe Liste (`:281–283`).

### `_NICHT_TERMIN` ohne „ausstellung“

`_NICHT_TERMIN` enthält noch `schließzeit`, `schliesszeit`, `geschlossen` und `bücherbasar` (`:62`). Der Zeitraum-Zweig der Monatsseiten bleibt: `dateEnd` an einem anderen Tag als der Beginn ergibt `None` (`:100–102`). Live tragen die Dezember- und Januar-Seiten „Ausstellung: Taras Polataiko“ und beide Winterschließzeiten als Zeitraum mit `dateEnd`; der Februar trägt die Diary-Laufzeit ebenso. Aus diesen Einträgen entsteht kein Termin. Die Schließzeiten fielen auch ohne `dateEnd` über den Titel weg. Neue Termine sind Einzeltage, deren Titel „Ausstellung“ enthält; E2 will genau diese Eröffnungen und Führungen. Die Februar-Seite liefert „Ausstellungseröffnung: Diary.“ am 15.02.2027 um 19:00 als Termin, ohne `datum_bis`. Die Gegenprobe im Speicher (Wort „ausstellung“ wieder in `_NICHT_TERMIN`) lässt diesen Termin weg.

### Gleiche `quelle_url` und der Client

Die Live-Adressen derselben Ausstellung fallen nach dem Monatssuffix auseinander. Die Eröffnung zeigt auf `…/diary-sammlung-neu-entdeckt-vi-1`, die Liste auf `…/diary-sammlung-neu-entdeckt-vi`, der Zeitraum der Monatsseite auf `…/diary-sammlung-neu-entdeckt-vi-2`. Titel und Tag unterscheiden sich ebenfalls: Eröffnung 15.02. mit Uhrzeit, Laufzeit ab 16.02. ohne Uhrzeit. `_titel_passt` ist für dieses Paar falsch.

Schritt 1 sucht Titel, Tag und Ort (`database/client.py:837–843`). Die Eröffnung und die Laufzeit treffen sich dort nicht. `laufzeit_derselben_seite` nimmt nur eine neue Laufzeit ohne Uhrzeit und nur eine gespeicherte Laufzeit derselben Quelle und derselben `quelle_url` (`:466–490`); eine Eröffnung mit Uhrzeit ist keine Laufzeit (`:198–201`). `_laufzeit_und_termin` hält Laufzeit und Termin mit Uhrzeit auseinander (`:214–231`). Die Ausnahme D12d greift nur, wenn die gespeicherte Zeile der Eintagestermin ist und die neue Laufzeit von einer Seite kommt, die diese Zeile schon als Quelle hat (`:228–229`). Dieselbe Visit-Seite mit gleichem Titel, Tag und Ort bleibt in `tests/test_laufzeit_seite.py` getrennt (`:98–123`): die Sortierung in Schritt 1 nimmt die Zeile derselben Art zuerst (`client.py:846–859`).

Selbst wenn eine spätere Eröffnung dieselbe Adresse wie die Liste trüge, blieben Titel und meist der Tag verschieden. Eine Verwechslung der Diary-Eröffnung mit der Diary-Laufzeit entsteht mit den heutigen Adressen nicht.

### D3 und E3

Die Visit-Seite führt am 29.12. weiter Titel „Taras Polataiko«. Auf der Suche nach dem alten Czernowitz“, `firstDate` 19.11.2026, `lastDate` 29.01.2027 und Ort „Stiftung Gerhart-Hauptmann-Haus“. Der Visit-Scraper schreibt diesen Ort (`scraper/tier1/visitduesseldorf.py:292–297`, `scraper/tier1/visitduesseldorf_fuehrungen.py:169–178`) und die Laufzeit von `firstDate` bis `lastDate` (`visitduesseldorf.py:253–259`). Die Hauszeile beginnt am 20.11.2026 und heißt „Gerhart Hauptmann Haus“.

Lokal sind `_titel_passt` und `_ort_passt` für dieses Paar wahr. `aehnliches_event` verlangt denselben Tag (`pipeline/deduplication.py:289`) und ist deshalb falsch. `bester_treffer` sieht nur den Tagesbestand (`:550–562`, `client.py:510–518`). Visit läuft vor dem Haus (`main.py:135`, `:172`); der Hausrang wäre besser (`pipeline/quellen_rang.py:29`, `:84`), der andere Beginn verhindert die Übernahme. E3 sieht für diesen Fall die einmalige Aufräum-SQL vor. Schritt 5 ist der vorgesehene Zeitpunkt, nach dem ersten Lauf mit dem neuen Code (`docs/plan-ausstellungen-haeuser-2-2026-12-22.md:80`). Bis dahin bleibt die zweite sichtbare Zeile der geplante Zwischenstand.

Die ausgeblendete Visit-Zeile fängt den nächsten Visit-Lauf, solange Titel, Beginn und Ort gleich bleiben. Schritt 1 filtert `abgelehnt` nicht (`client.py:837–843`). `_ANREICHERBARE_FELDER` enthält `abgelehnt` nicht (`:46–56`); das Update schreibt das Feld nicht zurück (`:947–954`, `:969–970`). `_laufzeitbestand` lässt ausgeblendete Zeilen aus (`:422–423`); der Fang hängt an Schritt 1, wie D3 sagt. Die Zahl der Rausgegangen- und Kulturportal-Tageszeilen in D3 wurde in der Datenbank nicht nachgezählt; E3b gehört zu Schritt 5.

### Tests

`AusstellungenTest` deckt die drei GHH-Fälle der Testliste (`tests/test_gerhart_hauptmann_haus.py:69–108`): drei Laufzeiten ohne Uhrzeit mit den Daten der Liste, Beginn 20.11. bleibt, die November-Monatsseite ergibt keinen Polataiko-Termin, die Februar-Eröffnung bleibt Termin mit Uhrzeit. Dazu kommen Fenster und Einträge ohne `dateEnd` (`:91–95`, `:110–112`). Die Fixture der Liste enthält den abgeschnittenen Diary-Untertitel; der gespeicherte Titel bleibt `h2`. Die Februar-Fixture trägt die Eröffnung und den Zeitraum mit den Live-Adressen.

## Befunde

1. **niedrig** – `scrape()` und der Rückfall „Liste nicht erreichbar → nur Termine“ haben keinen Test (`scraper/tier2/gerhart_hauptmann_haus.py:277–283`). Die Testliste verlangt die Parser-Fälle; die sind abgedeckt. Der Einbau selbst entspricht Schritt 1 und D1.

## Urteil

Die Umsetzung trifft E1, E2, Schritt 1 und D1–D3. Die Visit-Laufzeit gehört nach E3 in die Aufräum-SQL von Schritt 5. Der niedrige Befund hält den Push nicht auf.

pushfähig: ja
