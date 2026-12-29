# Plan: Fingerabdruck für jedes Google-Foto (29.12.2026)

Status: **Entwurf – wartet auf Freigabe durch den Auftraggeber.** Gebaut wird erst nach Freigabe, Schritt für Schritt,
mit Cursor-Prüfung vor dem Push.

## 1. Anlass

Am 29.12.2026 fehlten live 20 Titelbilder und 68 Essensbilder im Restaurant-Guide (Prüfung aller 451 aktiven
Restaurants, Cafés und Imbisse über `/ort-foto`), z. B. bei Colombella. Dazu kommen 7 Orte, für die nie ein Essensbild
hinterlegt wurde. Bei den Spielplätzen waren in einer Stichprobe 3 von 20 Titelbildern kaputt.

Auftraggeber: Bilder alle paar Wochen von Hand neu zu setzen, ist zu viel Arbeit, erst recht mit den 350 Spielplätzen.

## 2. Ursache

- **Google vergibt die Foto-Namen immer wieder neu, die alten laufen ab.** Beobachtet: Namen, die 14 Tage alt
  waren, luden noch. Namen, die mindestens 19 Tage alt waren, luden nicht mehr.
- **Bilder mit fester Kennung sind sicher.** Seit dem 15.12. findet `google_fotos_erneuern.py` ein Foto über die
  Kennung (`foto_kennung.py`) ohne Bildabruf wieder. Alle Bilder mit Kennung luden am 29.12.
- **Alle 88 kaputten Bilder haben keine Kennung.** Es sind Altbilder. Für sie braucht der Job einen Bildvergleich,
  und den rechnet er aus dem **alten Foto**. Das geht nur, solange dessen Name noch gültig ist.
- **Die Obergrenze hat diese Bilder zu lange liegen lassen.** Der Job läuft alle 2 Wochen und darf höchstens 500
  Bildvergleich-Abrufe je Lauf machen. Am 14.12. wurden deshalb 130 Orte verschoben. Am 28.12. waren deren Namen
  abgelaufen, ein Vergleich war nicht mehr möglich (75 Markierungen „altes Foto lädt nicht mehr“).
- **24 weitere Markierungen „kein ähnliches Bild“:** Das Foto steht nicht mehr unter Googles 10 Fotos des Ortes.
- **Spielplätze erneuert der Job gar nicht** (`AUSGESCHLOSSEN`). Betroffen sind 245 Google-Titelbilder, alle ohne
  Kennung, und 41 Google-Zusatzbilder (`extras.bilder_weitere`).

## 3. Ziel

Jedes Google-Foto, das wir verwenden, hat **ab dem Speichern** einen Fingerabdruck und eine Kennung. Es gibt kein
Bild ohne Fingerabdruck, auch nicht vorübergehend.

So prüft der Job jedes Bild:
1. **Kennung in der heutigen Google-Liste?** Dann ist es dasselbe Foto: neuen Namen eintragen, fertig. Das kostet
   keinen Bildabruf.
2. **Kennung fehlt?** Dann die heutigen Fotos laden und mit dem **gespeicherten** Fingerabdruck vergleichen. Das alte
   Foto muss dafür nicht mehr laden. Bei einem Treffer werden der neue Name und die neue Kennung eingetragen.
3. **Kein Treffer, das Foto ist ganz weg:** Die Seite zeigt sofort das Symbolbild bzw. lässt das Zusatzbild weg. Der
   Ort wird im Admin markiert („Foto neu wählen“), auf Wunsch mit Mail. Gewählt wird von Hand.

**Fingerabdruck:** dHash 16×16, also 256 Bit aus einem verkleinerten Graubild, wie heute schon im Job. Gespeichert
wird er als Text (64 Zeichen hex). Er ist keine Bildkopie, und das Bild lässt sich daraus nicht wiederherstellen.
**Google-Fotos werden weiterhin nirgends gespeichert.** Bewusst nicht gebaut wird eine Bildkopie als Ersatzanzeige
(Auftraggeber-Vorschlag 29.12.): Ist ein Foto bei Google weg, hat es oft der Urheber gelöscht, dann dürfen wir es
auch nicht mehr zeigen.

## 4. Umfang (alle aktiven Orte, Stand 29.12.)

| Bildart | Anzahl |
|---|---|
| Titelbilder (Google), ohne Spielplätze | 450 |
| Essensbilder `bild_zweit` (Google) | 381 |
| Spielplatz-Titelbilder (Google) | 245 |
| Spielplatz-Zusatzbilder `bilder_weitere` (Google, bis 4 je Ort) | 41 |
| **zusammen** | **1.117 Bilder an 777 Orten** |

## 5. Schritte

**S1 – Gemeinsamer Baustein (Python).** `scraper/orte/foto_abdruck.py` (oder in `foto_kennung.py`):
- `abdruck(bild_bytes) -> str` (hex), `abdruck_abstand(a, b) -> int`
- `google_foto_eintrag(foto, bild_bytes)` → `{name, kennung, abdruck, breite, hoehe, autor, …}` als einziger Weg,
  einen Google-Foto-Eintrag zu bauen
- Grenzwerte wie heute: Abstand ≤ 24, Vorsprung ≥ 16
- Tests mit festen Testbildern

**S2 – Alle Schreibstellen auf den Baustein umstellen**, sodass jedes neu gespeicherte Google-Foto sofort Kennung und
Abdruck hat. Das Bild wird für den Abdruck einmal mit 400 px geladen; die Auswahlwerkzeuge laden es für die Vorschau
ohnehin.
- Orte: `bilder_nachwahl.py`, `restaurant_bilder_auswahl.py`, `google_fotos_auswahl.py`, `google_places.py`
  (Neuanlage, `--aktualisieren`), `google_fotos_pruefen.py --eindeutige-eintragen`, `restaurant_bilder.py`
  (Ausrollen), `google_fotos_erneuern.py`
- Spielplätze: `scraper/spielplaetze/pflege.py` (Titel und `bilder_weitere`), `scraper/spielplaetze/google_abgleich.py`
- Weihnachtsmärkte: `scraper/weihnachtsmaerkte/bilder.py`, `google_lauf.py`
- **Admin** (Bildwahl im Browser, `web/app/api/admin/orte/[id]` → `admin_ort_bild_setzen`): Abdruck serverseitig
  mit `sharp`, gleiches Verfahren (Graustufe, 17×16, Nachbarvergleich).
  - Abnahme: Python- und sharp-Abdruck desselben Bildes weichen höchstens 6 Bit voneinander ab (Test mit 20 Bildern).
  - Ohne Abdruck (Bild lädt nicht) wird nicht gespeichert, die Meldung lautet „Foto lädt gerade nicht“.
- Ein Test findet jede Stelle im Code, die `google_foto` schreibt, ohne den Baustein zu nutzen.

**S3 – Erstbefüllung sofort, für alle 1.117 Bilder** (einmaliges Werkzeug, Probe und `--schreiben`):
1. Je Ort eine Place-Details-Abfrage, um die heutige Fotoliste und frische Namen zu holen (777 Abrufe).
2. Je Bild, auch Spielplatz-Titel und Zusatzbilder, das gespeicherte Foto wiederfinden: über die Kennung, sonst
   über Fotograf und Maße, sonst per Bildvergleich, solange der alte Name lädt. Dann Abdruck aus dem frischen Namen
   rechnen und neuen Namen, Kennung und Abdruck eintragen.
3. Lädt ein Bild nicht mehr: Markierung „Foto neu wählen“. Das sind sicher die 88 bekannten Bilder plus die kaputten
   Spielplatzbilder.
- Ergebnisbericht: X Bilder mit Abdruck, Y markiert. Ziel: jedes noch ladende Bild hat danach einen Abdruck.

**S4 – Erneuerungs-Job umbauen** (`google_fotos_erneuern.py`, `.github/workflows/google-fotos.yml`):
- Vergleich gegen den **gespeicherten** Abdruck statt gegen das alte Foto.
- Spielplätze aufnehmen: Titel und alle `bilder_weitere`. Spielstätten bleiben ausgenommen, sie haben keine
  Google-Bilder.
- Sicherheitsnetz: Ein Bild ohne Abdruck, das nur durch einen Fehler entstanden sein kann, wird sofort nachgetragen
  und im Bericht genannt.
- Takt **wöchentlich** statt alle 2 Wochen (F2). Der Abstand zum beobachteten Ablauf nach ca. 19 Tagen wäre bei 2
  Wochen zu knapp.

**S5 – Anzeige, wenn ein Foto ganz weg ist:**
- Titelbild: Ist es mit „weg“ markiert, gibt `ortBildUrl` null zurück, und die Seite zeigt das Symbolbild bzw. die
  bisherige Fassung ohne Bild statt eines kaputten Bildes.
- Essensbild und Zusatzbilder entfallen dann.
- Admin-Cockpit: Liste „Foto neu wählen“ mit Rolle (Titel/Essen/Zusatz).
- Optional Mail nach dem Lauf, wenn neue Ausfälle dazukommen (F3).

**S6 – Einmalig von Hand:** die 88 kaputten Restaurantbilder, die kaputten Spielplatzbilder und die 7 fehlenden
Essensbilder neu wählen, mit `bilder_nachwahl.py`; der Abdruck wird dabei automatisch gespeichert. Danach ist
Handarbeit nur noch bei echten Ausfällen nötig.

## 6. Entscheidungen

- **F1 – Kosten der Erstbefüllung.** Einmalig ca. 777 Place-Details-Abrufe und ca. 1.100–1.400 Bildabrufe (`/media`,
  400 px). Das liegt einmalig über dem Deckel von 1.000 Bildabrufen im Monat (Entscheidung 09.12.). Vorschlag: für
  S3 einmalig ausnehmen.
  - Danach braucht der Job Bildabrufe nur noch, wenn eine Kennung fehlt (bis 10 je betroffenem Ort); der Deckel
    bleibt bestehen.
- **F2 – Takt:** wöchentlich (Vorschlag) oder weiter alle 2 Wochen. Wöchentlich verdoppelt die Place-Details-Abrufe,
  braucht aber kaum Bildabrufe.
- **F3 – Mail bei neuen Ausfällen:** ja/nein, an wen.
- **F4 – Spielplätze:** Sie gehören zum Bereich der Spielplatz-Sitzung. Die Änderungen an `scraper/spielplaetze/*`
  werden mit ihr abgestimmt (Hinweis an die Sitzung vor Baubeginn), gebaut wird auf diesem Branch. Der Auftraggeber
  hat die Aufnahme am 29.12. ausdrücklich gewünscht.

## 7. Abnahme

- Nach S3: Jedes aktive Google-Bild hat einen Abdruck oder eine Markierung. Eine Abfrage zeigt 0 Bilder ohne beides.
- Ein Test über alle Schreibstellen ist grün; das Speichern im Admin schreibt einen Abdruck.
- Nach zwei Läufen von S4: keine neue Markierung „altes Foto lädt nicht mehr“. Markierungen gibt es nur noch für
  Fotos, die bei Google ganz weg sind.
- Live-Prüfung wie am 29.12. (alle Gastro- und Spielplatzbilder, langsam abgerufen): keine 404 außer bei markierten
  Bildern, die als Symbolbild erscheinen.

## Anhang A – Prompt für die Cursor-Prüfung (Plan)

> Prüfe `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` gegen den Code (`scraper/orte/google_fotos_erneuern.py`,
> `foto_kennung.py`, alle Stellen, die `google_foto`, `bild_zweit` oder `bilder_weitere` schreiben, `web/app/ort-foto`,
> `web/lib/orte.ts`, Admin-Bildwahl). Fragen: Fehlt eine Schreibstelle? Ist der Abdruck aus Python und sharp
> vergleichbar? Passt der Abdruck zu den Google-Nutzungsbedingungen (keine Bildkopie)? Hält die Erstbefüllung die
> Kostenangaben ein? Was passiert bei Doppelungen, Hochformat und gleichen Fotos an zwei Orten? Bericht als
> `docs/cursor-pruefung-google-fotos-fingerabdruck-<datum>.md`, Befunde nummeriert, am Ende „baufähig: ja/nein“.

## Historie

- 29.12.2026: Entwurf nach Live-Prüfung (88 kaputte Google-Bilder im Restaurant-Guide) und Wunsch des Auftraggebers:
  Fingerabdruck sofort für alle Bilder, Spielplätze mit Titel- und Zusatzbildern aufnehmen. Bildkopie als
  Ersatzanzeige bewusst verworfen.
