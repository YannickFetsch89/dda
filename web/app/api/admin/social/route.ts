// Admin-Bereich – Social (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E7, E10, E12, S8).
// GET                                          → Posts (14 Tage zurück bis 14 Tage voraus), Einstellungen, Bild-Hosts,
//                                                 befehl: ob das KI-Befehlsfeld bereit ist (Plan Folienkorrektur B)
// POST { aktion: "freigeben", id }             → Schnappschuss rendern (Dienst-Client) → admin_social_freigeben (Nutzer-Client,
//                                                 erwarteter Stand bearbeitet_am und geaendert_am, Stufe 2a F24/F28);
//                                                 scheitert eins, wird die Version gelöscht.
//                                                 Reel: 9:16-Folien des Karussells, danach Video-Bau anstoßen.
// POST { aktion: "bearbeiten", id, aenderungen, erwartet }
// POST { aktion: "verwerfen" | "neu_erzeugen" | "jetzt", id }
//                                                 „jetzt“ und „freigeben“ mit jetzt: true (Freigeben und sofort posten,
//                                                 nicht beim Reel) nur im Modus „an“ (Auftraggeber 10.12.2026)
// POST { aktion: "unklar", id, ist_online, permalink? }
// POST { aktion: "collabs", id, collabs[] }    → admin_social_collabs (Plan Erwähnungen M5, M7; ohne Rücksetzen)
// POST { aktion: "einstellungen", werte }     → modus, story_auto, facebook
// POST { aktion: "bild_host", host, nennung, gesperrt, grund?, nachweis? }
// Alle Statusänderungen laufen über die admin_social_*-Funktionen (admin_pflicht, Protokoll mit admin_id).
import { aenderungenPruefen, collabsPruefen, freigabeSperre, hinweiseFuer, type HinweisPost } from "@/lib/admin/social";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { plusTage, heuteBerlin } from "@/lib/datum";
import { jobAnstossen } from "@/lib/job-anstoss";
import { befehlBereit } from "@/lib/social/befehl-ki";
import { bildHostsLaden } from "@/lib/social/bildpruefung";
import { handleAus } from "@/lib/social/konfig";
import type { Folie } from "@/lib/social/folien";
import { formatFuer, pfadeAusUrls, pfadeLoeschen, schnappschussErstellen } from "@/lib/social/schnappschuss";
import { dienstClient } from "@/lib/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GRUENDE: Record<string, string> = {
  inzwischen_geaendert: "Der Post wurde inzwischen geändert – bitte neu laden.",
  inzwischen_neu_erzeugt: "Der Vorschlag wurde gerade neu erzeugt – bitte neu laden.",
  schnappschuss_unvollstaendig: "Nicht alle Folien konnten erzeugt werden.",
  karussell_nicht_freigegeben: "Erst das Wochenend-Karussell freigeben.",
  gesperrt: "Der Post wird gerade gepostet oder ist schon online.",
  reel_gesperrt: "Das Reel dieser Woche wird gerade gepostet oder ist schon online.",
  bild_nicht_mehr_zulaessig: "Ein Bild ist nicht mehr zulässig (gesperrt, nicht abrufbar oder zu klein) – bitte bearbeiten oder neu erzeugen.",
  fehlt: "Post nicht gefunden.",
  pruefung_rot: "Die automatische Prüfung ist rot – bitte erst den Text bearbeiten und speichern.",
  reel_events_anders: "Das Karussell hat inzwischen andere Events – bitte das Reel neu erzeugen, damit der Text passt.",
  story_ohne_collabs: "Stories haben keine Collabs.",
  zu_viele: "Höchstens 3 Collabs je Post.",
  ungueltig: "Ungültiger Instagram-Name.",
  eigenes_profil: "Das eigene Profil kann nicht Mitwirkender sein.",
  zu_oft: "Dieses Profil ist in diesen 7 Tagen schon zweimal als Collab eingeladen.",
};
const grundText = (g: unknown) => GRUENDE[String(g)] ?? `Nicht möglich (${String(g)}).`;

/** Instagram-Handles der Häuser je Post (events.ort_id → orte.instagram), für Markierungen und Collab-Vorschläge (M4, M5).
 * Fehler beim Lesen: leere Listen (die Seite soll trotzdem laden). */
async function haeuserJePost(db: SupabaseClient, posts: { id: string; event_ids?: string[] | null }[]): Promise<Record<string, string[]>> {
  const ids = [...new Set(posts.flatMap((p) => p.event_ids ?? []))];
  const ortJeEvent = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 100) {
    const r = await db.from("events").select("id, ort_id").in("id", ids.slice(i, i + 100));
    if (r.error) return {};
    for (const z of r.data ?? []) if (z.ort_id) ortJeEvent.set(String(z.id), String(z.ort_id));
  }
  const ortIds = [...new Set(ortJeEvent.values())];
  const handle = new Map<string, string>();
  for (let i = 0; i < ortIds.length; i += 100) {
    const r = await db.from("orte").select("id, instagram").in("id", ortIds.slice(i, i + 100));
    if (r.error) return {};
    for (const o of r.data ?? []) {
      const h = handleAus(o.instagram as string | null);
      if (h) handle.set(String(o.id), h.toLowerCase());
    }
  }
  const aus: Record<string, string[]> = {};
  for (const p of posts) {
    const hs = (p.event_ids ?? []).map((id) => handle.get(ortJeEvent.get(id) ?? "")).filter((h): h is string => !!h);
    aus[p.id] = [...new Set(hs)];
  }
  return aus;
}

export async function GET(request: Request) {
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    const db = admin!.db;
    const heute = heuteBerlin();
    const [posts, einst, hosts] = await Promise.all([
      db.from("social_posts").select("*").gte("tag", plusTage(heute, -14)).lte("tag", plusTage(heute, 14)).order("geplant_fuer"),
      db.from("social_einstellungen").select("modus, story_auto, facebook, wochenplan, geaendert_am").eq("id", 1).maybeSingle(),
      db.from("bild_hosts").select("*").order("host"),
    ]);
    const fehler = posts.error ?? einst.error ?? hosts.error;
    if (fehler) return adminAntwort(500, { fehler: fehler.message, code: "db" }, setCookies);
    // Hinweise auf der Karte (Stufe 2a: Layout-Folge, gleiche Zeit, Zahlen, doppelte Events)
    const hinweise = hinweiseFuer((posts.data ?? []) as HinweisPost[]);
    const haeuser = await haeuserJePost(db, (posts.data ?? []) as { id: string; event_ids?: string[] | null }[]);
    const mitHinweisen = (posts.data ?? []).map((p) => ({ ...p, hinweise: hinweise[p.id as string] ?? [], haeuser: haeuser[p.id as string] ?? [] }));
    const befehl = befehlBereit();
    return adminAntwort(200, { heute, posts: mitHinweisen, einstellungen: einst.data, bild_hosts: hosts.data ?? [], befehl: befehl.ok ? { aktiv: true } : { aktiv: false, grund: befehl.grund } }, setCookies);
  });
}

export async function POST(request: Request) {
  return adminRoute(request, {}, async ({ admin, body, setCookies }) => {
    const db = admin!.db;
    const antwort = (status: number, daten: unknown) => adminAntwort(status, daten, setCookies);
    const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
    const dienst = dienstClient();

    if (body.aktion === "einstellungen") {
      const w = (body.werte ?? {}) as Record<string, unknown>;
      const werte: Record<string, unknown> = {};
      if (w.modus === "aus" || w.modus === "vorschau" || w.modus === "an") werte.modus = w.modus;
      if (typeof w.story_auto === "boolean") werte.story_auto = w.story_auto;
      if (typeof w.facebook === "boolean") werte.facebook = w.facebook;
      const { data, error } = await db.rpc("admin_social_einstellungen", { p: werte });
      return error ? antwort(500, { fehler: error.message }) : antwort(200, { ok: true, einstellungen: data });
    }

    if (body.aktion === "bild_host") {
      const host = typeof body.host === "string" ? body.host.trim().toLowerCase() : "";
      if (!/^[a-z0-9.-]{3,200}$/.test(host)) return antwort(400, { fehler: "Ungültiger Host." });
      const { data, error } = await db.rpc("admin_social_bild_host_setzen", {
        p_host: host,
        p_nennung: typeof body.nennung === "string" ? body.nennung.slice(0, 80) : null,
        p_gesperrt: body.gesperrt === true,
        p_grund: typeof body.grund === "string" ? body.grund.slice(0, 300) : null,
        p_nachweis: typeof body.nachweis === "string" ? body.nachweis.slice(0, 300) : null,
      });
      if (error) return antwort(error.message.includes("fest_gesperrt") ? 409 : 500, { fehler: error.message.includes("fest_gesperrt") ? "Dieser Host steht auf der festen Sperrliste." : error.message });
      return antwort(200, { ok: true, host: data });
    }

    if (!id) return antwort(400, { fehler: "Ungültige ID." });

    // Sofort posten nur, wenn wirklich gepostet wird: im Modus „vorschau“ bliebe der Post liegen und ginge beim
    // Umschalten unerwartet raus
    const sofort = body.aktion === "jetzt" || (body.aktion === "freigeben" && body.jetzt === true);
    if (sofort) {
      const m = await db.from("social_einstellungen").select("modus").eq("id", 1).maybeSingle();
      if (m.error) return antwort(500, { fehler: m.error.message });
      if (m.data?.modus !== "an") return antwort(409, { fehler: "„Jetzt posten“ geht nur im Modus „an“." });
    }

    if (body.aktion === "freigeben") {
      if (!dienst) return antwort(503, { fehler: "Speicher nicht verfügbar." });
      const { data: p, error } = await db.from("social_posts").select("*").eq("id", id).maybeSingle();
      if (error || !p) return antwort(404, { fehler: grundText("fehlt") });
      if (p.status !== "vorschlag") return antwort(409, { fehler: grundText("inzwischen_geaendert") });
      if (sofort && p.typ === "reel") return antwort(409, { fehler: "Ein Reel braucht erst sein Video – freigeben, dann „Jetzt posten“, sobald es bereit ist." });
      const rot = freigabeSperre(p);
      if (rot) return antwort(409, { fehler: grundText(rot) });
      let folien = p.folien as Folie[];
      if (p.typ === "reel") {
        // Eigener 9:16-Schnappschuss aus den Folien des freigegebenen Karussells (E10, Cursor-Prüfung 6/2)
        const k = await db.from("social_posts").select("folien, status, event_ids").eq("slot", "wochenende").eq("tag", plusTage(p.tag, -1)).maybeSingle();
        if (!k.data || !["bereit", "gepostet"].includes(k.data.status)) return antwort(409, { fehler: grundText("karussell_nicht_freigegeben") });
        // Stufe 2a F14: gespeicherte event_ids vergleichen (eine Collage am Anfang ändert nichts)
        const anders = freigabeSperre(p, (k.data.event_ids as string[] | null) ?? []);
        if (anders) return antwort(409, { fehler: grundText(anders) });
        folien = k.data.folien as Folie[];
      }
      const version = Number(p.version ?? 0) + 1;
      const s = await schnappschussErstellen(dienst, id, folien, formatFuer(p.typ), version, await bildHostsLaden(dienst), new Set(), p.serie ?? null);
      if (!s.ok) {
        // Genaue Ursache mitgeben und loggen (Fehlersuche 10.12.2026: Upload-Fehler war im Admin nicht zu sehen)
        const nr = typeof s.folie === "number" ? ` (Folie ${s.folie + 1})` : "";
        console.error(`Social-Freigabe ${id}: Schnappschuss fehlgeschlagen${nr}: ${s.grund}`);
        const fehler = s.grund.startsWith("upload") ? `${grundText("schnappschuss_unvollstaendig")}${nr} Speicher meldet: ${s.grund.slice(7).trim()}` : grundText(s.grund);
        return antwort(409, { fehler, folie: s.folie });
      }
      // Fünf Parameter (Stufe 2a F24, F28): bricht ab, wenn der Job den Vorschlag seit dem Lesen neu erzeugt hat
      const r = await db.rpc("admin_social_freigeben", {
        p_id: id, p_version: version, p_bilder: s.bilder, p_erwartet: p.bearbeitet_am, p_erwartet_geaendert: p.geaendert_am,
      });
      const ok = !r.error && (r.data as { ok?: boolean } | null)?.ok === true;
      if (!ok) {
        await pfadeLoeschen(dienst, s.pfade);
        return antwort(409, { fehler: r.error ? r.error.message : grundText((r.data as { grund?: string }).grund) });
      }
      if (p.typ === "reel") jobAnstossen("social", { aktion: "reel", post: id, slot: "", dry_run: "false" });
      if (sofort) {
        const j = await db.rpc("admin_social_jetzt", { p_id: id });
        if (j.error || j.data !== true) return antwort(409, { fehler: "Freigegeben, aber „Jetzt posten“ ging nicht – Postzeit bleibt wie geplant." });
      }
      return antwort(200, { ok: true, ergebnis: r.data });
    }

    if (body.aktion === "bearbeiten") {
      const { data: p } = await db.from("social_posts").select("folien, typ").eq("id", id).maybeSingle();
      if (!p) return antwort(404, { fehler: grundText("fehlt") });
      const g = aenderungenPruefen(body.aenderungen, p.folien as Folie[], p.typ as string);
      if (!g.ok) return antwort(400, { fehler: g.fehler });
      const r = await db.rpc("admin_social_bearbeiten", { p_id: id, p_aenderungen: g.werte, p_erwartet: typeof body.erwartet === "string" ? body.erwartet : null });
      if (r.error) return antwort(500, { fehler: r.error.message });
      const d = r.data as { ok: boolean; grund?: string; alte_bilder?: string[]; alte_video_url?: string | null; reel_video_url?: string | null };
      if (!d.ok) return antwort(409, { fehler: grundText(d.grund) });
      if (dienst) await pfadeLoeschen(dienst, pfadeAusUrls([...(d.alte_bilder ?? []), d.alte_video_url, d.reel_video_url]));
      return antwort(200, { ok: true });
    }

    if (body.aktion === "collabs") {
      const g = collabsPruefen(body.collabs);
      if (!g.ok) return antwort(400, { fehler: g.fehler });
      const r = await db.rpc("admin_social_collabs", { p_id: id, p_collabs: g.collabs });
      if (r.error) return antwort(500, { fehler: r.error.message.includes("admin_social_collabs") ? "Collabs noch nicht eingerichtet (SQL database/social_erwaehnungen_2026-12-18.sql ausführen)." : r.error.message });
      const d = r.data as { ok: boolean; grund?: string; handle?: string; collabs?: string[] };
      if (!d.ok) return antwort(409, { fehler: `${grundText(d.grund)}${d.handle ? ` (@${d.handle})` : ""}` });
      return antwort(200, { ok: true, collabs: d.collabs ?? [] });
    }

    if (body.aktion === "verwerfen") {
      const r = await db.rpc("admin_social_verwerfen", { p_id: id });
      if (r.error) return antwort(500, { fehler: r.error.message });
      const d = r.data as { ok: boolean; grund?: string; alte_bilder?: string[]; alte_video_url?: string | null; reel_video_url?: string | null };
      if (!d.ok) return antwort(409, { fehler: grundText(d.grund) });
      if (dienst) await pfadeLoeschen(dienst, pfadeAusUrls([...(d.alte_bilder ?? []), d.alte_video_url, d.reel_video_url]));
      return antwort(200, { ok: true });
    }

    if (body.aktion === "neu_erzeugen") {
      const r = await db.rpc("admin_social_neu_erzeugen", { p_id: id });
      if (r.error) return antwort(500, { fehler: r.error.message });
      if (r.data !== true) return antwort(409, { fehler: "Nur Vorschläge lassen sich neu erzeugen." });
      jobAnstossen("social", { aktion: "vorschlaege", post: id, slot: "", dry_run: "false" });
      return antwort(200, { ok: true });
    }

    if (body.aktion === "jetzt") {
      const r = await db.rpc("admin_social_jetzt", { p_id: id });
      if (r.error) return antwort(500, { fehler: r.error.message });
      return r.data === true ? antwort(200, { ok: true }) : antwort(409, { fehler: "Nur bereite Posts lassen sich jetzt posten." });
    }

    if (body.aktion === "unklar") {
      const r = await db.rpc("admin_social_unklar_klaeren", {
        p_id: id,
        p_ist_online: body.ist_online === true,
        p_permalink: typeof body.permalink === "string" && /^https:\/\/(www\.)?instagram\.com\//.test(body.permalink) ? body.permalink : null,
      });
      if (r.error) return antwort(500, { fehler: r.error.message });
      return r.data === true ? antwort(200, { ok: true }) : antwort(409, { fehler: "Der Post ist nicht mehr unklar." });
    }

    return antwort(400, { fehler: "Unbekannte Aktion." });
  });
}
