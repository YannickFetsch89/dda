# Cursor-Prüfung: Social Stufe 2a, Umsetzung (07.12.2026)

Grundlage: elfte Fassung von `docs/plan-social-stufe2a-2026-12-02.md` (F1–F39),
`database/social_stufe2a_2026-12-07.sql` (ausgeführt), Stufe 1 und die Entwürfe.
Commits `3eaf2c5`, `0734711`, `9f66b2c`, `1c0baa0`, `7d8028b` im Worktree `DD-social`.
Kein Code geändert.

## Befunde

### 1. gering · `database/social_2026-11-30.sql` (`social_faellige`, Sortierung nur nach `geplant_fuer`) · Takt ohne Serien-Reihenfolge

F35 verlangt bei gleichem `geplant_fuer` die Slot-Reihenfolge auch für den Takt.
`social_faellige` sortiert weiter nur nach `geplant_fuer`; das SQL vom 07.12. ändert die Funktion nicht.
Die Rotation im Job hat den Gleichstand (`pipeline/social.py`, `vorgaenger`).
Im Standardplan gibt es keine zwei Feed-Posts in derselben Minute, der Gleichstand trifft also nur nach einer Änderung der Uhrzeiten im Admin.

Vorschlag: die Sortierung im Aufräum-SQL ergänzen, das ohnehin die alte Freigabe-Funktion entfernt. Vorher nicht nötig.

### 2. gering · `pipeline/social.py`, `GRAFIK_FELDER` · Unterzeile der Zahl fehlt im Bild-Vergleich

F22 zählt `zahl.unter` zu den Grafikfeldern. Verglichen werden `zahl` und `balken`, nicht `unter`.
Ändert sich nur diese Zeile, liefert `folien_aenderung` „keine“ und der Vorschlag bleibt stehen.
Die Vorab-Prüfung liest `unter` nicht. Datum, Uhrzeit, Ort, Titel, Preis und Bildadresse lösen „text“ oder „bild“ aus; fällt ein Event weg, ändern sich die `event_ids` und der Kurzschluss gilt nicht.
Bei „bild“ bleiben Caption, Prüfung, `warum`, Aufhänger, Collage-Titel und Listen-Unterzeile erhalten.

Vorschlag: `unter` bei `zahl` in `GRAFIK_FELDER` aufnehmen. Kein Blocker, die Unterzeile hängt am festen Posttag und ändert sich im täglichen Lauf nicht.

### 3. gering · `web/lib/daten.ts`, `sensibelIdsLaden` · leere Sensibel-Menge wird gecacht

Die Funktion trägt `use cache` (veraltet nach 5 Minuten, neu nach 10, Ablauf nach einer Stunde).
Ein Lesefehler liefert `[]`, dieselbe Antwort wie eine leere Menge, und diese Antwort bleibt im Cache.
`/wochenende` zieht die Menge ab und zeigt den Satz nur bei echten Daten (`quelle === "supabase"`).
Schlägt nur die Sensibel-Abfrage fehl, ist der Satz zu hoch, bis der Cache abläuft.
Der Seitenaufbau wirft dabei nicht: ohne Datenbank ist der Pool ein Beispiel und der Satz entfällt.
Die Auswahl-Route nutzt die andere Funktion und antwortet bei einem Lesefehler mit 503, der Post zählt dann nicht falsch.

Vorschlag: einen Fehler nicht cachen oder den Satz weglassen, wenn die Menge nicht lesbar war. Der Post selbst ist davon nicht betroffen.

### 4. gering · Tests · der leere Stadtteil aus F39 hat keinen Fall

`stadtteilGruppen` lässt einen leeren `stadtteil` aus und verlangt drei Events ab 17 Uhr; der Samstag entfällt sonst.
Den im Plan genannten Fall (fünf Abend-Events ohne Stadtteil, zwei in Flingern) gibt es in `web/tests` nicht.
Ebenfalls ohne eigenen Fall: ein Preis nur als Wort („zehn Euro“) in `unterZehn`. Die Funktion geht über `preisBetrag` und nimmt ihn nicht als unter 10 €.
Gemeinsame Fälle für Wochenindex und `postEvents` lesen TypeScript und Python aus `web/tests/fixtures/social-gemeinsam.json`.

Vorschlag: den F39-Fall und einen Preis ohne Ziffer in `social-serien.test.ts` ergänzen.

## Geprüft, ohne Befund

1. **Jedes Event, jede Folie.** `vorabPruefen` geht über `folienEvents`: Collage, Liste, Zeitleiste samt Kopfbild, Zahl-Beispiele. Ein Fehler auf einer Mehrbild-Folie macht den Post ungültig, auch in der Story. Der Takt ruft das vor dem ersten Kanal und vor dem Story-Schnappschuss auf. Der Schnappschuss holt jedes Bild aus `bildBedarf` (Event, Collage, Liste, Kopfbild) einzeln, prüft Host und Mindestgröße und rendert danach in einem eigenen `mitBildPlatz`. Die Aufrufe liegen nacheinander, nicht ineinander. Zahl, Plakat und Papier haben kein Event-Foto.

2. **Ranglisten und Rückfälle.** R2 mit weniger als vier Gratis-Events wird klassisch, R4 ohne genug Events wird R6, R6 unter 20 entfällt, R5 ohne Stadtteil mit drei Bildern entfällt. Ohne Uhrzeit kommt ein Event nicht in die Tagesrangliste und erfüllt weder 17 Uhr noch 18 Uhr. Mehrtages-Events zählen über den Fokustag. Die Feed-Sperre gilt für Feed und Karussell, einschließlich Vorschlägen, im Fenster Tag − 14 bis Tag + 7, ohne den eigenen Slot am selben Tag und ohne Magazin-Slots.

3. **Rotation und Serie.** Ersatzlayouts: Vollbild wird Standard, Collage wird Titel, Liste rutscht hinter einen Titel, Zahl wird ein Plakat mit der Zahl. Klassisch, Magazin und Papier bleiben. Der Vorgänger ist der jüngste andere Feed-Post, bei gleichem Zeitpunkt die Slot-Reihenfolge, auch aus demselben Lauf. Mittwoch ist in geraden Wochen R4 und in ungeraden R6, gerechnet in ganzen Wochen ab dem 30.11.2026. Die Story-Titel folgen der festen Phase (Mo Titel, Di Plakat, Mi Titel, Do Plakat, Fr/Sa Papier, So Titel). `neu_aufbauen` hängt nur an, wenn die Workflow-Eingabe genau `true` ist.

4. **Aufhänger.** Der Job prüft Länge (60), Links, Hashtags, Emojis, Daten, Uhrzeiten und Zählungen wie die Captions. „Gratis“ in der R4-Unterzeile nur, wenn jedes Event der Liste kostenlos ist; der Listentitel ist fest. Im Admin sind Aufhänger, Collage-Titel und Unterzeile von Liste und Zahl änderbar, die erste Folie nicht. Liste und Collage folgen den Event-Folien (mindestens 3 bzw. 2). Die Zeitleiste nur über „Neu erzeugen“. `event_ids` kommen aus `postEvents`. Die Reel-Sperre vergleicht die gespeicherten IDs.

5. **SQL.** Neue Slots und die Spalte `serie` sind im ausgeführten Skript. `social_vorschlag_setzen` überschreibt nur `status = vorschlag` und `bearbeitet_am IS NULL` und setzt dabei `geaendert_am`. Die Freigabe mit fünf Parametern hat keinen Standardwert und bricht bei abweichendem `geaendert_am` ab; die Route übergibt den gelesenen Wert und löscht die Version, wenn die Funktion ablehnt. Die alte Funktion mit vier Parametern wird nicht gelöscht. Der Wochenplan hängt die drei neuen Slots an und setzt `monats-tipps` nur von 18:00 auf 20:00.

6. **Vergleich im Job.** Keine Änderung, die weder „bild“ noch „text“ auslöst und danach die Vorab-Prüfung scheitern lässt. Siehe Befund 2 für die Unterzeile der Zahl.

7. **`/wochenende`.** Dieselbe Funktion `wochenendZahlen` wie der Post, mit der gecachten Sensibel-Menge. Verhalten bei Fehler und beim Seitenaufbau: Befund 3.

8. **Tests.** Die gemeinsamen Fälle, die Rückfälle, die Rotation, der Preiswechsel 0 € → 9 € und der Neuaufbau sind abgedeckt. Offen: Befund 4.

## Gesamturteil

abnahmefähig für Deploy im Modus vorschau: **ja**

Die vier Befunde sind gering. Sie ändern nicht, welcher Post entsteht, welche Events darauf stehen oder ob eine Freigabe einen veralteten Vorschlag überschreibt.
Wie im Plan bleiben vor dem Deploy (Schritt 6) die beiden Punkte offen, die den Bau nicht blockieren: `story_auto` steht in der Datenbank auf aus, und die Abnahme-Woche von Stufe 1 sollte abgeschlossen sein, bevor die neue Website live geht.
