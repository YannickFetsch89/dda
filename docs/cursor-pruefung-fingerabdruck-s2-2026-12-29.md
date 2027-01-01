# Cursor-Prüfung: Fingerabdruck S2 (29.12.2026)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Abschnitt 6 Schritt S2 und Historie
29.12. „S2 gebaut“. Branch `claude/fork-orte-guide-935048`, Commit `5a56412`, Diff gegen `e8e9ca9`.
Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein Anwendungscode geändert.

Tests: `python -m unittest discover -s tests` → **1542 ok**.
`cd web; npx vitest run` → **113 Dateien, 1482 ok**.
`npx eslint` auf den geänderten Dateien unter `web/` → Exit 0.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

Vor dem Deploy muss der Auftraggeber `database/orte_foto_abdruck_2026-12-29.sql` ausführen (Handoff
`docs/handoff/orte-guide.md`). Ohne die neue Funktion speichert der Admin den Abdruck nicht; danach lehnt
die Funktion Google-Bilder ohne gültigen Abdruck ab.

---

## Kurz zu den Prüffragen

### 1. Vollständigkeit der Schreibstellen

Gesucht in `scraper/`, `pipeline/`, `tools/`, `main.py`, `web/app`, `web/lib`, `database/`.

Schreibende Stellen und ihr Weg:

| Stelle | Weg |
|---|---|
| `google_fotos_pruefen.py` `foto_schreiben` / `eindeutige_eintragen` | `eintrag_laden` auf dem Rohfoto der Places-Liste (mit `googleMapsUri`) |
| `google_fotos_auswahl.py` `ort_speichern` | `eintrag_laden`, dann `foto_schreiben` |
| `bilder_nachwahl.py` | `eintrag_laden` |
| `restaurant_bilder_auswahl.py` `bild_daten` / Zurückholen | `google_eintrag` → `eintrag_laden` |
| `google_places.py` | `eintrag_laden` über `_foto_eintrag` |
| `spielplaetze/pflege.py` `google_bild` | neue Wahl über `eintrag_laden`; Bestand unverändert |
| `google_abgleich.py` / `google_lauf.py` `sql_aus_sichtung` | `eintrag_laden` beim SQL-Erzeugen |
| Admin `POST aktion: bild` | `abdruckVonGoogle`, RPC baut `google_foto` neu |
| `google_fotos_erneuern.py` | Ausnahme bis S4: mischt nur `FELDER`, Abdruck im alten Objekt bleibt |
| `pflege.py` `namen_erneuern_ort` | Ausnahme bis S4: ändert nur `name` |
| `restaurant_bilder.py` | nur Kandidatenliste, keine Datenbank |

`pipeline/`, `tools/` und `main.py` schreiben keines der drei Felder. Historische SQL vor dem 29.12. bleibt
unverändert. Die neue Funktion `admin_ort_bild_setzen` speichert `abdruck` und `name_datum`.

`tests/test_foto_schreibstellen.py` findet die Python-Dateien über Zuweisung, Dict-Schlüssel, SQL-Text und
`setdefault`. Roh gebaute Einträge (`"google_foto": {`) sind verboten, außer in den zwei Ausnahmen.
Die Listen sind gegen den heutigen Code vollständig: keine neue Datei, keine veraltete Ausnahme.
Grenzen: die Einordnung gilt je Datei, TypeScript prüft veraltete Listeneinträge nicht, und
`cockpit.ts` steht unter „nur lesen“, weil dort `.rpc(` vorkommt, schreibt aber kein Foto. Das reicht
für den heutigen Stand (S2-3).

### 2. `foto_schreiben`: Ersetzen statt Mischen

`google_foto` wird ganz ersetzt (`google_fotos_pruefen.py` Z. 181–184). Eine alte Kennung oder ein
Fremdfeld im Foto-Objekt bleibt nicht stehen; der Test in `test_google_fotos_erneuern.py` prüft das.
Beim Titelbild bleiben die übrigen `extras` (Kopie des gelesenen Objekts). `bild_fokus` liegt in
`extras`, nicht in `google_foto`, und wird hier nicht angefasst. Beim zweiten Bild bleibt `bild_zweit`
als Objekt erhalten, nur `google_foto` wird ersetzt und `nachweis` neu gesetzt (Z. 189–193).
`foto_schreiben` verlangt einen gültigen Abdruck (Z. 179–180).

### 3. `bilder_nachwahl.py`

Place-ID über `place_id_von` (Z. 130), Ort wird mit `google_place_id` und `extras` gelesen (Z. 71).
Google-Wahl lädt über `eintrag_laden`; Ladefehler → „Foto lädt gerade nicht, bitte ein anderes wählen“
(Z. 242–246). PATCH nur, wenn der Name der Rolle noch der gelesene ist: `eq.<name>` bzw. `is.null`
(Z. 270–276). 0 Zeilen → „Bild wurde inzwischen anderweitig geändert – bitte neu laden“ (Z. 279–280).
Das schließt den Wettlauf um dasselbe Foto. Der PATCH schreibt weiter das ganze `extras` aus dem
Stand vom Lesen; eine parallele Änderung an einem anderen extras-Feld kann dabei verloren gehen.
Das war schon vor S2 so und ist nicht Gegenstand der Namensbedingung.

### 4. `google_places.py`

Suche und Details in `alle_orte_suchen` mit `foto_laden=False` (Z. 455, 462). `_foto_roh` liegt nur
im Speicher. `in_supabase_speichern` prüft Place-ID und Slug und ruft erst danach
`foto_vervollstaendigen` (Z. 494–509), das `_foto_roh` entfernt und bei Erfolg `google_foto` setzt.
`--aktualisieren`: `foto_behalten` und `dry_run` laden nicht; `_foto_roh` wird entfernt (Z. 561–563);
bei `behalten` fällt `google_foto` aus dem Update. Lädt das Foto nicht, bleibt der Ort ohne Foto.
Andere Anlagen (`ort_nachladen.py`, `flaechensuche.py`, `clubs.py`, `bar_kandidaten.py`) rufen
`ort_aus_place` mit dem Standard `foto_laden=True` und bekommen damit einen Eintrag mit Abdruck.
Dubletten werden dort vor dem Anlegen ausgesiebt. `_foto_roh` landet in keinem Insert dieser Pfade.
`--json` der Suche gibt die Speichervormerkung mit aus; gespeichert wird dabei nicht.

### 5. Admin-Route und SQL

`web/app/api/admin/orte/[id]/route.ts` Z. 224–239: Abdruck aus dem Browser wird gelöscht, Name gegen
`FOTO_NAME` geprüft, fehlender Schlüssel → 503, Ladefehler → 502 mit dem Plantext, kein RPC.
`abdruckVonGoogle` setzt den Schlüssel nur in den Kopf `X-Goog-Api-Key`, die URL enthält
`maxWidthPx=400` (Test in `foto-abdruck.test.ts`). Die Antwort der Bildwahl ist `{ ok: true }`.

SQL `database/orte_foto_abdruck_2026-12-29.sql`: wiederholbar (`CREATE OR REPLACE`), Signatur
`(uuid, jsonb)`, `SECURITY DEFINER`, `anon` ohne EXECUTE, `authenticated` mit EXECUTE.
Abdruck Pflicht nur bei `art = 'google'`: Objekt, `v` = 2, Hex 64 Zeichen. `name_datum` setzt
`admin_heute()`, nicht der Client. Eigenes Bild und „keins“ brauchen keinen Abdruck.
Kontrollblock: 6 Zeilen. In der Lücke gilt der Kopfkommentar: zuerst SQL, dann Deploy.

### 6. Place-ID-Regel

TypeScript `placeIdVon` (`web/lib/admin/guides.ts` Z. 29–38): Spalte, sonst `spielplatz.google.place_id`
bzw. `extras.spielplatz`, jeweils nach `PLACE_ID`. Kandidaten-Route liest `spielplatz:extras->spielplatz`
und nutzt `placeIdVon` (Z. 15–19). `guide-abschnitte.tsx` Z. 69 zeigt die Google-Wahl bei
`placeIdVon(o)`. Tests in `admin-guides.test.ts`.

Python `place_id_von` (`foto_abdruck.py` Z. 173–180): dieselbe Reihenfolge Spalte, sonst
`extras.spielplatz.google.place_id`. Die Formatprüfung von TypeScript fehlt (S2-2). Für die
gespeicherten Place-IDs der Spielplätze ist die Quelle dieselbe.

### 7. N9

`extrasIntern` in `normalisieren` (`web/lib/orte.ts` Z. 97–99) gilt für `orteLaden`, Clubs,
Spielplätze, Weihnachtsmärkte und `ortLaden`. `/ort-foto` liest darüber nur den Namen und liefert
Bildbytes. Magazin: `fotoIntern` in `magazin-daten.ts` Z. 301. Admin-GET und Liste streichen
`google_foto`. Cockpit liest nur `->>name`. Sitemap und Social lesen keine Foto-Objekte mit Abdruck.
`bilder_weitere` steht nicht in `EXTRAS_FELDER` und geht so nicht an die öffentlichen Seiten.

Übersehen: die Admin-Protokoll-Route liefert `vorher`/`nachher` unverändert; die SQL-Funktion legt
dort das ganze `google_foto` bzw. `p_bild` ab (S2-1). Öffentliches Lesen von `extras` über
`orte_lesen` bleibt das im Plan benannte Restrisiko.

### 8. SQL-Erzeuger

Beide bauen den fertigen Eintrag, escapen JSON mit verdoppeltem Apostroph und den Autor ebenso.
Ladefehler → Kommentarzeile, kein `UPDATE`. Spielplatz-Test prüft Apostroph, Abdruck und Ladefehler.
Weihnachtsmarkt-Test prüft Apostroph und Abdruck, den Ladefehler nicht (S2-3).

### 9. Kosten

Neue `/media`-Abrufe entstehen dort, wo ein Google-Foto neu gespeichert wird: ein Abruf mit 400 px
je Wahl. Das verlangt der Plan. Gespart wird bei Dubletten der Places-Suche, bei `foto_behalten`,
bei `--dry-run` von `--aktualisieren` und bei unverändertem Spielplatz-Bestand.
`google_places.py --dry-run` lädt die Fotos nicht und speichert nicht.
`ort_nachladen.py --trocken` lädt das Foto trotzdem, weil `ort_aus_place` den Standard nutzt (S2-4).
Die Admin-Vorschau bleibt ein eigener Abruf mit 640 px; der Abdruck braucht den zweiten Abruf mit 400 px.

---

## Befunde

### S2-1 · niedrig · `web/app/api/admin/protokoll/route.ts` Z. 27, `database/orte_foto_abdruck_2026-12-29.sql` Z. 83–87 · Protokoll zeigt Abdruck

N9 verlangt, `abdruck` und `name_datum` nicht an den Admin-Browser zu geben. Orte-GET, Liste und
Cockpit halten das ein. Die Protokoll-Route liefert `vorher` und `nachher` unverändert.
`admin_ort_bild_setzen` schreibt in `vorher` das bisherige `extras.google_foto` und in `nachher`
das ganze `p_bild`, nach S2 einschließlich des serverseitig gerechneten Abdrucks.
`web/app/admin/protokoll/liste.tsx` Z. 22–25 und 132–133 zeigt davon die ersten 220 Zeichen.
Ab dem Feld `abdruck` kann der Hex-Wert in dieser Kurzanzeige stehen, sobald gespeicherte Fotos
den Abdruck tragen.

Vorschlag: in der Protokoll-Route `fotoIntern` auf `google_foto` in `vorher` und `nachher` anwenden,
oder die SQL nur die Felder ohne `abdruck`/`name_datum` protokollieren.

### S2-2 · niedrig · `scraper/orte/foto_abdruck.py` Z. 173–180 · Place-ID-Regel ohne dieselbe Prüfung wie TypeScript

`placeIdVon` verwirft Werte, die nicht `^[A-Za-z0-9_-]{10,300}$` erfüllen, und nimmt dann die
Spielplatz-ID aus den extras. `place_id_von` gibt jeden nichtleeren String zurück, auch `kurz`
oder `a/b`. Die Reihenfolge Spalte vor extras ist gleich. Für gültige Google-IDs liefern beide
dasselbe. Ein Test für die Python-Funktion fehlt.

Vorschlag: dieselbe Zeichenregel in `place_id_von`, mit Test für Spalte, extras, leer und ungültig.

### S2-3 · niedrig · `tests/test_foto_schreibstellen.py`, `tests/test_weihnachtsmaerkte.py` · Lücken in der Absicherung

Der Schreibstellen-Test ordnet je Datei ein. Eine zweite Schreibfunktion in einer schon gelisteten
Datei fällt nur auf, wenn das Roh-Muster greift. Die Mutation `g["name"] = neu` in
`namen_erneuern_ort` ist deshalb eigens vermerkt. TypeScript meldet keine veralteten Einträge in
`TS_SCHREIBER` / `TS_NUR_LESEN`. Der Weihnachtsmarkt-Test prüft den SQL-Erzeuger mit Abdruck, aber
nicht den Fall „Foto lädt nicht → keine UPDATE-Zeile“; der Spielplatz-Test tut das.
Die Admin-Route behandelt fehlenden Schlüssel, der Test `admin-ort-bild-abdruck.test.ts` prüft
Laden, Browser-Abdruck, 502 und ungültigen Namen, nicht den fehlenden Schlüssel.

Vorschlag: Ladefehler im Weihnachtsmarkt-Test wie bei den Spielplätzen; optional TS-Listen auf
Veraltung prüfen und den 503-Fall der Bildwahl ergänzen.

### S2-4 · niedrig · `scraper/orte/ort_nachladen.py` Z. 77 und 93–94 · Trockenlauf lädt das Foto

`ort_aus_place` lädt das Foto standardmäßig sofort. `--trocken` beendet erst nach diesem Aufruf
und speichert nicht. Der `/media`-Abruf entsteht trotzdem. `google_places.py --dry-run` lädt nicht.

Vorschlag: bei `--trocken` `foto_laden=False` setzen und `_foto_roh` verwerfen.

---

## Was trägt

- Alle heutigen Datenbank-Schreibstellen für Google-Fotos laufen über den Baustein oder stehen
  mit Grund in der Ausnahmeliste bis S4.
- `foto_schreiben` ersetzt den Eintrag und lässt übrige extras und die anderen Felder von
  `bild_zweit` stehen.
- Nachwahl: Place-ID-Regel, bedingter PATCH, verständliche Meldung bei Wettlauf und Ladefehler.
- Places-Neuanlage lädt erst nach der Dublettenprüfung; `_foto_roh` wird vor dem Insert entfernt.
- Admin rechnet den Abdruck selbst, Schlüssel bleibt im Kopf, SQL verlangt den Abdruck nur bei Google.
- Öffentliche Seiten, Magazin, Admin-GET, Liste und Cockpit geben `abdruck` und `name_datum` nicht heraus.
- SQL-Erzeuger schreiben den vollständigen Eintrag und bei Ladefehler keine Foto-Zeile.

S2-1 bis S2-4 sind niedrig. Offene Punkte hoch oder mittel: keine.

Vor dem Website-Deploy die SQL ausführen.

pushfähig: **ja**
