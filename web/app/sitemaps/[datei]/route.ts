// Teil-Sitemaps /sitemaps/<gruppe>.xml (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E2, E9, E10, E11). In beiden
// Stellungen des Schalters SITEMAP_AUFGETEILT erreichbar (bei aus verweist nur nichts auf sie). Ladefehler → 503 mit
// Retry-After (Google behält dann die zuletzt gelesene Fassung), korrekt leere Gruppe → 200, unbekannte Gruppe → 404.
// Außerhalb des Proxy-Matchers (keine Bremse), nicht in ROBOTS_GESPERRT.
import { connection } from "next/server";
import { istSitemapGruppe, urlsetXml } from "@/lib/sitemap";
import { fehlerAntwort, nichtGefunden, xmlAntwort } from "@/lib/sitemap-antwort";
import { gruppeEintraege } from "@/lib/sitemap-gruppen";

export async function GET(_request: Request, { params }: { params: Promise<{ datei: string }> }): Promise<Response> {
  await connection(); // nie beim Build vorrendern; jeder Abruf entscheidet selbst über 200 oder 503
  const { datei } = await params;
  const gruppe = datei.endsWith(".xml") ? datei.slice(0, -4) : "";
  if (!istSitemapGruppe(gruppe)) return nichtGefunden();
  try {
    return xmlAntwort(urlsetXml(await gruppeEintraege(gruppe)));
  } catch (err) {
    console.error(`Sitemap ${gruppe}: ${err instanceof Error ? err.message : err}`);
    return fehlerAntwort();
  }
}
