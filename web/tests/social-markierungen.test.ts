// Social: Markierungen im Bild und Mitwirkende im Takt (Plan docs/plan-social-erwaehnungen-2026-12-18.md, M4, M5, M7).
// Datenbank und Meta sind Attrappen – kein Netz.
import { describe, expect, it } from "vitest";
import { aenderungenPruefen, collabsPruefen, erwaehnungen } from "@/lib/admin/social";
import type { Folie } from "@/lib/social/folien";
import { MetaFehler, zusatzFelder, type MetaClient } from "@/lib/social/meta";
import { markierungenJeFolie, mitwirkendeFuer, postAbarbeiten, type Einstellungen, type SocialPost, type TaktDb, type TaktDeps } from "@/lib/social/takt";

const JETZT = Date.parse("2026-12-05T10:00:00Z");
const EINST: Einstellungen = { modus: "an", story_auto: true, facebook: false };

const eventFolie = (id: string): Folie =>
  ({
    art: "event", event_id: id, kategorie: "musik", titel: `Titel ${id}`, datum: "2026-12-05", uhrzeit: "20:00", ort: `Ort ${id}`,
    warum: null, gratis: false, preis: null,
    bild: { quelle: "veranstalter", original: `https://www.haus.de/${id}.jpg`, host: "www.haus.de", nennung: "Haus", breite: 1000, hoehe: 1000 },
  }) as Folie;
const titel = { art: "titel", kicker: "Wochenende", titel: "Wochenende", unter: "5.–7.12.", hinweis: "Wischen →" } as Folie;
const schluss = { art: "schluss", zeile1: "Alle Tipps", zeile2: "Link in Bio" } as Folie;

function post(teil: Partial<SocialPost> = {}): SocialPost {
  return {
    id: "p1", slot: "wochenende", typ: "karussell", kanaele: ["instagram"], geplant_fuer: "2026-12-05T09:00:00Z", tag: "2026-12-05",
    event_ids: ["e1", "e2"], folien: [titel, eventFolie("e1"), eventFolie("e2"), schluss], caption_ig: "Text", caption_fb: "Text",
    status: "wird_gepostet", version: 1, bilder: ["https://x/0.jpg", "https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"],
    video_url: null, ig_container_ids: [], ig_media_ids: [], ig_permalink: null, fb_post_id: null, fb_video_id: null, versuche: 0,
    takt_am: null, container_seit: null, ...teil,
  };
}

class Db implements TaktDb {
  zeile: SocialPost;
  handles = new Map([["e1", "tonhalle"]]);
  handlesFehler = false;
  constructor(p: SocialPost) {
    this.zeile = structuredClone(p);
  }
  async einstellungen() { return EINST; }
  async modusSetzen() {}
  async aufraeumen() { return {}; }
  async faellige() { return []; }
  async faelligeStoriesOhneSchnappschuss() { return []; }
  async beanspruchen() { return null; }
  async statusSetzen(_id: string, alt: string[], neu: string, felder: Record<string, unknown> = {}) {
    if (!alt.includes(this.zeile.status)) return false;
    Object.assign(this.zeile, felder, { status: neu });
    return true;
  }
  async eventsLaden(ids: string[]) {
    return new Map(ids.map((id) => [id, { id, titel: `Titel ${id}`, datum: "2026-12-05", datum_bis: null, uhrzeit: "20:00", ort: `Ort ${id}`, abgesagt: false, abgelehnt: false }]));
  }
  async gesperrteHosts() { return new Set<string>(); }
  async handlesLaden() {
    if (this.handlesFehler) throw new Error("DB weg");
    return this.handles;
  }
}

/** Meta-Attrappe, die die Argumente der Container-Aufrufe festhält */
class Meta {
  aufrufe: { name: string; args: unknown[] }[] = [];
  n = 0;
  ablehnen = new Set<string>();
  private c(name: string, args: unknown[], mitZusatz: boolean) {
    this.aufrufe.push({ name, args });
    if (mitZusatz && this.ablehnen.has(name)) throw new MetaFehler("Invalid user tags", 100, 2207026, false);
    return `c${++this.n}`;
  }
  async igBild(...args: unknown[]) { return this.c("igBild", args, args[3] !== undefined); }
  async igKarussell(...args: unknown[]) { return this.c("igKarussell", args, args[2] !== undefined); }
  async igStory(...args: unknown[]) { return this.c("igStory", args, args[1] !== undefined); }
  async igReel(...args: unknown[]) { return this.c("igReel", args, args[3] !== undefined); }
  async igContainerStatus() { return "FINISHED"; }
  async igVeroeffentlichen() { return `m${++this.n}`; }
  async igPermalink() { return null; }
  async igMedien() { return []; }
}

const deps = (db: Db, meta: Meta): TaktDeps => ({
  db, meta: meta as unknown as MetaClient, heute: () => "2026-12-05", jetzt: () => JETZT, warten: async () => {},
  storySchnappschuss: async () => ({ ok: false, grund: "nicht im Test" }),
});

describe("Markierungen und Mitwirkende", () => {
  it("je Folie das erste Haus mit Handle, Titel- und Schlussfolie ohne", () => {
    const h = new Map([["e2", "zakk"]]);
    expect(markierungenJeFolie([titel, eventFolie("e1"), eventFolie("e2"), schluss], h)).toEqual([null, null, "zakk", null]);
  });

  it("Mitwirkende: bereinigt, ohne Doppelte, höchstens 3, bei Stories keine", () => {
    expect(mitwirkendeFuer({ typ: "karussell", collabs: ["@Zakk", "zakk", "tonhalle", "kit", "vierter", "ungültig!"] })).toEqual(["zakk", "tonhalle", "kit"]);
    expect(mitwirkendeFuer({ typ: "story", collabs: ["zakk"] })).toEqual([]);
    expect(mitwirkendeFuer({ typ: "feed" })).toEqual([]);
  });

  it("Zusatzfelder als JSON, leere Listen nicht gesendet", () => {
    expect(zusatzFelder({ markierungen: [{ username: "zakk", x: 0.5, y: 0.85 }], mitwirkende: [] })).toEqual({ user_tags: '[{"username":"zakk","x":0.5,"y":0.85}]' });
    expect(zusatzFelder(undefined)).toEqual({});
  });

  it("Karussell: Event-Folie mit Haus markiert, Mitwirkende am Eltern-Container", async () => {
    const db = new Db(post({ collabs: ["zakk"] }));
    const meta = new Meta();
    expect(await postAbarbeiten(db.zeile, deps(db, meta), EINST)).toBe("gepostet");
    const bilder = meta.aufrufe.filter((a) => a.name === "igBild");
    expect(bilder.map((a) => a.args[3])).toEqual([undefined, { markierungen: [{ username: "tonhalle", x: 0.5, y: 0.85 }] }, undefined, undefined]);
    expect(meta.aufrufe.find((a) => a.name === "igKarussell")!.args[2]).toEqual(["zakk"]);
    expect((db.zeile as unknown as { fehler?: string | null }).fehler ?? null).toBeNull();
  });

  it("Meta lehnt Markierungen ab → derselbe Container ohne Markierung, Post geht raus, Hinweis bleibt", async () => {
    const db = new Db(post());
    const meta = new Meta();
    meta.ablehnen.add("igBild");
    expect(await postAbarbeiten(db.zeile, deps(db, meta), EINST)).toBe("gepostet");
    expect(meta.aufrufe.filter((a) => a.name === "igBild")).toHaveLength(5); // 4 Folien + 1 Wiederholung ohne Markierung
    expect(String((db.zeile as unknown as { fehler: string }).fehler)).toContain("Ohne Markierungen/Collabs gepostet");
  });

  it("Handles nicht ladbar → ohne Markierungen gepostet", async () => {
    const db = new Db(post());
    db.handlesFehler = true;
    const meta = new Meta();
    expect(await postAbarbeiten(db.zeile, deps(db, meta), EINST)).toBe("gepostet");
    expect(meta.aufrufe.filter((a) => a.name === "igBild").every((a) => a.args[3] === undefined)).toBe(true);
  });

  it("Token-Fehler bei Markierungen wird nicht umgangen", async () => {
    const db = new Db(post());
    const meta = new Meta();
    meta.igBild = async (...args: unknown[]) => {
      if (args[3]) throw new MetaFehler("Token", 190, null, false);
      return "c1";
    };
    expect(await postAbarbeiten(db.zeile, deps(db, meta), EINST)).toBe("token");
  });

  it("Story: Markierung je Folie; Reel: Namen ohne Position plus Mitwirkende", async () => {
    const story = new Db(post({ typ: "story", slot: "story-heute", folien: [titel, eventFolie("e1"), schluss], bilder: ["https://x/0.jpg", "https://x/1.jpg", "https://x/2.jpg"] }));
    const m1 = new Meta();
    expect(await postAbarbeiten(story.zeile, deps(story, m1), EINST)).toBe("gepostet");
    expect(m1.aufrufe.filter((a) => a.name === "igStory").map((a) => a.args[1])).toEqual([undefined, [{ username: "tonhalle", x: 0.5, y: 0.85 }], undefined]);

    const reel = new Db(post({ typ: "reel", slot: "reel-wochenende", video_url: "https://x/v.mp4", collabs: ["zakk"] }));
    reel.handles.set("e2", "tonhalle"); // dasselbe Haus zweimal → einmal markiert
    const m2 = new Meta();
    expect(await postAbarbeiten(reel.zeile, deps(reel, m2), EINST)).toBe("gepostet");
    expect(m2.aufrufe.find((a) => a.name === "igReel")!.args[3]).toEqual({ markierungen: [{ username: "tonhalle" }], mitwirkende: ["zakk"] });
  });
});

describe("Admin: Erwähnungen und Collabs", () => {
  it("fremde Erwähnungen ohne eigenes Profil, ohne Doppelte, ohne Mail-Adressen", () => {
    expect(erwaehnungen("Im @Zakk und @zakk. Mehr bei @dies.das.duesseldorf, Mail an hallo@diesdas.events")).toEqual(["zakk"]);
  });

  it("von Hand höchstens 5 Erwähnungen im Instagram-Text", () => {
    const sechs = "@a1 @a2 @a3 @a4 @a5 @a6";
    expect(aenderungenPruefen({ caption_ig: sechs }, []).ok).toBe(false);
    expect(aenderungenPruefen({ caption_ig: "@a1 @a2 @a3 @a4 @a5" }, []).ok).toBe(true);
    // Einzeltipp höchstens 3 (Cursor-Prüfung Befund 4)
    expect(aenderungenPruefen({ caption_ig: "@a1 @a2 @a3 @a4" }, [], "feed").ok).toBe(false);
    expect(aenderungenPruefen({ caption_ig: "@a1 @a2 @a3" }, [], "feed").ok).toBe(true);
    expect(aenderungenPruefen({ caption_ig: "@a1 @a2 @a3 @a4" }, [], "karussell").ok).toBe(true);
  });

  it("Facebook-Text ohne fremde @-Erwähnungen (Cursor-Prüfung Befund 1)", () => {
    expect(aenderungenPruefen({ caption_fb: "Im @zakk" }, []).ok).toBe(false);
    expect(aenderungenPruefen({ caption_fb: "Im zakk, Mail an hallo@diesdas.events, mehr bei @dies.das.duesseldorf" }, []).ok).toBe(true);
  });

  it("Collab-Liste: bereinigt, höchstens 3, nicht das eigene Profil", () => {
    expect(collabsPruefen(["@Zakk", " zakk ", "", "tonhalle"])).toEqual({ ok: true, collabs: ["zakk", "tonhalle"] });
    expect(collabsPruefen(["a", "b", "c", "d"]).ok).toBe(false);
    expect(collabsPruefen(["dies.das.duesseldorf"]).ok).toBe(false);
    expect(collabsPruefen(["mit leerzeichen"]).ok).toBe(false);
    expect(collabsPruefen("zakk").ok).toBe(false);
  });
});
