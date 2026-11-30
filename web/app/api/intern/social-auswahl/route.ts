// Interne Auswahl-Route für den Social-Job (Plan docs/plan-social-2026-11-25.md, 5.1).
// POST { slot, datum, beitrag_id? } mit Header x-social-schluessel = SOCIAL_JOB_SCHLUESSEL
// → { slot, datum, entfaellt, geprueft, events: [...], ersatz: [...] }.
// Ohne/mit falschem Schlüssel → 404 (verrät die Route nicht). Daten nicht lesbar → 503 (der Job legt dann nichts an).
// Pool: magazinPoolLaden(datum, …) mit heute = Stichtag, ohne den Cache der Startseite (Cursor-Prüfung 1, Befund 3).
// Nur Events mit zulässigem eigenem Bild ab 800 × 800 (S5, S8, S9). Immer no-store.
import type { NextRequest } from "next/server";
import { magazinPoolLaden } from "@/lib/daten";
import { istGueltigerTag, plusTage } from "@/lib/datum";
import { istKostenlos } from "@/lib/ableitungen";
import { sensibelMenge } from "@/lib/konto/mein-bereich";
import { schluesselOk } from "@/lib/magazin-auswahl";
import { eventPfad } from "@/lib/pfade";
import { FEED_SPERRE_TAGE, rangliste, SLOT_TYP, slotGueltig, waehlen, type Gewaehlt } from "@/lib/social/auswahl";
import { bildHostsLaden, eventBildPruefen, type FolienBild } from "@/lib/social/bildpruefung";
import { handleAus, kurzBeschreibung, SITE } from "@/lib/social/konfig";
import { dienstClient } from "@/lib/supabase-server";

const KOPF = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nichtDa = () => new Response("Nicht gefunden", { status: 404, headers: { ...KOPF, "Content-Type": "text/plain; charset=utf-8" } });
const fehler = (status: number, text: string) => Response.json({ fehler: text }, { status, headers: KOPF });

export async function GET() {
  return nichtDa();
}

export async function POST(req: NextRequest) {
  // Zweites Argument ist Pflicht – ohne prüft schluesselOk den Magazin-Schlüssel (Cursor-Prüfung 1, Befund 10)
  if (!schluesselOk(req.headers.get("x-social-schluessel"), process.env.SOCIAL_JOB_SCHLUESSEL)) return nichtDa();
  let eingabe: { slot?: unknown; datum?: unknown; beitrag_id?: unknown };
  try {
    eingabe = await req.json();
  } catch {
    return fehler(400, "Ungültiges JSON");
  }
  const { slot, datum } = eingabe;
  if (!slotGueltig(slot) || slot === "reel-wochenende") return fehler(400, "Unbekannter Slot");
  if (typeof datum !== "string" || !istGueltigerTag(datum)) return fehler(400, "Ungültiges Datum");
  const beitragId = typeof eingabe.beitrag_id === "string" && UUID.test(eingabe.beitrag_id) ? eingabe.beitrag_id : null;
  const magazin = slot === "wochenvorschau" || slot === "monats-tipps";
  if (magazin && !beitragId) return fehler(400, "beitrag_id fehlt");

  const db = dienstClient();
  const sensibel = await sensibelMenge();
  if (!db || !sensibel) return fehler(503, "Daten nicht verfügbar");

  try {
    // Pool mit heute = Stichtag; wirft bei Fehlern (nie Beispieldaten)
    const pool = await magazinPoolLaden(datum, plusTage(datum, slot === "monats-tipps" ? 35 : 7));

    let beitragIds: string[] = [];
    if (beitragId) {
      const b = await db.from("magazin_beitraege").select("event_ids, status").eq("id", beitragId).maybeSingle();
      if (b.error) return fehler(503, "Daten nicht verfügbar");
      if (!b.data || b.data.status !== "veroeffentlicht") return fehler(409, "Beitrag nicht veröffentlicht");
      beitragIds = ((b.data.event_ids as string[] | null) ?? []).filter((x) => UUID.test(x));
    }

    // Event-IDs aus Feed-Posts der letzten 14 Tage (Stories ausgenommen)
    const posts = await db
      .from("social_posts")
      .select("event_ids, typ, status, tag")
      .neq("typ", "story")
      .in("status", ["freigegeben", "bereit", "wird_gepostet", "container_wartet", "teilweise", "gepostet", "unklar"])
      .gte("tag", plusTage(datum, -FEED_SPERRE_TAGE));
    if (posts.error) return fehler(503, "Daten nicht verfügbar");
    const kuerzlichImFeed = new Set((posts.data ?? []).flatMap((p) => (p.event_ids as string[] | null) ?? []));

    const hosts = await bildHostsLaden(db);
    const kandidaten = rangliste(slot, pool, beitragIds);
    const { gewaehlt, ersatz, geprueft, entfaellt } = await waehlen(
      slot,
      kandidaten,
      { sensibel, kuerzlichImFeed, typ: SLOT_TYP[slot] },
      (e) => eventBildPruefen(e, db, hosts),
    );

    // Zusatzfelder: eigene Beschreibung nur mit Nachweis (5.1), Instagram-Handle des Ortes (E15)
    const alle = [...gewaehlt, ...ersatz];
    const ids = alle.map((g) => g.event.id);
    const ortIds = [...new Set(alle.map((g) => g.event.ort_id).filter((x): x is string => !!x))];
    const [zusatz, orte] = await Promise.all([
      ids.length ? db.from("events").select("id, beschreibung_quelle, redaktion_felder").in("id", ids) : Promise.resolve({ data: [], error: null }),
      ortIds.length ? db.from("orte").select("id, instagram").in("id", ortIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (zusatz.error || orte.error) return fehler(503, "Daten nicht verfügbar");
    const eigeneWorte = new Set(
      (zusatz.data ?? [])
        .filter((z) => !!z.beschreibung_quelle || (Array.isArray(z.redaktion_felder) && (z.redaktion_felder as string[]).includes("beschreibung")))
        .map((z) => z.id as string),
    );
    const handle = new Map((orte.data ?? []).map((o) => [o.id as string, handleAus(o.instagram as string | null)]));

    const aus = (g: Gewaehlt<FolienBild>) => ({
      id: g.event.id,
      titel: g.event.titel,
      datum: g.event.datum,
      datum_bis: g.event.datum_bis,
      uhrzeit: g.event.uhrzeit,
      ort: g.event.ort,
      ort_id: g.event.ort_id ?? null,
      ort_instagram: g.event.ort_id ? handle.get(g.event.ort_id) ?? null : null,
      kategorie: g.event.kategorie,
      gratis: istKostenlos(g.event),
      preis: g.event.preis,
      url: `${SITE}${eventPfad(g.event)}`,
      bild: g.bild,
      beschreibung_kurz: eigeneWorte.has(g.event.id) ? kurzBeschreibung(g.event.beschreibung) : null,
    });
    return Response.json(
      { slot, datum, entfaellt, geprueft, events: gewaehlt.map(aus), ersatz: ersatz.map(aus) },
      { headers: KOPF },
    );
  } catch (e) {
    console.error(`Social-Auswahl fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    return fehler(503, "Daten nicht verfügbar");
  }
}
