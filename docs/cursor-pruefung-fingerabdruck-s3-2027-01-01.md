# Cursor-Prüfung: Fingerabdruck S3 (01.01.2027)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Abschnitte 3, 5, S3 und Historie
01.01.2027 „S3 gebaut“ mit Probe und zwei Ergänzungen. Branch `claude/fork-orte-guide-935048`,
Commit `7bd3a83`. Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein Anwendungscode geändert.
S3 selbst nicht geschrieben.

Tests: `python -m unittest discover -s tests` → **1635 ok**.
`tests/test_google_fotos_abdruck_nachtrag.py` 18 Fälle, `tests/test_foto_schreibstellen.py` und
`tests/test_foto_abdruck.py` grün.

Maßstab: „ausführbar: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Gemeint ist der
Schreiblauf von `scraper/orte/google_fotos_abdruck_nachtrag.py`.

Die Probe habe ich am 01.01.2027 mit dem Code von `7bd3a83` erneut laufen lassen (nur Fotolisten,
kein `/media`, nichts geschrieben). Die Zahlen der Historie stimmen.

---

## Kurz zu den Prüffragen

### 1. Wiederfinden, Gründe, Datum

Je Bild, in dieser Reihenfolge: gleicher Name in der heutigen Liste; sonst gespeicherte Kennung
(`nach_kennung`); fehlt die Kennung in der Liste, kein weiterer Vergleich; ohne Kennung genau ein Foto
mit gleichem Fotografen und gleichen Maßen; sonst Bildvergleich v2, Abstand ≤ 24, Vorsprung ≥ 16,
dasselbe Foto doppelt in der Liste zählt als Treffer (`treffer_v2`). Das ist die heutige Logik aus
`google_fotos_erneuern.py`, mit Abdruck v2 statt dHash.

Gefunden: frisches Foto laden, `google_foto_eintrag` (neuer Name, `name_datum` heute, Kennung, Abdruck).
Nicht gefunden, altes Foto lädt: Markierung „nicht mehr unter den 10“, Abdruck unter dem bisherigen
Namen. Lädt es nicht oder ist es nicht lesbar: „lädt nicht mehr“, Eintrag unverändert. Ohne Place-ID:
„keine Place-ID“, ohne Fotoliste. Das sind die drei festen Gründe aus Abschnitt 3.

`markierung_setzen` ersetzt den Grund immer. Das erste Datum bleibt, solange `name` dasselbe Foto ist.
Wird das Foto gefunden, fällt die Markierung der Rolle weg. Test `test_markierung_setzen` und der Lauf
ohne Kennung mit alter Markierung „keine Kandidaten“.

Eigene Titelbilder (`bild_url` ohne `key=`) bleiben draußen. Rollen: `titel`, `zweit`, `weitere:n`.
Bilder mit gültigem Abdruck werden übersprungen (fortsetzbar).

### 2. Schreibschutz, Grenze, Probe

`schreiben_ort` liest `extras` frisch. Weicht ein Rollenname vom gelesenen ab, schreibt es den Ort
nicht. PATCH mit Bedingung je Rolle: `extras->google_foto->>name`,
`extras->bild_zweit->google_foto->>name`, `extras->bilder_weitere->n->google_foto->>name`. Test mit
paralleler Admin-Wahl: kein Patch. Test Zusatzbild Index 1: Bedingung und stehenbleibendes eigenes
Bild daneben.

Obergrenze: `laden` wirft `GrenzeErreicht`, bevor der nächste `/media` zählt. Der laufende Ort wird
nicht geschrieben, folgende Orte auch nicht. Test mit Grenze 3: Ort 1 geschrieben, Ort 2 ohne Abdruck.
`--grenze` ist auf 6.000 gedeckelt.

Probe: `schreiben` ist falsch, `bild_bearbeiten` läuft nicht, kein Patch. Gezählt: Kennung in der Liste,
Kennung fehlt, ohne Kennung Fotograf+Maße, ohne Kennung Bildvergleich, Orte ohne Place-ID. `/media` in
der Probe: 0. `--schreiben` ohne `GOOGLE_FOTOS_ERNEUERN=1` fällt auf die Probe zurück.

Schreibstellen-Test kennt `google_fotos_abdruck_nachtrag.py` mit `google_foto_eintrag(`. Der zweite
Baustein `google_foto_abdruck_nachtrag` steht im Kommentar, der Test verlangt nur den einen Aufruf.

### 3. Zwei Schreibschritte und der Sitemap-Trigger

`google_foto_gleich` in `database/sitemap_lastmod_fotos_2027-01-01.sql`: Urheber und `autor_url` zählen
immer. Haben **beide** Seiten eine Kennung, entscheidet die Kennung; Name, Abdruck, `name_datum` und
Maße zählen dann nicht. Hat eine Seite keine Kennung, entscheidet der Name.

Schritt 1: gleicher Name, Kennung und Abdruck dazu. Eine Seite ohne Kennung, gleicher Name → gleich
(Kontrollzeile der SQL). Schritt 2: beide Seiten dieselbe Kennung, neuer Name → gleich. Ein Schritt
mit neuem Namen und neuer Kennung wäre „nur eine Seite mit Kennung, anderer Name“ → Änderung. Die
zwei Schritte tun, wofür die Historie sie nennt, solange Urheber und Link gleich bleiben. Weicht der
frische Urheber vom gespeicherten ab, setzt schon Schritt 1 `inhalt_geaendert_am` (S7-Regel, sichtbar).

Zusatzbilder stehen nicht im Trigger; `zweischritt` gilt nur für `titel` und `zweit`.

Scheitert Schritt 2: siehe S3-2.

Beide Schritte schreiben das ganze `extras` nach dem einen frischen Lesen. Eine gleichzeitige Änderung
an einem anderen Extra-Feld in diesem Fenster ginge verloren. Dasselbe Muster hat der alte Job.

### 4. `google_foto_abdruck_nachtrag` und S4

Der Baustein behält Name, Kennung, Maße, Urheber und `name_datum` (fehlt es oder ist es ungültig:
leer). Nur der Abdruck kommt dazu. Test: Datum `2026-12-01` bleibt, ohne Datum bleibt `None`.

Abschnitt 3: kein Bild ohne Abdruck, außer die Markierung kann keins mehr bekommen. Markierte Bilder,
deren Name noch lädt, bekommen den Abdruck; „lädt nicht mehr“ und „keine Place-ID“ nicht.

S4 Regel 3 greift ohne gespeicherte Kennung: Vergleich gegen den gespeicherten Abdruck, das alte Foto
muss nicht mehr laden. Dafür braucht S4 den Abdruck; `name_datum` leer oder alt heißt in S4 sofort
fällig. Regel 2 (Kennung fehlt) markiert ohne Vergleich; der Abdruck hilft dort dem Massen-Schutz.
Die Historie sagt verkürzt „über den Abdruck wiederfinden“; für Bilder ohne Kennung stimmt das mit
Regel 3.

### 5. Alter Job am 11.01., `namen_erneuern_ort`, Probe-Kosten

Alter Job `google_fotos_erneuern.py`: mischt nur `name`, `kennung`, Maße, `autor`, `autor_url`.
`abdruck` und `name_datum` bleiben. Spielplätze und `bilder_weitere` fasst er nicht an. Bei fehlender
Kennung setzt er „Foto nicht mehr bei Google …“ ohne das alte Foto zu laden. Eine S3-Markierung
„lädt nicht mehr“ würde dann zu „nicht mehr unter den 10“; S5 zeigt das Bild wieder (Übergangsfrist),
auch wenn der Name tot ist. Deshalb gilt die Historie: vor dem 11.01. S4 live oder
`GOOGLE_FOTOS_ERNEUERN` auf 0. Der Workflow läuft montags 04:30 UTC nur mit dieser Variable.

`pflege.py` `namen_erneuern_ort`: ändert nur `name` und erhöht `foto_version`. Abdruck und Kennung
bleiben, wenn die Pflege frisch gelesene Extras schreibt. Schreiben ohne Namensbedingung, bekannt bis
S4. Nicht zusammen mit dem S3-Schreiblauf starten.

Probe 01.01.2027, wiederholt: 777 Orte, 1.117 Bilder ohne Abdruck, 764 Fotolisten, 0 `/media`,
nichts geschrieben. 645 Kennung in der Liste, 9 Kennung fehlt, 107 Fotograf und Maße, 343 Bildvergleich,
13 ohne Place-ID. Höchstens **2.645** `/media`. 645+9+107+13+343 = 1.117. 2.645 liegt unter 5.000–6.000.

### 6. Tests, Schalter, Rückweg

Schalter wie Plan Abschnitt 8: Schreiben nur mit `--schreiben` und `GOOGLE_FOTOS_ERNEUERN=1`.
Rückweg: gespeicherte Abdrücke dürfen bleiben; Markierungen und neue Namen bleiben stehen, bis der
Admin oder S4 sie ändert. Einen eigenen S3-Schalter braucht es nicht.

Lücken: S3-1 bis S3-4. `--nur` für einen kleinen ersten Lauf ist da (Handoff).

---

## Befunde

### S3-1 · mittel · `foto_abdruck.bild_laden` Z. 221–238, `google_fotos_abdruck_nachtrag.py` Z. 266–267 und 297–299 · Vorübergehender Ladefehler wird „lädt nicht mehr“

`bild_laden` gibt `None` bei Netzfehler, HTTP 5xx und nach drei Versuchen mit 429. S3 wertet das beim
**alten** Foto als „lädt nicht mehr“ und schreibt die Markierung. S5 ist live: das Bild verschwindet
von der Seite. Der Pfad trifft vor allem die 9 mit fehlender Kennung und die 343 mit Bildvergleich.

Beim **neuen** Foto ist derselbe `None` ein `AbdruckFehler`: das Bild bleibt unverändert. Einmal tot,
einmal unverändert, je nachdem welches Foto den Fehler hatte.

Vorschlag: 400/403/404/410 als „lädt nicht“, alles andere unverändert lassen und im Bericht zählen.

### S3-2 · mittel · `schreiben_ort` Z. 330–338, `bilder_offen` Z. 99 · Schritt 2 scheitert, Neustart überspringt

Zwei Schritte: erst Kennung und Abdruck unter dem alten Namen, dann der neue Name. Bricht der Lauf
nach Schritt 1 ab, oder scheitert das zweite PATCH, steht der Abdruck schon. `bilder_offen` überspringt
jedes Bild mit gültigem Abdruck. Der oft schon abgelaufene alte Name bleibt, der frische Name kommt
nicht mehr. Die Seite zeigt weiter kein Bild, bis S4 den Namen über die Kennung erneuert.

Die Grenze bricht zwischen Orten ab, nicht zwischen den zwei Schritten. Das Loch ist Abbruch oder
Schreibfehler mitten im Ort.

Vorschlag: überspringen nur mit Abdruck **und** Kennung, oder einen zweiten Lauf die Namen nachziehen
lassen, solange der gespeicherte Name nicht der heutige ist. Oder nach Schritt 1 den Ort erneut lesen
und Schritt 2 wiederholen, bevor der Lauf endet.

### S3-3 · niedrig · Probe Z. 365–369 · „Würde markiert“ nennt die 9 mit fehlender Kennung nicht

Die Zähler stehen im Bericht. Die Namensliste der Probe enthält nur die 13 ohne Place-ID. Die 9 mit
fehlender Kennung zählen als Markierung, der Grund (lädt / lädt nicht) steht erst im Schreiblauf.

Vorschlag: die 9 in die Liste aufnehmen, Grund „je nach Laden“.

### S3-4 · niedrig · Tests · Schalter in `main`, Schritt-2-Abbruch, Ladefehler alt vs. neu

Kein Test für `--schreiben` ohne `GOOGLE_FOTOS_ERNEUERN=1`. Kein Test, der nach Schritt 1 abbricht und
den zweiten Start prüft. Kein Test, der `None` vom alten Foto gegen `None` vom neuen Foto hält.

Vorschlag: die drei Fälle ergänzen, sobald S3-1 und S3-2 entschieden sind.

---

## Was trägt

- Wiederfinden in der geplanten Reihenfolge, v2 mit 24/16, feste Gründe, altes Datum beim selben Foto.
- Frisches Lesen, PATCH je Rolle inklusive `bilder_weitere->n`, Grenze nach ganzem Ort, Probe ohne
  `/media` und ohne Schreiben.
- Zwei Schritte passen zu `google_foto_gleich`, solange der Lauf beide Schritte zu Ende schreibt.
- Abdruck für markierte, noch ladende Bilder; `name_datum` bleibt alt oder leer, S4 wird fällig.
- Probe-Zahlen und 2.645 `/media` heute bestätigt. Alter Job lässt den Abdruck stehen; vor dem 11.01.
  S4 oder Schalter auf 0.

S3-1 und S3-2 sind mittel. Deshalb den Schreiblauf so nicht starten.

ausführbar: **nein**

---

## Nachprüfung

Grundlage: dieser Bericht (S3-1–S3-4), Plan-Historie 01.01.2027 „Cursor-Prüfung S3 … eingearbeitet“,
Commit `d85e39a` auf `claude/fork-orte-guide-935048` (Eltern `7bd3a83`). Diff ohne diesen Bericht:
`foto_abdruck.py`, `google_fotos_abdruck_nachtrag.py`, `tests/test_google_fotos_abdruck_nachtrag.py`,
Plan, Handoff. Kein Anwendungscode geändert. S3 selbst nicht geschrieben.

Tests: `python -m unittest discover -s tests` → **1642 ok** (vorher 1635). Die Nachtrags-Datei hat
25 Fälle, darunter die neuen zu Schalter, Schritt-2-Neustart und Ladefehlern.

Die Probe habe ich am 01.01.2027 mit `d85e39a` erneut laufen lassen (nur Fotolisten, kein `/media`,
nichts geschrieben). Zusätzlich den Live-Bestand der 1.117 offenen Bilder gelesen: keines hat
`name_datum`, keines hat schon einen Abdruck ohne `name_datum`.

### S3-1 bis S3-4

**S3-1 · mittel · eingearbeitet.** `bild_laden_status` (`foto_abdruck.py` Z. 221–245) gibt endgültig
nur bei 400/403/404/410. Netzfehler, 5xx, 401, 429 nach drei Versuchen und leere 200-Antwort sind
vorübergehend. S3 ruft nur noch diesen Lader (`nachtrag.py` Z. 238–250) und wirft dann
`Voruebergehend`. Tests: 503 am alten Foto, am neuen Foto und am Vergleichskandidaten lässt das Bild
ohne Patch; 404 am alten Foto markiert weiter „lädt nicht mehr“. Nachgestellt: dieselbe Grenze an
den genannten Codes, und `bild_laden` gibt weiter nur Bytes oder `None` (503/`None`, 404/`None`,
200 mit Inhalt die Bytes). Übrige Aufrufer gehen über `eintrag_laden` → `bild_laden`; sie sehen
denselben `None` wie vor dem Commit.

**S3-2 · mittel · eingearbeitet für den heutigen Bestand.** `bilder_offen` nimmt ein Bild mit
gültigem Abdruck wieder auf, wenn `schritt2_offen` gilt: Kennung da, `name_datum` leer, keine
Markierung für genau dieses Foto (Z. 90–114). Der Nachholweg in `bild_bearbeiten` (Z. 270–274)
sucht die Kennung (`i is not False and i is not None`, Index 0 bleibt Treffer) und schreibt über
`google_foto_namenswechsel` den neuen Namen, Abdruck bleibt, kein `/media`. Test: zweites PATCH
scheitert, erster Start lässt den alten Namen mit Kennung und Abdruck stehen, zweiter Start holt
den Namen ohne Bildabruf, dritter Start schreibt nichts.

Heute haben alle 1.117 offenen Bilder leeres `name_datum`. Schritt 1 übernimmt dieses leere Datum
(`google_foto_abdruck_nachtrag`), der Neustart erkennt den offenen Schritt 2. Rest siehe N3-1.

**S3-3 · niedrig · eingearbeitet.** Die Probe listet 22 Namen: 13 ohne Place-ID und 9 mit fehlender
Kennung, Grund „je nach Laden“.

**S3-4 · niedrig · eingearbeitet.** Tests für `main` (ohne Variable nur Probe, Schreiben ohne
Dienst-Schlüssel bricht ab, Grenze höchstens 6.000), Abbruch nach Schritt 1 mit Neustart, und
vorübergehend gegen endgültig am alten und neuen Foto sowie am Kandidaten.

### Zu den vier Schwerpunkten

**1. Grenze endgültig / vorübergehend, `bild_laden` für die übrigen Aufrufer.**
Endgültig sind dieselben Codes, mit denen `/ort-foto` eine Bildadresse verwirft (Route Z. 165–166)
und mit denen der alte Lader schon nicht warnte. Alles andere bleibt vorübergehend, inklusive
leerer 200 und 401. `bild_laden` ist die Hülle um das erste Rückgabefeld; die Schleife, die
429-Pausen und der Rückgabewert `bytes | None` sind dieselben wie in `7bd3a83`. `eintrag_laden`
wirft weiter `AbdruckFehler("Foto lädt nicht")` bei jedem `None`. S2-Werkzeuge (Auswahl, Nachwahl,
Spielplatz-Pflege, Weihnachtsmärkte, Places) rufen `eintrag_laden`, nicht den Status-Lader.

**2. `Voruebergehend`: Markierung, Teil-Schreiben, Abbruch.**
Ein vorübergehender Fehler am betroffenen Bild setzt keine Markierung und schreibt dieses Bild
nicht. `ausfuehren` fängt `Voruebergehend` je Rolle, zählt „unverändert (Google gerade nicht
erreichbar)“ und geht zur nächsten Rolle (Z. 406–409). Der Lauf endet nicht; der Exit-Code bleibt 0,
solange Grenze und Fotolisten in Ordnung sind. Nachgestellt: Ort mit Titel und Zweitbild, Zweitbild
503 → ein Patch nur für den Titel, Zweitbild unverändert ohne Markierung, Code 0. Zwei Orte, erster
503 → zweiter Ort wird trotzdem geschrieben. Das fertige Bild derselben Rolle bleibt ganz; der
nächste Start nimmt nur die liegengebliebenen Rollen.

**3. `schritt2_offen`, Nachholweg, Sitemap.**
Regulär markierte Bilder aus `google_foto_abdruck_nachtrag` haben oft Abdruck, Kennung und leeres
`name_datum`. `schritt2_offen` schließt sie aus, sobald die Markierung denselben Namen trägt oder
keinen Namen hat (Z. 112–114; Test `test_schritt2_offen`). Von S2 geschriebene Bilder haben Abdruck
und `name_datum`; `test_schon_mit_abdruck_wird_uebersprungen` und der Live-Bestand (0 mit Abdruck
ohne Datum) passen dazu. Der Nachholweg greift nur, wenn schon ein gültiger Abdruck da ist – also
nach Schritt 1 oder bei einem sonst offenen Rest. Frisch gefundene Fotos ohne Abdruck laufen weiter
den normalen Weg.

Sitemap: nach Schritt 1 tragen beide Seiten die Kennung. `google_foto_namenswechsel` behält die
Kennung und setzt den neuen Namen. `google_foto_gleich` wertet bei Kennung auf beiden Seiten nur
Kennung sowie `autor`/`autor_url` (`database/sitemap_lastmod_fotos_2027-01-01.sql` Z. 35–38). Gleicher
Urheber → gleich, `lastmod` bleibt. Weicht der frische Urhebertext ab, zählt das wie jede andere
sichtbare Nachweisänderung.

**4. Tests und was für den Schreiblauf noch fehlt.**
Die neuen Tests decken S3-4 und den Index-0-Fall im Neustart (ein Foto, Kennung an Stelle 0). Für
den Schreiblauf fehlen keine sperrenden Tests. Übrig: N3-1 und N3-2, beide niedrig. Unverändert
vor dem 11.01.: S4 live oder `GOOGLE_FOTOS_ERNEUERN` auf 0. Ausführung wie Handoff: erst
`--nur` mit 2–3 Slugs, dann alle; nach einem Lauf mit Zähler „unverändert (Google gerade nicht
erreichbar)“ erneut starten, bis der Zähler fehlt.

Probe 01.01.2027, wiederholt: 777 Orte, 1.117 Bilder, 764 Fotolisten, 0 `/media`, nichts
geschrieben. 645 Kennung in der Liste, 9 Kennung fehlt, 107 Fotograf und Maße, 343 Bildvergleich,
13 ohne Place-ID. Höchstens **2.645** `/media`. Die Historie stimmt.

### Neue Befunde

### N3-1 · niedrig · `schritt2_offen` Z. 114, Schritt 1 Z. 316–318 · Offener Schritt 2 nur bei leerem `name_datum`

Schritt 1 übernimmt ein vorhandenes `name_datum` des alten Eintrags. `schritt2_offen` verlangt
leeres Datum. Nachgestellt mit `name_datum` `2026-12-01`: nach gescheitertem Schritt 2 bleibt der
alte Name mit Kennung, Abdruck und dem alten Datum; `schritt2_offen` ist falsch, `bilder_offen`
leer, der Neustart schreibt nichts. Der alte, oft schon abgelaufene Name bleibt, bis S4 ihn über
die Kennung erneuert.

Heute betrifft das 0 von 1.117 offenen Bildern (alle ohne `name_datum`). Für diesen Schreiblauf
greift der Nachholweg.

Vorschlag: offenen Schritt 2 anders erkennen, etwa gespeicherter Name noch der alte und Kennung
schon da, oder Schritt 1 mit leerem `name_datum` schreiben. Mit Test, dessen Ausgangsfoto ein
Datum trägt.

### N3-2 · niedrig · Tests · HTTP-Grenze des Laders und Probe-Namen

Kein Einheitstest für `bild_laden_status` (400/403/404/410 gegen 5xx, 429, Netz, leere 200). Die
Nachtrags-Tests mocken nur 503 und 404. Die Probe-Namen der 9 mit fehlender Kennung stehen im
Laufbericht, der Probe-Test prüft nur den Zähler.

Vorschlag: kurze Tabelle am Lader; optional `n.markiert` in `test_probe_ohne_bildabrufe_und_ohne_schreiben`.

### Was trägt

- Grenze 400/403/404/410 gegen vorübergehend; S3 markiert bei Netz, 5xx und 429 nicht mehr.
- `bild_laden` und `eintrag_laden` für die übrigen Schreiber unverändert.
- Vorübergehender Fehler lässt das betroffene Bild liegen; andere Rollen und folgende Orte laufen weiter.
- Abgebrochener Schritt 2 ist im heutigen Bestand (leeres `name_datum`) beim Neustart offen und
  holt den Namen ohne `/media`; Index 0 der Kennung zählt.
- Markierte Bilder und S2-Bilder mit `name_datum` gelten nicht als Schritt-2-offen.
- Nachholschritt: beide Seiten mit Kennung, Sitemap wertet gleichen Urheber als gleich.
- Probe-Zahlen, 2.645 `/media` und die 22 Namen bestätigt.

N3-1 und N3-2 sind niedrig. Offene Punkte hoch oder mittel: keine.

Vor dem 11.01. S4 live oder `GOOGLE_FOTOS_ERNEUERN` auf 0. Sitemap-SQL aus der ersten Prüfung
bleibt Voraussetzung, falls noch nicht ausgeführt.

ausführbar: **ja**
