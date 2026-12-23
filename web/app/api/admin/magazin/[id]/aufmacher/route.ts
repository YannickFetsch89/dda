// Admin-Bereich – Aufmacher eines Magazin-Beitrags (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 5).
// GET                                                   → Bild-Kosten des Monats (Posten „bild“) und Deckel
// POST { aktion: "waehlen", variante }                  → admin_magazin_aufmacher_waehlen
// POST { aktion: "schrift", variante, bildzeile, unterzeile } → neue Variante auf einem Motiv OHNE Schrift (kostenlos)
// POST { aktion: "hochladen", bild, alt, fremd, nachweis?, waehlen? } → Bild in den Bucket + Variante „foto“
//      (fremdes Bild: Nachweis Pflicht, Regel 20.11.2026; eigenes Foto: kein Nachweis)
// POST { aktion: "erzeugen", varianten, hinweis?, bildzeile?, unterzeile?, ohne_schrift? } → GitHub-Job (kostet)
// Datenbank nur über SECURITY-DEFINER-Funktionen; den Bucket beschreibt nur der Service-Schlüssel (nach Admin-Prüfung).
import { revalidateTag } from "next/cache";
import {
  DECKEL_BILD_USD,
  jobEingaben,
  PREIS_JE_BILD_USD,
  schriftPruefen,
  schriftVariante,
  uploadAufbereiten,
  varianteFinden,
  varianteId,
} from "@/lib/admin/aufmacher";
import { schalterLesen, workflowStarten } from "@/lib/admin/github";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { BUCKET } from "@/lib/magazin-bild-speicher";
import { MAGAZIN_CACHE_TAG, MAGAZIN_VERWEISE_TAG } from "@/lib/magazin-daten";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Upload kommt als Base64 im JSON (Browser verkleinert vorher); die übrigen Aktionen bleiben klein
const MAX_BYTES = 4.5 * 1024 * 1024;

function monatsbeginn(): string {
  const berlin = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit" }).format(new Date());
  return `${berlin}-01`;
}

export async function GET(request: Request, ctx: RouteContext<"/api/admin/magazin/[id]/aufmacher">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const { data } = await admin!.db.rpc("admin_magazin_kosten", { p_von: monatsbeginn() });
    const jePosten = ((data as { je_posten?: { posten: string; usd: number }[] } | null)?.je_posten ?? []);
    const bild = Number(jePosten.find((p) => p.posten === "bild")?.usd ?? 0);
    return adminAntwort(200, { bild_usd_monat: bild, deckel_usd: DECKEL_BILD_USD, preis_je_bild_usd: PREIS_JE_BILD_USD }, setCookies);
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/admin/magazin/[id]/aufmacher">) {
  const { id } = await ctx.params;
  return adminRoute(request, { maxBytes: MAX_BYTES }, async ({ admin, body, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const db = admin!.db;
    const fehler = (text: string, status = 400) => adminAntwort(status, { fehler: text }, setCookies);
    const beitrag = async () => {
      const { data, error } = await db.rpc("admin_magazin_beitrag", { p_id: id });
      if (error) throw new Error(error.message);
      return data as { aufmacher?: unknown; status?: string };
    };
    const fertig = (daten: unknown) => {
      revalidateTag(MAGAZIN_CACHE_TAG, { expire: 0 });
      // Verweise auf gespeicherten Event-Seiten: nur 'max' (Plan Crawl-Geschwindigkeit E4)
      revalidateTag(MAGAZIN_VERWEISE_TAG, "max");
      return adminAntwort(200, { ok: true, ergebnis: daten }, setCookies);
    };

    if (body.aktion === "waehlen") {
      if (typeof body.variante !== "string") return fehler("Variante fehlt.");
      const { data, error } = await db.rpc("admin_magazin_aufmacher_waehlen", { p_id: id, p_variante: body.variante });
      return error ? fehler(error.message) : fertig(data);
    }

    if (body.aktion === "schrift") {
      const s = schriftPruefen(body.bildzeile, body.unterzeile, true);
      if (!s.ok) return fehler(s.fehler);
      const quelle = varianteFinden((await beitrag()).aufmacher, body.variante);
      if (!quelle) return fehler("Variante nicht gefunden.");
      const neu = schriftVariante(id, quelle, s.bildzeile, s.unterzeile);
      if (!neu) return fehler("Schrift selbst setzen geht nur auf einem Motiv ohne Schrift im Bild.");
      const { data, error } = await db.rpc("admin_magazin_aufmacher_variante", { p_id: id, p_variante: neu, p_waehlen: false });
      return error ? fehler(error.message) : fertig({ ...(data as object), id: neu.id });
    }

    if (body.aktion === "hochladen") {
      const alt = typeof body.alt === "string" ? body.alt.trim().slice(0, 200) : "";
      const fremd = body.fremd === true;
      const nachweis = fremd && typeof body.nachweis === "string" ? body.nachweis.trim().slice(0, 200) : "";
      if (alt.length < 5) return fehler("Bitte einen Alt-Text (Bildbeschreibung) eingeben.");
      if (fremd && nachweis.length < 3) return fehler("Bei fremden Bildern ist der Bildnachweis Pflicht.");
      const bild = await uploadAufbereiten(body.bild);
      if (!bild.ok) return fehler(bild.fehler);
      const dienst = dienstClient();
      if (!dienst) return fehler("Speicher nicht erreichbar.", 503);
      const vid = varianteId("foto");
      const { error: hochFehler } = await dienst.storage
        .from(BUCKET)
        .upload(`${id}/${vid}.webp`, bild.webp, { contentType: "image/webp", upsert: false });
      if (hochFehler) return fehler(`Hochladen fehlgeschlagen: ${hochFehler.message}`, 502);
      const variante = { id: vid, art: "foto", pfad: `/magazin-bilder/${id}/${vid}.webp`, alt, ...(nachweis ? { nachweis } : {}), text_im_bild: false, fotorealistisch: false, quelle: "upload" };
      const { data, error } = await db.rpc("admin_magazin_aufmacher_variante", { p_id: id, p_variante: variante, p_waehlen: body.waehlen === true });
      return error ? fehler(error.message) : fertig({ ...(data as object), id: vid });
    }

    if (body.aktion === "erzeugen") {
      const s = schriftPruefen(body.bildzeile, body.unterzeile, false);
      if (!s.ok) return fehler(s.fehler);
      const b = await beitrag();
      if (b.status === "zurueckgezogen") return fehler("Zurückgezogene Beiträge bekommen keine neuen Bilder.");
      // Ohne beide Schalter überspringt der Job still – dann lieber gleich sagen (Cursor-Prüfung 07.12.2026)
      // Lassen sich die Schalter nicht lesen (kein Token, GitHub-Fehler), ebenfalls abbrechen (Cursor-Nachprüfung)
      const schalter = await schalterLesen();
      if (schalter.art !== "ok") {
        return fehler(`Schalter auf GitHub nicht lesbar (${schalter.art === "kein_token" ? "Token fehlt" : schalter.meldung}) – Job nicht gestartet.`, 502);
      }
      const aus = (["MAGAZIN_AKTIV", "MAGAZIN_BILD_AKTIV"] as const).filter((n) => schalter.werte[n] !== "1");
      if (aus.length) return fehler(`Der Job würde nichts tun: GitHub-Variable ${aus.join(" und ")} steht nicht auf 1.`);
      const start = await workflowStarten(
        "magazin",
        jobEingaben(id, { varianten: body.varianten, hinweis: body.hinweis, bildzeile: s.bildzeile, unterzeile: s.unterzeile, ohneSchrift: body.ohne_schrift === true }),
      );
      if (!start.ok) return fehler(`Job nicht gestartet: ${start.meldung}`, 502);
      return adminAntwort(200, { ok: true, gestartet: true }, setCookies);
    }

    return fehler("Unbekannte Aktion.");
  });
}
