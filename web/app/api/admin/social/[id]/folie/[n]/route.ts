// Admin-Bereich – Vorschau einer Social-Folie (Plan docs/plan-social-2026-11-25.md, Abschnitt 6 und 8). Nur Admins,
// keine öffentliche Render-Route (Speicher, Ausfall 23.11.). Rendert wie der Schnappschuss, lädt aber nichts hoch.
// ?format=story erzwingt 9:16 (Reel-Vorschau aus Karussell-Folien).
// POST (Plan docs/plan-social-folienkorrektur-2026-12-10.md, 2.3): Vorschau einer UNGESPEICHERTEN Folie. Der Admin
// schickt den ganzen bearbeiteten Stand { folien }; er läuft durch dieselbe Prüfung wie beim Speichern
// (aenderungenPruefen gegen den gespeicherten Post – nur Bilder, die schon im Post stehen), dann wird Folie n gerendert.
import { aenderungenPruefen } from "@/lib/admin/social";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { bildHostsLaden } from "@/lib/social/bildpruefung";
import { bildBedarf, bildZuschneiden, folieRendern, type Folie, type FolienFormat } from "@/lib/social/folien";
import { folienBildBytes, formatFuer } from "@/lib/social/schnappschuss";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Folie rendern wie im Schnappschuss: Bilder einzeln holen, prüfen, zuschneiden (Plan Stufe 2a F10) */
async function rendern(folie: Folie, format: FolienFormat, serie: string | null | undefined, setCookies: string[], cache: string): Promise<Response> {
  const bilder: Record<string, string> = {};
  const bedarf = bildBedarf(folie, format);
  if (bedarf.length) {
    const dienst = dienstClient();
    const hosts = dienst ? await bildHostsLaden(dienst) : null;
    for (const x of bedarf) {
      const bytes = hosts ? await folienBildBytes(x.original, hosts) : null;
      if (!bytes) return adminAntwort(409, { fehler: "Bild nicht mehr zulässig oder nicht abrufbar." }, setCookies);
      bilder[x.schluessel] = await bildZuschneiden(bytes, x.b, x.h, x.ausschnitt);
    }
  }
  const jpeg = await folieRendern(folie, format, bilder, { serie });
  const antwort = new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": cache, "X-Robots-Tag": "noindex, nofollow" },
  });
  for (const c of setCookies) antwort.headers.append("Set-Cookie", c);
  return antwort;
}

function nummer(id: string, n: string): number | null {
  const nr = Number(n);
  return UUID.test(id) && Number.isInteger(nr) && nr >= 0 && nr <= 20 ? nr : null;
}

export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/[id]/folie/[n]">) {
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    const { id, n } = await ctx.params;
    const nr = nummer(id, n);
    if (nr === null) return adminAntwort(400, { fehler: "Ungültige Anfrage." }, setCookies);
    const { data: p } = await admin!.db.from("social_posts").select("typ, folien, serie").eq("id", id).maybeSingle();
    const folie = (p?.folien as Folie[] | undefined)?.[nr];
    if (!p || !folie) return adminAntwort(404, { fehler: "Folie nicht gefunden." }, setCookies);
    const format = new URL(request.url).searchParams.get("format") === "story" ? "story" : formatFuer(p.typ);
    return rendern(folie, format, (p as { serie?: string | null }).serie, setCookies, "private, max-age=60");
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/admin/social/[id]/folie/[n]">) {
  return adminRoute(request, { maxBytes: 64 * 1024 }, async ({ admin, body, setCookies }) => {
    const { id, n } = await ctx.params;
    const nr = nummer(id, n);
    if (nr === null) return adminAntwort(400, { fehler: "Ungültige Anfrage." }, setCookies);
    const { data: p, error } = await admin!.db.from("social_posts").select("typ, folien, serie").eq("id", id).maybeSingle();
    if (error) return adminAntwort(500, { fehler: "Post nicht lesbar." }, setCookies);
    if (!p) return adminAntwort(404, { fehler: "Post nicht gefunden." }, setCookies);
    const g = aenderungenPruefen({ folien: body.folien }, (p.folien as Folie[]) ?? []);
    if (!g.ok) return adminAntwort(400, { fehler: g.fehler }, setCookies);
    const folie = g.werte.folien?.[nr];
    if (!folie) return adminAntwort(404, { fehler: "Folie nicht gefunden." }, setCookies);
    const format = new URL(request.url).searchParams.get("format") === "story" ? "story" : formatFuer(p.typ);
    try {
      return await rendern(folie, format, (p as { serie?: string | null }).serie, setCookies, "no-store");
    } catch (e) {
      return adminAntwort(500, { fehler: `Vorschau fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}` }, setCookies);
    }
  });
}
