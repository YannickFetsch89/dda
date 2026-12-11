// Social-Takt: Markierung „Takt läuft“ für den Deploy-Neustart (lib/social/takt-marke.ts, web/deploy/website.sh)
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { taktMarkeEntfernen, taktMarkePfad, taktMarkeSetzen } from "@/lib/social/takt-marke";

describe("Takt-Markierung", () => {
  it("liegt im logs-Ordner neben web (wie LOGDIR in website.sh)", () => {
    expect(taktMarkePfad("/home/x/dda/web").replace(/\\/g, "/")).toBe("/home/x/dda/logs/social-takt.lauf");
    expect(readFileSync(path.join(process.cwd(), "deploy", "website.sh"), "utf-8")).toContain("TAKT_MARKE=$LOGDIR/social-takt.lauf");
  });

  it("setzen legt den Ordner an, entfernen löscht; beides ohne Fehler, auch doppelt", async () => {
    const pfad = path.join(mkdtempSync(path.join(tmpdir(), "takt-")), "logs", "social-takt.lauf");
    await taktMarkeSetzen(pfad);
    expect(existsSync(pfad)).toBe(true);
    await taktMarkeEntfernen(pfad);
    await taktMarkeEntfernen(pfad);
    expect(existsSync(pfad)).toBe(false);
  });
});
