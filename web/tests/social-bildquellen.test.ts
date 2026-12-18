// Social-Posts: Bildregeln (Plan docs/plan-social-2026-11-25.md, E6, S5, S8, S9; Cursor-Prüfungen 2, 3, 6)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  adresseFestGesperrt,
  bildEinordnen,
  eigenerPfadErlaubt,
  gedrehteMasse,
  grossGenug,
  hostFestGesperrt,
  zielErlaubt,
} from "@/lib/social/bildquellen";
import json from "@/lib/social/ortsbild-lizenzen.json";
import { lizenzenLesen, CSV } from "@/scripts/social-ortsbild-lizenzen.mjs";

describe("feste Sperrliste (S8, S9)", () => {
  it.each([
    "imageflow.rausgegangen.de", "rausgegangen.de", "app.ticketmaster.com", "s1.ticketm.net.ticketmaster.de",
    "lh3.googleusercontent.com", "maps.gstatic.com", "www.reservix.de", "prinz.de", "cdn-ip.allevents.in",
    "img.evbuc.eventbrite.com", "secure.meetupstatic.com", "www.eventfinder.de", "www.meinestadt.de",
    "scontent.fbcdn.net", "www.facebook.com", "scontent.cdninstagram.com", "ra.co", "images.ra.co",
  ])("%s gesperrt", (h) => expect(hostFestGesperrt(h)).toBe(true));

  it.each(["www.eventim.de", "mein.toubiz.de", "cdn.bookingkit.de", "www.tonhalle.de", "myra.co", "ra.coach", "zakk.de", "static.wixstatic.com"])(
    "%s frei",
    (h) => expect(hostFestGesperrt(h)).toBe(false),
  );

  it("Rausgegangen auf Amazon S3 wird über den Pfad erkannt (Cursor-Prüfung 6, Befund 3)", () => {
    expect(adresseFestGesperrt(new URL("https://s3.eu-central-1.amazonaws.com/rausgegangen/bild.jpg"))).toBe(true);
    expect(adresseFestGesperrt(new URL("https://s3.eu-central-1.amazonaws.com/andere/bild.jpg"))).toBe(false);
  });
});

describe("bildEinordnen", () => {
  it("Veranstalterfoto ohne Eintrag erlaubt (S8)", () => {
    expect(bildEinordnen("https://www.tonhalle.de/bild.jpg")).toMatchObject({ zulaessig: true, art: "veranstalter", host: "www.tonhalle.de" });
  });
  it("Eventim erlaubt (Partnerschaft, S9)", () => {
    expect(bildEinordnen("https://www.eventim.de/obj/media/x.jpg").zulaessig).toBe(true);
  });
  it("gesperrter Host aus bild_hosts", () => {
    expect(bildEinordnen("https://www.tonhalle.de/bild.jpg", new Set(["www.tonhalle.de"]))).toMatchObject({ zulaessig: false, grund: "host_gesperrt" });
  });
  it("Rausgegangen auch bei anderer quelle_name (Host zählt)", () => {
    expect(bildEinordnen("https://imageflow.rausgegangen.de/url/abc")).toMatchObject({ zulaessig: false, grund: "sperrliste" });
  });
  it("kein Bild, Symbolbild und Proxy-Pfad fallen raus (S5)", () => {
    expect(bildEinordnen(null)).toMatchObject({ zulaessig: false, grund: "leer" });
    expect(bildEinordnen("/fallback/theater-2.webp")).toMatchObject({ zulaessig: false, grund: "pfad_nicht_erlaubt" });
    expect(bildEinordnen("/bild/event/7b1c2d3e-0000-4000-8000-000000000000")).toMatchObject({ zulaessig: false, grund: "pfad_nicht_erlaubt" });
  });
  it("eigene Pfade nach Positivliste (E6, S6)", () => {
    expect(eigenerPfadErlaubt("/ort-bilder/events/rennbahn-weihnacht.webp")).toBe(true);
    expect(eigenerPfadErlaubt("/ort-bilder/weihnachtsmaerkte/schloss-benrath.webp")).toBe(true);
    expect(eigenerPfadErlaubt("/ort-bilder/weihnachtsmaerkte/koe-on-ice.webp")).toBe(false);
    expect(eigenerPfadErlaubt("/ort-bilder/orte/areal-boehler.webp")).toBe(true); // CC0
    expect(eigenerPfadErlaubt("/ort-bilder/orte/alter-bahnhof-oberkassel.webp")).toBe(false); // CC BY-SA
    expect(eigenerPfadErlaubt("/ort-bilder/sonstwas/a.webp")).toBe(false);
    expect(eigenerPfadErlaubt("/ort-bilder/events/../x.webp")).toBe(false);
  });
  it("nur http(s)", () => {
    expect(bildEinordnen("data:image/png;base64,AAAA")).toMatchObject({ zulaessig: false });
    expect(bildEinordnen("ftp://example.org/a.jpg")).toMatchObject({ zulaessig: false });
  });
});

describe("Weiterleitungen und Größe", () => {
  it("zielErlaubt sperrt Sprung zu gesperrtem oder in bild_hosts gesperrtem Host", () => {
    const pruefen = zielErlaubt(new Set(["cdn.tonhalle.de"]));
    expect(pruefen(new URL("https://www.tonhalle.de/a.jpg"))).toBe(true);
    expect(pruefen(new URL("https://cdn.tonhalle.de/a.jpg"))).toBe(false);
    expect(pruefen(new URL("https://imageflow.rausgegangen.de/a.jpg"))).toBe(false);
    expect(pruefen(new URL("https://images.ra.co/a.jpg"))).toBe(false);
  });
  it("800 × 800, EXIF 5–8 gedreht", () => {
    expect(grossGenug(800, 800)).toBe(true);
    expect(grossGenug(1200, 799)).toBe(false);
    expect(grossGenug(null, 1000)).toBe(false);
    expect(gedrehteMasse(1200, 700, 6)).toEqual({ breite: 700, hoehe: 1200 });
    expect(gedrehteMasse(1200, 700, 1)).toEqual({ breite: 1200, hoehe: 700 });
  });
});

describe("ortsbild-lizenzen.json passt zu bilder.csv", () => {
  it("gleicher Inhalt", () => {
    expect(json).toEqual(lizenzenLesen(readFileSync(CSV, "utf8")));
  });
  it("die Sperrliste in TypeScript und SQL nennt dieselben Muster", () => {
    const sql = readFileSync(join(__dirname, "..", "..", "database", "social_2026-11-30.sql"), "utf8");
    for (const wort of ["rausgegangen", "ticketmaster", "googleusercontent", "gstatic", "ggpht", "reservix", "prinz\\.de", "allevents", "eventbrite", "meetup", "eventfinder", "meinestadt", "facebook", "fbcdn", "instagram"]) {
      expect(sql).toContain(wort);
    }
    expect(sql).toContain("(^|\\.)ra\\.co$");
    const muster = /~ '(\(rausgegangen[^']*)'/.exec(sql)?.[1] ?? "";
    expect(muster).toContain("rausgegangen");
    expect(muster).not.toContain("eventim");
  });
});

describe("Testlücken aus Cursor-Prüfung 7", () => {
  it("Pfade mit .. oder Kodierung kommen nie aus web/public heraus", () => {
    for (const p of [
      "/ort-bilder/../secrets/x.jpg",
      "/ort-bilder/events/../../x.jpg",
      "/ort-bilder/events/..%2Fx.jpg",
      "/ort-bilder/events/%2e%2e.jpg",
      "/ort-bilder//events/x.jpg",
      "/ort-bilder/events/x.jpg?x=1",
      "/ort-bilder/events/x.jpg/",
      "/ort-bilder/events/X.jpg",
    ]) expect(eigenerPfadErlaubt(p), p).toBe(false);
  });

  it("bildMasse dreht nach EXIF-Orientierung 5–8 an echten Bytes", async () => {
    const { default: sharp } = await import("sharp");
    const { bildMasse } = await import("@/lib/bild-proxy");
    const roh = sharp({ create: { width: 1200, height: 700, channels: 3, background: "#fc0" } });
    const gerade = await roh.clone().jpeg().toBuffer();
    const gedreht = await roh.clone().jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect(await bildMasse(new Uint8Array(gerade))).toEqual({ breite: 1200, hoehe: 700 });
    expect(await bildMasse(new Uint8Array(gedreht))).toEqual({ breite: 700, hoehe: 1200 });
    const m = (await bildMasse(new Uint8Array(gedreht)))!;
    expect(grossGenug(m.breite, m.hoehe)).toBe(false); // 700 < 800 nach dem Drehen
  });

  it("META_TOKEN steht nur in deploy.yml und ist vor npm run build geleert", () => {
    const wf = join(process.cwd(), "..", ".github", "workflows");
    const deploy = readFileSync(join(wf, "deploy.yml"), "utf8");
    const unset = deploy.search(/unset META_TOKEN META_PAGE_ID META_IG_ID SOCIAL_JOB_SCHLUESSEL SOCIAL_TAKT_SCHLUESSEL/);
    // Seit „Deploy ohne Fehlerlücke“ baut der Deploy mit DDA_NEXT_ORDNER=<Ordner> vor npm run build
    const build = deploy.search(/^\s*(?:DDA_NEXT_ORDNER=\S+\s+)?npm run build\b/m);
    expect(unset).toBeGreaterThan(0);
    expect(build).toBeGreaterThan(unset);
    expect(deploy).not.toMatch(/echo[^\n]*\$META_TOKEN|echo[^\n]*\$\{?WERT\}?"?\s*$/m);
    // Einzige Ausnahme (Auftraggeber 17.12.2026, Plan docs/plan-orte-instagram-2026-12-16.md F4, Social-Plan E13):
    // instagram-handles.yml liest nur (Business Discovery), startet nur von Hand und gibt den Token nie aus.
    const AUSNAHMEN = new Set(["instagram-handles.yml"]);
    for (const name of readdirSync(wf).filter((n) => n !== "deploy.yml" && !AUSNAHMEN.has(n) && /\.ya?ml$/.test(n))) {
      expect(readFileSync(join(wf, name), "utf8"), name).not.toContain("META_TOKEN");
    }
  });

  it("Ausnahme instagram-handles.yml: nur von Hand, nur Leserechte, Token nie ausgegeben", () => {
    const wf = join(process.cwd(), "..", ".github", "workflows");
    const datei = readFileSync(join(wf, "instagram-handles.yml"), "utf8");
    const ohneKommentare = datei.replace(/^\s*#.*$/gm, "");
    // Auslöser nur workflow_dispatch (kein schedule, push, pull_request, workflow_run …)
    expect(ohneKommentare).toMatch(/^on:\s*\n\s+workflow_dispatch:/m);
    expect(ohneKommentare).not.toMatch(/^\s+(schedule|push|pull_request|pull_request_target|workflow_run|repository_dispatch|issue_comment):/m);
    // Nur Leserechte am Repo, Token nur als Umgebungsvariable des einen Schritts, nie ausgegeben
    expect(ohneKommentare).toMatch(/^permissions:\s*\n\s+contents: read\s*$/m);
    expect(ohneKommentare.split("\n").filter((z) => z.includes("META_TOKEN"))).toHaveLength(1);
    expect(ohneKommentare).toMatch(/^\s+META_TOKEN: \$\{\{ secrets\.META_TOKEN \}\}\s*$/m);
    expect(ohneKommentare).not.toMatch(/echo|printenv|env\s*$|set -x|ACTIONS_STEP_DEBUG/m);
    // Die Eingabe gelangt nie direkt in eine Shell-Zeile
    expect(ohneKommentare).not.toMatch(/run:[^\n]*\$\{\{\s*inputs\./);
  });
});
