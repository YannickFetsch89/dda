// Bauen neben der laufenden Website (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md, E1/E6/E7)
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aktiverNextOrdner, NEXT_ORDNER_ERLAUBT } from "@/lib/next-ordner";

const WEB = path.resolve(__dirname, "..");

describe("aktiverNextOrdner", () => {
  it("nimmt nur erlaubte Namen, sonst .next", () => {
    expect(aktiverNextOrdner(".next-a")).toBe(".next-a");
    expect(aktiverNextOrdner(".next-b")).toBe(".next-b");
    expect(aktiverNextOrdner(".next")).toBe(".next");
    expect(aktiverNextOrdner(undefined)).toBe(".next");
    expect(aktiverNextOrdner("")).toBe(".next");
    expect(aktiverNextOrdner("../etc")).toBe(".next");
    expect(aktiverNextOrdner(".next-a ")).toBe(".next");
  });
});

describe("next.config.ts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function konfigMit(wert: string | undefined) {
    vi.resetModules();
    if (wert === undefined) vi.stubEnv("DDA_NEXT_ORDNER", undefined as unknown as string);
    else vi.stubEnv("DDA_NEXT_ORDNER", wert);
    return (await import("../next.config")).default;
  }

  it("ohne Variable wie bisher: .next und die normale tsconfig", async () => {
    const k = await konfigMit(undefined);
    expect(k.distDir).toBe(".next");
    expect(k.typescript?.tsconfigPath).toBeUndefined();
  });

  it("A/B-Ordner mit eigener tsconfig", async () => {
    for (const o of [".next-a", ".next-b"]) {
      const k = await konfigMit(o);
      expect(k.distDir).toBe(o);
      expect(k.typescript?.tsconfigPath).toBe(`tsconfig${o}.json`);
    }
  });

  it("unbekannter Wert → .next (gleiche Liste wie lib/next-ordner.ts)", async () => {
    const k = await konfigMit("../anderswo");
    expect(k.distDir).toBe(".next");
    for (const o of NEXT_ORDNER_ERLAUBT) expect((await konfigMit(o)).distDir).toBe(aktiverNextOrdner(o));
  });
});

describe("tsconfig je A/B-Ordner (E6)", () => {
  it("schließt nur die eigenen Typen ein und erbt den Rest", () => {
    for (const [eigen, fremd] of [
      [".next-a", ".next-b"],
      [".next-b", ".next-a"],
    ]) {
      const t = JSON.parse(readFileSync(path.join(WEB, `tsconfig${eigen}.json`), "utf8"));
      expect(t.extends).toBe("./tsconfig.json");
      expect(t.include).toContain(`${eigen}/types/**/*.ts`);
      expect(t.include).toContain(`${eigen}/dev/types/**/*.ts`);
      const text = JSON.stringify(t.include);
      expect(text).not.toContain(fremd);
      expect(text).not.toContain(".next/");
    }
  });
});
