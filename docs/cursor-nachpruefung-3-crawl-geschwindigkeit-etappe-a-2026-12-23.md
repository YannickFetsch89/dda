# Cursor-Nachprüfung 3: Crawl-Geschwindigkeit Etappe A, Befund CC1 und Beispieldaten-Hinweis (23.12.2026)

Grundlage: `CLAUDE.md`, `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Abschnitt 3, Abschnitt 7, Schritt 2 Punkt 3 und 5, die beiden letzten Historie-Einträge vom 23.12., Anhang T), zweite Nachprüfung `docs/cursor-nachpruefung-2-crawl-geschwindigkeit-etappe-a-2026-12-23.md`. Geprüft im Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `23846c7`. `git diff d81eec1 HEAD -- web/` betrifft `admin.css`, `globals.css`, `layout.tsx`, `rahmen.tsx`, `rahmen-daten.ts` und `seiten-speicher.test.ts`. Nichts geändert außer diesem Bericht. Nicht committet, nicht gepusht.

Maßstab wie in der Erstprüfung: `pushfähig: ja` nur ohne offenen Befund der Schwere hoch oder mittel.

Diese Nachprüfung wiederholt die Stundenmessung nicht. Sie prüft die erweiterte Entscheidung gegen CC1 und den Code-Diff gegen den Auftrag, den Hinweis zu entfernen.

## Tests

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/seiten-speicher.test.ts` | 1 Datei, 20 Tests, grün |

## Antworten

1. **CC1.** Die Historie vom 23.12. („Zweite Nachprüfung (CC1) und erweiterte Entscheidung“) nimmt ausdrücklich den lokal gemessenen ungünstigen Fall in Kauf: erster Abruf nach über einer Stunde `STALE` in 227–859 ms, auch wenn mehrere solche Seiten kurz nacheinander abgerufen werden. Sie sagt, dass die Zeit nicht je Seite zerlegt ist und nur der Anteil der Proxy-Prüfung belegt bleibt. Lokal und live sind getrennt: der Vergleich nennt die Live-Werte von Schritt 0, und live gilt weiter das Ziel aus Abschnitt 3 und 7, TTFB ≤ 150 ms auch beim seltenen Abruf. Die Live-Abnahme von Gruppe 1 misst ihn; liegt er darüber, werden die Messwerte erneut vorgelegt; der Push hängt nicht davon ab. Damit ist Punkt 5 lokal entschieden. CC1 ist erledigt.

2. **Beispieldaten-Hinweis.** Komponente `DatenHinweis`, Einbindung im Root-Layout, Feld `beispielHinweis`, die CSS-Regeln `.daten-hinweis` und der Eintrag in `admin.css` sind entfernt. `Kopf`, `KategorieLeiste` und `Fuss` sind im Diff unverändert. `rahmenAusPool` rechnet bei nicht ladbarem Pool weiter keine Wochenzahlen, kein Gratis und keine Stadtteile; `poolLadbar` ist unverändert. Im Anwendungscode bleiben zwei Kommentare (CD1). Der neue Test sucht `DatenHinweis`, `daten-hinweis`, `beispielHinweis` und den Hinweistext, diese beiden Kommentare nicht.

3. Durch das Entfernen entsteht kein neuer Fehler der Schwere hoch oder mittel. Offen bleiben zwei niedrige Reste: die Kommentare und der Plantext, der den Hinweis noch beschreibt.

## Befunde

### CD1 · niedrig · `web/lib/rahmen-daten.ts` Z. 1 · `web/app/globals.css` Z. 962 · `web/tests/seiten-speicher.test.ts` Z. 130–134

Der Kopfkommentar von `rahmen-daten.ts` nennt weiter „Daten-Hinweis“. In `globals.css` steht nach dem Entfernen der Regeln noch `/* Beispieldaten-Hinweis */`. Der Hinweis selbst wird nicht mehr gerendert. Der Test „restlos entfernt“ liest beide Dateien, sein Muster trifft diese Kommentare aber nicht.

Vorschlag: die beiden Kommentare streichen und das Muster des Tests um `Daten-Hinweis` und `Beispieldaten-Hinweis` ergänzen.

### CD2 · niedrig · Plan Z. 153, Z. 273–292 und Z. 1213

Die Historie erklärt die Tabellenzeile „Beispieldaten-Hinweis“ für gegenstandslos. Der Plantext darüber führt `DatenHinweis` weiter als Teil des Rahmens, beschreibt den Hinweis „Vorschau mit Beispieldaten“ und verlangt im Test „keinen Hinweis“. G1 nennt den Hinweis weiter. Der Code folgt der Historie, nicht diesen älteren Sätzen.

Vorschlag: die genannten Stellen an den entfernten Hinweis anpassen, sobald der Plan wieder angefasst wird. Für den Push dieser Etappe ist das nicht nötig.

## Gesamturteil

CC1 ist durch die erweiterte Entscheidung erledigt: 227–859 ms lokal, einschließlich mehrerer Seiten kurz nacheinander, live weiter ≤ 150 ms beim seltenen Abruf, Messung in der Abnahme, erneute Vorlage bei Abweichung, Push unabhängig davon. Der sichtbare Beispieldaten-Hinweis ist entfernt, Kopf, Leiste, Fuß, Wochenzahlen und Pool-Regel bleiben. Übrig sind zwei niedrige Kommentar- und Planreste.

pushfähig: ja
