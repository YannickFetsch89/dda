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

import { bildzeileGroesse } from "@/lib/magazin-aufmacher-schrift";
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

  it("Lesefehler werfen (nicht gecacht), fehlende Datei → null", async () => {
    zeile = { aufmacher: { varianten: [{ id: "ki-a", art: "ki", pfad: pfad("ki-a"), text_im_bild: true }] } };
    dbFehler = "timeout";
    await expect(bucketBildBase64(pfad("ki-a"))).rejects.toBeInstanceOf(BildLesefehler);
    dbFehler = null;
    speicherFehler = "fetch failed";
    await expect(bucketBildBase64(pfad("ki-a"))).rejects.toBeInstanceOf(BildLesefehler);
    speicherFehler = "Object not found";
    expect(await bucketBildBase64(pfad("ki-a"))).toBeNull();
  });
});
