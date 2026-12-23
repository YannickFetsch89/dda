// Social-Posts: Folien im Markenstil rendern (Plan docs/plan-social-2026-11-25.md, E5, Abschnitt 6; Entwürfe in
// docs/social-vorlagen/, vorläufig freigegeben S7). Satori über next/og zeichnet PNG, sharp macht JPEG daraus.
// Feed 1080 × 1350 (4:5, alle Karussell-Folien gleich), Story und Reel 1080 × 1920 (9:16, oben/unten ~250 px frei).
//
// Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, F1, F1a, F8a, F32, F34): neue Folienarten collage (L2), liste (L4),
// zeitleiste (L6), plakat (L3), zahl (L5), papier (Papierschnitt-Titel); event-Folie mit layout vollbild (L1) oder
// standard und eigenem Feld aufhaenger. Farbwelt je Serie (Tabelle WELT), Entwürfe in docs/social-stufe2-entwuerfe/.
// Bilder: bildBedarf(folie) sagt, welche Bilder in welcher Größe gebraucht werden; der Aufrufer holt sie nacheinander
// und schneidet sie mit bildZuschneiden zu (je Bild ein eigener mitBildPlatz-Aufruf, F10).
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { mitBildPlatz } from "../bild-proxy";
import { kategorie } from "../kategorien";
import type { Ausschnitt } from "./ausschnitt";
import type { FolienBild } from "./bildpruefung";

export type FolienFormat = "feed" | "story";
export const MASSE: Record<FolienFormat, { b: number; h: number }> = { feed: { b: 1080, h: 1350 }, story: { b: 1080, h: 1920 } };

// ── Folienarten ───────────────────────────────────────────────────────────────────────────────────────

/** Stand-Daten eines Events, die die Vorab-Prüfung vergleicht (F1a) */
export interface EventStandFelder {
  event_id: string;
  datum: string;
  uhrzeit: string | null;
  ort: string;
  /** Nur gesetzt, wenn wahr: „ganztägig“ statt Uhrzeit (Plan Ausstellungen 4.7) */
  ganztaegig?: boolean;
}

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
  /** Nur gesetzt, wenn wahr: „ganztägig“ statt Uhrzeit (Plan Ausstellungen 4.7) */
  ganztaegig?: boolean;
  ort: string;
  warum: string | null;
  gratis: boolean;
  preis: string | null;
  bild: FolienBild;
  /** L1 Hook-Vollbild oder Standard (Foto oben, Daten unten); fehlt = standard */
  layout?: "vollbild" | "standard";
  /** Aufhänger von Claude (F8a); `titel` bleibt immer der Event-Titel */
  aufhaenger?: string | null;
}
export interface SchlussFolie {
  art: "schluss";
  zeile1: string;
  zeile2: string;
}
/** L2 Collage: Bilder sind eine Teilmenge der Event-Folien des Posts (F14) */
export interface CollageFolie {
  art: "collage";
  pille: string;
  titel: string;
  unter: string;
  bilder: (EventStandFelder & { bild: FolienBild })[];
}
/** L4 Liste: Titel fest, Aufhänger in `unter` (F34) */
export interface ListeFolie {
  art: "liste";
  titel: string;
  unter: string | null;
  punkte: (EventStandFelder & { titel: string; preis: string | null; gratis: boolean; bild: FolienBild })[];
}
/** L6 Zeitleiste: Kopfbild ist eines der Schritt-Events (F1a) */
export interface ZeitleisteFolie {
  art: "zeitleiste";
  titel: string;
  ort_name: string;
  kopf_event_id: string;
  bild: FolienBild;
  schritte: (EventStandFelder & { text: string })[];
}
/** L3 Typo-Plakat: reine Grafik */
export interface PlakatFolie {
  art: "plakat";
  pille: string;
  zeilen: string[];
  unter: string | null;
  /** Ab dieser Zeile (ab 0 gezählt) in der hellen Farbe; ohne Angabe die zweite Hälfte (Last Minute: 2, Auftraggeber 10.12.2026) */
  hell_ab?: number;
}
/** L5 Zahl: Zahlen aus der Datenbank, Beispiele nur für Vorab-Prüfung und /links (F1, F27) */
export interface ZahlFolie {
  art: "zahl";
  zahl: number;
  unter: string;
  balken: { kategorie: string; anzahl: number }[];
  beispiele: (EventStandFelder & { titel: string })[];
}
/** Papierschnitt-Titel (Konzept 4.1): eigenes Motiv, keine Event-Bilder */
export interface PapierFolie {
  art: "papier";
  kicker: string;
  titel: string;
  unter: string;
  hinweis?: string | null;
}
export type Folie = TitelFolie | EventFolie | SchlussFolie | CollageFolie | ListeFolie | ZeitleisteFolie | PlakatFolie | ZahlFolie | PapierFolie;
export type FolienArt = Folie["art"];

// ── Farbwelten je Serie (F32: jede Serie eigene Farbwelt, auch klassisch und magazin) ─────────────────

export type Serie = "klassisch" | "geheimtipp" | "gratis" | "lastminute" | "unter10" | "stadtteil" | "zahlen" | "magazin";
export const SERIEN: readonly Serie[] = ["klassisch", "geheimtipp", "gratis", "lastminute", "unter10", "stadtteil", "zahlen", "magazin"];

export interface Welt {
  /** Fläche */
  bg: string;
  /** Akzent (Pillen, Datum, Linien) */
  akzent: string;
  /** Schrift auf der Fläche */
  text: string;
  /** Nebenschrift */
  gedaempft: string;
  /** Schrift auf Akzent-Pillen */
  aufAkzent: string;
  /** Hervorhebung im Plakat */
  hervor: string;
}

const NAVY = "#1b2540";
const GOLD = "#c9a84c";
const WEISS = "#f7f8fa";
const GRAU = "#a0aec0";
const GRATIS_BG = "#e4f4e5";
const GRATIS_FG = "#2a6b2d";

export const WELT: Record<Serie, Welt> = {
  klassisch: { bg: NAVY, akzent: GOLD, text: WEISS, gedaempft: GRAU, aufAkzent: NAVY, hervor: GOLD },
  magazin: { bg: "#f5eedb", akzent: "#b3452c", text: NAVY, gedaempft: "#6b6255", aufAkzent: "#fff8ec", hervor: "#b3452c" },
  geheimtipp: { bg: "#14110f", akzent: "#ffcf4a", text: "#fff8ec", gedaempft: "#c9bfae", aufAkzent: "#14110f", hervor: "#ffcf4a" },
  gratis: { bg: "#0f3d2e", akzent: "#c8f169", text: "#f4fbe9", gedaempft: "#a9c9b5", aufAkzent: "#0f3d2e", hervor: "#c8f169" },
  lastminute: { bg: "#ff5a36", akzent: "#1b1b1b", text: "#1b1b1b", gedaempft: "#4a1d12", aufAkzent: "#ff5a36", hervor: "#fff4ef" },
  unter10: { bg: "#f3ece1", akzent: "#d6336c", text: "#1f1a17", gedaempft: "#6b5f57", aufAkzent: "#ffffff", hervor: "#d6336c" },
  zahlen: { bg: "#3a1d5c", akzent: "#ffb547", text: "#fbf6ff", gedaempft: "#c7b6dd", aufAkzent: "#3a1d5c", hervor: "#ffb547" },
  stadtteil: { bg: "#2b2d6e", akzent: "#7ee0d2", text: "#f5f6ff", gedaempft: "#b7b9e6", aufAkzent: "#2b2d6e", hervor: "#7ee0d2" },
};

export function welt(serie: string | null | undefined): Welt {
  return WELT[(SERIEN as readonly string[]).includes(serie ?? "") ? (serie as Serie) : "klassisch"];
}

// Papierschnitt (Konzept 4.1): eigene Farben, unabhängig von der Serie
const PAPIER_GRUND = "#222d43";
const PAPIER_CREME = "#f5eedb";
export const PAPIER_MOTIV = "social/papierschnitt-duesseldorf.jpg";

// ── Hilfen ────────────────────────────────────────────────────────────────────────────────────────────

const WOCHENTAG = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];

/** „SA 5.12. · 20:00“ */
export function wannText(datum: string, uhrzeit: string | null, ganztaegig = false): string {
  const [j, m, t] = datum.split("-").map(Number);
  const wt = WOCHENTAG[new Date(Date.UTC(j, m - 1, t)).getUTCDay()];
  // Ohne Uhrzeit, aber ganztägig (Ausstellung): dasselbe Wort wie auf der Website (Plan Ausstellungen 4.7)
  return `${wt} ${t}.${m}.${uhrzeit ? ` · ${uhrzeit.slice(0, 5)}` : ganztaegig ? " · ganztägig" : ""}`;
}

/** "#1b2540" → "rgba(27,37,64,a)" */
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Text auf höchstens n Zeichen kürzen (am Wortende, mit „…“) */
function kurz(text: string, n: number): string {
  const t = text.trim();
  if (t.length <= n) return t;
  const schnitt = t.slice(0, n - 1);
  const leer = schnitt.lastIndexOf(" ");
  return `${(leer > n * 0.6 ? schnitt.slice(0, leer) : schnitt).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Schriftgröße nach Textlänge: ab `ab` Zeichen linear kleiner bis `min` */
function groesse(text: string, max: number, min: number, ab: number, bis: number): number {
  const n = text.length;
  if (n <= ab) return max;
  if (n >= bis) return min;
  return Math.round(max - ((n - ab) / (bis - ab)) * (max - min));
}

type Schrift = { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" | "italic" };
let schriften: Schrift[] | null = null;
async function schriftenLaden(): Promise<Schrift[]> {
  if (schriften) return schriften;
  const ordner = path.join(/* turbopackIgnore: true */ process.cwd(), "lib", "social", "schriften");
  const lesen = (n: string) => readFile(path.join(ordner, n));
  schriften = [
    { name: "Serif", data: await lesen("DMSerifDisplay-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Serif", data: await lesen("DMSerifDisplay-Italic.ttf"), weight: 400, style: "italic" },
    { name: "Inter", data: await lesen("Inter-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Inter", data: await lesen("Inter-SemiBold.ttf"), weight: 600, style: "normal" },
    { name: "Inter", data: await lesen("Inter-Bold.ttf"), weight: 700, style: "normal" },
  ];
  return schriften;
}

const Wortmarke = ({ farbe = WEISS, gross = 30, kursiv = false }: { farbe?: string; gross?: number; kursiv?: boolean }) => (
  <div style={{ display: "flex", fontFamily: "Serif", fontStyle: kursiv ? "italic" : "normal", fontSize: gross, color: farbe, letterSpacing: 0.5 }}>dies.das.düsseldorf</div>
);

const Pille = ({ text, bg, fg, gross = 26 }: { text: string; bg: string; fg: string; gross?: number }) => (
  <div style={{ display: "flex", backgroundColor: bg, color: fg, fontFamily: "Inter", fontWeight: 700, fontSize: gross, padding: "8px 20px", borderRadius: 999, letterSpacing: 1.5, textTransform: "uppercase" }}>
    {text}
  </div>
);

// eslint-disable-next-line @next/next/no-img-element -- Satori braucht <img>
const Bild = ({ src, b, h, rund = 0 }: { src: string; b: number; h: number; rund?: number }) => <img src={src} width={b} height={h} style={{ width: b, height: h, objectFit: "cover", borderRadius: rund }} alt="" />;

/** Fotonachweis (nur fremde Bilder haben eine Nennung, S8) */
function nennungen(bilder: FolienBild[]): string | null {
  const n = [...new Set(bilder.map((b) => b.nennung).filter((x): x is string => !!x))];
  return n.length ? `${n.length > 1 ? "Fotos" : "Foto"}: ${n.join(", ")}` : null;
}

// ── Bildbedarf ────────────────────────────────────────────────────────────────────────────────────────

/** Höhe des Fotobereichs der Standard-Event-Folie je Format (Entwurf S7) */
export function fotoHoehe(format: FolienFormat): number {
  return format === "story" ? 1060 : 690;
}

/** Höhe des Collage-Bereichs */
function collageHoehe(format: FolienFormat): number {
  return format === "story" ? 1160 : 860;
}
function collageMasse(anzahl: number, format: FolienFormat): { b: number; h: number }[] {
  const a = collageHoehe(format);
  if (anzahl <= 2) return [{ b: 525, h: a - 20 }, { b: 525, h: a - 20 }];
  return [{ b: 640, h: a - 20 }, { b: 410, h: Math.floor((a - 30) / 2) }, { b: 410, h: Math.floor((a - 30) / 2) }];
}
/** Durchmesser der runden Vorschaubilder der Liste nach Anzahl der Punkte */
function listeBildMass(anzahl: number, format: FolienFormat): number {
  const basis = anzahl <= 3 ? 170 : anzahl === 4 ? 140 : 116;
  return format === "story" ? basis + 20 : basis;
}
function zeitleisteKopfHoehe(format: FolienFormat): number {
  return format === "story" ? 900 : 560;
}

export interface BildBedarf {
  /** Schlüssel in der Bilder-Tabelle von folieRendern */
  schluessel: string;
  /** Gespeicherte bild_url bzw. eigener Pfad (wird neu geholt und geprüft) */
  original: string;
  b: number;
  h: number;
  /** Bildausschnitt (Plan Folienkorrektur 2.1); fehlt = auto */
  ausschnitt?: Ausschnitt;
}

/** Welche Bilder eine Folie in welcher Größe braucht (leer bei reinen Grafiken) */
export function bildBedarf(f: Folie, format: FolienFormat): BildBedarf[] {
  const { b, h } = MASSE[format];
  switch (f.art) {
    case "event":
      return [{ schluessel: "haupt", original: f.bild.original, b, h: f.layout === "vollbild" ? h : fotoHoehe(format), ausschnitt: f.bild.ausschnitt }];
    case "collage": {
      const masse = collageMasse(f.bilder.length, format);
      return f.bilder.slice(0, masse.length).map((x, i) => ({ schluessel: `b${i}`, original: x.bild.original, ...masse[i], ausschnitt: x.bild.ausschnitt }));
    }
    case "liste": {
      const d = listeBildMass(f.punkte.length, format);
      return f.punkte.slice(0, 5).map((p, i) => ({ schluessel: `p${i}`, original: p.bild.original, b: d, h: d }));
    }
    case "zeitleiste":
      return [{ schluessel: "kopf", original: f.bild.original, b, h: zeitleisteKopfHoehe(format), ausschnitt: f.bild.ausschnitt }];
    default:
      return [];
  }
}

/** sharp-Position je Ausschnitt (Plan Folienkorrektur 2.1); „ganz“ hat einen eigenen Weg */
const POSITION: Record<Exclude<Ausschnitt, "ganz">, string> = {
  auto: "attention",
  oben: "top",
  mitte: "centre",
  unten: "bottom",
  links: "left",
  rechts: "right",
};

/**
 * Bild auf b × h zuschneiden und als PNG-Data-URL einbetten (Satori lädt WebP nicht zuverlässig, Plan Abschnitt 6).
 * ausschnitt (Plan Folienkorrektur 2.1): auto wie bisher („attention“), oben/Mitte/unten/links/rechts als feste Lage,
 * ganz = ganzes Foto mittig, dahinter dasselbe Foto verkleinert, weichgezeichnet und abgedunkelt als Füllung.
 */
export async function bildZuschneiden(bytes: Uint8Array, b: number, h: number, ausschnitt: Ausschnitt = "auto"): Promise<string> {
  const { default: sharp } = await import("sharp");
  const quelle = () => sharp(bytes, { limitInputPixels: 60_000_000 }).rotate();
  const png = await mitBildPlatz(async () => {
    if (ausschnitt !== "ganz") return quelle().resize(b, h, { fit: "cover", position: POSITION[ausschnitt] ?? "attention" }).png().toBuffer();
    // Füllung: klein rechnen, weichzeichnen, wieder groß – günstiger als ein großer Weichzeichner
    const klein = await quelle().resize(Math.max(8, Math.round(b / 12)), Math.max(8, Math.round(h / 12)), { fit: "cover" }).blur(2).png().toBuffer();
    const hinten = await sharp(klein).resize(b, h, { kernel: "cubic" }).modulate({ brightness: 0.65 }).png().toBuffer();
    const vorne = await quelle().resize(b, h, { fit: "inside" }).png().toBuffer();
    return sharp(hinten).composite([{ input: vorne, gravity: "centre" }]).png().toBuffer();
  });
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** Bild für eine Standard-Event-Folie (Stufe 1) */
export async function bildFuerFolie(bytes: Uint8Array, format: FolienFormat): Promise<string> {
  return bildZuschneiden(bytes, 1080, fotoHoehe(format));
}

let papierMotiv: { src: string; h: number } | null = null;
async function papierMotivLaden(): Promise<{ src: string; h: number }> {
  if (papierMotiv) return papierMotiv;
  const { default: sharp } = await import("sharp");
  const datei = path.join(/* turbopackIgnore: true */ process.cwd(), "public", ...PAPIER_MOTIV.split("/"));
  const bytes = await readFile(datei);
  const { png, h } = await mitBildPlatz(async () => {
    const m = await sharp(bytes).metadata();
    const hoehe = Math.round(((m.height ?? 768) / (m.width ?? 1376)) * 1080);
    return { png: await sharp(bytes).resize(1080, hoehe).png().toBuffer(), h: hoehe };
  });
  papierMotiv = { src: `data:image/png;base64,${png.toString("base64")}`, h };
  return papierMotiv;
}

// ── Layouts ───────────────────────────────────────────────────────────────────────────────────────────

function titelJsx(f: TitelFolie, b: number, h: number, w: Welt) {
  const story = h > 1500;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg, padding: `${story ? 260 : 80}px 90px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Wortmarke farbe={w.akzent} gross={34} />
        <div style={{ display: "flex", width: 120, height: 4, backgroundColor: w.akzent, marginTop: 28 }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 30, letterSpacing: 6, color: w.akzent, textTransform: "uppercase", marginBottom: 24 }}>{f.kicker}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, story ? 132 : 122, 92, 22, 60), lineHeight: 1.02, color: w.text }}>{f.titel}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: w.gedaempft, marginTop: 36 }}>{f.unter}</div>
      </div>
      <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: w.akzent }}>{f.hinweis}</div>
    </div>
  );
}

function eventJsx(f: EventFolie, b: number, h: number, bildSrc: string, w: Welt) {
  const story = h > 1500;
  const rand = 72;
  const fh = story ? 1060 : 690;
  const kat = kategorie(f.kategorie).name;
  const oben = f.aufhaenger || f.kicker;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg }}>
      <div style={{ display: "flex", position: "relative", width: b, height: fh }}>
        <Bild src={bildSrc} b={b} h={fh} />
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: b, height: fh, backgroundImage: `linear-gradient(180deg, ${rgba(w.bg, 0.55)} 0%, ${rgba(w.bg, 0)} 28%, ${rgba(w.bg, 0)} 70%, ${rgba(w.bg, 0.85)} 100%)` }} />
        <div style={{ display: "flex", position: "absolute", left: rand, top: story ? 230 : 56 }}>
          <Pille text={kat} bg={w.akzent} fg={w.aufAkzent} />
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
        {oben ? (
          f.aufhaenger ? (
            <div style={{ display: "flex", fontFamily: "Serif", fontStyle: "italic", fontSize: 40, lineHeight: 1.1, color: w.akzent, marginBottom: 14 }}>{kurz(f.aufhaenger, 70)}</div>
          ) : (
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 26, letterSpacing: 5, color: w.akzent, textTransform: "uppercase", marginBottom: 14 }}>{oben}</div>
          )
        ) : null}
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 34, color: w.akzent, letterSpacing: 1 }}>{wannText(f.datum, f.uhrzeit, f.ganztaegig)}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: (f.titel.length > 34 ? 66 : 80) + (story ? 12 : 0), lineHeight: 1.04, color: w.text, marginTop: 14 }}>{kurz(f.titel, 80)}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 32, color: w.gedaempft, marginTop: 18 }}>{f.ort}</div>
        {f.warum ? <div style={{ display: "flex", fontFamily: "Inter", fontSize: 31, lineHeight: 1.35, color: w.text, marginTop: 30 }}>{f.warum}</div> : null}
        <div style={{ display: "flex", marginTop: 26, alignItems: "center" }}>
          {f.gratis ? <Pille text="Eintritt frei" bg={GRATIS_BG} fg={GRATIS_FG} gross={24} /> : null}
          {!f.gratis && f.preis ? <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 26, color: w.gedaempft }}>{f.preis}</div> : null}
        </div>
      </div>
    </div>
  );
}

/** L1 Hook-Vollbild: ganzes Foto, Aufhänger groß, Event-Titel klein darunter (F8a) */
function eventVollbildJsx(f: EventFolie, b: number, h: number, bildSrc: string, w: Welt) {
  const story = h > 1500;
  const gross = f.aufhaenger || f.titel;
  return (
    <div style={{ display: "flex", width: b, height: h, position: "relative", backgroundColor: w.bg }}>
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
        <Bild src={bildSrc} b={b} h={h} />
      </div>
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: b, height: h, backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.25) 52%, rgba(0,0,0,0.9) 82%)" }} />
      <div style={{ display: "flex", position: "absolute", top: story ? 240 : 60, left: 70, right: 70, justifyContent: "space-between", alignItems: "center" }}>
        <Pille text={f.kicker || kategorie(f.kategorie).name} bg={w.akzent} fg={w.aufAkzent} />
        <Wortmarke farbe={WEISS} gross={30} />
      </div>
      <div style={{ display: "flex", position: "absolute", left: 70, right: 70, bottom: story ? 280 : 76, flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(gross, story ? 112 : 104, 74, 30, 70), lineHeight: 1.0, color: WEISS }}>{kurz(gross, 80)}</div>
        {f.aufhaenger ? <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 38, lineHeight: 1.15, color: WEISS, marginTop: 30 }}>{kurz(f.titel, 70)}</div> : null}
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 34, color: w.akzent, marginTop: f.aufhaenger ? 12 : 28 }}>{`${wannText(f.datum, f.uhrzeit, f.ganztaegig)} · ${kurz(f.ort, 40)}`}</div>
        <div style={{ display: "flex", marginTop: 18, alignItems: "center", justifyContent: "space-between" }}>
          {f.gratis ? <Pille text="Eintritt frei" bg={GRATIS_BG} fg={GRATIS_FG} gross={24} /> : <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 28, color: "rgba(247,248,250,0.85)" }}>{f.preis ? kurz(f.preis, 40) : ""}</div>}
          {f.bild.nennung ? <div style={{ display: "flex", fontFamily: "Inter", fontSize: 20, color: "rgba(247,248,250,0.8)" }}>{`Foto: ${f.bild.nennung}`}</div> : null}
        </div>
      </div>
    </div>
  );
}

function schlussJsx(f: SchlussFolie, b: number, h: number, w: Welt) {
  const story = h > 1500;
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg, padding: `${story ? 260 : 80}px 80px`, justifyContent: "space-between" }}>
      <Wortmarke farbe={w.akzent} gross={34} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 104 : 96, lineHeight: 1.05, color: w.text }}>{f.zeile1}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: story ? 64 : 58, color: w.akzent, marginTop: 40 }}>diesdas.events</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 34, color: w.gedaempft, marginTop: 18 }}>{f.zeile2}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ display: "flex", width: 56, height: 4, backgroundColor: w.akzent, marginRight: 18 }} />
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 30, color: w.text }}>@dies.das.duesseldorf</div>
      </div>
    </div>
  );
}

/** L2 Collage: zwei oder drei Fotos, darunter Titel auf farbiger Fläche */
function collageJsx(f: CollageFolie, b: number, h: number, bilder: Record<string, string>, w: Welt, format: FolienFormat) {
  const story = format === "story";
  const masse = collageMasse(f.bilder.length, format);
  const src = masse.map((_, i) => bilder[`b${i}`]);
  const nachweis = nennungen(f.bilder.slice(0, masse.length).map((x) => x.bild));
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg }}>
      <div style={{ display: "flex", height: collageHoehe(format), padding: 10, marginTop: story ? 200 : 0 }}>
        {masse.length === 2 ? (
          <div style={{ display: "flex", gap: 10 }}>
            <Bild src={src[0]} b={masse[0].b} h={masse[0].h} rund={18} />
            <Bild src={src[1]} b={masse[1].b} h={masse[1].h} rund={18} />
          </div>
        ) : (
          <div style={{ display: "flex", gap: 10 }}>
            <Bild src={src[0]} b={masse[0].b} h={masse[0].h} rund={18} />
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Bild src={src[1]} b={masse[1].b} h={masse[1].h} rund={18} />
              <Bild src={src[2]} b={masse[2].b} h={masse[2].h} rund={18} />
            </div>
          </div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: `24px 70px ${story ? 250 : 48}px`, flexGrow: 1, justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Pille text={f.pille} bg={w.akzent} fg={w.aufAkzent} />
          <Wortmarke farbe={w.text} gross={28} />
        </div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, 112, 78, 18, 44), lineHeight: 1.0, color: w.text }}>{kurz(f.titel, 60)}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 34, color: w.akzent }}>{kurz(f.unter, 52)}</div>
          {nachweis ? <div style={{ display: "flex", fontFamily: "Inter", fontSize: 18, color: w.gedaempft, maxWidth: 360, textAlign: "right" }}>{kurz(nachweis, 80)}</div> : null}
        </div>
      </div>
    </div>
  );
}

/** L4 Liste: fester Titel, Aufhänger als Unterzeile (F34), nummerierte Punkte mit runden Bildern */
function listeJsx(f: ListeFolie, b: number, h: number, bilder: Record<string, string>, w: Welt, format: FolienFormat) {
  const story = format === "story";
  const punkte = f.punkte.slice(0, 5);
  const d = listeBildMass(punkte.length, format);
  const zeile = punkte.length <= 3 ? 44 : punkte.length === 4 ? 38 : 34;
  const nachweis = nennungen(punkte.map((p) => p.bild));
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg, padding: `${story ? 250 : 72}px 70px ${story ? 250 : 60}px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Wortmarke farbe={w.text} gross={28} />
        </div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, 120, 88, 12, 30), lineHeight: 1.0, color: w.text, marginTop: 24 }}>{f.titel}</div>
        {f.unter ? <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 38, lineHeight: 1.2, color: w.akzent, marginTop: 18 }}>{kurz(f.unter, 70)}</div> : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: story ? 34 : 22 }}>
        {punkte.map((p, i) => (
          <div key={p.event_id} style={{ display: "flex", alignItems: "center", gap: 26 }}>
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: d * 0.62, color: w.akzent, width: 70 }}>{String(i + 1)}</div>
            <Bild src={bilder[`p${i}`]} b={d} h={d} rund={999} />
            <div style={{ display: "flex", flexDirection: "column", flexShrink: 1, maxWidth: 1080 - 140 - 70 - d - 52 }}>
              <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: zeile, lineHeight: 1.1, color: w.text }}>{kurz(p.titel, 42)}</div>
              <div style={{ display: "flex", fontFamily: "Inter", fontSize: zeile * 0.72, color: w.gedaempft, marginTop: 6 }}>
                {`${wannText(p.datum, p.uhrzeit, p.ganztaegig)} · ${kurz(p.ort, 26)} · ${p.gratis ? "gratis" : kurz(p.preis ?? "", 18)}`}
              </div>
            </div>
          </div>
        ))}
      </div>
      {nachweis ? <div style={{ display: "flex", fontFamily: "Inter", fontSize: 18, color: w.gedaempft }}>{kurz(nachweis, 110)}</div> : <div style={{ display: "flex" }} />}
    </div>
  );
}

/** L6 Zeitleiste: Kopfbild, Titel, Ablauf des Abends */
function zeitleisteJsx(f: ZeitleisteFolie, b: number, h: number, bilder: Record<string, string>, w: Welt, format: FolienFormat) {
  const story = format === "story";
  const kh = zeitleisteKopfHoehe(format);
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg }}>
      <div style={{ display: "flex", position: "relative", width: b, height: kh }}>
        <Bild src={bilder.kopf} b={b} h={kh} />
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: b, height: kh, backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 35%)" }} />
        <div style={{ display: "flex", position: "absolute", top: story ? 250 : 56, left: 70 }}>
          <Pille text={`Ein Abend in ${f.ort_name}`} bg={w.akzent} fg={w.aufAkzent} gross={28} />
        </div>
        {f.bild.nennung ? <div style={{ display: "flex", position: "absolute", right: 28, bottom: 16, fontFamily: "Inter", fontSize: 20, color: "rgba(247,248,250,0.85)" }}>{`Foto: ${f.bild.nennung}`}</div> : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: `${story ? 60 : 44}px 70px ${story ? 260 : 56}px`, flexGrow: 1, justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, story ? 92 : 80, 62, 20, 50), lineHeight: 1.0, color: w.text }}>{kurz(f.titel, 60)}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: story ? 34 : 22 }}>
          {f.schritte.slice(0, 4).map((s) => (
            <div key={s.event_id} style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: story ? 40 : 36, color: w.akzent, width: 130 }}>{(s.uhrzeit ?? "").slice(0, 5)}</div>
              <div style={{ display: "flex", width: 18, height: 18, borderRadius: 999, backgroundColor: w.akzent }} />
              <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: story ? 38 : 34, lineHeight: 1.15, color: w.text, maxWidth: 740 }}>{kurz(s.text, 48)}</div>
            </div>
          ))}
        </div>
        <Wortmarke farbe={w.text} gross={30} />
      </div>
    </div>
  );
}

/** L3 Typo-Plakat: keine Fotos, große Schrift (Story-Titel „Heute in Düsseldorf“, Last Minute, Ersatz für R6) */
function plakatJsx(f: PlakatFolie, b: number, h: number, w: Welt) {
  const story = h > 1500;
  const zeilen = f.zeilen.slice(0, 5).map((z) => z.toUpperCase());
  const laengste = Math.max(1, ...zeilen.map((z) => z.length));
  const gross = Math.min(story ? 170 : 150, Math.floor((b - 160) / (laengste * 0.66)), Math.floor((story ? 900 : 760) / (zeilen.length * 0.98)));
  const haelfte = typeof f.hell_ab === "number" && f.hell_ab >= 0 ? f.hell_ab : Math.ceil(zeilen.length / 2);
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg, padding: `${story ? 250 : 80}px 80px ${story ? 260 : 80}px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Pille text={f.pille} bg={w.akzent} fg={w.aufAkzent} />
        <Wortmarke farbe={w.text} gross={30} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {zeilen.map((z, i) => (
          <div key={i} style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: gross, lineHeight: 0.95, color: i < haelfte ? w.text : w.hervor, letterSpacing: -3 }}>{z}</div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 54, color: w.text, maxWidth: 700, lineHeight: 1.05 }}>{f.unter ? kurz(f.unter, 60) : ""}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 90, color: w.hervor }}>→</div>
      </div>
    </div>
  );
}

/** L5 Zahl: eine große Zahl, Balken je Kategorie (Zahlen aus der Datenbank, F27) */
function zahlJsx(f: ZahlFolie, b: number, h: number, w: Welt) {
  const story = h > 1500;
  const balken = [...f.balken].sort((a, c) => c.anzahl - a.anzahl).slice(0, 5);
  const max = Math.max(1, ...balken.map((x) => x.anzahl));
  const zahlText = f.zahl.toLocaleString("de-DE");
  return (
    <div style={{ display: "flex", width: b, height: h, flexDirection: "column", backgroundColor: w.bg, padding: `${story ? 250 : 80}px 80px ${story ? 260 : 80}px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Pille text="Wochenende in Zahlen" bg={w.akzent} fg={w.aufAkzent} gross={24} />
        <Wortmarke farbe={w.text} gross={28} />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: zahlText.length > 3 ? 260 : 330, lineHeight: 0.9, color: w.akzent }}>{zahlText}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 46, lineHeight: 1.15, color: w.text, marginTop: 14 }}>{kurz(f.unter, 60)}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {balken.map((x) => (
          <div key={x.kategorie} style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ display: "flex", fontFamily: "Inter", fontSize: 30, color: w.text, width: 300 }}>{kategorie(x.kategorie).name}</div>
            <div style={{ display: "flex", height: 26, width: Math.max(8, Math.round((x.anzahl / max) * 520)), backgroundColor: w.akzent, borderRadius: 6 }} />
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 30, color: w.text }}>{String(x.anzahl)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Papierschnitt-Titel (Konzept 4.1): Motiv als Band in voller Breite, Schrift darüber */
function papierJsx(f: PapierFolie, b: number, h: number, m: { src: string; h: number }) {
  const story = h > 1500;
  if (!story) {
    return (
      <div style={{ display: "flex", width: b, height: h, backgroundColor: PAPIER_GRUND, flexDirection: "column", position: "relative" }}>
        <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0 }}>
          <Bild src={m.src} b={b} h={m.h} />
        </div>
        <div style={{ display: "flex", position: "absolute", left: 0, top: h - m.h - 2, width: b, height: 160, backgroundImage: `linear-gradient(180deg, ${PAPIER_GRUND} 0%, rgba(34,45,67,0) 100%)` }} />
        <div style={{ display: "flex", position: "absolute", left: 80, right: 80, top: 90, flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Pille text={f.kicker} bg={GOLD} fg={PAPIER_GRUND} />
            <Wortmarke farbe={PAPIER_CREME} gross={30} kursiv />
          </div>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, 118, 84, 18, 44), lineHeight: 1.0, color: PAPIER_CREME, marginTop: 70 }}>{kurz(f.titel, 60)}</div>
          <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: GOLD, marginTop: 28 }}>{kurz(f.unter, 52)}</div>
        </div>
      </div>
    );
  }
  const oben = Math.round((h - m.h) / 2) + 60;
  return (
    <div style={{ display: "flex", width: b, height: h, backgroundColor: PAPIER_GRUND, position: "relative" }}>
      <div style={{ display: "flex", position: "absolute", left: 0, top: oben }}>
        <Bild src={m.src} b={b} h={m.h} />
      </div>
      <div style={{ display: "flex", position: "absolute", left: 0, top: oben - 2, width: b, height: 120, backgroundImage: `linear-gradient(180deg, ${PAPIER_GRUND} 0%, rgba(34,45,67,0) 100%)` }} />
      <div style={{ display: "flex", position: "absolute", left: 0, top: oben + m.h - 120, width: b, height: 122, backgroundImage: `linear-gradient(0deg, ${PAPIER_GRUND} 0%, rgba(34,45,67,0) 100%)` }} />
      <div style={{ display: "flex", position: "absolute", left: 80, right: 80, top: 190, flexDirection: "column", alignItems: "center" }}>
        <Wortmarke farbe={PAPIER_CREME} gross={34} kursiv />
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 700, fontSize: 28, letterSpacing: 5, color: GOLD, textTransform: "uppercase", marginTop: 60 }}>{f.kicker}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse(f.titel, 128, 90, 16, 40), lineHeight: 1.0, color: PAPIER_CREME, marginTop: 24, textAlign: "center", justifyContent: "center" }}>{kurz(f.titel, 50)}</div>
        <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 42, color: GOLD, marginTop: 26, textAlign: "center", justifyContent: "center" }}>{kurz(f.unter, 44)}</div>
      </div>
      {f.hinweis ? (
        <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: 300, justifyContent: "center" }}>
          <div style={{ display: "flex", backgroundColor: GOLD, color: PAPIER_GRUND, fontFamily: "Inter", fontWeight: 700, fontSize: 34, padding: "16px 36px", borderRadius: 999 }}>{f.hinweis}</div>
        </div>
      ) : null}
    </div>
  );
}

// ── Rendern ───────────────────────────────────────────────────────────────────────────────────────────

export interface RenderOptionen {
  /** Serie des Posts (bestimmt die Farbwelt, F32); fehlt = klassisch */
  serie?: string | null;
}

/**
 * Eine Folie als JPEG (sRGB, 4:2:0). `bilder` enthält die zugeschnittenen Bilder aus bildBedarf (Schlüssel →
 * Data-URL); ein einzelner String gilt als „haupt“ (Event-Folie, Stufe 1).
 */
export async function folieRendern(
  f: Folie,
  format: FolienFormat,
  bilder: string | null | Record<string, string> = null,
  optionen: RenderOptionen = {},
): Promise<Buffer> {
  const { b, h } = MASSE[format];
  const tabelle: Record<string, string> = typeof bilder === "string" ? { haupt: bilder } : (bilder ?? {});
  for (const bedarf of bildBedarf(f, format)) {
    if (!tabelle[bedarf.schluessel]) throw new Error(f.art === "event" ? "Event-Folie ohne Bild (S5)" : `Folie ohne Bild (S5): ${f.art}/${bedarf.schluessel}`);
  }
  const w = welt(optionen.serie);
  let element;
  switch (f.art) {
    case "titel":
      element = titelJsx(f, b, h, w);
      break;
    case "schluss":
      element = schlussJsx(f, b, h, w);
      break;
    case "event":
      element = f.layout === "vollbild" ? eventVollbildJsx(f, b, h, tabelle.haupt, w) : eventJsx(f, b, h, tabelle.haupt, w);
      break;
    case "collage":
      if (f.bilder.length < 2) throw new Error("Collage mit weniger als 2 Bildern (F12)");
      element = collageJsx(f, b, h, tabelle, w, format);
      break;
    case "liste":
      if (!f.punkte.length) throw new Error("Liste ohne Punkte");
      element = listeJsx(f, b, h, tabelle, w, format);
      break;
    case "zeitleiste":
      element = zeitleisteJsx(f, b, h, tabelle, w, format);
      break;
    case "plakat":
      element = plakatJsx(f, b, h, w);
      break;
    case "zahl":
      element = zahlJsx(f, b, h, w);
      break;
    case "papier":
      element = papierJsx(f, b, h, await papierMotivLaden());
      break;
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
