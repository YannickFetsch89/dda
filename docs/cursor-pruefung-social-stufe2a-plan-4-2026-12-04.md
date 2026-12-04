# Cursor-Prüfung 4 – Bauplan Social Stufe 2a, fünfte Fassung, 04.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md` (Abschnitte 2–8 gegen F1–F20, dazu F14–F20) gegen `web/lib/social/pruefen.ts`, `takt.ts`, `schnappschuss.ts`, `auswahl.ts`, `web/app/api/intern/social-auswahl/route.ts`, `web/lib/admin/social.ts`, `web/app/api/admin/social/route.ts`, `pipeline/social.py` und `database/social_2026-11-30.sql`. Kein Code geändert.

Abschnitt 2 stimmt mit F7, F18 und F2 überein (Mittwoch `auto`, Story-Titel, Papierschnitt). Abschnitt 4 stimmt mit F8a überein (`titel` bleibt der Event-Titel, Aufhänger im Feld `aufhaenger`). Abschnitt 5 nennt `postEvents` (F14) und die Hinweise aus F4a, F16 und F19. Die Sätze in Abschnitt 10, die davon abweichen, stehen in Befund 3.

## Ergebnis der Fragen

**F14.** Ja. `postEvents` nimmt zuerst die `event`-Folien in ihrer Reihenfolge, danach nur Events, die ausschließlich auf einer Mehrbild-Folie stehen, ohne Doppelte. Collage und Liste sind eine Teilmenge der `event`-Folien (F14, gekoppelt über F12), die Zeitleiste hat je Schritt eine `event`-Folie. Damit ist die Liste eines R2-Posts genau die `event`-Folien. R6 hat keine `event`-Folie, `event_ids` sind die drei Beispiele. `admin_social_freigeben` kopiert nach der Prüfung `event_ids` und Folien des Karussells (`social_2026-11-30.sql:355-357`); das Karussell steht dann auf `bereit` oder `gepostet`. `freigabeSperre` soll die beiden gespeicherten `event_ids` vergleichen. Beide Seiten entstehen mit `postEvents`, eine Collage macht die Listen nicht mehr verschieden lang. Eine umsortierte `event`-Folie ändert die Liste des Karussells sofort; das Reel behält die alte, bis der Job es neu schreibt, und die Sperre greift.

**F15, eigener Post und „Neu erzeugen“.** Die eigene Post-ID reicht dafür. Der Job kennt die Zeile, bevor er die Route ruft (`social.py`, `post_am` bzw. `post_id` bei „Neu erzeugen“). Die Route lässt diese ID aus der Sperre. Ein unbearbeiteter Vorschlag und ein neu erzeugter Post sperren sich damit nicht selbst.

**F17, hängendes Reel.** Ein Reel in `wird_gepostet`, `container_wartet`, `teilweise` oder `gepostet` trifft `--neu-aufbauen` nicht: `social_vorschlag_setzen` schreibt nur bei `status = vorschlag` und `bearbeitet_am IS NULL` (`sql:185-192`). Die Freigabe eines Reels liest ein Karussell, das schon `bereit` ist; diesen Stand fasst der Neuaufbau nicht an, und die SQL-Freigabe setzt die Folien des Reels danach aus genau diesem Karussell.

**F18/F8a.** Ja, mit Abschnitt 4 und F8a. Die Vorab-Prüfung vergleicht nur `titel` einer `event`-Folie mit dem aktuellen Event-Titel (`pruefen.ts:59-60`). Der Aufhänger steht bei R1 in `aufhaenger`, der Event-Titel bleibt in `titel`. Story-Titel liegen auf `titel`, `plakat` oder `papier`, nicht auf einer Event-Folie; ein geänderter Event-Titel löst den Hinweis dort nicht aus. Der Schnappschuss zeichnet die Folie, wie sie gespeichert ist. Der Admin ändert den Aufhänger über die Freigabe-Liste, nicht das Feld `titel`.

## Befunde

### 1 · mittel · Plan F15; `web/app/api/intern/social-auswahl/route.ts:61-68`; `web/lib/social/auswahl.ts:88-91` und `:113`

**Befund.** Die eigene Post-ID löst zwei der vier Fälle. Zwei andere sperrt die neue Regel mit.

- Das Reel trägt dieselben `event_ids` wie das Donnerstags-Karussell. Die heutige Abfrage zählt jeden Post, der keine Story ist, also auch das Reel. F15 erweitert diese Abfrage um `vorschlag` und um das Fenster [Posttag − 14 Tage, Posttag + 7 Tage] und nimmt nur Stories aus. Das Freitags-Reel liegt in diesem Fenster. Der Donnerstag lässt beim Auffrischen die eigene ID weg, sieht seine Events aber am Reel und wählt andere. Am nächsten Tag kopiert das Reel die neue Auswahl. Die Events wechseln täglich, bis jemand freigibt.
- Wochenvorschau und Monats-Tipps bekommen ihre Events aus dem Beitrag (`auswahl.ts:88-91`). `waehlen` wendet die Feed-Sperre danach auf jeden Nicht-Story-Slot an (`auswahl.ts:113`). Ein späterer Vorschlag im Fenster +7 Tage streicht Events aus dem Beitrag, sobald der Magazin-Post unbearbeitet neu gerechnet wird. Die eigene Post-ID des Magazin-Posts ändert daran nichts. Der Beitrag und das Karussell laufen auseinander. Heute passiert das nicht, weil Vorschläge noch nicht zählen.

**Vorschlag.** Die Sperre zählt nur `typ` `feed` und `karussell`, nicht das Reel und nicht die Stories. `wochenvorschau` und `monats-tipps` lässt die Sperre aus: die Events kommen aus dem Beitrag, abgesagt, sensibel und ohne Bild fallen weiter weg. Test: Donnerstag mit schon angelegtem Reel behält seine Events; ein Event aus dem Wochenvorschau-Beitrag bleibt im Karussell, auch wenn der Dienstag-Vorschlag es enthält.

### 2 · mittel · Plan Abschnitt 6, letzter Satz, und F16; `pipeline/social.py:337-350` und `:667-671`

**Befund.** F16 zählt unbearbeitete R6-Vorschläge täglich neu und schreibt die Folie neu, wenn sich Zahl oder Balken ändern, ohne Modellaufruf. Abschnitt 6 lässt „gleiche Events → kein neuer Text“ wie heute. `folien_aenderung` sieht nur Folien mit `art === "event"`. R6 hat keine. Bleiben die drei Beispiele dieselben, sind die `event_ids` gleich, der Vergleich liefert `keine`, und der Job schreibt nichts (`social.py:667-671`). Die neue Zahl erreicht die Folie nicht.

Ändert sich bei gleich bleibenden Beispielen Datum, Uhrzeit oder Ort, bleibt auch die Caption stehen. F1a prüft diese Felder an `zahl.beispiele` wie an einer Event-Folie. Nach der Freigabe setzt der Takt den Post auf `fehler`, statt dass der tägliche Lauf den Text vorher neu schreibt. Bei echten Event-Folien tut der Job das schon (`TEXT_STAND` in `folien_aenderung`).

Die Freigabe selbst verträgt sich mit dem Lauf. `social_vorschlag_setzen` lässt einen Post los, der nicht mehr `vorschlag` ist oder `bearbeitet_am` hat. Ein Stand, der schon `bereit` ist, wird nicht überschrieben.

**Vorschlag.** Bei gleichen `event_ids` die `zahl`-Folie extra vergleichen. Neue Zahl oder neue Balken: Folie schreiben, Caption behalten, kein Modellaufruf. Neue Beispiele oder geändertes Datum, geänderte Uhrzeit oder geänderter Ort eines Beispiels: Caption neu, wie bei einer Event-Folie. Der Satz in Abschnitt 5, die R6-Zahlen würden nicht neu geprüft, gilt nur für die Vorab-Prüfung nach der Freigabe.

### 3 · gering · Plan F1 (Zeilen 172–173 und 184), F8 (Zeilen 227–228), F12 (letzte Aufzählung); dagegen Abschnitt 4, Abschnitt 5 und F8a, F14

**Befund.** Drei ältere Sätze in Abschnitt 10 beschreiben einen anderen Stand als die Abschnitte 2–8 und die späteren Festlegungen. Zeile 158 sagt, die Festlegungen gingen den Abschnitten 2–7 vor; Zeile 3 sagt, die Abschnitte 2–8 seien der angeglichene Stand und Abschnitt 10 der Verlauf.

- F1: `event_ids` und `/links` nutzen nur `folienEvents`. F12 berechnet `event_ids` aus `folienEvents` aller Folien. Das zählt Collage-Events ein zweites Mal. F14 und Abschnitt 5 nutzen `postEvents`.
- F1, Tabelle R1: „Aufhänger als Titel“. F8 legt den Aufhänger bei R1 in `titel`. F8a und Abschnitt 4 lassen in `titel` den Event-Titel und legen den Aufhänger nach `aufhaenger`. Folgt jemand F8, sieht die Vorab-Prüfung den Aufhänger als geänderten Event-Titel.

**Vorschlag.** In F1, F8 und F12 die drei Sätze auf `postEvents` und F8a umstellen. Den Satz „gehen vor“ auf F14, F8a und F15–F20 beziehen, wo sie die älteren Festlegungen ablösen.

### 4 · gering · Plan F17; `social_vorschlag_setzen` (`sql:185-192`); Freigabe-Route `route.ts:83-102`

**Befund.** Freigegebene Posts und ein hängendes Reel bleiben, wie F17 sagt. Ein Vorschlag, dessen Freigabe gerade läuft, nicht. Die Route liest die Folien, zeichnet den Schnappschuss und ruft dann die SQL-Freigabe. Der Neuaufbau schreibt in dieser Zeit neue Folien, lässt `bearbeitet_am` und `version` aber stehen. Die Freigabe prüft nur diese beiden und den Status `vorschlag`. Sie speichert die Bilder des alten Stands zu den Folien des neuen. Dieselbe Lücke hat der tägliche Lauf schon; `--neu-aufbauen` trifft alle unbearbeiteten Vorschläge auf einmal, direkt wenn der Admin nach dem Deploy hinschaut (Schritt 6).

Die Angabe „einmal etwa 6 Modellaufrufe“ passt: Texte brauchen Tipp der Woche, Mittwoch, Wochenende und höchstens die zwei Magazin-Slots, ein zweiter Versuch bei Rot. Stories und das Reel rufen das Modell nicht.

**Vorschlag.** `--neu-aufbauen` in derselben Zeitfolge wie der Tageslauf, das Reel nach seinem Karussell. Die Freigabe bricht ab, wenn `geaendert_am` neuer ist als der gelesene Stand. Den einmaligen Lauf starten, bevor im Admin freigegeben wird.

### 5 · gering · Plan Abschnitt 3, Zeilen R3, R5 und R6

**Befund.** Zwei Randfälle bleiben offen.

- R3 („Beginn ≥ 18:00“) und R5 („ab 17 Uhr“) sagen nicht, dass eine fehlende Uhrzeit die Bedingung verfehlt. R6 ist darüber hinaus: `wochenendProgramm` verlangt eine Uhrzeit (`ableitungen.ts:344`).
- R6 ist „nie leer“ und nennt drei Beispiele. Ein Wochenende mit keinem oder mit einem Event hat keine drei Beispiele. Folie und Caption dafür stehen nicht da.

Feiertage, der 1.–3. des Monats und die Sommerzeit brauchen keine weitere Regel. Leere Slots entfallen nach der Mindestzahl, die Monats-Tipps bleiben am 1.–3., die Uhrzeiten 08:30, 12:00, 17:00 und 18:00 liegen außerhalb der Umstellung im März. Der Samstag mit drei Stories bleibt unter dem Meta-Tageslimit (50–100 Veröffentlichungen). Die Auswahl-Route bleibt bei höchstens 40 Bildprüfungen je Slot; der Workflow hat 30 Minuten.

**Vorschlag.** Fehlende Uhrzeit zählt weder als „ab 18:00“ noch als „ab 17:00“. R6 mit weniger als drei Events: Zahl und Balken wie gezählt, Caption nennt so viele Beispiele, wie es gibt, auch null.

## Gesamturteil

**Freigabefähig: nein.**

F14 passt zur SQL-Freigabe, zur Reel-Sperre und zur Kopplung Liste gegen Event-Folie. Die eigene Post-ID hält Auffrischen und „Neu erzeugen“ aus der Selbstsperre. Story-Titel und das Aufhänger-Feld vertragen sich mit Vorab-Prüfung, Schnappschuss und Admin. Offen sind die Feed-Sperre (Reel und Magazin-Slots) und die tägliche R6-Neuzählung, die der Kurzschluss „gleiche Events“ schluckt. Eine Entscheidung des Auftraggebers fehlt nicht: die beiden Punkte sind Festlegungen, die der Plan noch gegen den Code ziehen muss.
