// Sicherheitsnetz der Magazin-Aufmacher (Plan docs/plan-magazin-aufmacher-2026-12-02.md, 2.3): Ist die Schrift im
// KI-Bild nicht gelungen, liefert der Job das Motiv OHNE Schrift; hier setzt die Website Bildzeile und Unterzeile darüber
// (Satori über next/og, DM Serif + Inter wie die Social-Folien). Ausgabe wie die abgelegten Bilder: WebP 1920 × 1280.
// Schriftblock in der Mitte (mittlere 55 % der Breite), damit er auch den 1:1-Zuschnitt übersteht.
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

export const AUFMACHER_BREITE = 1920;
export const AUFMACHER_HOEHE = 1280;

const NAVY = "#1b2540";
const GOLD = "#c9a84c";
const CREME = "rgba(250, 246, 236, 0.92)";

let schriften: { name: string; data: Buffer; weight: 400 | 600; style: "normal" }[] | null = null;
async function schriftenLaden() {
  if (schriften) return schriften;
  // Dieselben Dateien wie die Social-Folien (lib/social/schriften, OFL-Lizenz liegt dort)
  const ordner = path.join(/* turbopackIgnore: true */ process.cwd(), "lib", "social", "schriften");
  const lesen = (n: string) => readFile(path.join(ordner, n));
  schriften = [
    { name: "Serif", data: await lesen("DMSerifDisplay-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Inter", data: await lesen("Inter-SemiBold.ttf"), weight: 600, style: "normal" },
  ];
  return schriften;
}

/** Schriftgröße der Bildzeile nach Länge (Probe: bis 30 Zeichen, zweizeilig ab drei Wörtern). */
export function bildzeileGroesse(bildzeile: string): number {
  const n = bildzeile.trim().length;
  return n <= 14 ? 132 : n <= 22 ? 112 : 96;
}

/** Motiv (beliebiges Format, wird auf 1920 × 1280 zugeschnitten) + Bild-/Unterzeile → WebP. */
export async function aufmacherMitSchrift(motiv: Buffer, bildzeile: string, unterzeile: string): Promise<Buffer> {
  const grund = await sharp(motiv)
    .resize(AUFMACHER_BREITE, AUFMACHER_HOEHE, { fit: "cover", position: "centre" })
    .jpeg({ quality: 88 })
    .toBuffer();
  const grundUrl = `data:image/jpeg;base64,${grund.toString("base64")}`;
  const groesse = bildzeileGroesse(bildzeile);
  const bild = new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori braucht <img> */}
        <img src={grundUrl} width={AUFMACHER_BREITE} height={AUFMACHER_HOEHE} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: "100%", height: "100%", alignItems: "flex-start", justifyContent: "center", paddingTop: 150 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              maxWidth: Math.round(AUFMACHER_BREITE * 0.55),
              padding: "44px 64px 48px",
              backgroundColor: CREME,
              borderRadius: 28,
              boxShadow: "0 12px 40px rgba(27, 37, 64, 0.25)",
            }}
          >
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: groesse, lineHeight: 1.05, color: NAVY, textAlign: "center", justifyContent: "center" }}>
              {bildzeile}
            </div>
            <div style={{ display: "flex", width: 160, height: 3, backgroundColor: GOLD, marginTop: 26, marginBottom: 22 }} />
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 40, color: NAVY, letterSpacing: 1, textAlign: "center" }}>
              {unterzeile}
            </div>
          </div>
        </div>
      </div>
    ),
    { width: AUFMACHER_BREITE, height: AUFMACHER_HOEHE, fonts: await schriftenLaden() },
  );
  const png = Buffer.from(await bild.arrayBuffer());
  return sharp(png).webp({ quality: 84 }).toBuffer();
}
