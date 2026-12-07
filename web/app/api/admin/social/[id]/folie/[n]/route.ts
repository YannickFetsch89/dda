// Admin-Bereich – Vorschau einer Social-Folie (Plan docs/plan-social-2026-11-25.md, Abschnitt 6 und 8). Nur Admins,
// keine öffentliche Render-Route (Speicher, Ausfall 23.11.). Rendert wie der Schnappschuss, lädt aber nichts hoch.
// ?format=story erzwingt 9:16 (Reel-Vorschau aus Karussell-Folien).
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { bildHostsLaden } from "@/lib/social/bildpruefung";
import { bildBedarf, bildZuschneiden, folieRendern, type Folie } from "@/lib/social/folien";
import { folienBildBytes, formatFuer } from "@/lib/social/schnappschuss";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/[id]/folie/[n]">) {
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    const { id, n } = await ctx.params;
    const nr = Number(n);
    if (!UUID.test(id) || !Number.isInteger(nr) || nr < 0 || nr > 20) return adminAntwort(400, { fehler: "Ungültige Anfrage." }, setCookies);
    const { data: p } = await admin!.db.from("social_posts").select("typ, folien, serie").eq("id", id).maybeSingle();
    const folie = (p?.folien as Folie[] | undefined)?.[nr];
    if (!p || !folie) return adminAntwort(404, { fehler: "Folie nicht gefunden." }, setCookies);
    const format = new URL(request.url).searchParams.get("format") === "story" ? "story" : formatFuer(p.typ);
    // Bilder wie im Schnappschuss: einzeln holen, prüfen, zuschneiden (Plan Stufe 2a F10)
    const bilder: Record<string, string> = {};
    const bedarf = bildBedarf(folie, format);
    if (bedarf.length) {
      const dienst = dienstClient();
      const hosts = dienst ? await bildHostsLaden(dienst) : null;
      for (const x of bedarf) {
        const bytes = hosts ? await folienBildBytes(x.original, hosts) : null;
        if (!bytes) return adminAntwort(409, { fehler: "Bild nicht mehr zulässig oder nicht abrufbar." }, setCookies);
        bilder[x.schluessel] = await bildZuschneiden(bytes, x.b, x.h);
      }
    }
    const jpeg = await folieRendern(folie, format, bilder, { serie: (p as { serie?: string | null }).serie });
    const antwort = new Response(new Uint8Array(jpeg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=60", "X-Robots-Tag": "noindex, nofollow" },
    });
    for (const c of setCookies) antwort.headers.append("Set-Cookie", c);
    return antwort;
  });
}
