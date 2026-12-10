# Cursor-Prüfung: Magazin-Aufmacher – Schrift genau mittig (10.12.2026)

Grundlage: Auftrag `docs/cursor-auftrag-magazin-mitte-2026-12-10.md`, Plan
`docs/plan-magazin-aufmacher-2026-12-02.md` Abschnitt 12 (Nachtrag 10.12.2026).
Branch `claude/fork-magazin-90fed4` gegen `claude/setup-project-structure-5QNOf`
(relevanter Commit `71e8b6a`, Diff 10 Dateien, +523/−19). Kein Code geändert.

Selbst nachvollzogen: Messung/Schnitt/Ablauf in `pipeline/magazin_bild.py`, Admin-Anzeige,
SQL-Admin-Funktionen, Prompt; Python `MitteTest` 8/8 grün; Vitest `magazin-aufmacher-mitte`
4/4 grün. Zusätzlich Kurzproben (nicht im Repo): dunkle Schrift auf Creme messbar und
`sicher`; Versatz nach links am Test-Plakat wird korrigiert; große Papierflächen werden durch
das Öffnen der Maske entfernt und vergiften die Messung in den geprüften Fällen nicht.

## Befunde

### 1. gering · `tests/test_magazin_bild.py` (`MitteTest`) · Abdeckungslücken bei Stil und Störung

Die synthetischen Plakate sind Papierschnitt (helle Schrift auf Nachtblau) mit Wolke und Turm.
Es fehlt ein Unit-Test für **dunkle Schrift auf hellem Grund** (Litho/Linol/Aquarell/Buntstift,
Plan Abschnitt 3) und ein gezielter Fall „Versatz nach links + Störung links“. In einer
Kurzprobe außerhalb der Suite funktionieren beide Szenarien; die Lücke betrifft die
Regressionssicherung, nicht einen belegten Produktionsfehler.

Vorschlag: ein synthetisches Creme-Plakat mit dunkler Zweizeiler-Schrift und ein
`plakat(-0.03)`-SubTest (Turm/Wolke wie bisher) in `MitteTest` ergänzen.

### 2. gering · `pipeline/magazin_bild.py` (`schrift_mitte`, Einzeiler-Regel) · Restrisiko „sicher, aber falsch“

Bei **einer** Überschriftzeile gilt `sicher` nur, wenn alle Lückenweiten dieselbe Ausdehnung
liefern (`len(moeglich[0]) == 1`). Das verhindert viele Mehrdeutigkeiten, fängt aber nicht
jeden Fall ab, in dem eine Störung **bei jeder** Lückenweite mitgezählt wird (dann ein
Ergebnis, `sicher=True`, Mitte verschoben). Große helle Flächen werden durch Min/Max-Filter
(Öffnen) typischerweise entfernt; Türme über/unter der Zeile und winzige Sterne sind
ausgeblendet. Verbleibendes Risiko: dünne Ornamente in Strichstärke der Schrift, die seitlich
haften und bei allen Lückenweiten dabei sind. Der Prompt verlangt bei mehr als zwei Wörtern
ohnehin zwei zentrierte Zeilen (dann greift die Streuungsgrenze 1,5 %).

Vorschlag: belassen und im Admin bei einzeiligen, stark korrigierten Fällen stichprobenartig
prüfen; optional später Einzeiler nie als `sicher` behandeln (dann ungeschnitten + Warnung,
keine Falschkorrektur). Kein Deploy-Blocker – entspricht dem Plan-Gedanken „nicht sicher →
ungeschnitten“.

### 3. gering · `pipeline/magazin_bild.py` (`prompt_bauen`) · Formulierung „upper half“ neben „middle 55 percent“

Der Prompt verlangt den Block auf der Mittelachse, in der oberen Bildhälfte **und** in den
mittleren 55 % der Breite (1:1-Zuschnitt). Das widerspricht sich nicht: vertikal oben, horizontal
mittig mit Rand. Kein Widerspruch zur Schnittlogik (oben ungeschnitten, unten Anteil für 3:2).

Vorschlag: nichts ändern; höchstens im Plan kurz vermerken, dass beides bewusst parallel gilt.

## Geprüft, ohne Befund

1. **Messung.** Otsu auf dem Mittelfeld, Schrift = Minderheitsfarbe; Öffnen entfernt große Flächen,
   lässt Buchstabenstriche. Zeilen nur obere 65 %, Mittelstreifen 40–60 %, Kopf = oberste Zeile
   ≥ 3,5 % Höhe plus bis zu zwei Folgezeilen. Mehrzeilig: Kombination mit gleicher Mitte und
   Streuung ≤ 1,5 %. Fixtures Turm/Wolke ≈ +2 % und sicher. Rechenzeit bei 480×~320 und
   `product` über ≤ 4³ Kandidaten unkritisch.

2. **Dunkle Schrift / fette Schrift (Stichprobe).** Dunkle Zweizeiler auf Creme: Messung
   `sicher`. Sehr große Display-Schrift: weiterhin Maske und Messung. Kippt die Minderheitsfarbe
   stark (Mittelfeld voller dunkler Szene), werden eher keine Zeilen gefunden → `None` /
   ungeschnitten, kein Blind-Schnitt.

3. **Schneiden.** Schrift rechts (`mitte > 0,5`) → links abschneiden, links → rechts; Anteil
   `2 × Versatz`; unten derselbe Anteil, oben nichts; 3:2 bleibt. Bei 5 %: ≈ 2 246 × 1 498 px,
   Ablage über `webp()` auf 1 920 px Breite – passt. Claude prüft danach das geschnittene PNG
   (vorher `_jpeg` auf 1 200 px) inklusive 1:1- und 16:9-Zuschnitt – Reihenfolge im Ablauf und
   Test `test_ablauf_schneidet_vor_der_pruefung` bestätigt.

4. **Ablauf und Kosten.** Messen → Verwerfen bei > 5 % → sonst Claude → Speichern. Bei Verwerfen
   wegen Versatz: Reservierung auf `roh.kosten_usd` (Bildpreis), `summe` erhöht, Prüfung entfällt –
   analog zu „Bild da, danach verworfen“, Deckel Posten „bild“ korrekt. Zählt als Versuch mit
   Schrift (`VERSUCHE_MIT_TEXT = 2`), danach Sicherheitsnetz ohne Schrift – **gewollt** laut Plan
   Abschnitt 12 Punkt 5. Mess-Exceptions: Bild ungeschnitten, `sicher: false`, Lauf und
   Reservierung laufen in die Prüfung weiter (keine offene Reservierung durch die Messung).

5. **Feld `mitte` in Varianten.** Job schreibt per Service-Update in `aufmacher` jsonb; Trigger
   lässt `aufmacher` zu. `admin_magazin_aufmacher_variante` erlaubt `mitte` in der Schlüsselliste
   **nicht** – die UI sendet `mitte` dort nicht (`schriftVariante` ohne `mitte`, Upload ohne).
   Wählen kopiert nur Hero-Felder. Keine Stelle, die gespeicherte Job-Varianten wegen `mitte`
   ablehnt.

6. **Admin.** Anzeige nur bei `art === "ki"` und `text_im_bild`; `mitteText` für fehlende/unsichere
   Messung, Rundung, Vorzeichen (Unicode-Minus), `danach` null → „?“. Ältere Varianten ohne
   `mitte` → kein Extra-Text.

7. **Scope.** Nur Magazin-Dateien (+ Auftrag/Handoff/Plan). Keine neue Bibliothek (Pillow schon
   da). Kommentare/Logs deutsch, keine Secrets. Tests nutzen die Repo-Schriftdatei
   `web/lib/social/schriften/DMSerifDisplay-Regular.ttf` – lauffähig auf dem Ubuntu-Runner.

## Gesamturteil

**Livegang möglich: ja**

Keine kritischen oder mittleren Befunde. Die drei geringen Punkte sind Abdeckung, Restrisiko der
Einzeiler-„sicher“-Heuristik und eine Klarstellung am Prompt – sie blockieren den Merge der
Mitte-Korrektur hinter dem bestehenden Aufmacher-Schalter nicht. Vor dem Livegang weiterhin die
bereits bekannten Betriebsvoraussetzungen des Aufmacher-Jobs (`XAI_API_KEY` /
`X_API_KEY_MAGAZIN`, `MAGAZIN_BILD_AKTIV`, ggf. ältere Aufmacher-Prüfbefunde vom 07.12. zur
Bildroute/Bremse), die **nicht** Gegenstand dieses Diffs sind.
