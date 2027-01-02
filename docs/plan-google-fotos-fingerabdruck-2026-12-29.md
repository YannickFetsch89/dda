# Plan: Fingerabdruck für jedes Google-Foto (29.12.2026)

Status: **Fassung 6a – Befunde der Cursor-Prüfung eingearbeitet, dazu Entscheidungen des Auftraggebers vom 29.12. (Deckel weg, täglicher Lauf, Bildadresse je Kennung, Absicherungen). F1–F6 entschieden; Nachprüfungen zu Fassung 3 (N1–N16) und Fassung 4 (M1–M9) und Fassung 5 (K1–K6) eingearbeitet; Nachprüfung zu Fassung 6 „baufähig: ja“, L1/L2 eingearbeitet. Freigegeben 29.12.2026; S1 gebaut.** Gebaut wird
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
  Die Places API liefert je Ort **höchstens 10 Fotos** (Feld `photos`, ohne Nachladen), auch wenn Google Maps viel mehr
  zeigt; welche 10, entscheidet Google. Fotos außerhalb dieser 10 dürfen wir nicht abrufen. Von den rund 800 Bildern
  **mit** Kennung ist seit dem 15.12. keines aus den 10 gefallen (erst zwei Wochen Daten).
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
1. **Gespeicherte Kennung steht in der heutigen Google-Liste:** Es ist dasselbe Foto. Ist der gespeicherte Name älter
   als 7 Tage, wird der neue eingetragen (mit Datum `name_datum`); Kennung und Abdruck bleiben. Das kostet keinen
   Bildabruf (Fotoliste kostenlos, siehe Abschnitt 7), und die Website merkt sich die Bildadresse je Kennung (S5b).
2. **Gespeicherte Kennung fehlt in der Liste:** Das Foto steht nicht mehr unter Googles 10 Fotos. Es wird markiert
   (Grund „nicht mehr unter den 10“), wie heute; **angezeigt wird es weiter, solange der zuletzt eingetragene Name noch
   lädt** (Übergangsfrist, S5) – das sind nach der täglichen Erneuerung meist noch 1–2 Wochen, genug für den Austausch.
   Taucht die Kennung in einem späteren Lauf wieder auf, nimmt der Job die Markierung von selbst zurück und trägt den
   neuen Namen ein. Kein Bildvergleich, denn der fände sonst womöglich ein ähnliches, aber anderes Foto desselben Ortes.
   Ein Abdruck-Treffer wird im Bericht als Hinweis genannt, nicht eingetragen.
   **Massen-Schutz** (N7): Fehlt in einem Lauf die Kennung bei **mindestens 20 Bildern und mehr als 5 %** der geprüften
   Bilder mit Kennung (z. B. weil Google das Format von `googleMapsUri` ändert), markiert der Job **nichts**. Er sucht
   diese Bilder über den gespeicherten Abdruck (Regel 3), trägt nur eindeutige Treffer ein, lässt alles andere
   unverändert und schickt sofort einen Alarm. Greift dabei die Notbremse, bricht der Lauf ohne weitere Änderungen
   ab (nichts halb markiert). Der Schutz gilt ab S3, wenn fast alle Bilder eine Kennung haben.
3. **Keine Kennung gespeichert** (Altbilder, nach S3 nur noch Ausnahmen): Die heutigen Fotos werden geladen und mit dem
   **gespeicherten** Abdruck verglichen. Das alte Foto muss dafür nicht mehr laden. Bei einem eindeutigen Treffer
   werden der neue Name, die Kennung und der Abdruck eingetragen, sonst wird markiert.
4. **Lädt nicht mehr** (Name abgelaufen oder Foto gelöscht, Grund „lädt nicht mehr“): Diesen Grund setzt **nur der
   tägliche Job** (N1). Er prüft jedes Bild in der Übergangsfrist mit einem `/media`-Abruf des gespeicherten Namens;
   diese Abrufe zählen gegen die Notbremse. Die Website schreibt nie in die Datenbank. Ab „lädt nicht mehr“ fragen
   Website und `/ort-foto` Google für dieses Bild nicht mehr, die Seite zeigt den Ersatz (S5), gewählt wird von Hand
   im Admin. Bis zum nächsten Lauf liefert `/ort-foto` bei abgelehntem Namen wie heute 404, und `BildImg` zeigt den
   Ersatz (höchstens etwa einen Tag).

**Feste Gründe (M5):** Der Job setzt genau drei Texte: „nicht mehr unter den 10“, „lädt nicht mehr“, „keine
Place-ID“. Die heute gespeicherten Gründe werden so gelesen, bis S3 bzw. der erste S4-Lauf sie ersetzt:

| Gründe heute (`google_fotos_erneuern.py`) | gilt als |
|---|---|
| „Foto nicht mehr bei Google (Kennung fehlt in der Liste)“ | „nicht mehr unter den 10“ |
| „kein ähnliches Bild …“ | „nicht mehr unter den 10“ |
| „keine Kandidaten“ | „nicht mehr unter den 10“ |
| „mehrere ähnliche Bilder (Abstände …)“ | „nicht mehr unter den 10“ |
| „Bild nicht lesbar: …“ | „nicht mehr unter den 10“ |
| fehlender Grund (Admin zeigt „ohne Angabe“) | „nicht mehr unter den 10“ |
| „altes Foto lädt nicht mehr – Bildvergleich unmöglich“ | „lädt nicht mehr“ |
| jeder andere, unbekannte Text | „nicht mehr unter den 10“ (zeigt das Bild weiter; der Job prüft den Namen) |

Die Zuordnung steht an einer Stelle (Python und TypeScript, Test mit je einem Beispiel je Zeile, K5) und wird von S5,
Admin-Übersicht und Wochenmail genutzt. Verglichen wird über den Textanfang, weil einige Gründe Zusätze tragen.

**Google-Fotos werden weiterhin nirgends gespeichert.** Bewusst nicht gebaut wird eine Bildkopie als Ersatzanzeige
(Vorschlag des Auftraggebers vom 29.12.): Ist ein Foto bei Google weg, hat es oft der Urheber gelöscht, dann dürfen
wir es auch nicht mehr zeigen.

## 4. Abdruck: Verfahren „v2“ (Prüfbericht B3)

Python und die Website rechnen den Abdruck mit **demselben, von Hand programmierten** Verfahren. Es verlässt sich
nicht auf die Standard-Skalierung von Pillow bzw. sharp, weil Graustufenformel und Filter dort verschieden sind.

1. **Abruf:** `/media` mit `maxWidthPx=400`, überall, auch im Admin (die 640-px-Vorschau des Admins bleibt nur
   Anzeige).
   `maxWidthPx` begrenzt die Breite, die Höhe ergibt sich aus dem Seitenverhältnis (Hochformat bleibt hoch).
2. **Dekodieren** zu RGB-Rohpixeln, ohne EXIF-Drehung und **ohne Farbprofil** in beiden: Pillow `convert("RGB")` ohne
   ImageCms, sharp mit `ignoreIcc` (bzw. gleichwertig) und `.removeAlpha().raw()`, ohne `.rotate()`/`autoOrient`.
3. **Graustufe** je Pixel `0,299 R + 0,587 G + 0,114 B` als Fließkommazahl.
4. **Flächenmittel** auf ein Raster von 17 × 16 Zellen. Die Zellgrenzen werden ganzzahlig gerechnet, Spalte i deckt
   die Pixel `floor(i·W/17)` bis ausschließlich `floor((i+1)·W/17)` ab, Zeilen ebenso mit 16. Mittel = Summe / Anzahl
   als Fließkommazahl (doppelte Genauigkeit), **ohne Runden**. Bei Hochformat wird gestreckt, nicht beschnitten.
   Ist das Bild schmaler als 17 oder niedriger als 16 Pixel (eine Zelle wäre leer), gibt es **keinen** Abdruck
   (Fehler „Bild zu klein“, wie „lädt nicht“ behandelt).
5. **256 Bit:** Bit i = (Zelle(r, c) > Zelle(r, c+1)) mit i = r·16 + c, r = 0…15 (oben nach unten), c = 0…15 (links
   nach rechts); Gleichstand = 0. **Packung:** je 4 Bit (i, i+1, i+2, i+3) ein Hex-Zeichen, Bit i ist das höchste
   (Wert 8); 64 Zeichen, Kleinbuchstaben. Feld `google_foto.abdruck = {v: 2, hex}`.
6. **Vergleich:** Abstand ≤ 24 Bit und Vorsprung ≥ 16 Bit, wie heute.

**Tor vor dem Admin-Umbau (S1):**
- Feste Testbilder: 20 eigene Fotos aus `web/public/ort-bilder/`, keine Google-Bilder, einmalig zu 400-px-JPEG
  **ohne EXIF und ohne Farbprofil** umgewandelt (`tests/daten/abdruck_v2/`), darunter mindestens 3 Hochformate und
  1 Panorama.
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

Das ist der heutige Bestand und die Grundlage für S3. F1 rechnet zusätzlich mit dem Zielbestand von ca. 1.900 Bildern,
wenn alle 350 Spielplätze im Schnitt 3 Bilder haben (N16).

## 6. Schritte

### S1 – Baustein und Verfahren

- **Python:** `scraper/orte/foto_abdruck.py` mit
  - `abdruck_v2(bytes)` und `abstand(a, b)`
  - `google_foto_eintrag(foto, bild_bytes) -> {name, name_datum, kennung, abdruck, breite, hoehe, autor, autor_url}` als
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
| `bilder_nachwahl.py` | ebenso, PATCH mit Bedingung „Name ist noch der gelesene“; liest die Place-ID nach der gemeinsamen Regel (Spalte, sonst `extras.spielplatz.google.place_id`), heute nur die Spalte (K6) |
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
- Die Kandidaten-Route `web/app/api/admin/orte/[id]/google-fotos/route.ts` liest die Place-ID aus der Spalte
  `google_place_id`, sonst aus `extras.spielplatz.google.place_id` (N12); sonst kann der Admin Spielplatz-Fotos nicht
  wählen. Dieselbe Regel gilt in der Admin-Seite: Die Bildwahl zeigt Google-Fotos heute nur bei
  `!!o.google_place_id` (`web/app/admin/orte/[id]/guide-abschnitte.tsx`), das wird auf die gemeinsame
  Place-ID-Regel umgestellt (M6). Die Regel steht einmal je Sprache (z. B. `placeIdVon(ort)` in TypeScript), mit Test.
- Admin-Antworten (Orte-GET, Liste, Cockpit) geben `abdruck` und `name_datum` nicht an den Browser (N9).

**Schreibstellen-Test:** Er durchsucht Python, TypeScript und SQL (`database/*.sql`, SQL-Strings in `scraper/`) nach
Stellen, die `google_foto`, `bild_zweit` oder `bilder_weitere` schreiben. Jede muss über den Baustein gehen oder in
einer kommentierten Ausnahmeliste stehen, etwa die historischen, schon ausgeführten SQL-Dateien.

### S3 – Erstbefüllung, einmalig (B5, B8)

Werkzeug `scraper/orte/google_fotos_abdruck_nachtrag.py`. Es macht erst eine Probe ohne Bildabrufe. Sie zählt
getrennt: Bilder mit Kennungs-Treffer, Bilder ohne Kennung (Treffer erst im Schreiblauf, nicht als sicher
ausgewiesen) und Orte ohne Place-ID (M9). Geschrieben wird
nur mit `--schreiben` und `GOOGLE_FOTOS_ERNEUERN=1`. Es läuft **direkt nach dem Deploy von S2, S7 und S5 + S5b**
(Reihenfolge siehe Abschnitt 6a), damit nicht noch mehr Namen ablaufen.

1. **Neu zählen.** Die **eigene Obergrenze von S3** (N4, M2) ist die neu gezählte F1-Spanne, **mindestens 5.000,
   höchstens 6.000** Bildabrufe. Die Notbremse des täglichen Jobs (3.000) gilt für S3 nicht. Das Werkzeug arbeitet **fortsetzbar**:
   Bilder, die schon einen Abdruck haben, überspringt es, sodass ein abgebrochener Lauf einfach neu gestartet wird.
   Die Auswahl der neuen Spielplatzbilder (F1, ca. 3.500 Abrufe) gehört nicht zu S3.
2. **Place-ID** je Ort: die Spalte `google_place_id`, sonst `extras.spielplatz.google.place_id`. Ohne Place-ID wird
   markiert (13 Spielplätze, Grund „keine Place-ID“).
3. **Je Ort** eine Place-Details-Abfrage (nur Feld `photos`).
4. **Je Bild** (Titel, Essensbild, Spielplatz-Zusatzbilder) das gespeicherte Foto wiederfinden: über die Kennung,
   sonst über Fotograf und Maße, sonst per Bildvergleich, solange der alte Name lädt (heutige Logik). Dann den
   Abdruck aus dem **frischen** Namen rechnen und den Eintrag neu bauen.
5. **Schreiben** nur, wenn der gespeicherte Name noch der gelesene ist. Das schützt eine parallele Admin-Wahl.
6. **Markieren** mit den festen Gründen (Abschnitt 3, M5): Foto lädt nicht → „lädt nicht mehr“ (sicher die 88
   bekannten Bilder plus die kaputten Spielplatzbilder); Foto lädt, ist aber nicht unter den 10 bzw. ohne Treffer →
   „nicht mehr unter den 10“. Alte Gründe werden dabei ersetzt.
7. **Bericht:** Bilder mit Abdruck, markiert je Grund, Abrufe je Art.

### S4 – Erneuerungs-Job umbauen (B4, B5, B6)

- **Regeln** wie in Abschnitt 3. `FELDER` enthält `kennung` und `abdruck`, der Eintrag wird neu gebaut, ein
  vorhandener Abdruck bleibt beim Namenswechsel erhalten.
- **Rollen:** `titel`, `zweit`, `weitere:0` bis `weitere:3`. Spielplätze kommen dazu (`AUSGESCHLOSSEN` nur noch
  Spielstätten), mit Place-ID wie in S3.
- **Admin** (N8): `fotoMarkierungen` (`web/lib/admin/orte.ts`) kennt die Rollen `weitere:n`; Orte-Liste
  (`web/app/api/admin/orte/route.ts`) und Cockpit (`web/lib/admin/cockpit.ts`) laden dafür die Namen aus
  `bilder_weitere`, sonst gilt eine Zusatz-Markierung nicht als offen. Wochenmail und Übersicht nutzen dieselben
  Felder.
- **Sicherheitsnetz:** Ein Bild ohne Abdruck (sollte nach S2 nicht entstehen) bekommt sofort einen nachgetragen, das
  steht im Bericht. Diese Abrufe zählen gegen die Notbremse.
- **Takt täglich (F2, entschieden 29.12.):**
  - Zeitplan täglich (z. B. 04:30 UTC); erneuert werden nur Namen, deren `name_datum` älter als 7 Tage ist (Bilder ohne
    `name_datum`: sofort). Fällt ein Lauf aus (GitHub lässt geplante Läufe oft aus), holt der nächste es nach.
  - `laufwoche()`, `deckel_je_lauf()` und `startpunkt()` entfallen; jeder Lauf bearbeitet alle fälligen Bilder.
    `--zeitplan` beendet den Lauf nicht mehr vorzeitig. Die Tests dazu (`tests/test_google_fotos_erneuern.py`) werden
    ersetzt (N5).
  - Bildvergleiche sind bei schreibenden manuellen Starts erlaubt (`vergleiche_erlaubt` entfällt), die Notbremse
    greift auch dort. Eine **Probe ohne `--schreiben` macht keine Bildabrufe**.
  - Workflow `.github/workflows/google-fotos.yml`: Cron täglich, `timeout-minutes` von 30 auf 60, SMTP-Secrets wie
    bei den Lauf-Warnungen (`pipeline/lauf_warnungen.py`) für Wochenmail und Sofortalarme, Kommentar anpassen.
- **Kein Monatsdeckel mehr (F1, entschieden 29.12.)**, stattdessen eine **Notbremse**: höchstens 3.000 Bildabrufe je
  Lauf (≈ 21 $); wird sie erreicht, bricht der Lauf ab und meldet das. Dazu ein **Budget-Alarm** in der
  Google-Cloud-Konsole (z. B. 60 $/Monat) – richtet der Auftraggeber ein.
- **Alarm „Name zu alt“ (Pflicht):** Ist nach dem Lauf irgendein Name älter als 12 Tage (Lauf ausgefallen, Fehler,
  Google nicht erreichbar), geht sofort eine Mail raus (F3).
- **Herzschlag und Anstoß (N11):** Der Job schreibt nach jedem erfolgreichen Lauf Datum und Kennzahlen in eine kleine
  Tabelle (eigene, wiederholbare SQL, z. B. `job_herzschlag`). Optional prüft Supabase per pg_cron, ob der letzte
  erfolgreiche Lauf älter als 2 Tage ist, und stößt dann `google-fotos.yml` per `workflow_dispatch` an (eigene SQL nach
  Vorbild `database/waechter_anstoss_2026-12-11.sql`, dasselbe Token nur mit Actions-Recht für dieses Repo; die
  Wächter-Datei bleibt unverändert). Der Alarm „Name zu alt“ bleibt auch dann Pflicht.

### S5 – Anzeige bei Markierung (B7)

- `foto_neu_waehlen` in `EXTRAS_FELDER` (`web/lib/orte.ts`) **und** in die eigene Orte-Abfrage des Magazins
  (`web/lib/magazin-daten.ts`). Dazu ein Eintrag im `ausgenommen`-Satz des Sitemap-Tests: Die Markierung ändert keinen
  sichtbaren Inhalt.
- **Übergangsfrist** (Auftraggeber 29.12.): Ein Bild mit Grund „nicht mehr unter den 10“ wird weiter angezeigt, solange
  sein zuletzt eingetragener Name lädt. Das ist ein noch gültiger Name aus der Places API, keine Kopie und kein Abruf
  an der API vorbei. `ortBildUrl` / `ortZweitBildUrl` liefern dafür **weiter die normale `/ort-foto`-Adresse** (N2).
  Den Grund „lädt nicht mehr“ setzt nur der Job (Abschnitt 3, Regel 4, N1); `/ort-foto` schreibt nie in die Datenbank.
- `ortBildUrl` / `ortZweitBildUrl` geben **null** erst zurück, wenn für die Rolle die Markierung „lädt nicht mehr“
  gilt (der gespeicherte Name ist noch der markierte); „keine Place-ID“ zählt erst dann, wenn der Job den Namen als
  „lädt nicht mehr“ geprüft hat. Ein eigenes `bild_url` bleibt unberührt. Schalter `FOTO_MARKIERUNG_AUSBLENDEN` gilt
  für diesen Null-Fall.
- `/ort-foto` antwortet bei Markierung „lädt nicht mehr“ ohne Google-Abruf mit 404 (alle Zweige: Orte, Clubs,
  Spielplätze, Weihnachtsmärkte).
- **Folgen** (laut Prüfbericht bestätigt):
  - Spielplatz und Weihnachtsmarkt zeigen ihr Typ-Ersatzbild.
  - Guide-Karten zeigen den Platzhalter wie bei Orten ohne Bild.
  - Club-Seite ohne Bild.
  - Meta, OG und JSON-LD ohne Bild.
  - Magazin-Ortskarten ohne Foto.
  - Social-Folien sind nicht betroffen.
- **F5 (entschieden 29.12.):** Fällt das Titelbild weg, rückt das Essensbild **nicht** nach; der Hero entfällt wie
  heute (`OrtHero`).
- **Schalter:** `FOTO_MARKIERUNG_AUSBLENDEN` in `web/lib/schalter.ts`. Aus = heutiges Verhalten.
- **Wochenmail (F3, entschieden 29.12.):** einmal je Woche (montags nach dem Lauf) an **hallo@diesdas.events**: neue
  Markierungen der Woche je Grund (Ort, Rolle, Link in den Admin), offene Markierungen gesamt, Übergangsfristen, die
  bald enden. Über den vorhandenen Mail-Weg der Lauf-Warnungen.
- **Admin-Übersicht:** Liste „Foto neu wählen“ (vorhandener Filter und Cockpit) mit Rolle (Titel/Essen/Zusatz n),
  Grund, Datum und „noch sichtbar bis ca.“; ein Klick führt zur Bildwahl. Die Fotos tauscht der Admin zeitnah.
- **Abdruck bleibt intern (N9):** Eine gemeinsame Streichfunktion entfernt `abdruck` und `name_datum` aus
  `google_foto`, `bild_zweit.google_foto` und `bilder_weitere[].google_foto`. Sie läuft in `normalisieren`
  (`web/lib/orte.ts`), in der eigenen Abbildung des Magazins (`web/lib/magazin-daten.ts`) und in den Admin-Antworten.
  Tests für alle drei Wege.
  **Bekanntes Restrisiko:** Die Lese-Regel `orte_lesen` (`database/schema_orte.sql`) gibt aktive Zeilen samt `extras`
  für den öffentlichen Schlüssel frei, wie heute schon den Foto-Namen. Wer Projekt-URL und öffentlichen Schlüssel
  kennt, kann den Abdruck dort lesen. Vorschlag: so lassen (wie beim Foto-Namen); eine eigene View ohne diese Felder
  wäre ein größerer Umbau aller Lesewege.
- **S5d – Link zum Original (Places-Policy, N15):** Die Policy verlangt, dass Nutzer das einzelne Foto auf Google
  Maps über `googleMapsUri` aufrufen können. Die URI wird nicht gespeichert, sondern aus Kennung und Place-ID nach der
  Vorlage in `foto_kennung.py` gebaut; die Place-ID nach derselben Regel wie in S3 (Spalte, sonst
  `extras.spielplatz.google.place_id`). Fehlt Place-ID oder Kennung, bleibt der Nachweis ohne diesen Link (M7). Der Link kommt in die **Fotonachweise der Detailseiten** (`OrtHero`, Club,
  Spielplatz, Weihnachtsmarkt), neben dem Link zum Profil des Fotografen. Karten und Magazin-Ortskarten bleiben ohne
  Link: Laut Policy darf bei Vorschaubildern der Nachweis entfallen, wenn eine größere Fassung erreichbar ist (die
  Detailseite).

### S5b – Website merkt sich die Bildadresse je Kennung

- `/ort-foto`: `bildQuelle` ist eine `"use cache"`-Funktion, deren **Argumente** den Cache-Schlüssel bilden (N3).
  Neu: Argumente sind **nur** Slug, Rolle und **Schlüssel = Kennung** (ohne Kennung: Name; eigenes Bild: Adresse),
  alle aus Serverdaten. `GET` lädt den Ort wie heute, wählt daraus den Schlüssel und übergibt nur diese drei Werte
  (K4); die Rolle bleibt Argument, damit Titel und `?bild=zweit` getrennt gemerkt werden. Der Name ist **kein** Argument und wird auch nicht aus `GET` in die Funktion mitgenommen (sonst bindet
  Next ihn in den Schlüssel). `bildQuelle` lädt den Ort selbst **über denselben Weg wie `fotoOrt`** (Orte-Lader,
  Clubs unter Score 7, Spielplätze, Weihnachtsmärkte), liest daraus Rolle, Typ und aktuellen Namen und ruft Google
  damit ab (M4). Ein neuer Name für dasselbe Foto trifft so denselben Eintrag und kostet keinen Google-Abruf.
- **Lebensdauer** (ausdrückliches `cacheLife` in `bildQuelle`, der Typ wird intern gelesen, M4):
  - Treffer: bis 30–45 Tage wie heute, **Weihnachtsmärkte höchstens 30 Tage** (Plan E12, heute Argument
    `hoechstens30Tage`).
  - **Fehlschlag ab S4: höchstens 1 Stunde** statt heute 1–2 Tage (M1), Profil `{ stale: 60, revalidate: 300,
    expire: 3600 }` (K2; Next verlangt `expire` > `revalidate`). Unter dem Kennungs-Schlüssel würde ein langer
    Fehlschlag sonst einen neuen, gültigen Namen derselben Kennung bis zu zwei Tage verdecken. Nach einer
    Wiederherstellung durch den Job (neuer Name, gleiche Kennung) erscheint das Bild so ab S4 spätestens nach
    1 Stunde wieder. Kosten: Ein totes Bild fragt Google höchstens einmal je Stunde und Rolle, und nur bis der Job es als „lädt
    nicht mehr“ markiert (höchstens etwa ein Tag, danach S5: 404 ohne Google-Abruf).
  - **Erst mit S4 (K3, L2):** Das kurze Fehlschlag-Profil ist Website-Code. S4 umfasst deshalb neben Job und Workflow
    einen **Website-Deploy**, der die Konstante umstellt. Bis dahin bleibt das heutige Profil (`revalidate` 1 Tag,
    `expire` 2 Tage, also 1–2 Tage). Begründung: Vor S4 markiert nur der alte
    Zwei-Wochen-Job, ein totes Bild würde Google bis zu 24-mal am Tag je Rolle fragen, Crawler eingeschlossen. Folge
    in der Zwischenzeit: Ein Bild, das S3 über seine Kennung wiederfindet, nachdem die Website unter derselben Kennung
    schon einen Fehlschlag gemerkt hat, erscheint erst nach höchstens 2 Tagen wieder (einmalig, nur in der
    Übergangszeit zwischen S3 und S4).
  - Vorübergehender Fehler (Netz, 5xx): 5 Minuten wie heute.
- `GET` prüft die Markierung „lädt nicht mehr“ **vor** `bildQuelle` und antwortet dann ohne Cache-Zugriff und ohne
  Google-Abruf mit 404 (M1). Dafür braucht es `foto_neu_waehlen` in `EXTRAS_FELDER` und die Grund-Tabelle aus
  Abschnitt 3: **S5 und S5b gehen deshalb in einem Deploy** live (K1). `GET` beachtet `FOTO_MARKIERUNG_AUSBLENDEN`:
  Ist der Schalter aus, gibt es auch hier kein vorzeitiges 404.
- `zweitBildQuelle` (`web/lib/orte.ts`) liefert die Kennung aus `bild_zweit.google_foto` mit, damit `?bild=zweit`
  denselben Weg geht.
- Der Schlüssel kommt nur aus Serverdaten; `?v=` und andere Query-Werte bleiben draußen. Niemand kann von außen neue
  Einträge und damit Google-Abrufe erzwingen.
- Ein getauschtes Foto hat eine andere Kennung und damit sofort einen eigenen Eintrag (Sicherung aus der
  Cursor-Prüfung 16.11.2026 bleibt). Der Google-Abruf selbst nutzt weiter den aktuellen Namen.
- Gilt für Titel, Essensbild und – sobald angezeigt – Spielplatz-Zusatzbilder.

### S5c – Auswahl: Fotos des Betriebs bevorzugen

Die Auswahlwerkzeuge (`bilder_nachwahl.py`, `google_fotos_auswahl.py`, Admin-Bildwahl, Spielplatz-Pflege) sortieren
Fotos, die der Betrieb selbst hochgeladen hat, nach oben und kennzeichnen sie (Erkennung über `ist_inhaber` aus
`restaurant_bilder_auswahl.py`, das schon so sortiert). In der Spielplatz-Pflege wird nur die **Anzeige** sortiert,
die gespeicherten Indizes (`kandidaten_fuer`) bleiben in Google-Reihenfolge, oder beides wird gleich umgestellt (N14). Diese stehen bei Google meist vorn und bleiben
länger unter den 10. Eigene Bilder (Website des Betriebs mit Erlaubnis, eigene Fotos) bleiben die stabilste Wahl.

### S6 – Einmalig von Hand

Die 88 kaputten Restaurantbilder, die kaputten Spielplatzbilder und die 7 fehlenden Essensbilder werden neu gewählt
(`bilder_nachwahl.py` mit der Place-ID-Regel aus S2, oder die Admin-Bildwahl nach M6; Abdruck automatisch). Danach
ist Handarbeit nur noch bei echten Ausfällen nötig.

### S7 – Sitemap-lastmod (B13)

- **Heute:** Der Trigger in `database/sitemap_lastmod_2026-12-12.sql` wertet jede Änderung an `google_foto` und
  `bild_zweit` als Inhaltsänderung. Damit macht schon der heutige Job alle 2 Wochen Hunderte Seiten „frisch“, S3
  einmal alle.
- **Vorschlag:** Der Trigger vergleicht diese beiden Felder nur über die `kennung`, bzw. über den `bild_url` beim
  eigenen Bild. Name, Abdruck und Maße zählen nicht.
- Eigene, wiederholbare SQL. Die Sitemap-Sitzung wird informiert (ihr Bereich). Rückweg: Trigger-Fassung vom
  12.12. wieder einspielen (ganzes `google_foto`).

### 6a – Reihenfolge (N10)

S1 → S2 (inkl. Admin-SQL) → **S7** (Sitemap-Trigger, vor dem ersten Schreiblauf) → **S5 + S5b in einem Deploy**
(Anzeige und Cache je Kennung, mit Grund-Tabelle; Fehlschlag-Profil noch 1 Tag, K1/K3) → **S3** (Erstbefüllung) →
**S4** (täglicher Job, **direkt im Anschluss an S3**, spätestens am Folgetag; schaltet das 1-Stunden-Fehlschlag-Profil
ein) → **S6** (Handarbeit). F4 (Hinweis an die Spielplatz-Sitzung) vor der ersten Änderung an
`scraper/spielplaetze/*`.

## 7. Entscheidungen

- **F1 – Kosten (entschieden 29.12.: Monatsdeckel dauerhaft weg, Notbremse 3.000 Bildabrufe je Lauf).**
  Preise laut Google-Preisliste (global, gelesen 29.12.2026; eine EEA-Liste war nicht auffindbar, Konto in der
  Cloud-Konsole prüfen): Fotoliste über Place Details nur mit Feld `photos` = SKU „Essentials (IDs Only)“, kostenlos und
  unbegrenzt; Bildabruf `/media` = SKU „Place Details Photos“, 1.000 im Monat frei (für das ganze Konto), danach 7 $ je
  1.000. Mengengerüst ca. 1.900 Bilder (831 Gastro/Clubs + 350 Spielplätze × 3):
  - Erstbefüllung einmalig ca. 2.500, höchstens 5.000 Bildabrufe (≈ 10–28 $); Auswahl der Spielplatzbilder einmalig
    ca. 3.500 (≈ 25 $).
  - Laufend: Job fast keine Bildabrufe; Website ca. 2.000 im Monat mit S5b (≈ 7 $ nach Freikontingent). Admin-Vorschau
    und Auswahlwerkzeuge nutzen dasselbe Freikontingent und kommen dazu (N16).
  - Tote Bilder bis zur Markierung (nach S4, K3): höchstens 24 Abrufe je Rolle und Tag, bis der nächste Lauf markiert.
    Bei etwa 10–20 neuen Ausfällen im Monat höchstens ca. 500–1.000 Abrufe (≈ 3–7 $), meist deutlich weniger, weil
    nicht jedes Bild stündlich aufgerufen wird.
- **F2 – Takt (entschieden 29.12.):** täglich, Namen älter als 7 Tage erneuern (S4).
- **F3 – Mails (entschieden 29.12.):** Wochenmail an hallo@diesdas.events plus Admin-Übersicht (S5). Die drei
  Systemalarme („Name zu alt“, Massen-Schutz, Notbremse) gehen **sofort** an dieselbe Adresse, weil sie viele Bilder
  auf einmal betreffen können (vom Auftraggeber angenommen am 29.12.).
- **F4 – Spielplätze:** Sie gehören zum Bereich der Spielplatz-Sitzung. Die Änderungen an `scraper/spielplaetze/*`,
  auch der Wegfall von `namen_erneuern_ort`, werden mit ihr abgestimmt (Hinweis vor Baubeginn), gebaut wird auf diesem
  Branch. Der Auftraggeber hat die Aufnahme am 29.12. ausdrücklich gewünscht.
- **F5 – Hero ohne Titelbild (entschieden 29.12.):** kein Nachrücken des Essensbilds.
- **F6 – Rechtliche Einschätzung (B9), Places-Policy gelesen am 29.12.2026** (Places API Policies, Google Maps Platform
  Terms §3.2.3, Service Specific Terms, EEA-Fassungen; keine Rechtsberatung):
  - Dauerhaft speichern darf man ausdrücklich nur die **Place-ID** (Koordinaten 30 Tage). Foto-Namen, Bildadressen und
    Bilder nennt keine Ausnahme; es gilt das allgemeine Verbot „no caching … except as expressly permitted“. Das Projekt
    speichert Foto-Namen schon heute (Entscheidung des Auftraggebers).
  - **Fingerabdrücke** nennt keine Seite. Am nächsten liegen „pre-fetch, index, store … Google Maps Content“ und „create
    content based on Google Maps Content“ (§3.2.3 a/c). Eine enge Lesart kann eine Abdruck-Sammlung als Index sehen.
    Abmilderung: nur intern, nicht rückrechenbar, nie ausgegeben (S5 „Abdruck bleibt intern“).
  - **Scraping** von Google Maps ist ausdrücklich verboten („export, extract, or otherwise scrape“).
  - **Anzeige:** Urheber immer nennen, Nutzer müssen das Foto auf Google Maps aufrufen können (googleMapsUri) → S5d.
  - **EEA-Konten** (Rechnungsadresse im EWR, Integration nach dem 08.07.2025): Places-Inhalte außer Place-ID und
    Koordinaten nur für eine Liste erlaubter Zwecke; ein Stadtführer steht nicht darauf, Fotos werden nicht eigens
    genannt. Das betrifft die Google-Fotos im Guide insgesamt, nicht erst den Abdruck; es war Thema der Redaktionsplanung
    (Nachtrag G, 11.12.2026: Google-Fotos mit Nachweis im Guide und in Magazin-Ortskarten) und bleibt Entscheidung des
    Auftraggebers.
  - **Entschieden 29.12.:** Der Auftraggeber entscheidet, den Abdruck zu speichern (nur intern, wie beschrieben).

## 8. Schalter und Rückweg (B10)

- **Job und S3:** GitHub-Variable `GOOGLE_FOTOS_ERNEUERN`, wie heute; ohne sie wird nur geprüft.
- **S5b:** Schalter `FOTO_CACHE_JE_KENNUNG` (`web/lib/schalter.ts`); aus = Schlüssel wieder der Name.
- **S5d:** ohne eigenen Schalter (reine Ergänzung des Nachweises).
- **S7:** Rückweg über die Trigger-Fassung vom 12.12.
- **Takt:** kein eigener Schalter; Notaus bleibt `GOOGLE_FOTOS_ERNEUERN`.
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
  - Fälligkeit nach `name_datum` (7 Tage), Notbremse, Alarm „Name zu alt“ (12 Tage).
  - Massen-Schutz: mindestens 20 Bilder **und** > 5 % fehlende Kennungen → keine Markierung, Abdruck-Suche, Alarm;
    19 Bilder oder ≤ 5 % → normale Markierung (M8).
  - Übergangsfrist: „nicht mehr unter den 10“ bleibt sichtbar, solange der Name lädt; Ablehnung durch Google →
    „lädt nicht mehr“; Kennung wieder da → Markierung weg.
  - `normalisieren` entfernt `abdruck`/`name_datum`; Fotonachweis enthält den googleMapsUri-Link.
  - Wochenmail: Inhalt und Empfänger hallo@diesdas.events.
  - Job setzt „lädt nicht mehr“ (ohne Website-Schreiben); `ortBildUrl` während der Übergangsfrist = normale Adresse.
  - S5b auch für `?bild=zweit` und für Bilder ohne Kennung.
  - Massen-Schutz und Notbremse im selben Lauf: Abbruch ohne Teilmarkierung.
  - v2: Packung, Hochformat, Panorama, „Bild zu klein“.
  - Sitemap-Test: `foto_neu_waehlen` in `ausgenommen`; Magazin und Admin streichen `abdruck`.
  - S3 fortsetzbar: zweiter Start überspringt Bilder mit Abdruck.
  - `/ort-foto`: gleicher Cache-Eintrag bei neuem Namen und gleicher Kennung; neuer Eintrag bei anderer Kennung.
  - S3 überspringt Orte, deren Name sich geändert hat.
  - `ortBildUrl` / `ortZweitBildUrl` / Magazin geben **nur bei „lädt nicht mehr“** null, und nur dann fragt
    `/ort-foto` nicht bei Google; bei „nicht mehr unter den 10“ bleibt die normale `/ort-foto`-Adresse, solange der
    Name lädt (M3).
  - Ab S4: `/ort-foto` nach gemerktem Fehlschlag und neuem Namen derselben Kennung: spätestens nach 1 Stunde wieder ein Bild,
    ohne dass `?v=` den Schlüssel ändert (M1).
  - `bildQuelle` für Ort, Club unter Score 7, Spielplatz, Weihnachtsmarkt (30 Tage) und `?bild=zweit` (M4).
  - Alte Markierungsgründe werden nach der Tabelle in Abschnitt 3 gelesen (M5).
  - Admin-Bildwahl zeigt bei einem Spielplatz mit Place-ID nur in den Extras Google-Fotos (M6).
  - S5d: Link aus Kennung und Place-ID, auch für Spielplätze; ohne eins von beiden kein Link (M7).
  - S3-Probe ohne Bildabrufe mit getrennten Zahlen (M9).
  - `GET` liefert bei „lädt nicht mehr“ 404 ohne Cache-Zugriff; mit `FOTO_MARKIERUNG_AUSBLENDEN` aus nicht (K1).
  - Fehlschlag-Profil vor dem Website-Deploy von S4 wie heute (1–2 Tage), danach `{ stale: 60, revalidate: 300,
    expire: 3600 }` (K2, K3, L2).
  - `bildQuelle` hat genau drei Argumente: Slug, Rolle, Schlüssel (K4).
  - Grund-Tabelle: je ein Beispiel je Zeile, auch mit Zusätzen (K5).
  - `bilder_nachwahl.py`: Spielplatz ohne Spalten-Place-ID, mit Extra-Place-ID, bekommt Google-Kandidaten (K6).
  - Sitemap-Trigger: Namenswechsel ändert `lastmod` nicht.
- **Nach S3:** Eine Abfrage zeigt 0 aktive Google-Bilder ohne Abdruck und ohne Markierung.
- **Nach zwei Wochen täglicher Läufe:** keine Markierung „altes Foto lädt nicht mehr“, kein Alarm „Name zu alt“. Markierungen gibt es nur noch für
  Fotos, die bei Google ganz weg sind.
- **Live-Prüfung** erst nach dem Website-Deploy von S4 bzw. 2 Tage nach S3 (dann sind alte Fehlschläge abgelaufen, L1),
  wie am 29.12. (alle Gastro- und Spielplatzbilder, langsam, 1 Abruf je Sekunde): keine 404 außer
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

## Anhang C – Prompt für die Nachprüfung (Fassung 3)

> Prüfe Fassung 3 von `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` gegen deinen Bericht
> `docs/cursor-pruefung-google-fotos-fingerabdruck-2026-12-29.md` und gegen den Code. (1) Ist jeder Befund B1–B13
> sachlich gelöst oder als Entscheidung offen benannt? (2) Ist das Verfahren „v2“ (Abschnitt 4) in Python und
> TypeScript eindeutig gleich umsetzbar? (3) Neu in Fassung 3 – bitte besonders prüfen: täglicher Lauf mit Fälligkeit
> nach `name_datum` und Wegfall von Deckel/`laufwoche`/`startpunkt` (`google_fotos_erneuern.py`,
> `.github/workflows/google-fotos.yml`); Notbremse 3.000; Alarm „Name zu alt“ und optionaler Anstoß über Supabase
> (Vorbild `database/waechter_anstoss_2026-12-11.sql`); Massen-Schutz > 5 %; S5b Cache-Schlüssel Kennung statt Name in
> `web/app/ort-foto/[slug]/route.ts` (bleibt die Sicherung „getauschtes Foto = neuer Eintrag“ und „niemand kann von außen
> Google-Abrufe erzwingen“ erhalten? was passiert bei Bildern ohne Kennung, bei `?bild=zweit`, bei Clubs/Spielplätzen/
> Weihnachtsmärkten?); S5c Sortierung nach Betriebsfotos; Kostenrechnung in F1; Sitemap-`lastmod` (S7) bei täglichen
> Namenswechseln; Übergangsfrist für Fotos „nicht mehr unter den 10“ (Regel 2, S5) und automatische Rücknahme der
> Markierung; Wochenmail und Admin-Übersicht (F3); `abdruck` darf nie in Seiten-Daten gelangen (`EXTRAS_FELDER` enthält
> `google_foto`); S5d googleMapsUri-Link im Fotonachweis; F6-Zusammenfassung der Places-Policy. (4) Fehlt eine Schreibstelle, ein Test, ein Schalter oder ein Rückweg? Neue Befunde als N1, N2 …;
> Ergebnis als Abschnitt „Nachprüfung (Fassung 3)“ unten an den Bericht anhängen, mit „baufähig: ja/nein“.

## Anhang D – Prompt für die Nachprüfung (Fassung 4)

> Prüfe Fassung 4 von `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` gegen den Abschnitt „Nachprüfung (Fassung 3)“
> in `docs/cursor-pruefung-google-fotos-fingerabdruck-2026-12-29.md` und gegen den Code: Ist jeder Befund N1–N16
> sachlich gelöst? Neue Befunde als M1, M2 …; Ergebnis als „Nachprüfung (Fassung 4)“ an den Bericht anhängen, mit
> „baufähig: ja/nein“.

## Anhang E – Prompt für die Nachprüfung (Fassung 5)

> Prüfe Fassung 5 gegen „Nachprüfung (Fassung 4)“ (M1–M9) im Bericht und gegen den Code. Neue Befunde als K1, K2 …;
> Ergebnis als „Nachprüfung (Fassung 5)“ an den Bericht anhängen, mit „baufähig: ja/nein“.

## Anhang F – Prompt für die Nachprüfung (Fassung 6)

> Prüfe Fassung 6 gegen „Nachprüfung (Fassung 5)“ (K1–K6) im Bericht und gegen den Code. Neue Befunde als L1, L2 …;
> Ergebnis als „Nachprüfung (Fassung 6)“ an den Bericht anhängen, mit „baufähig: ja/nein“.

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
  - B9: als F6 geführt, am 29.12. entschieden (Abdruck wird gespeichert).
  - B10: Schalter, Rückweg, Testliste.
  - B13: Sitemap-Trigger nur über die Kennung.
  - Neu entdeckt: 13 Spielplätze ohne Place-ID.
- 29.12.2026: Fassung 3 nach Rückfragen des Auftraggebers:
  - Monatsdeckel dauerhaft weg (F1), Notbremse 3.000 je Lauf, Budget-Alarm.
  - Lauf täglich mit Erneuerung ab 7 Tagen Namensalter (F2), Alarm „Name zu alt“ ab 12 Tagen, optionaler Anstoß über
    Supabase.
  - Massen-Schutz bei > 5 % fehlenden Kennungen.
  - S5b: Bildadresse je Kennung statt je Name merken (laufende Kosten ≈ 7 $/Monat statt ≈ 50 $).
  - S5c: Betriebsfotos bevorzugen.
  - Grenze von 10 Fotos je Ort in der Places API vermerkt.
- 29.12.2026 (Nachtrag zu Fassung 3): F5 entschieden (kein Nachrücken), F3 entschieden (Wochenmail an
  hallo@diesdas.events, Admin-Übersicht), Übergangsfrist für Fotos „nicht mehr unter den 10“ mit noch gültigem Namen
  und automatischer Rücknahme, Abdruck aus Seiten-Daten entfernen, S5d Link zum Original, Places-Policy in F6
  zusammengefasst. Vorschlag des Auftraggebers, verdrängte Fotos per Abdruck auf Google Maps zu suchen und vorübergehend
  von dort zu holen, nicht aufgenommen: Scraping ist in den Bedingungen ausdrücklich verboten und verstößt gegen die
  Projektregel zu robots.txt; die Übergangsfrist deckt den Zweck ab.
- 29.12.2026: F3 Systemalarme sofort (angenommen), F6 entschieden: Abdruck wird gespeichert. Alle Entscheidungen
  F1–F6 getroffen; F4 (Hinweis an die Spielplatz-Sitzung) erfolgt vor Baubeginn.
- 29.12.2026: Nachprüfung zu Fassung 3 „baufähig: nein“ (N1–N16). Fassung 4:
  - N1/N2: Nur der Job setzt „lädt nicht mehr“; Übergangsfrist zeigt die normale Adresse, null erst danach.
  - N3: `bildQuelle` mit Kennung als Argument, Name wird intern gelesen; `zweitBildQuelle` mit Kennung.
  - N4: S3 mit eigener Obergrenze (Bilder × 1,5, höchstens 6.000), fortsetzbar.
  - N5: Workflow täglich, SMTP, Probe ohne Bildabrufe, Tests ersetzt.
  - N6: v2 vollständig festgelegt (Farbprofil, Mittel, leere Zellen, Bit-Packung).
  - N7: Massen-Schutz ab 20 Bildern und > 5 %, Abbruch bei Notbremse.
  - N8: Admin-Lesewege für `weitere:n`.
  - N9: Streichfunktion in drei Wegen, RLS als Restrisiko.
  - N10: Reihenfolge S1 → S2 → S7 → S5b → S5 → S3 → S4 → S6.
  - N11: Herzschlag-Tabelle, eigener Anstoß.
  - N12: Admin-Kandidaten mit Spielplatz-Place-ID.
  - N13: weitere Tests, Rückweg S7.
  - N14: S5c-Werkzeuge, Index-Kopplung.
  - N15: Link nur auf Detailseiten, aus Kennung und Place-ID gebaut.
  - N16: Mengengerüst erklärt.
- 29.12.2026: Nachprüfung zu Fassung 4 „baufähig: nein“ (M1–M9). Fassung 5:
  - M1: Fehlschlag unter dem Kennungs-Schlüssel nur noch 1 Stunde; `GET` prüft „lädt nicht mehr“ vor dem Cache.
  - M2: S3-Obergrenze = F1-Spanne, mindestens 5.000, höchstens 6.000.
  - M3: Abnahme an die Übergangsfrist angeglichen.
  - M4: `bildQuelle` lädt über den `fotoOrt`-Weg, liest Typ und Rolle selbst, Weihnachtsmärkte 30 Tage.
  - M5: drei feste Gründe, Tabelle für die heutigen Gründe.
  - M6: Admin-Seite mit gemeinsamer Place-ID-Regel.
  - M7: S5d mit derselben Place-ID-Regel, sonst kein Link.
  - M8: Massen-Schutz in der Abnahme mit beiden Schwellen.
  - M9: S3-Probe zählt getrennt.
- 29.12.2026: Nachprüfung zu Fassung 5 „baufähig: nein“ (K1–K6). Fassung 6:
  - K1: S5 und S5b in einem Deploy; `GET` beachtet `FOTO_MARKIERUNG_AUSBLENDEN`.
  - K2: Fehlschlag-Profil `{ stale: 60, revalidate: 300, expire: 3600 }`.
  - K3: kurzes Profil erst mit S4, S4 direkt nach S3; Kosten toter Bilder in F1.
  - K4: `GET` übergibt nur Slug, Rolle, Schlüssel.
  - K5: alle Job-Gründe in der Tabelle, Vergleich über den Textanfang.
  - K6: `bilder_nachwahl.py` mit Place-ID-Regel.
- 29.12.2026: Nachprüfung zu Fassung 6 „baufähig: ja“. L1 (Fehlschlag heute 1–2 Tage, 1-Stunden-Regel und Abnahme
  „ab S4“, Live-Prüfung danach) und L2 (S4 schließt den Website-Deploy für das Stunden-Profil ein) eingearbeitet
  (Fassung 6a).
- 29.12.2026: Freigabe durch den Auftraggeber. S1 gebaut: `scraper/orte/foto_abdruck.py`, `web/lib/foto-abdruck.ts`,
  22 Testbilder (`tests/daten/abdruck_v2/`, Erzeuger `tests/daten/abdruck_v2_erzeugen.py`), Tor-Test 0 Bit bei allen.
  Umsetzung von Schritt 3: Gewichte ganzzahlig 299/587/114 (gleiches Ergebnis wie Fließkomma, aber bitgleiche Summen
  in Python und JavaScript; Test vergleicht mit der wörtlichen Fließkomma-Fassung). Sonderfälle: Graustufe wird
  verdreifacht, Alpha verworfen (wie Pillow `convert("RGB")`).
- 29.12.2026: Cursor-Prüfung S1 „pushfähig: ja“ (`docs/cursor-pruefung-fingerabdruck-s1-2026-12-29.md`), S1-1–S1-4
  eingearbeitet: Tor auf 0 Bit, Testbilder mit Farbprofil und EXIF-Drehung, CMYK/16 Bit abgelehnt, zusätzlicher Bauer
  `google_foto_namenswechsel` für den reinen Namenswechsel in S4 (Abdruck bleibt, nur bei gleicher Kennung).
- 29.12.2026: S2 gebaut (nicht gepusht, Cursor-Prüfung steht aus). Alle Schreibstellen laufen über den Baustein:
  - `foto_abdruck.py`: neu `place_id_von` (gemeinsame Place-ID-Regel), `bild_laden` (400 px, Backoff bei 429) und
    `eintrag_laden` (lädt und baut; `AbdruckFehler`, wenn das Foto nicht lädt).
  - `foto_schreiben` nimmt nur noch fertige Einträge mit gültigem Abdruck und **ersetzt** `google_foto` (kein Mischen
    mit altem Stand); `google_fotos_pruefen.py`/`google_fotos_auswahl.py` bauen vorher über `eintrag_laden`.
  - `bilder_nachwahl.py`: Place-ID-Regel (K6), Google-Wahl über `eintrag_laden`, PATCH mit Bedingung „Name der Rolle
    ist noch der gelesene“ (0 Zeilen → Meldung „inzwischen anderweitig geändert“).
  - `restaurant_bilder_auswahl.py`: Titel und `bild_zweit` über den Baustein; ein früherer Stand ohne Abdruck wird
    beim Zurückholen neu gebaut.
  - `google_places.py`: Foto wird erst nach der Dublettenprüfung geladen (Dubletten kosten keinen /media-Abruf);
    `--aktualisieren` lädt nur, wenn das Foto nicht geschützt ist; lädt es nicht, bleibt der Ort ohne Foto.
  - Spielplätze (`pflege.py` `google_bild`): neue Wahl über den Baustein, Bestandsbilder bleiben unverändert;
    `namen_erneuern_ort` bleibt bis S4. Spielplatz-Sitzung vorab informiert (F4).
  - `google_abgleich.py`/`google_lauf.py` `sql_aus_sichtung`: Foto wird beim Erzeugen der SQL geladen, die SQL
    enthält den fertigen Eintrag mit Kennung, `name_datum` und Abdruck; lädt es nicht, Kommentarzeile statt UPDATE.
  - Admin: `POST aktion: bild` lädt das Foto selbst (`abdruckVonGoogle`, 400 px), Abdruck aus dem Browser wird
    verworfen; lädt es nicht → 502 „Foto lädt gerade nicht, bitte ein anderes wählen.“, nichts gespeichert. Neue SQL
    `database/orte_foto_abdruck_2026-12-29.sql` (Abdruck Pflicht bei Google, `name_datum` = heute, Signatur gleich,
    6 Kontrollzeilen). Kandidaten-Route und Admin-Seite mit `placeIdVon` (N12/M6).
  - N9: `web/lib/foto-intern.ts` (`fotoIntern`, `extrasIntern`) entfernt `abdruck`/`name_datum` aus Seiten-Daten
    (`lib/orte.ts` `normalisieren`), Magazin und Admin-Antworten (Ort-GET, Liste; Cockpit liest nur Namen).
  - Schreibstellen-Test `tests/test_foto_schreibstellen.py`: Python/TypeScript/SQL je Datei eingeordnet (Baustein,
    Ausnahme mit Grund, nur lesen); roh gebaute Einträge verboten; ab dem 29.12. datierte SQL mit `google_foto` muss
    den Abdruck kennen. Ausnahmen bis S4: `google_fotos_erneuern.py`, `namen_erneuern_ort`.
- 01.01.2027: Cursor-Prüfung S2 „pushfähig: ja“ (`docs/cursor-pruefung-fingerabdruck-s2-2026-12-29.md`), S2-1–S2-4
  (niedrig) eingearbeitet: Admin-Protokoll gibt `abdruck`/`name_datum` unter `google_foto` nicht mehr an den Browser
  (`tiefIntern`, gespeichert bleibt alles); `place_id_von` mit derselben Zeichenregel wie `placeIdVon` (ungültige
  Spalte fällt auf die Spielplatz-ID zurück), mit Test; Weihnachtsmarkt-SQL-Erzeuger mit Ladefehler-Test, Admin-
  Bildwahl mit 503-Test, Schreibstellen-Test meldet auch veraltete TypeScript-Einträge; `ort_nachladen.py --trocken`
  lädt kein Foto mehr.
- 01.01.2027: SQL `orte_foto_abdruck_2026-12-29.sql` vom Auftraggeber ausgeführt (6× ok); S1+S2 live (039a877, Deploy
  ok, Ortsseite liefert Google-Foto, kein Abdruck im HTML).
- 01.01.2027: S7 gebaut (nicht ausgeführt, Cursor-Prüfung steht aus): `database/sitemap_lastmod_fotos_2027-01-01.sql`.
  Die Trigger-Funktion `orte_inhalt_geaendert` vergleicht `google_foto` und `bild_zweit` über die neuen
  Hilfsfunktionen `google_foto_gleich` (beide mit Kennung → Kennung, sonst Name) und `bild_zweit_gleich` (alles außer
  `google_foto` gleich und Foto nach derselben Regel gleich); Name, Abdruck, `name_datum` und Maße zählen nicht mehr.
  Alles andere wie am 12.12. (Test `SitemapTriggerTest` vergleicht die Listen beider Fassungen). Kontrollblock mit
  9 Fallprüfungen in der Datenbank + 3 Strukturprüfungen. Bekannt bis S4: `namen_erneuern_ort` erhöht
  `foto_version` und zählt darüber weiter. Sitemap-Sitzung informiert. Schreibstellen-Test erkennt SQL-Schreiben jetzt
  am Muster `jsonb_build_object('google_foto', …)` statt am bloßen Vorkommen.
- 01.01.2027: Cursor-Prüfung S7 „ausführbar: ja“ (`docs/cursor-pruefung-fingerabdruck-s7-2027-01-01.md`), S7-1–S7-3
  (niedrig) eingearbeitet: Urheber und Urheber-Link zählen im Foto-Vergleich immer mit (sichtbarer Bildnachweis);
  Kontrollblock jetzt 16 Fälle (dazu: nur eine Seite mit Kennung, anderer Urheber-Link, Google ↔ eigen, anderer
  Nachweis); SQL-Schreibmuster im Schreibstellen-Test trifft keine Schlüssellisten und keine Vergleiche mehr (mit
  eigenem Test); der Website-Test `sitemap-zuordnung.test.ts` liest jetzt die gültige Trigger-Fassung vom 01.01.
  Für S3: dasselbe Foto behält Namen, Urheber und Urheber-Link, sonst springt lastmod.
- 01.01.2027: S7-SQL vom Auftraggeber ausgeführt (16× ok) – Sitemap-lastmod vergleicht Fotos ab jetzt über Kennung,
  Urheber und Link.
- 01.01.2027: S5 + S5b + S5d gebaut (nicht gepusht, Cursor-Prüfung steht aus). Grund-Tabelle in
  `scraper/orte/foto_markierung.py` und `web/lib/foto-markierung.ts` (Textanfang, je Zeile ein Testbeispiel in
  `tests/test_foto_markierung.py` und `web/tests/foto-markierung.test.ts`). `foto_neu_waehlen` in `EXTRAS_FELDER`, in
  der Magazin-Abfrage und im `ausgenommen`-Satz des Sitemap-Tests. `ortBildUrl`/`ortZweitBildUrl`/Magazin geben nur
  bei „lädt nicht mehr“ der aktuellen Rolle null (Schalter `FOTO_MARKIERUNG_AUSBLENDEN`, an); `/ort-foto` antwortet
  dann vor dem Cache 404. `bildQuelle(slug, rolle, schluessel)`, Schlüssel `kennung:` / `name:` / `eigen:` aus
  `web/lib/ort-foto-quelle.ts` (Schalter `FOTO_CACHE_JE_KENNUNG`, an); Fehlschlag-Profil bis S4 unverändert.
  Admin: Liste und Ortsseite zeigen Art des Grunds und „sichtbar bis ca.“ (Markierungsdatum + 14 Tage, grobe
  Schätzung), die Marke in der Liste führt zur Bildwahl (`#bild`).
  **Drei Abweichungen vom Plantext, offen benannt:**
  1. **`bildQuelle` liest den Foto-Stand direkt aus der Datenbank, nicht über `fotoOrt`** (S5b, M4). Grund: Ein
     gecachter Lader in einer `"use cache"`-Funktion vererbt seine Tags (Next 16, `propagateCacheLifeAndTags…`). Der
     Foto-Eintrag hinge dann am Sammel-Tag `orte`, den jede Admin-Änderung an irgendeinem Ort verwirft, und jedes Bild
     kostete danach wieder einen Google-Abruf. Die Sichtbarkeit (Freigabe, Score, Club unter 7, Spielplatz,
     Weihnachtsmarkt) prüft `GET` weiter über `fotoOrt`; `bildQuelle` liest nur `typ`, `bild_url`, `google_foto` und
     `bild_zweit` des aktiven Ortes (eine kleine Abfrage je Cache-Fehlgriff). Passt der gelesene Stand nicht zum
     Schlüssel, gibt es für 5 Minuten kein Bild statt einer falschen Adresse.
  2. **S5d-Link nur aus der Kennung, ohne Place-ID** (M7). Im Browser am 01.01.2027 geprüft: Der Link nach der Vorlage
     mit Place-ID (`…!4m2!3m1!1s<Place-ID>`) zeigt „Hier ist kein Nutzerfoto verfügbar“; Google erwartet dort eine
     interne Orts-Kennung (`0x…:0x…`), die die Places API nicht liefert. Der Link nur mit der Foto-Kennung
     (`https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s<Kennung>!2e10`) öffnet das Foto samt Ortsname
     (zwei Stichproben). Regel jetzt: ohne Kennung kein Link; die Place-ID braucht es dafür nicht. Text im Nachweis:
     „· auf Google Maps“ (Titel), bei zwei Bildern getrennt.
  3. **Wochenmail kommt mit S4** statt mit S5 (F3). Sie soll montags nach dem täglichen Lauf verschickt werden, den es
     erst mit S4 gibt (Job, Workflow und Mail-Zugang dort). Der Inhalt (neue Markierungen der Woche je Grund, offene
     gesamt, bald endende Übergangsfristen) nutzt die Grund-Tabelle von heute. Die Admin-Übersicht ist mit S5 da.
- 01.01.2027: Cursor-Prüfung S5 „pushfähig: ja“ (`docs/cursor-pruefung-fingerabdruck-s5-2027-01-01.md`), alle drei
  Abweichungen bestätigt. S5-1 und S5-2 (niedrig) eingearbeitet: `web/tests/ort-foto-route.test.ts` führt `GET` echt
  aus (Datenbank, Google und Bildabruf als Attrappen: „lädt nicht mehr“ → 404 ohne Stand und ohne Google, beide
  Schalter aus, Übergangsfrist, `?bild=zweit`, Stand passt nicht zum Schlüssel, Google bekommt den Namen aus dem
  eigenen Stand); die Cockpit-Kachel „Foto neu wählen“ wird rot, sobald ein Bild ausgeblendet ist, und nennt die Zahl
  der ausgeblendeten Bilder und das früheste „sichtbar bis ca.“ der übrigen (`fotoCockpit`, `fotoCockpitHinweis`).
  Link zum Original zusätzlich mit drei Kennungen aus der Datenbank geprüft (beide Formate `CIABIh…` und `CIHM0og…`,
  ein Titel- und ein Essensbild): Foto und Ortsname stimmen.
- 01.01.2027: S5 + S5b + S5d live (35e79e2, Deploy ok). Live geprüft: Fotonachweise mit Link „auf Google Maps“
  (bei zwei Bildern „Hauptfoto“, „Foto rechts“), `/ort-foto` Titel und `?bild=zweit` liefern Bilder, kein `abdruck` im
  HTML. Nächster Schritt: S3.
- 01.01.2027: S3 gebaut (nicht ausgeführt, Cursor-Prüfung steht aus): `scraper/orte/google_fotos_abdruck_nachtrag.py`,
  Tests `tests/test_google_fotos_abdruck_nachtrag.py` (18, ganze Läufe gegen nachgebildete Datenbank und Places API mit
  echten Testbildern). Rollen titel, zweit, `weitere:n`; Bilder mit Abdruck werden übersprungen (fortsetzbar);
  Obergrenze 6.000 /media (`--grenze`, höchstens 6.000), Abbruch nach dem letzten vollständigen Ort; `--nur <slugs>`
  für einen ersten kleinen Lauf. Schreiben nur mit `--schreiben` und `GOOGLE_FOTOS_ERNEUERN=1`, PATCH mit Bedingung
  je Rolle (auch `extras->bilder_weitere->n->google_foto->>name`, per Lese-Abfrage geprüft).
  **Probe 01.01.2027** (764 Fotolisten, keine Bildabrufe): 1.117 Bilder an 777 Orten ohne Abdruck (wie Abschnitt 5);
  645 Kennung in der Liste (sicher), 9 Kennung fehlt (→ Markierung, Grund je nach Laden), 107 ohne Kennung mit
  eindeutigem Fotograf + Maßen, 343 ohne Kennung mit Bildvergleich, 13 Spielplätze ohne Place-ID. Höchstens
  **2.645 /media-Abrufe** (≈ 19 $ vor Freikontingent), also deutlich unter der Spanne 5.000–6.000.
  **Zwei Ergänzungen zum Plantext, offen benannt:**
  1. **Zwei Schreibschritte** bei Titel- und Essensbildern ohne bisherige Kennung mit neuem Namen: erst Kennung und
     Abdruck unter dem alten Namen, dann der neue Name. Grund: Der Sitemap-Trigger von S7 vergleicht über die
     Kennung nur, wenn beide Seiten eine haben – in einem Schritt sähe er einen neuen Namen und machte die Seite
     „frisch“. Zusatzbilder stehen nicht im Trigger und brauchen das nicht.
  2. **Markierte Bilder, deren Name noch lädt, bekommen ihren Abdruck** (neuer Baustein
     `google_foto_abdruck_nachtrag`, Name und `name_datum` bleiben). Das ist kein zusätzlicher Abruf: Das alte Foto
     wird für die Wahl des Grunds ohnehin geladen. So gilt Abschnitt 3 („kein Bild ohne Abdruck, außer es kann keins
     bekommen“), und S4 kann ein solches Bild über den Abdruck wiederfinden.
  **Zeitplan:** Der alte Zwei-Wochen-Job läuft am **11.01.2027** wieder. Er würde „lädt nicht mehr“ bei Bildern mit
  Kennung durch seinen alten Grund „Foto nicht mehr bei Google …“ ersetzen (gilt als „nicht mehr unter den 10“) und
  Namen ohne `name_datum` erneuern. S4 sollte deshalb vor dem 11.01. live sein, sonst die GitHub-Variable
  `GOOGLE_FOTOS_ERNEUERN` bis dahin auf 0.
- 01.01.2027: Cursor-Prüfung S3 „ausführbar: nein“ (`docs/cursor-pruefung-fingerabdruck-s3-2027-01-01.md`),
  S3-1–S3-4 eingearbeitet:
  - S3-1 (mittel): Neuer Lader `bild_laden_status` (`foto_abdruck.py`) unterscheidet „Google lehnt den Namen ab“
    (400/403/404/410, endgültig) von Netzfehler, 5xx, 429 und leerer Antwort (vorübergehend). Nur endgültig führt zu
    „lädt nicht mehr“; vorübergehend beim alten Foto, beim neuen Foto oder bei einem Vergleichskandidaten lässt das
    Bild in diesem Lauf unverändert (Bericht „unverändert (Google gerade nicht erreichbar)“), ein Neustart holt es nach.
  - S3-2 (mittel): Ein Bild nach Schritt 1 ohne Schritt 2 (Abdruck und Kennung da, `name_datum` leer, keine Markierung
    für dieses Foto) gilt beim Neustart als offen und bekommt den neuen Namen über `google_foto_namenswechsel` – ohne
    Bildabruf, in einem Schritt (beide Seiten mit Kennung, Sitemap bleibt ruhig).
  - S3-3: Die Probe nennt auch die Bilder mit fehlender Kennung namentlich.
  - S3-4: Tests für die Schalter in `main`, Abbruch nach Schritt 1 mit Neustart, vorübergehende Ladefehler (altes,
    neues Foto, Kandidat) gegen endgültige. Dabei gefunden und behoben: `i not in (False, None)` übersprang Index 0
    (0 == False in Python).
  Probe mit der neuen Fassung wiederholt: unverändert 1.117 Bilder, höchstens 2.645 /media; 22 würden markiert
  (13 ohne Place-ID, 9 mit fehlender Kennung, jetzt namentlich).
- 01.01.2027: Cursor-Nachprüfung S3 „ausführbar: ja“; N3-1 und N3-2 (niedrig) eingearbeitet: Schritt 1 lässt
  `name_datum` immer leer (auch wenn das Ausgangsfoto eins hatte), damit ein Neustart einen abgebrochenen Schritt 2
  sicher erkennt; Tabellentest für `bild_laden_status` (200, leere 200, 400/403/404/410, 401, 5xx, 429 mit drei
  Versuchen, Netzfehler) und Probe-Test prüft die Namensliste. Ausführung: erst `--nur` mit 2–3 Slugs, dann alle;
  steht danach „unverändert (Google gerade nicht erreichbar)“ im Bericht, erneut starten, bis der Zähler fehlt.
- 01.01.2027: **Erster Schreiblauf mit 3 Orten** (Freigabe des Auftraggebers): Café Isabella (Titel- und Essensbild
  über Kennung) und Las Campanitas (Fotograf + Maße, zwei Schritte) richtig geschrieben. Beim Spielplatz Am Haferkamp
  **Fehler gefunden:** Schritt 2 prüfte die alten Namen aller Rollen, obwohl Schritt 1 das Zusatzbild schon
  umbenannt hatte – Bedingung passte nicht, Schritt 2 unterblieb (Titelbild mit Kennung und Abdruck unter dem alten
  Namen, also der Zustand aus S3-2, den ein Neustart heilt). Behoben: Jeder Schritt prüft die Namen des vorigen
  Standes. Dazu: Bilder, die dieses Werkzeug mit genau „lädt nicht mehr“ markiert hat, gelten beim Neustart nicht
  mehr als offen (sonst je Neustart ein /media-Abruf); Markierungen mit alten Texten des Zwei-Wochen-Jobs prüft S3
  weiter einmal neu. Tests: gemischter Ort (zwei Schritte + umbenanntes Zweit- und Zusatzbild), Neustart ohne Kosten.
- 01.01.2027: **S3 ausgeführt** (alle Orte, nach dem 3-Orte-Lauf): 1.111 offene Bilder, 774 Orte geschrieben, keine
  vorübergehenden Fehler, kein Ort „inzwischen geändert“, kein Neustart nötig. Abdruck gefunden: 643 über die
  Kennung, 106 über Fotograf + Maße, 152 per Bildvergleich (alle Nicht-Treffer mit bestem Abstand ≥ 101, also weit
  über der Schwelle 24 – kein Grenzfall). Markiert: 158 „lädt nicht mehr“ (altes Foto lädt nicht, meist abgelaufene
  Namen ohne `name_datum`), 39 „nicht mehr unter den 10“ (mit Abdruck unter dem alten Namen; 9 Kennung fehlt, 30 kein
  ähnliches Bild), 13 „keine Place-ID“. Abrufe: 1.800 /media (749 neu, 349 alt, 702 Vergleich) statt höchstens
  2.645, 761 Place Details. Sitemap: 224 Bilder in zwei Schritten, danach nur 2 Orte mit neuem `inhalt_geaendert_am`
  (Cigköftem, Rubens – vermutlich geänderter Urheber bei Google, zählt nach S7 bewusst mit). Stand danach: nur die
  13 Spielplätze ohne Place-ID ohne Abdruck (kann keinen bekommen). Markierungen je Typ: Spielplatz 43 Titel + 10
  Zusatzbilder „lädt nicht mehr“, 2 Titel „nicht mehr unter den 10“; Restaurant 11 + 39, Café 7 + 20, Kneipe 11 + 9,
  Imbiss 1 + 8 (Titel + Essensbild „lädt nicht mehr“). Diese Bilder zeigt die Website seit S5 nicht mehr; sie haben
  auch vorher nicht geladen. **Nächster Schritt S4 vor dem 11.01.** (alter Job).
- 01.01.2027: **S4 gebaut** (nicht live, Cursor-Prüfung steht aus):
  - `scraper/orte/google_fotos_erneuern.py` neu geschrieben: täglicher Job mit den Regeln 1–4, Massen-Schutz,
    Notbremse 3.000 /media, Sicherheitsnetz, Sofortalarmen, Wochenmail und Herzschlag. Er erbt Lese-, Lade- und
    Schreibwege von der Erstbefüllung (`Nachtrag`: frisches Lesen, Bedingung je Rolle, zwei Schritte, Obergrenze,
    vorübergehende Fehler). Die gemeinsamen Hilfen stehen in `scraper/orte/google_fotos_gemeinsam.py`.
    `laufwoche`, `deckel_je_lauf`, `startpunkt`, `vergleiche_erlaubt`, `--zeitplan` und dHash v1 sind entfallen.
  - Rollen titel, zweit und `weitere:n`, Spielplätze eingeschlossen (`AUSGESCHLOSSEN` nur noch Spielstätten).
  - Workflow `google-fotos.yml`: Cron täglich 04:30 UTC, `timeout-minutes` 60, SMTP-Secrets wie `scrape.yml`.
  - Website: Fehlschlag-Profil von `/ort-foto` jetzt `{ stale: 60, revalidate: 300, expire: 3600 }`
    (`FEHLSCHLAG_PROFIL` in `web/lib/ort-foto-quelle.ts`, Lauf-Test in `web/tests/ort-foto-route.test.ts`).
  - Admin (N8): `fotoMarkierungen` kennt `weitere:n` über `weitereNamen(extras.bilder_weitere)`. Orte-Liste,
    Ortsseite und Cockpit laden dafür die Zusatzbilder; an den Browser gehen nur die Namen. `fotoRolleText` ersetzt
    `FOTO_ROLLE_TEXT`.
  - `scraper/spielplaetze/pflege.py`: `--namen-erneuern` entfällt mit `namen_erneuern_ort`, `namen_erneuern`,
    `neuer_name`, `website_hauptbild`, `bild_waehlen`, `bild_abstand`, `vorschau_bytes` und `foto_merkmal`, die nur
    dafür da waren (F4; Spielplatz-Sitzung vorab informiert). Schreibstellen-Test: Der Job steht in keiner
    Ausnahmeliste mehr, `PY_NAMEN_MUTATION` ist leer.
    Der Reiter „Bild abgelaufen“ der Pflegeseite (`bild_abgelaufen`) fragt auf Hinweis der Spielplatz-Sitzung jetzt
    die Markierung `foto_neu_waehlen.titel` ab, nicht mehr den Namensvergleich mit den lokal geladenen Fotos. Die
    tragen die Namen vom 13.12.; nach der ersten täglichen Erneuerung hätte der Reiter fast jeden Platz fälschlich
    gemeldet.
  - SQL `database/job_herzschlag_2027-01-01.sql` (Tabelle `job_herzschlag`, nur service_role, 4 Kontrollzeilen).
    Der Job läuft auch ohne die Tabelle.
  - Tests: `tests/test_google_fotos_erneuern.py` ersetzt die Tests des Zwei-Wochen-Jobs (N5). Die Tests für
    Kennung, Fotograf/Maße, `foto_schreiben` und `foto_behalten` bleiben. Neu sind 47 Tests: Regeln, ganze Läufe,
    Massen-Schutz 19/20 und 5 %, Notbremse, Alarme, Wochenmail, Herzschlag, Probe, Schalter. Vitest kommt dazu für
    `weitere:n` und das Fehlschlag-Profil. Python 1.661 und Vitest 1.623 grün.
  - **Probe gegen die Live-Daten** (nur Lesen, keine Bildabrufe): 974 aktive Orte, 764 Fotolisten, 1.117 Bilder.
    Davon 906 mit frischem Namen (S3 hat heute geschrieben), 159 „lädt nicht mehr“ (nur gezählt), 13 ohne Place-ID,
    0 neu fehlende Kennungen. Ein Schreiblauf bräuchte 39 /media für die Übergangsfristen (die 39 Bilder „nicht mehr
    unter den 10“ aus S3). Der tägliche Lauf kostet also etwa 764 Details-Abrufe (Fotoliste, frei) plus 40 /media;
    erneuerte Namen kommen ab dem 8. Tag dazu, ohne /media.
  - **Abweichungen vom Plantext, offen benannt:**
    1. **Regel 3:** Schon markierte Bilder ohne Kennung werden nicht jeden Tag neu verglichen, nur nach Regel 4
       geprüft (1 /media am Tag). Sonst kosteten die rund 30 solchen Bilder von S3 etwa 300 /media am Tag.
    2. **Hinweis bei Regel 2:** nur beim ersten Fehlen und nur unter den Fotos desselben Fotografen. So kostet er wenig
       und wiederholt sich nicht täglich.
    3. **Massen-Schutz** zählt nur *neu* fehlende Kennungen (Bilder ohne geltende Markierung). Bereits markierte Bilder
       würden sonst die Schwelle dauerhaft anheben.
    4. **Wochenmail** montags; fällt der Montagslauf aus, holt der nächste Lauf sie nach (Datum im Herzschlag).
    5. **Anstoß per pg_cron** (im Plan „optional“) ist nicht gebaut. Die SQL legt nur die Tabelle an.
    6. **Sicherheitsnetz** nutzt den Weg der Erstbefüllung (`bild_bearbeiten`). Bei einem Bild ohne Abdruck und ohne
       Kennung muss dafür das alte Foto noch laden, anders geht es nicht.
  - **Live-Reihenfolge:** (1) Auftraggeber führt `database/job_herzschlag_2027-01-01.sql` aus – **erledigt 01.01.,
    4× „ok“**. (2) Push = Deploy: Website (Fehlschlag-Profil, Admin) und Workflow gehen zusammen live, der nächste
    geplante Lauf ist schon der neue Job. **Vor dem 11.01.** (sonst liefe dort noch der alte Job). Die GitHub-Variable
    `GOOGLE_FOTOS_ERNEUERN` bleibt 1. (3) Ersten Lauf von Hand starten („schreiben“) und den Bericht prüfen.
- 01.01.2027: **Cursor-Prüfung S4** (`docs/cursor-pruefung-fingerabdruck-s4-2027-01-01.md`, „pushfähig: nein“), Befunde
  eingearbeitet:
  - **S4-1 (mittel)** – PATCH ohne Namensbedingung beim bloßen Entfernen einer Markierung; außerdem prüfte die
    Bedingung nur die geänderten Rollen, ein parallel gewähltes Bild einer anderen Rolle wäre überschrieben worden.
    Neu: `foto_bedingung` in `google_fotos_abdruck_nachtrag.py` setzt bei jedem Schritt die Namen **aller** Rollen als
    Bedingung. Das sind Titel, Essensbild, jedes Zusatzbild und die Stelle nach dem letzten (`is.null`), damit ein
    angehängtes Zusatzbild auffällt. Zwei Tests für den Wettlauf zwischen frischem Lesen und PATCH; mit dem alten
    Schreibweg scheitern beide.
    Rest-Risiko: Ändert jemand im selben Augenblick ein anderes Feld in `extras`, etwa einen Text, fällt das nicht auf.
    Das Fenster sind Millisekunden, wie bisher bei der Pflegeseite.
  - **S4-2 (niedrig)** – Die Probe bricht beim Hinweis-Abruf nicht mehr ab. Sie zählt jetzt „Probe: würde markieren
    (Kennung fehlt)“ und die Übergangsfrist mit. Dazu ein Test.
  - **S4-3 (niedrig)** – `docs/handoff/spielplatz-guide.md` auf den täglichen Job und den neuen Reiter umgestellt.
  - Python 1.664 grün.
- 01.01.2027: **Cursor-Nachprüfung S4** „pushfähig: ja“. Beide niedrigen Restpunkte sind eingearbeitet:
  - **N4-1:** Die Stelle nach dem letzten Zusatzbild wird jetzt als ganzer Eintrag geprüft
    (`extras->bilder_weitere->n=is.null`, live per GET bestätigt). So fällt auch ein angehängtes eigenes Bild auf.
    Dazu ein Test.
  - **N4-2:** Den Rest im Spielplatz-Handoff (alter Job-Ausschluss, „--namen-erneuern wiederholen“) habe ich
    umgestellt.
- 01.01.2027: **S4 live** (Push e54a16c0 mit dem Hauptstand, Deploy 13:00 UTC erfolgreich). Der nächste geplante Lauf
  um 04:30 UTC ist der neue tägliche Job. Offen: ersten Schreiblauf von Hand starten und den Bericht prüfen; danach S6.
- 02.01.2027: **Erster täglicher Lauf** (geplant 04:30 UTC, von GitHub erst um 11:39 UTC gestartet, Dauer ≈ 4 min):
  - Abrufe: 764 Fotolisten, 61 /media (46 Übergangsfrist, 15 Hinweis).
  - Keine Notbremse, kein Massen-Schutz, keine Alarme, Herzschlag geschrieben. Die Wochenmail kommt erst montags.
  - Bilder:
    - 899 Namen noch frisch.
    - 159 „lädt nicht mehr“, unverändert.
    - 13 ohne Place-ID.
    - 30 ohne Kennung, schon markiert; alle laden noch.
    - 16 mit fehlender Kennung. Davon sind 7 neu markiert „nicht mehr unter den 10“ (Han Palas, CaféLicious,
      zweigleisig, MERCY, Phox, Dritan Alsela, HeimWerk Mitte).
    - Bei keinem der 46 geprüften Namen lehnt Google ab.
  - Sieben Orte geschrieben, kein Zwei-Schritt-Fall.
  - Ein Hinweis: Das Titelbild von MERCY coffee company ist unter neuer Kennung in der Liste, gleicher Fotograf,
    Abstand 0. Das heißt: dasselbe Bild, vom Café neu hochgeladen. Nach Regel 2 ist es bewusst nicht eingetragen.
    Neu wählen im Admin (S6).
- 02.01.2027: **Entscheidung des Auftraggebers (F7): gleiches Bild unter neuer Kennung automatisch übernehmen.**
  - Wann: Die Kennung fehlt (Regel 2), und unter den heutigen Fotos desselben Fotografen ist ein Bild mit Abdruck-Abstand
    genau 0.
  - Was passiert: Das Bild wird als neuer Eintrag geschrieben (`google_foto_eintrag`, neue Kennung, neuer Abdruck). Es
    gibt keine Markierung und keinen Hinweis „bitte im Admin prüfen“. Der Bericht nennt den Ort unter „Hinweis“.
  - Anlass: MERCY coffee company am 02.01. (Bild vom Betrieb neu hochgeladen).
  - Abstand > 0 bleibt wie bisher: beim ersten Fehlen nur ein Hinweis.
  - Umsetzung: `gleiches_bild_suchen` ersetzt `hinweis_suchen`.
    - Beim ersten Fehlen: alle Fotos desselben Fotografen.
    - Bei schon markierten Bildern täglich nur die Fotos desselben Fotografen mit denselben Maßen. So wird MERCY im
      nächsten Lauf übernommen (zwei Kandidaten 3600×4800), und die Kosten bleiben bei wenigen /media am Tag.
    - Ein anderer Fotograf wird nie übernommen.
  - Tests: Übernahme, nur gleiche Maße bei Markierten, ähnlich ≠ gleich, fremder Fotograf. Python 1.686 grün.
- 02.01.2027: **Cursor F7** (`docs/cursor-pruefung-fingerabdruck-f7-2027-01-02.md`) „pushfähig: ja“:
  - F7-1: Kopfkommentar zu Regel 2 nachgezogen.
  - F7-2: Der Probe-Zähler heißt jetzt „würde markieren oder übernehmen“. Das ist eine Obergrenze, die Übernahme sieht
    erst der Schreiblauf.
  - F7-3: Das Restrisiko bei Abstand 0 ist laut Cursor klein und vertretbar; kein Byte-Vergleich.
