// Interne Auswahl-Route für den Social-Job (Plan docs/plan-social-2026-11-25.md, 5.1).
// POST { slot, datum, beitrag_id? } mit Header x-social-schluessel = SOCIAL_JOB_SCHLUESSEL
// → { slot, datum, serie, typ, folienplan, rueckfall, entfaellt, geprueft, events: [...], ersatz: [...], zahlen, stadtteil }.
// Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, F2): nur diese Route entscheidet Serie, Typ und Rückfall
// (R2 → klassisch, R4 → R6, R6/R5 entfallen). Feed-Sperre nach F15/F21: zählt Feed- und Karussell-Posts außer
// verworfen/verfallen/fehler (auch Vorschläge) im Fenster [Tag − 14, Tag + 7], ohne den eigenen Post (Slot + Tag sind
// eindeutig); Magazin-Slots werden nicht gefiltert. R6 zählt mit wochenendZahlen (F27, F31), Beispiele ohne Bild.
// Ohne/mit falschem Schlüssel → 404 (verrät die Route nicht). Daten nicht lesbar → 503 (der Job legt dann nichts an).
// Pool: magazinPoolLaden(datum, …) mit heute = Stichtag, ohne den Cache der Startseite (Cursor-Prüfung 1, Befund 3).
// Nur Events mit zulässigem eigenem Bild ab 800 × 800 (S5, S8, S9). Immer no-store.
import type { NextRequest } from "next/server";
import { magazinPoolLaden } from "@/lib/daten";
import { ganztaegigAnzeigen, istGueltigerTag, plusTage } from "@/lib/datum";
import { istKostenlos, wochenendZahlen } from "@/lib/ableitungen";
import { sensibelMenge } from "@/lib/konto/mein-bereich";
import { schluesselOk } from "@/lib/magazin-auswahl";
import { eventPfad } from "@/lib/pfade";
import {
  ausschlussGrund, ersteSerie, FEED_SPERRE_TAGE, folienplan, KANDIDATEN_MAX, rangliste, regelFuer, SERIEN_REGEL, slotGueltig, stadtteilGruppen,
  typFuer, waehlen, ZAHLEN_MINDEST, type Gewaehlt, type RegelKontext, type Serie,
} from "@/lib/social/auswahl";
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

    // Feed-Sperre (F15, F21): andere Feed-/Karussell-Posts im Fenster, auch Vorschläge; Reels und Stories zählen nicht
    const posts = await db
      .from("social_posts")
      .select("event_ids, slot, tag")
      .in("typ", ["feed", "karussell"])
      .not("status", "in", "(verworfen,verfallen,fehler)")
      .gte("tag", plusTage(datum, -FEED_SPERRE_TAGE))
      .lte("tag", plusTage(datum, 7));
    if (posts.error) return fehler(503, "Daten nicht verfügbar");
    const kuerzlichImFeed = new Set(
      (posts.data ?? []).filter((p) => !(p.slot === slot && p.tag === datum)).flatMap((p) => (p.event_ids as string[] | null) ?? []),
    );

    const hosts = await bildHostsLaden(db);
    const bildPruefen = (e: Parameters<typeof eventBildPruefen>[0]) => eventBildPruefen(e, db, hosts);
    const kontext = (s: Serie): RegelKontext => ({ sensibel, kuerzlichImFeed, typ: typFuer(slot, s), ohneSperre: magazin });
    const standard = (s: Serie) => waehlen(regelFuer(slot, s, datum), rangliste(slot, pool, beitragIds, s), kontext(s), bildPruefen);

    let serie: Serie = ersteSerie(slot, datum);
    let rueckfall: string | null = null;
    let zahlen: ReturnType<typeof wochenendZahlen> | null = null;
    let stadtteil: string | null = null;
    let wahl: { gewaehlt: Gewaehlt<FolienBild | null>[]; ersatz: Gewaehlt<FolienBild | null>[]; geprueft: number; entfaellt: boolean };

    if (slot === "wochenende") {
      // R2, wenn mindestens 4 Gratis-Events mit Bild; sonst klassisches Wochenende
      const r2 = await standard("gratis");
      if (r2.entfaellt) {
        rueckfall = "gratis→klassisch";
        serie = "klassisch";
        const k = await standard("klassisch");
        wahl = { ...k, geprueft: r2.geprueft + k.geprueft };
      } else wahl = r2;
    } else if (slot === "mitte-woche") {
      let geprueft = 0;
      wahl = { gewaehlt: [], ersatz: [], geprueft: 0, entfaellt: true };
      if (serie === "unter10") {
        wahl = await standard("unter10");
        geprueft = wahl.geprueft;
        if (wahl.entfaellt) {
          rueckfall = "unter10→zahlen";
          serie = "zahlen";
        }
      }
      if (serie === "zahlen") {
        zahlen = wochenendZahlen(pool, datum, sensibel);
        const k = kontext("zahlen");
        const beispiele = zahlen.beispiele.filter((e) => !ausschlussGrund(e, { ...k, ohneSperre: true }));
        wahl = zahlen.gesamt < ZAHLEN_MINDEST
          ? { gewaehlt: [], ersatz: [], geprueft, entfaellt: true }
          : { gewaehlt: beispiele.map((e) => ({ event: e, bild: null })), ersatz: [], geprueft, entfaellt: false };
      }
    } else if (slot === "story-stadtteil") {
      // R5: der Stadtteil mit den meisten Abend-Events, der 3 Events mit Bild hat (F39: ohne leeren Stadtteil)
      wahl = { gewaehlt: [], ersatz: [], geprueft: 0, entfaellt: true };
      for (const g of stadtteilGruppen(pool)) {
        const rest = KANDIDATEN_MAX - wahl.geprueft;
        if (rest <= 0) break;
        const r5 = await waehlen(SERIEN_REGEL.stadtteil!, g.events, kontext("stadtteil"), bildPruefen, rest);
        wahl = { ...r5, geprueft: wahl.geprueft + r5.geprueft };
        if (!r5.entfaellt) {
          stadtteil = g.stadtteil;
          wahl.gewaehlt = [...r5.gewaehlt].sort((a, b) => (a.event.uhrzeit ?? "").localeCompare(b.event.uhrzeit ?? ""));
          break;
        }
      }
    } else {
      wahl = await standard(serie);
    }
    const { gewaehlt, ersatz, geprueft, entfaellt } = wahl;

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

    const aus = (g: Gewaehlt<FolienBild | null>) => ({
      id: g.event.id,
      titel: g.event.titel,
      datum: g.event.datum,
      datum_bis: g.event.datum_bis,
      // Ende offen: datum_bis ist vorläufig, der Text nennt es nicht (Plan Ausstellungen 4.8)
      ende_offen: g.event.ende_offen === true,
      uhrzeit: g.event.uhrzeit,
      // Ganztägig ohne Zeitfenster: die Folie schreibt das Wort statt einer Uhrzeit (Plan Ausstellungen 4.7)
      ganztaegig: ganztaegigAnzeigen(g.event),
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
      {
        slot, datum, serie, typ: typFuer(slot, serie), folienplan: folienplan(slot, serie, datum), rueckfall,
        entfaellt, geprueft, events: gewaehlt.map(aus), ersatz: ersatz.map(aus),
        zahlen: zahlen ? { gesamt: zahlen.gesamt, von: zahlen.von, bis: zahlen.bis, balken: zahlen.balken } : null,
        stadtteil,
      },
      { headers: KOPF },
    );
  } catch (e) {
    console.error(`Social-Auswahl fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    return fehler(503, "Daten nicht verfügbar");
  }
}
