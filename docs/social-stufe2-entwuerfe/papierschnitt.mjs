// Entwürfe mit dem Papierschnitt-Motiv (Konzept Social Stufe 2, Abschnitt 4.1): Motiv unten, Fläche darüber in der
// Motivfarbe, Schrift von unserem Renderer. Aufruf: node docs/social-stufe2-entwuerfe/papierschnitt.mjs <web/node_modules>
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const WURZEL = join(HIER, "..", "..");
const MODULE = process.argv[2];
const req = createRequire(join(MODULE, "noop.js"));
const React = req("react");
const sharp = req("sharp");
const { ImageResponse } = await import(pathToFileURL(join(MODULE, "next/dist/compiled/@vercel/og/index.node.js")).href);

const S = join(WURZEL, "web", "lib", "social", "schriften");
const FONTS = [
  { name: "Serif", data: readFileSync(join(S, "DMSerifDisplay-Regular.ttf")), weight: 400, style: "normal" },
  { name: "Serif", data: readFileSync(join(S, "DMSerifDisplay-Italic.ttf")), weight: 400, style: "italic" },
  { name: "Inter", data: readFileSync(join(S, "Inter-SemiBold.ttf")), weight: 600, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-Bold.ttf")), weight: 700, style: "normal" },
];
const h = (style, ...k) => React.createElement("div", { style: { display: "flex", ...style } }, ...k.flat().filter((x) => x !== null && x !== false && x !== undefined));
const img = (src, style) => React.createElement("img", { src, style });

const MOTIV = join(HIER, "papierschnitt-duesseldorf.jpg");
const GRUND = "#222D43"; // Farbe der Motiv-Mitte (gemessen)
const GOLD = "#C9A84C", CREME = "#F5EEDB";

async function motiv(b) {
  const m = await sharp(MOTIV).metadata();
  const hh = Math.round((m.height / m.width) * b);
  const png = await sharp(MOTIV).resize(b, hh).png().toBuffer();
  return { src: `data:image/png;base64,${png.toString("base64")}`, hh };
}
async function speichern(name, el, b, hh) {
  const a = new ImageResponse(el, { width: b, height: hh, fonts: FONTS });
  const jpg = await sharp(Buffer.from(await a.arrayBuffer())).jpeg({ quality: 90 }).toBuffer();
  writeFileSync(join(HIER, name), jpg);
  console.log(name);
}
const marke = (gross = 30) => h({ fontFamily: "Serif", fontStyle: "italic", fontSize: gross, color: CREME }, "dies.das.düsseldorf");

// Feed 4:5 – Auftakt einer Monatsserie (z. B. Familien-Monat Titelfolie)
async function feed() {
  const B = 1080, H = 1350;
  const m = await motiv(B);
  return h({ width: B, height: H, backgroundColor: GRUND, flexDirection: "column", position: "relative" },
    img(m.src, { position: "absolute", left: 0, bottom: 0, width: B, height: m.hh }),
    h({ position: "absolute", left: 0, top: H - m.hh - 2, width: B, height: 160, backgroundImage: `linear-gradient(180deg, ${GRUND} 0%, rgba(34,45,67,0) 100%)` }),
    h({ position: "absolute", left: 80, right: 80, top: 90, flexDirection: "column" },
      h({ justifyContent: "space-between", alignItems: "center" },
        h({ backgroundColor: GOLD, color: GRUND, fontFamily: "Inter", fontWeight: 700, fontSize: 26, padding: "10px 22px", borderRadius: 999, letterSpacing: 1.5, textTransform: "uppercase" }, "Familien-Monat"),
        marke(30)),
      h({ fontFamily: "Serif", fontSize: 118, lineHeight: 1.0, color: CREME, marginTop: 70 }, "Dezember mit Kids"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: GOLD, marginTop: 28 }, "12 Tipps für Düsseldorf · Wischen →")));
}

// Story 9:16 – Motiv in der Mitte, Überschrift im leeren Himmel des Motivs
async function story() {
  const B = 1080, H = 1920;
  const m = await motiv(B);
  const oben = Math.round((H - m.hh) / 2) + 60;
  return h({ width: B, height: H, backgroundColor: GRUND, position: "relative" },
    img(m.src, { position: "absolute", left: 0, top: oben, width: B, height: m.hh }),
    h({ position: "absolute", left: 0, top: oben - 2, width: B, height: 120, backgroundImage: `linear-gradient(180deg, ${GRUND} 0%, rgba(34,45,67,0) 100%)` }),
    h({ position: "absolute", left: 0, top: oben + m.hh - 120, width: B, height: 122, backgroundImage: `linear-gradient(0deg, ${GRUND} 0%, rgba(34,45,67,0) 100%)` }),
    h({ position: "absolute", left: 80, right: 80, top: 190, flexDirection: "column", alignItems: "center" },
      marke(34),
      h({ fontFamily: "Serif", fontSize: 128, lineHeight: 1.0, color: CREME, marginTop: 80, textAlign: "center" }, "Dein Wochenende"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 42, color: GOLD, marginTop: 26 }, "4.–6. Dezember · 8 Tipps")),
    h({ position: "absolute", left: 0, right: 0, bottom: 300, justifyContent: "center" },
      h({ backgroundColor: GOLD, color: GRUND, fontFamily: "Inter", fontWeight: 700, fontSize: 34, padding: "16px 36px", borderRadius: 999 }, "Tippen für die Tipps →")));
}

await speichern("8-papierschnitt-feed.jpg", await feed(), 1080, 1350);
await speichern("9-papierschnitt-story.jpg", await story(), 1080, 1920);
