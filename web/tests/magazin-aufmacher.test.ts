// Magazin-Aufmacher aus dem privaten Bucket (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 3):
// Pfade, nur eingetragene Varianten, Sicherheitsnetz mit Schrift (echtes Satori + sharp), Lesefehler nicht cachen.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const ID = "9a0d7dfc-a326-4901-ac63-aab64c124e6a";
const motiv = readFileSync(join(__dirname, "..", "public", "ort-bilder", "weihnachtsmaerkte", "schloss-benrath.webp"));
let zeile: { aufmacher: unknown } | null = null;
let dbFehler: string | null = null;
let speicherFehler: string | null = null;
const geladen: string[] = [];

vi.mock("@/lib/supabase-server", () => ({
  dienstClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => (dbFehler ? { data: null, error: { message: dbFehler } } : { data: zeile, error: null }) }),
      }),
    }),
    storage: {
      from: () => ({
        download: async (datei: string) => {
          geladen.push(datei);
          if (speicherFehler) return { data: null, error: { message: speicherFehler } };
          return { data: new Blob([new Uint8Array(motiv)]), error: null };
        },
      }),
    },
  }),
}));

import { aufmacherMitSchrift, bildzeileGroesse } from "@/lib/magazin-aufmacher-schrift";
import { BildLesefehler, bucketBildBase64, bucketPfadTeilen } from "@/lib/magazin-bild-speicher";
import { heroErlaubt, zuschnittPruefen } from "@/lib/magazin-bilder";

const pfad = (v: string) => `/magazin-bilder/${ID}/${v}.webp`;

beforeEach(() => {
  zeile = null;
  dbFehler = null;
  speicherFehler = null;
  geladen.length = 0;
});

describe("Pfade", () => {
  it("Bucket-Pfad nur mit UUID und WebP", () => {
    expect(bucketPfadTeilen(pfad("ki-20261207154728-49b5"))).toEqual({ beitragId: ID, datei: "ki-20261207154728-49b5.webp" });
    expect(bucketPfadTeilen(`/magazin-bilder/familie/ki-1.webp`)).toBeNull();
    expect(bucketPfadTeilen(`/magazin-bilder/${ID}/ki-1.png`)).toBeNull();
    expect(bucketPfadTeilen(`/magazin-bilder/${ID}/../x.webp`)).toBeNull();
    expect(bucketPfadTeilen(`/magazin-bilder/${ID.toUpperCase()}/ki-1.webp`)).toBeNull();
  });

  it("hero_bild und Zuschnitt-Route akzeptieren Bucket-Bilder", () => {
    expect(heroErlaubt(pfad("ki-20261207154728-49b5"))).toBe(true);
    expect(zuschnittPruefen(["1x1", "magazin-bilder", ID, "ki-20261207154728-49b5.webp"])).toEqual({
      zuschnitt: "1x1",
      relativ: `magazin-bilder/${ID}/ki-20261207154728-49b5.webp`,
    });
  });

  it("Schriftgröße nach Länge", () => {
    expect(bildzeileGroesse("Clubnächte")).toBe(132);
    expect(bildzeileGroesse("Kaffeeviertel Flingern")).toBe(112);
    expect(bildzeileGroesse("Die schönsten Weihnachtsmärkte")).toBe(96);
  });
});

describe("Sicherheitsnetz-Schrift im Zuschnitt", () => {
  it("32-Zeichen-Bildzeile bleibt im 16:9- und 1:1-Fenster (Rand unberührt)", async () => {
    const grund = await sharp({ create: { width: 1920, height: 1280, channels: 3, background: { r: 200, g: 30, b: 30 } } }).png().toBuffer();
    const bild = await aufmacherMitSchrift(grund, "Die schönsten Weihnachtsmärkte!!", "Düsseldorf · Advent · Familie · Ok");
    const { data, info } = await sharp(bild).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const anders = (x: number, y: number) => {
      const i = (y * info.width + x) * 3;
      return Math.abs(data[i] - 200) + Math.abs(data[i + 1] - 30) + Math.abs(data[i + 2] - 30) > 24;
    };
    // 16:9 schneidet oben und unten je 100 px ab, 1:1 links und rechts je 320 px – dort darf nichts vom Kasten liegen
    const streifen: [number, number, number, number][] = [[0, 0, 1920, 100], [0, 1180, 1920, 1280], [0, 0, 320, 1280], [1600, 0, 1920, 1280]];
    for (const [x0, y0, x1, y1] of streifen) {
      let treffer = 0;
      for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) if (anders(x, y)) treffer++;
      expect(treffer, `Streifen ${x0},${y0}–${x1},${y1}`).toBe(0);
    }
    // und der Kasten ist wirklich da
    expect(anders(960, 300)).toBe(true);
  }, 20_000);
});

describe("Bucket-Bilder", () => {
  it("nicht eingetragene Variante → null (404), ohne Bucket-Zugriff", async () => {
    zeile = { aufmacher: { varianten: [{ id: "ki-a", art: "ki", pfad: pfad("ki-a"), text_im_bild: true }] } };
    expect(await bucketBildBase64(pfad("ki-b"))).toBeNull();
    zeile = null;
    expect(await bucketBildBase64(pfad("ki-a"))).toBeNull();
    expect(geladen).toEqual([]);
  });

  it("Variante mit Schrift im Bild: Datei unverändert", async () => {
    zeile = { aufmacher: { varianten: [{ id: "ki-a", art: "ki", pfad: pfad("ki-a"), text_im_bild: true }] } };
    const b64 = await bucketBildBase64(pfad("ki-a"));
    expect(Buffer.from(b64!, "base64").equals(motiv)).toBe(true);
    expect(geladen).toEqual([`${ID}/ki-a.webp`]);
  });

  it("Sicherheitsnetz: Motiv ohne Schrift bekommt Bild-/Unterzeile (1920 × 1280 WebP)", async () => {
    zeile = {
      aufmacher: {
        bildzeile: "Düsseldorf mit Kindern",
        unterzeile: "Musical · Kinderkino · Rodelbahn",
        varianten: [{ id: "ki-a", art: "ki", pfad: pfad("ki-a"), text_im_bild: false }],
      },
    };
    const daten = Buffer.from((await bucketBildBase64(pfad("ki-a")))!, "base64");
    const meta = await sharp(daten).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 1920, 1280]);
    expect(daten.equals(motiv)).toBe(false);
  }, 20_000);

  it("eigene Schrift auf vorhandenem Motiv: andere Variante, gleiche Datei", async () => {
    zeile = {
      aufmacher: {
        varianten: [{ id: "ki-b", art: "ki", pfad: pfad("ki-b"), datei: `${ID}/ki-a.webp`, text_im_bild: false, bildzeile: "Neu", unterzeile: "Text" }],
      },
    };
    expect(await bucketBildBase64(pfad("ki-b"))).not.toBeNull();
    expect(geladen).toEqual([`${ID}/ki-a.webp`]);
  }, 20_000);

  it("Lesefehler werfen (nicht gecacht), auch eine fehlende Datei einer eingetragenen Variante", async () => {
    zeile = { aufmacher: { varianten: [{ id: "ki-a", art: "ki", pfad: pfad("ki-a"), text_im_bild: true }] } };
    dbFehler = "timeout";
    await expect(bucketBildBase64(pfad("ki-a"))).rejects.toBeInstanceOf(BildLesefehler);
    dbFehler = null;
    speicherFehler = "fetch failed";
    await expect(bucketBildBase64(pfad("ki-a"))).rejects.toBeInstanceOf(BildLesefehler);
    speicherFehler = "Object not found";
    await expect(bucketBildBase64(pfad("ki-a"))).rejects.toBeInstanceOf(BildLesefehler);
  });

  it("geteiltes Motiv nur aus demselben Beitrag", async () => {
    const fremd = "11111111-2222-4333-8444-555555555555";
    zeile = { aufmacher: { varianten: [{ id: "ki-b", art: "ki", pfad: pfad("ki-b"), datei: `${fremd}/ki-a.webp`, text_im_bild: true }] } };
    expect(await bucketBildBase64(pfad("ki-b"))).toBeNull();
    zeile = { aufmacher: { varianten: [{ id: "ki-b", art: "ki", pfad: pfad("ki-b"), datei: `${ID}/../x.webp`, text_im_bild: true }] } };
    expect(await bucketBildBase64(pfad("ki-b"))).toBeNull();
    expect(geladen).toEqual([]);
  });
});
