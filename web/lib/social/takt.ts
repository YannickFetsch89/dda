// Social-Posts: Takt – fällige Posts veröffentlichen (Plan docs/plan-social-2026-11-25.md, E9, E10, Abschnitt 8).
// Nur der Takt ruft Meta auf. Jeder Fortschritt (Container-ID, Media-ID) wird sofort gespeichert; ein erneut
// beanspruchter Post bearbeitet nur Kanäle/Folien ohne gespeicherte ID. Nach einem Veröffentlichen-Aufruf ohne Antwort
// nie ein zweiter Versuch (→ unklar); nach einer Fehlerantwort erst Abgleich, dann ggf. erneut.
import type { Folie } from "./folien";
import { folienEvents } from "./folien-events";
import { MetaFehler, type Markierung, type MetaClient, type MediaEintrag } from "./meta";
import { vorabPruefen, type EventStand } from "./pruefen";

export interface SocialPost {
  id: string;
  slot: string;
  typ: "feed" | "karussell" | "story" | "reel";
  /** Serie (Plan Stufe 2a); fehlt vor der Migration */
  serie?: string | null;
  kanaele: string[];
  geplant_fuer: string;
  tag: string;
  event_ids: string[];
  folien: Folie[];
  caption_ig: string | null;
  caption_fb: string | null;
  status: string;
  version: number;
  bilder: string[];
  video_url: string | null;
  ig_container_ids: string[];
  ig_media_ids: string[];
  ig_permalink: string | null;
  fb_post_id: string | null;
  fb_video_id: string | null;
  versuche: number;
  takt_am: string | null;
  container_seit: string | null;
  /** Mitwirkende (Collabs, Plan Erwähnungen M5); fehlt vor der Migration */
  collabs?: string[];
}

export interface Einstellungen {
  modus: "aus" | "vorschau" | "an";
  story_auto: boolean;
  facebook: boolean;
}

/** Datenbank-Zugriffe des Takts (Dienst-Client); in Tests eine Attrappe */
export interface TaktDb {
  einstellungen(): Promise<Einstellungen>;
  modusSetzen(modus: Einstellungen["modus"], grund: string): Promise<void>;
  aufraeumen(): Promise<Record<string, number>>;
  faellige(limit: number): Promise<string[]>;
  faelligeStoriesOhneSchnappschuss(limit: number): Promise<SocialPost[]>;
  beanspruchen(id: string): Promise<SocialPost | null>;
  statusSetzen(id: string, alt: string[], neu: string, felder?: Record<string, unknown>, grund?: string): Promise<boolean>;
  eventsLaden(ids: string[]): Promise<Map<string, EventStand & { titel: string }>>;
  gesperrteHosts(): Promise<Set<string>>;
  /** Instagram-Handles der Häuser je Event (orte.instagram, Plan Erwähnungen M4); fehlt → keine Markierungen */
  handlesLaden?(eventIds: string[]): Promise<Map<string, string>>;
}

export interface TaktDeps {
  db: TaktDb;
  meta: MetaClient | null;
  heute: () => string;
  jetzt: () => number;
  /** Rendert und lädt einen Schnappschuss (Story im Takt); false = gescheitert (Version schon gelöscht) */
  storySchnappschuss: (p: SocialPost, version: number, auslassen: number[]) => Promise<{ ok: true; bilder: string[] } | { ok: false; grund: string }>;
  warten?: (ms: number) => Promise<void>;
}

export const BUDGET_MS = 45_000;
export const POSTS_JE_TAKT = 3;
export const VERSUCHE_MAX = 3;
const UEBERSPRUNGEN = "-";

class Unklar extends Error {}
class Endgueltig extends Error {}
class ContainerWartet extends Error {}

const istMedia = (x: string | undefined) => !!x && x !== UEBERSPRUNGEN;

export function igFertig(p: SocialPost): boolean {
  if (p.typ === "story") return p.bilder.length > 0 && p.bilder.every((_, n) => !!p.ig_media_ids[n]);
  return istMedia(p.ig_media_ids[0]);
}

function fbAn(p: SocialPost, e: Einstellungen): boolean {
  return e.facebook && p.kanaele.includes("facebook") && p.typ !== "story";
}

function etwasOnline(p: SocialPost): boolean {
  return p.ig_media_ids.some(istMedia) || !!p.fb_post_id;
}

/** Zeitfenster des Abgleichs vor dem frühesten bekannten Zeitpunkt des Posts (Cursor-Prüfung 7) */
export const ABGLEICH_FENSTER_MS = 24 * 3_600_000;

const textNorm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();

/**
 * Abgleich (E10): Eintrag mit gleichem Text seit dem frühesten bekannten Zeitpunkt des Posts minus 24 h.
 * Fester Bezug statt takt_am (Cursor-Prüfung 7): takt_am wird bei jedem Beanspruchen neu gesetzt, ein früherer Takt
 * kann aber schon gepostet haben. „Jetzt posten“ verschiebt geplant_fuer – das 24-h-Fenster fängt das ab.
 * Leerer Text gleicht nie ab (sonst träfe jeder Beitrag ohne Text).
 */
export function gefunden(liste: MediaEintrag[], p: Pick<SocialPost, "geplant_fuer" | "takt_am">, text: string | null): string | null {
  const t = textNorm(text);
  if (!t) return null;
  const zeiten = [Date.parse(p.geplant_fuer), p.takt_am ? Date.parse(p.takt_am) : NaN].filter((z) => !Number.isNaN(z));
  const ab = zeiten.length ? Math.min(...zeiten) - ABGLEICH_FENSTER_MS : 0;
  const treffer = liste.find((m) => Date.parse(m.zeit) >= ab && textNorm(m.text) === t);
  return treffer?.id ?? null;
}

/** Reel-Upload gescheitert: nichts veröffentlicht, im nächsten Takt neu starten (Cursor-Prüfung 7) */
class UploadFehler extends Error {}

// ── Markierungen und Mitwirkende (Plan docs/plan-social-erwaehnungen-2026-12-18.md, M4, M5, M7) ──
/** Position der Markierung: unten Mitte, wo die Ortszeile der Folie steht */
export const MARKIERUNG_POS = { x: 0.5, y: 0.85 } as const;
/** Reel: Markierungen nur als Namen, höchstens so viele verschiedene Häuser */
export const REEL_MARKIERUNGEN_MAX = 5;
export const MITWIRKENDE_MAX = 3;

/** Haus je Folie (höchstens eines, M7): das erste Event der Folie mit Handle; Titel- und Schlussfolie ohne */
export function markierungenJeFolie(folien: Folie[], handles: Map<string, string>): (string | null)[] {
  return folien.map((f) => {
    if (f.art === "titel" || f.art === "schluss") return null;
    for (const e of folienEvents(f)) {
      const h = handles.get(e.event_id);
      if (h) return h;
    }
    return null;
  });
}

/** Mitwirkende eines Posts: nur Feed, Karussell, Reel (Stories haben keine), höchstens 3 */
export function mitwirkendeFuer(p: Pick<SocialPost, "typ" | "collabs">): string[] {
  if (p.typ === "story") return [];
  return [...new Set((p.collabs ?? []).map((h) => h.trim().replace(/^@/, "").toLowerCase()).filter((h) => /^[a-z0-9._]{1,30}$/.test(h)))].slice(0, MITWIRKENDE_MAX);
}

/** Fehler, bei dem ein Container ohne Markierungen/Mitwirkende neu versucht wird: klare Ablehnung durch Meta */
function zusatzAbgelehnt(f: unknown): f is MetaFehler {
  return f instanceof MetaFehler && !f.token && !f.ohneAntwort && !f.wiederholbar;
}

/** Postet einen beanspruchten Post (Status wird_gepostet) so weit wie möglich und setzt den Endstatus. */
export async function postAbarbeiten(start: SocialPost, d: TaktDeps, e: Einstellungen): Promise<string> {
  const p: SocialPost = { ...start, ig_container_ids: [...start.ig_container_ids], ig_media_ids: [...start.ig_media_ids] };
  const meta = d.meta!;
  const warten = d.warten ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const speichern = async (felder: Record<string, unknown>) => {
    const ok = await d.db.statusSetzen(p.id, ["wird_gepostet"], "wird_gepostet", felder);
    if (!ok) throw new Unklar("Status nicht mehr wird_gepostet");
  };

  // Vorab-Prüfung nur vor dem ersten Kanal (E10)
  if (!p.ig_media_ids.length && !p.ig_container_ids.length && !p.fb_post_id && !p.fb_video_id) {
    const v = vorabPruefen(p.typ, p.folien, await d.db.eventsLaden(p.event_ids), await d.db.gesperrteHosts(), d.heute());
    if (!v.ok) {
      await d.db.statusSetzen(p.id, ["wird_gepostet"], "fehler", { fehler: v.grund }, "Vorab-Prüfung");
      return "fehler";
    }
    if (v.ueberspringen.length) {
      for (const n of v.ueberspringen) p.ig_media_ids[n] = UEBERSPRUNGEN;
      for (let n = 0; n < p.bilder.length; n++) p.ig_media_ids[n] ??= "";
      await speichern({ ig_media_ids: p.ig_media_ids });
    }
  }

  const containerBereit = async (id: string) => {
    for (let i = 0; i < 6; i++) {
      const s = await meta.igContainerStatus(id);
      if (s === "FINISHED" || s === "PUBLISHED") return;
      if (s === "ERROR" || s === "EXPIRED") throw new Endgueltig(`Container ${s}`);
      await warten(3000);
    }
    throw new MetaFehler("Container nicht fertig", 4, null, false); // später erneut
  };

  const igVeroeffentlichen = async (container: string, abgleich: boolean): Promise<string> => {
    try {
      return await meta.igVeroeffentlichen(container);
    } catch (f) {
      if (!(f instanceof MetaFehler) || f.ohneAntwort || !abgleich) throw new Unklar(`Instagram: ${f instanceof Error ? f.message : f}`);
      let liste: MediaEintrag[];
      try {
        liste = await meta.igMedien();
      } catch {
        throw new Unklar("Instagram: Abgleich nicht möglich");
      }
      const id = gefunden(liste, p, p.caption_ig);
      if (id) return id;
      throw f;
    }
  };

  // Markierungen und Mitwirkende (M4, M5): ein Fehler beim Laden oder eine Ablehnung durch Meta verhindert den Post nie
  const hinweise: string[] = [];
  let jeFolie: (string | null)[] = [];
  if (!igFertig(p) && d.db.handlesLaden) {
    try {
      jeFolie = markierungenJeFolie(p.folien, await d.db.handlesLaden(p.event_ids));
    } catch (f) {
      hinweise.push(`Häuser nicht geladen (${f instanceof Error ? f.message : f})`);
    }
  }
  const markierung = (n: number): Markierung[] | undefined => (jeFolie[n] ? [{ username: jeFolie[n]!, ...MARKIERUNG_POS }] : undefined);
  const mitwirkende = mitwirkendeFuer(p);
  /** Container mit Zusatz anlegen; lehnt Meta ab, einmal ohne Zusatz (Container anlegen veröffentlicht nichts) */
  const mitZusatz = async (mit: (() => Promise<string>) | null, ohne: () => Promise<string>): Promise<string> => {
    if (!mit) return ohne();
    try {
      return await mit();
    } catch (f) {
      if (!zusatzAbgelehnt(f)) throw f;
      hinweise.push(f.message);
      return ohne();
    }
  };

  try {
    // ── Instagram ──
    if (!igFertig(p)) {
      if (p.typ === "feed") {
        const zusatz = { markierungen: markierung(0), mitwirkende };
        const c =
          p.ig_container_ids[0] ||
          (await mitZusatz(zusatz.markierungen || mitwirkende.length ? () => meta.igBild(p.bilder[0], p.caption_ig, false, zusatz) : null, () => meta.igBild(p.bilder[0], p.caption_ig)));
        if (!p.ig_container_ids[0]) await speichern({ ig_container_ids: (p.ig_container_ids = [c]) });
        await containerBereit(c);
        const m = await igVeroeffentlichen(c, true);
        await speichern({ ig_media_ids: (p.ig_media_ids = [m]) });
      } else if (p.typ === "karussell") {
        for (let n = 0; n < p.bilder.length; n++) {
          if (p.ig_container_ids[n]) continue;
          const m = markierung(n);
          p.ig_container_ids[n] = await mitZusatz(m ? () => meta.igBild(p.bilder[n], null, true, { markierungen: m }) : null, () => meta.igBild(p.bilder[n], null, true));
          await speichern({ ig_container_ids: p.ig_container_ids });
        }
        const kinder = p.ig_container_ids.slice(0, p.bilder.length);
        let eltern = p.ig_container_ids[p.bilder.length];
        if (!eltern) {
          eltern = await mitZusatz(mitwirkende.length ? () => meta.igKarussell(kinder, p.caption_ig ?? "", mitwirkende) : null, () => meta.igKarussell(kinder, p.caption_ig ?? ""));
          p.ig_container_ids[p.bilder.length] = eltern;
          await speichern({ ig_container_ids: p.ig_container_ids });
        }
        await containerBereit(eltern);
        const m = await igVeroeffentlichen(eltern, true);
        await speichern({ ig_media_ids: (p.ig_media_ids = [m]) });
      } else if (p.typ === "story") {
        for (let n = 0; n < p.bilder.length; n++) {
          if (p.ig_media_ids[n]) continue;
          if (p.bilder[n] === UEBERSPRUNGEN) {
            // im Schnappschuss ausgelassen (Cursor-Prüfung 8/3)
            p.ig_media_ids[n] = UEBERSPRUNGEN;
            await speichern({ ig_media_ids: p.ig_media_ids });
            continue;
          }
          if (!p.ig_container_ids[n]) {
            const m = markierung(n);
            p.ig_container_ids[n] = await mitZusatz(m ? () => meta.igStory(p.bilder[n], m) : null, () => meta.igStory(p.bilder[n]));
            await speichern({ ig_container_ids: p.ig_container_ids });
          }
          await containerBereit(p.ig_container_ids[n]);
          // Stories: kein Abgleich möglich (Cursor-Prüfung 4/2) → jede Fehlerantwort beim Veröffentlichen ist „unklar“
          p.ig_media_ids[n] = await igVeroeffentlichen(p.ig_container_ids[n], false);
          await speichern({ ig_media_ids: p.ig_media_ids });
        }
      } else {
        // Reel: Container über mehrere Takte (container_wartet), E10
        if (!p.video_url) throw new Endgueltig("Reel ohne Video");
        let c = p.ig_container_ids[0];
        if (!c) {
          const namen = [...new Set(jeFolie.filter((h): h is string => !!h))].slice(0, REEL_MARKIERUNGEN_MAX);
          const zusatz = { markierungen: namen.map((username) => ({ username })), mitwirkende };
          const video = p.video_url;
          c = await mitZusatz(namen.length || mitwirkende.length ? () => meta.igReel(video, p.bilder[0], p.caption_ig ?? "", zusatz) : null, () => meta.igReel(video, p.bilder[0], p.caption_ig ?? ""));
          p.container_seit = new Date(d.jetzt()).toISOString();
          await speichern({ ig_container_ids: (p.ig_container_ids = [c]), container_seit: p.container_seit });
        }
        const s = await meta.igContainerStatus(c);
        if (s === "IN_PROGRESS") throw new ContainerWartet();
        if (s !== "FINISHED") throw new Endgueltig(`Reel-Container ${s || "ohne Status"}`);
        const m = await igVeroeffentlichen(c, true);
        await speichern({ ig_media_ids: (p.ig_media_ids = [m]) });
      }
      if (p.typ !== "story") {
        const link = await meta.igPermalink(p.ig_media_ids[0]);
        if (link) await speichern({ ig_permalink: link });
      }
    }

    // ── Facebook ──
    if (fbAn(p, e) && !p.fb_post_id) {
      const text = p.caption_fb ?? p.caption_ig ?? "";
      const fbVeroeffentlichen = async (aufruf: () => Promise<string>, abgleich: () => Promise<string | null>): Promise<string> => {
        try {
          return await aufruf();
        } catch (f) {
          if (!(f instanceof MetaFehler) || f.ohneAntwort) throw new Unklar(`Facebook: ${f instanceof Error ? f.message : f}`);
          let id: string | null;
          try {
            id = await abgleich();
          } catch {
            throw new Unklar("Facebook: Abgleich nicht möglich");
          }
          if (id) return id;
          throw f;
        }
      };
      if (p.typ === "reel") {
        if (!p.fb_video_id) {
          // Video-ID erst nach gelungenem Upload speichern (Cursor-Prüfung 7): scheitert der Upload, startet der nächste
          // Takt neu; ein liegengebliebener Start ohne Video wird nie veröffentlicht.
          const s = await meta.fbReelStart();
          try {
            await meta.fbReelUpload(s.uploadUrl, p.video_url!);
          } catch (f) {
            if (f instanceof MetaFehler && f.token) throw f;
            throw new UploadFehler(`Facebook-Reel-Upload: ${f instanceof Error ? f.message : f}`);
          }
          await speichern({ fb_video_id: (p.fb_video_id = s.videoId) });
        }
        const vid = p.fb_video_id;
        await fbVeroeffentlichen(
          async () => {
            await meta.fbReelFertig(vid, text);
            return vid;
          },
          async () => {
            const liste = await meta.fbReels();
            if (liste.some((r) => r.id === vid) || gefunden(liste, p, text)) return vid;
            // Reel nicht (noch nicht) in der Liste: nie ein zweites finish (Cursor-Prüfung 5)
            throw new Unklar("Facebook-Reel: nicht in der Liste");
          },
        );
        await speichern({ fb_post_id: (p.fb_post_id = vid) });
      } else {
        const abgleich = async () => gefunden(await meta.fbBeitraege(), p, text);
        // Vor jedem Versuch abgleichen (Cursor-Prüfung 7): ein früherer Takt kann trotz Fehlerantwort gepostet haben.
        // Scheitert dieser Abruf, geht der Fehler den normalen Weg (wiederholbar → nächster Takt), gepostet wird nichts.
        const schonDa = await abgleich();
        let id: string;
        if (schonDa) {
          id = schonDa;
        } else if (p.typ === "feed") {
          id = await fbVeroeffentlichen(() => meta.fbFoto(p.bilder[0], text, true), abgleich);
        } else {
          const fotos: string[] = [];
          for (const b of p.bilder) fotos.push(await meta.fbFoto(b, null, false));
          id = await fbVeroeffentlichen(() => meta.fbBeitrag(text, fotos), abgleich);
        }
        await speichern({ fb_post_id: (p.fb_post_id = id) });
      }
    }

    // Alte Meldung (z. B. „Aufruf abgebrochen“ aus unklar) löschen: der Post ist jetzt vollständig online
    // Abgelehnte Markierungen/Mitwirkende bleiben als Hinweis sichtbar (M2)
    const hinweis = hinweise.length ? `Ohne Markierungen/Collabs gepostet: ${hinweise.join("; ").slice(0, 300)}` : null;
    await d.db.statusSetzen(p.id, ["wird_gepostet"], "gepostet", { gepostet_am: new Date(d.jetzt()).toISOString(), fehler: hinweis }, "gepostet");
    return "gepostet";
  } catch (f) {
    if (f instanceof ContainerWartet) {
      await d.db.statusSetzen(p.id, ["wird_gepostet"], "container_wartet", {}, "Reel-Container in Arbeit");
      return "container_wartet";
    }
    if (f instanceof Unklar) {
      await d.db.statusSetzen(p.id, ["wird_gepostet"], "unklar", { fehler: f.message }, "unklar");
      return "unklar";
    }
    const zurueck = etwasOnline(p) ? "teilweise" : "bereit";
    if (f instanceof MetaFehler && f.token) {
      // Token-Fehler 190 (E13, Cursor 3/13): Post zurücksetzen, dann Modus „vorschau“
      await d.db.statusSetzen(p.id, ["wird_gepostet"], zurueck, { fehler: "Meta-Token ungültig" }, "Token 190");
      await d.db.modusSetzen("vorschau", "Meta-Token ungültig (190)");
      return "token";
    }
    const text = f instanceof Error ? f.message : String(f);
    if (((f instanceof MetaFehler && f.wiederholbar) || f instanceof UploadFehler) && p.versuche + 1 < VERSUCHE_MAX) {
      await d.db.statusSetzen(p.id, ["wird_gepostet"], zurueck, { fehler: text, versuche: p.versuche + 1 }, "erneut im nächsten Takt");
      return zurueck;
    }
    await d.db.statusSetzen(p.id, ["wird_gepostet"], "fehler", { fehler: text, versuche: p.versuche + 1 }, "Fehler");
    return "fehler";
  }
}

export interface TaktBericht {
  modus: string;
  aufgeraeumt: Record<string, number>;
  stories: number;
  posts: { id: string; ergebnis: string }[];
  hinweis?: string;
}

/** Ein Takt (Abschnitt 8, Punkte 1–5). */
export async function taktAusfuehren(d: TaktDeps): Promise<TaktBericht> {
  const start = d.jetzt();
  const e = await d.db.einstellungen();
  const bericht: TaktBericht = { modus: e.modus, aufgeraeumt: await d.db.aufraeumen(), stories: 0, posts: [] };
  if (e.modus !== "an") return bericht; // aus/vorschau: nur aufräumen (E9)
  if (!d.meta) return { ...bericht, hinweis: "Meta-Zugang fehlt" };

  // Fällige automatische Stories: erst wenn jede Folie hochgeladen ist → bereit (Cursor-Prüfung 6, Befund 5)
  for (const s of await d.db.faelligeStoriesOhneSchnappschuss(POSTS_JE_TAKT)) {
    if (d.jetzt() - start > BUDGET_MS) break;
    // Vorab-Prüfung vor dem Schnappschuss: geänderte (Uhrzeit, Bild) oder ungültige Folien gar nicht erst rendern
    // (Cursor-Prüfung 8/3); ohne gültige Event-Folie wird die Story „fehler“
    const v = vorabPruefen("story", s.folien, await d.db.eventsLaden(s.event_ids), await d.db.gesperrteHosts(), d.heute());
    if (!v.ok) {
      await d.db.statusSetzen(s.id, ["freigegeben"], "fehler", { fehler: v.grund }, "Vorab-Prüfung");
      continue;
    }
    const version = s.version + 1;
    const r = await d.storySchnappschuss(s, version, v.ueberspringen);
    if (r.ok && (await d.db.statusSetzen(s.id, ["freigegeben"], "bereit", { bilder: r.bilder, version }, "Schnappschuss"))) bericht.stories++;
  }

  let token = false;
  for (const id of await d.db.faellige(POSTS_JE_TAKT)) {
    if (token || d.jetzt() - start > BUDGET_MS) break;
    const p = await d.db.beanspruchen(id);
    if (!p) continue; // ein anderer Takt war schneller
    const ergebnis = await postAbarbeiten(p, d, e);
    bericht.posts.push({ id, ergebnis });
    if (ergebnis === "token") token = true;
  }
  return bericht;
}
