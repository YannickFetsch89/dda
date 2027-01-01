# Cursor-Prüfung: Fingerabdruck S7 (01.01.2027)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Abschnitt 6 Schritt S7 und Historie
01.01.2027 „S7 gebaut“. Branch `claude/fork-orte-guide-935048`, Commit `d73bc39`, Diff gegen `039a877`.
Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein Anwendungscode geändert.

Tests: `python -m unittest discover -s tests` → **1607 ok**.

Maßstab: „ausführbar: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Gemeint ist die SQL
`database/sitemap_lastmod_fotos_2027-01-01.sql`; die Website ändert sich dafür nicht. Vor S3 ausführen.

Die Hilfsfunktionen habe ich nicht in Postgres ausgeführt. Die Fallunterscheidung folgt dem `CASE` in
`google_foto_gleich` / `bild_zweit_gleich`; der Kontrollblock der Datei prüft dieselben Kernfälle in der
Datenbank.

---

## Kurz zu den Prüffragen

### 1. Neue Funktion gegen die Fassung vom 12.12.

`orte_inhalt_geaendert` in `database/sitemap_lastmod_fotos_2027-01-01.sql` ist bis auf den Foto-Vergleich
die Funktion aus `database/sitemap_lastmod_2026-12-12.sql`.

- Spaltenliste identisch, einschließlich `bild_url` und `bild_attribution`.
- `extras_felder` ist die alte Liste ohne `google_foto` und ohne `bild_zweit`. Kein anderer Schlüssel
  fehlt, keiner ist dazugekommen. `foto_version`, `bild_fokus`, `bild_link`, `spielstaette` bleiben.
- INSERT-Zweig, Scores (`ohne_score` für `spielplatz` und `weihnachtsmarkt`) und `RETURN NEW` unverändert.
- Fotos danach eigens: `google_foto_gleich` und `bild_zweit_gleich`.

`tests/test_foto_schreibstellen.py` `SitemapTriggerTest` vergleicht dieselben Listen. Ein zeilenweiser
Abgleich der Funktionsrümpfe zeigt nur die zwei Listenzeilen und den neuen Foto-Block als Unterschied.

### 2. `google_foto_gleich` und `bild_zweit_gleich`

Leer heißt SQL-NULL oder JSON-`null`. Fehlender Schlüssel liefert SQL-NULL. Beide leer: gleich. Ein Foto
neu oder weg: Änderung. JSON-`null` und fehlender Schlüssel zählen gleich, auch in `bild_zweit.google_foto`.

Nicht-Objekte: sind beide keine Objekte, gilt `a = b`. Objekt gegen String oder Zahl: ungleich, weil
`jsonb_typeof <> 'object'` greift und die Werte nicht gleich sind.

Kennung: nur wenn **beide** Seiten `coalesce(…->>'kennung','') <> ''` haben, entscheidet die Kennung.
Leere Kennung, fehlende Kennung und JSON-`null` gelten als „keine Kennung“. Dann entscheidet der Name
(`IS NOT DISTINCT FROM`, beide ohne Namen: gleich). Kennung zum **selben** Namen nachgetragen: keine
Änderung. Nur eine Seite mit Kennung und **anderer** Name: Änderung.

`bild_zweit_gleich`: alles außer `google_foto` muss gleich sein (`art`, `bild_url`, `nachweis`, `link` …),
das Foto darin nach derselben Regel. Eigenes Bild mit getauschtem `bild_url`, geändertem Nachweis oder
Link: Änderung. Wechsel google ↔ eigen: Änderung über `art` und die übrigen Felder. Zweites Bild neu
oder weg: Änderung.

Sichtbar anderes Foto ohne Änderungsdatum: Die Kennung kommt aus `googleMapsUri` und gehört zu genau
einem Foto. Gleicher Google-Name ist derselbe Ressourcenname. Der gefragte Fall „anderes Foto, anderer
Urheber, Kennung fehlt auf einer Seite, Name zufällig gleich“ tritt mit diesen Namen nicht ein. Fehlt
die Kennung und der Name wechselt (auch beim selben Foto), zählt der Trigger die Änderung – das ist die
gewollte Rückfallregel, bis beide Seiten eine Kennung haben.

Was bei gleicher Kennung nicht mehr zählt, obwohl die Seite sich leicht ändern kann: neuer Name, Abdruck,
`name_datum`, Maße, und `autor_url` im Foto-Objekt. Die sichtbare Namenszeile steht in `bild_attribution`
bzw. `bild_zweit.nachweis`; beide vergleicht der Trigger weiter. Der Link im Nachweis kommt auf den
Guide-Seiten aus `google_foto.autor_url` bzw. `bild_zweit.google_foto.autor_url` (`web/lib/orte.ts`
`ortBildAutorUrl`, `ortZweitNachweis`). Wechselt der Erneuerungs-Job nur diesen Link, bleibt `lastmod`
stehen (S7-3).

### 3. Schreibwege ohne sichtbare Foto-Änderung

| Weg | Wirkung auf `inhalt_geaendert_am` | Einordnung |
|---|---|---|
| Heutiger Job `google_fotos_erneuern.py`: neuer Name, gleiche Kennung; schreibt nur `extras`, nicht `foto_version` und nicht `bild_attribution` | kein neues Datum | gewollt (B13) |
| Derselbe Job, Bestand noch ohne Kennung, Name wechselt | neues Datum über den Namensvergleich | Übergang bis S3 die Kennung nachträgt |
| S3: Abdruck, `name_datum`, Kennung, Name bleibt | kein neues Datum | gewollt; S7 muss vorher laufen |
| S3: Name wechselt, alte Seite ohne Kennung | neues Datum | Namensregel; S3 sollte den gespeicherten Namen behalten, wenn es dasselbe Foto ist |
| S4-Namenswechsel mit gleicher Kennung | kein neues Datum | gewollt |
| Markierung `extras.foto_neu_waehlen` | kein neues Datum (Schlüssel nicht in der Trigger-Liste, nicht öffentlich) | gewollt; S5 nimmt das Feld in `EXTRAS_FELDER` und in die Sitemap-Ausnahme |
| `foto_version` | weiter in `extras_felder`; `/ort-foto/…?v=` und lokale Dateien `?v=` ändern sich mit | sichtbar über die Bildadresse |
| `pflege.py` `namen_erneuern_ort` erhöht `foto_version` beim Namenswechsel | neues Datum über `foto_version` | bekannt bis S4 (SQL-Kopf) |
| `bild_attribution` | Spalte unverändert in der Trigger-Liste | sichtbar, gewollt |
| Echte Neu-Wahl (Admin, Nachwahl, SQL-Erzeuger) | andere Kennung und meist `foto_version` + 1 | gewollt |

`bilder_weitere` stand schon am 12.12. nicht in der Trigger-Liste und nicht in `EXTRAS_FELDER`. S7 ändert
das nicht.

### 4. SQL-Technik

`google_foto_gleich` und `bild_zweit_gleich` sind `LANGUAGE sql IMMUTABLE` – richtig, sie lesen nur die
Argumente. Die Trigger-Funktion bleibt `plpgsql` ohne IMMUTABLE, wie am 12.12. (`now()`).

`SET search_path` fehlt bei den neuen Hilfen und bei `orte_inhalt_geaendert`, ebenso bei `ohne_score`
vom 12.12. Die Aufrufe im Trigger sind schemaqualifiziert (`public.google_foto_gleich`,
`public.bild_zweit_gleich`, `public.ohne_score`). Rechte: `CREATE OR REPLACE` lässt bestehende Grants;
neue Funktionen sind ausführbar wie die übrigen Hilfen in `public`. Für den Vergleich ohne Tabellenzugriff
reicht das.

Wiederholbar: `CREATE OR REPLACE`, keine Datenänderung. `BEGIN`/`COMMIT` umschließt die drei Funktionen.
Der Trigger selbst wird nicht angefasst (`kein DROP/CREATE TRIGGER`); `CREATE OR REPLACE` der Funktion
lässt `trg_orte_inhalt_geaendert` aktiv. Kontrolle prüft `tgenabled = 'O'`.

Kontrollblock: 12 Zeilen, nur `SELECT` auf Funktionsaufrufe und Katalog, keine Schreibzugriffe. Neun
Fallprüfungen (gleiche Kennung, andere Kennung, Kennung nachtragen, ohne Kennung anderer Name, leer/neu/weg,
zweites Bild gleicher Name, zweites Bild anderes Foto, eigene Datei, zweites Bild neu) plus drei
Strukturprüfungen (Hilfsaufrufe, `spielstaette`/`ohne_score`, Trigger aktiv). Aussagekräftig für den
Kern. Nicht enthalten: nur eine Seite mit Kennung und anderem Namen, Wechsel google ↔ eigen, Änderung
von `nachweis`/`link`. Fehlt die Funktion `orte_inhalt_geaendert`, fallen die zwei Strukturzeilen weg
statt `FEHLER` zu liefern; die Fallzeilen schlagen dann schon an den Hilfsfunktionen fehl, falls die
fehlen.

### 5. Rückweg

Kopf: Abschnitt 4 von `database/sitemap_lastmod_2026-12-12.sql` erneut ausführen. Das setzt
`orte_inhalt_geaendert` auf den Vergleich des ganzen `google_foto`/`bild_zweit` zurück und legt den
Trigger neu an. Die Hilfsfunktionen dürfen stehen bleiben. Machbar.

Abschnitt 4 allein liegt in der Datei zwischen `BEGIN` (vor Abschnitt 1) und `COMMIT` (nach den
Event-Triggern). Wer nur den Abschnitt kopiert, hat kein eigenes `BEGIN`/`COMMIT`; `DROP TRIGGER` und
`CREATE TRIGGER` laufen dann nacheinander. Die ganze Datei vom 12.12. erneut auszuführen ginge auch
(Erstbefüllung nur bei leerem `inhalt_geaendert_am`), ist für den Rückweg aber mehr als nötig.

Plan Abschnitt 8 nennt denselben Rückweg. Die Website liest weiter `inhalt_geaendert_am`; ein Deploy
ist für S7 und für den Rückweg nicht nötig.

### 6. Tests `SitemapTriggerTest` und `SQL_SCHREIBT`

`SQL_SCHREIBT` sucht `jsonb_build_object('google_foto',` bzw. `'google_foto',` gefolgt von
`jsonb_build_object` oder einem JSON-String. Die neue Sitemap-Datei trifft das Muster nicht (nur Lesen
und Vergleichen). `orte_foto_abdruck_2026-12-29.sql` trifft es und enthält `'abdruck'`. Die Datei vom
12.12. trifft es über die extras-Liste `'google_foto', 'google_maps_url'` (S7-1); ihr Datum liegt vor
dem Stichtag, der Abdruck-Zwang greift nicht.

`SitemapTriggerTest` hält Spalten, extras-Liste ohne die zwei Foto-Schlüssel, die Hilfsaufrufe,
`ohne_score`, fehlendes `CREATE TRIGGER` und 12 Vorkommen von `' – '` fest. Die Semantik der Hilfen
steht nur im SQL-Kontrollblock, nicht in Python. `web/tests/sitemap-zuordnung.test.ts` liest weiter
nur die Datei vom 12.12. (S7-2).

---

## Befunde

### S7-1 · niedrig · `tests/test_foto_schreibstellen.py` Z. 62 · `SQL_SCHREIBT` trifft die extras-Liste vom 12.12.

Das zweite Muster `'google_foto'\s*,\s*'` passt auf
`'google_foto', 'google_maps_url'` in `database/sitemap_lastmod_2026-12-12.sql`. Die Datei gilt damit
als Schreibstelle, obwohl sie nur vergleicht. Weil ihr Datum vor dem 29.12.2026 liegt, verlangt der
Test keinen Abdruck. Die neue S7-Datei trifft das Muster nicht, der Test bleibt grün.

Vorschlag: Schreiben nur an `jsonb_build_object('google_foto'` bzw. an einem folgenden Objekt- oder
JSON-Wert festmachen, der kein weiterer Listenschlüssel wie `'google_maps_url'` ist; die Trigger-SQL
vom Vergleich ausnehmen.

### S7-2 · niedrig · `tests/test_foto_schreibstellen.py` `SitemapTriggerTest`, `web/tests/sitemap-zuordnung.test.ts` Z. 175 · Absicherung der Fälle und der Website-Liste

`SitemapTriggerTest` prüft Listen und dass die Hilfsnamen vorkommen, nicht die Fallunterscheidung
(Kennung nur auf einer Seite und anderer Name, google ↔ eigen, `nachweis`). Die liegt im Kontrollblock
nach dem Einspielen. Der Website-Test „Feldliste des Triggers deckt die sichtbaren Felder ab“ liest
weiter `sitemap_lastmod_2026-12-12.sql`. Nach S7 steht `google_foto` nicht mehr in `extras_felder` der
Live-Funktion; der Test würde eine Abweichung der neuen Datei von `EXTRAS_FELDER` nicht sehen.
`SitemapTriggerTest` koppelt die neue Liste an die alte, solange die Datei vom 12.12. unverändert bleibt.

Vorschlag: `sitemap-zuordnung.test.ts` auf die S7-Datei umstellen und `google_foto`/`bild_zweit` wie
`spielplatz` über den eigenen Vergleich erwarten; optional die fehlenden Kontrollfälle in die SQL legen.

### S7-3 · niedrig · `google_foto_gleich` Z. 34–35, `scraper/orte/google_fotos_erneuern.py` Z. 309–310 · `autor_url` zählt nicht mehr

Bei gleicher Kennung ignoriert der Trigger das ganze übrige Foto-Objekt. Der heutige Job schreibt
`autor` und `autor_url` mit. Die Namenszeile auf der Seite ist `bild_attribution` (Titel) bzw.
`bild_zweit.nachweis` und bleibt im Trigger. Den Link setzt `ortBildAutorUrl` / `ortZweitNachweis` aus
`autor_url`. Ändert Google nur diese Adresse, kann sich der Link auf Guide-Seiten ändern, ohne dass
`lastmod` springt. Selten; die Kennung meint dasselbe Foto.

Vorschlag: belassen, oder `autor_url` (und beim zweiten Bild den Link schon über `nachweis`) nur dann
als gleich werten, wenn der sichtbare Nachweis unverändert ist. Kein Hindernis fürs Ausführen.

---

## Was trägt

- Trigger-Funktion bis auf den Foto-Vergleich wie am 12.12.; kein Schlüssel fehlt, keiner ist zu viel.
- Kennung vor Name; Nachtragen der Kennung zum selben Namen ohne neues Datum; eigenes zweites Bild über
  `bild_url`, `nachweis`, `link`; Wechsel google ↔ eigen zählt.
- Name, Abdruck, `name_datum` und Maße setzen `lastmod` nicht mehr, sobald beide Seiten dieselbe Kennung
  haben. `foto_version` und `bild_attribution` zählen weiter. Markierungen des Jobs zählen nicht.
- SQL wiederholbar, in einer Transaktion, Trigger bleibt aktiv, Kontrolle ohne Schreibzugriffe.
- Rückweg über die Funktion vom 12.12. ist beschrieben und machbar.

S7-1 bis S7-3 sind niedrig. Offene Punkte hoch oder mittel: keine.

Vor S3 `database/sitemap_lastmod_fotos_2027-01-01.sql` im SQL-Editor ausführen; Kontrolle: 12 Zeilen `ok`.

ausführbar: **ja**
