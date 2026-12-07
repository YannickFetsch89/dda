// Folien-Entwürfe für den Social-Plan (docs/plan-social-2026-11-25.md, Schritt 2).
// Rendert mit derselben Technik wie später die Website (Satori über next/og, dann sharp → JPEG).
// Aufruf (Module aus einem installierten web/node_modules):
//   node docs/social-vorlagen/entwuerfe.mjs <pfad-zu-web/node_modules>
// Ergebnis: JPEGs in docs/social-vorlagen/. Die Layouts werden in Schritt 4 nach web/lib/social/folien.tsx übernommen.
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

// ── Marke ────────────────────────────────────────────────────────────────────────────────────────
const NAVY = "#1b2540", NAVY_HELL = "#26325a", GOLD = "#c9a84c", GOLD_TINT = "#f5eedb", WEISS = "#f7f8fa", GRAU = "#a0aec0";
const GRATIS_BG = "#e4f4e5", GRATIS_FG = "#2a6b2d";
const S = join(WURZEL, "web", "lib", "social", "schriften");
const FONTS = [
  { name: "Serif", data: readFileSync(join(S, "DMSerifDisplay-Regular.ttf")), weight: 400, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-Regular.ttf")), weight: 400, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-SemiBold.ttf")), weight: 600, style: "normal" },
  { name: "Inter", data: readFileSync(join(S, "Inter-Bold.ttf")), weight: 700, style: "normal" },
];

const h = (style, ...kinder) => React.createElement("div", { style: { display: "flex", ...style } }, ...kinder.flat().filter((k) => k !== null && k !== false && k !== undefined));
const img = (src, style) => React.createElement("img", { src, style });

/** Bild aus web/public als PNG-Data-URL (Satori lädt WebP nicht zuverlässig – Plan Abschnitt 6). */
async function bild(pfad, breite, hoehe) {
  const png = await sharp(join(WURZEL, "web", "public", pfad)).resize(breite, hoehe, { fit: "cover", position: "centre" }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

// ── Bausteine ────────────────────────────────────────────────────────────────────────────────────
const wortmarke = (farbe = WEISS, gross = 30) =>
  h({ fontFamily: "Serif", fontSize: gross, color: farbe, letterSpacing: 0.5 }, "dies.das.düsseldorf");

const pille = (text, bg, fg, gross = 26) =>
  h({ backgroundColor: bg, color: fg, fontFamily: "Inter", fontWeight: 700, fontSize: gross, padding: "8px 20px", borderRadius: 999, letterSpacing: 1.5, textTransform: "uppercase" }, text);

/** Titelfolie (Karussell, Story). */
function titelFolie({ b, hoch, kicker, titel, unter, hinweis }) {
  const rand = hoch ? 90 : 80;
  return h({ width: b, height: hoch, flexDirection: "column", backgroundColor: NAVY, padding: `${hoch > 1500 ? 260 : rand}px ${rand}px`, justifyContent: "space-between" },
    h({ flexDirection: "column" }, wortmarke(GOLD, 34), h({ width: 120, height: 4, backgroundColor: GOLD, marginTop: 28 })),
    h({ flexDirection: "column" },
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: 30, letterSpacing: 6, color: GOLD, textTransform: "uppercase", marginBottom: 24 }, kicker),
      h({ fontFamily: "Serif", fontSize: hoch > 1500 ? 132 : 122, lineHeight: 1.02, color: WEISS }, titel),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: GRAU, marginTop: 36 }, unter)),
    h({ fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: GOLD }, hinweis));
}

/** Event-Folie. foto = { src, hinweis } oder null (reine Grafik). */
function eventFolie({ b, hoch, kicker, e, foto }) {
  const story = hoch > 1500;
  const rand = 72;
  const fotoHoehe = story ? 1060 : 690;
  const kopf = foto
    ? h({ position: "relative", width: b, height: fotoHoehe },
        img(foto.src, { width: b, height: fotoHoehe, objectFit: "cover" }),
        h({ position: "absolute", left: 0, top: 0, width: b, height: fotoHoehe, backgroundImage: "linear-gradient(180deg, rgba(27,37,64,0.55) 0%, rgba(27,37,64,0) 28%, rgba(27,37,64,0) 70%, rgba(27,37,64,0.85) 100%)" }),
        h({ position: "absolute", left: rand, top: story ? 230 : 56, alignItems: "center" }, pille(e.kategorie, GOLD, NAVY)),
        h({ position: "absolute", right: rand, top: story ? 236 : 62 }, wortmarke(WEISS, 28)),
        foto.hinweis ? h({ position: "absolute", right: 28, bottom: 18, fontFamily: "Inter", fontSize: 20, color: "rgba(247,248,250,0.85)" }, foto.hinweis) : null)
    : h({ width: b, height: fotoHoehe, backgroundColor: GOLD_TINT, flexDirection: "column", justifyContent: "space-between", padding: `${story ? 230 : 56}px ${rand}px 56px` },
        h({ justifyContent: "space-between", alignItems: "center" }, pille(e.kategorie, NAVY, GOLD), wortmarke(NAVY, 28)),
        h({ flexDirection: "column" },
          h({ fontFamily: "Serif", fontSize: story ? 150 : 132, color: NAVY, lineHeight: 1 }, e.tagLang),
          h({ fontFamily: "Inter", fontWeight: 700, fontSize: story ? 54 : 48, color: NAVY, marginTop: 18, opacity: 0.8 }, e.datumLang)));
  return h({ width: b, height: hoch, flexDirection: "column", backgroundColor: NAVY },
    kopf,
    h({ flexDirection: "column", flexGrow: 1, padding: `${story ? 56 : 48}px ${rand}px ${story ? 250 : 56}px` },
      h({ flexDirection: "column" },
        kicker ? h({ fontFamily: "Inter", fontWeight: 700, fontSize: 26, letterSpacing: 5, color: GOLD, textTransform: "uppercase", marginBottom: 14 }, kicker) : null,
        foto ? h({ fontFamily: "Inter", fontWeight: 700, fontSize: 34, color: GOLD, letterSpacing: 1 }, e.wann) : h({ fontFamily: "Inter", fontWeight: 700, fontSize: 34, color: GOLD, letterSpacing: 1 }, e.uhrzeitLang),
        h({ fontFamily: "Serif", fontSize: (e.titel.length > 34 ? 66 : 80) + (story ? 12 : 0), lineHeight: 1.04, color: WEISS, marginTop: 14 }, e.titel),
        h({ fontFamily: "Inter", fontWeight: 600, fontSize: 32, color: GRAU, marginTop: 18 }, e.ort)),
      h({ flexDirection: "column", marginTop: 30 },
        h({ fontFamily: "Inter", fontSize: 31, lineHeight: 1.35, color: WEISS, opacity: 0.92 }, e.warum),
        h({ marginTop: 26, alignItems: "center" },
          e.gratis ? pille("Eintritt frei", GRATIS_BG, GRATIS_FG, 24) : null,
          e.preis ? h({ fontFamily: "Inter", fontWeight: 600, fontSize: 26, color: GRAU }, e.preis) : null))));
}

/** Schlussfolie. */
function schlussFolie({ b, hoch, zeile1, zeile2 }) {
  const story = hoch > 1500;
  return h({ width: b, height: hoch, flexDirection: "column", backgroundColor: NAVY, padding: `${story ? 260 : 80}px 80px`, justifyContent: "space-between", alignItems: "flex-start" },
    wortmarke(GOLD, 34),
    h({ flexDirection: "column" },
      h({ fontFamily: "Serif", fontSize: story ? 104 : 96, lineHeight: 1.05, color: WEISS }, zeile1),
      h({ fontFamily: "Inter", fontWeight: 700, fontSize: story ? 64 : 58, color: GOLD, marginTop: 40 }, "diesdas.events"),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 34, color: GRAU, marginTop: 18 }, zeile2)),
    h({ alignItems: "center", gap: 18 },
      h({ width: 56, height: 4, backgroundColor: GOLD }),
      h({ fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: WEISS }, "@dies.das.duesseldorf")));
}

async function speichern(name, element, b, hoch) {
  const antwort = new ImageResponse(element, { width: b, height: hoch, fonts: FONTS });
  const png = Buffer.from(await antwort.arrayBuffer());
  const jpg = await sharp(png).jpeg({ quality: 88, chromaSubsampling: "4:2:0" }).withMetadata({ icc: "srgb" }).toBuffer();
  writeFileSync(join(HIER, name), jpg);
  console.log(`${name}  ${b}×${hoch}  ${(jpg.length / 1024).toFixed(0)} KB`);
}

// ── Echte Events vom Wochenende 4.–6.12.2026 (Daten aus Supabase, 30.11.2026) ──────────────────────
// „warum“: Beispieltexte, wie sie die KI aus den Feldern schreiben soll (nur Fakten aus den Daten).
const EV = {
  benrath: { kategorie: "Weihnachtsmarkt", wann: "SA 5.12. · 11–21 UHR", titel: "Weihnachtsmarkt Schloss Benrath", ort: "Schloss Benrath, Benrath", warum: "Weihnachtsmarkt vor der Kulisse von Schloss Benrath, freitags bis sonntags geöffnet.", gratis: true },
  advent: { kategorie: "Musik", wann: "FR 4.12. · 20:00", titel: "Musik im Advent – „Ave maris stella“", ort: "Neanderkirche, Altstadt", warum: "Adventsmusik in der Neanderkirche mitten in der Altstadt.", gratis: true },
  deg: { kategorie: "Sport", wann: "FR 4.12. · 19:30", titel: "Düsseldorfer EG – Eisbären Regensburg", ort: "PSD Bank Dome", warum: "Heimspiel der DEG im Dome.", preis: "Tickets beim Veranstalter", tagLang: "Freitag", datumLang: "4. Dezember", uhrzeitLang: "19:30 UHR" },
  alsmann: { kategorie: "Musik", wann: "SA 5.12. · 20:00", titel: "Götz Alsmann – …bei Nacht", ort: "Savoy Theater", warum: "Götz Alsmann mit seinem Programm „…bei Nacht“ im Savoy.", preis: "ab 24,40 €" },
};

const F = { b: 1080, hoch: 1350 };
const ST = { b: 1080, hoch: 1920 };
const foto = { src: await bild("ort-bilder/weihnachtsmaerkte/schloss-benrath.webp", 1080, 1060), hinweis: null };
const fotoFeed = { src: await bild("ort-bilder/weihnachtsmaerkte/schloss-benrath.webp", 1080, 690), hinweis: null };
const symbolKlassik = (hh) => bild("fallback/candlelight-klassik-1.webp", 1080, hh);
const symbolTheater = (hh) => bild("fallback/theater-2.webp", 1080, hh);
const KI = "Symbolbild · KI-generiert";

// Karussell „Wochenende in Düsseldorf“ (4:5)
await speichern("karussell-1-titel.jpg", titelFolie({ ...F, kicker: "Wochenende", titel: "Wochenende in Düsseldorf", unter: "4.–6. Dezember · 8 Tipps", hinweis: "Wischen →" }), F.b, F.hoch);
await speichern("karussell-2-eigenes-foto.jpg", eventFolie({ ...F, e: EV.benrath, foto: fotoFeed }), F.b, F.hoch);
await speichern("karussell-3-symbolbild.jpg", eventFolie({ ...F, e: EV.advent, foto: { src: await symbolKlassik(690), hinweis: KI } }), F.b, F.hoch);
await speichern("karussell-4-ohne-foto.jpg", eventFolie({ ...F, e: EV.deg, foto: null }), F.b, F.hoch);
await speichern("karussell-5-schluss.jpg", schlussFolie({ ...F, zeile1: "Alle Tipps fürs Wochenende", zeile2: "Link in Bio" }), F.b, F.hoch);

// Feed-Einzeltipp (4:5)
await speichern("einzeltipp.jpg", eventFolie({ ...F, kicker: "Tipp der Woche", e: EV.alsmann, foto: { src: await symbolTheater(690), hinweis: KI } }), F.b, F.hoch);

// Story „Heute in Düsseldorf“ (9:16) – oben und unten je ~250 px frei für die Instagram-Bedienelemente
await speichern("story-1-titel.jpg", titelFolie({ ...ST, kicker: "Heute", titel: "Heute in Düsseldorf", unter: "Samstag, 5. Dezember", hinweis: "Tippen für den nächsten Tipp →" }), ST.b, ST.hoch);
await speichern("story-2-eigenes-foto.jpg", eventFolie({ ...ST, e: EV.benrath, foto }), ST.b, ST.hoch);
await speichern("story-3-symbolbild.jpg", eventFolie({ ...ST, e: EV.alsmann, foto: { src: await symbolTheater(1060), hinweis: KI } }), ST.b, ST.hoch);
await speichern("story-4-ohne-foto.jpg", eventFolie({ ...ST, e: EV.deg, foto: null }), ST.b, ST.hoch);
await speichern("story-5-schluss.jpg", schlussFolie({ ...ST, zeile1: "Alle Tipps für heute", zeile2: "Link in Bio · @dies.das.duesseldorf" }), ST.b, ST.hoch);
