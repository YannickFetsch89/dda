// /sitemap.xml (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E1, E11): Sitemap-Index auf die zehn Teil-Sitemaps
// /sitemaps/<gruppe>.xml, lastmod je Teil = jüngster Eintrag (bei Ladefehler ohne lastmod, immer HTTP 200). Die alte
// Sitemap und der Schalter SITEMAP_AUFGETEILT sind seit 01.01.2027 entfernt (Plan Schritt 7).
// Rumpf ohne "use cache": Daten kommen aus den gecachten Ladefunktionen, die Antwort entsteht je Abruf (Cursor F-S4).
import { connection } from "next/server";
import { indexXml } from "@/lib/sitemap";
import { xmlAntwort } from "@/lib/sitemap-antwort";
import { indexTeile, SITE_URL } from "@/lib/sitemap-gruppen";

export async function GET(): Promise<Response> {
  await connection(); // nie beim Build vorrendern
  return xmlAntwort(indexXml(SITE_URL, await indexTeile()));
}
