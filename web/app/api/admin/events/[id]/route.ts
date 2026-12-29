// Admin-Bereich – ein Event lesen und bearbeiten (Plan Admin-Dashboard 4.4).
// POST { felder }                      → Felder ändern (Whitelist, Feldschutz, abgleich_* beim ersten Mal)
// POST { aktion: "zuruecksetzen" }     → redaktion_felder und abgleich_* leeren (Pipeline darf wieder schreiben)
// POST { aktion: "dublette", behalten } → dieses Event ist Dublette von „behalten“ (admin_dublette_zusammenlegen)
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eingabenPruefen, uhrzeitUebernehmen, updateBauen, type EventZeile } from "@/lib/admin/events";
import { protokollieren } from "@/lib/admin/protokoll";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { eventsVerwerfen, orteVerwerfen } from "@/lib/admin/seiten-verwerfen";
import { kategorieAusDb } from "@/lib/kategorien";
import { eventPfad } from "@/lib/pfade";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SPALTEN =
  "id, slug, titel, datum, datum_bis, uhrzeit, ort, adresse, stadtteil, kategorie, unterkategorie, preis, beschreibung, " +
  "bild_url, ort_id, quelle_name, quelle_url, ticket_url, abgelehnt, abgesagt, nicht_empfehlen, tipp_des_tages, highlight_der_woche, " +
  "top_event_des_monats, erstellt_am, redaktion_felder, abgleich_titel, abgleich_datum, abgleich_uhrzeit, abgleich_ort";
// Mit Zeitfenster (database/uhrzeit_hinweis_2026-11-26.sql); fehlt die Spalte noch, ohne sie
const SPALTEN_NEU = `${SPALTEN}, uhrzeit_hinweis`;
// Mit Bildausschnitt (database/event_bild_fokus_2026-12-15.sql); fehlt die Spalte noch, ohne sie
const SPALTEN_FOKUS = `${SPALTEN_NEU}, bild_fokus`;
// Mit Ende offen (database/ausstellungen_ende_offen_2026-12-18.sql); fehlt die Spalte noch, ohne sie
const SPALTEN_ENDE = `${SPALTEN_FOKUS}, ende_offen`;
// Mit Ausblick-Highlight (database/ausblick_highlights_2026-12-18.sql); fehlt die Spalte noch, ohne sie
const SPALTEN_HL = `${SPALTEN_ENDE}, ausblick_highlight`;
// Mit Ganztägig (database/ganztaegig_2026-12-21.sql); fehlt die Spalte noch, ohne sie
const SPALTEN_GZ = `${SPALTEN_HL}, ganztaegig`;

async function eventLaden(db: SupabaseClient, id: string) {
  const gz = await db.from("events").select(SPALTEN_GZ).eq("id", id).maybeSingle();
  if (!(gz.error && gz.error.message.includes("ganztaegig"))) return gz;
  const hl = await db.from("events").select(SPALTEN_HL).eq("id", id).maybeSingle();
  if (!(hl.error && hl.error.message.includes("ausblick_highlight"))) return hl;
  const ende = await db.from("events").select(SPALTEN_ENDE).eq("id", id).maybeSingle();
  if (!(ende.error && ende.error.message.includes("ende_offen"))) return ende;
  const fokus = await db.from("events").select(SPALTEN_FOKUS).eq("id", id).maybeSingle();
  if (!(fokus.error && fokus.error.message.includes("bild_fokus"))) return fokus;
  const neu = await db.from("events").select(SPALTEN_NEU).eq("id", id).maybeSingle();
  if (neu.error && neu.error.message.includes("uhrzeit_hinweis")) return db.from("events").select(SPALTEN).eq("id", id).maybeSingle();
  return neu;
}

/**
 * Gespeicherte Seiten der geänderten Events verwerfen (Plan Crawl-Geschwindigkeit E5): Einzel-, Seiten- und Slug-Tags
 * sofort, `events` mit 'max'. Der Bild-Tag bleibt sofort (Bild-Route).
 */
function cacheLeeren(ids: string[], slugs: (string | null | undefined)[], bildId: string | null) {
  eventsVerwerfen(ids, slugs);
  if (bildId) revalidateTag(`event-bild-${bildId}`, { expire: 0 });
}

export async function GET(request: Request, ctx: RouteContext<"/api/admin/events/[id]">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const { data, error } = await eventLaden(admin!.db, id);
    if (error) return adminAntwort(500, { fehler: error.message, code: "db" }, setCookies);
    if (!data) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const e = data as unknown as EventZeile & { slug: string | null; kategorie: string };
    return adminAntwort(200, { event: e, pfad: eventPfad({ id: e.id, slug: e.slug, kategorie: kategorieAusDb(e.kategorie) }) }, setCookies);
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/admin/events/[id]">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, body, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const db = admin!.db;
    const { data: bisherDaten, error: f1 } = await eventLaden(db, id);
    if (f1) return adminAntwort(500, { fehler: f1.message, code: "db" }, setCookies);
    if (!bisherDaten) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const bisher = bisherDaten as unknown as EventZeile & { slug?: string | null };

    // Redaktionsänderungen zurücksetzen
    if (body.aktion === "zuruecksetzen") {
      const update = { redaktion_felder: [], abgleich_titel: null, abgleich_datum: null, abgleich_uhrzeit: null, abgleich_ort: null };
      const { error } = await db.from("events").update(update).eq("id", id);
      if (error) return adminAntwort(500, { fehler: error.message, code: "db" }, setCookies);
      await protokollieren(db, { aktion: "event_zuruecksetzen", tabelle: "events", ziel_id: id, vorher: { redaktion_felder: bisher.redaktion_felder, abgleich_datum: bisher.abgleich_datum }, nachher: update });
      cacheLeeren([id], [bisher.slug], null);
      return adminAntwort(200, { ok: true }, setCookies);
    }

    // Als Dublette eines anderen Events markieren
    if (body.aktion === "dublette") {
      const behalten = typeof body.behalten === "string" ? body.behalten : "";
      if (!UUID.test(behalten) || behalten === id) return adminAntwort(400, { fehler: "Ungültiges Ziel-Event." }, setCookies);
      const { data: ziel } = await db.from("events").select("id, slug, kategorie, uhrzeit, quelle_name, quelle_url").eq("id", behalten).maybeSingle();
      if (!ziel?.slug) return adminAntwort(400, { fehler: "Ziel-Event hat keine Seite (kein Slug)." }, setCookies);
      const { data, error } = await db.rpc("admin_dublette_zusammenlegen", {
        p_behalten: behalten,
        p_dublette: id,
        p_ziel: eventPfad({ id: ziel.id, slug: ziel.slug, kategorie: kategorieAusDb(ziel.kategorie) }),
        // Gleiche Regel wie der Vorschlagsweg (pipeline/vorschlaege.py): Veranstalter-Uhrzeit schlägt Sammel-Quelle.
        // Die Absage der Dublette übernimmt die Funktion selbst (d.abgesagt).
        p_uhrzeit_uebernehmen: uhrzeitUebernehmen(ziel, bisher),
        p_absage: false,
      });
      if (error) return adminAntwort(400, { fehler: error.message, code: "db" }, setCookies);
      // Beide Seiten (E5-Tabelle „dublette“): die Dublette wird abgelehnt (→ 404/Weiterleitung), das behaltene Event
      // bekommt Quellen und ggf. Uhrzeit
      cacheLeeren([id, behalten], [bisher.slug, ziel.slug], behalten);
      return adminAntwort(200, { ok: true, ergebnis: data, weiter: `/admin/events/${behalten}` }, setCookies);
    }

    // Felder ändern
    const eingabe = body.felder && typeof body.felder === "object" && !Array.isArray(body.felder) ? (body.felder as Record<string, unknown>) : {};
    const pruefung = eingabenPruefen(eingabe);
    if (!pruefung.ok) return adminAntwort(400, { fehler: pruefung.fehler, code: "eingabe" }, setCookies);
    const { update, geaendert } = updateBauen(bisher, pruefung.felder);
    if (!geaendert.length) return adminAntwort(200, { ok: true, geaendert: [] }, setCookies);

    const { error } = await db.from("events").update(update).eq("id", id);
    if (error) {
      if (error.code === "23505") {
        return adminAntwort(409, { fehler: "Ein Event mit diesem Titel, Datum, Ort und dieser Uhrzeit gibt es schon. Bitte als Dublette zusammenlegen.", code: "doppelt" }, setCookies);
      }
      return adminAntwort(500, { fehler: error.message, code: "db" }, setCookies);
    }
    const vorher = Object.fromEntries(geaendert.map((f) => [f, bisher[f] ?? null]));
    await protokollieren(db, { aktion: "event_bearbeiten", tabelle: "events", ziel_id: id, vorher, nachher: update });
    cacheLeeren([id], [bisher.slug], geaendert.includes("bild_url") ? id : null);
    // Umgehängt: Programm des alten und des neuen Ortes (programmLaden trägt ort-<id>, Plan Crawl-Geschwindigkeit K2)
    if (geaendert.includes("ort_id")) orteVerwerfen([bisher.ort_id, (update as { ort_id?: string | null }).ort_id]);
    return adminAntwort(200, { ok: true, geaendert }, setCookies);
  });
}
