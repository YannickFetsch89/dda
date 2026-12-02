# Cursor-Prüfung 2 – Bauplan Social Stufe 2a, zweite Fassung, 02.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md`, Abschnitt 10 (F1–F11), gegen `docs/cursor-pruefung-social-stufe2a-plan-2026-12-02.md`, den bestehenden Code und `database/social_2026-11-30.sql`. Kein Code geändert. Abschnitt 10 geht den Abschnitten 2–7 vor. Die dort stehen gebliebenen Sätze (Kalenderwoche, „beide letzten Posts“, Serienwahl im Job) sind damit außer Kraft und hier kein eigener Befund.

## Stand der Befunde aus Bericht 1

| Befund | Stand | Begründung |
|---|---|---|
| 1 Folienmodell | teilweise | F1 legt Arten, Folgen und die Fehlerregel fest. `folienEvents` erfasst `collage.bilder`, `liste.punkte`, `zeitleiste.schritte` und `zahl.beispiele`. Das Kopfbild hat kein `event_id`. Eingebettete Events haben kein Datum und keinen Ort. Die Regel „ganzer Post `fehler`“ passt zum Automaten nur vor dem ersten Kanal. |
| 2 Route entscheidet | gelöst | F2: nur die Antwort der Route setzt `serie` und `typ`. Auffrischen bleibt an `status = vorschlag` und `bearbeitet_am IS NULL` (`social_2026-11-30.sql:185-192`). Ein Post mit Schnappschuss ist `freigegeben` oder `bereit` und wird nicht angefasst. Das Reel hängt an `wochenende`, nicht an `mitte-woche`. Der Typwechsel R4/R6 hat kein Reel. |
| 3 R6-Zählung | gelöst | F3 zählt `wochenendProgramm` und nimmt die Sensibel-Menge heraus. Das ist die Wochenendseite, plus diese eine Social-Regel. Die drei Beispiele werden `event_ids` und `zahl.beispiele`. |
| 4 Rotation | teilweise | F4 ist die Konzeptregel: nicht das Layout des unmittelbar vorigen Feed-Posts. Statusliste und Reihenfolge im Lauf sind klar. „Neu erzeugen“ und eine geänderte Postzeit sind es nicht. Das Ersatz-Layout „Plakat mit Bild“ widerspricht F1. |
| 5 `story_auto` | gelöst | F5: nur `story-heute`. Last Minute und Stadtteil bleiben `vorschlag` und stehen in der Erinnerungsmail. |
| 6 Slot-Listen | gelöst | F6 nennt SQL, Wochenplan, `auswahl.ts`, `SLOT_TEXT`, `social.py` und `social.yml`, plus einen Test, der die Listen vergleicht, und den Selbsttest R4 → R6. |
| 7 Aufhänger | gelöst | F8: Text der ersten Folie, höchstens 60 Zeichen, nur dieses Feld in `aenderungenPruefen`. F9 erweitert die Gratis-Prüfung um „nichts kosten“, „ohne Eintritt“, „0 €“, „umsonst“ und erlaubt sie bei R4 nur, wenn alle Events kostenlos sind. |
| 8 ISO-Woche | gelöst, ersetzt | F7 wirft die Kalenderwoche weg. Die neue Zählung hat einen eigenen Fehler, siehe Befund 1 unten. |
| 9 Warteschlange und Datei | gelöst | F10: Bilder nacheinander, jedes in eigenem `mitBildPlatz`, danach erst `folieRendern`. F11: Kopie nach `web/public/social/` und Positivliste, S6. |

## Befunde

### 1 · mittel · Plan Abschnitt 10, F7

**Befund.** Die Zählung „Wochen seit Montag, dem 4. Januar 2027, modulo 2“ liegt für den ganzen Dezember 2026 in der Zukunft. Der 2. Dezember 2026 gehört zur Woche von Montag, dem 30. November, das sind minus 5 Wochen. Die Route rechnet in TypeScript. Dort ist `(-5) % 2` gleich `-1`, nicht `1` wie in Python. Weder `0` noch `1`, also weder R4 noch R6. F7 sagt auch nicht, dass vom Montag der Post-Woche gezählt wird. Vom Mittwoch aus sind es 33 Tage, keine ganze Woche. Der Test „Wochenwechsel 2027/2028“ prüft die Zeit nach dem Stichtag, nicht den Dezember 2026.

**Vorschlag.** Vom Montag der Post-Woche zählen und den Rest positiv machen (`((n % 2) + 2) % 2`). Einen Test auf Mittwoch, den 2. Dezember 2026, und auf Mittwoch, den 6. Januar 2027, legen: erst R4 oder R6, dann das andere.

### 2 · mittel · Plan Abschnitt 10, F1 und F4

**Befund.** F4 setzt als Ersatz für R1 „L3 als Plakat mit Bild unten“. F1 definiert `plakat` als reine Grafik ohne Event und ohne Bild. Dieselbe Folienart kann nicht beides sein. Ein Bild auf dem Plakat hätte keinen Eintrag, den `folienEvents` prüft.

**Vorschlag.** Entweder das Ersatz-Layout ist eine `event`-Folie im Layout L1, oder `plakat` bleibt ohne Bild und der Ersatz für R1 ist eine zweite `event`-Folie. Kein Bild ohne `event_id`.

### 3 · mittel · Plan Abschnitt 10, F1; `web/lib/admin/social.ts:74`

**Befund.** Drei Lücken im Folienmodell:

- Das Kopfbild der Zeitleiste ist „eines der Events“, hat aber kein Feld `event_id`. `folienEvents` kann es nur treffen, wenn es eines der `schritte[].event_id` ist. Das steht so nicht da.
- `bilder[]`, `schritte[]` und `beispiele[]` speichern kein Datum und keinen Ort. Die Vorab-Prüfung erkennt „Datum oder Ort geändert“ nur an gespeicherten Werten (`pruefen.ts`). Bei R2 und R4 hängt das davon ab, ob die Events der Collage oder Liste dieselben sind wie die `event`-Folien. Das sagt F1 nicht. Bei R6 gibt es nur `beispiele`, keine `event`-Folie.
- `aenderungenPruefen` verlangt heute mindestens eine Folie mit `art === "event"`. R6 ist nur `zahl` und würde beim Speichern abgelehnt. Abschnitt 5 erlaubt außerdem, Liste und Collage zu kürzen. F4 verbietet nur, die Titel-Folie als Ganzes zu entfernen. Ein gelöschter Listenpunkt ohne die passende `event`-Folie lässt das Event auf der anderen Folie stehen.

**Vorschlag.** Kopfbild: `event_id` eines der drei Schritte, sonst nichts. An jedem eingebetteten Event `datum` und `ort` speichern, auch an `beispiele`. Collage- und Listen-Events sind genau die Events der folgenden `event`-Folien. Kürzen entfernt Punkt und `event`-Folie gemeinsam und baut `event_ids` neu. Die Admin-Prüfung akzeptiert eine Inhaltsfolie (`event`, `collage`, `liste`, `zeitleiste`, `zahl`) statt zwingend `art === "event"`.

### 4 · gering · Plan Abschnitt 10, F1; `web/lib/social/takt.ts:120-124`

**Befund.** „Mehrbild-Folie → ganzer Post `fehler`“ passt, solange die Prüfung die heutige Vorab-Prüfung bleibt: sie läuft nur, bevor irgendeine Folie veröffentlicht ist. Eine Story, die schon `teilweise` ist, hat Folien online. Sie auf `fehler` zu setzen würde den Automaten verletzen. Die live gegangenen Folien blieben stehen, der Status sagte „Fehler“. F1 sagt „egal ob Story oder Feed“ und nennt `teilweise` nicht.

**Vorschlag.** Den Satz ergänzen: die Regel gilt nur in der Vorab-Prüfung vor dem ersten Kanal. Ist schon eine Folie online, bleibt der Post `teilweise`. Fertige Folien werden nicht neu gepostet. Eine Mehrbild-Folie, die erst im zweiten Takt auffiele, wird übersprungen oder der Rest bleibt `teilweise`, nicht `fehler`.

### 5 · gering · Plan Abschnitt 10, F4

**Befund.** „Neu erzeugen“ ist eindeutig, wenn der Post sich nicht selbst als Vorgänger sieht. F4 sagt das nicht. Eine Abfrage „letzter Feed-Post“ trifft beim neuesten Post ihn selbst und würde das Layout bei jedem Neu-Erzeugen umschalten. Eine geänderte Postzeit im Admin sortiert den Post vor einen anderen. `bearbeitet_am` sperrt das Auffrischen, das Layout bleibt. Danach können zwei Nachbarn dasselbe Titel-Layout haben, ohne dass es jemand merkt.

**Vorschlag.** Der Vorgänger ist der Feed-Post mit dem nächsten kleineren `geplant_fuer` und einer anderen `id`. Ändert der Admin die Postzeit, prüft die Oberfläche die Regel und lehnt ab oder setzt das Ersatz-Layout, solange der Post noch `vorschlag` ist.

## Gesamturteil

**Freigabefähig: nein.**

F2, F3, F5, F6, F8, F9, F10 und F11 sind dicht. Der Typ eines Posts mit Schnappschuss oder mit daran hängendem Reel wechselt nicht. Offen bleiben die Wochenzählung vor dem 4. Januar 2027, das Plakat mit Bild und die fehlenden Felder in `folienEvents`. Das sind drei Sätze in Abschnitt 10, dann kann der Bau starten.
