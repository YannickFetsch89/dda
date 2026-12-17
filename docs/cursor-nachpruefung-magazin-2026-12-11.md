# Cursor-Nachprüfung: Einarbeitung Bericht 11.12.2026

Grundlage: `docs/cursor-pruefung-magazin-2026-12-11.md`, Plan Anhang G / G.1.
Diff der Einarbeitung: `300ca78..745c61d`. Gesamtstand weiter `92dd59a..claude/fork-magazin-90fed4`.
**Nichts geändert**, nur Bericht.

Selbst nachvollzogen: Byte-Analyse Arbeitsordner + `git show`/`cat-file` von `745c61d` (binär in Datei, keine
Pipe-Übersetzung), Generator + Kontrollblock, `UHRZEIT`/`PREIS`-Proben, `PruefungenTest` 11/11 grün,
`pruefen()` auf Silvester- und Darts-Startbeiträge, TOC/`MagazinOrtKarte`-Diff, Suche nach festen Tages-Ankern.

## Befunde

### 1. gering · `pipeline/magazin.py:226` (`UHRZEIT`) · Fehlalarm „Beginn/Start um 5 …“

Neuer Zweig `(?:Einlass|Beginn|Start|Türöffnung)\s+(?:ab|um)\s+\d{1,2}` mit `re.I`. Gewollte Treffer
(`Einlass ab 18`, `Beginn um 21`) und Alters-Ausnahmen (`ab 18 Jahren`, `Einlass ab 16 Jahre`, negativer Lookahead
`(?![.,]?\d|\s*Jahr)`) stimmen; Tests decken das ab. **Neu:** „Start um 5 nach“, „Beginn um 5 nach“ → Treffer
„Start um 5“ / „Beginn um 5“ (false positive). Unwahrscheinlich im Magazin-Stil, aber möglich.

Nicht erkannt (Lücke, kein Regression der Einarbeitung): „Einlass: 18“ (Doppelpunkt statt ab/um). „Einlass 18 Uhr“
bleibt über `\bUhr\b` rot.

Vorschlag: optional Lookahead auf Zeitkontext (`Uhr|:|\s*$|[.,;]`) oder Zahl 0–23 mit Wortgrenze; „Einlass:\s*\d“
ergänzen. Kein Deploy-Blocker.

### 2. gering · Arbeitskopie `database/magazin_wochenvorschau_korrektur_2026-12-11.sql` · gemischte Zeilenenden vs. Commit

**Commit-Blob `745c61d`:** 0× `\r\r`, 0× `\r`, nur LF (308 Zeilenenden) – sauber. Alter Stand `300ca78`: 115×
`\r\r\n` im ersten Körper (Befund 1 behoben).

**Arbeitsordner:** kein `\r\r`; Körper 0 noch CRLF (115), Körper 1–2 und Gerüst LF (Generator `newline=""`, CRLF aus
der DB im ersten Text belassen). `core.autocrlf=true`, kein `eol` für `*.sql` in `.gitattributes`.

**Supabase / Checkout:** md5 in `WHERE` prüft den **alten** DB-Text – geändertes Zeilenende in der DB → UPDATE greift
nicht (sicher, Kontrolle „FEHLER“ wegen verbleibendem `## Montag,`). Browser-SQL-Editor normalisiert typischerweise auf
LF; einzelne CRLF im neuen Text sind für den Website-Parser (`/\r\n?/g`) unschädlich. Doppel-CR entsteht durch
Checkout/Paste **nicht**, solange der Blob ohne `\r` bleibt und der Generator nicht erneut mit dem alten
`write_text`-Pfad läuft. Residualrisiko: SQL aus der gemischten Arbeitskopie 1:1 binär einfügen – lieber die
Commit-Fassung oder Editor-Normalisierung nutzen.

Vorschlag: beim Ausführen die Datei aus dem Commit nehmen bzw. nach dem Einfügen Kontrolle (inkl. `chr(13)||chr(13)`)
lesen; optional `*.sql text eol=lf` – nicht nötig für Livegang.

## Geprüft, ohne neuen Blocker

### Befund 1 (hoch) – erledigt

- Generator (`wochenvorschau_korrektur_2026_12_11.py:176–192`): `newline=""`, Abbruch bei `b"\r\r"` in der Datei;
  `pruefen` meldet doppeltes `\r` im neuen Text.
- Gegenprobe `kern()` (nur Fließtext ohne `##` / ohne `**`): belastbar gegen unbeabsichtigte Textänderungen;
  Fett-Platzierung zusätzlich durch `_in_link` / `_in_ueberschrift` beim Setzen. Stichprobe Commit-Körper: keine `**`
  in Überschriften/Links, keine halben Wörter, gerade Anzahl `**` (38/24/24 Paare).
- Kontrollblock (`…sql:303–308`): `tage >= 7`, kein `## Montag, `, `strpos(…, chr(13)||chr(13)) = 0` → bei greifendem
  UPDATE „ok“, sonst (alter Text mit Montag-Überschriften) „FEHLER“.

### Befund 3 (mittel) – erledigt für die Startbeiträge

- `PREIS` inkl. `Mindestverzehr` (`re.I`); Silvester-Text: „Zutritt erst ab 18 Jahren“, Mindestverzehr entfernt
  (`beitraege_2026_12_10.py:53,70`).
- `pruefen(Silvester)` und `pruefen(Darts)` → **grün**, keine Uhr/Preis/Datums-Treffer im Fließtext/FAQ.
  Verbleibende Formulierungen („Am Einlass wird…“, „Startzeiten“, Daten nur in Überschrift/Kurzfassung) ok.
- `PruefungenTest` inkl. neuer Alter-/Einlass-Fälle: **11/11 ok**. Live-Wochenvorschau-Texte aus der DB hier nicht
  gelesen; die Korrektur-SQL ändert nur Überschriften/`**` und würde (b) nicht neu verletzen.
- Plan G.1: Entwurf „neu angelegt“ – in diesem Diff nur die Python-Quelle; DB-Inhalt hier nicht verifiziert. Vor
  Freigabe im Admin/Vorschau gegen den Dateitext prüfen.

### Befund 4/6 (gering) – erledigt

- `MagazinOrtKarte` (`magazin.tsx:46`): Proxy nur mit Nachweis; lokale `/ort-bilder/…` weiter ohne Nachweis
  (`nachweis || !startsWith("/ort-foto/")`). Test ohne Nachweis + bestehender Jaenner-Test.
- `aria-label="Inhalt"` an `ul` und `ol` (`page.tsx:123,125`). Keine Nebenwirkung auf Eigenbilder.

### Befund 2 (Anker) – akzeptiert (G.1)

Keine festen Verweise auf `#montag-…` / Tages-Anker in Newsletter, Social, Sitemap, Admin, `llms.txt` oder Pipeline
(nur Plan/Handoff/Prüfbericht). TOC erzeugt Anker dynamisch aus Überschriften.

### Sonst im Diff `300ca78..745c61d`

Handoff + Plan G.1-Tabelle, Prüfbericht eingecheckt. Keine weiteren funktionalen Nebenwirkungen erkannt.

## Livegang je Teil

| Teil | Urteil |
|------|--------|
| **Code-Push** (Google-Fotos, TOC, Prompt, `UHRZEIT`/`PREIS`, Ortskarte, aria-label) | **ja** |
| **Korrektur-SQL** `magazin_wochenvorschau_korrektur_2026-12-11.sql` | **ja** (Commit-Fassung; Kontrolle drei× „ok“; TOC-Anker stichproben) |
| **Silvester-Freigabe** | **ja**, nach kurzer Vorschau dass der DB-Entwurf dem korrigierten Startbeitrag entspricht |
| **Darts-Freigabe** | **ja** (nach redaktioneller Durchsicht; `pruefen` grün) |

**Gesamt:** Einarbeitung des Berichts ausreichend; vorheriges „Livegang nein“ für das Paket ist aufgehoben, mit den
geringen Restpunkten oben.
