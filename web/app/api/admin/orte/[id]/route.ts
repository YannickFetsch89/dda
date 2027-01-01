// Admin-Bereich – ein Ort lesen und bearbeiten (Plan Admin-Dashboard 4.7, Stufe 3a).
// GET                                                  → Ort, Säle, Weiterleitungen, kommende Events
// POST { felder }                                      → Stammdaten (Whitelist, UPDATE über Policy orte_admin_aendern)
// POST { aktion: "score", score, grund }               → admin_ort_score_setzen
// POST { aktion: "text", text, quellen, freigeben }    → admin_ort_text_speichern (nur Spielstätten)
// POST { aktion: "schliessen", ziel, grund, loeschen } → admin_ort_schliessen (mit Weiterleitung)
// POST { aktion: "zusammenlegen", nach, grund }        → admin_ort_zusammenlegen (dieser Ort geht in „nach“ auf)
// POST { aktion: "zuordnung_loesen", event }           → admin_ort_zuordnung_loesen
// GET ?vergangene=1 → statt der kommenden die letzten 100 Events (auch alte Zuordnungen lösen, Cursor 3a Befund 4)
// Stufe 3b (database/admin_guides_2026-11-23.sql):
// POST { aktion: "bild", bild: {art, google_foto?, bild_url?, bild_attribution?, bild_link?} } → admin_ort_bild_setzen
//   (bei art google rechnet die Route den Abdruck selbst, database/orte_foto_abdruck_2026-12-29.sql)
// POST { aktion: "bild_fokus", fokus }                → admin_ort_bild_fokus
// POST { aktion: "club", club, grund? }               → admin_club_setzen (freigeben, freigabe_entziehen, aus_hub, in_hub)
// POST { aktion: "wm", wm, wert? }                    → admin_wm_setzen (rang, ausschliessen, einschliessen, freischalten)
// POST { aktion: "spielplatz", spielplatz, wert? }    → admin_spielplatz_setzen (bestaetigen, …, freischalten)
// Instagram (database/orte_instagram_2026-12-17.sql, Plan docs/plan-orte-instagram-2026-12-16.md 4.4):
// POST { aktion: "instagram", instagram, handle? }    → admin_ort_instagram (uebernehmen, verwerfen, alle_verwerfen)
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aenderungen, instagramHandle, KAPAZITAET_FELDER, OHNE_KAPAZITAET, oeffentlicherPfad, ortKopf, stammdatenPruefen, STAMMDATEN_FELDER, textPruefen, weitereNamen } from "@/lib/admin/orte";
import { FOTO_NAME } from "@/lib/admin/guides";
import { protokollieren } from "@/lib/admin/protokoll";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { eventsVerwerfen, orteVerwerfen, sammelTagNotfall } from "@/lib/admin/seiten-verwerfen";
import { EVENTS_CACHE_TAG } from "@/lib/daten";
import { abdruckVonGoogle } from "@/lib/foto-abdruck";
import { fotoIntern } from "@/lib/foto-intern";
import { heuteBerlin } from "@/lib/datum";
import { MIN_QUALITAETS_SCORE } from "@/lib/orte";
import { orteZwischenspeicherVerwerfen } from "@/lib/pfad-pruefung";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SPALTEN =
  "id, name, slug, typ, untertitel, beschreibung, highlight, adresse, stadtteil, latitude, longitude, bild_url, " +
  "bild_attribution, preis_niveau, oeffnungszeiten, webseite, telefon, instagram, google_place_id, google_rating, " +
  "qualitaets_score, sortierung, aktiv, parent_id, erstellt_am, aktualisiert_am, " +
  "spielstaette:extras->spielstaette, club:extras->club, club_score:extras->club_score, " +
  "club_freigegeben:extras->club_freigegeben, auch_club:extras->auch_club, kein_club:extras->kein_club, " +
  "score_manuell:extras->score_manuell, google_foto:extras->google_foto, bild_fokus:extras->bild_fokus, " +
  "bild_link:extras->bild_link, foto_manuell:extras->foto_manuell, foto_version:extras->foto_version, " +
  "unterart:extras->unterart, vorher_typ:extras->vorher_typ, weihnachtsmarkt:extras->weihnachtsmarkt, " +
  "spielplatz:extras->spielplatz, ddd_wertung:extras->ddd_wertung, " +
  "foto_neu_waehlen:extras->foto_neu_waehlen, zweit_name:extras->bild_zweit->google_foto->>name, " +
  "bilder_weitere_roh:extras->bilder_weitere, " +
  "instagram_kandidaten:extras->instagram_kandidaten, instagram_verworfen:extras->instagram_verworfen";

// Ortsgröße (database/ausblick_highlights_2026-12-18.sql); fehlen die Spalten noch, lädt der Admin ohne sie
const MIT_KAPAZITAET = `${SPALTEN}, ${KAPAZITAET_FELDER.join(", ")}`;
const fehltKapazitaet = (f: { message: string } | null) => !!f && f.message.includes("kapazitaet");

const CLUB_AKTIONEN = ["freigeben", "freigabe_entziehen", "aus_hub", "in_hub"];
const WM_AKTIONEN = ["rang", "ausschliessen", "einschliessen", "freischalten"];
const INSTAGRAM_AKTIONEN = ["uebernehmen", "verwerfen", "alle_verwerfen"];
const SPIELPLATZ_AKTIONEN = ["bestaetigen", "bestaetigung_entziehen", "ausschliessen", "einschliessen", "freischalten"];

type OrtZeile = Record<string, unknown> & { id: string; slug: string; typ: string; aktiv: boolean | null; qualitaets_score: number | null; stadtteil: string | null };

/**
 * Gespeicherte Seiten verwerfen (Plan Crawl-Geschwindigkeit E5): die geänderten Orte (Einzel-, Seiten-, Slug-Tag sofort,
 * `orte` 'max'), ggf. betroffene Events (`events` 'max'). `eventIds === null`: Events betroffen, aber nicht ermittelbar
 * → Notfall auf den Sammel-Tag `events`.
 */
function cacheLeeren(ortIds: (string | null)[], ortSlugs: (string | null)[], eventIds?: string[] | null) {
  orteVerwerfen(ortIds, ortSlugs);
  // Der Proxy merkt sich /orte- und Guide-Entscheidungen bis zu 10 Minuten (Cursor-Prüfung 3a, Befund 1)
  orteZwischenspeicherVerwerfen();
  if (eventIds === null) sammelTagNotfall(EVENTS_CACHE_TAG, "Events des Ortes nicht lesbar");
  else if (eventIds) eventsVerwerfen(eventIds);
}

/** Slug eines zweiten Ortes (Ziel beim Schließen/Zusammenlegen) für den Slug-Tag (Cursor CA5); Lesefehler → null. */
async function ortSlug(db: SupabaseClient, ortId: string | null): Promise<string | null> {
  if (!ortId) return null;
  const { data, error } = await db.from("orte").select("slug").eq("id", ortId).maybeSingle();
  if (error) console.warn(`Slug des Ortes ${ortId} nicht lesbar: ${error.message}`);
  return typeof data?.slug === "string" ? data.slug : null;
}

/**
 * IDs aller Events eines Ortes (vor Schließen/Zusammenlegen, E5-Tabelle). Ohne Obergrenze, seitenweise wie die
 * Event-Lader (1.000 je Abfrage). Lesefehler → null (dann Notfall).
 */
async function ortEventIds(db: SupabaseClient, ortId: string): Promise<string[] | null> {
  const ids: string[] = [];
  for (let von = 0; ; von += 1000) {
    const { data, error } = await db.from("events").select("id").eq("ort_id", ortId).order("id").range(von, von + 999);
    if (error) {
      console.warn(`Events des Ortes ${ortId} nicht lesbar: ${error.message}`);
      return null;
    }
    for (const z of data ?? []) ids.push(String(z.id));
    if (!data || data.length < 1000) return ids;
  }
}

function kopfAus(z: OrtZeile) {
  return ortKopf({
    typ: z.typ,
    aktiv: z.aktiv,
    qualitaets_score: z.qualitaets_score,
    stadtteil: z.stadtteil,
    extras_kopf: { club: z.club, club_score: z.club_score, club_freigegeben: z.club_freigegeben, auch_club: z.auch_club, kein_club: z.kein_club },
  });
}

export async function GET(request: Request, ctx: RouteContext<"/api/admin/orte/[id]">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const db = admin!.db;
    let { data, error } = await db.from("orte").select(MIT_KAPAZITAET).eq("id", id).maybeSingle();
    if (fehltKapazitaet(error)) ({ data, error } = await db.from("orte").select(SPALTEN).eq("id", id).maybeSingle());
    if (error) return adminAntwort(500, { fehler: error.message, code: "db" }, setCookies);
    if (!data) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const ort = data as unknown as OrtZeile;
    ort.google_foto = fotoIntern(ort.google_foto);   // Abdruck und name_datum bleiben intern (Plan Fingerabdruck N9)
    // Zusatzbilder nur als Namen (Markierungen weitere:n, Plan S4); die Einträge selbst gehen nicht an den Browser
    ort.weitere_namen = weitereNamen(ort.bilder_weitere_roh);
    delete ort.bilder_weitere_roh;
    const heute = heuteBerlin(new Date());
    const vergangene = new URL(request.url).searchParams.get("vergangene") === "1";
    const eventAbfrage = db
      .from("events")
      .select("id, titel, datum, datum_bis, uhrzeit, ort, abgelehnt, abgesagt, quelle_name", { count: "exact" })
      .eq("ort_id", id);
    const [haus, saele, weiterAufMich, eigeneWeiter, events] = await Promise.all([
      ort.parent_id ? db.from("orte").select("id, name, slug, aktiv").eq("id", String(ort.parent_id)).maybeSingle() : Promise.resolve({ data: null }),
      db.from("orte").select("id, name, slug, aktiv").eq("parent_id", id).order("name"),
      db.from("ort_weiterleitungen").select("alter_slug, grund, erstellt_am").eq("ziel_ort_id", id).order("alter_slug"),
      db.from("ort_weiterleitungen").select("alter_slug, ziel_ort_id, grund").eq("alter_slug", ort.slug).maybeSingle(),
      vergangene
        ? eventAbfrage.order("datum", { ascending: false }).limit(100)
        : eventAbfrage.or(`datum.gte.${heute},datum_bis.gte.${heute}`).order("datum").limit(60),
    ]);
    return adminAntwort(
      200,
      {
        ort,
        pfad: oeffentlicherPfad(ort.slug, kopfAus(ort)),
        haus: haus.data ?? null,
        saele: saele.data ?? [],
        weiterleitungen: weiterAufMich.data ?? [],
        eigeneWeiterleitung: eigeneWeiter.data ?? null,
        events: events.data ?? [],
        eventsGesamt: events.count ?? 0,
        vergangene,
      },
      setCookies,
    );
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/admin/orte/[id]">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, body, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const db = admin!.db;
    const fehler = (e: { message: string }) => adminAntwort(400, { fehler: e.message, code: "db" }, setCookies);
    let { data: bisherDaten, error: f1 } = await db.from("orte").select(`id, slug, typ, ${STAMMDATEN_FELDER.join(", ")}`).eq("id", id).maybeSingle();
    if (fehltKapazitaet(f1)) ({ data: bisherDaten, error: f1 } = await db.from("orte").select(`id, slug, typ, ${OHNE_KAPAZITAET.join(", ")}`).eq("id", id).maybeSingle());
    if (f1) return adminAntwort(500, { fehler: f1.message, code: "db" }, setCookies);
    if (!bisherDaten) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const bisher = bisherDaten as unknown as Record<string, unknown> & { typ: string; slug: string };
    const grund = typeof body.grund === "string" ? body.grund.trim() : "";

    if (body.aktion === "score") {
      const score = body.score === null || body.score === "" ? null : Number(body.score);
      if (score !== null && (!Number.isInteger(score) || score < 1 || score > 10)) return adminAntwort(400, { fehler: "Score 1 bis 10 oder leer.", code: "eingabe" }, setCookies);
      const { error } = await db.rpc("admin_ort_score_setzen", { p_id: id, p_score: score, p_grund: grund || null });
      if (error) return fehler(error);
      cacheLeeren([id], [bisher.slug]);
      return adminAntwort(200, { ok: true }, setCookies);
    }

    if (body.aktion === "text") {
      const freigeben = body.freigeben === true;
      const t = textPruefen(body.text, body.quellen, freigeben);
      if (!t.ok) return adminAntwort(400, { fehler: t.fehler, code: "eingabe" }, setCookies);
      const { error } = await db.rpc("admin_ort_text_speichern", { p_id: id, p_text: t.text, p_quellen: t.quellen, p_freigeben: freigeben });
      if (error) return fehler(error);
      if (freigeben) cacheLeeren([id], [bisher.slug]);
      return adminAntwort(200, { ok: true, freigegeben: freigeben }, setCookies);
    }

    if (body.aktion === "schliessen") {
      const ziel = typeof body.ziel === "string" && body.ziel ? body.ziel : null;
      if (ziel && !UUID.test(ziel)) return adminAntwort(400, { fehler: "Ungültiges Ziel.", code: "eingabe" }, setCookies);
      if (grund.length < 3) return adminAntwort(400, { fehler: "Bitte einen Grund angeben.", code: "eingabe" }, setCookies);
      const loeschen = body.loeschen === true;
      // Spielplätze und Weihnachtsmärkte leiten nur als abgeschaltete Zeile (mit freigeschaltet_am) auf ihren Hub
      // weiter; gelöscht endete /guides/… als 404 (Cursor-Prüfung 3a, Befund 2). Löschen erst mit der Guide-Pflege (3b).
      if (loeschen && (bisher.typ === "spielplatz" || bisher.typ === "weihnachtsmarkt")) {
        return adminAntwort(400, { fehler: "Spielplätze und Weihnachtsmärkte bitte nur schließen, nicht löschen.", code: "eingabe" }, setCookies);
      }
      // Event-IDs vor der Änderung lesen (E5): ihre Seiten zeigen den Ortslink des geschlossenen Ortes
      const eventIds = await ortEventIds(db, id);
      const { data, error } = await db.rpc("admin_ort_schliessen", { p_id: id, p_ziel: ziel, p_grund: grund, p_loeschen: loeschen });
      if (error) return fehler(error);
      cacheLeeren([id, ziel], [bisher.slug, await ortSlug(db, ziel)], eventIds);
      return adminAntwort(200, { ok: true, ergebnis: data, weiter: loeschen ? "/admin/orte" : null }, setCookies);
    }

    if (body.aktion === "zusammenlegen") {
      const nach = typeof body.nach === "string" ? body.nach : "";
      if (!UUID.test(nach) || nach === id) return adminAntwort(400, { fehler: "Ungültiger Ziel-Ort.", code: "eingabe" }, setCookies);
      if (grund.length < 3) return adminAntwort(400, { fehler: "Bitte einen Grund angeben.", code: "eingabe" }, setCookies);
      // Event-IDs vor der Änderung lesen (E5): die Funktion hängt sie auf „nach“ um
      const eventIds = await ortEventIds(db, id);
      const { data, error } = await db.rpc("admin_ort_zusammenlegen", { p_von: id, p_nach: nach, p_grund: grund });
      if (error) return fehler(error);
      cacheLeeren([id, nach], [bisher.slug, await ortSlug(db, nach)], eventIds);
      return adminAntwort(200, { ok: true, ergebnis: data, weiter: `/admin/orte/${nach}` }, setCookies);
    }

    if (body.aktion === "zuordnung_loesen") {
      const event = typeof body.event === "string" ? body.event : "";
      if (!UUID.test(event)) return adminAntwort(400, { fehler: "Ungültiges Event.", code: "eingabe" }, setCookies);
      const { error } = await db.rpc("admin_ort_zuordnung_loesen", { p_event: event, p_ort: id });
      if (error) return fehler(error);
      cacheLeeren([id], [bisher.slug], [event]);
      return adminAntwort(200, { ok: true }, setCookies);
    }

    // ---------- Stufe 3b: Bilder ----------
    if (body.aktion === "bild" || body.aktion === "bild_fokus") {
      let bild: Record<string, unknown> = body.bild && typeof body.bild === "object" ? { ...(body.bild as Record<string, unknown>) } : {};
      if (body.aktion === "bild" && bild.art === "google") {
        // Plan Fingerabdruck S2: Der Server lädt das gewählte Foto (400 px) und rechnet den Abdruck selbst – ein Abdruck
        // aus dem Browser zählt nie. Lädt es nicht, wird nichts gespeichert.
        const g = bild.google_foto && typeof bild.google_foto === "object" ? { ...(bild.google_foto as Record<string, unknown>) } : {};
        delete g.abdruck;
        const name = typeof g.name === "string" ? g.name : "";
        if (!FOTO_NAME.test(name)) return adminAntwort(400, { fehler: "Ungültiger Foto-Name.", code: "eingabe" }, setCookies);
        const key = process.env.GOOGLE_PLACES_API_KEY;
        if (!key) return adminAntwort(503, { fehler: "GOOGLE_PLACES_API_KEY fehlt." }, setCookies);
        try {
          g.abdruck = await abdruckVonGoogle(name, key);
        } catch {
          return adminAntwort(502, { fehler: "Foto lädt gerade nicht, bitte ein anderes wählen.", code: "foto_laedt_nicht" }, setCookies);
        }
        bild = { ...bild, google_foto: g };
      }
      const { error } =
        body.aktion === "bild"
          ? await db.rpc("admin_ort_bild_setzen", { p_id: id, p_bild: bild })
          : await db.rpc("admin_ort_bild_fokus", { p_id: id, p_fokus: typeof body.fokus === "string" ? body.fokus : null });
      if (error) return fehler(error);
      cacheLeeren([id], [bisher.slug]);
      // /ort-foto/<slug> merkt sich die Google-Bildadresse 30 Tage (app/ort-foto/[slug]/route.ts, fotoTag)
      if (body.aktion === "bild") revalidateTag(`ort-foto:${bisher.slug}`.slice(0, 256), { expire: 0 });
      return adminAntwort(200, { ok: true }, setCookies);
    }

    // ---------- Instagram-Kandidaten bestätigen ----------
    if (body.aktion === "instagram") {
      const schritt = String(body.instagram ?? "");
      if (!INSTAGRAM_AKTIONEN.includes(schritt)) return adminAntwort(400, { fehler: "Unbekannte Aktion." }, setCookies);
      const handle = schritt === "alle_verwerfen" ? null : instagramHandle(body.handle);
      if (schritt !== "alle_verwerfen" && !handle) return adminAntwort(400, { fehler: "Ungültiges Instagram-Handle.", code: "eingabe" }, setCookies);
      const { data, error } = await db.rpc("admin_ort_instagram", { p_id: id, p_aktion: schritt, p_handle: handle });
      if (error) return fehler(error);
      // Guide-Seiten zeigen das Handle (lib/orte.ts); Social liest es frisch
      if (schritt === "uebernehmen") cacheLeeren([id], [bisher.slug]);
      return adminAntwort(200, { ok: true, ergebnis: data }, setCookies);
    }

    // ---------- Stufe 3b: Guide-Pflege ----------
    if (body.aktion === "club" || body.aktion === "wm" || body.aktion === "spielplatz") {
      const art = body.aktion;
      const schritt = String(body[art] ?? "");
      const erlaubt = art === "club" ? CLUB_AKTIONEN : art === "wm" ? WM_AKTIONEN : SPIELPLATZ_AKTIONEN;
      if (!erlaubt.includes(schritt)) return adminAntwort(400, { fehler: "Unbekannte Aktion." }, setCookies);
      const wert = typeof body.wert === "string" || typeof body.wert === "number" ? String(body.wert) : null;
      // Ein aktiver Club wird nur zur Bar, wenn er im Bar-Hub sichtbar wird (Score ≥ 7): Nur dann leitet die alte
      // Club-URL weiter (pfad-pruefung.ts, ortEntscheidung), sonst endete sie als 404 (Cursor-Prüfung 3b, Befund 1).
      if (art === "club" && schritt === "aus_hub" && bisher.typ === "club") {
        const { data: s } = await db.from("orte").select("aktiv, qualitaets_score").eq("id", id).maybeSingle();
        if (s?.aktiv && (Number(s.qualitaets_score) || 0) < MIN_QUALITAETS_SCORE) {
          return adminAntwort(400, { fehler: `Zuerst den Score auf mindestens ${MIN_QUALITAETS_SCORE} setzen – sonst wird die bisherige Club-Adresse eine 404.`, code: "eingabe" }, setCookies);
        }
      }
      const { data, error } =
        art === "club"
          ? await db.rpc("admin_club_setzen", { p_id: id, p_aktion: schritt, p_grund: grund || null })
          : await db.rpc(art === "wm" ? "admin_wm_setzen" : "admin_spielplatz_setzen", { p_id: id, p_aktion: schritt, p_wert: wert });
      if (error) return fehler(error);
      cacheLeeren([id], [bisher.slug]);
      return adminAntwort(200, { ok: true, ergebnis: data }, setCookies);
    }

    if (body.aktion !== undefined) return adminAntwort(400, { fehler: "Unbekannte Aktion." }, setCookies);

    // Stammdaten
    const eingabe = body.felder && typeof body.felder === "object" && !Array.isArray(body.felder) ? (body.felder as Record<string, unknown>) : {};
    const pruefung = stammdatenPruefen(eingabe, bisher.typ);
    if (!pruefung.ok) return adminAntwort(400, { fehler: pruefung.fehler, code: "eingabe" }, setCookies);
    const update = aenderungen(bisher, pruefung.felder);
    const geaendert = Object.keys(update);
    if (!geaendert.length) return adminAntwort(200, { ok: true, geaendert: [] }, setCookies);
    // .select() → 0 Zeilen heißt: die Policy hat das UPDATE nicht erlaubt (statt stillem Erfolg)
    const { data: neu, error } = await db.from("orte").update(update).eq("id", id).select("id");
    if (error) return fehler(error);
    if (!neu?.length) return adminAntwort(403, { fehler: "Keine Schreibrechte auf Orte – SQL admin_orte_2026-11-23.sql ausgeführt?", code: "rechte" }, setCookies);
    await protokollieren(db, { aktion: "ort_bearbeiten", tabelle: "orte", ziel_id: id, vorher: Object.fromEntries(geaendert.map((k) => [k, bisher[k] ?? null])), nachher: update });
    cacheLeeren([id], [bisher.slug]);
    return adminAntwort(200, { ok: true, geaendert }, setCookies);
  });
}
