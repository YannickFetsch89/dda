// Social-Posts: Takt und Zustandsautomat (Plan docs/plan-social-2026-11-25.md, E9, E10, Abschnitt 12).
// Datenbank (wie database/social_2026-11-30.sql) und Meta sind Attrappen – kein Netz.
import { describe, expect, it } from "vitest";
import type { Folie } from "@/lib/social/folien";
import { MetaFehler, type MetaClient } from "@/lib/social/meta";
import { ABGLEICH_FENSTER_MS, gefunden, postAbarbeiten, taktAusfuehren, type Einstellungen, type SocialPost, type TaktDb, type TaktDeps } from "@/lib/social/takt";

const JETZT = Date.parse("2026-12-05T10:00:00Z");

function bildFolie(id: string, host: string | null = "www.tonhalle.de"): Folie {
  return {
    art: "event", event_id: id, kategorie: "musik", titel: `Titel ${id}`, datum: "2026-12-05", uhrzeit: "20:00", ort: "Tonhalle",
    warum: null, gratis: false, preis: null,
    bild: { quelle: host ? "veranstalter" : "eigen", original: host ? `https://${host}/${id}.jpg` : `/ort-bilder/events/${id}.webp`, host, nennung: host ? "Tonhalle" : null, breite: 1000, hoehe: 1000 },
  };
}

function post(teil: Partial<SocialPost> = {}): SocialPost {
  return {
    id: "p1", slot: "tipp-woche", typ: "feed", kanaele: ["instagram", "facebook"], geplant_fuer: "2026-12-05T09:00:00Z", tag: "2026-12-05",
    event_ids: ["e1"], folien: [bildFolie("e1")], caption_ig: "Caption IG", caption_fb: "Caption FB", status: "bereit", version: 1,
    bilder: ["https://x/1.jpg"], video_url: null, ig_container_ids: [], ig_media_ids: [], ig_permalink: null, fb_post_id: null, fb_video_id: null,
    versuche: 0, takt_am: null, container_seit: null, ...teil,
  };
}

/** Datenbank-Attrappe mit derselben Logik wie die SQL-Funktionen */
class FakeDb implements TaktDb {
  posts = new Map<string, SocialPost>();
  einst: Einstellungen = { modus: "an", story_auto: true, facebook: true };
  events = new Map<string, { id: string; titel: string; datum: string; datum_bis: string | null; ort: string; uhrzeit?: string | null; bild_url?: string | null; abgesagt: boolean; abgelehnt: boolean }>();
  gesperrt = new Set<string>();
  verlauf: string[] = [];
  constructor(...ps: SocialPost[]) {
    for (const p of ps) this.posts.set(p.id, structuredClone(p));
    this.events.set("e1", { id: "e1", titel: "Titel e1", datum: "2026-12-05", datum_bis: null, ort: "Tonhalle", abgesagt: false, abgelehnt: false });
  }
  async einstellungen() { return this.einst; }
  async modusSetzen(m: Einstellungen["modus"]) { this.einst = { ...this.einst, modus: m }; }
  async aufraeumen() { return {}; }
  async faellige(n: number) {
    return [...this.posts.values()].filter((p) => ["bereit", "teilweise", "container_wartet"].includes(p.status) && Date.parse(p.geplant_fuer) <= JETZT).slice(0, n).map((p) => p.id);
  }
  async faelligeStoriesOhneSchnappschuss() { return [...this.posts.values()].filter((p) => p.typ === "story" && p.status === "freigegeben"); }
  async beanspruchen(id: string) {
    const p = this.posts.get(id);
    if (!p || !["bereit", "teilweise", "container_wartet"].includes(p.status) || Date.parse(p.geplant_fuer) > JETZT) return null;
    p.status = "wird_gepostet";
    p.takt_am = new Date(JETZT).toISOString();
    return structuredClone(p);
  }
  async statusSetzen(id: string, alt: string[], neu: string, felder: Record<string, unknown> = {}, grund?: string) {
    const p = this.posts.get(id);
    if (!p || !alt.includes(p.status)) return false;
    Object.assign(p, felder, { status: neu });
    if (grund) this.verlauf.push(`${neu}:${grund}`);
    return true;
  }
  async eventsLaden() { return new Map(this.events); }
  async gesperrteHosts() { return this.gesperrt; }
}

/** Meta-Attrappe: zählt Aufrufe, Verhalten je Methode einstellbar */
class FakeMeta {
  aufrufe: string[] = [];
  n = 0;
  verhalten: Record<string, (() => unknown) | undefined> = {};
  containerStatus = "FINISHED";
  medien: { id: string; zeit: string; text: string | null }[] = [];
  reels: { id: string; zeit: string; text: string | null }[] = [];
  beitraege: { id: string; zeit: string; text: string | null }[] = [];
  private tun<T>(name: string, standard: () => T): T {
    this.aufrufe.push(name);
    const v = this.verhalten[name];
    return (v ? v() : standard()) as T;
  }
  async igBild() { return this.tun("igBild", () => `c${++this.n}`); }
  async igKarussell() { return this.tun("igKarussell", () => `k${++this.n}`); }
  async igStory() { return this.tun("igStory", () => `s${++this.n}`); }
  async igReel() { return this.tun("igReel", () => `r${++this.n}`); }
  async igContainerStatus() { return this.tun("igContainerStatus", () => this.containerStatus); }
  async igVeroeffentlichen() { return this.tun("igVeroeffentlichen", () => `m${++this.n}`); }
  async igPermalink() { return this.tun("igPermalink", () => "https://instagram.com/p/x"); }
  async igMedien() { return this.tun("igMedien", () => this.medien); }
  async fbFoto() { return this.tun("fbFoto", () => `f${++this.n}`); }
  async fbBeitrag() { return this.tun("fbBeitrag", () => `fb${++this.n}`); }
  async fbReelStart() { return this.tun("fbReelStart", () => ({ videoId: "v1", uploadUrl: "https://rupload/v1" })); }
  async fbReelUpload() { return this.tun("fbReelUpload", () => undefined); }
  async fbReelFertig() { return this.tun("fbReelFertig", () => undefined); }
  async fbBeitraege() { return this.tun("fbBeitraege", () => this.beitraege); }
  async fbReels() { return this.tun("fbReels", () => this.reels); }
}

const ausgelassen: number[][] = [];
function deps(db: FakeDb, meta: FakeMeta): TaktDeps {
  return {
    db, meta: meta as unknown as MetaClient, heute: () => "2026-12-05", jetzt: () => JETZT, warten: async () => {},
    storySchnappschuss: async (p, _v, auslassen) => {
      ausgelassen.push(auslassen);
      return { ok: true, bilder: p.folien.map((_, n) => (auslassen.includes(n) ? "-" : `https://x/s${n}.jpg`)) };
    },
  };
}
const fehler = (code: number | null, ohneAntwort = false, subcode: number | null = null) => () => { throw new MetaFehler("Testfehler", code, subcode, ohneAntwort); };

describe("Takt", () => {
  it("Feed: Instagram und Facebook, Fortschritt gespeichert, Status gepostet", async () => {
    const db = new FakeDb(post());
    const meta = new FakeMeta();
    const b = await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(b.posts).toEqual([{ id: "p1", ergebnis: "gepostet" }]);
    expect(p.status).toBe("gepostet");
    expect(p.ig_media_ids).toHaveLength(1);
    expect(p.fb_post_id).toBeTruthy();
    expect(p.ig_permalink).toContain("instagram.com");
  });

  it("vorschlag und freigegeben werden nie gepostet; modus aus/vorschau ruft Meta nicht", async () => {
    const meta = new FakeMeta();
    await taktAusfuehren(deps(new FakeDb(post({ status: "vorschlag" }), post({ id: "p2", status: "freigegeben" })), meta));
    expect(meta.aufrufe).toEqual([]);
    const db = new FakeDb(post());
    db.einst.modus = "vorschau";
    await taktAusfuehren(deps(db, meta));
    expect(meta.aufrufe).toEqual([]);
    expect(db.posts.get("p1")!.status).toBe("bereit");
  });

  it("zwei gleichzeitige Takte ergeben einen Post", async () => {
    const db = new FakeDb(post());
    const meta = new FakeMeta();
    await Promise.all([taktAusfuehren(deps(db, meta)), taktAusfuehren(deps(db, meta))]);
    expect(meta.aufrufe.filter((a) => a === "igVeroeffentlichen")).toHaveLength(1);
    expect(meta.aufrufe.filter((a) => a === "fbFoto")).toHaveLength(1);
  });

  it("Veröffentlichen ohne Antwort → unklar, kein zweiter Aufruf", async () => {
    const db = new FakeDb(post());
    const meta = new FakeMeta();
    meta.verhalten.igVeroeffentlichen = fehler(null, true);
    await taktAusfuehren(deps(db, meta));
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("unklar");
    expect(meta.aufrufe.filter((a) => a === "igVeroeffentlichen")).toHaveLength(1);
  });

  it("Fehlerantwort, Post laut Abgleich online → ID gespeichert, kein zweiter Versuch", async () => {
    const db = new FakeDb(post());
    const meta = new FakeMeta();
    meta.verhalten.igVeroeffentlichen = fehler(1);
    meta.medien = [{ id: "m-gefunden", zeit: new Date(JETZT).toISOString(), text: "Caption IG" }];
    await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(p.ig_media_ids).toEqual(["m-gefunden"]);
    expect(p.status).toBe("gepostet");
  });

  it("teilweise: Instagram online, Facebook fehlt → nur Facebook wird nachgeholt", async () => {
    const db = new FakeDb(post({ status: "teilweise", ig_container_ids: ["c0"], ig_media_ids: ["m0"] }));
    const meta = new FakeMeta();
    await taktAusfuehren(deps(db, meta));
    expect(meta.aufrufe).not.toContain("igVeroeffentlichen");
    expect(meta.aufrufe).toContain("fbFoto");
    expect(db.posts.get("p1")!.status).toBe("gepostet");
  });

  it("Limit-Fehler → zurück auf bereit mit versuche + 1; beim dritten Mal fehler", async () => {
    const db = new FakeDb(post());
    const meta = new FakeMeta();
    meta.verhalten.igBild = fehler(4);
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "bereit", versuche: 1 });
    await taktAusfuehren(deps(db, meta));
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "fehler", versuche: 3 });
  });

  it("Token-Fehler 190 → Post zurück, modus vorschau, Takt stoppt", async () => {
    const db = new FakeDb(post(), post({ id: "p2" }));
    const meta = new FakeMeta();
    meta.verhalten.igBild = fehler(190);
    const b = await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("bereit");
    expect(db.einst.modus).toBe("vorschau");
    expect(b.posts).toHaveLength(1);
  });

  it("Reel: IN_PROGRESS → container_wartet; nächster Takt veröffentlicht; Facebook-Reel in drei Schritten", async () => {
    const db = new FakeDb(post({ typ: "reel", slot: "reel-wochenende", video_url: "https://x/v.mp4" }));
    const meta = new FakeMeta();
    meta.containerStatus = "IN_PROGRESS";
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("container_wartet");
    expect(db.posts.get("p1")!.container_seit).toBeTruthy();
    meta.containerStatus = "FINISHED";
    await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(p.status).toBe("gepostet");
    expect(meta.aufrufe.filter((a) => a === "igReel")).toHaveLength(1);
    expect(meta.aufrufe).toEqual(expect.arrayContaining(["fbReelStart", "fbReelUpload", "fbReelFertig"]));
    expect(p.fb_post_id).toBe("v1");
  });

  it("Facebook-Reel: Fehler bei finish und nicht in der Liste → unklar, kein zweites finish", async () => {
    const db = new FakeDb(post({ typ: "reel", video_url: "https://x/v.mp4", ig_container_ids: ["r0"], ig_media_ids: ["m0"], status: "teilweise" }));
    const meta = new FakeMeta();
    meta.verhalten.fbReelFertig = fehler(1);
    await taktAusfuehren(deps(db, meta));
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("unklar");
    expect(meta.aufrufe.filter((a) => a === "fbReelFertig")).toHaveLength(1);
  });

  it("Story: Abbruch nach Folie 3 → nächster Takt veröffentlicht nur 4–6", async () => {
    const folien: Folie[] = [
      { art: "titel", kicker: "Heute", titel: "Heute", unter: "", hinweis: "" },
      bildFolie("e1"), bildFolie("e1"), bildFolie("e1"), bildFolie("e1"),
      { art: "schluss", zeile1: "x", zeile2: "y" },
    ];
    const db = new FakeDb(post({ typ: "story", slot: "story-heute", kanaele: ["instagram"], folien, bilder: folien.map((_, n) => `https://x/${n}.jpg`) }));
    const meta = new FakeMeta();
    let n = 0;
    meta.verhalten.igStory = () => {
      if (++n === 4) throw new MetaFehler("Limit", 4, null, false); // Abbruch beim Anlegen von Folie 4
      return `s${n}`;
    };
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "teilweise" });
    expect(db.posts.get("p1")!.ig_media_ids.filter(Boolean)).toHaveLength(3);
    await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(p.status).toBe("gepostet");
    expect(meta.aufrufe.filter((a) => a === "igVeroeffentlichen")).toHaveLength(6); // 3 + 3, keine Folie doppelt
    expect(meta.aufrufe).not.toContain("fbFoto"); // keine Facebook-Stories
  });

  it("Story: Fehlerantwort beim Veröffentlichen einer Folie → unklar, kein Zählen von Stories (Cursor 4/2)", async () => {
    const folien: Folie[] = [bildFolie("e1"), bildFolie("e1")];
    const db = new FakeDb(post({ typ: "story", kanaele: ["instagram"], folien, bilder: ["https://x/0.jpg", "https://x/1.jpg"] }));
    const meta = new FakeMeta();
    let n = 0;
    meta.verhalten.igVeroeffentlichen = () => {
      if (++n === 2) throw new MetaFehler("Fehler", 1, null, false);
      return `m${n}`;
    };
    await taktAusfuehren(deps(db, meta));
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("unklar");
    expect(meta.aufrufe.filter((a) => a === "igVeroeffentlichen")).toHaveLength(2);
    expect(meta.aufrufe).not.toContain("igMedien");
  });

  it("Vorab-Prüfung: abgesagtes Event → fehler (Feed) bzw. Folie überspringen (Story)", async () => {
    const db = new FakeDb(post());
    db.events.get("e1")!.abgesagt = true;
    const meta = new FakeMeta();
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("fehler");
    expect(meta.aufrufe).toEqual([]);

    const folien: Folie[] = [bildFolie("e1"), bildFolie("e2")];
    const db2 = new FakeDb(post({ typ: "story", kanaele: ["instagram"], event_ids: ["e1", "e2"], folien, bilder: ["https://x/0.jpg", "https://x/1.jpg"] }));
    db2.events.set("e2", { id: "e2", titel: "Titel e2", datum: "2026-12-05", datum_bis: null, ort: "Tonhalle", abgesagt: true, abgelehnt: false });
    const meta2 = new FakeMeta();
    await taktAusfuehren(deps(db2, meta2));
    expect(db2.posts.get("p1")!.status).toBe("gepostet");
    expect(meta2.aufrufe.filter((a) => a === "igStory")).toHaveLength(1);
    expect(db2.posts.get("p1")!.ig_media_ids[1]).toBe("-");
  });

  it("Bild-Host zwischen Freigabe und Takt gesperrt → fehler, nichts gepostet", async () => {
    const db = new FakeDb(post());
    db.gesperrt.add("www.tonhalle.de");
    const meta = new FakeMeta();
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("fehler");
    expect(meta.aufrufe).toEqual([]);
  });

  it("automatische Story: Schnappschuss nur aus freigegeben → bereit", async () => {
    const db = new FakeDb(post({ typ: "story", status: "freigegeben", kanaele: ["instagram"], bilder: [] }));
    const meta = new FakeMeta();
    const b = await taktAusfuehren(deps(db, meta));
    expect(b.stories).toBe(1);
    expect(db.posts.get("p1")!.status).toBe("gepostet");
  });

  it("Facebook-Karussell: Fehlerantwort, Beitrag taucht erst später auf → nächster Takt gleicht vorher ab, kein zweiter Beitrag (Cursor 7/1)", async () => {
    const db = new FakeDb(post({ typ: "karussell", slot: "wochenende", status: "teilweise", bilder: ["https://x/1.jpg", "https://x/2.jpg"], ig_container_ids: ["c1", "c2", "k1"], ig_media_ids: ["m0"] }));
    const meta = new FakeMeta();
    meta.verhalten.fbBeitrag = fehler(4); // wiederholbar, Abgleich findet (noch) nichts
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "teilweise", versuche: 1, fb_post_id: null });
    // Meta hat den Beitrag doch angelegt – 30 Minuten vor dem nächsten Takt (alter Bezug takt_am − 60 s hätte ihn verfehlt)
    meta.beitraege = [{ id: "fb-spaet", zeit: new Date(JETZT - 30 * 60_000).toISOString(), text: "Caption  FB\n" }];
    meta.verhalten.fbBeitrag = undefined;
    await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(p).toMatchObject({ status: "gepostet", fb_post_id: "fb-spaet" });
    expect(meta.aufrufe.filter((a) => a === "fbBeitrag")).toHaveLength(1);
    expect(meta.aufrufe.filter((a) => a === "fbFoto")).toHaveLength(2); // nur im ersten Takt
  });

  it("Facebook-Feed: Abgleich vor dem ersten Versuch scheitert → nichts gepostet, später erneut", async () => {
    const db = new FakeDb(post({ status: "teilweise", ig_container_ids: ["c0"], ig_media_ids: ["m0"] }));
    const meta = new FakeMeta();
    meta.verhalten.fbBeitraege = fehler(null, true);
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "teilweise", versuche: 1 });
    expect(meta.aufrufe).not.toContain("fbFoto");
  });

  it("Facebook-Reel: Upload scheitert → Video-ID nicht gespeichert, nächster Takt startet neu (Cursor 7/2)", async () => {
    const db = new FakeDb(post({ typ: "reel", slot: "reel-wochenende", video_url: "https://x/v.mp4", ig_container_ids: ["r0"], ig_media_ids: ["m0"], status: "teilweise" }));
    const meta = new FakeMeta();
    meta.verhalten.fbReelUpload = fehler(1);
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "teilweise", versuche: 1, fb_video_id: null });
    expect(meta.aufrufe).not.toContain("fbReelFertig");
    meta.verhalten.fbReelUpload = undefined;
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "gepostet", fb_video_id: "v1", fb_post_id: "v1" });
    expect(meta.aufrufe.filter((a) => a === "fbReelStart")).toHaveLength(2);
    expect(meta.aufrufe.filter((a) => a === "fbReelUpload")).toHaveLength(2);
    expect(meta.aufrufe.filter((a) => a === "fbReelFertig")).toHaveLength(1);
  });

  it("Facebook-Reel: Upload scheitert dreimal → fehler", async () => {
    const db = new FakeDb(post({ typ: "reel", video_url: "https://x/v.mp4", ig_container_ids: ["r0"], ig_media_ids: ["m0"], status: "teilweise" }));
    const meta = new FakeMeta();
    meta.verhalten.fbReelUpload = fehler(1);
    for (let i = 0; i < 3; i++) await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "fehler", versuche: 3 });
  });

  it("Facebook-Reel: Fehler bei finish, Liste zeigt den Film erst später → unklar, kein zweites finish", async () => {
    const db = new FakeDb(post({ typ: "reel", video_url: "https://x/v.mp4", ig_container_ids: ["r0"], ig_media_ids: ["m0"], status: "teilweise" }));
    const meta = new FakeMeta();
    meta.verhalten.fbReelFertig = fehler(1);
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("unklar");
    meta.reels = [{ id: "v1", zeit: new Date(JETZT).toISOString(), text: "Caption FB" }]; // jetzt sichtbar
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!.status).toBe("unklar"); // Klärung im Admin, kein automatischer Neuversuch
    expect(meta.aufrufe.filter((a) => a === "fbReelFertig")).toHaveLength(1);
  });

  it("gefunden: fester Bezug, Leerzeichen egal, leerer Text gleicht nie ab", () => {
    const p = { geplant_fuer: "2026-12-05T09:00:00Z", takt_am: "2026-12-05T12:00:00Z" };
    const ab = Date.parse(p.geplant_fuer) - ABGLEICH_FENSTER_MS;
    expect(gefunden([{ id: "a", zeit: new Date(ab + 1000).toISOString(), text: " Hallo\n\nWelt " }], p, "Hallo Welt")).toBe("a");
    expect(gefunden([{ id: "a", zeit: new Date(ab - 1000).toISOString(), text: "Hallo Welt" }], p, "Hallo Welt")).toBeNull();
    expect(gefunden([{ id: "a", zeit: new Date(ab + 1000).toISOString(), text: null }], p, "")).toBeNull();
    expect(gefunden([{ id: "a", zeit: new Date(ab + 1000).toISOString(), text: "Anderer Text" }], p, "Hallo Welt")).toBeNull();
  });

  it("Uhrzeit seit der Freigabe geändert → Feed fehler, nichts gepostet (Cursor 8/3)", async () => {
    const db = new FakeDb(post());
    db.events.get("e1")!.uhrzeit = "21:00:00";
    const meta = new FakeMeta();
    await taktAusfuehren(deps(db, meta));
    expect(db.posts.get("p1")!).toMatchObject({ status: "fehler" });
    expect(db.verlauf).toContain("fehler:Vorab-Prüfung");
    expect(meta.aufrufe).toEqual([]);
    // gleiche Uhrzeit mit Sekunden → kein Fehler
    const db2 = new FakeDb(post());
    db2.events.get("e1")!.uhrzeit = "20:00:00";
    await taktAusfuehren(deps(db2, new FakeMeta()));
    expect(db2.posts.get("p1")!.status).toBe("gepostet");
  });

  it("automatische Story: geändertes Bild → Folie im Schnappschuss ausgelassen und nicht gepostet (Cursor 8/3)", async () => {
    const folien: Folie[] = [bildFolie("e1"), bildFolie("e2")];
    const db = new FakeDb(post({ typ: "story", status: "freigegeben", kanaele: ["instagram"], event_ids: ["e1", "e2"], folien, bilder: [] }));
    db.events.get("e1")!.bild_url = "https://www.tonhalle.de/e1.jpg";
    db.events.set("e2", { id: "e2", titel: "Titel e2", datum: "2026-12-05", datum_bis: null, ort: "Tonhalle", bild_url: "https://www.tonhalle.de/neu.jpg", abgesagt: false, abgelehnt: false });
    const meta = new FakeMeta();
    ausgelassen.length = 0;
    await taktAusfuehren(deps(db, meta));
    const p = db.posts.get("p1")!;
    expect(ausgelassen).toEqual([[1]]);
    expect(p.status).toBe("gepostet");
    expect(p.ig_media_ids[1]).toBe("-");
    expect(meta.aufrufe.filter((a) => a === "igStory")).toHaveLength(1);
  });

  it("automatische Story ohne gültige Event-Folie → fehler, kein Schnappschuss", async () => {
    const db = new FakeDb(post({ typ: "story", status: "freigegeben", kanaele: ["instagram"], bilder: [] }));
    db.events.get("e1")!.uhrzeit = "18:00";
    ausgelassen.length = 0;
    await taktAusfuehren(deps(db, new FakeMeta()));
    expect(db.posts.get("p1")!.status).toBe("fehler");
    expect(ausgelassen).toEqual([]);
  });

  it("postAbarbeiten bricht ab, wenn der Status inzwischen nicht mehr wird_gepostet ist", async () => {
    const db = new FakeDb(post({ status: "wird_gepostet" }));
    const meta = new FakeMeta();
    meta.verhalten.igBild = () => {
      db.posts.get("p1")!.status = "unklar"; // z. B. Aufräumen nach 15 Minuten
      return "c1";
    };
    const r = await postAbarbeiten(db.posts.get("p1")!, deps(db, meta), db.einst);
    expect(r).toBe("unklar");
    expect(meta.aufrufe).not.toContain("igVeroeffentlichen");
  });
});
