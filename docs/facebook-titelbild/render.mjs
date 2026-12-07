// Rendert titelbild-*.svg zu JPEG (1920×1080) und logo-*.svg zu transparenten PNGs (2000×1000).
// Aufruf: node render.mjs <pfad-zu-web/node_modules>
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(join(process.argv[2], "noop.js"))("sharp");

for (const datei of readdirSync(HIER).filter((d) => /^titelbild-\d\.svg$/.test(d))) {
  const ziel = join(HIER, datei.replace(".svg", ".jpg"));
  await sharp(readFileSync(join(HIER, datei)), { density: 72 }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toFile(ziel);
  console.log(ziel);
}
for (const datei of readdirSync(HIER).filter((d) => /^logo-[a-z-]+\.svg$/.test(d))) {
  const ziel = join(HIER, datei.replace(".svg", ".png"));
  await sharp(readFileSync(join(HIER, datei)), { density: 72 }).trim().png().toFile(ziel);
  console.log(ziel);
}
