// Social-Posts: Datenbank-Zugriffe des Takts über den Dienst-Client und die SQL-Funktionen aus
// database/social_2026-11-30.sql (social_aufraeumen, social_faellige, social_beanspruchen, social_status_setzen).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { handleAus } from "./konfig";
import type { EventStand } from "./pruefen";
import type { Einstellungen, SocialPost, TaktDb } from "./takt";

function fehlerWerfen(was: string, error: { message: string } | null) {
  if (error) throw new Error(`${was}: ${error.message}`);
}

export function postAusZeile(z: Record<string, unknown>): SocialPost {
  const liste = (w: unknown) => (Array.isArray(w) ? (w as string[]) : []);
  return {
    id: String(z.id),
    slot: String(z.slot),
    typ: z.typ as SocialPost["typ"],
    kanaele: liste(z.kanaele),
    geplant_fuer: String(z.geplant_fuer),
    tag: String(z.tag),
    event_ids: liste(z.event_ids),
    folien: (Array.isArray(z.folien) ? z.folien : []) as SocialPost["folien"],
    caption_ig: (z.caption_ig as string | null) ?? null,
    caption_fb: (z.caption_fb as string | null) ?? null,
    status: String(z.status),
    version: Number(z.version ?? 0),
    bilder: liste(z.bilder),
    video_url: (z.video_url as string | null) ?? null,
    ig_container_ids: liste(z.ig_container_ids),
    ig_media_ids: liste(z.ig_media_ids),
    ig_permalink: (z.ig_permalink as string | null) ?? null,
    fb_post_id: (z.fb_post_id as string | null) ?? null,
    fb_video_id: (z.fb_video_id as string | null) ?? null,
    versuche: Number(z.versuche ?? 0),
    takt_am: (z.takt_am as string | null) ?? null,
    container_seit: (z.container_seit as string | null) ?? null,
    collabs: liste(z.collabs),
  };
}

export function taktDb(db: SupabaseClient): TaktDb {
  return {
    async einstellungen() {
      const { data, error } = await db.from("social_einstellungen").select("modus, story_auto, facebook").eq("id", 1).maybeSingle();
      fehlerWerfen("social_einstellungen", error);
      return (data as Einstellungen | null) ?? { modus: "aus", story_auto: false, facebook: false };
    },
    async modusSetzen(modus) {
      const { error } = await db.from("social_einstellungen").update({ modus, geaendert_am: new Date().toISOString() }).eq("id", 1);
      fehlerWerfen("Modus setzen", error);
    },
    async aufraeumen() {
      const { data, error } = await db.rpc("social_aufraeumen");
      fehlerWerfen("social_aufraeumen", error);
      return (data as Record<string, number>) ?? {};
    },
    async faellige(limit) {
      const { data, error } = await db.rpc("social_faellige", { p_limit: limit });
      fehlerWerfen("social_faellige", error);
      return (data as string[] | null) ?? [];
    },
    async faelligeStoriesOhneSchnappschuss(limit) {
      const { data, error } = await db
        .from("social_posts")
        .select("*")
        .eq("typ", "story")
        .eq("status", "freigegeben")
        .lte("geplant_fuer", new Date().toISOString())
        .order("geplant_fuer")
        .limit(limit);
      fehlerWerfen("Stories laden", error);
      return (data ?? []).map((z) => postAusZeile(z as Record<string, unknown>));
    },
    async beanspruchen(id) {
      const { data, error } = await db.rpc("social_beanspruchen", { p_id: id });
      fehlerWerfen("social_beanspruchen", error);
      return data ? postAusZeile(data as Record<string, unknown>) : null;
    },
    async statusSetzen(id, alt, neu, felder = {}, grund) {
      const { data, error } = await db.rpc("social_status_setzen", { p_id: id, p_alt: alt, p_neu: neu, p_felder: felder, p_grund: grund ?? null });
      fehlerWerfen("social_status_setzen", error);
      return data === true;
    },
    async eventsLaden(ids) {
      const aus = new Map<string, EventStand & { titel: string }>();
      if (!ids.length) return aus;
      const { data, error } = await db.from("events").select("id, titel, datum, datum_bis, uhrzeit, ort, bild_url, abgesagt, abgelehnt").in("id", ids);
      fehlerWerfen("Events laden", error);
      for (const z of data ?? []) aus.set(String(z.id), { ...(z as EventStand & { titel: string }), abgesagt: !!z.abgesagt, abgelehnt: !!z.abgelehnt });
      return aus;
    },
    async gesperrteHosts() {
      const { data, error } = await db.from("bild_hosts").select("host").eq("gesperrt", true);
      fehlerWerfen("bild_hosts", error);
      return new Set((data ?? []).map((z) => String(z.host)));
    },
    async handlesLaden(ids) {
      // Event → Ort → orte.instagram (Plan Erwähnungen M4); beim Posten frisch gelesen, damit später bestätigte
      // Handles auch in schon freigegebenen Posts markiert werden
      const aus = new Map<string, string>();
      if (!ids.length) return aus;
      const ev = await db.from("events").select("id, ort_id").in("id", ids);
      fehlerWerfen("Events (Orte) laden", ev.error);
      const ortIds = [...new Set((ev.data ?? []).map((z) => z.ort_id as string | null).filter((x): x is string => !!x))];
      if (!ortIds.length) return aus;
      const orte = await db.from("orte").select("id, instagram").in("id", ortIds);
      fehlerWerfen("Orte laden", orte.error);
      const handle = new Map((orte.data ?? []).map((o) => [String(o.id), handleAus(o.instagram as string | null)]));
      for (const z of ev.data ?? []) {
        const h = z.ort_id ? handle.get(String(z.ort_id)) : null;
        if (h) aus.set(String(z.id), h);
      }
      return aus;
    },
  };
}
