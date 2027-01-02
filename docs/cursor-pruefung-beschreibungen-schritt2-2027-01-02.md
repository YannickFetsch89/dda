# Cursor-Prüfung: Beschreibungen Schritt 2, Fettschrift (02.01.2027)

Geprüft am 02.01.2027 auf `claude/fork-scraper-6874a2`, Commit `3f39ca76`. Grundlage: `docs/plan-beschreibungen-2027-01-01.md`, E8, E9 mit Fassungen 2–4, Abschnitt 8 „Schritt 2“, D7 und D8. Kein Code geändert, kein Probelauf mit der KI, nichts in die Datenbank geschrieben. `python -m unittest tests.test_beschreibungen_schritt2 tests.test_beschreibungen_schritt1 tests.test_beschreibung_quellen tests.test_beschreibung_veranstalter`: 60 Tests grün. `npm test -- tests/beschreibung-fett.test.ts tests/beschreibung.test.ts`: 16 Tests grün. Einzelne Regeln habe ich zusätzlich mit kurzen Aufrufen gegen `pipeline/fett.py`, `web/lib/beschreibung.ts` und `vorjahr_verstoesse` gehalten.

**Ergebnis:** ein Befund niedrig. pushfähig: ja.

## Was hält

### E8: Prüfung der Fettschrift

`pipeline/fett.py` löst Paare `**…**` ohne Sternchen und ohne Zeilenumbruch dazwischen (`:12`). `ohne_fett` behält den Inhalt, entfernt danach jedes übrige `**` und lässt einzelne `*` stehen (`:16–18`). `fett_pruefen` zählt die Paare. Bleibt nach dem Auflösen ein `**`, oder sind es mehr als `MAX_FETT = 8`, fallen alle `**` weg; der übrige Text bleibt (`:26–35`). Genau 8 Paare bleiben stehen. Ein Rest wie `**Wein` entfernt auch die gültigen Paare desselben Textes. `**Künstler*innen**` ist kein gültiges Paar; danach bleibt `Künstler*innen` (`tests/test_beschreibungen_schritt2.py:33–46`).

Der Prompt verlangt 3–6 Hervorhebungen, nie ganze Sätze, höchstens 8, keine Sternchen innerhalb der Paare (`pipeline/beschreibung_quellen.py:365–367`). `umschreiben` ruft `fett_pruefen` nach der letzten Antwort und legt `daten["fett"]` ab (`:655–657`). Die Übernahmeprüfung zerlegt den Text in Wörter aus Buchstaben und Ziffern (`:70–71`); Sternchen ändern die Zählung nicht. Die Vorjahr-Prüfung entfernt `**` vor der Suche (`:601`).

`ohneFett` in `web/lib/beschreibung.ts` macht dieselben zwei Schritte (`:38`, `:44–46`). Dieselben Fälle liefern in Python und TypeScript dasselbe: `**a** **b` → `a b`, `x ** y` → `x  y`, `**Zeile\nzwei**` → `Zeile\nzwei`, Gender-Sternchen bleiben, `***x***` → `*x*`.

### E9: Schreibwege

Scraper-Texte verlieren `**` in `events_speichern`, bevor der Abgleich beginnt (`database/client.py:643–645`, `:863–864`). `_anreicherungs_update_bauen` entfernt `**` aus dem neuen Text und lässt die Eingabe unverändert (`:298–300`). `quellen_nachziehen` baut die Änderung über dieselbe Funktion (`pipeline/quellen_nachziehen.py:14–16`, `:156`). Die Freigabe einer Meldung schreibt `kuerzen(ohneFett(w.beschreibung))` (`web/app/api/admin/meldungen/route.ts:167`).

`beschreibung_quellen.py` schreibt direkt in die Tabelle und lässt `**` stehen (`:817`, `:1087`). Die Redaktion speichert den Text aus dem Admin-Feld unverändert (`web/lib/admin/events.ts:144`, `:184–194`). Die Kategorisierung schreibt nur `''`.

### E9: Klartext

Die Eventseite zeigt Fett (`web/app/event/[kategorie]/[slug]/page.tsx:334`). Meta-Description und JSON-LD gehen über `kurzBeschreibung` bzw. `ohneFett` (`:79`, `web/lib/json-ld.ts:156`). Startseite, Wochenende und Entdecken kürzen mit `kurzBeschreibung`. Suche, Themen, Längenwertung, Sprachhinweis und Stammformat nutzen `ohneFett` (`web/lib/ableitungen.ts:62`, `:166`, `:211`, `:567`, `:573`). Symbolbild und Magazin-Auswahl ebenfalls (`web/lib/symbolbild.ts:143`, `web/lib/magazin-auswahl.ts:66`). Social `kurzBeschreibung` ruft zuerst `ohneFett` (`web/lib/social/konfig.ts:10–11`); die Auswahl-Route füllt `beschreibung_kurz` darüber (`web/app/api/intern/social-auswahl/route.ts:172`). Bekanntheit, Unterkategorien und der Club-Kalender im Prompt nutzen `ohne_fett` (`pipeline/bekanntheit.py:73`, `pipeline/unterkategorien.py:83`, `scraper/orte/clubs_profil.py:388`). Magazin-Python liest die schon bereinigten Kandidaten.

Mails (Meldung, Geburtstag) und die App-Hülle tragen keinen Event-Rohtext nach außen. Die Geburtstags-Tipps enthalten Titel, Ort, Uhrzeit und Pfad.

D7: Kneipen-JSON-LD gibt `ohneFett(o.beschreibung)` aus (`web/lib/kneipen-json-ld.ts:58`).

### Wächter-Test

Der Test sammelt Zeilen mit `.beschreibung` in `web/app`, `web/lib` und `web/components` (`web/tests/beschreibung-fett.test.ts:96–111`). Eine Zeile gilt, wenn sie `ohneFett(`, `kurzBeschreibung(` oder `<BeschreibungText ` enthält oder in der Erlaubnisliste steht. Veraltete Einträge fallen auf (`:114–117`). Die Liste nennt Laden, Admin-Textfelder, Orte, Spielplätze, Magazin, Kennzahlen und Kommentarzeilen, jeweils mit Grund (`:59–83`). Die Einträge zu Startseite, Wochenende und Entdecken sind entbehrlich, weil dieselben Zeilen schon `kurzBeschreibung` enthalten. `app/guides/` ist weit gefasst und trifft heute Ortstexte.

## Befunde

### Niedrig

**1. D8 schließt die genannten Beispiele, die neue Spanne trifft aber zeitlose Zahlenbereiche, und ein Rest von Restpunkt 7 bleibt.** Die bloße Spanne `10–18` und `10-18` wird gefunden (`pipeline/beschreibung_quellen.py:575–576`). `FSK ab 12.`, `Kinder ab 3.`, `Für Kinder von 6 bis 12.`, `Für Jugendliche 12–16.`, `Um 3 Säle erweitert.`, `30-40 Werke` und `Jeden Monat ein Konzert.` bleiben frei (`tests/test_beschreibungen_schritt1.py:239–242`). Dieselbe neue Spanne trifft ohne Zeitbedeutung: „Saal 1-2.“, „für 6-12.“, „Platz 3-4.“, „Kapitel 3-4.“, „Die Nummer 10-18 der Reihe.“ Die Ausnahme für ein großgeschriebenes Wort greift nur bei dieser Schreibung; „um 3 säle erweitert.“ und „30-40 werke.“ bleiben Fund. Weiter Fund, wie in Restpunkt 7 der dritten Nachprüfung: „Ab 18 erlaubt.“, „Klasse 5 bis 8.“, „Saal 2 bis 4.“ Bei `vorjahr = true` führt der Fund nur zur Nachbesserung.

## Antworten auf die Prüffragen

- `fett_pruefen` hält Rest-`**`, höchstens 8 Paare und den übrigen Text. `ohne_fett` und `ohneFett` stimmen überein.
- Scraper-Texte verlieren `**` beim Speichern und im Handweg `quellen_nachziehen`. Meldetexte verlieren sie bei der Freigabe. `beschreibung_quellen.py` und die Redaktion behalten `**`. Die geprüften Klartext-Stellen auf Website, in den Python-Jobs, Social, Mails und der App-Hülle geben keinen Event-Rohtext mit `**` aus.
- Die Erlaubnisliste ist begründet. `app/guides/` ist der weiteste Eintrag und trifft heute keine Event-Texte.
- D8 findet die bloße Spanne `10–18`. Die genannten Altersangaben, `um 3 Säle`, `30-40 Werke` und `jeden Monat` bleiben frei. Die neue Spanne trifft zeitlose Zahlenbereiche; `Ab 18 erlaubt.`, `Klasse 5 bis 8.` und `Saal 2 bis 4.` bleiben Fund (Befund 1).

pushfähig: ja
