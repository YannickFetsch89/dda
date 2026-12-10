# Prüfauftrag für Cursor: Magazin-Aufmacher – Schrift genau mittig (Umsetzung, 10.12.2026)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert keinen Code und schreibt nur den Bericht.

---

Du prüfst eine fertige Umsetzung im Projekt DiesDasDüsseldorf (Repo `YannickFetsch89/dda`) **vor dem Deploy**.
Branch `claude/fork-magazin-90fed4`, verglichen mit dem Hauptbranch `claude/setup-project-structure-5QNOf`
(`git diff claude/setup-project-structure-5QNOf...claude/fork-magazin-90fed4`). Jeder Push auf den Hauptbranch ist ein
Live-Deploy; deshalb bitte gründlich. **Ändere keinen Code**, schreibe nur den Bericht nach
`docs/cursor-pruefung-magazin-mitte-2026-12-10.md` – auf Deutsch, im Aufbau der bisherigen Berichte (z. B.
`docs/cursor-pruefung-magazin-aufmacher-2026-12-07.md`): „Befunde“ (je Befund: Schwere kritisch/mittel/gering · Datei
und Stelle · Titel, dann Beschreibung mit konkretem Fehlerfall und „Vorschlag:“), danach „Geprüft, ohne Befund“ und ein
Gesamturteil („Livegang möglich: ja/nein“). Nur echte, belegte Befunde; Vermutungen als solche kennzeichnen. Regeln des
Projekts: `CLAUDE.md`.

## Hintergrund

Der Bild-Job (`pipeline/magazin_bild.py`, Workflow `.github/workflows/magazin.yml`, Aufgabe `aufmacher` und automatisch
in den Entwürfen) erzeugt Aufmacherbilder mit Schrift per xAI Grok Imagine (3:2, 2496 × 1664) und lässt die Schrift von
Claude prüfen. Befund des Auftraggebers am 10.12.: Die Schrift sitzt in allen Bildern nach rechts versetzt
(nachgemessen +0,7 bis +3,3 % der Bildbreite). Die Website schneidet mittig zu, der Versatz kommt vom Modell.
Plan und Entscheidungen: `docs/plan-magazin-aufmacher-2026-12-02.md`, **Abschnitt 12** (Nachtrag 10.12.2026). Bereits
veröffentlichte Bilder werden bewusst nicht nachträglich korrigiert.

Umsetzung (Commit `71e8b6a`): Nach der Bilderzeugung und **vor** der Claude-Prüfung misst `schrift_mitte()` nur mit
Pillow die Mitte der Überschrift; `mitte_ausrichten()` schneidet ab 0,5 % Versatz einen Streifen auf der Gegenseite und
denselben Anteil unten ab (bleibt 3:2), verwirft über 5 % (Neuversuch) und lässt nicht sicher messbare Bilder
ungeschnitten (Admin: „Mitte nicht gemessen“). Der Prompt verlangt zusätzlich die Mittelachse. Ein Test vom Branch aus
(10.12.) ergab bei vier neuen Bildern vorher +0,9 bis +3,0 %, danach ≤ 0,1 %.

## Was zu prüfen ist

**A. Messung (`pipeline/magazin_bild.py`, Abschnitt „Schrift genau mittig“: `_schrift_maske`, `_zeilen`,
`_abschnitte`, `_ausdehnungen`, `schrift_mitte`)**
1. Kann die Messung **falsch, aber „sicher“** sein und damit ein gutes Bild schief schneiden? Denkbare Fälle: Skyline
   oder Bildmotiv statt Überschrift gewählt (oberste Zeile ≥ 3,5 % Bildhöhe in den oberen 65 %); Wolke, Turm oder
   Riesenrad dicht an der Schrift; Ornamente; Überschrift einzeilig (Regel: nur „sicher“, wenn alle Lückenweiten dasselbe
   ergeben) oder dreizeilig; Schrift in der unteren Hälfte; zwei Zeilen, die das Modell bewusst nicht zueinander mittig
   setzt.
2. Andere Stile als Papierschnitt: dunkle Schrift auf hellem Papier (Litho, Linol, Aquarell, Buntstift – Plan
   Abschnitt 3). Die Schriftfarbe wird als **Minderheitsfarbe im Mittelfeld** bestimmt (Otsu-Schwelle). Wann kippt
   das, und was passiert dann (falsche Maske → „nicht sicher“ oder falsches Ergebnis)?
3. Das Öffnen der Maske (`MinFilter(9)`, `MaxFilter(11)` bei 480 px Arbeitsbreite) soll große Flächen entfernen und
   Buchstabenstriche lassen. Kann sehr fette oder sehr große Schrift dabei verschwinden (→ falsche Kanten)?
4. Rechenzeit und Speicher im Job (reine Python-Schleifen über 480 × 320 px, `itertools.product` über die Kandidaten
   je Zeile) – unkritisch?

**B. Schneiden (`mittig_schneiden`, `mitte_ausrichten`)**
5. Richtung (Schrift rechts → links abschneiden), Größe (2 × Versatz), unten derselbe Anteil, oben nichts. Bleibt die
   Schrift nach dem Schnitt im 1:1- und 16:9-Zuschnitt (die prüft Claude danach am geschnittenen Bild)? Mindestgröße
   bei 5 % Versatz ≈ 2 246 × 1 498 px, abgelegt werden 1 920 × 1 280 px (`webp()`, `ZIEL_BREITE`) – passt das?
6. Das geschnittene Bild geht als PNG an die Prüfung und an `webp()`. Speicher/Größe für den Claude-Aufruf
   (`_jpeg` verkleinert vorher) – unkritisch?

**C. Ablauf (`aufmacher_erzeugen`)**
7. Reihenfolge Messen → ggf. Verwerfen → Claude-Prüfung → Speichern. Kosten: Beim Verwerfen wegen Versatz wird die
   Reservierung auf den Bildpreis gesetzt und `summe` erhöht – stimmt die Buchführung gegen den Monatsdeckel (Posten
   „bild“), auch im Vergleich zu den übrigen Pfaden (`XaiAbgelehnt`, Prüfungsfehler, Schriftfehler)?
8. Verwerfen wegen Versatz zählt als Versuch mit Schrift (`VERSUCHE_MIT_TEXT` = 2); danach greift das Sicherheitsnetz
   ohne Schrift. Gewollt laut Plan Abschnitt 12 Punkt 5?
9. Ausnahmen in der Messung werden abgefangen („Mitte nicht messbar“, Bild bleibt ungeschnitten). Kann ein Fehler
   trotzdem den ganzen Lauf abbrechen oder eine Reservierung offen lassen?
10. Neues Feld `mitte` in der Variante (`aufmacher.varianten[]` in `magazin_beitraege`, jsonb). Verträgt sich das mit
    dem Trigger und den Admin-Funktionen aus `database/magazin_aufmacher_admin_2026-12-07.sql` (Varianten wählen, eigene
    Variante eintragen, „Schrift selbst setzen“ – `web/lib/admin/aufmacher.ts` `schriftVariante`, die nur Varianten
    ohne Schrift als Quelle nimmt und `mitte` nicht übernimmt)? Gibt es eine Stelle, die Varianten-Felder streng prüft
    und an `mitte` scheitert?

**D. Admin (`web/app/admin/magazin/[id]/aufmacher.tsx`, `web/lib/magazin-aufmacher-mitte.ts`)**
11. Anzeige nur bei KI-Varianten mit Schrift im Bild; ältere Varianten ohne `mitte` zeigen nichts. Typen, Rundung,
    Vorzeichen, Fehlerfälle (Werte aus der Datenbank, z. B. `gemessen` fehlt oder ist kein Wert).

**E. Prompt und Tests**
12. `prompt_bauen`: Der Zusatz „exactly on the vertical center axis … in the upper half“ – Widerspruch zu anderen
    Vorgaben (mittlere 55 %, 1:1-Zuschnitt)?
13. Tests `tests/test_magazin_bild.py` (Klasse `MitteTest`, zwei verkleinerte echte Aufmacher in `tests/fixtures/`,
    synthetische Plakate mit der Schrift `web/lib/social/schriften/DMSerifDisplay-Regular.ttf`) und
    `web/tests/magazin-aufmacher-mitte.test.ts`: Fehlt ein wichtiger Fall (z. B. dunkle Schrift auf hellem Grund,
    einzeilige Überschrift, Versatz nach links mit Turm links)? Laufen die Python-Tests auch auf dem Ubuntu-Runner
    (Schriftdatei aus dem Repo, keine Systemschriften)?

**F. Sonst**
14. Nur Dateien des Magazin-Bereichs geändert? Keine neuen Bibliotheken (nur Pillow, schon vorhanden)? Kommentare und
    Logs auf Deutsch, keine Secrets.
