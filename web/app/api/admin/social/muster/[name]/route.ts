// Admin-Bereich – Musterfolien der Layouts (Plan docs/plan-social-stufe2a-2026-12-02.md, Schritt 2). Nur Admins.
// Rendert eine Musterfolie aus lib/social/muster.ts mit eigenen Bildern; ?format=story für 9:16.
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { bildBedarf, bildZuschneiden, folieRendern } from "@/lib/social/folien";
import { musterNach } from "@/lib/social/muster";
import { folienBildBytes } from "@/lib/social/schnappschuss";

const KEINE_HOSTS = { gesperrt: new Set<string>(), nennung: new Map<string, string>() };

export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/muster/[name]">) {
  return adminRoute(request, {}, async ({ setCookies }) => {
    const { name } = await ctx.params;
    const m = musterNach(name);
    if (!m) return adminAntwort(404, { fehler: "Muster nicht gefunden." }, setCookies);
    const format = new URL(request.url).searchParams.get("format") === "story" ? "story" : "feed";
    const bilder: Record<string, string> = {};
    for (const x of bildBedarf(m.folie, format)) {
      // nur eigene Bilder (Pfade unter /ort-bilder), keine Abrufe nach außen
      const bytes = await folienBildBytes(x.original, KEINE_HOSTS);
      if (!bytes) return adminAntwort(409, { fehler: `Musterbild fehlt: ${x.original}` }, setCookies);
      bilder[x.schluessel] = await bildZuschneiden(bytes, x.b, x.h, x.ausschnitt);
    }
    const jpeg = await folieRendern(m.folie, format, bilder, { serie: m.serie });
    const antwort = new Response(new Uint8Array(jpeg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex, nofollow" },
    });
    for (const c of setCookies) antwort.headers.append("Set-Cookie", c);
    return antwort;
  });
}
