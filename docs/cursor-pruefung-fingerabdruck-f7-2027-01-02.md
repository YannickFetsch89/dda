# Cursor-Prüfung: Foto-Regel F7 (02.01.2027)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md`, Historie 02.01.2027
„Entscheidung des Auftraggebers (F7)“, Prompt
`docs/cursor-prompt-nachpruefung-wm-und-foto-f7-2027-01-02.md`. Branch `claude/fork-orte-guide-935048`,
Commit `d3e4974d` gegenüber `5fb89d19`. Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein
Anwendungscode geändert. Späterer Commit `ce15c780` benennt nur den Prompt. Die Weihnachtsmarkt-Nachprüfung
desselben Commits steht in `docs/cursor-pruefung-weihnachtsmaerkte-saisonende-2027-01-02.md`.

Änderung in `d3e4974d` für diesen Teil: `scraper/orte/google_fotos_erneuern.py`
(`gleiches_bild_suchen`, Regel-2-Zweig in `bild_pruefen`) und `tests/test_google_fotos_erneuern.py`.

Tests: `python -m unittest discover -s tests` → **1686 ok**.
`tests/test_google_fotos_erneuern.py`: 54 Fälle, darunter Übernahme, nur gleiche Maße bei Markierten,
ähnlich ≠ gleich, fremder Fotograf und der angepasste Hinweis-Test.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Push = Deploy (Job und
Website). Die Website selbst ändert dieser Teil nicht; der Job läuft im GitHub-Workflow.

Den Live-Lauf habe ich für diese Prüfung nicht gestartet. Die Zahlen 16 fehlende Kennungen und
61 `/media` stammen aus der Plan-Historie zum ersten Lauf am 02.01.

---

## Kurz zu den Prüffragen

### 1. Übernahme nur bei Abstand 0 und demselben Fotografen

`gleiches_bild_suchen` nimmt zuerst `vom_fotografen`: Treffer über `autor_url`, sonst über den
Anzeigenamen (`google_fotos_gemeinsam.py` Z. 30–36). Ein fremder Fotograf kommt in den Pool nicht.
`bild_pruefen` übernimmt nur, wenn die Suche einen Eintrag liefert; die Suche liefert ihn nur, wenn
mindestens ein geladenes Foto den Abstand genau 0 zum gespeicherten Abdruck hat (Z. 376–380).
Abstand 1 und größer bleibt ohne Eintrag. Beim ersten Fehlen kann ein ähnliches Bild als Hinweis
im Bericht stehen (`treffer_v2`, höchstens Abstand 24); eingetragen wird es nicht.

Mehrere Kandidaten mit Abstand 0: die Suche nimmt den ersten. Bei Abstand 0 untereinander ist das
dasselbe Rasterbild, oft dasselbe Foto doppelt in der Liste.

**Falsches Bild, 17×16-Raster, Abstand 0.** Der Abdruck ist ein 256-Bit-Differenzhash über 17×16
Helligkeitszellen (`foto_abdruck.py`). Zwei verschiedene Motive können dasselbe Bitmuster ergeben,
wenn ihr grober Verlauf gleich ist. Dagegen stehen drei Schranken: derselbe Fotograf, Abstand genau
0 (Regel 3 und der Massen-Schutz übernehmen schon ab Abstand ≤ 24 mit Vorsprung), und `/media` mit
400 px Breite, aus dem der Abdruck entsteht. Der Anlass vom 02.01. (MERCY, neu hochgeladenes
Titelbild, Abstand 0) trifft genau diese enge Regel. Das Restrisiko einer Kollision zweier verschiedener
Fotos desselben Urhebers bleibt; bei 256 Bit und gleichem Urheber ist es klein und für die
automatische Übernahme vertretbar. Folge einer Kollision: ein anderes Foto desselben Betriebs stünde
als Titel- oder Essensbild, ohne Markierung. Der Admin kann es neu wählen.

Fehlt `autor_url` auf beiden Seiten, entscheidet der Anzeigename. Zwei Personen mit gleichem Namen
wären derselbe Pool; das ist die bestehende Regel von `vom_fotografen`, nicht neu in F7.

### 2. Eintrag, Markierung, Schreiben, zwei Schritte

Bei Treffer baut `google_foto_eintrag` den Eintrag neu: Name, neue Kennung, neuer Abdruck aus den
geladenen Bytes, Maße, Autor, `name_datum` = Laufdatum. `bild_pruefen` gibt Grund `None` zurück.
`rolle_bearbeiten` wertet `None` als „Markierung weg“; `markierung_setzen` entfernt die Rolle.
`schreiben_versuchen` / `schreiben_ort` im geerbten `Nachtrag` setzen die Bedingung `foto_bedingung`
über alle Foto-Rollen (S4-1), auch wenn nur die Markierung wegfällt.

`zweischritt` gilt nur für Titel oder Essensbild **ohne** bisherige Kennung, mit neuer Kennung und
neuem Namen. Regel 2 setzt eine gespeicherte Kennung voraus. Die Übernahme schreibt deshalb in
einem Schritt. Zwei Schritte bleiben den Fällen ohne Kennung vorbehalten.

Nach der Übernahme lädt der Job den alten Namen nicht (Test: `/media` nur für das neue Foto).

### 3. Kosten, Notbremse, 16 Bilder

Beim ersten Fehlen (`erstes=m is None`) lädt die Suche alle heutigen Fotos desselben Fotografen.
Bei schon markierten Bildern nur die mit denselben Maßen (`gleiche_masse`). Danach prüft Regel 4
weiter den alten Namen, falls nichts übernommen wurde.

Stand Historie 02.01.: 16 Bilder mit fehlender Kennung, davon 7 an diesem Tag neu markiert. Der
nächste Lauf sieht diese 16 als markiert und vergleicht nur gleiche Maße. MERCY hat laut Plan zwei
Kandidaten 3600×4800; die Übernahme dort braucht die Maße-Schranke nicht zu lockern.

Erster Lauf: 764 Fotolisten, 61 `/media`. Selbst wenn jedes der 16 Bilder einige Kandidaten gleicher
Maße lädt, bleibt der Lauf weit unter der Notbremse 3.000 `/media`. F1 hat den Monatsdeckel
aufgehoben; die Notbremse zählt jeden `/media`-Abruf in `laden`, auch die F7-Suche. Passt.

Schon markierte Bilder, deren Neu-Upload andere Maße hat, bleiben markiert. Das ist die Kostenregel
aus der Historie.

### 4. Probe und Massen-Schutz

Ohne `--schreiben` wirft `laden` nach dem Zählen `ProbeAbruf`. `gleiches_bild_suchen` fängt das,
gibt `None` zurück; `bild_pruefen` zählt bei erstem Fehlen „Probe: würde markieren“ und ruft
`uebergang`. Dessen `ProbeAbruf` zählt die Übergangsfrist in `rolle_bearbeiten`. Es wird nichts
geschrieben, kein `/media` ausgeführt. Der bestehende Test
`test_probe_zaehlt_nach_hinweis_auch_markierung_und_uebergang` bleibt grün.

Der Massen-Schutz entscheidet vor jeder Änderung (`ausfuehren` Z. 403–417). In `bild_pruefen` kehrt
der Zweig `if self.massen` vor `gleiches_bild_suchen` zurück und sucht weiter über `abdruck_suche`
in der ganzen Liste. F7 ändert diesen Zweig nicht.

### 5. Sitemap (S7)

`google_foto_gleich` in `database/sitemap_lastmod_fotos_2027-01-01.sql` vergleicht zwei Kennungen:
andere Kennung = Änderung. Die Übernahme schreibt eine neue Kennung. Der Trigger setzt
`inhalt_geaendert_am`, die Sitemap-`lastmod` der Ortsseite springt. S7 wollte Kennungswechsel als
Inhaltsänderung, Name und Abdruck allein nicht. Die Übernahme ist ein Kennungswechsel, auch wenn
das Motiv gleich bleibt. Gewollt.

### 6. Tests

Neu bzw. angepasst in `Regel2Test`:

- `test_gleiches_bild_unter_neuer_kennung_wird_uebernommen`: neue Kennung, keine Markierung,
  Zähler, ein `/media`, Hinweiszeile.
- `test_schon_markiert_gleiches_bild_nur_bei_gleichen_massen`: Übernahme nur bei gleichen Maßen;
  ähnliches Bild bleibt markiert, ohne Hinweis.
- `test_anderer_fotograf_gleiches_bild_wird_nicht_uebernommen`.
- `test_hinweis_nur_beim_ersten_fehlen`: ähnliches Bild, Abstand > 0, nichts eingetragen; am
  Folgetag Vergleich nur mit dem gleich großen Foto, dann Regel 4.

Python 1686 grün, wie in der Historie.

---

## Befunde

### F7-1 · niedrig · `google_fotos_erneuern.py` Z. 17–18 und 34 · Kopfkommentar beschreibt noch die alte Regel 2

Der Modul-Anfang sagt weiter: Kennung fehlt → Markierung ohne Bildvergleich, beim ersten Mal nur
ein Hinweis. Seit F7 sucht Regel 2 dasselbe Bild und übernimmt bei Abstand 0. Der Kommentar an
`gleiches_bild_suchen` und die Plan-Historie sind richtig. Der Kopf sollte Regel 2 nachziehen.

### F7-2 · niedrig · `gleiches_bild_suchen` Z. 369–370, `bild_pruefen` Z. 330–331 · Probe zählt Übernahme als Markierung

Die Probe lädt kein Bild, kann Abstand 0 also nicht sehen. Sie zählt weiter „würde markieren“ und
die Übergangsfrist, auch wenn der Schreiblauf übernehmen würde. Weitere Kandidaten nach dem ersten
`ProbeAbruf` fehlen in der Abrufzahl. Geschrieben wird nichts. Für die Entscheidung vor dem
Schreiblauf reicht die Zahl als Obergrenze; die Übernahmen stehen erst im Schreiblauf.

### F7-3 · niedrig · `gleiches_bild_suchen` Z. 376–378 · Restrisiko Abstand 0 bei anderem Motiv

Siehe Prüffrage 1. Die Regel ist enger als die bestehende Übernahme mit Abstand ≤ 24. Ein
zusätzlicher Byte-Vergleich oder ein zweites Merkmal wäre strenger und ist für den Livegang nicht
nötig.

---

## Was trägt

- Übernahme nur bei Abstand genau 0 und nur im Pool desselben Fotografen.
- Eintrag über `google_foto_eintrag`; Markierung fällt weg; Schreiben mit Bedingung über alle Rollen;
  ein Schritt, weil die alte Kennung da ist.
- Markierte Bilder: täglich nur gleiche Maße desselben Fotografen; 16 Bilder vom 02.01. passen zu
  Notbremse und F1.
- Probe schreibt nichts; Massen-Schutz unverändert vor F7.
- Neue Kennung setzt Sitemap-`lastmod` (S7).
- Tests und Python 1686 grün.

Offene Punkte hoch oder mittel: keine. F7-1 bis F7-3 sind niedrig.

pushfähig: **ja**
