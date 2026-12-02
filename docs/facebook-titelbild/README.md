# Facebook-Titelbild – 5 Vorschläge (02.12.2026)

1920 × 1080 (16:9), im CI: Navy `#1B2540`, Gold `#C9A84C`, Creme `#F5EEDB`, volle Wortmarke wie
`web/public/logo/logo-wortmarke-*.svg` (DM Serif Display Italic als Pfade gesetzt). Stadt-Elemente selbst als SVG
gezeichnet (keine Fotos, keine KI): Gehry-Bauten im Medienhafen, Rheinturm mit Lichtzeitpegel, St. Lambertus mit
gedrehtem Turmhelm, Schlossturm, Riesenrad, Schrägseilbrücke, Rhein; in Vorschlag 4 zusätzlich Altbier, Ausflugsschiff
und Radschläger.

| Datei | Idee |
|---|---|
| `titelbild-1.jpg` | Nacht am Rhein: Navy, goldene Strichzeichnung, Sterne, Logo hell |
| `titelbild-2.jpg` | Creme-Linien: hell, Navy-Strich, Gold-Akzente, Logo dunkel |
| `titelbild-3.jpg` | Gold-Fläche: Navy-Silhouette, Rhein als Navy-Band, Logo auf Gold |
| `titelbild-4.jpg` | Kritzel-Icons: Navy, verstreute Zeichnungen in Gold und Weiß rund ums Logo |
| `titelbild-5.jpg` | Rheinpanorama: Abendhimmel, Silhouette mit Spiegelung, Logo im Kasten |

Facebook zeigt am Desktop nur ein Band in der Mitte (etwa 1920 × 730), mobil das ganze Bild mit dem Profilbild unten
links. Logo und Hauptmotive liegen deshalb in der Mitte; unten links bleibt Platz.

Neu erzeugen: `python titelbilder.py <DM-Serif-Display-Italic.woff2>` und `node render.mjs <web/node_modules>`
(die Kursive liegt nach `next build` unter `web/.next/static/media/`).

## Logo sauber gesetzt (02.12.2026)

Die Punkte stehen jetzt genau mittig zwischen den Buchstabenkanten (in den Logo-SVGs unter `web/public/logo/` liegen
sie fest und berühren mit DM Serif Italic das „s“). Transparente PNGs zum Auflegen: `logo-hell.png`, `logo-dunkel.png`,
`logo-auf-gold.png`. Gemini-Prompts für ein aufwendigeres Motiv: `gemini-prompt.md`, Zusammensetzen mit
`zusammensetzen.mjs`.
