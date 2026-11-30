// Social-Posts: Folien im Markenstil rendern (Plan docs/plan-social-2026-11-25.md, E5, Abschnitt 6; Entwürfe in
// docs/social-vorlagen/, vorläufig freigegeben S7). Satori über next/og zeichnet PNG, sharp macht JPEG daraus.
// Feed 1080 × 1350 (4:5, alle Karussell-Folien gleich), Story und Reel 1080 × 1920 (9:16, oben/unten ~250 px frei).
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { mitBildPlatz } from "../bild-proxy";
import { kategorie } from "../kategorien";
import type { FolienBild } from "./bildpruefung";

export type FolienFormat = "feed" | "story";
export const MASSE: Record<FolienFormat, { b: number; h: number }> = { feed: { b: 1080, h: 1350 }, story: { b: 1080, h: 1920 } };

export interface TitelFolie {
  art: "titel";
  kicker: string;
  titel: string;
  unter: string;
  hinweis: string;
}
export interface EventFolie {
  art: "event";
  event_id: string;
  kicker?: string | null;
  kategorie: string;
  titel: string;
  datum: string;
  uhrzeit: string | null;
  ort: string;
  warum: string | null;
  gratis: boolean;
  preis: string | null;
  bild: FolienBild;
}
export interface SchlussFolie {
  art: "schluss";
  zeile1: string;
  zeile2: string;
}
export type Folie = TitelFolie | EventFolie | SchlussFolie;

const NAVY = "#1b2540";
const GOLD = "#c9a84c";
const WEISS = "#f7f8fa";
const GRAU = "#a0aec0";
const GRATIS_BG = "#e4f4e5";
const GRATIS_FG = "#2a6b2d";
const WOCHENTAG = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];

/** „SA 5.12. · 20:00“ */
export function wannText(datum: string, uhrzeit: string | null): string {
  const [j, m, t] = datum.split("-").map(Number);
  const wt = WOCHENTAG[new Date(Date.UTC(j, m - 1, t)).getUTCDay()];
  return `${wt} ${t}.${m}.${uhrzeit ? ` · ${uhrzeit.slice(0, 5)}` : ""}`;
}

let schriften: { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" }[] | null = null;
async function schriftenLaden() {
  if (schriften) return schriften;
  const ordner = path.join(/* turbopackIgnore: true */ process.cwd(), "lib", "social", "schriften");
  const lesen = (n: string) => readFile(path.join(ordner, n));
  schriften = [
    { name: "Serif", data: await lesen("DMSerifDisplay-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Inter", data: await lesen("Inter-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Inter", data: await lesen("Inter-SemiBold.ttf"), weight: 600, style: "normal" },
    { name: "Inter", data: await lesen("Inter-Bold.ttf"), weight: 700, style: "normal" },
  ];
  return schriften;
}

const Wortmarke = ({ farbe = WEISS, gross = 30 }: { farbe?: string; gross?: number }) => (
  <div style={{ display: "flex", fontFamily: "Serif", fontSize: gross, color: farbe, letterSpacing: 0.5 }}>dies.das.düsseldorf</div>
);

const Pille = ({ text, bg, fg, gross = 26 }: { text: string; bg: string; fg: string; gross?: number }) => (
  <div style={{ display: "flex", backgroundColor: bg, color: fg, fontFamily: "Inter", fontWeight: 700, fontSize: gross, padding: "8px 20px", borderRadius: 999, letterSpacing: 1.5, textTransform: "uppercase" }}>
    {text}
  </div>
);

function titelJsx(f: TitelFolie, b: number, h: number) {
  const story = h > 1500;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: NAVY, padding: `${story ? 260 : 80}px 90px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Wortmarke farbe={GOLD} gross={34} />
        <div style={{ display: "flex", width: 120, height: 4, backgroundColor: GOLD, marginTop: 28 }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 30, letterSpacing: 6, color: GOLD, textTransform: "uppercase", marginBottom: 24 }}>{f.kicker}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 132 : 122, lineHeight: 1.02, color: WEISS }}>{f.titel}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: GRAU, marginTop: 36 }}>{f.unter}</div>
      </div>
      <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: GOLD }}>{f.hinweis}</div>
    </div>
  );
}

/** Höhe des Fotobereichs je Format (Entwurf S7) */
export function fotoHoehe(format: FolienFormat): number {
  return format === "story" ? 1060 : 690;
}

function eventJsx(f: EventFolie, b: number, h: number, bildSrc: string) {
  const story = h > 1500;
  const rand = 72;
  const fh = story ? 1060 : 690;
  const kat = kategorie(f.kategorie).name;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: NAVY }}>
      <div style={{ display: "flex", position: "relative", width: b, height: fh }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori braucht <img> */}
        <img src={bildSrc} width={b} height={fh} style={{ width: b, height: fh, objectFit: "cover" }} alt="" />
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: b, height: fh, backgroundImage: "linear-gradient(180deg, rgba(27,37,64,0.55) 0%, rgba(27,37,64,0) 28%, rgba(27,37,64,0) 70%, rgba(27,37,64,0.85) 100%)" }} />
        <div style={{ display: "flex", position: "absolute", left: rand, top: story ? 230 : 56 }}>
          <Pille text={kat} bg={GOLD} fg={NAVY} />
        </div>
        <div style={{ display: "flex", position: "absolute", right: rand, top: story ? 236 : 62 }}>
          <Wortmarke gross={28} />
        </div>
        {f.bild.nennung ? (
          <div style={{ display: "flex", position: "absolute", right: 28, bottom: 18, fontFamily: "Inter", fontSize: 20, color: "rgba(247,248,250,0.85)" }}>
            {`Foto: ${f.bild.nennung}`}
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: `${story ? 56 : 48}px ${rand}px ${story ? 250 : 56}px` }}>
        {f.kicker ? (
          <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 26, letterSpacing: 5, color: GOLD, textTransform: "uppercase", marginBottom: 14 }}>{f.kicker}</div>
        ) : null}
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 34, color: GOLD, letterSpacing: 1 }}>{wannText(f.datum, f.uhrzeit)}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: (f.titel.length > 34 ? 66 : 80) + (story ? 12 : 0), lineHeight: 1.04, color: WEISS, marginTop: 14 }}>{f.titel}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 32, color: GRAU, marginTop: 18 }}>{f.ort}</div>
        {f.warum ? <div style={{ display: "flex", fontFamily: "Inter", fontSize: 31, lineHeight: 1.35, color: WEISS, marginTop: 30 }}>{f.warum}</div> : null}
        <div style={{ display: "flex", marginTop: 26, alignItems: "center" }}>
          {f.gratis ? <Pille text="Eintritt frei" bg={GRATIS_BG} fg={GRATIS_FG} gross={24} /> : null}
          {!f.gratis && f.preis ? <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 26, color: GRAU }}>{f.preis}</div> : null}
        </div>
      </div>
    </div>
  );
}

function schlussJsx(f: SchlussFolie, b: number, h: number) {
  const story = h > 1500;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: NAVY, padding: `${story ? 260 : 80}px 80px`, justifyContent: "space-between" }}>
      <Wortmarke farbe={GOLD} gross={34} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 104 : 96, lineHeight: 1.05, color: WEISS }}>{f.zeile1}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: story ? 64 : 58, color: GOLD, marginTop: 40 }}>diesdas.events</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 34, color: GRAU, marginTop: 18 }}>{f.zeile2}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ display: "flex", width: 56, height: 4, backgroundColor: GOLD, marginRight: 18 }} />
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: WEISS }}>@dies.das.duesseldorf</div>
      </div>
    </div>
  );
}

/**
 * Bild für eine Event-Folie vorbereiten: auf den Fotobereich zuschneiden und als PNG-Data-URL einbetten
 * (Satori lädt WebP nicht zuverlässig, Plan Abschnitt 6).
 */
export async function bildFuerFolie(bytes: Uint8Array, format: FolienFormat): Promise<string> {
  const { default: sharp } = await import("sharp");
  const png = await mitBildPlatz(() =>
    sharp(bytes, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(1080, fotoHoehe(format), { fit: "cover", position: "attention" })
      .png()
      .toBuffer(),
  );
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** Eine Folie als JPEG (sRGB, 4:2:0). Event-Folien brauchen bildSrc aus bildFuerFolie. */
export async function folieRendern(f: Folie, format: FolienFormat, bildSrc: string | null = null): Promise<Buffer> {
  const { b, h } = MASSE[format];
  let element;
  if (f.art === "titel") element = titelJsx(f, b, h);
  else if (f.art === "schluss") element = schlussJsx(f, b, h);
  else {
    if (!bildSrc) throw new Error("Event-Folie ohne Bild (S5)");
    element = eventJsx(f, b, h, bildSrc);
  }
  const fonts = await schriftenLaden();
  const { default: sharp } = await import("sharp");
  // Satori/resvg und sharp brauchen viel Speicher: gemeinsame Warteschlange mit dem Bild-Proxy (Cursor-Prüfung 7)
  return mitBildPlatz(async () => {
    const antwort = new ImageResponse(element, { width: b, height: h, fonts });
    const png = Buffer.from(await antwort.arrayBuffer());
    return sharp(png).jpeg({ quality: 88, chromaSubsampling: "4:2:0" }).toColourspace("srgb").toBuffer();
  });
}
