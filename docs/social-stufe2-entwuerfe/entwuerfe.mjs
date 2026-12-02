// Entwürfe für Social Stufe 2 (docs/konzept-social-stufe2-2026-12-02.md): neue Layouts und Farbwelten je Serie.
// Gleiche Technik wie die Folien der Website (Satori über next/og, dann sharp → JPEG). Nur eigene Bilder aus
// web/public/ort-bilder (Rechte beim Auftraggeber). Zahlen und Texte sind Beispiele, keine Live-Daten.
// Aufruf: node docs/social-stufe2-entwuerfe/entwuerfe.mjs <pfad-zu-web/node_modules>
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
  { name: "Inter", data: readFileSync(join(S, "Inter-Regular.ttf")), weight: 400, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-SemiBold.ttf")), weight: 600, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-Bold.ttf")), weight: 700, style: "normal" },
];
const h = (style, ...kinder) => React.createElement("div", { style: { display: "flex", ...style } }, ...kinder.flat().filter((k) => k !== null && k !== false && k !== undefined));
const img = (src, style) => React.createElement("img", { src, style });

async function bild(pfad, b, hh, position = "centre") {
  const png = await sharp(join(WURZEL, "web", "public", pfad)).resize(b, hh, { fit: "cover", position }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}
async function speichern(name, element, b, hh) {
  const antwort = new ImageResponse(element, { width: b, height: hh, fonts: FONTS });
  const jpg = await sharp(Buffer.from(await antwort.arrayBuffer())).jpeg({ quality: 88, chromaSubsampling: "4:2:0" }).toBuffer();
  writeFileSync(join(HIER, name), jpg);
  console.log(`${name}  ${b}×${hh}  ${(jpg.length / 1024).toFixed(0)} KB`);
}

// Farbwelten je Serie (Vorschlag) – Marke bleibt über Wortmarke und Schrift erkennbar, nicht über eine Fläche
const WELT = {
  geheimtipp: { bg: "#14110f", akzent: "#ffcf4a", text: "#fff8ec" },
  gratis: { bg: "#0f3d2e", akzent: "#c8f169", text: "#f4fbe9" },
  lastminute: { bg: "#ff5a36", akzent: "#1b1b1b", text: "#1b1b1b" },
  budget: { bg: "#f3ece1", akzent: "#d6336c", text: "#1f1a17" },
  zahlen: { bg: "#1b2540", akzent: "#c9a84c", text: "#f7f8fa" },
  stadtteil: { bg: "#2b2d6e", akzent: "#7ee0d2", text: "#f5f6ff" },
};
const marke = (farbe, gross = 28) => h({ fontFamily: "Serif", fontSize: gross, color: farbe }, "dies.das.düsseldorf");
const pille = (text, bg, fg, gross = 26) =>
  h({ backgroundColor: bg, color: fg, fontFamily: "Inter", fontWeight: 700, fontSize: gross, padding: "10px 22px", borderRadius: 999, letterSpacing: 1.5, textTransform: "uppercase" }, text);

const F = { b: 1080, hh: 1350 };
const ST = { b: 1080, hh: 1920 };

// 1 · Hook-Vollbild (Geheimtipp): ganzes Foto, große Frage, Ort-Pin
async function hookVollbild() {
  const w = WELT.geheimtipp;
  const foto = await bild("ort-bilder/weihnachtsmaerkte/areal-boehler.webp", F.b, F.hh);
  return h({ width: F.b, height: F.hh, position: "relative", backgroundColor: w.bg },
    img(foto, { position: "absolute", top: 0, left: 0, width: F.b, height: F.hh }),
    h({ position: "absolute", top: 0, left: 0, width: F.b, height: F.hh, backgroundImage: "linear-gradient(180deg, rgba(20,17,15,0.15) 0%, rgba(20,17,15,0.05) 35%, rgba(20,17,15,0.92) 78%)" }),
    h({ position: "absolute", top: 60, left: 70, right: 70, justifyContent: "space-between", alignItems: "center" }, pille("Geheimtipp", w.akzent, w.bg), marke(w.text, 30)),
    h({ position: "absolute", left: 70, right: 70, bottom: 80, flexDirection: "column" },
      h({ fontFamily: "Serif", fontSize: 104, lineHeight: 1.0, color: w.text }, "Weihnachtsmarkt zwischen alten Industriehallen?"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 36, color: w.akzent, marginTop: 30 }, "📍 Areal Böhler, Heerdt · mit Bühnenprogramm"),
      h({ fontFamily: "Inter", fontSize: 30, color: w.text, marginTop: 14, opacity: 0.85 }, "Wischen für alle Infos →")));
}

// 2 · Collage (Gratis-Wochenende): drei Fotos, farbiges Band
async function collage() {
  const w = WELT.gratis;
  const [a, b, c] = await Promise.all([
    bild("ort-bilder/weihnachtsmaerkte/schloss-benrath.webp", 640, 860),
    bild("ort-bilder/weihnachtsmaerkte/kiez-advent.webp", 430, 425),
    bild("ort-bilder/weihnachtsmaerkte/gerresheim.webp", 430, 425),
  ]);
  return h({ width: F.b, height: F.hh, flexDirection: "column", backgroundColor: w.bg },
    h({ height: 860, gap: 10, padding: 10 },
      img(a, { width: 640, height: 840, borderRadius: 18 }),
      h({ flexDirection: "column", gap: 10 }, img(b, { width: 410, height: 415, borderRadius: 18 }), img(c, { width: 410, height: 415, borderRadius: 18 }))),
    h({ flexDirection: "column", padding: "30px 70px 60px", flexGrow: 1, justifyContent: "space-between" },
      h({ alignItems: "center", justifyContent: "space-between" }, pille("0 € Eintritt", w.akzent, w.bg), marke(w.text)),
      h({ fontFamily: "Serif", fontSize: 112, lineHeight: 1.0, color: w.text }, "Gratis-Wochenende"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 36, color: w.akzent }, "5 Weihnachtsmärkte ohne Eintritt · 4.–6.12.")));
}

// 3 · Typo-Plakat (Last Minute): kein Foto, große Schrift, knallige Farbe
function typoPlakat() {
  const w = WELT.lastminute;
  return h({ width: F.b, height: F.hh, flexDirection: "column", backgroundColor: w.bg, padding: "80px 80px", justifyContent: "space-between" },
    h({ justifyContent: "space-between", alignItems: "center" }, pille("Last Minute", w.text, w.bg), marke(w.text, 30)),
    h({ flexDirection: "column" },
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 150, lineHeight: 0.95, color: w.text, letterSpacing: -4 }, "HEUTE"),
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 150, lineHeight: 0.95, color: w.text, letterSpacing: -4 }, "ABEND"),
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 150, lineHeight: 0.95, color: "#fff4ef", letterSpacing: -4 }, "NOCH"),
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 150, lineHeight: 0.95, color: "#fff4ef", letterSpacing: -4 }, "WAS VOR?")),
    h({ justifyContent: "space-between", alignItems: "flex-end" },
      h({ fontFamily: "Serif", fontSize: 54, color: w.text, maxWidth: 640, lineHeight: 1.05 }, "4 Tipps, die um 20 Uhr noch klappen"),
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 90, color: "#fff4ef" }, "→")));
}

// 4 · Liste (unter 10 €): nummeriert, runde Vorschaubilder
async function liste() {
  const w = WELT.budget;
  const punkte = [
    { n: "1", titel: "Märchen-Markt", ort: "Altstadt", preis: "gratis", foto: await bild("ort-bilder/weihnachtsmaerkte/maerchen-markt.webp", 220, 220) },
    { n: "2", titel: "Advent am Konvent", ort: "Carlstadt", preis: "gratis", foto: await bild("ort-bilder/weihnachtsmaerkte/advent-am-konvent.webp", 220, 220) },
    { n: "3", titel: "Weihnachtsdörfchen", ort: "Benrath", preis: "gratis", foto: await bild("ort-bilder/weihnachtsmaerkte/benrather-weihnachtsdoerfchen.webp", 220, 220) },
  ];
  return h({ width: F.b, height: F.hh, flexDirection: "column", backgroundColor: w.bg, padding: "80px 70px", justifyContent: "space-between" },
    h({ justifyContent: "space-between", alignItems: "center" }, pille("Unter 10 €", w.akzent, "#ffffff"), marke(w.text)),
    h({ fontFamily: "Serif", fontSize: 96, lineHeight: 1.0, color: w.text }, "3 Dinge fürs Wochenende, die nichts kosten"),
    h({ flexDirection: "column", gap: 26 },
      ...punkte.map((p) => h({ alignItems: "center", gap: 30 },
        h({ fontFamily: "Serif", fontSize: 120, color: w.akzent, width: 80 }, p.n),
        img(p.foto, { width: 170, height: 170, borderRadius: 999 }),
        h({ flexDirection: "column" },
          h({ fontFamily: "Inter", fontWeight: 700, fontSize: 44, color: w.text }, p.titel),
          h({ fontFamily: "Inter", fontSize: 32, color: "#6b5f57", marginTop: 6 }, `${p.ort} · ${p.preis}`))))));
}

// 5 · Zahl (Wochenende in Zahlen): eine große Zahl, kleine Balken
function zahl() {
  const w = WELT.zahlen;
  const balken = [["Weihnachtsmärkte", 31], ["Konzerte", 58], ["Theater & Bühne", 44], ["Partys", 37], ["Familie", 29]];
  const max = 58;
  return h({ width: F.b, height: F.hh, flexDirection: "column", backgroundColor: w.bg, padding: "80px 80px", justifyContent: "space-between" },
    h({ justifyContent: "space-between", alignItems: "center" }, pille("Wochenende in Zahlen", w.akzent, w.bg, 24), marke(w.text)),
    h({ flexDirection: "column" },
      h({ fontFamily: "Serif", fontSize: 330, lineHeight: 0.9, color: w.akzent }, "247"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 48, color: w.text, marginTop: 10 }, "Events in Düsseldorf von Fr bis So")),
    h({ flexDirection: "column", gap: 18 },
      ...balken.map(([name, n]) => h({ alignItems: "center", gap: 20 },
        h({ fontFamily: "Inter", fontSize: 30, color: w.text, width: 300 }, name),
        h({ height: 26, width: Math.round((n / max) * 520), backgroundColor: w.akzent, borderRadius: 6 }),
        h({ fontFamily: "Inter", fontWeight: 700, fontSize: 30, color: w.text }, String(n))))));
}

// 6 · Story Stadtteil-Abend (9:16): Foto oben, Ablauf als Zeitleiste
async function stadtteilStory() {
  const w = WELT.stadtteil;
  const foto = await bild("ort-bilder/weihnachtsmaerkte/nordstrasse.webp", ST.b, 900);
  const schritte = [["18:00", "Bummeln auf der Nordstraße"], ["19:30", "Abendessen im Viertel"], ["21:00", "Konzert um die Ecke"]];
  return h({ width: ST.b, height: ST.hh, flexDirection: "column", backgroundColor: w.bg },
    h({ height: 900, position: "relative" }, img(foto, { width: ST.b, height: 900 }),
      h({ position: "absolute", top: 250, left: 70 }, pille("Ein Abend in Pempelfort", w.akzent, w.bg, 28))),
    h({ flexDirection: "column", padding: "60px 70px 260px", flexGrow: 1, justifyContent: "space-between" },
      h({ fontFamily: "Serif", fontSize: 92, lineHeight: 1.0, color: w.text }, "So wird dein Freitag rund"),
      h({ flexDirection: "column", gap: 34 },
        ...schritte.map(([zeit, text]) => h({ alignItems: "center", gap: 28 },
          h({ fontFamily: "Inter", fontWeight: 700, fontSize: 40, color: w.akzent, width: 150 }, zeit),
          h({ width: 18, height: 18, borderRadius: 999, backgroundColor: w.akzent }),
          h({ fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: w.text }, text)))),
      marke(w.text, 32)));
}

await speichern("1-hook-vollbild-geheimtipp.jpg", await hookVollbild(), F.b, F.hh);
await speichern("2-collage-gratis.jpg", await collage(), F.b, F.hh);
await speichern("3-typo-plakat-lastminute.jpg", typoPlakat(), F.b, F.hh);
await speichern("4-liste-unter-10-euro.jpg", await liste(), F.b, F.hh);
await speichern("5-zahl-wochenende.jpg", zahl(), F.b, F.hh);
await speichern("6-story-stadtteil-abend.jpg", await stadtteilStory(), ST.b, ST.hh);
