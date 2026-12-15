# Google-Fotos: Probelauf 08.12.2026 (nur gelesen, nichts geschrieben)

Skript: `python -X utf8 -m scraper.orte.google_fotos_pruefen` (Commit 2d4ac84). Ergebnis mit den neuen Foto-Namen:
`data/google_fotos/probelauf_2026-12-08.json` (lokal, gitignored). Spielplätze und Spielstätten sind ausgenommen.

## Umfang und Abrufe
- Geprüft wurden 839 Google-Bilder, die die Website gerade nutzt, an 541 Orten. Das sind aktive Orte; beim Titelbild nur
  solche ohne eigenes Bild.
- Nur gezählt, ohne Abruf: 1.461 Bilder inaktiver Orte und 5 Weihnachtsmärkte mit eigenem Bild.
- Abrufe:
  - 839 × `/media` (SKU „Place Details Photos“, Enterprise: 1.000 frei im Monat, danach 7 $ je 1.000)
  - 303 × Place Details mit Feld `photos` (laut Preisliste „Essentials IDs Only“, frei; sonst höchstens ~1,50 $)
- Kosten: 0 bis ~6 $, je nachdem, wie viel des Freikontingents die Website im Dezember schon verbraucht hat.

## Ergebnis

| Guide | Rolle | gültig | eindeutig | mehrdeutig | nicht gefunden |
|---|---|---|---|---|---|
| Restaurants & Cafés | Titel | 87 | 193 | 38 | 13 |
| Restaurants & Cafés | zweites Bild | 309 | – | – | – |
| Kneipen & Bars | Titel | 40 | 46 | 11 | 1 |
| Kneipen & Bars | zweites Bild | 69 | – | – | – |
| Clubs | Titel | 30 | 1 | – | – |
| Weihnachtsmärkte | Titel | 1 | – | – | – |
| **Summe** | | **536** | **240** | **49** | **14** |

- Abgelaufen sind 303 Namen (alle HTTP 400). Betroffen sind **nur Titelbilder ohne `foto_manuell`**, also das erste Foto,
  das `google_places.py` früher automatisch gesetzt hat.
- Alle 144 im Admin bzw. auf der Auswahlseite gewählten Titelbilder gelten noch. Die 378 zweiten Bilder gelten ebenfalls.
  Diese Namen stammen aus Ende November und werden später genauso ablaufen.
- „eindeutig“ heißt: Fotograf und Maße stimmen mit genau einem der heutigen Fotos überein. Ein Fall „Fotograf hat genau
  ein Foto, Maße weichen ab“ kam nicht vor.
- „mehrdeutig“ heißt meist: Der Betrieb hat mehrere Fotos in gleicher Größe hochgeladen. Beispiele sind Las Campanitas (4),
  Fleckenstein's (5), Trattoria Valentina (3), Boomi, BUDIGO, La Casetta und Mai Sushi (je 2). Bei Pepella hat der
  Fotograf 2 Fotos, aber keins in 3200×4800.
- „nicht gefunden“ heißt: Der Fotograf ist nicht mehr unter den 10 Fotos, die Google heute liefert. Beispiele sind Saray,
  Kochy's, Buni Café, Space Burger, Oberbilker Grill, Tonkatsu GONTA, Jhasvik und HOUTANG Hotpot.

## Vorschlag (erst nach OK)
1. **240 eindeutige Treffer eintragen.** Das Skript bekommt `--schreiben`. Es ersetzt nur `extras.google_foto.name`
   (Maße und Fotograf bleiben gleich), liest frisch und führt zusammen.
   - Vorher werden die 240 Namen noch einmal bei `/media` geprüft (240 Abrufe).
   - Eine SQL wäre auch möglich, enthielte aber 240 Foto-Namen, die bis zur Ausführung schon wieder altern.
2. **63 mehrdeutige und fehlende Titelbilder.**
   - Diese Bilder hat nie jemand ausgewählt; das Skript hatte das erste Foto genommen.
   - Vorschlag: sofort automatisch ersetzen, damit keine Lücke bleibt. Bei „mehrdeutig“ das erste passende Foto desselben
     Fotografen, bei „nicht gefunden“ das erste Querformat von heute.
   - Zusätzlich setzt das Skript eine Markierung `extras.foto_neu_waehlen`. Im Admin gibt es dazu einen Filter
     „Foto neu wählen“, die Fotoauswahl je Ort existiert dort schon.
3. **Wöchentlicher Erneuerungs-Job** (GitHub Actions, Schalter `GOOGLE_FOTOS_ERNEUERN`).
   - Für alle aktiven Orte (ohne Spielplätze und Spielstätten) holt er die Fotoliste, findet das gespeicherte Foto über
     Fotograf und Maße wieder und trägt den neuen Namen ein. So bleibt jede Auswahl erhalten, auch `foto_manuell`.
   - Bei Mehrdeutigkeit ändert der Job nichts und setzt die Markierung.
   - Kosten: ~540 Place-Details-Abrufe je Woche, voraussichtlich frei (IDs Only), ohne `/media`.
   - Damit Mehrdeutigkeit künftig nicht mehr vorkommt, könnte die Auswahl zusätzlich einen kleinen Bild-Fingerabdruck des
     gewählten Fotos speichern (Hash eines 200-px-Vorschaubilds, kein Bild). Das wäre noch rechtlich abzuwägen.
   - `google_places.py --aktualisieren` bekommt eine Sperre gegen das Überschreiben gewählter Fotos, oder der Job ersetzt
     es ganz.
4. **Route `/ort-foto`:** Bei HTTP 400 schlägt sie einmal neu nach (Place Details, Abgleich über Fotograf und Maße) und
   merkt sich die Bildadresse.
   - Das ist nur ein Sicherheitsnetz; in die DB schreibt die Route nichts.
   - Empfehlung: erst nach dem Job, und nur wenn Ausfälle weiter auftreten. Die Kosten je Ausfall sind gering, aber nach
     jedem Deploy würden sich die Abrufe häufen.

## Umsetzung 09.12.2026
- **Schritt 1 erledigt** (Freigabe Auftraggeber 09.12.): `--eindeutige-eintragen` hat alle 240 eindeutigen Treffer mit frisch
  geholten Namen eingetragen (240 Place-Details-Abrufe, kein `/media`). Live-Stichprobe: sichtbare Orte liefern wieder
  Bilder. Ein 404 bleibt bei aktiven Kneipen mit Score unter 7, die auf der Website ohnehin nicht erscheinen.
- **Neuwahl der 63 übrigen Titelbilder** (49 mehrdeutig, 14 nicht gefunden; 55 davon auf der Website sichtbar):
  - lokale Seite `python -X utf8 -m scraper.orte.google_fotos_auswahl --env C:/Claude_DDD/.env` → http://127.0.0.1:3651
  - mehrdeutig: die infrage kommenden Fotos, „Alle Fotos zeigen“ lädt den Rest; nicht gefunden: die ersten 10 Google-Fotos.
  - Speichern schreibt sofort, setzt `foto_manuell` und erhöht `foto_version`.
- Protokoll aller Änderungen: `data/google_fotos/protokoll.jsonl` (lokal).
- Schritte 3 (wöchentlicher Job) und 4 (Route) sind offen.
- **Neuwahl erledigt (09.12.):** 55 von 63 Orten hat der Auftraggeber neu gewählt. Offen bleiben 8 Kneipen, die wegen der
  Wertung nicht angezeigt werden. Außerdem auf seinen Wunsch: Saray → Imbiss, Name „Saray“; Tonkatsu → Name
  „Tonkatsu Gonta“, Bildausschnitt unten. Der alte Name steht jeweils in `extras.google_name`.
- **Live-Prüfung 09.12.:** 1.159 Bilder an 629 aktiven Guide-Orten. 1.123 liefern ein Bild, 34 Fehler betreffen nicht
  sichtbare Orte. Bei sichtbaren Orten bleibt nur ein Fehler: der Club „Am Blankenwasser“ (Neuss, Club-Score 3).
  - Sein Foto-Name ist bei Google gültig (200), trotzdem liefert `/ort-foto` 404. Die Ursache ist ungeklärt.
  - Verdacht: Die Route hält eine abgelaufene Bildadresse im Zwischenspeicher, oder ein Sichtbarkeitsunterschied zwischen
    der Route und der Club-Seite.
- **Ursache „Am Blankenwasser“ (09.12.):** Der alte Foto-Name (Format „AV-0GL…“) wird von `/media` noch angenommen (200),
  aber die gelieferte Bildadresse bei lh3.googleusercontent.com antwortet mit **403**. Dieselben Fotos laden über die
  heutigen Namen einwandfrei.
  - Folge: Ein Name gilt erst als gültig, wenn auch das Bild selbst lädt. Das müssen Probelauf, Job und Route
    berücksichtigen.
  - Die Route kann sich davon heute nicht erholen. Sie verwirft die Adresse, holt über `/media` aber wieder dieselbe tote.
  - Der Ort steht über `--zusatz am-blankenwasser-neuss` auf der Auswahlseite.

## Erneuerungs-Job gebaut (09.12.2026, nicht live)

`scraper/orte/google_fotos_erneuern.py` + `.github/workflows/google-fotos.yml` (montags 04:30 UTC, läuft nur mit
GitHub-Variable `GOOGLE_FOTOS_ERNEUERN=1`; manuell „probe“ schreibt nichts). Reihenfolge je Bild: Name unverändert →
genau ein Foto gleicher Fotograf + gleiche Maße → Bildvergleich im Speicher (dHash, nichts gespeichert; doppelt
gelieferte Fotos zählen als eindeutig) → sonst Markierung `extras.foto_neu_waehlen`. Geschrieben wird nur, wenn der
gespeicherte Name noch der gelesene ist.

**Lokale Probe 09.12. (nichts geschrieben, Grenze 400 × /media):** 619 Orte, 541 × Place Details, 839 Bilder:
624 über Fotograf + Maße, 63 über Bildvergleich, 152 markiert – davon ~130 nur wegen der Grenze, ~15 „kein ähnliches
Bild“ (Foto nicht mehr unter Googles 10, neu wählen), 2 doppelte Fotos (inzwischen behoben), 3 „altes Foto lädt nicht“.

**Kosten:** Place Details mit Feld photos ≈ kostenlos (IDs Only). Teuer ist nur der Bildvergleich (/media, 1.000 frei
je Monat, dann 7 $ je 1.000): geschätzt ~1.000–1.200 Abrufe je Lauf, wöchentlich also ~20–30 $/Monat über dem
Freikontingent. Entscheidung Auftraggeber offen (Grenze je Lauf, Takt, ggf. Fingerabdruck speichern nach Anwalt).

**Entscheidung 09.12.2026:** Bildvergleich höchstens 1.000 /media-Abrufe je Monat. Umsetzung ohne gespeicherten Zähler:
1.000 / Montage im Monat je Montagslauf (200 oder 250); Probe und Starts an anderen Tagen vergleichen keine Bilder.
Bilder über dem Deckel bleiben unverändert und kommen im nächsten Lauf dran (Startpunkt wechselt je Kalenderwoche).

**Achtung, gemeinsames Kontingent:** Die Website (`/ort-foto`) nutzt dieselbe /media-SKU. Ihr Zwischenspeicher hängt am
Foto-Namen – jeder erneuerte Name kostet beim nächsten Aufruf des Bildes einen Abruf. Bei wöchentlicher Erneuerung
aller ~840 Namen sind das bis zu ~3.400 Website-Abrufe im Monat (statt bisher ~840 alle 20–30 Tage). Befund zur
Haltbarkeit: alle von Hand gewählten Namen (≤ ~2 Wochen alt) waren am 08.12. gültig, von den älteren automatisch
gesetzten 303 von 515 abgelaufen. Offen: Takt (wöchentlich vs. alle 2 Wochen) nach Blick in die Google-Cloud-Abrechnung.

**Entscheidung 09.12.2026 (Takt):** alle 2 Wochen montags, erster Lauf 14.12.2026. Der Zeitplan startet jeden Montag,
`--zeitplan` beendet den Lauf in den Zwischenwochen sofort (gezählt ab 14.12., nicht nach Kalenderwoche – sicher über
Jahre mit 53 Wochen). Deckel je Lauf: 1.000 / Laufmontage im Monat = 333 oder 500.

## Cursor-Prüfung (09.12.2026)

Bericht `docs/cursor-pruefung-google-fotos-2026-12-09.md`: abnahmefähig für Deploy hinter `GOOGLE_FOTOS_ERNEUERN`, keine
kritischen Befunde. Eingearbeitet:

- **Befund 2 (Deckel bei zweitem Lauf):** Bildvergleiche gibt es nur noch im Lauf des Zeitplans (`--zeitplan`) am
  Laufmontag und nur beim ersten Versuch (`GITHUB_RUN_ATTEMPT`). Manuelle Starts („schreiben“) und „Re-run“ erneuern nur
  über Fotograf + Maße, kosten also kein /media (`vergleiche_erlaubt`). `--max-vergleiche` bleibt für lokale Läufe von
  Hand, höchstens 1.000.
- **Befund 3 (`google_places --aktualisieren`):** setzt kein vorhandenes Foto mehr auf Googles erstes zurück – geschützt
  sind gespeicherte Google-Fotos, `foto_manuell` und eigene Titelbilder (`foto_behalten`); nur Orte ohne Bild bekommen eins.
- **Befund 6:** Test für „PATCH trifft keine Zeile (gleichzeitige Neuwahl) → nicht geschrieben“.

Bewusst so gelassen:

- **Befund 1 (genau ein Foto gleicher Fotograf + Maße ohne Bildvergleich):** bleibt aus Kostengründen. Betriebsregel: vor
  dem Scharfschalten einmal „probe“ auf GitHub, die Fälle „Fotograf und Maße“ stichprobenartig im Admin ansehen.
- **Befund 4:** Der Filter „Foto neu wählen“ zeigt erledigte Markierungen bis zum nächsten Lauf weiter, dann mit der Marke
  „Foto-Markierung erledigt“ (Seitenweise Liste, PostgREST kann den Namen nicht mit dem gespeicherten vergleichen). Das
  Cockpit zählt nur offene.
- **Befund 5:** Cockpit-Grenze 2.000 Zeilen – bei ~620 Orten ohne Belang.

Scharfschalten (Reihenfolge): Deploy nach OK → Workflow einmal als `probe` → Stichprobe → Variable
`GOOGLE_FOTOS_ERNEUERN=1` → ersten Lauf am 14.12.2026 beobachten.

## Probe auf GitHub und Stichprobe (09.12.2026, nach Deploy a9a7d87)

Workflow „Google-Fotos erneuern“ als `probe` (Lauf 48338089549): 619 Orte, 541 × Place Details, 0 × /media,
624 Bilder „erneuert: Fotograf und Maße“, 216 „verschoben (Deckel erreicht)“ (Probe ohne Bildvergleich), nichts
geschrieben. Kein Bild „unverändert“ – Google vergibt bei jedem Abruf neue Namen, der Weg über Fotograf + Maße ist der
Normalfall.

Stichprobe Befund 1 (lokal, nur gelesen): 12 zufällige Titelbilder mit Zuordnung „Fotograf und Maße“, altes und neues
Foto per Bildvergleich gegengeprüft – alle 12 Abstand 0 (gleiches Bild). Kosten 24 × /media.
Damit frei zum Scharfschalten: GitHub-Variable `GOOGLE_FOTOS_ERNEUERN=1`, erster Lauf 14.12.2026.

## Erster echter Lauf (14.12.2026) und feste Foto-Kennung (15.12.2026)

**Lauf 14.12.** (GitHub hat ihn erst 21:27 UTC gestartet): 619 Orte, 541 × Place Details, 498 × /media. 607 erneuert über
Fotograf + Maße, 67 über Bildvergleich, 36 markiert (u. a. 8 × „altes Foto lädt nicht mehr“, sonst „kein ähnliches
Bild“, meist Essensbilder), 130 verschoben (Deckel). Hinweis der Hauptsitzung 15.12.: viele „Ort-Foto … HTTP 400“ im
Website-Log. Nachgeprüft: 4 von 5 genannten Orten laden seit dem Lauf wieder; `the-eight` war verschoben.

**Problem:** Rund 240 Bilder sind über Fotograf + Maße nicht eindeutig (ein Lokal mit mehreren eigenen Fotos gleicher
Größe o. Ä.) und brauchen in **jedem** Lauf wieder einen Bildvergleich – zusammen ~1.800 /media je Lauf, erlaubt sind
333–500. Ein Teil läuft also immer wieder ab.

**Lösung (Auftraggeber 15.12.2026: „Ja, umbauen“):** Google liefert zu jedem Foto `googleMapsUri` mit einer festen
Kennung (`…!1e2!3m2!1s<KENNUNG>!2e10…`), die sich anders als der Name nicht ändert. Geprüft: 295 Fotos aus 30 Orten, alle
mit Kennung, keine doppelt; zwei Abrufe nacheinander → gleiche Kennung, anderer Name.

- `scraper/orte/foto_kennung.py` liest sie; gespeichert als `google_foto.kennung` (Titel und `bild_zweit`).
- Job: Kennung gespeichert → Foto über sie finden (kein Bildabruf); steht sie nicht mehr in Googles Liste → Markierung
  „Foto nicht mehr bei Google“ (nicht über Fotograf + Maße raten). Ohne Kennung wie bisher; beim Schreiben kommt die
  Kennung dazu. Je Bild ist ein Bildvergleich damit höchstens **einmal** nötig.
- Auswahlwerkzeuge schreiben die Kennung gleich mit (google_places, google_fotos_auswahl, bilder_nachwahl,
  restaurant_bilder/-auswahl, Admin über `database/orte_foto_kennung_2026-12-15.sql`). Wo keine bekannt ist, wird
  `kennung` leer geschrieben – eine alte Kennung bleibt nie neben einem anderen Foto stehen.
- Nicht angefasst: Spielplätze (eigene Sitzung), Weihnachtsmärkte (`google_lauf.py`, Saison-Werkzeug; der Job ergänzt
  die Kennung bei ihren Bildern im nächsten Lauf).

**Übergang:** Im Lauf am 28.12. bekommen alle über Fotograf + Maße gefundenen Bilder ihre Kennung (kostenlos); die
~240 mehrdeutigen bekommen sie nach und nach mit ihrem Bildvergleich (≈ 500 /media je Lauf → Ende Januar durch).
Danach kostet der Job nur noch Place Details plus Vergleiche für neu gewählte Fotos ohne Kennung.

**Cursor-Prüfung 15.12.2026** (`docs/cursor-pruefung-google-fotos-kennung-2026-12-15.md`): abnahmefähig, ein geringer
Befund – eigenes Titelbild im Admin lässt `google_foto` (samt Kennung) stehen. Entscheidung Auftraggeber: so lassen, das
Google-Foto ist der gewollte Rückfall, wenn das eigene Bild wieder entfernt wird.
