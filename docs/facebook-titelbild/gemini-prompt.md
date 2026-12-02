# Gemini-Prompts für das Facebook-Titelbild (02.12.2026)

**Vorgehen:** Gemini erzeugt nur das **Motiv ohne Schrift** (Bildmodelle verschreiben sich bei Logos und Umlauten).
Das saubere Logo legen wir danach darüber:

```
node docs/facebook-titelbild/zusammensetzen.mjs <web/node_modules> <gemini-bild.png> titelbild-gemini.jpg hell 820 470
```

(`hell` = weiße Schrift für dunkle Bilder, `dunkel` = Navy für helle Bilder, `auf-gold` für Gold.) Alternativ
`logo-hell.png` / `logo-dunkel.png` (transparent) in Canva o. Ä. auflegen.

Die Prompts sind auf Englisch, weil die Bildmodelle damit am zuverlässigsten arbeiten. Jeweils als eine Nachricht an
Gemini schicken; wenn Gemini das Format nicht trifft, nachschieben: „Make it 16:9 landscape, 1920×1080.“

---

## Prompt A – Abendpanorama, malerisch (Empfehlung)

```
Create a wide 16:9 landscape illustration (1920x1080) of the Düsseldorf skyline along the river Rhine at blue hour, as a premium editorial illustration with painterly gouache texture, soft paper grain and subtle depth of field. Color palette strictly limited to deep navy blue (#1B2540), warm gold (#C9A84C) and cream (#F5EEDB), with glowing warm window lights and golden reflections on the water.

Landmarks, drawn accurately and recognizably, spread across the left and right thirds of the image:
- left: the Rheinturm, a slender concrete TV tower with a disc-shaped observation level and a vertical column of small round lights along the shaft (the "light clock"); next to it the three curved Gehry buildings of the Neuer Zollhof in the media harbour – one white, one red-brick, one silver metal – with wavy facades and grid windows
- right: the cable-stayed Rheinkniebrücke bridge with fan-shaped cables, the old town with the twisted spire of St. Lambertus church and the round Schlossturm tower at Burgplatz, a small Ferris wheel with warm lights
- foreground: the Rhine with gentle waves, a few people as small silhouettes on the riverside promenade

Keep the CENTER of the image (about 50% of the width, the middle 60% of the height) calm and uncluttered: only sky and soft clouds, slightly darker, so a logo can be placed there later.

No text, no letters, no logos, no signs, no watermarks. No close-up faces. Cinematic, elegant, warm, inviting – like a high-end city poster.
```

## Prompt B – Papierschnitt-Diorama mit Tiefe

```
Create a 16:9 landscape image (1920x1080): a layered paper-cut diorama of Düsseldorf, Germany, with 5 to 7 depth layers, soft shadows between the paper layers and tiny warm string lights. Palette: deep navy (#1B2540), gold foil accents (#C9A84C), cream paper (#F5EEDB).

Include, recognizable but stylized: the Rheinturm TV tower with its vertical row of lights, the three curved Gehry buildings at the media harbour (white, brick red, silver), the cable-stayed Rheinkniebrücke bridge, the twisted spire of St. Lambertus, the Schlossturm, a Ferris wheel, the Rhine as wavy paper layers with a small river cruise ship, and a tiny cartwheeling child figure (the Düsseldorf "Radschläger") on the promenade.

Place the landmarks along the left and right edges and the bottom; keep a large calm area in the center (night sky with a few gold stars) free for a logo. No text, no letters, no logos, no watermarks. Crafted, premium, magical, festive but not Christmas-specific.
```

## Prompt C – Modernes Plakat (Risograph / Gold)

```
Create a bold, modern 16:9 poster illustration (1920x1080) of Düsseldorf in a risograph print style with grain, overlapping flat color shapes and slightly offset printing, plus metallic gold accents. Palette only: navy (#1B2540), gold (#C9A84C), cream (#F5EEDB), a touch of soft coral for warmth.

Composition: a dynamic skyline band across the lower third – Rheinturm TV tower (with its vertical row of lights), the curved Gehry buildings at the media harbour, the cable-stayed Rheinkniebrücke, the twisted St. Lambertus spire, the Schlossturm, a Ferris wheel – above a stylized Rhine with rhythmic wave lines. Small playful details: a glass of Altbier, a cartwheeling kid (Radschläger), confetti, music notes, a disco light, to show "events, culture and nightlife".

Leave the upper-center area calm (flat cream or navy) for a logo. No text, no letters, no logos, no watermarks. Energetic, graphic, contemporary, high-end.
```

---

**Hinweise**
- Gemini-Bilder tragen ein unsichtbares Wasserzeichen (SynthID). Für ein Titelbild im Illustrationsstil brauchen wir
  keinen eigenen KI-Hinweis (nicht fotorealistisch, S6 im Social-Plan); Meta kann trotzdem „KI-Info“ anzeigen.
- Prüfe die Wahrzeichen auf grobe Fehler (z. B. falsche Turmform) – die Modelle erfinden gern Details. Notfalls
  nachschieben: „Make the Rheinturm more accurate: slim round concrete shaft, one disc-shaped observation level near
  the top, thin antenna, vertical column of round lights on the shaft.“
- Facebook zeigt am Desktop nur das mittlere Band (etwa 1920 × 730), mobil das ganze Bild mit dem Profilbild unten
  links – wichtige Motive also nicht ganz oben/unten und nicht unten links.
