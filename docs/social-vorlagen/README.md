# Folien-Entwürfe Instagram/Facebook (Social-Plan Schritt 2), 30.11.2026

Gerendert mit `entwuerfe.mjs`, also mit derselben Technik wie später die Website: Satori über `next/og`, danach `sharp` → JPEG. Die Schriften DM Serif Display und Inter liegen unter `web/lib/social/schriften/` (OFL).

Die Events sind echt (Wochenende 4.–6.12.2026). Die Zeilen „Warum hin?“ sind Beispiele dafür, wie die KI sie aus den Feldern schreiben soll.

| Datei | Format | Zeigt |
|---|---|---|
| `karussell-1-titel.jpg` | 4:5, 1080×1350 | Titelfolie „Wochenende in Düsseldorf“ |
| `karussell-2-eigenes-foto.jpg` | 4:5 | Event mit eigenem Foto (Weihnachtsmarkt Schloss Benrath) |
| `karussell-3-symbolbild.jpg` | 4:5 | Event mit KI-Symbolbild und Hinweis „Symbolbild · KI-generiert“ |
| `karussell-4-ohne-foto.jpg` | 4:5 | Event ohne Foto: Wochentag und Datum groß auf Goldton |
| `karussell-5-schluss.jpg` | 4:5 | Schlussfolie: diesdas.events, „Link in Bio“, @dies.das.duesseldorf |
| `einzeltipp.jpg` | 4:5 | Feed-Einzeltipp „Tipp der Woche“ |
| `story-1` … `story-5` | 9:16, 1080×1920 | Story „Heute in Düsseldorf“, oben und unten je etwa 250 px frei für die Instagram-Bedienelemente |

**Gestaltung:**
- Navy `#1b2540` als Grund, Gold `#c9a84c` für Datum, Kategorie und Akzente.
- Titel in DM Serif Display, Angaben in Inter.
- Wortmarke „dies.das.düsseldorf“ oben rechts.
- „Eintritt frei“ als grüne Pille wie auf der Website.

**Fragen an den Auftraggeber:**
1. Passt die Gestaltung grundsätzlich, oder soll etwas anders werden (Farben, Schriftgrößen, Anordnung)?
2. **Folie ohne Foto:** Wochentag und Datum groß auf Goldton. Oder lieber ein Muster bzw. ein großes Kategorie-Wort?
3. **Kategorie-Pille:** Die Kategorie heißt wie auf der Website. Soll sie fehlen, wenn der Titel schon alles sagt?
4. **Bild `ort-bilder/events/rennbahn-weihnacht.webp`:** Laut `scraper/tier3/kleine_weihnachtsmaerkte.py` ist es ein eigenes Foto. Es ist aber ein Plakat mit viel Schrift und wirkt KI-erzeugt, deshalb ist es in diesen Entwürfen durch Schloss Benrath ersetzt. Woher stammt es? Für Social bräuchte es sonst den Hinweis „KI-generiert“ oder eine Sperre.
5. **Symbolbild-Auswahl:** Die Motive wählt dieselbe Logik wie auf der Website (`web/lib/symbolbild.ts`). Beim Adventskonzert in der Kirche zeigt sie einen Konzertsaal. Für Social schlage ich vor: Passt das Motiv nur grob, lieber die Folie ohne Foto. Die Auswahl im Admin bleibt möglich.

Neu erzeugen (aus einem Ordner mit installiertem `web/node_modules`):

```
node docs/social-vorlagen/entwuerfe.mjs <pfad>/web/node_modules
```

## Entscheidung 30.11.2026

- **Gestaltung vorläufig freigegeben.** Der Stil ist noch „etwas zu langweilig“ und wird später überarbeitet (Plan S7, O9).
- **Nur Events mit eigenem echtem Bild ab 800 × 800 Pixel** (Plan S5). Damit gibt es die Folien `karussell-3-symbolbild`, `karussell-4-ohne-foto`, `story-3-symbolbild` und `story-4-ohne-foto` im Betrieb nicht. Sie bleiben nur als Stand der ersten Runde liegen.
- **Rennbahn-Weihnacht** ist eine eigene, nicht fotorealistische KI-Infokachel. Solche Kacheln gelten als eigene Bilder, ohne KI-Hinweis (Plan S6). Infokacheln statt Symbolbilder werden ein eigenes Projekt.
