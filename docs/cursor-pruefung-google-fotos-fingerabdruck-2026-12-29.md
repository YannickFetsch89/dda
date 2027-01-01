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

## Nachprüfung (Fassung 3)

Grundlage: Plan Fassung 3 inkl. Historie und Nachtrag (F1–F6 entschieden), dieser Bericht B1–B13,
Code unverändert. Kein Code geändert.

### 1. Befunde B1–B13

| Befund | Stand in Fassung 3 |
|---|---|
| B1 Admin-SQL | gelöst im Plan: Route lädt selbst, SQL nimmt `abdruck` (S2). Umsetzung steht aus. |
| B2 ein Bauer | gelöst im Plan: `google_foto_eintrag`, Schreibstellen-Test inkl. SQL. `foto_schreiben`/`FELDER` nicht mehr namentlich, aber über den Bauer abgedeckt. |
| B3 Python vs. sharp | gelöst als eigenes Verfahren v2 mit Tor-Test; Restlücken siehe N6. |
| B4 Kennungsregel | gelöst: Kennung fehlt in der Liste → Markierung, kein Raten (Abschnitt 3 Regel 2). |
| B5 Spielplätze | im Plan gelöst (Rollen, Place-ID-Quelle, `namen_erneuern_ort` entfällt). Admin-Kandidaten und S5c-Indizes siehe N8, N12. |
| B6 Takt/Deckel | überholt durch F1/F2 (täglich, kein Monatsdeckel). Neue Lücken N4, N5. |
| B7 Anzeige | im Plan: `foto_neu_waehlen` in `EXTRAS_FELDER` und Magazin, Schalter, 404 ohne Google. Widerspruch Übergangsfrist vs. `ortBildUrl` siehe N2. |
| B8 S3 | im Plan: neu zählen, Namens-Bedingung, Place-ID. Kostenobergrenze und Notbremse siehe N4. |
| B9 Recht | als F6 geführt und vom Auftraggeber entschieden. Kein neuer Rechtsbefund. |
| B10 Schalter/Tests/Rückweg | weitgehend: Schalter S5/S5b, Testliste. Lücken N3, N11, N13. |
| B11 Nicht-Schreiber | gelöst. |
| B12 neu bauen | gelöst. |
| B13 lastmod | S7 im Plan. Reihenfolge und `foto_neu_waehlen` siehe N10. Historie zu B6 nennt noch den wöchentlichen Takt; maßgeblich ist Fassung 3. |

### 2. Verfahren v2

Die Schritte 1–5 sind so weit festgelegt, dass Python und TypeScript dieselbe Rechnung schreiben
können: 400 px, RGB ohne Drehung (sharp `autoOrient` ist standardmäßig aus; Pillow dreht nicht
von selbst), feste Graustufenformel, ganzzahlige Zellgrenzen, Vergleich `>`. Hochformat strecken
ist klar.

Nicht eindeutig genug für das Tor „0 Bit, höchstens 2“:

- Bit-Packung nach hex (Reihenfolge der 256 Bits, erstes Byte) fehlt.
- Leere Zelle, wenn eine Kante kürzer als 17 bzw. 16 ist: Abbruch oder Sonderfall?
- Mittelwert: Summe/Anzahl als float, oder vorher runden?
- sharp wendet ohne `ignoreIcc` ein ICC-Profil an; Pillow tut das beim bloßen `convert("RGB")` nicht. JPEG von Google ist meist ohne Profil, die 20 Testbilder aus `web/public/ort-bilder/` können eins haben.

Das Tor fängt Abweichungen, ersetzt aber die fehlende Festlegung nicht (N6).

### 3. Neu seit Fassung 2 – Kurzbefund

**Täglicher Lauf.** Fälligkeit nach `name_datum` (7 Tage) und Alarm ab 12 Tagen passen zur beobachteten Haltbarkeit (~14 Tage noch gültig, ≥ 19 tot). `laufwoche`, Deckel, `startpunkt`, `vergleiche_erlaubt` können entfallen; die Tests in `tests/test_google_fotos_erneuern.py` (Zeilen 169–202) müssen mit. Der Workflow braucht Cron täglich, SMTP für Mails und 60 Minuten Timeout. `--zeitplan` darf nicht mehr in „Zwischenwochen“ enden.

**Notbremse / Alarme / Supabase.** 3.000 `/media` je Lauf sind als Notbremse verständlich, kollidieren aber mit S3 (N4). Systemalarme sofort an `hallo@diesdas.events` passen zum vorhandenen SMTP-Weg (`pipeline/lauf_warnungen.py`, `pipeline/geburtstag_mails.py`); der Foto-Workflow hat diese Secrets heute nicht. Optionaler Anstoß nach Vorbild `database/waechter_anstoss_2026-12-11.sql` ist machbar (gleiches Token mit Actions-Recht), braucht aber eigene SQL, Herzschlag des Foto-Jobs und die Workflow-Datei `google-fotos.yml` statt `waechter.yml`. „Letzter erfolgreicher Lauf älter als 2 Tage“ ist bei täglichem Soll richtig.

**Massen-Schutz > 5 %.** Sinnvoll gegen ein geändertes `googleMapsUri`-Format. Offen: Nenner (Bilder mit Kennung), Schwelle bei kleinen Mengen, Zusammenspiel mit der Notbremse, wenn die Abdruck-Suche viele `/media` braucht (N7).

**Übergangsfrist.** Fachlich stimmig: zuletzt eingetragener Name bleibt ein Places-Name. Die Website-Route darf die Markierung nicht in die DB schreiben (öffentliche Route, heute nur Cache-Tag). Der Plan sagt das Gegenteil (N1). Folge für die Anzeige: N2.

**Wochenmail / Admin.** Empfänger und SMTP-Weg passen. `fotoMarkierungen` kennt nur `titel`|`zweit`; Cockpit und Listen-API lesen keine `bilder_weitere`-Namen. Rollen `weitere:n` brauchen neue Felder (N8).

**S5b.** Cache heute über die Argumente von `bildQuelle` (Slug, eigener Pfad bzw. **Name**). Nur den Kommentar „Schlüssel = Kennung“ zu ändern reicht nicht (N3). `?v=` bleibt draußen, die Sicherung gegen erzwungene Abrufe bleibt, wenn der Cache-Schlüssel weiter aus Serverdaten kommt, nicht aus der URL. Ohne Kennung: Name wie heute. `?bild=zweit` braucht die Kennung aus `bild_zweit.google_foto` (`zweitBildQuelle` liefert sie heute nicht). Clubs, Spielplätze, Weihnachtsmärkte laufen durch dieselbe Route und dieselben Lader (`SPALTEN_MIT_EXTRAS` / `normalisieren`). Getauschtes Foto: neue Kennung → neuer Eintrag, sofern die Kennung wirklich im Cache-Schlüssel steckt und nicht weiter der Name.

**Abdruck intern.** `normalisieren` allein reicht nicht (N9).

**S5c / S5d.** S5c nennt nicht `google_fotos_auswahl.py` und `restaurant_bilder_auswahl.py`; die Restaurant-Auswahl sortiert Inhaberfotos schon (`ist_inhaber`). Spielplatz-Pflege koppelt die Anzeige- an die Speicher-Indizes. S5d: `googleMapsUri` wird heute nach dem Auslesen der Kennung verworfen; Karten und Magazin zeigen den Nachweis oft ohne Link (N14, N15).

**F1 / S7.** SKU-Zuordnung stimmt mit der globalen Preisliste (Stand 16.12.2026): Feld `photos` = Place Details Essentials (IDs Only), unbegrenzt frei; `/media` = Place Details Photos, 1.000 frei, dann 7 $/1.000. Das Mengengerüst 1.900 Bilder widerspricht Abschnitt 5 (1.117). S7 ist nötig, sonst macht der tägliche Namenswechsel die Sitemap täglich „frisch“; S7 muss vor dem ersten solchen Schreib-Lauf live sein (N10).

### Neue Befunde

### N1 · hoch · S5 Zeilen 187–188 · `/ort-foto` soll die Markierung in die Datenbank schreiben

Plan: Lehnt Google den Namen ab, setzt `/ort-foto` den Grund auf „lädt nicht mehr“ (wie
`adresseVerwerfen`). Die Route hat heute nur den Lese-Client über `ortLaden` und verwirft höchstens
den Next-Cache (`route.ts` Zeilen 31–37, 131–132). Ein Schreibzugriff von der öffentlichen
Bildroute wäre ein neuer Schreibweg, ohne Admin-Sitzung, und widerspricht der Frage, wie das ohne
DB-Schreiben der Website geht.

Ohne DB-Schreiben: Die Route antwortet weiter 404; `BildImg` zeigt den Ersatz. „Lädt nicht mehr“
setzt nur der tägliche Job, wenn er den noch gespeicherten Namen per `/media` prüft (diese Abrufe
in die Notbremse). Bis zum nächsten Lauf bleibt die Seite beim heutigen Kaputt-Pfad.

Vorschlag: `/ort-foto` schreibt nicht. Job prüft markierte Übergangs-Namen und setzt den Grund.
S5-Text und Abnahme daran anpassen.

### N2 · hoch · Abschnitt 3 Regel 2 vs. S5 · Übergangsfrist und `ortBildUrl` widersprechen sich

Regel 2: Foto „nicht mehr unter den 10“ bleibt sichtbar, solange der Name lädt. S5: `ortBildUrl` /
`ortZweitBildUrl` geben null, sobald eine Markierung „lädt nicht mehr“ gilt. Unklar bleibt, was
`ortBildUrl` bei Grund „nicht mehr unter den 10“ liefert. Null würde die Übergangsfrist aufheben;
die heutige URL würde weiter `/ort-foto` anfragen – richtig für die Frist, aber nur zusammen mit N1.

Vorschlag: Bei „nicht mehr unter den 10“ weiter die `/ort-foto`-URL; null erst bei „lädt nicht mehr“
(und „keine Place-ID“, falls die Seite kein Google-Foto mehr zeigen soll). Schalter
`FOTO_MARKIERUNG_AUSBLENDEN` gilt für den Null-Fall.

### N3 · hoch · S5b / `bildQuelle` · Cache-Schlüssel ist heute der Funktionsaufruf mit dem Namen

`bildQuelle` ist `"use cache"`; Next nimmt die Argumente in den Schlüssel. Heute:
`bildQuelle(slug, eigenes, kennung.google, …)` mit dem Foto-**Namen** (`route.ts` Zeilen 99–106,
125–126). Ein neuer Name erzeugt schon deshalb einen neuen Eintrag. Steht die Kennung nur im
Kommentar und der Name bleibt Argument, spart S5b nichts. Der Google-Abruf braucht weiter den
aktuellen Namen, darf ihn aber nicht zum Cache-Schlüssel machen (sonst wäre der Schlüssel wieder
der Name). Frischen Namen aus der DB lesen, Schlüssel = Kennung (sonst Name), Abruf mit dem
gelesenen Namen. `?v=` weiter ignorieren. `zweitBildQuelle` muss die Kennung mitliefern. Eigenes
`bild_url` bleibt Schlüssel = Adresse. Tests: gleicher Eintrag bei neuem Namen und gleicher Kennung;
neuer Eintrag bei anderer Kennung; kein neuer Eintrag durch `?v=` oder fremde Query.

### N4 · hoch · S3 / F1 / Notbremse · Erstbefüllung kann an 3.000 Abrufen scheitern

F1: Erstbefüllung 2.500, höchstens 5.000 `/media`. S4: Notbremse 3.000 je Lauf, dann Abbruch.
S3 soll direkt nach S2 laufen und dieselbe Variable `GOOGLE_FOTOS_ERNEUERN` nutzen. Liegt die
Bremse auch auf S3, bricht der Lauf in der oberen F1-Spanne ab. S3 braucht eine eigene Obergrenze
(die neu gezählte F1-Zahl) oder mehrere Läufe mit Fortschritt. Die 3.500 `/media` für die
Spielplatz-Auswahl in F1 gehören nicht zu S3; im Plan trennen.

### N5 · mittel · S4 / Workflow · SMTP, Cron, `--zeitplan`, Probe ohne `/media`

`.github/workflows/google-fotos.yml` hat weder SMTP-Secrets noch einen täglichen Cron (heute
Montag). Ohne SMTP gibt es weder Wochenmail noch Sofortalarm. `--zeitplan` beendet heute
Nicht-Laufwochen sofort (`google_fotos_erneuern.py` Zeilen 422–424). Probe ohne `--schreiben`
darf weiter keine `/media` kosten, sonst umgeht ein manueller Start die alte Deckellogik ohne
Ersatz außer der Notbremse. Schreibende manuelle Starts: Bildvergleich erlauben ist gewollt (F1),
die Notbremse muss dann greifen. Tests für `laufwoche`/`deckel_je_lauf`/`vergleiche_erlaubt`
ersetzen.

### N6 · mittel · Abschnitt 4 · v2 nicht in allen Punkten eindeutig

Siehe Abschnitt 2 dieser Nachprüfung. Zusätzlich festlegen: hex-Packung, leere Zellen, Mittelwert,
`ignoreIcc: true` bzw. gleiches Farbverhalten, und dass `maxWidthPx=400` die Breite deckelt, die
Höhe aber mitkommt (Hochformat). Tor-Testbilder ohne EXIF-Sonderweg lassen.

### N7 · mittel · Massen-Schutz · Nenner, kleine Mengen, Notbremse

„Mehr als 5 % der Bilder mit Kennung“: 5 % von 20 Bildern sind 1 – ein Ort ohne Treffer könnte
schon auslösen oder, je nach Rundung, nie. Abdruck-Suche für alle Verdachtsfälle kann die
Notbremse reißen; dann Abbruch mit Alarm, nichts halb markieren. Nach S3 haben fast alle Bilder
eine Kennung; der Schutz gilt ab dann. Regel im Plan mit Mindestanzahl und Verhalten bei
Notbremse ergänzen.

### N8 · mittel · S4/S5 / Admin · Rollen `weitere:n` fehlen in den Lesewegen

`fotoMarkierungen` iteriert nur `titel` und `zweit` (`web/lib/admin/orte.ts` Zeilen 261–285).
Liste und Cockpit laden `zweit_name`, nicht `bilder_weitere`
(`web/app/api/admin/orte/route.ts` Zeile 16, `cockpit.ts` Zeile 146). Ohne diese Namen gilt eine
Zusatz-Markierung nicht als offen. Wochenmail und Übersicht „Zusatz n“ brauchen dieselben Felder.

### N9 · mittel · S5 „Abdruck bleibt intern“ · `normalisieren` allein reicht nicht

`google_foto` steht vollständig in `EXTRAS_FELDER` (`web/lib/orte.ts` Zeile 27); PostgREST liefert
das ganze Objekt. `normalisieren` (Zeilen 94–97) kann `abdruck` und `name_datum` streichen, bevor
Seiten `DddOrt` sehen. Daneben:

- Magazin baut `extras` selbst und setzt `google_foto` ungefiltert
  (`web/lib/magazin-daten.ts` Zeilen 282–300).
- `/ort-foto` und `ortBildUrl` brauchen weiter `name` und für S5b `kennung`, nicht den Abdruck.
- Admin-GET liefert `google_foto` an die Admin-Oberfläche (Zeile 36) – intern vertretbar, der
  Abdruck muss nicht in den Browser.
- RLS `orte_lesen`: SELECT für aktive Zeilen inkl. `extras` (`database/schema_orte.sql` Zeilen
  65–67). Wer den anon-Key und die Projekt-URL kennt, kann `extras` lesen, heute schon inkl.
  Foto-Name. Der Abdruck wäre dort ebenso lesbar. Social liest nur `id, instagram`.

Vorschlag: dieselbe Streichfunktion in `normalisieren` und in der Magazin-Abbildung; Admin-JSON
ohne `abdruck`/`name_datum`. Öffentliches RLS als bekanntes Restrisiko benennen (wie beim
Foto-Namen) oder eine View ohne diese Felder – im Plan entscheiden.

### N10 · mittel · Reihenfolge S3 / S4 / S7 · lastmod und Cache

S3 direkt nach dem Deploy von S2 ist richtig (Namen laufen ab). S7 muss **vor** dem ersten
Schreib-Lauf von S3 oder S4 ausgeführt sein, sonst setzt schon S3 und danach jeder tägliche
Namenswechsel `inhalt_geaendert_am`. Der Sitemap-Test verlangt jedes neue `EXTRAS_FELDER`-Feld
im Trigger oder in `ausgenommen` (`web/tests/sitemap-zuordnung.test.ts` Zeilen 182–183);
`foto_neu_waehlen` gehört in `ausgenommen`, wie der Plan sagt. S5b sollte live sein, bevor der
tägliche Job Namen wechselt, sonst zahlt die Website weiter `/media` je neuem Namen (F1
≈ 2.000 Website-Abrufe gilt nur mit S5b). S5 vor oder mit dem ersten Lauf, der massenhaft
markiert, sonst bleiben kaputte Bilder im alten Pfad.

Vorschlag: Reihenfolge S1 → S2 (inkl. SQL) → S7 → S5b → S5 → S3 → S4 → S6. F4 vor Änderungen
an `scraper/spielplaetze/*`.

### N11 · mittel · S4 optionaler Anstoß · Herzschlag fehlt

`waechter_anstoss_2026-12-11.sql` schreibt Prüfungen und stößt `waechter.yml` auf dem Hauptbranch
an (Zeilen 216–217). Der Foto-Job hinterlässt keinen Laufsatz in der DB. Ohne Tabelle oder Feld
„letzter erfolgreicher Foto-Lauf“ kann Supabase die 2-Tage-Regel nicht prüfen. Eigene SQL, nicht
die Wächter-Datei umbiegen. Token darf weiter nur Actions dieses Repos. Solange der Anstoß
optional bleibt, Alarm „Name zu alt“ als Pflicht behalten.

### N12 · mittel · S2 Admin / Spielplätze · Kandidaten-Route kennt nur `google_place_id`

`web/app/api/admin/orte/[id]/google-fotos/route.ts` Zeilen 14–19 liest die Spalte
`google_place_id`. Spielplätze speichern die Place-ID unter `extras.spielplatz.google.place_id`
(`pflege.py` Zeilen 302–303). Ohne Fallback kann der Admin Spielplatz-Fotos nicht wählen und S5c
dort nicht greifen. S2/S5 nennt die Admin-Bildwahl für Spielplätze, die Route nicht.

### N13 · gering · Tests und Rückweg unvollständig gegenüber Fassung 3

In der Abnahme fehlen: Job setzt „lädt nicht mehr“ ohne Website-Schreiben; `ortBildUrl` während
der Übergangsfrist; S5b mit `?bild=zweit` und ohne Kennung; Massen-Schutz und Notbremse in einem
Lauf; Sitemap-`ausgenommen` für `foto_neu_waehlen`; Magazin streicht `abdruck`. Rückweg S5b/S5
über Schalter ist genannt. Rückweg S7 (Trigger wieder ganzes `google_foto`) fehlt. Täglicher Takt
braucht keinen eigenen Schalter, wenn F2 gilt; Notaus bleibt `GOOGLE_FOTOS_ERNEUERN`.

### N14 · gering · S5c · fehlende Werkzeuge und Index-Kopplung

`bilder_nachwahl.py` und die Admin-Liste folgen heute der Google-Reihenfolge. Die
Restaurant-Auswahl sortiert Inhaber schon. `google_fotos_auswahl.py` nicht in der S5c-Liste.
Spielplatz-`kandidaten_fuer` muss Anzeige und Speichern dieselben Indizes behalten
(`pflege.py` Zeilen 249–254): Sortierung nur in der Anzeige, nicht in der Indexliste, oder beides
gleich. `ist_inhaber` wiederverwenden.

### N15 · gering · S5d · `googleMapsUri` wird nicht gespeichert, nicht jeder Nachweis ist ein Link

Job-`foto_info` und Admin-`googleKandidaten` behalten nur die Kennung, nicht die URI
(`google_fotos_erneuern.py` Zeilen 82–85, `guides.ts` Zeilen 38–45). Ohne gespeicherte URI muss
S5d den Link aus Kennung plus Place-ID bauen; die Vorlage steht in `foto_kennung.py` Zeile 9.
Nachweise mit Link heute: `OrtHero`, Club-, Spielplatz-, Weihnachtsmarkt-Detail
(`ortBildAutorUrl` / `ortZweitNachweis`). Karten zeigen `Foto: …` ohne Link
(`ort-karten.tsx`, `kneipen-karte.tsx`, `club-karte.tsx`, `wm-karte.tsx`). Magazin ebenso
(`magazin.tsx` Zeile 62). Spielplatz-Karten ohne Nachweis. Ortsseiten der Spielstätten nutzen
kein Google-Foto. Plan festlegen: Link nur auf Detail-Nachweisen oder auch auf Karten/Magazin.
Social-Folien bleiben außen vor.

### N16 · gering · F1 Mengengerüst · 1.900 vs. 1.117

Abschnitt 5 zählt 1.117 Bilder. F1 rechnet mit ca. 1.900 (831 + 350 × 3). Die SKU- und
Preisangaben stimmen; die laufende Website-Zahl 2.000 `/media` im Monat nur mit S5b und nach
Abzug anderer Photo-Nutzung desselben Kontos (Admin-Vorschau, Auswahlwerkzeuge). Vor S3 neu
zählen, F1-Gerüst an Abschnitt 5 anbinden.

### Gesamturteil Nachprüfung

baufähig: **nein**

B1–B13 sind in Fassung 3 weitgehend eingearbeitet oder entschieden. Blockierend bleiben N1
(`/ort-foto` soll in die DB schreiben), N2 (Übergangsfrist vs. `ortBildUrl`), N3 (S5b wirkt nur,
wenn der Next-Cache-Schlüssel wirklich die Kennung ist) und N4 (S3 gegen Notbremse 3.000).
Danach N5–N12 in den Plan, v2 um N6 ergänzen, Reihenfolge S7/S5b vor dem täglichen Schreiben.
Dann erneut prüfen.

## Nachprüfung (Fassung 4)

Grundlage: Plan Fassung 4 inkl. Abschnitt 6a und Historie, dieser Bericht Abschnitt
„Nachprüfung (Fassung 3)“, Code im Worktree `fork-orte-guide-935048` (unverändert). Kein Code geändert.
Next.js 16.4.6 mit `cacheComponents` (`web/package.json` Zeile 20, `web/next.config.ts` Zeile 15).

### 1. Befunde N1–N16

| Befund | Stand in Fassung 4 |
|---|---|
| N1 Job setzt „lädt nicht mehr“ | gelöst: Regel 4 und S5, Website schreibt nicht. Rest: `/ort-foto` muss die Markierung vor dem Cache prüfen (M1); alte Grund-Texte (M5). |
| N2 Übergangsfrist vs. `ortBildUrl` | in Abschnitt 3 und S5 gelöst: normale `/ort-foto`-Adresse bei „nicht mehr unter den 10“, null erst bei „lädt nicht mehr“; „keine Place-ID“ erst nach Job-Prüfung. Widerspruch in der Abnahme (M3). |
| N3 Cache-Schlüssel Kennung, Name intern | im Plan so beschrieben und in Next 16 umsetzbar (siehe Abschnitt 2). Lücke beim gemerkten Fehlschlag (M1) und beim Lader/`fotoOrt` (M4). |
| N4 S3 eigene Obergrenze, fortsetzbar | teilweise: Notbremse 3.000 gilt nicht mehr für S3, Fortsetzen über vorhandenen Abdruck steht. Die Formel Bilder × 1,5 widerspricht F1 (M2). |
| N5 Workflow/SMTP/Probe/Tests | gelöst im Plan (S4). |
| N6 v2 eindeutig | gelöst: Farbprofil, Mittel ohne Runden, leere Zellen, Bit-Packung, `maxWidthPx` begrenzt die Breite. |
| N7 Massen-Schutz | gelöst: mindestens 20 und mehr als 5 %, Abbruch bei Notbremse. Abnahme nennt die 20 noch nicht (M8). |
| N8 Admin `weitere:n` | gelöst im Plan (S4). |
| N9 Streichfunktion / RLS | gelöst: drei Wege, Tests, RLS als bekanntes Restrisiko wie beim Foto-Namen. `name` und `kennung` müssen bleiben. |
| N10 Reihenfolge | die Folge in 6a ist die richtige. Zwischenstände sind tragfähig, mit den Resten M1, M2, M5, M6. |
| N11 Herzschlag | gelöst im Plan (eigene SQL, Wächter-Datei bleibt). |
| N12 Admin-Kandidaten Place-ID | Route im Plan. Die Admin-Oberfläche sperrt Spielplätze weiter über die Spalte (M6). |
| N13 Tests/Rückweg | weitgehend. Abnahme-Satz zu „Markierung null“ (M3). |
| N14 S5c | gelöst: Werkzeuge und Index-Kopplung. `ist_inhaber` liegt in `restaurant_bilder.py` und wird von der Auswahl re-exportiert. |
| N15 S5d | Link nur Detailseiten, URI aus Kennung und Place-ID. Place-ID-Quelle für Spielplätze fehlt (M7). |
| N16 Mengengerüst | gelöst: 1.117 Bestand, F1 mit Ziel ≈ 1.900. |

### 2. Die besonders gefragten Punkte

**N1/N2.** Nur der tägliche Job setzt „lädt nicht mehr“, per `/media` des gespeicherten Namens;
diese Abrufe zählen gegen die Notbremse. Die Website schreibt nicht. In der Übergangsfrist liefern
`ortBildUrl` und `ortZweitBildUrl` weiter die normale `/ort-foto`-Adresse; `/ort-foto` holt das Foto
weiter bei Google, solange der Name gilt. Null und 404 ohne Google-Abruf erst bei „lädt nicht mehr“.
„Keine Place-ID“ wartet, bis der Job den Namen als tot geprüft hat. Eigenes `bild_url` bleibt.
Das ist widerspruchsfrei – außer dem alten Abnahme-Satz (M3). Der Magazin-Weg läuft über
`ortBildUrl` (`web/lib/magazin-daten.ts` Zeilen 264–267) und folgt derselben Regel, sobald
`foto_neu_waehlen` in der Magazin-Abfrage steht.

**N3 / `"use cache"`.** Heute ist `bildQuelle(slug, eigenes, name, hoechstens30Tage)` der Schlüssel
(`web/app/ort-foto/[slug]/route.ts` Zeilen 99–106 und 123–126). Next 16 nimmt die serialisierbaren
Argumente in den Schlüssel; Werte aus der umgebenden Funktion würden mitgebunden. Der neue Aufbau
ist umsetzbar: Argumente Slug, Rolle und Schlüssel (Kennung, sonst Name, sonst eigene Adresse);
den Foto-Namen in `bildQuelle` über die Lader lesen, nicht aus `GET` schließen. Dann bleibt der
Name draußen, ein neuer Name derselben Kennung trifft denselben Eintrag, ein getauschtes Foto
(andere Kennung) bekommt sofort einen neuen. `?v=` und andere Query-Werte bleiben draußen; niemand
erzwingt von außen neue Google-Abrufe. `bildQuelle` hat schon ein ausdrückliches `cacheLife`
(Zeilen 103–111). In Next 16 gilt dann die äußere Lebensdauer, auch wenn die inneren Lader kürzer
cachen (`NORMAL`: revalidate 600 s, expire 3600 s in `web/lib/orte.ts` Zeilen 269–270, ebenso
Spielplätze und Weihnachtsmärkte). Der Lader muss den Namen nur beim Füllen des Eintrags liefern,
nicht 30 Tage lang frisch halten. Nach einem Job-Lauf kann der Lader den Namen bis etwa 10 Minuten
(schlimmstenfalls bis zum Ablauf nach 1 Stunde) alt halten; ein 7 Tage alter Name lädt noch.
Das reicht für den Erfolgsfall. Es reicht nicht für den gemerkten Fehlschlag (M1).
„Orte-Lader“ darf nicht nur `ortLaden` heißen: Clubs mit Score unter 7, Spielplätze und
Weihnachtsmärkte kommen über `fotoOrt` (Route Zeilen 76–84).

**N4.** Eigene Obergrenze und Fortsetzen sind der richtige Schnitt. Die Zahl selbst ist nicht
schlüssig (M2).

**N6.** v2 ist jetzt eindeutig genug für das Tor „0 Bit, höchstens 2“: RGB ohne EXIF und ohne
Farbprofil, feste Graustufe als Fließkomma, ganzzahlige Zellgrenzen, Mittel ohne Runden, leere
Zelle = Fehler, Packung Bit i als höchstes im Nibble, Hex klein.

**N9.** Eine Streichfunktion auf `normalisieren`, Magazin-Abbildung und Admin-Antworten deckt die
Seiten- und Admin-Wege. `/ort-foto` liest weiter über `normalisieren` und braucht `name` und
`kennung`. Das RLS-Restrisiko ist richtig beschrieben: `orte_lesen` gibt aktive Zeilen samt
`extras` frei (`database/schema_orte.sql` Zeilen 65–67), wie heute den Foto-Namen. Die Entscheidung,
das so zu lassen, ist nachvollziehbar.

**N10.** S1 → S2 → S7 → S5b → S5 → S3 → S4 → S6 ist umsetzbar. S7 vor dem ersten Massen-Schreiben
hält `lastmod` ruhig. S5b vor S4 verhindert, dass tägliche Namenswechsel die Website erneut
`/media` kosten. S5b live bei noch wenigen Kennungen ist harmlos: ohne Kennung bleibt der Schlüssel
der Name, wie heute. S5 vor S3 blendet erst aus, wenn der Grund „lädt nicht mehr“ heißt; die heute
schon toten Bilder bleiben bis S3 auf dem alten 404-Pfad. S3 vor S4 füllt Abdruck und Kennung,
bevor der tägliche Job läuft. `namen_erneuern_ort` darf bis S4 nur die Namen tauschen und muss
Abdruck und Kennung stehen lassen. Schaden droht vor allem, wenn S5b gemerkte Fehlschläge nicht
löst (M1), S3 an der zu kleinen Obergrenze hängt (M2) oder S5 die alten Gründe nicht kennt (M5).

### Neue Befunde

### M1 · hoch · S5b / `bildQuelle` · gemerkter Fehlschlag überlebt den neuen Namen

Heute ist der Cache-Schlüssel der Foto-Name. Schlägt `/media` fehl, merkt sich `bildQuelle` das
1–2 Tage (`route.ts` Zeilen 106–111). Schreibt der Job danach einen neuen Namen, ist der Schlüssel
neu, der nächste Aufruf fragt Google erneut.

Nach S5b ist der Schlüssel die Kennung. Derselbe Fehlschlag bleibt unter derselben Kennung stehen.
S3 und der tägliche Job schreiben neue Namen, ohne den Next-Cache zu leeren; `revalidateTag` auf
`ort-foto:<slug>` setzt heute nur die Admin-Bildwahl (`web/app/api/admin/orte/[id]/route.ts`
Zeilen 223–225). Ein wiederhergestelltes Foto kann bis zu zwei Tage unsichtbar bleiben. Die
Abnahme „keine 404 außer bei markierten Bildern“ würde das treffen.

Vorschlag: Treffer weiter je Kennung bis 30 Tage merken. Fehlschläge kürzer merken oder an den
gelesenen Namen binden, sodass ein neuer Name sofort neu fragt. `GET` prüft „lädt nicht mehr“
vor `bildQuelle`. Test: nach gemerktem Fehlschlag und neuem Namen derselben Kennung kommt wieder
ein Bild, ohne dass `?v=` den Schlüssel ändert.

### M2 · mittel · S3 Zeilen 167–168 · Obergrenze Bilder × 1,5 liegt unter F1

Nach dem heutigen Bestand: 1.117 × 1,5 ≈ 1.676 `/media`, Deckel höchstens 6.000. F1 rechnet für
die Erstbefüllung ca. 2.500, höchstens 5.000. Die Spielplatz-Titel und Zusatzbilder haben keine
Kennung; ohne eindeutigen Fotograf-und-Maße-Treffer braucht S3 das alte Foto, Kandidaten und
danach den Abdruck vom frischen Namen. 1.676 kann den ersten Lauf abbrechen. Fortsetzen hilft
nur, wenn dieselbe zu kleine Grenze beim Neustart nicht wieder greift, bevor der Rest durch ist.

Vorschlag: Obergrenze = die neu gezählte F1-Spanne, mindestens 5.000, höchstens 6.000. Die 3.500
für die spätere Spielplatz-Auswahl bleiben außerhalb von S3.

### M3 · mittel · Abnahme Zeilen 382–383 · „bei Markierung null“ widerspricht der Übergangsfrist

S5 sagt: null erst bei „lädt nicht mehr“. Die Abnahme sagt weiter: `ortBildUrl` /
`ortZweitBildUrl` / Magazin geben bei Markierung null, und `/ort-foto` fragt bei Markierung nicht
bei Google. Wer die Abnahme umsetzt, hebt die Übergangsfrist auf.

Vorschlag: Abnahme an S5 angleichen: null und kein Google-Abruf nur bei „lädt nicht mehr“;
„nicht mehr unter den 10“ behält die `/ort-foto`-Adresse, solange der Name lädt.

### M4 · mittel · S5b Zeilen 261–264 · Lader, Rolle, Weihnachtsmarkt-Frist, kein Abschluss über den Namen

`ortLaden` kennt weder Spielplätze noch Weihnachtsmärkte noch Clubs unter Score 7
(`fotoOrt` in der Route). `hoechstens30Tage` ist heute ein Argument von `bildQuelle` (Weihnachtsmärkte,
Plan E12). Fällt es weg, ohne den Typ intern zu lesen, merkt sich die Route Markt-Adressen 45 statt
30 Tage. Wird der Name in `GET` gelesen und in `bildQuelle` nur verwendet, bindet Next ihn als
Schlüssel, und S5b spart nichts. `fotoKennung` und `zweitBildQuelle` liefern heute nur den Namen
(Route Zeilen 87–91, `web/lib/orte.ts` Zeilen 223–227).

Vorschlag: `bildQuelle` lädt über denselben Weg wie `fotoOrt`, liest Rolle und Typ selbst, behält
ein ausdrückliches `cacheLife`. `GET` übergibt nur Slug, Rolle und Schlüssel aus Serverdaten.
Tests für Club, Spielplatz, Weihnachtsmarkt und `?bild=zweit`.

### M5 · mittel · S5 / S3 · neue Gründe und heutige Markierungen

Live stehen Gründe wie „Foto nicht mehr bei Google (Kennung fehlt in der Liste)“,
„kein ähnliches Bild …“ und „altes Foto lädt nicht mehr – Bildvergleich unmöglich“
(`google_fotos_erneuern.py` Zeilen 76 und 282). S5 knüpft null an „lädt nicht mehr“ und die Frist
an „nicht mehr unter den 10“. S3 Schritt 6 sagt nur „markieren“. Ohne Zuordnung bleiben die 88
kaputten Bilder nach S5-Deploy auf dem alten Pfad, oder S5 blendet Übergangs-Fotos aus.

Vorschlag: Alte Gründe auf die neuen abbilden (tot = „lädt nicht mehr“, Kennung weg bzw. kein
Treffer mit noch gültigem Namen = „nicht mehr unter den 10“). S3 setzt genau diese Texte.
S5 und die Admin-Übersicht kennen alte und neue Gründe, bis S3 bzw. der erste S4-Lauf sie ersetzt.

### M6 · mittel · S2 / Admin-Oberfläche · Spielplatz-Fotos weiter an `google_place_id` gebunden

Die Kandidaten-Route soll die Place-ID aus der Spalte, sonst aus `extras.spielplatz.google.place_id`
lesen. Die Bildwahl zeigt Google-Fotos nur bei `!!o.google_place_id`
(`web/app/admin/orte/[id]/guide-abschnitte.tsx` Zeile 68). Spielplätze speichern die Place-ID in
den Extras (`pflege.py` Zeilen 302–303). Ohne die Oberfläche bleibt S6 für Spielplätze im Admin tot,
auch wenn die Route stimmt.

Vorschlag: dieselbe Place-ID-Regel in der Admin-Seite wie in der Kandidaten-Route. S2 nennt die
Seite ausdrücklich.

### M7 · gering · S5d Zeilen 252–256 · Place-ID für den googleMapsUri-Link

Die URI soll aus Kennung und Place-ID entstehen (`foto_kennung.py` Zeile 9). `DddOrt.google_place_id`
ist die Spalte. Spielplatz-Detailseiten haben oft nur `extras.spielplatz.google.place_id`.

Vorschlag: S5d liest die Place-ID wie S3. Fehlt sie oder die Kennung, bleibt der Nachweis ohne
diesen Link.

### M8 · gering · Abnahme Zeile 369 · Massen-Schutz ohne die Mindestzahl 20

Abschnitt 3 nennt „mindestens 20 Bildern und mehr als 5 %“. Die Abnahme sagt nur „> 5 %“.

Vorschlag: Abnahme und Test mit beiden Schwellen.

### M9 · gering · S3 Zeile 163 · Probe ohne Bildabrufe findet Altbilder ohne Kennung nicht sicher

Ohne `/media` kann die Probe Kennung und Place-Details zählen, aber Fotograf-und-Maße ohne
eindeutigen Treffer und den Bildvergleich nicht zu Ende führen. Der Probenbericht darf Treffer
ohne Kennung nicht als sicher ausweisen.

Vorschlag: Probe zählt Kennungs-Treffer, fehlende Place-IDs und Bilder ohne Kennung getrennt;
die Trefferquote ohne Kennung erst im Schreiblauf.

### Gesamturteil Nachprüfung (Fassung 4)

baufähig: **nein**

N1, N2, N5–N9, N11, N13–N16 sind im Plan sachlich gelöst; N3 ist in Next 16 so umsetzbar, N4 und
N10 in der Richtung richtig, N12 nur zur Hälfte. Blockierend bleibt M1: S5b darf wiederhergestellte
Fotos nicht hinter einem gemerkten Fehlschlag derselben Kennung festhalten. Dazu M2–M6 in den Plan
(S3-Grenze, Abnahme, Lader und Admin-Spielplätze, alte Markierungsgründe). Danach erneut prüfen.

## Nachprüfung (Fassung 5)

Grundlage: Plan Fassung 5 inkl. Historie, dieser Bericht Abschnitt „Nachprüfung (Fassung 4)“,
Code im Worktree `fork-orte-guide-935048` (unverändert). Kein Code geändert.
Next.js 16.4.6 mit `cacheComponents`. `cacheLife` darf in Next 16 nach dem Abruf in einem Zweig
gesetzt werden; `expire` muss länger sein als `revalidate`.

### 1. Befunde M1–M9

| Befund | Stand in Fassung 5 |
|---|---|
| M1 Fehlschlag-Cache je Kennung | im Plan gelöst: Fehlschlag höchstens 1 Stunde, `GET` prüft „lädt nicht mehr“ vor dem Cache, Test dazu. Rest: `cacheLife`-Tripel und Laden der Markierung (K1, K2); Kosten „etwa ein Tag“ erst nach S4 (K3). |
| M2 S3-Obergrenze | gelöst: F1-Spanne, mindestens 5.000, höchstens 6.000. |
| M3 Abnahme Übergangsfrist | gelöst: null und kein Google-Abruf nur bei „lädt nicht mehr“. |
| M4 `fotoOrt`, Typ, Name, WM 30 Tage | im Plan gelöst. Rest: `GET` bildet den Schlüssel und darf den Namen nicht mitgeben (K4). |
| M5 alte Gründe | die drei genannten Live-Texte stehen in der Tabelle. Weitere gespeicherte Texte fehlen namentlich (K5). Unbekannt = Übergangsfrist ist für die Anzeige die sichere Seite. |
| M6 Admin-Seite Place-ID | Route und Seite im Plan. S6/`bilder_nachwahl.py` liest weiter nur die Spalte (K6). |
| M7 S5d Place-ID | gelöst: dieselbe Regel wie S3, sonst kein Link. |
| M8 Massen-Schutz in der Abnahme | gelöst: 20 und > 5 %, Gegenprobe 19 oder ≤ 5 %. |
| M9 S3-Probe | gelöst: getrennte Zahlen, Treffer ohne Kennung nicht als sicher. |

### 2. Die besonders gefragten Punkte

**M1.** „Fehlschlag höchstens 1 Stunde“ reicht, damit ein neuer Name derselben Kennung das Bild
nicht zwei Tage verdeckt. In Next 16 lässt sich die Lebensdauer in `bildQuelle` nach dem Abruf
wählen, genau wie heute (`route.ts` Zeilen 107–111): ein `cacheLife` je Durchlauf, anderer Wert
bei Treffer, Fehlschlag oder vorübergehendem Fehler. Dafür braucht es konkrete `stale` /
`revalidate` / `expire` mit `expire` > `revalidate` und `expire` ≤ 1 Stunde (K2).

`GET` kann „lädt nicht mehr“ vor `bildQuelle` prüfen, ohne zu schreiben: `fotoOrt` liest nur.
Dazu muss `foto_neu_waehlen` in den geladenen Extras stehen. S5 ergänzt das Feld, kommt in 6a
aber nach S5b (K1). Die Zuordnungstabelle aus M5 muss `GET` schon mit S5b/S5 kennen, sonst
gelten die 75 alten Gründe „altes Foto lädt nicht mehr …“ nicht als „lädt nicht mehr“.

Die Kostenabschätzung stimmt erst, wenn S5 die toten Markierungen ohne Google beantwortet und
S4 täglich „lädt nicht mehr“ setzt. Vor S4 läuft der alte Job weiter alle zwei Wochen. Heute
merken sich Fehlschläge 1–2 Tage (`route.ts` Zeile 111); 1 Stunde ist für tote, noch nicht neu
markierte Bilder teurer (K3). Nach S5+S4 und Zuordnung der alten Gründe bleibt das Fenster klein.

**M4.** `bildQuelle` über denselben Weg wie `fotoOrt` deckt Clubs unter Score 7, Spielplätze und
Weihnachtsmärkte. Typ intern lesen hält die 30-Tage-Grenze der Märkte (heute Argument
`hoechstens30Tage`, Route Zeile 126). Der Name bleibt aus dem Schlüssel, wenn er weder Argument
ist noch aus `GET` in die Cache-Funktion geschlossen wird. `GET` muss den Schlüssel trotzdem aus
Serverdaten bilden (Kennung, sonst Name) und nur Slug, Rolle und Schlüssel übergeben (K4).
Die Rolle gehört in den Schlüssel, sonst teilen Titel und Essensbild einen Eintrag.

**M5.** Schreiber von `foto_neu_waehlen` ist der Job (`schreiben_ort`). `GRENZE` wird nicht
markiert, sondern verschoben (`google_fotos_erneuern.py` Zeilen 386–388). Historische SQL
entfernt Markierungen nur. Tatsächlich gesetzt werden können außer den drei Tabellenzeilen:
„keine Kandidaten“, „mehrere ähnliche Bilder …“, „Bild nicht lesbar: …“ (Zeilen 125, 135, 291).
Die fängt der Satz „jeder andere Text“ auf. Unbekannt als „nicht mehr unter den 10“ zu lesen
blendet kein noch ladendes Foto aus; der Job prüft den Namen. Unsicher wäre die Gegenrichtung
(unbekannt = „lädt nicht mehr“). Die fehlenden Texte gehören trotzdem in die Tabelle (K5).

**M6/M7.** Weitere Stellen, die für **Spielplatz-Fotos** die Place-ID nur aus der Spalte lesen:
`scraper/orte/bilder_nachwahl.py` Zeilen 70 und 129 – S6 nennt genau dieses Werkzeug für die
kaputten Spielplatzbilder. Die Admin-GET-Zeile lädt `spielplatz` schon
(`web/app/api/admin/orte/[id]/route.ts` Zeile 39); die Oberfläche kann die Extra-Place-ID lesen,
sobald `googleErlaubt` umgestellt ist. `google_fotos_pruefen.py` und `google_fotos_auswahl.py`
schließen Spielplätze aus bzw. kennen nur Gastro-Hubs. `google_fotos_erneuern.py` stellt S4 auf
die S3-Regel um. S5d auf den Detailseiten hat `extras.spielplatz` über `EXTRAS_FELDER`.

### Neue Befunde

### K1 · mittel · S5b Zeilen 296–297 / 6a · `GET` sieht die Markierung erst mit S5

S5b soll „lädt nicht mehr“ vor dem Cache prüfen. `foto_neu_waehlen` fehlt heute in
`EXTRAS_FELDER` (`web/lib/orte.ts` Zeilen 26–57) und in der Magazin-Abfrage. 6a deployt S5b vor S5.
Ohne das Feld ist die Prüfung leer; tote Bilder mit altem Grund fragen weiter Google, jetzt
stündlich.

Vorschlag: S5b lädt `foto_neu_waehlen` mit, oder S5 und S5b im selben Deploy, oder 6a tauscht
S5 vor S5b. Die M5-Zuordnung gilt ab diesem Deploy. `GET` beachtet `FOTO_MARKIERUNG_AUSBLENDEN`.

### K2 · mittel · S5b Zeilen 290–291 · „höchstens 1 Stunde“ ohne `cacheLife`-Tripel

Next 16 verlangt `expire` > `revalidate`. Das heutige Fehlschlag-Profil ist
`{ stale: 3600, revalidate: TAG, expire: 2 * TAG }` (Route Zeile 111). Nur `expire` auf 1 Stunde
zu kürzen und `revalidate` bei einem Tag zu lassen, ist ungültig. `cacheLife('hours')` wäre
`expire` 1 Tag, nicht 1 Stunde.

Vorschlag: festlegen z. B. `{ stale: 60, revalidate: 300, expire: 3600 }` oder gleichwertig,
`expire` höchstens 3600 und größer als `revalidate`. Treffer und Weihnachtsmärkte behalten die
heutigen langen Profile.

### K3 · mittel · S5b Zeilen 292–294 / 6a · Kosten der 1-Stunden-Fehlschläge vor S4

„Höchstens etwa ein Tag“ gilt für den täglichen Job. Zwischen S5b und S4 bleibt der Zwei-Wochen-Takt.
Ohne S5-Prüfung (K1) oder ohne Zuordnung der alten Gründe fragen tote Bilder Google bis zu
24-mal am Tag je Rolle, Crawler eingeschlossen. F1 nennt diese Abrufe nicht.

Vorschlag: 1-Stunden-Fehlschlag erst mit S5 und der Grund-Tabelle scharf schalten, oder im Plan
die Zwischenkosten bis S4 nennen. Nach S4 die Zahl in F1 aufnehmen (tote Bilder × Stunden bis
zur Markierung).

### K4 · gering · S5b Zeilen 281–286 · `GET` bildet den Schlüssel, `bildQuelle` liest den Namen

`GET` lädt den Ort schon heute und muss Kennung bzw. Namen als Schlüssel wählen. Gibt `GET` den
Namen zusätzlich mit oder schließt `bildQuelle` ihn aus `GET`, bindet Next ihn in den Schlüssel.
`fotoKennung` und `zweitBildQuelle` liefern heute nur den Namen.

Vorschlag: `GET` übergibt nur Slug, Rolle und Schlüssel. Name, Typ und Foto-Felder liest
`bildQuelle` selbst. Rolle bleibt Argument, damit Titel und `?bild=zweit` getrennt cachen.

### K5 · gering · Abschnitt 3 Zeilen 72–77 · Tabelle ohne alle Job-Gründe

Neben den drei genannten Texten speichert der Job „keine Kandidaten“,
„mehrere ähnliche Bilder (Abstände …)“ und „Bild nicht lesbar: …“. Admin zeigt fehlenden Grund
als „ohne Angabe“ (`web/lib/admin/orte.ts` Zeile 297).

Vorschlag: diese Texte in die Tabelle, alle als „nicht mehr unter den 10“. Unbekannt bleibt
Übergangsfrist. Test mit je einem Beispiel.

### K6 · mittel · S6 Zeilen 314–316 / `bilder_nachwahl.py` · Spielplätze ohne Spalten-Place-ID

S6 wählt die kaputten Spielplatzbilder mit `bilder_nachwahl.py`. Das Werkzeug lädt nur
`google_place_id` und fragt Google nur, wenn die Spalte gesetzt ist (Zeilen 70, 129).
Spielplätze speichern die Place-ID unter `extras.spielplatz.google.place_id`.

Vorschlag: dieselbe Place-ID-Regel in `bilder_nachwahl.py` (und in S5c, falls die Nachwahl
dort mitläuft). Test: Spielplatz ohne Spalte, mit Extra-Place-ID, bekommt Google-Kandidaten.
Admin-Wahl nach M6 bleibt der zweite Weg.

### Gesamturteil Nachprüfung (Fassung 5)

baufähig: **nein**

M2, M3, M7, M8 und M9 sind gelöst. M1, M4, M5 und M6 sind in der Richtung richtig, aber S5b
braucht das Markierungsfeld und ein gültiges `cacheLife`-Tripel, die 1-Stunden-Kosten gelten
erst nach S4, und S6 erreicht Spielplätze ohne Spalten-Place-ID nicht. K1–K3 und K6 in den Plan,
K4 und K5 nachziehen, dann erneut prüfen.

## Nachprüfung (Fassung 6)

Grundlage: Plan Fassung 6 inkl. Abschnitt 6a und Historie, dieser Bericht Abschnitt
„Nachprüfung (Fassung 5)“, Code im Worktree `fork-orte-guide-935048` (unverändert). Kein Code geändert.
Next.js 16.4.6: `expire` muss länger sein als `revalidate`. Heutiges Fehlschlag-Profil:
`{ stale: 3600, revalidate: TAG, expire: 2 * TAG }` (`web/app/ort-foto/[slug]/route.ts` Zeile 111).

### 1. Befunde K1–K6

| Befund | Stand in Fassung 6 |
|---|---|
| K1 S5+S5b, Markierung, Schalter | gelöst: ein Deploy, `foto_neu_waehlen` und Grund-Tabelle, `GET` beachtet `FOTO_MARKIERUNG_AUSBLENDEN`, Test dazu. |
| K2 `cacheLife`-Tripel | gelöst: `{ stale: 60, revalidate: 300, expire: 3600 }` ist in Next 16 gültig (`expire` > `revalidate`, `expire` = 1 Stunde). |
| K3 kurzes Profil erst mit S4 | gelöst: bis S4 bleibt das heutige Profil; S4 direkt nach S3, spätestens am Folgetag; Kosten toter Bilder in F1. Rest: Plan nennt das heutige Profil „1 Tag“, der harte Ablauf ist 2 Tage (L1). |
| K4 drei Argumente | gelöst: `GET` übergibt nur Slug, Rolle und Schlüssel. |
| K5 alle Job-Gründe | gelöst: Tabelle plus Textanfang, Test je Zeile. Admin und Spielplatz-Pflege schreiben keine Gründe. |
| K6 `bilder_nachwahl.py` | gelöst im Plan. Kein weiteres Foto-Werkzeug braucht für Spielplätze die Extra-Place-ID (siehe Abschnitt 2). |

### 2. Die besonders gefragten Punkte

**K1/K3 Reihenfolge.** S1 → S2 → S7 → S5+S5b → S3 → S4 → S6 ist widerspruchsfrei. S7 liegt vor
dem ersten Massen-Schreiben. S5 und S5b zusammen laden die Markierung, bevor `/ort-foto` den
Cache mit Kennungs-Schlüssel füllt. Bis S4 bleibt das lange Fehlschlag-Profil, der alte
Zwei-Wochen-Job läuft weiter, tote bereits markierte Bilder („altes Foto lädt nicht mehr …“)
liefert S5 ohne Google aus. S3 schreibt neue Namen. S4 schaltet das Stunden-Profil ein und
setzt täglich „lädt nicht mehr“. S6 wählt danach von Hand, mit Place-ID-Regel.

Die Übergangsfolge stimmt für Bilder **mit** Kennung: Schlüssel bleibt die Kennung, ein vorher
gemerkter Fehlschlag gilt weiter, bis das heutige Profil abläuft. S3 findet das Foto über die
Kennung und schreibt den neuen Namen; die Website zeigt es erst, wenn der Fehlschlag-Eintrag
weg ist. **Höchstens 2 Tage** ist die `expire`-Grenze des heutigen Profils. Nach 1 Tag
(`revalidate`) liefert ein Aufruf noch den alten Fehlschlag und erneuert im Hintergrund; mit
Verkehr kann das Bild also schon nach etwa einem Tag wiederkommen. Ohne Kennung ist der
Schlüssel bis S3 der Name; S3 vergibt Kennung und neuen Namen, der Schlüssel wechselt, das
Bild kommt ohne diese Wartezeit. Am 29.12. luden alle Bilder mit Kennung; der 2-Tage-Fall ist
die richtige Obergrenze, kein Massenfall. S4 spätestens am Folgetag hält die Lücke unter zwei
Tagen. Ein S4-Deploy startet `next start` neu und leert den Speicher-Cache; dann erscheinen
wiedergefundene Bilder sofort. Die Abnahme spricht noch von 1 Stunde ohne „ab S4“ (L1).

**K2.** `{ stale: 60, revalidate: 300, expire: 3600 }` erfüllt `expire` > `revalidate` und
`expire` ≤ 1 Stunde. `stale: 60` liegt über der Next-Untergrenze von 30 Sekunden. Nach 5 Minuten
darf der Server den Fehlschlag im Hintergrund neu holen; spätestens nach 1 Stunde muss er neu
fragen. Das passt zu M1. `cacheLife('hours')` wäre weiter 1 Tag `expire` und bleibt zu Recht
ungenutzt. Das vorübergehende Profil bleibt `{ stale: 60, revalidate: 300, expire: 600 }`.

**K5.** `foto_neu_waehlen` setzt nur `google_fotos_erneuern.py` (`schreiben_ort`). `GRENZE`
wird nicht gespeichert. Admin liest Markierungen und zeigt fehlenden Grund als „ohne Angabe“.
Die Spielplatz-Pflege schreibt keine Markierung. Historische SQL entfernt sie nur. Die Tabelle
deckt die Job-Texte; Unbekannt bleibt Übergangsfrist.

**K6.** Für Spielplatz-**Fotos** lesen außer den im Plan genannten Stellen keine weiteren
Werkzeuge die Place-ID nur aus der Spalte: `pflege.py` nutzt schon `extras.spielplatz.google.place_id`
(Zeilen 302–303). `google_fotos_pruefen.py` und `google_fotos_auswahl.py` lassen Spielplätze
außen vor bzw. kennen nur Gastro-Hubs. `restaurant_bilder_auswahl.py` ist die Gastro-Auswahl.
S3, S4, Admin-Route, Admin-Seite, S5d und jetzt `bilder_nachwahl.py` stehen im Plan.
`google_places.py --aktualisieren` filtert die Spalte, legt aber keine Spielplatz-Fotos zur Wahl.

### Neue Befunde

### L1 · gering · S5b Zeilen 298–306 / Abnahme Zeilen 437–438 · „1 Stunde“ und „1 Tag“ gegen 2 Tage

S5b sagt zuerst, ein wiederhergestelltes Bild erscheine spätestens nach 1 Stunde, und nennt das
heutige Profil „1 Tag“. Die K3-Folge sagt richtig höchstens 2 Tage. Die Abnahme prüft die
1-Stunden-Regel ohne „ab S4“. Heute ist `revalidate` 1 Tag, `expire` 2 Tage (Route Zeile 111).

Vorschlag: heutiges Profil als 1–2 Tage beschreiben. 1-Stunden-Satz und Abnahme mit „ab S4“.
Live-Prüfung nach S3 erst nach S4 oder nach Ablauf gemerkter Fehlschläge bei Kennungs-Bildern.

### L2 · gering · S5b Zeilen 301–302 · Stunden-Profil ist Website-Code, S4 zuerst der Job

Das kurze Profil soll „Teil des S4-Deploys“ sein. S4 ist der Python-Job und der Workflow.
Ohne Website-Deploy bleibt das 1–2-Tage-Profil, auch wenn der tägliche Job schon läuft.

Vorschlag: S4 schließt den Website-Deploy ein, der die Konstante umstellt. Test: vor diesem
Deploy gilt das alte Profil, danach das Stunden-Profil.

### Gesamturteil Nachprüfung (Fassung 6)

baufähig: **ja**

K1–K6 sind im Plan sachlich gelöst. Die Reihenfolge S5+S5b vor S3, langes Fehlschlag-Profil
bis S4 und S4 direkt nach S3 ist stimmig; die 2-Tage-Obergrenze trifft das heutige `expire`.
Das Stunden-Tripel ist in Next 16 gültig. Die Grund-Tabelle ist vollständig, ein weiteres
Spielplatz-Foto-Werkzeug mit reiner Spalten-Place-ID fehlt nicht. L1 und L2 beim Bauen
mitziehen; sie ändern die Bau-Freigabe nicht.
