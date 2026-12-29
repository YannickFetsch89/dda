# Cursor-Prüfung: Plan Fingerabdruck für Google-Fotos (29.12.2026)

Grundlage: `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` (Entwurf), Branch
`claude/fork-orte-guide-935048`, Worktree `fork-orte-guide-935048`. Kein Code geändert.
Regeln: `CLAUDE.md`. Geprüft gegen den Code, nicht nur gegen die Planliste.

## Schreibstellen (Vollständigkeit S2)

Jede Stelle, die `google_foto`, `bild_zweit` oder `bilder_weitere` **schreibt oder ersetzt**.
`main.py` und `pipeline/` schreiben keines dieser Felder.

| Stelle | Plan S2 | Stand im Code |
|---|---|---|
| `google_fotos_pruefen.py` `foto_schreiben` (auch `google_fotos_auswahl.py`) | prüfen/Auswahl | mischt in das alte Objekt, schreibt kein `abdruck` |
| `google_fotos_auswahl.py` `ort_speichern` | ja | über `foto_schreiben` |
| `bilder_nachwahl.py` | ja | baut `google_foto` selbst, ohne Namens-Bedingung beim PATCH |
| `restaurant_bilder_auswahl.py` `bild_daten` / `ort_speichern` | ja | Titel + `bild_zweit` |
| `google_places.py` `_foto_info` / Insert / `--aktualisieren` | ja | lädt das Bild heute nicht; `foto_behalten` schützt bestehende Fotos |
| `restaurant_bilder.py` | „Ausrollen“ | schreibt **nicht** in die DB, nur Kandidaten |
| `google_fotos_erneuern.py` `schreiben_ort` | ja | nur `titel`/`zweit`, `FELDER` ohne `abdruck` |
| `spielplaetze/pflege.py` `google_bild`, `namen_erneuern_ort` | ja | `google_bild` ohne `kennung` |
| `spielplaetze/google_abgleich.py` `sql_aus_sichtung` | ja | SQL, kein Bildabruf zur Laufzeit, ohne Kennung |
| `weihnachtsmaerkte/google_lauf.py` `sql_aus_sichtung` | ja | dasselbe |
| `weihnachtsmaerkte/bilder.py` | genannt | setzt nur eigenes `bild_url`; Google bleibt Rückfall |
| Admin `POST aktion: bild` → `admin_ort_bild_setzen` | ja | SQL baut `google_foto` neu aus fester Feldliste |
| Admin-Kandidaten `web/app/api/admin/orte/[id]/google-fotos` | – | liest nur |
| Historische `database/club_fotos_*.sql`, `spielplatz_fotos_*.sql`, `weihnachtsmarkt_fotos_*.sql`, `orte_clubs_bilder_2_*.sql` | nein | einmalig, schon ausgeführt; S3 füllt nach |
| `admin_spielplatz_setzen` | – | ändert keine Fotos |

## Befunde

### B1 · hoch · S2 / `admin_ort_bild_setzen` · SQL lässt `abdruck` fallen

`admin_ort_bild_setzen` baut `google_foto` nur aus `name`, `kennung`, `breite`, `hoehe`, `autor`,
`autor_url` (`database/orte_foto_kennung_2026-12-15.sql` Zeilen 50–54). Ein serverseitig mit
`sharp` gerechneter Abdruck käme in der RPC **nicht** in `extras`. Die Route
`web/app/api/admin/orte/[id]/route.ts` Zeilen 219–220 reicht `body.bild` unverändert an die RPC.
Das Cockpit schickt den Client-Kandidaten (`guide-abschnitte.tsx` Zeile 177), der keinen Abdruck hat.

Fehlerfall: Admin speichert ein Foto, der Job findet später weder Kennung noch Abdruck – genau die
Lücke, die der Plan schließen will. Ohne neue SQL hält der Satz „kein Bild ohne Fingerabdruck“
auch dann nicht, wenn die API den Abdruck rechnet.

Vorschlag: Wiederholbare SQL, die `abdruck` (64 Hex) mitvalidiert und speichert. Die API-Route holt
das Bild (400 px, wie Python), rechnet den Abdruck und gibt ihn erst dann an die RPC. Dem Client
nicht vertrauen.

### B2 · hoch · S2 · Ein gemeinsamer Schreibhelfer, sonst bleiben Lücken

`foto_schreiben` schreibt nur `name, kennung, breite, hoehe, autor, autor_url` und **mischt** in das
alte Objekt (`google_fotos_pruefen.py` Zeilen 175–188). Der Job schreibt über `FELDER`
(`google_fotos_erneuern.py` Zeile 77) und mischt ebenfalls (`{**ziel, …}`, Zeile 309).
`pflege.google_bild` speichert nicht einmal die Kennung (`pflege.py` Zeilen 435–439).
SQL-Erzeuger (`google_abgleich.py` Zeilen 223–229, `google_lauf.py` Zeilen 225–233) bauen JSON ohne
Kennung und ohne Abdruck. `google_places._foto_info` schreibt ohne Bildabruf (Zeilen 209–215).
`bilder_nachwahl.py` baut den Eintrag selbst (Zeilen 245, 258).

Der Plan listet die Dateien, nennt aber nicht die Feldlisten, die ein neues Feld still streichen.
Der Test „jede Stelle, die `google_foto` schreibt, ohne den Baustein“ fängt SQL-RPCs und
JSON-SQL-Erzeuger nur, wenn er `database/*.sql` und die SQL-Strings in den Scrapern mitprüft.

Fehlerfall: Eine umgestellte Auswahlseite schreibt den Abdruck, die nächste Sichtung oder der Import
setzt ein Foto ohne Abdruck.

Vorschlag: `google_foto_eintrag` als einzigen Bauer; `foto_schreiben`, Job-`FELDER` und alle
SQL-Erzeuger darauf umstellen. SQL-Sichtung: Abdruck in die erzeugte SQL aufnehmen (Bild vorher
laden) **oder** die Sichtung nach dem Ausführen durch S3/den Job nachziehen – im Plan festlegen.
Import `google_places`: Bild einmal mit 400 px laden oder Ort ohne Abdruck nicht aktiv schalten.
`restaurant_bilder.py` aus der Schreibliste nehmen (schreibt nicht) oder als reinen Kandidatenbauer
kennzeichnen; die Schreibstelle bleibt `restaurant_bilder_auswahl.py`.

### B3 · mittel · S1/S2 · Python-dHash und sharp sind nicht dasselbe Verfahren

Heute in Python (`google_fotos_erneuern.py` Zeilen 110–115, Pillow 10.3.0): `Image.open` →
`convert("L")` (ITU-R 601-2: 0,299 R + 0,587 G + 0,114 B) → `resize((17, 16))` **ohne** angegebenen
Filter (Pillow-Standard: Bicubic) → Nachbarvergleich. **Keine** EXIF-Drehung (`exif_transpose` fehlt).

`sharp` 0.35.5: `greyscale()` folgt typischerweise Rec. 709 (0,2126 / 0,7152 / 0,0722); `resize`
Standard ist Lanczos3; `.rotate()` ohne Argument dreht nach EXIF. Google-`/media`-JPEGs haben oft
keine Orientierung; Abweichungen entstehen vor allem durch Graustufe und Filter.

Abstand ≤ 24 und Python/sharp ≤ 6 Bit sind **nicht belegt**. Die bestehenden Tests vergleichen nur
Python mit Python (`tests/test_google_fotos_erneuern.py` Zeilen 51–54). Ein Test mit 20 Bildern nach
dem Bau ist die Abnahme, kein Ersatz für eine vorher festgelegte Pipeline.

Zusätzlich: Der Job lädt mit `maxWidthPx=400` (Zeile 70), die Admin-Vorschau mit 640
(`web/app/api/admin/orte/foto/route.ts` Zeile 9). Der Abdruck muss in beiden Welten aus derselben
Breite entstehen.

Vorschlag: In S1 die Pipeline festschreiben und in beiden Sprachen gleich umsetzen: gleiche
Graustufenformel, gleicher Filter, gleiche Pixelmitten, EXIF in beiden gleich behandeln, beide 400 px.
Den 20-Bilder-Test **vor** S2-Admin als Tor: scheitert er, Toleranz oder Verfahren anpassen, nicht
still 6 Bit belassen. Job und Admin müssen denselben gespeicherten Abdruck vergleichen können –
sonst Admin-Fotos systematisch „kein ähnliches Bild“.

### B4 · mittel · Plan Abschnitt 3 vs. heutiger Job · Kennung weg ist nicht dasselbe wie Hash-Suche

Heute: Steht eine gültige Kennung **nicht** in der heutigen Liste, markiert der Job sofort
„Foto nicht mehr bei Google“ und vergleicht **keine** Bilder (`google_fotos_erneuern.py` Zeilen 13–16
und 270–272). Der Plan sagt in Abschnitt 3 Schritt 2 nur „Kennung fehlt?“ – das kann „keine Kennung
gespeichert“ oder „Kennung nicht in der Liste“ heißen.

Fehlerfall: Nach S3 haben die Bilder Kennungen. Fällt ein Foto aus Googles Zehnerliste, würde eine
Hash-Suche ein **anderes**, ähnliches Foto desselben Orts treffen (gleiche Fassade, anderes Datum).
Oder umgekehrt: der Plan lockert die heutige Regel unbemerkt.

Vorschlag: Im Plan ausdrücklich: Hash-Vergleich **nur**, wenn keine gültige Kennung gespeichert ist.
Gespeicherte Kennung fehlt in der Liste → Markierung, kein Raten. Das entspricht dem Code seit 15.12.

### B5 · mittel · S4 / S5 · Spielplatz-Zusatzbilder, fehlende Kennung, zweiter Erneuerungsweg

Titel und `bilder_weitere` baut `pflege.google_bild` (`pflege.py` Zeilen 435–439) ohne Kennung.
`bilder_weitere` ist höchstens 4 Einträge `{art: google|eigen, google_foto|bild_url, nachweis}`
(`pflege.py` Zeilen 19, 511–530); die Website zeigt sie noch nicht (`web/app/guides/spielplaetze/[slug]/page.tsx`
nutzt nur `ortBildUrl`). Der Job kennt nur `titel` und `zweit` (`bilder_des_orts` Zeilen 174–183);
`AUSGESCHLOSSEN = ("spielplatz", "spielstaette")` (Zeile 68). `fotoMarkierungen` nur `"titel" | "zweit"`
(`web/lib/admin/orte.ts` Zeilen 261–285). Zusätzlich erneuert `pflege.namen_erneuern_ort`
(Zeilen 841–867) Spielplatz-Namen selbst und schreibt die ganzen `extras` ohne Namens-Bedingung
(Zeile 904). Place-IDs der Spielplätze liegen oft in `extras.spielplatz.google.place_id`, der Job
filtert `google_place_id not.is.null` (Zeile 218).

Fehlerfall: S3 muss 245 Titel + 41 Zusatzbilder fast alle ohne Kennung über Fotograf/Maße oder
Bildvergleich finden – und nur, solange der alte Name noch lädt. Job und Pflege schreiben dieselben
Namen gegeneinander; Cockpit zeigt Zusatz-Ausfälle nicht; S5 „Zusatzbild weglassen“ hat auf der
Website noch keine Anzeige. Spielplätze ohne Spalte `google_place_id` fallen aus dem Job.

Vorschlag: Rollen `weitere:0` … festlegen; `schreiben_ort` mit Bedingung auf den jeweiligen Namen;
`fotoMarkierungen` erweitern. `namen_erneuern_ort` nach S4 abschalten oder auf denselben Baustein
legen. Place-ID-Quelle für Spielplätze im Plan nennen. F4 (Abstimmung Spielplatz-Sitzung) bleibt
Voraussetzung. S3 vor Ablauf weiterer Namen, sonst steigt Y in der Abnahme.

### B6 · mittel · S4 · Wöchentlicher Takt, Deckel, Laufzeit

Heute: `laufwoche` alle 14 Tage ab 14.12.2026 (`google_fotos_erneuern.py` Zeilen 139–145);
`deckel_je_lauf` teilt 1.000 durch die Laufmontage (333 oder 500, Zeilen 147–151). Bildvergleich nur
Zeitplan-Montag, erster Versuch (Zeilen 154–165). Workflow-Kommentar, Cron jeden Montag,
`timeout-minutes: 30` (`.github/workflows/google-fotos.yml` Zeilen 1–3, 13, 30). `startpunkt`
rechnet in 14-Tage-Schritten (Zeilen 169–171). Pause 0,2 s je Google-Abruf (Zeile 69).

Wöchentlich: `laufwoche` immer wahr (oder `--zeitplan`-Abbruch streichen); Deckel ≈ 1.000 / 4 oder 5
Montage ≈ 200–250 Abrufe je Lauf. `startpunkt` auf Wochen statt 14-Tage-Blöcke umstellen, sonst
bleibt jeder zweite Lauf am selben Viertel. Nach vollständiger Kennung+Abdruck braucht der Regel-Lauf
kaum `/media`. S3 und das Sicherheitsnetz „Abdruck nachtragen“ zählen gegen denselben Deckel, wenn
sie im selben Monat liegen.

777 Place-Details plus Pause 0,2 s ≈ 2,5 min nur Details, plus Spielplätze und Nachträge: 30 Minuten
können knapp werden, besonders beim ersten Lauf mit Sicherheitsnetz.

Schalter vorhanden: GitHub-Variable `GOOGLE_FOTOS_ERNEUERN` (Workflow Zeile 28, Skript Zeile 429).
Takt und Deckel-Code müssen mit F2 mitwandern; ein neuer Schalter nur für den Takt ist nicht nötig,
wenn F2 im Plan entschieden wird.

Vorschlag: Takt, Deckelverteilung, `startpunkt` und Timeout im Plan als konkrete Codeänderungen
nennen. S3-Ausnahme vom Monatsdeckel (F1) nur für den einmaligen Lauf. Sicherheitsnetz-Abrufe in
den Deckel einrechnen oder eigenes kleines Kontingent.

### B7 · hoch · S5 · „weg“ ist heute unsichtbar für die Website

`ortBildUrl` / `ortZweitBildUrl` (`web/lib/orte.ts` Zeilen 149–158, 234–243) liefern `/ort-foto/…`,
sobald ein Google-Name da ist. `EXTRAS_FELDER` (Zeilen 26–57) lädt `foto_neu_waehlen` **nicht**.
`normalisieren` übernimmt nur diese Felder (Zeilen 94–97). Die Route `/ort-foto` kennt die Markierung
nicht und holt weiter bei Google (`web/app/ort-foto/[slug]/route.ts` Zeilen 87–90, 125–128); der
Bildadress-Cache hängt am Foto-Namen und hält Treffer lange (Zeilen 8–9, 99–111). `OrtHero` zeigt
bei `ortBildUrl === null` gar kein Hero (`ort-hero.tsx` Zeile 15). `BildImg` fällt bei Ladefehler auf
das Symbolbild oder den Platzhalter (`client.tsx` Zeilen 67–106) – das ist der heutige Kaputt-Pfad,
nicht der geplante Sofort-Pfad.

Das Magazin lädt Orte **nicht** über `EXTRAS_FELDER`, sondern eine eigene Spaltenliste ohne
`foto_neu_waehlen` (`web/lib/magazin-daten.ts` Zeilen 282–300).

Betroffen, sobald `ortBildUrl` null liefert:

- Guide-Karten: `ort-karten.tsx`, `kneipen-karte.tsx`, `club-karte.tsx`, `spielplatz-karte.tsx`
  (hat schon `ersatz={typ.bild}`), `wm-karte.tsx`, `wm-startbox.tsx`
- Detailseiten: Restaurant und Kneipe über `OrtHero` (Hero inkl. Essenskreis entfällt ganz, wenn das
  Titelbild null ist – so schon heute ohne Bild); Club mit `{bild && …}`; Spielplatz setzt
  `src={foto ?? typ.bild}`; Weihnachtsmarkt setzt `src={foto ?? WM_BILD}`
- Meta/OG der Detailseiten, JSON-LD (`kneipen-json-ld.ts`, `clubs-json-ld.ts`,
  `weihnachtsmaerkte-json-ld.ts`; Spielplatz-JSON-LD hat kein Bild)
- Magazin-Ortskarten (`magazinOrtFoto`)
- Sitemap: Weihnachtsmarkt-Bilder in `sitemap-gruppen.ts` Zeile 213 (Rückfall schon vorhanden);
  `sitemap-alt.ts` nur, solange `SITEMAP_AUFGETEILT` aus ist
- Kartenpunkte `weihnachtsmaerkte-karte.ts` / `spielplaetze-karte.ts`

Social-Folien nutzen `ortBildUrl` nicht (keine Treffer unter Social-Code; Ortsbilder dort aus
lizenzierten Dateien, `web/scripts/social-ortsbild-lizenzen.mjs`). `/ort-foto` lädt Clubs,
Spielplätze und Weihnachtsmärkte über eigene Zweige (Route Zeilen 78–83) – S5 muss dort mitgelten.

Fehlerfall: Markierung gesetzt, Seite fordert weiter `/ort-foto`, Google 404, erst `BildImg` zeigt
das Symbol – plus unnötige Foto-Abrufe. Ohne `foto_neu_waehlen` in den geladenen Extras kann
`ortBildUrl` die Markierung gar nicht sehen. Magazin bliebe der alte Kaputt-Pfad.

Vorschlag: `foto_neu_waehlen` in `EXTRAS_FELDER` **und** in die Magazin-Abfrage;
`ortBildUrl`/`ortZweitBildUrl` geben bei gültiger Markierung (Name stimmt noch) null; `/ort-foto`
antwortet ohne Google-Abruf mit dem bisherigen Leer-/404-Verhalten, damit Direktaufrufe und
Sitemap nicht weiter Google fragen. `OrtHero`: entfällt das Titelbild, fehlt auch der Essenskreis –
im Plan sagen, ob das so bleiben soll. Eigenes Bild (`bild_url`) bleibt unberührt. Sitemap-`lastmod`
nicht an den Abdruck hängen (siehe B11).

### B8 · mittel · S3 · Kosten, Parallelität, Randfälle

F1: 777 Place-Details sind stimmig, **wenn** die 777 Orte alle aktiven Stellen mit Place-ID sind
(Gastro, Clubs, Märkte, Spielplätze). 1.100–1.400 `/media` halten, **wenn** jedes noch ladende Bild
einmal für den Abdruck mit 400 px geladen wird (Plan S2) **und** die meisten Treffer über die Kennung
gehen. Findet S3 über Kennung, entfällt der Abruf des **alten** Namens; der Abdruck braucht trotzdem
den frischen Namen.

Die 245 Spielplatz-Titel und 41 Zusatzbilder haben nach `google_bild` / SQL-Sichtung **keine**
Kennung. Ohne eindeutigen Fotograf+Maße-Treffer braucht S3 das alte Foto plus Kandidaten – dieselbe
Logik wie heute im Job. Sind Namen schon ≥ 19 Tage alt, steigt die Markierungszahl über die 88
bekannten Gastro-Bilder. 1.117 Abdruck-Abrufe plus Alt-Abrufe ohne Kennung plus tote Namen können
über 1.400 liegen.

Schreiben: der bestehende Job schreibt nur, wenn der Name noch der gelesene ist (`schreiben_ort`
Zeilen 329–340). `foto_schreiben` ebenso. `bilder_nachwahl.py` PATCH ohne Namens-Bedingung
(Zeilen 264–265). S3 muss dieselbe Bedingung haben, sonst überschreibt die Erstbefüllung eine
parallele Admin-Wahl. Pflege-`namen_erneuern` schreibt `extras` komplett ohne Bedingung.

Doppeltes Foto in Googles Liste: `bester_treffer` behandelt das schon (Zeilen 132–134). Hochformat:
dHash streckt auf 17×16, für dasselbe Foto unkritisch; Skalierung 400/640 px ist der größere
Risikofaktor (B3). Dasselbe Motiv an zwei Orten: verschiedene Place-IDs und Kennungen, Abdrücke
unabhängig – kein Konflikt. Zwei **verschiedene** Fotos desselben Orts mit ähnlichem Motiv können
`MIN_VORSPRUNG` 16 verfehlen und markiert werden; das ist die heutige, gewollte Strenge.

Vorschlag: S3 mit Namens-Bedingung und Probe/`--schreiben`; Kostenobergrenze im Bericht inkl. der
Orte ohne Kennung; F1-Ausnahme nur einmal. Zählung 1.117 vor dem Lauf gegen die DB prüfen
(Plan-Tabelle ist Momentaufnahme). Spielplatz-Place-IDs mitzählen.

### B9 · mittel · Recht (nur Einschätzung, kein Rechtsrat) · dHash dauerhaft speichern

Die Maps-Platform-Bedingungen §3.2.3 untersagen Caching von Google-Maps-Inhalt außer nach den
Service Specific Terms und das Erzeugen von Inhalt **aus** Google-Maps-Inhalt. EEA Places §15.4
erlaubt dauerhaft vor allem `place_id`; Zwischenspeichern von Places-Inhalt ist die Ausnahme.
Foto-**Namen** speichert das Projekt schon (mit Owner-Entscheid und früherer Prüfung 08.12.).
Ein dHash ist keine Bildkopie und nicht rückrechenbar zum Foto, wird aber **aus den Pixeln** des
Google-Fotos gebildet und dauerhaft gehalten. Ob das als abgeleiteter Places-Inhalt oder als
„content based on Google Maps Content“ gilt, sagen die Klauseln nicht klar; eine enge Lesart kann
Speichern abgeleiteter Foto-Merkmale kritisch sehen. Die Prüfung 08.12. betraf Foto-Cache und
Bewertungen, nicht diesen Hash.

Vorschlag: Hash nur intern in `extras`, nie öffentlich, Bildbytes weiter verwerfen. Vor dem Bau
kurz gegen die aktuelle Places-Policy halten. Kein Blocker allein aus dieser Einschätzung, aber im
Plan als offenen Punkt führen – nicht als „vereinbar“ festschreiben.

### B10 · mittel · Schalter, Tests, Rückweg fehlen im Plan

Projektregel: neue Funktionen hinter Schalter. Vorhanden: `GOOGLE_FOTOS_ERNEUERN` für den Job.
Nicht genannt: Schalter für S3-Schreiben, für S5-Anzeige, für das Sicherheitsnetz. Rückweg fehlt
(Abdruck ignorieren, alten Bildvergleich, Anzeige wie heute, SQL-Funktion zurück).

Tests im Plan: Baustein, Schreibstellen-Scanner, Python/sharp. Es fehlen: Admin-SQL speichert
`abdruck`; S5 `ortBildUrl` bei Markierung (inkl. Magazin); Spielplatz-Rollen; S3 überspringt
geänderte Namen; wöchentlicher Deckel und `startpunkt`; Job erhält einen schon gespeicherten
Abdruck beim Namenswechsel.

Vorschlag: Schalter und Rückweg in Abschnitt 6/7; die fehlenden Tests in die Abnahme. S5 hinter
einen Schalter in `web/lib/schalter.ts`, Rückweg = Schalter aus.

### B11 · gering · S2 nennt `weihnachtsmaerkte/bilder.py` und `restaurant_bilder.py` als Schreibstellen

`bilder.py` setzt eigene Dateien; `google_foto` bleibt Rückfall (Kopf Zeilen 20–21).
`restaurant_bilder.py` Zeile 15: schreibt nichts in die Datenbank.

Vorschlag: aus der Schreibstellen-Liste nehmen oder als „nur lesen / Kandidaten“ kennzeichnen.

### B12 · gering · `foto_schreiben` und Job mischen in das alte Objekt

Bleibt ein altes Feld (künftig ein alter `abdruck`) stehen, wenn der neue Eintrag ihn nicht setzt
(`google_fotos_pruefen.py` Zeile 179, `google_fotos_erneuern.py` Zeile 309). Die Admin-SQL baut
das Objekt bewusst neu.

Vorschlag: Objekt immer neu bauen, analog `admin_ort_bild_setzen`.

### B13 · gering · Sitemap-`lastmod` hängt an `extras.google_foto`

Der Trigger in `database/sitemap_lastmod_2026-12-12.sql` Zeilen 66–71 zählt `google_foto` und
`bild_zweit` zu den sichtbaren Extras. S3 schreibt neue Namen, Kennungen und Abdrücke; danach
erscheinen hunderte Ortsseiten als „frisch geändert“, obwohl sich die Seite nicht ändert.

Vorschlag: Abdruck-Nachtrag nicht als Inhaltsänderung werten, oder den einmaligen lastmod-Sprung
im Plan erwähnen. `bilder_weitere` fehlt in der Trigger-Liste – Zusatzbilder ändern die Sitemap
heute ohnehin nicht, weil die Website sie nicht zeigt.

## Geprüft, ohne Befund (soweit der Plan reicht)

- Ursache und Ziel (Kennung zuerst, kein Google-Bild speichern, keine Ersatz-Bildkopie) passen zum
  Code und zur Entscheidung vom 15.12. / Plan Abschnitt 3.
- Toleranzwerte 24 / 16 sind die heutigen Job-Grenzen und können bleiben, wenn der Abdruck
  reproduzierbar ist.
- Admin-Bildwahl betrifft das Titelbild; Essensbild und Spielplatz-Zusatzbilder laufen über die
  Python-Werkzeuge – S2 muss das so trennen. `admin_ort_bild_setzen` gilt auch für Spielplätze
  (nur Spielstätten sind ausgenommen).
- `/ort-foto` speichert Google-Bilder nicht auf der Platte; der Plan ändert das zu Recht nicht.
- `main.py` / `pipeline/` schreiben keine Google-Foto-Felder.
- Social-Folien hängen nicht an `ortBildUrl`.

## Gesamturteil

baufähig: **nein**

Die Richtung stimmt, aber S2 ist gegen den Code unvollständig abgesichert (B1 SQL, B2 ein Baustein
für alle Schreiber inkl. Feldlisten und SQL), S5 kann ohne `foto_neu_waehlen` in den öffentlichen
Extras und in der Magazin-Abfrage nicht greifen (B7), das Hash-Verfahren Python/sharp ist nicht
festgelegt (B3), die Kennungsregel ist unscharf (B4), und Spielplätze brauchen Kennung, Place-ID
und einen einzigen Erneuerungsweg (B5). Nach Einarbeitung von B1–B8 und B10 in den Plan: erneut
prüfen, dann bauen.
