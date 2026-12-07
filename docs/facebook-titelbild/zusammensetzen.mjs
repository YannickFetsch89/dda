// Legt das saubere Logo auf ein Hintergrundbild (z. B. aus Gemini) und schneidet auf 1920×1080 zu.
// Aufruf: node zusammensetzen.mjs <web/node_modules> <hintergrund.jpg|png> <ausgabe.jpg> [hell|dunkel|auf-gold] [breite=820] [mitte-y=470]
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const [, , module, quelle, ziel, variante = "hell", breiteText = "820", mitteText = "470"] = process.argv;
const sharp = createRequire(join(module, "noop.js"))("sharp");
const breite = Number(breiteText), mitteY = Number(mitteText);
const logo = await sharp(join(HIER, `logo-${variante}.png`)).resize({ width: breite }).toBuffer();
const { height: lh } = await sharp(logo).metadata();
await sharp(quelle)
  .resize(1920, 1080, { fit: "cover", position: "centre" })
  .composite([{ input: logo, left: Math.round(960 - breite / 2), top: Math.round(mitteY - lh / 2) }])
  .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
  .toFile(ziel);
console.log(ziel);
