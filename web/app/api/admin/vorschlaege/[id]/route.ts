// Admin-Bereich – Vorschlag annehmen oder ablehnen (Plan Admin-Dashboard 3.5). Die Datenbank-Funktionen
// (database/admin_events_2026-11-23.sql) prüfen ist_admin() selbst und schreiben das Protokoll.
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { vorschlaegeVerwerfen, vorschlagFolgen } from "@/lib/admin/seiten-verwerfen";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, ctx: RouteContext<"/api/admin/vorschlaege/[id]">) {
  const { id } = await ctx.params;
  return adminRoute(request, {}, async ({ admin, body, setCookies }) => {
    if (!UUID.test(id)) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
    const aktion = body.aktion;
    if (aktion !== "annehmen" && aktion !== "ablehnen") return adminAntwort(400, { fehler: "Aktion annehmen oder ablehnen." }, setCookies);
    // Vorher lesen: betroffene IDs (Plan Crawl-Geschwindigkeit E5); beim Zusammenlegen kann das behaltene Event ein
    // Bild bekommen (Cursor-Prüfung Stufe 1d)
    const { data: v, error: fv } = await admin!.db.from("admin_vorschlaege").select("art, vorschlag").eq("id", id).maybeSingle();
    const { data, error } = await admin!.db.rpc(aktion === "annehmen" ? "admin_vorschlag_annehmen" : "admin_vorschlag_ablehnen", { p_id: id });
    if (error) return adminAntwort(400, { fehler: error.message, code: "db" }, setCookies);
    if (aktion === "annehmen") {
      // Ortszuordnung und Ortsnamen ändern auch die Programme der Ortsseiten (Stufe 3c). Vorschlag nicht lesbar → Notfall
      vorschlaegeVerwerfen([fv || !v ? null : vorschlagFolgen(v.art, v.vorschlag)], `Vorschlag ${id} nicht lesbar`);
    }
    return adminAntwort(200, { ok: true, ergebnis: data }, setCookies);
  });
}
