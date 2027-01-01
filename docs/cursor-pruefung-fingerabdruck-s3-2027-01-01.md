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
