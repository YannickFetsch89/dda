// Admin-Kasten „Aufmacher“ (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 5) – Hilfen ohne Netz
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  jobEingaben,
  schriftPruefen,
  schriftVariante,
  uploadAufbereiten,
  VARIANTE_ID,
  varianteDatei,
  varianteFinden,
  varianteId,
  type Variante,
} from "@/lib/admin/aufmacher";

const ID = "9a0d7dfc-a326-4901-ac63-aab64c124e6a";
const bild = (b: number, h: number, format: "png" | "jpeg" = "png") =>
  sharp({ create: { width: b, height: h, channels: 3, background: "#1b2540" } })[format]().toBuffer().then((x) => x.toString("base64"));

describe("Varianten", () => {
  it("ID wie im Job und in der SQL-Prüfung", () => {
    const id = varianteId("ki", new Date("2026-12-07T15:47:28Z"), () => 0.3);
    expect(id).toBe("ki-20261207154728-4ccc");
    expect(VARIANTE_ID.test(id)).toBe(true);
    expect(VARIANTE_ID.test("ki-1")).toBe(false);
  });

  it("finden nur echte Einträge", () => {
    const a = { varianten: [{ id: "ki-20261207154728-49b5", art: "ki", pfad: "/x" }] };
    expect(varianteFinden(a, "ki-20261207154728-49b5")?.pfad).toBe("/x");
    expect(varianteFinden(a, "ki-20261207154728-0000")).toBeNull();
    expect(varianteFinden(a, "'; drop")).toBeNull();
    expect(varianteFinden(null, "ki-20261207154728-49b5")).toBeNull();
  });

  it("Schrift selbst setzen nur auf Motiv ohne Schrift, gleiche Datei, neue Adresse", () => {
    const ohne: Variante = { id: "ki-20261207155607-1be6", art: "ki", pfad: `/magazin-bilder/${ID}/ki-20261207155607-1be6.webp`, text_im_bild: false, stil: "aquarell", alt: "Café" };
    const neu = schriftVariante(ID, ohne, "Kaffee", "Kuchen", "ki-20261208100000-abcd")!;
    expect(neu.pfad).toBe(`/magazin-bilder/${ID}/ki-20261208100000-abcd.webp`);
    expect(neu.datei).toBe(`${ID}/ki-20261207155607-1be6.webp`);
    expect([neu.bildzeile, neu.unterzeile, neu.text_im_bild]).toEqual(["Kaffee", "Kuchen", false]);
    // Kette: Variante mit eigener Datei → deren Motiv
    expect(varianteDatei(ID, { ...neu })).toBe(`${ID}/ki-20261207155607-1be6.webp`);
    expect(schriftVariante(ID, { ...ohne, text_im_bild: true }, "a", "b")).toBeNull();
    expect(schriftVariante(ID, { ...ohne, art: "foto" }, "a", "b")).toBeNull();
  });

  it("Schrift prüfen", () => {
    expect(schriftPruefen(" Kaffeeviertel Flingern ", "Kaffee · Kuchen", true)).toEqual({ ok: true, bildzeile: "Kaffeeviertel Flingern", unterzeile: "Kaffee · Kuchen" });
    expect(schriftPruefen("", "", true).ok).toBe(false);
    expect(schriftPruefen("", "", false).ok).toBe(true);
    expect(schriftPruefen("x".repeat(33), "y", true).ok).toBe(false);
    expect(schriftPruefen('Zitat "x"', "y", true).ok).toBe(false);
  });
});

describe("Upload", () => {
  it("Querformat ab 1200 px → WebP höchstens 1920 px", async () => {
    const r = await uploadAufbereiten(`data:image/png;base64,${await bild(2400, 1600)}`);
    expect(r.ok).toBe(true);
    const meta = await sharp((r as { webp: Buffer }).webp).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 1920, 1280]);
  });

  it("lehnt klein, hoch und Unsinn ab", async () => {
    expect(await uploadAufbereiten(await bild(1000, 600))).toMatchObject({ ok: false });
    expect(await uploadAufbereiten(await bild(1600, 2133, "jpeg"))).toMatchObject({ ok: false, fehler: expect.stringContaining("Querformat") });
    expect(await uploadAufbereiten(Buffer.from("kein bild").toString("base64"))).toMatchObject({ ok: false });
    expect(await uploadAufbereiten(42)).toMatchObject({ ok: false });
  });
});

describe("Job", () => {
  it("Eingaben begrenzt, Freitext als Eingabe (Job liest sie aus Umgebungsvariablen)", () => {
    expect(jobEingaben(ID, { varianten: 9, hinweis: " mehr Winter " })).toEqual({
      aufgabe: "aufmacher", beitrag_id: ID, varianten: "4", hinweis: "mehr Winter", bildzeile: "", unterzeile: "",
      ki_erzwingen: "true", waehlen: "false", dry_run: "false",
    });
    expect(jobEingaben(ID, { varianten: "x", ohneSchrift: true }).aufgabe).toBe("aufmacher-ohne-schrift");
    expect(jobEingaben(ID, { varianten: 0 }).varianten).toBe("1");
    expect(jobEingaben(ID, { hinweis: "a".repeat(500) }).hinweis.length).toBe(200);
  });
});
