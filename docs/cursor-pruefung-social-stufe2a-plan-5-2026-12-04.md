# Cursor-Prüfung 5 – Bauplan Social Stufe 2a, sechste Fassung, 04.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md` (F21–F26, Abschnitte 3, 5, 6 und 8) gegen `docs/cursor-pruefung-social-stufe2a-plan-4-2026-12-04.md`, `web/lib/social/auswahl.ts`, `pruefen.ts`, `pipeline/social.py`, `web/lib/ableitungen.ts`, `web/app/wochenende/page.tsx` und `database/social_2026-11-30.sql`. Kein Code geändert. Der Kopf legt den Vorrang fest: Abschnitt 10, darin die spätere Festlegung.

## Stand der Befunde aus Bericht 4

| Befund | Stand | Begründung |
|---|---|---|
| 1 Feed-Sperre (mittel) | gelöst | F21 zählt nur `feed` und `karussell`, nicht das Reel und nicht die Stories, und lässt die eigene Post-ID weg. Wochenvorschau und Monats-Tipps werden nicht gefiltert und zählen weiter für die anderen Slots. Abschnitt 3 verweist darauf. |
| 2 R6-Neuzählung (mittel) | gelöst | F22 vergleicht jedes Event aus `folienEvents` und die Grafikfelder. Neue Zahl bei gleichen Beispielen ist `bild` (Folie neu, Caption bleibt). Geänderter Stand eines Beispiels ist `text` (neue Caption). Abschnitt 6 verweist auf F22. |
| 3 Altsätze (gering) | teilweise | F8 und F12 nennen `aufhaenger` und `postEvents`. F1 trennt Vorab-Prüfung (`folienEvents`) und `event_ids` (`postEvents`). In der Folgentabelle von F1 steht bei R1 weiter „Aufhänger als Titel“. |
| 4 Freigabe-Rennen (gering) | teilweise | `p_erwartet_geaendert` trifft die Läufe, die einen Vorschlag neu schreiben. Die Signaturänderung in Schritt 1 passt nicht zur laufenden Website, siehe Befund 2. |
| 5 Uhrzeit und leeres R6 (gering) | teilweise | Ohne Uhrzeit gilt keine Uhrzeit-Grenze. R6 nennt 0–3 Beispiele. Die neue Grenze „unter 20“ liegt über der Menge, die F3 zählt, siehe Befund 1. |

## F21, F22, F24

**F21.** Kein Slot sperrt sich selbst: die eigene Post-ID ist ausgenommen, und zu einem Slot und Tag gibt es nur eine Zeile. Das Reel zählt nicht, der Donnerstag sieht seine Events also nicht am Freitag. R1 und R4 sperren sich gegenseitig, solange der frühere Post noch in der Zählung steht; derselbe Event landet dort nicht zweimal. Offen bleibt nur ein schon freigegebener Post neben einem später angelegten Magazin-Karussell, Befund 3.

**F22.** Kein Feld, das `vorabPruefen` ablehnt, fällt durch `bild` und `text`. Datum, Uhrzeit, Ort und Bild eines Events aus `folienEvents` werden verglichen. Fällt ein Event weg (abgesagt, abgelehnt, vorbei, Bildprüfung), ändern sich die `event_ids`; der Kurzschluss „gleiche Events“ gilt dann nicht. Bei `bild` bleiben die Modelltexte: Caption, `warum`, `aufhaenger`, `collage.titel` und `liste.titel`. Preis und Gratis-Flagge prüft weder F22 noch die Vorab-Prüfung; das ist der Stand von Stufe 1.

**F24, unnötige Ablehnung.** Die Stellen, die `geaendert_am` setzen, solange der Post `vorschlag` bleibt, sind das Auffrischen (`social_vorschlag_setzen`, `sql:191`) und „Neu erzeugen“ (`sql:432`). Beides soll die laufende Freigabe ablehnen. Bearbeiten setzt `geaendert_am` und zusätzlich `bearbeitet_am`; das lehnt die alte Prüfung schon ab. `social_reel_zuruecksetzen` trifft nur ein Reel in `freigegeben` oder `bereit`, nicht einen Vorschlag. Ein stiller Vorschlag ändert `geaendert_am` nicht.

## Befunde

### 1 · mittel · Plan F3 und F25; `web/lib/ableitungen.ts:317` und `:346`

**Befund.** F3 zählt genau `wochenendProgramm`, also die Menge der Wochenendseite. Das sind höchstens zehn Events: Freitag 3, Samstag 4, Sonntag 3 (`WOCHENEND_TIPPS`). F25 lässt R6 entfallen, wenn diese Zählung unter 20 liegt. Zehn ist immer unter 20. R6 entfällt in jeder R6-Woche, nicht nur an einem ruhigen Wochenende und nicht nur bei einem Datenausfall. Der Test „19 Events → entfällt“ beschreibt eine Zahl, die diese Menge nicht erreichen kann. Die große Zahl auf der Wochenendseite ist eine andere Menge: `filtern` über den ganzen Zeitraum (`wochenende/page.tsx:55`, Satz „stehen n Events an“). Darauf bezieht sich auch das Beispiel „247 Events“ in F4. Ob ein ruhiges Wochenende in dieser zweiten Menge unter 20 fällt, steht in den Daten hier nicht; für Düsseldorf ist 20 dort ein tiefer Ausfallschutz, kein normaler Samstag.

**Vorschlag.** Die 20 an die Menge binden, die der Satz der Seite zählt (alle Events im Wochenend-Zeitraum, ohne Abgesagte, ohne die Sensibel-Menge), und die Balken daraus rechnen. Die zehn Tipps bleiben die Beispiele, höchstens drei. Auf der kuratierten Zehnermenge die Grenze streichen: die gibt es nie über 10.

### 2 · mittel · Plan F24 und Abschnitt 8, Schritt 1; `database/social_2026-11-30.sql:592`

**Befund.** `CREATE OR REPLACE` ändert die Argumentliste nicht. Die alte Signatur `admin_social_freigeben(uuid, integer, text[], timestamptz)` muss gelöscht werden, und genau die steht im `GRANT` an `authenticated`. F24 legt das in das SQL von Schritt 1 und entfernt die alte Signatur. Die Website ruft die neue Signatur erst mit dem Deploy in Schritt 6 auf. Dazwischen lehnt die laufende Freigabe ab, weil die Funktion fehlt, die der Admin heute aufruft. Der `GRANT` der neuen Signatur steht im Plan nicht.

**Vorschlag.** Im SQL von Schritt 1 die neue Signatur zusätzlich anlegen und an `authenticated` geben. Die alte Signatur bleibt, bis die Website den fünften Parameter schickt. Erst danach löschen. `NULL` in der Übergangsfunktion heißt: Prüfung aus, nur für den alten Aufruf.

### 3 · gering · Plan F21; Vorlauf 7 Tage

**Befund.** Ein noch unbearbeiteter Donnerstag oder Dienstag sieht die Wochenvorschau und lässt ihre Events weg. Ein schon freigegebener Post wird nicht neu gerechnet. Die Wochenvorschau entsteht oft erst, wenn der Beitrag da ist, also nach den Vorschlägen, die der Lauf sieben Tage vorher angelegt hat. Wurde der Dienstag oder der Donnerstag in der Zwischenzeit freigegeben, behält er das Event, und das Magazin-Karussell behält es auch, weil es nicht gefiltert wird. So steht dasselbe Event in einer Woche zweimal im Feed. R1 gegen R4 und der Donnerstag gegen sein Reel tun das nicht.

**Vorschlag.** Den Satz in F21 ergänzen: ein schon freigegebener Serien-Post und die später angelegte Wochenvorschau dürfen dasselbe Event zeigen. Sonst filtert jemand das Magazin wieder und der Beitrag und das Karussell laufen auseinander.

### 4 · gering · Plan F1, Folgentabelle R1; F4a und F22

**Befund.** Zwei Reststellen.

- Die Folgentabelle nennt bei R1 „Aufhänger als Titel“. F8a und Abschnitt 4 lassen den Event-Titel in `titel` und den Aufhänger in `aufhaenger`. Der Vorrang im Kopf gibt F8a recht; die Zelle allein führt zurück zum alten Fehler.
- F4a wendet die Rotation beim Auffrischen an. F22 liefert `keine`, wenn Events und Grafikfelder gleich sind. `layout` der `event`-Folie und die Art der ersten Folie (`collage` gegen `titel`) vergleicht es nicht. Ein unbearbeiteter Post behält dann das Layout, obwohl der Vorgänger gewechselt hat. Die Vorab-Prüfung lehnt das nicht ab.

**Vorschlag.** Die Zelle auf „Aufhänger im Feld `aufhaenger`“ setzen. Wechselt die erste Folie das Layout bei gleichen Events, zählt das als `bild`: Folien neu, Modelltexte bleiben.

## Gesamturteil

**Freigabefähig: nein.**

Die fünf Befunde aus Bericht 4 sind in der Sache aufgenommen. F21 sperrt keinen Slot gegen sich selbst und nicht gegen sein Reel. F22 deckt die Felder ab, derentwegen die Vorab-Prüfung ablehnt, und `bild` wirft die Modelltexte nicht weg. `p_erwartet_geaendert` lehnt keine stille Freigabe ab. Offen sind die Grenze 20 auf einer Menge, die bei zehn endet, und die SQL-Signatur vor dem Website-Deploy.
