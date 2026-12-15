// /sitemap.xml (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E1, E10, E11): ein einziger Route-Handler.
// Schalter SITEMAP_AUFGETEILT aus: die bisherige Sitemap unverändert (lib/sitemap-alt.ts). An: Sitemap-Index auf die zehn
// Teil-Sitemaps /sitemaps/<gruppe>.xml, lastmod je Teil = jüngster Eintrag (bei Ladefehler ohne lastmod, immer HTTP 200).
// Rumpf ohne "use cache": Daten kommen aus den gecachten Ladefunktionen, die Antwort entsteht je Abruf (Cursor F-S4).
import { connection } from "next/server";
import { SITEMAP_AUFGETEILT } from "@/lib/schalter";
import { ausMetadaten, indexXml, urlsetXml } from "@/lib/sitemap";
import { alteSitemap } from "@/lib/sitemap-alt";
import { xmlAntwort } from "@/lib/sitemap-antwort";
import { indexTeile, SITE_URL } from "@/lib/sitemap-gruppen";

export async function GET(): Promise<Response> {
  await connection(); // nie beim Build vorrendern
  if (!SITEMAP_AUFGETEILT) return xmlAntwort(urlsetXml(ausMetadaten(await alteSitemap(), true)));
  return xmlAntwort(indexXml(SITE_URL, await indexTeile()));
}
