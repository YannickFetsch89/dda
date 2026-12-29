# Plan: Fingerabdruck für jedes Google-Foto (29.12.2026)

Status: **Fassung 2, Befunde der Cursor-Prüfung eingearbeitet, wartet auf Nachprüfung und Freigabe.** Gebaut wird
erst nach Freigabe, Schritt für Schritt, mit Cursor-Prüfung vor dem Push.
Prüfbericht: `docs/cursor-pruefung-google-fotos-fingerabdruck-2026-12-29.md` („baufähig: nein“, B1–B13).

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
  - Ihre Place-ID steht in `extras.spielplatz.google.place_id`, nicht in der Spalte `google_place_id`, die der Job
    abfragt.
  - 13 Spielplätze mit Google-Titelbild haben gar keine Place-ID.
- **Mehrere Schreibstellen** bauen Google-Foto-Einträge aus festen Feldlisten, teils ohne Kennung: Admin-SQL,
  `foto_schreiben`, die Job-`FELDER`, `pflege.google_bild` und die SQL-Erzeuger der Sichtungen (Prüfbericht B1, B2).

## 3. Ziel und Regeln

Jedes Google-Foto, das wir verwenden, hat **ab dem Speichern** eine Kennung und einen Fingerabdruck („Abdruck“). Es
gibt kein Bild ohne Abdruck. Ausgenommen sind nur Bilder mit Markierung „Foto neu wählen“, die keins mehr bekommen
können.

So prüft der Job jedes Bild (Prüfbericht B4):
1. **Gespeicherte Kennung steht in der heutigen Google-Liste:** Es ist dasselbe Foto. Neuer Name wird eingetragen,
   Kennung und Abdruck bleiben. Das kostet keinen Bildabruf.
2. **Gespeicherte Kennung fehlt in der Liste:** Das Foto steht nicht mehr unter Googles 10 Fotos. Es wird markiert,
   wie heute. Kein Bildvergleich, denn der fände sonst womöglich ein ähnliches, aber anderes Foto desselben Ortes.
   Ein Abdruck-Treffer wird im Bericht als Hinweis genannt, nicht eingetragen.
3. **Keine Kennung gespeichert** (Altbilder, nach S3 nur noch Ausnahmen): Die heutigen Fotos werden geladen und mit dem
   **gespeicherten** Abdruck verglichen. Das alte Foto muss dafür nicht mehr laden. Bei einem eindeutigen Treffer
   werden der neue Name, die Kennung und der Abdruck eingetragen, sonst wird markiert.
4. **Markiert:** Website und `/ort-foto` fragen Google für dieses Bild nicht mehr. Die Seite zeigt den Ersatz (S5),
   gewählt wird von Hand.

**Google-Fotos werden weiterhin nirgends gespeichert.** Bewusst nicht gebaut wird eine Bildkopie als Ersatzanzeige
(Vorschlag des Auftraggebers vom 29.12.): Ist ein Foto bei Google weg, hat es oft der Urheber gelöscht, dann dürfen
wir es auch nicht mehr zeigen.

## 4. Abdruck: Verfahren „v2“ (Prüfbericht B3)

Python und die Website rechnen den Abdruck mit **demselben, von Hand programmierten** Verfahren. Es verlässt sich
nicht auf die Standard-Skalierung von Pillow bzw. sharp, weil Graustufenformel und Filter dort verschieden sind.

1. **Abruf:** `/media` mit `maxWidthPx=400`, überall, auch im Admin (die 640-px-Vorschau des Admins bleibt nur
   Anzeige).
2. **Dekodieren** zu RGB-Rohpixeln, ohne EXIF-Drehung in beiden: Pillow `convert("RGB")`, sharp
   `.removeAlpha().raw()`, ohne `.rotate()`.
3. **Graustufe** je Pixel `0,299 R + 0,587 G + 0,114 B` als Fließkommazahl.
4. **Flächenmittel** auf ein Raster von 17 × 16 Zellen. Die Zellgrenzen werden ganzzahlig gerechnet, Spalte i deckt
   `floor(i·W/17)` bis `floor((i+1)·W/17)` ab, Zeilen ebenso mit 16. Bei Hochformat wird gestreckt, nicht beschnitten.
5. **256 Bit:** Zelle(r, c) > Zelle(r, c+1). Gespeichert wird das als 64 Zeichen hex, Feld
   `google_foto.abdruck = {v: 2, hex}`.
6. **Vergleich:** Abstand ≤ 24 Bit und Vorsprung ≥ 16 Bit, wie heute.

**Tor vor dem Admin-Umbau (S1):**
- Feste Testbilder: 20 eigene Fotos aus `web/public/ort-bilder/`, keine Google-Bilder, als 400-px-JPEG.
- Python erzeugt die erwarteten Abdrücke in `tests/daten/abdruck_v2.json`; Vitest prüft die TypeScript-Fassung
  dagegen. Ziel 0 Bit Abweichung, höchstens 2 Bit wegen JPEG-Dekoder. Scheitert das, wird das Verfahren angepasst,
  bevor S2 weitergeht.

## 5. Umfang (aktive Orte, Stand 29.12., vor S3 neu zählen)

| Bildart | Anzahl |
|---|---|
| Titelbilder (Google), ohne Spielplätze | 450 |
| Essensbilder `bild_zweit` (Google) | 381 |
| Spielplatz-Titelbilder (Google) | 245 |
| Spielplatz-Zusatzbilder `bilder_weitere` (Google, bis 4 je Ort) | 41 |
| **zusammen** | **1.117 Bilder an 777 Orten** |

## 6. Schritte

### S1 – Baustein und Verfahren

- **Python:** `scraper/orte/foto_abdruck.py` mit
  - `abdruck_v2(bytes)` und `abstand(a, b)`
  - `google_foto_eintrag(foto, bild_bytes) -> {name, kennung, abdruck, breite, hoehe, autor, autor_url}` als
    **einziger Bauer** eines Google-Foto-Eintrags
  - Der Eintrag wird immer **neu gebaut**, nie in das alte Objekt gemischt (B12). Ohne Abdruck (Bild lädt nicht) gibt
    es keinen Eintrag, sondern einen Fehler.
- **TypeScript:** `web/lib/foto-abdruck.ts` mit derselben Rechnung (sharp nur zum Dekodieren).
- **Tor-Test** wie in Abschnitt 4.

### S2 – Alle Schreibstellen auf den Baustein (B1, B2, B11)

Die Liste ist vom Prüfbericht gegen den Code bestätigt.

| Stelle | Änderung |
|---|---|
| `google_fotos_pruefen.py` `foto_schreiben` (auch in `google_fotos_auswahl.py`) | baut über `google_foto_eintrag` |
| `bilder_nachwahl.py` | ebenso, PATCH mit Bedingung „Name ist noch der gelesene“ |
| `restaurant_bilder_auswahl.py` | ebenso (Titel und `bild_zweit`) |
| `google_places.py` (Neuanlage, `--aktualisieren`) | Neues Google-Foto wird einmal mit 400 px geladen und mit Abdruck gespeichert; lädt es nicht, wird kein Foto gesetzt; `foto_behalten` bleibt |
| `google_fotos_erneuern.py` | siehe S4 |
| `spielplaetze/pflege.py` `google_bild` | mit Kennung und Abdruck über den Baustein |
| `spielplaetze/pflege.py` `namen_erneuern_ort` | entfällt nach S4 (zweiter Erneuerungsweg, schreibt `extras` ohne Bedingung) |
| `spielplaetze/google_abgleich.py`, `weihnachtsmaerkte/google_lauf.py` `sql_aus_sichtung` | Beim Erzeugen der SQL wird das gewählte Foto geladen, Kennung und Abdruck kommen in die SQL; lädt es nicht, entsteht für diesen Ort keine Foto-Zeile |
| Admin `POST aktion: bild` → `admin_ort_bild_setzen` | Siehe unten |
| `restaurant_bilder.py`, `weihnachtsmaerkte/bilder.py` | Keine Schreibstellen für Google-Fotos (B11), nur Kandidaten bzw. eigene Dateien; keine Änderung |

**Admin** (gilt für alle Typen außer Spielstätten, auch für Spielplätze):
- Die Route lädt das gewählte Foto **selbst** (400 px, Schlüssel bleibt auf dem Server), rechnet den Abdruck und gibt
  ihn an die RPC. Dem Abdruck vom Client wird nicht vertraut.
- Neue, wiederholbare SQL `database/orte_foto_abdruck_<datum>.sql`: `admin_ort_bild_setzen` übernimmt `abdruck`
  (geprüft: `v` = 2, `hex` = 64 Zeichen 0–9a-f). Für ein Google-Bild ist der Abdruck Pflicht. Die Signatur bleibt
  abwärtsverträglich.
- Lädt das Foto nicht, wird nicht gespeichert; Meldung „Foto lädt gerade nicht, bitte ein anderes wählen“.

**Schreibstellen-Test:** Er durchsucht Python, TypeScript und SQL (`database/*.sql`, SQL-Strings in `scraper/`) nach
Stellen, die `google_foto`, `bild_zweit` oder `bilder_weitere` schreiben. Jede muss über den Baustein gehen oder in
einer kommentierten Ausnahmeliste stehen, etwa die historischen, schon ausgeführten SQL-Dateien.

### S3 – Erstbefüllung, einmalig (B5, B8)

Werkzeug `scraper/orte/google_fotos_abdruck_nachtrag.py`. Es macht erst eine Probe; geschrieben wird nur mit
`--schreiben` und `GOOGLE_FOTOS_ERNEUERN=1`. Es läuft **direkt nach dem Deploy von S2**, damit nicht noch mehr Namen
ablaufen.

1. **Neu zählen** und die Obergrenze für Abrufe (F1) gegen die Zählung prüfen.
2. **Place-ID** je Ort: die Spalte `google_place_id`, sonst `extras.spielplatz.google.place_id`. Ohne Place-ID wird
   markiert (13 Spielplätze, Grund „keine Place-ID“).
3. **Je Ort** eine Place-Details-Abfrage (nur Feld `photos`).
4. **Je Bild** (Titel, Essensbild, Spielplatz-Zusatzbilder) das gespeicherte Foto wiederfinden: über die Kennung,
   sonst über Fotograf und Maße, sonst per Bildvergleich, solange der alte Name lädt (heutige Logik). Dann den
   Abdruck aus dem **frischen** Namen rechnen und den Eintrag neu bauen.
5. **Schreiben** nur, wenn der gespeicherte Name noch der gelesene ist. Das schützt eine parallele Admin-Wahl.
6. **Lädt nichts mehr:** markieren. Das sind sicher die 88 bekannten Bilder plus die kaputten Spielplatzbilder.
7. **Bericht:** Bilder mit Abdruck, markiert je Grund, Abrufe je Art.

### S4 – Erneuerungs-Job umbauen (B4, B5, B6)

- **Regeln** wie in Abschnitt 3. `FELDER` enthält `kennung` und `abdruck`, der Eintrag wird neu gebaut, ein
  vorhandener Abdruck bleibt beim Namenswechsel erhalten.
- **Rollen:** `titel`, `zweit`, `weitere:0` bis `weitere:3`. Spielplätze kommen dazu (`AUSGESCHLOSSEN` nur noch
  Spielstätten), mit Place-ID wie in S3.
- **Admin:** `fotoMarkierungen` (`web/lib/admin/orte.ts`) und das Cockpit kennen die neuen Rollen.
- **Sicherheitsnetz:** Ein Bild ohne Abdruck (sollte nach S2 nicht entstehen) bekommt sofort einen nachgetragen, das
  steht im Bericht. Diese Abrufe zählen gegen den Deckel.
- **Takt wöchentlich (F2):**
  - `laufwoche()` entfällt, jeder Montag ist ein Lauftag.
  - Deckel je Lauf = 1.000 / Zahl der Montage im Monat (200 bzw. 250).
  - `startpunkt()` wird nach Kalenderwoche gerechnet.
  - `timeout-minutes` von 30 auf 60, Workflow-Kommentar anpassen.

### S5 – Anzeige bei Markierung (B7)

- `foto_neu_waehlen` in `EXTRAS_FELDER` (`web/lib/orte.ts`) **und** in die eigene Orte-Abfrage des Magazins
  (`web/lib/magazin-daten.ts`). Dazu ein Eintrag im `ausgenommen`-Satz des Sitemap-Tests: Die Markierung ändert keinen
  sichtbaren Inhalt.
- `ortBildUrl` / `ortZweitBildUrl` geben **null** zurück, solange eine Markierung für die Rolle gilt, also der
  gespeicherte Name noch der markierte ist. Ein eigenes `bild_url` bleibt unberührt.
- `/ort-foto` antwortet bei gültiger Markierung ohne Google-Abruf mit 404 (alle Zweige: Orte, Clubs, Spielplätze,
  Weihnachtsmärkte).
- **Folgen** (laut Prüfbericht bestätigt):
  - Spielplatz und Weihnachtsmarkt zeigen ihr Typ-Ersatzbild.
  - Guide-Karten zeigen den Platzhalter wie bei Orten ohne Bild.
  - Club-Seite ohne Bild.
  - Meta, OG und JSON-LD ohne Bild.
  - Magazin-Ortskarten ohne Foto.
  - Social-Folien sind nicht betroffen.
- **F5:** Fällt nur das Titelbild weg, entfällt heute der ganze Hero samt Essenskreis (`OrtHero`). Vorschlag: Steht
  ein Essensbild bereit, rückt es als Hauptbild in den Hero.
- **Schalter:** `FOTO_MARKIERUNG_AUSBLENDEN` in `web/lib/schalter.ts`. Aus = heutiges Verhalten.
- **Mail bei neuen Ausfällen (F3):** nach dem Job-Lauf über den vorhandenen Mail-Weg der Lauf-Warnungen.

### S6 – Einmalig von Hand

Die 88 kaputten Restaurantbilder, die kaputten Spielplatzbilder und die 7 fehlenden Essensbilder werden neu gewählt
(`bilder_nachwahl.py`, Abdruck automatisch). Danach ist Handarbeit nur noch bei echten Ausfällen nötig.

### S7 – Sitemap-lastmod (B13)

- **Heute:** Der Trigger in `database/sitemap_lastmod_2026-12-12.sql` wertet jede Änderung an `google_foto` und
  `bild_zweit` als Inhaltsänderung. Damit macht schon der heutige Job alle 2 Wochen Hunderte Seiten „frisch“, S3
  einmal alle.
- **Vorschlag:** Der Trigger vergleicht diese beiden Felder nur über die `kennung`, bzw. über den `bild_url` beim
  eigenen Bild. Name, Abdruck und Maße zählen nicht.
- Eigene, wiederholbare SQL. Die Sitemap-Sitzung wird informiert (ihr Bereich).

## 7. Entscheidungen

- **F1 – Kosten der Erstbefüllung (B8):**
  - Erwartet: ca. 780 Place-Details-Abrufe und 1.200–1.600 Bildabrufe (je Bild einer für den Abdruck, plus
    Bildvergleiche für Bilder ohne Kennung, vor allem Spielplätze).
  - Harte Obergrenze im Werkzeug: 2.500 Bildabrufe (`--max-abrufe`); was darüber liegt, kommt in einen zweiten Lauf.
  - Vorschlag: Dieser Lauf ist einmalig vom Monatsdeckel (1.000, Entscheidung 09.12.) ausgenommen, danach gilt der
    Deckel wieder.
- **F2 – Takt:** wöchentlich (Vorschlag), weil der Abstand zum Ablauf nach ca. 19 Tagen bei 2 Wochen zu knapp ist.
  Das verdoppelt die Place-Details-Abrufe; Bildabrufe braucht der Job dann kaum noch.
- **F3 – Mail bei neuen Ausfällen:** ja/nein, an wen.
- **F4 – Spielplätze:** Sie gehören zum Bereich der Spielplatz-Sitzung. Die Änderungen an `scraper/spielplaetze/*`,
  auch der Wegfall von `namen_erneuern_ort`, werden mit ihr abgestimmt (Hinweis vor Baubeginn), gebaut wird auf diesem
  Branch. Der Auftraggeber hat die Aufnahme am 29.12. ausdrücklich gewünscht.
- **F5 – Hero ohne Titelbild:** Essensbild rückt nach (Vorschlag) oder kein Hero wie heute.
- **F6 – Rechtliche Einschätzung (B9):** Der Abdruck ist keine Bildkopie, wird aber aus den Pixeln des Google-Fotos
  gerechnet und dauerhaft gespeichert. Die Google-Bedingungen regeln das nicht ausdrücklich; eine enge Lesart kann es
  als abgeleiteten Inhalt sehen.
  - Er wird nur intern in `extras` gespeichert, nie öffentlich ausgegeben (nicht in `EXTRAS_FELDER`, nicht in
    Admin-Listen).
  - Vor dem Bau wird die aktuelle Places-Policy gelesen und das Ergebnis im Plan vermerkt. Die Entscheidung liegt
    beim Auftraggeber.

## 8. Schalter und Rückweg (B10)

- **Job und S3:** GitHub-Variable `GOOGLE_FOTOS_ERNEUERN`, wie heute; ohne sie wird nur geprüft.
- **Anzeige S5:** `FOTO_MARKIERUNG_AUSBLENDEN` (`web/lib/schalter.ts`).
- **Rückweg:**
  - Schalter aus + Deploy.
  - Der Job ignoriert `abdruck` und fällt auf die heutige Logik zurück: Bildvergleich über das alte Foto bleibt als
    Rückfall im Code, solange alte Bilder ohne Abdruck existieren.
  - Die SQL-Funktion bleibt abwärtsverträglich (`abdruck` optional, Pflicht nur über einen Prüfschritt, der
    abschaltbar ist).
  - Gespeicherte Abdrücke stören nicht und können bleiben.

## 9. Abnahme

- **Tor-Test** Python gegen TypeScript: ≤ 2 Bit bei allen 20 Testbildern.
- **Tests:**
  - Baustein: Eintrag wird neu gebaut, ohne Abdruck kein Eintrag.
  - Schreibstellen-Test über Python, TypeScript und SQL.
  - Admin-SQL speichert `abdruck` und lehnt ein Google-Bild ohne Abdruck ab.
  - Job-Regeln:
    - Kennung in der Liste → neuer Name, Abdruck bleibt.
    - Kennung fehlt → Markierung ohne Vergleich.
    - Ohne Kennung → Vergleich gegen den gespeicherten Abdruck.
  - Rollen `weitere:n`; Place-ID aus `extras.spielplatz.google`.
  - Wöchentlicher Deckel und `startpunkt`.
  - S3 überspringt Orte, deren Name sich geändert hat.
  - `ortBildUrl` / `ortZweitBildUrl` / Magazin geben bei Markierung null; `/ort-foto` fragt bei Markierung nicht bei
    Google.
  - Sitemap-Trigger: Namenswechsel ändert `lastmod` nicht.
- **Nach S3:** Eine Abfrage zeigt 0 aktive Google-Bilder ohne Abdruck und ohne Markierung.
- **Nach zwei wöchentlichen Läufen:** keine Markierung „altes Foto lädt nicht mehr“. Markierungen gibt es nur noch für
  Fotos, die bei Google ganz weg sind.
- **Live-Prüfung** wie am 29.12. (alle Gastro- und Spielplatzbilder, langsam, 1 Abruf je Sekunde): keine 404 außer
  bei markierten Bildern, und die erscheinen nirgends als kaputtes Bild.

## Anhang A – Prompt für die Cursor-Prüfung (Plan, Fassung 1)

> Prüfe `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` gegen den Code (`scraper/orte/google_fotos_erneuern.py`,
> `foto_kennung.py`, alle Stellen, die `google_foto`, `bild_zweit` oder `bilder_weitere` schreiben, `web/app/ort-foto`,
> `web/lib/orte.ts`, Admin-Bildwahl). … Bericht als `docs/cursor-pruefung-google-fotos-fingerabdruck-<datum>.md`.

## Anhang B – Prompt für die Nachprüfung (Fassung 2)

> Prüfe Fassung 2 von `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` gegen deinen Bericht
> `docs/cursor-pruefung-google-fotos-fingerabdruck-2026-12-29.md` und gegen den Code. Ist jeder Befund B1–B13
> sachlich gelöst oder als Entscheidung offen benannt? Ist das Verfahren „v2“ (Abschnitt 4) in Python und TypeScript
> eindeutig gleich umsetzbar? Fehlt eine Schreibstelle, ein Test oder ein Rückweg? Neue Befunde als N1, N2 …;
> Ergebnis als Abschnitt „Nachprüfung“ unten an den Bericht anhängen, mit „baufähig: ja/nein“.

## Historie

- 29.12.2026: Fassung 1 nach Live-Prüfung (88 kaputte Google-Bilder im Restaurant-Guide) und Wunsch des
  Auftraggebers: Abdruck sofort für alle Bilder, Spielplätze mit Titel- und Zusatzbildern aufnehmen. Bildkopie als
  Ersatzanzeige bewusst verworfen.
- 29.12.2026: Cursor-Prüfung „baufähig: nein“ (B1–B13).
- 29.12.2026: Fassung 2 mit eingearbeiteten Befunden:
  - B1: Admin-SQL nimmt den Abdruck auf, die Route rechnet ihn selbst.
  - B2, B11, B12: ein Bauer für alle Schreibstellen, der Eintrag wird neu gebaut; Schreibstellen-Test auch über SQL.
  - B3: eigenes Verfahren v2 mit Tor-Test.
  - B4: Kennungsregel wie seit 15.12.
  - B5: Spielplatz-Rollen und Place-ID-Quelle, `namen_erneuern_ort` entfällt.
  - B6: wöchentlicher Takt mit Deckel, `startpunkt` und Timeout.
  - B7: Markierung sichtbar für Website, Magazin und `/ort-foto`.
  - B8: Obergrenze und Schreibbedingung in S3.
  - B9: als F6 offen.
  - B10: Schalter, Rückweg, Testliste.
  - B13: Sitemap-Trigger nur über die Kennung.
  - Neu entdeckt: 13 Spielplätze ohne Place-ID.
