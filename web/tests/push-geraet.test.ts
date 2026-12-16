// Push-Geräte der App (Plan docs/plan-app-2026-11-25.md, A6, Abschnitt 4, Testliste Schritt 5).
import { beforeEach, describe, expect, it, vi } from "vitest";

// Schalter an und Dienst-Client = kleine Tabelle im Speicher
vi.mock("@/lib/schalter", async (orig) => ({ ...(await orig<typeof import("@/lib/schalter")>()), APP_PUSH: true }));
const tabelle: Record<string, unknown>[] = [];
let naechsteId = 1;
vi.mock("@/lib/supabase-server", () => ({ dienstClient: () => fakeDb(), leseClient: () => fakeDb() }));

type Zeile = Record<string, unknown>;
function fakeDb() {
  return {
    from: () => {
      const filter: [string, unknown][] = [];
      let art: "select" | "insert" | "update" | "delete" = "select";
      let daten: Zeile = {};
      const passt = (z: Zeile) => filter.every(([k, v]) => z[k] === v);
      const ausfuehren = () => {
        if (art === "insert") {
          if (tabelle.some((z) => z.token === daten.token)) return { error: { code: "23505" } };
          tabelle.push({ id: naechsteId++, nutzer_id: null, wochenende_einwilligung_am: null, wochenende_textversion: null, ...daten });
          return { error: null };
        }
        if (art === "update") {
          for (const z of tabelle.filter(passt)) Object.assign(z, daten);
          return { error: null };
        }
        if (art === "delete") {
          for (let i = tabelle.length - 1; i >= 0; i--) if (passt(tabelle[i])) tabelle.splice(i, 1);
          return { error: null };
        }
        return { data: tabelle.filter(passt).map((z) => ({ ...z })), error: null };
      };
      const q = {
        select: () => q,
        insert: (d: Zeile) => ((art = "insert"), (daten = d), q),
        update: (d: Zeile) => ((art = "update"), (daten = d), q),
        delete: () => ((art = "delete"), q),
        eq: (k: string, v: unknown) => (filter.push([k, v]), q),
        maybeSingle: async () => ({ data: (ausfuehren() as { data: Zeile[] }).data[0] ?? null, error: null }),
        then: (ok: (r: unknown) => unknown) => Promise.resolve(ausfuehren()).then(ok),
      };
      return q;
    },
  };
}

import { POST as anonym } from "@/app/api/app/push-geraet/route";
import { POST as status } from "@/app/api/app/push-geraet/status/route";
import { geraeteAbmelden, meldungAusfuehren } from "@/lib/push-geraet-server";
import { geplantErlaubt, meldungLesen, meldungPlanen, WOCHENENDE_TEXTVERSION, type GeraetZeile } from "@/lib/push-geraet";

const T1 = "tok_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:1";
const T2 = "tok_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb:2";
const NUTZER_A = "11111111-1111-4111-8111-111111111111";
const NUTZER_B = "22222222-2222-4222-8222-222222222222";
let ipZaehler = 0;

function anfrage(body: unknown, opt: { origin?: string | null; bearer?: boolean; ip?: string } = {}) {
  const text = JSON.stringify(body);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "content-length": String(Buffer.byteLength(text)),
    host: "diesdas.events",
    "x-real-ip": opt.ip ?? `10.0.0.${++ipZaehler}`,
  };
  if (opt.origin !== null) headers.origin = opt.origin ?? "https://diesdas.events";
  if (opt.bearer) headers.authorization = "Bearer abc";
  return new Request("https://diesdas.events/api/app/push-geraet", { method: "POST", headers, body: text });
}
const zeile = (t: string) => tabelle.find((z) => z.token === t) as (GeraetZeile & Zeile) | undefined;

beforeEach(() => {
  tabelle.length = 0;
  naechsteId = 1;
});

describe("Body lesen", () => {
  it("lehnt kurze oder seltsame Tokens und falsche Plattform ab, ignoriert eine Textversion", () => {
    expect(meldungLesen({ token: "kurz" })).toBeNull();
    expect(meldungLesen({ token: `${T1} x` })).toBeNull();
    expect(meldungLesen({ token: T1, plattform: "web" })).toBeNull();
    const m = meldungLesen({ token: T1, plattform: "ios", wochenende: true, wochenende_textversion: "fremd" })!;
    expect(m).toEqual({ token: T1, plattform: "ios", vorher: null, wochenende: true, erinnerungen: null });
  });
});

describe("Anonyme Route", () => {
  it("fremder Ursprung nein – auch mit Bearer-Token; ohne Ursprung nein", async () => {
    expect((await anonym(anfrage({ token: T1, plattform: "ios" }, { origin: "https://boese.example" }))).status).toBe(403);
    expect((await anonym(anfrage({ token: T1, plattform: "ios" }, { origin: "https://boese.example", bearer: true }))).status).toBe(403);
    expect((await anonym(anfrage({ token: T1, plattform: "ios" }, { origin: null }))).status).toBe(403);
    expect(tabelle).toHaveLength(0);
  });

  it("Body über 4 KB nein", async () => {
    const r = await anonym(anfrage({ token: T1, plattform: "ios", fuell: "x".repeat(5000) }));
    expect(r.status).toBe(413);
  });

  it("Lebenszeichen ohne Zeile legt nichts an (P5); Lebenszeichen lässt Schalter und nutzer_id", async () => {
    const r0 = await anonym(anfrage({ token: T1, plattform: "android" }));
    expect(r0.status).toBe(200);
    expect(await r0.json()).toMatchObject({ wochenende: false, erinnerungen: false });
    expect(tabelle).toHaveLength(0);
    await anonym(anfrage({ token: T1, plattform: "android", wochenende: false }));
    expect(tabelle).toHaveLength(0);
    await anonym(anfrage({ token: T1, plattform: "android", wochenende: true }));
    expect(zeile(T1)).toMatchObject({ wochenende: true, erinnerungen: false, nutzer_id: null, plattform: "android" });
    Object.assign(zeile(T1)!, { nutzer_id: NUTZER_A, erinnerungen: true, zuletzt_gesehen_am: "2026-01-01T00:00:00Z" });
    const r = await anonym(anfrage({ token: T1, plattform: "android", erinnerungen: false }));
    expect(await r.json()).toMatchObject({ erinnerungen: true, mit_konto: true });
    expect(zeile(T1)).toMatchObject({ nutzer_id: NUTZER_A, erinnerungen: true });
    expect(String(zeile(T1)!.zuletzt_gesehen_am) > "2026-12-01").toBe(true);
  });

  it("Wochenend-Schalter an: Einwilligung mit Fassung aus dem Code und Zeitpunkt; aus ohne Erinnerungen löscht die Zeile", async () => {
    await anonym(anfrage({ token: T1, plattform: "ios", wochenende: true, wochenende_textversion: "gefaelscht" }));
    expect(zeile(T1)).toMatchObject({ wochenende: true, wochenende_textversion: WOCHENENDE_TEXTVERSION });
    expect(zeile(T1)!.wochenende_einwilligung_am).toBeTruthy();
    await anonym(anfrage({ token: T1, wochenende: false }));
    expect(zeile(T1)).toBeUndefined();
  });

  it("anonyme Route setzt erinnerungen nie", async () => {
    await anonym(anfrage({ token: T1, plattform: "ios", erinnerungen: true, wochenende: true }));
    expect(zeile(T1)).toMatchObject({ erinnerungen: false, wochenende: true });
  });

  it("Token-Wechsel mit vorher: neue Kennung, Schalter und Einwilligungsnachweis bleiben", async () => {
    await anonym(anfrage({ token: T1, plattform: "ios", wochenende: true }));
    const nachweis = zeile(T1)!.wochenende_einwilligung_am;
    await anonym(anfrage({ token: T2, vorher: T1, plattform: "ios", wochenende: false }));
    expect(zeile(T1)).toBeUndefined();
    expect(zeile(T2)).toMatchObject({ wochenende: true, wochenende_einwilligung_am: nachweis });
    expect(tabelle).toHaveLength(1);
  });

  it("unbekanntes vorher: keine neue Zeile (ein Wechsel ist keine Einwilligung), keine andere Zeile ändert sich", async () => {
    await anonym(anfrage({ token: T1, plattform: "ios", wochenende: true }));
    const vorherT1 = { ...zeile(T1)! };
    await anonym(anfrage({ token: T2, vorher: "tok_unbekannt_xxxxxxxxxxxxxxxxxxxx", plattform: "ios", wochenende: true }));
    expect(zeile(T2)).toBeUndefined();
    expect(zeile(T1)).toEqual(vorherT1);
  });

  it("der elfte neue Token derselben IP wird abgelehnt, eine Meldung zu einer vorhandenen Zeile danach nicht", async () => {
    const ip = "10.9.9.9";
    for (let i = 0; i < 10; i++) {
      const r = await anonym(anfrage({ token: `tok_neu_${String(i).padStart(20, "0")}`, plattform: "ios", wochenende: true }, { ip }));
      expect(r.status).toBe(200);
    }
    expect((await anonym(anfrage({ token: "tok_neu_elf_000000000000000000", plattform: "ios", wochenende: true }, { ip }))).status).toBe(429);
    expect((await anonym(anfrage({ token: `tok_neu_${"0".repeat(20)}`, plattform: "ios" }, { ip }))).status).toBe(200);
  });
});

describe("Status-Abfrage", () => {
  it("unbekanntes Token: bekannt false; schreibt nichts und nennt nie die nutzer_id", async () => {
    const r = await status(anfrage({ token: T1 }));
    expect(await r.json()).toEqual({ bekannt: false, wochenende: false, erinnerungen: false, mit_konto: false });
    tabelle.push({ id: 9, token: T2, nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false, zuletzt_gesehen_am: "2026-01-01" });
    const j = await (await status(anfrage({ token: T2 }))).json();
    expect(j).toEqual({ bekannt: true, wochenende: false, erinnerungen: true, mit_konto: true });
    expect(JSON.stringify(j)).not.toContain(NUTZER_A);
    expect(zeile(T2)!.zuletzt_gesehen_am).toBe("2026-01-01");
  });

  it("fremder Ursprung nein", async () => {
    expect((await status(anfrage({ token: T1 }, { origin: "https://boese.example", bearer: true }))).status).toBe(403);
  });
});

describe("Konto-Meldung (Regeln)", () => {
  const db = () => fakeDb() as never;

  it("trägt die nutzer_id ein; dieselbe nutzer_id lässt erinnerungen, wie sie sind", async () => {
    await meldungAusfuehren(db(), meldungLesen({ token: T1, plattform: "ios", erinnerungen: true })!, NUTZER_A, "1.1.1.1");
    expect(zeile(T1)).toMatchObject({ nutzer_id: NUTZER_A, erinnerungen: true });
    await meldungAusfuehren(db(), meldungLesen({ token: T1, plattform: "ios" })!, NUTZER_A, "1.1.1.1");
    expect(zeile(T1)).toMatchObject({ erinnerungen: true });
  });

  it("Kontowechsel auf demselben Token setzt erinnerungen auf false, auch wenn der Body true sagt; Wochenend-Nachweis bleibt", async () => {
    tabelle.push({ id: 1, token: T1, plattform: "ios", nutzer_id: NUTZER_A, erinnerungen: true, wochenende: true,
      wochenende_einwilligung_am: "2026-12-01T10:00:00Z", wochenende_textversion: WOCHENENDE_TEXTVERSION });
    await meldungAusfuehren(db(), meldungLesen({ token: T1, plattform: "ios", erinnerungen: true })!, NUTZER_B, "1.1.1.1");
    expect(zeile(T1)).toMatchObject({ nutzer_id: NUTZER_B, erinnerungen: false, wochenende: true,
      wochenende_einwilligung_am: "2026-12-01T10:00:00Z" });
  });

  it("tokenReceived auf einem gespeicherten Token lässt die Schalter, auch wenn der Body sie mit vorher enthält", () => {
    const z: GeraetZeile = { id: 1, token: T2, plattform: "ios", nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false,
      wochenende_einwilligung_am: null, wochenende_textversion: null };
    const p = meldungPlanen(meldungLesen({ token: T2, vorher: T1, plattform: "ios", erinnerungen: false })!, z, null, NUTZER_A, "jetzt");
    expect(p).toEqual({ aktion: "aendern", id: 1, felder: { zuletzt_gesehen_am: "jetzt" } });
  });

  it("nie eine Zeile ohne Schalter (P5, Cursor Befund 1): Kontowechsel ohne Wochenend-Tipps löscht, Altbestand ohne Schalter auch", () => {
    const z: GeraetZeile = { id: 1, token: T1, plattform: "ios", nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false,
      wochenende_einwilligung_am: null, wochenende_textversion: null };
    expect(meldungPlanen(meldungLesen({ token: T1, plattform: "ios" })!, z, null, NUTZER_B, "jetzt")).toEqual({ aktion: "loeschen", id: 1 });
    const leer = { ...z, erinnerungen: false, nutzer_id: null };
    expect(meldungPlanen(meldungLesen({ token: T1, plattform: "ios" })!, leer, null, null, "jetzt")).toEqual({ aktion: "loeschen", id: 1 });
    expect(meldungPlanen(meldungLesen({ token: T2, plattform: "ios", erinnerungen: false })!, null, null, NUTZER_A, "jetzt")).toEqual({ aktion: "keine" });
  });

  it("Erinnerungen aus und keine Wochenend-Tipps: Zeile weg", async () => {
    tabelle.push({ id: 1, token: T1, plattform: "ios", nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false });
    await meldungAusfuehren(db(), meldungLesen({ token: T1, erinnerungen: false })!, NUTZER_A, "1.1.1.1");
    expect(zeile(T1)).toBeUndefined();
  });

  it("Abmelden auf dem Gerät: nutzer_id und erinnerungen zurück, Zeile bleibt nur mit Wochenend-Tipps", async () => {
    tabelle.push(
      { id: 1, token: T1, nutzer_id: NUTZER_A, erinnerungen: true, wochenende: true },
      { id: 2, token: T2, nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false },
    );
    await geraeteAbmelden(db(), NUTZER_A, T1);
    expect(zeile(T1)).toMatchObject({ nutzer_id: null, erinnerungen: false, wochenende: true });
    expect(zeile(T2)).toMatchObject({ nutzer_id: NUTZER_A }); // anderes Gerät unberührt
  });

  it("„Überall abmelden“ wendet die Regel auf jede Zeile des Kontos an, löscht nicht pauschal, fremde Konten bleiben", async () => {
    tabelle.push(
      { id: 1, token: T1, nutzer_id: NUTZER_A, erinnerungen: true, wochenende: true },
      { id: 2, token: T2, nutzer_id: NUTZER_A, erinnerungen: true, wochenende: false },
      { id: 3, token: "tok_fremd_xxxxxxxxxxxxxxxxxxxx", nutzer_id: NUTZER_B, erinnerungen: true, wochenende: false },
    );
    await geraeteAbmelden(db(), NUTZER_A, null);
    expect(zeile(T1)).toMatchObject({ nutzer_id: null, erinnerungen: false });
    expect(zeile(T2)).toBeUndefined();
    expect(tabelle.find((z) => z.id === 3)).toMatchObject({ nutzer_id: NUTZER_B, erinnerungen: true });
  });
});

describe("Gewählter Tag (A19)", () => {
  const ev = { datum: "2026-12-10", datum_bis: "2026-12-24" };
  it("nur in der Laufzeit, frühestens heute; eintägige Events nie; löschen immer", () => {
    expect(geplantErlaubt("2026-12-20", ev, "2026-12-15")).toBe(true);
    expect(geplantErlaubt("2026-12-15", ev, "2026-12-15")).toBe(true);
    expect(geplantErlaubt("2026-12-14", ev, "2026-12-15")).toBe(false);
    expect(geplantErlaubt("2026-12-25", ev, "2026-12-15")).toBe(false);
    expect(geplantErlaubt("2026-12-10", { datum: "2026-12-10", datum_bis: "2026-12-10" }, "2026-12-01")).toBe(false);
    expect(geplantErlaubt("2026-12-10", { datum: "2026-12-10", datum_bis: null }, "2026-12-01")).toBe(false);
    expect(geplantErlaubt(null, ev, "2026-12-15")).toBe(true);
  });
});
