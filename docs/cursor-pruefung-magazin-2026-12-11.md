# Cursor-Prüfung: Magazin Anhang G / Diff `92dd59a..claude/fork-magazin-90fed4` (11.12.2026)

Grundlage: Prompt in `docs/plan-redaktion-2026-11-19.md` Anhang G; Regeln `CLAUDE.md`, Plan Abschnitt 1.4,
`docs/handoff/magazin.md`. Diff Branch `claude/fork-magazin-90fed4` ab `92dd59a`. **Nichts geändert**, nur Bericht.

Geprüft: Google-Fotos in Ortskarten, Inhaltsverzeichnis `eigeneNummern`, Prompt/`pruefen()`, Korrektur-SQL
Wochenvorschau, Entwürfe Silvester/Darts. Stichproben: Regex Uhrzeit/Datum/Anker, Byte-Analyse der SQL-Datei
(`\r\r\n` im ersten Beitragskörper), Tests in `web/tests/magazin.test.ts`.

## Befunde

### 1. hoch · `database/magazin_wochenvorschau_korrektur_2026-12-11.sql` (erster `$dda$`-Körper, Slug
`events-duesseldorf-23-november-bis-29-november-2026`) · Zeilenenden `\r\r\n`

Ursache: Generator `docs/magazin-startbeitraege/wochenvorschau_korrektur_2026_12_11.py` erhält aus der DB
teilweise CRLF (`inhalt_md`), belässt sie beim Ersetzen und schreibt danach mit `Path.write_text` (Windows
übersetzt jedes `\n` erneut nach `\r\n` → `\r\r\n`). Im geprüften Stand: **115× `\r\r\n` nur im ersten
Beitrag**; Beiträge 2 und 3 haben normales `\r\n`.

Wirkung nach dem Website-Parser (`parsen` → `md.replace(/\r\n?/g, "\n")`): aus `\r\r\n` werden **doppelte
Leerzeilen** zwischen praktisch jeder Zeile → Absätze/Einbettungen zerfallen, TOC und Lesefluss kaputt.
md5-Schutz und `status = 'veroeffentlicht'` greifen trotzdem; der UPDATE würde den Schaden schreiben.
Kontrollblock (`in Düsseldorf:` ≥ 7, kein `## Montag,`) bleibt „ok“ und erkennt das nicht.

Vorschlag: SQL **nicht ausführen**. Generator neu laufen lassen mit binärsicherem Schreiben
(`open(..., "wb")` oder `newline="\n"` nach Normalisierung auf `\n`), Inhalt vor dem Schreiben auf reine `\n`
bringen, Datei und ersten Körper auf Abwesenheit von `\r\r\n` prüfen, dann neu erzeugen und Kontrolle wiederholen.

### 2. mittel · Korrektur-SQL / `ankerId` · externe Anker `#montag-…` brechen

Alte Tagesüberschriften (`## Montag, 23. November` → Anker `montag-23-november`) werden zu
`## Mo, 23.11. in Düsseldorf: …` → Anker `mo-23-11-in-duesseldorf-…`. Bewusst laut Auftrag; Bookmarks,
Teaser-Links oder interne Verweise auf die alten Fragment-IDs landen daneben. Der Kontrollblock prüft das nicht.

Vorschlag: nach erfolgreicher Korrektur einmal Stichprobe der drei Live-URLs (TOC-Links klicken). Externe
Alt-Anker akzeptieren oder kurz 301/Hinweis – kein Automatismus nötig, aber im Handoff vermerken.

### 3. mittel · `docs/magazin-startbeitraege/beitraege_2026_12_10.py:53,70` · „Einlass ab 18“ umgeht Prüfung (b)

`UHRZEIT` in `pipeline/magazin.py:225` verlangt `HH:MM`/`HH.MM` oder das Wort „Uhr“. „Einlass ab 18.“ /
„Einlass ab 18, …“ matcht nicht → `pruefen()` bleibt grün, obwohl Plan 1.4 / REGELN Uhrzeiten im Fließtext
verbieten (Fakten gehören in die Event-Karten). Zusätzlich Zeile 70 „Mindestverzehr“ (preisnah, von `PREIS`
nicht erfasst).

Vorschlag: vor Freigabe streichen oder umformulieren („früher Einlass“, ohne Zahl); optional Prüfung um
Muster `Einlass ab \d+` bzw. `Mindestverzehr` ergänzen. Freigabe-SQL erst danach.

### 4. gering · `web/components/magazin.tsx:47–59` · Bild ohne Nachweis möglich, wenn `MagazinOrt` falsch gebaut wird

Produktion: `magazinOrtFoto` liefert Google/Fremdbild nur mit `nachweis`; `orteFuerSlugs` strippt `/ort-foto/`
ohne sichtbaren `pfad`. Die Karte selbst zeigt `<img>` bei jedem `ort.bild` und den Credit nur bei
`ort.bild && ort.nachweis`. Ein inkonsistentes Objekt (Proxy-URL ohne Nachweis) würde ein Bild ohne „Foto: …“
rendern. Tests decken den Happy Path ab, nicht diesen Fehlzustand.

Vorschlag: Bild nur rendern, wenn eigenes Bild (kein `/ort-foto/`) **oder** Nachweis gesetzt ist.

### 5. gering · `web/lib/magazin-markdown.ts:187–188` · falsch-negativ „1 Musical“ ohne Satzzeichen

`eigeneNummern` verlangt `\d+[.)]\s`. „2026 in Düsseldorf“, „3 Tipps …“ → korrekt false (kein FP). „1. Musical“,
„10) Vorlesen“ → true. Überschrift „1 Musical“ ohne Punkt/Klammer → false → TOC bleibt `<ol>` → doppelte Optik
„1. 1 Musical“ möglich.

Vorschlag: belassen (bewusst streng) oder optional `\d+\s+[A-ZÄÖÜ]` ergänzen, wenn solche Titel vorkommen.

### 6. gering · `web/app/magazin/[slug]/page.tsx:122–123` + `globals.css:2470` · TOC als `<ul>` ohne sichtbare Marker

Bei eigenen Nummern: ungeordnete Liste mit `list-style: none` – semantisch und für Screenreader ok (Liste +
Linktexte mit Nummern). `aria-labelledby`/`aria-label` am TOC fehlt wie schon bei der `<ol>`-Variante.

Vorschlag: optional `aria-label="Inhalt"` am `details`/`ul`; kein Blocker.

## Geprüft, ohne Befund (Kurz)

### 1. Google-Fotos / Anhang G

- **Nachweis:** `magazinOrtFoto` (`magazin-daten.ts:204–209`) verlangt für Nicht-Eigenbild `bild` und
  `bild_attribution`; sonst Icon. `MagazinOrtKarte` setzt „Foto: {nachweis}“. Eigenbild ohne Nachweispflicht
  absichtlich ohne Credit (Plan).
- **Keine Direkt-URLs / keine Bewertung:** `ortBildUrl` liefert nur lokal oder `/ort-foto/…`; Select ohne
  `google_rating`; HTML-Tests ohne `★`/`google` in Bewertungskontext. Route proxied Bytes, setzt keine
  `lh3`/`places.googleapis.com`/`key=` in Magazin-Markup.
- **Sichtbarkeit vs. Route:** `orteFuerSlugs` entfernt `/ort-foto/`, wenn `ortZiel` keinen `pfad` liefert
  (Clubs/`auch_club`, Score, Spielplätze inkl. `SPIELPLAETZE_VERLINKT`, Weihnachtsmärkte, Umleitungen).
  `fotoOrt` lädt analog sichtbar (ortLaden + Club-Filter, clubLaden, spielplatz, weihnachtsmarkt). Kein
  systematisches „Karte zeigt Proxy, Route 404“ für Guide-Logik; Laufzeit-404 bei abgelaufenem Google-Foto
  bleibt Guide-Thema.
- **Cache `?v=`:** dieselbe `foto_version`-Regel wie `ortBildUrl` (`>= 1` → `?v=`).
- **E7 Hero:** `heroErlaubt` / `HERO_PFAD` nur `magazin-bilder|fallback|ort-bilder/weihnachtsmaerkte` – kein
  `/ort-foto`, unverändert.

### 2. Prompt / `pruefen()` / Fettungen

- Tagesüberschriften `Mi, 9.12. in Düsseldorf: …`: Datumsanteile `9.12.` liegen in Überschriften; `DATUM_ZAHL`
  prüft sie im erlaubten Zeitraum – kein Widerspruch zu (b). Längen, Links, FAQ/JSON-LD-Textpfad unverändert
  betroffen; TOC-Anker entstehen aus dem neuen Titeltext (siehe Befund 2).
- `**…**`: Renderer → `<strong>`; Wortzählung `split()` zählt Tokens inkl. Sterne als ein Wort, keine
  sichtbaren `**`. RSS nur `teaser`; `llms.txt` ohne Beitragsfließtext; Social-Auszüge nicht aus `inhalt_md`
  mit Roh-Markdown in diesem Diff.

### 3. Korrektur-SQL (außer Zeilenenden)

- Wiederholbar: `WHERE … status = 'veroeffentlicht' AND md5(inhalt_md) = …`; zweiter Lauf no-op.
- Nur veröffentlichte Zeilen; Trigger der Statusmaschine nicht für reines `inhalt_md`-UPDATE einschlägig.
- Kontrolle zählt ` in Düsseldorf: ` und schließt alte `## Montag, ` aus – inhaltlich stimmig, fängt CRLF-Schaden
  nicht (Befund 1).

### 4. Darts (`beitraege_2026_12_11.py`) / Freigabe-SQL

- Daten in Überschriften/Kurzfassung im Fenster `2026-12-11`–`2027-01-03`; Fließtext ohne `TT.MM.`/`Monat`-Daten
  („Neujahr“/„Finalsonntag“ ohne Zahlen). Fettungen ok. Freigabe nur aus `in_pruefung` – unkritisch.
- Keine Uhrzeit-/Preis-Treffer wie bei Silvester. Auffälligkeit höchstens redaktionell (externe Senderechte),
  nicht gegen 1.4/`pruefen()`.

## Livegang

**Nein** – nicht als Gesamtpaket.

| Teil | Urteil |
|------|--------|
| Code Anhang G + TOC + Prompt (`PROMPT_VERSION 2026-12-11.2`) | freigabefähig (Befunde 4–6 gering) |
| `database/magazin_wochenvorschau_korrektur_2026-12-11.sql` | **nicht ausführen** bis Neuzeugung (Befund 1) |
| Silvester-Freigabe | **warten** auf Textkorrektur (Befund 3) |
| Darts-Freigabe | nach redaktioneller Durchsicht ok |

Push des Codes auf den Hauptbranch erst nach Auftraggeber-OK; Korrektur-SQL und Silvester getrennt nachziehen.
