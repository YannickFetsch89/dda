// Ausblick (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1/6.4, Schritt W2): große Events von Tag 61 bis 365,
// nach Monaten, Filter Kategorie. Nur Quellen mit Rang 1–2, Orte mit Ortsseite und große Events; gleiche Titel am
// gleichen Ort gebündelt (lib/ausblick.ts).
// Seit Plan Sitemap-Indexierung 6a (E12): Die Liste wird nur einmal gerendert (vorher Standardansicht als
// Suspense-Fallback plus Filter-Variante, 2,6 MB). Der Kategorie-Filter läuft im Browser (components/ausblick-filter.tsx);
// die Seite liest keine searchParams, /ausblick? steht in ROBOTS_GESPERRT, das Canonical zeigt auf /ausblick.
import type { Metadata } from "next";
import Link from "next/link";
import { AusblickFilter } from "@/components/ausblick-filter";
import { EventKarte, Icon, Leer } from "@/components/karten";
import { ausblickKategorien, ausblickLaden, termineHinweis } from "@/lib/ausblick";
import { filterRegeln } from "@/lib/ausblick-filter";
import { monatName, nachMonat } from "@/lib/datum";
import { jsonLdText } from "@/lib/json-ld";
import { kategorie as kategorieInfo } from "@/lib/kategorien";
import { eventListeJsonLd } from "@/lib/listen-json-ld";
import { seitenMetadaten } from "@/lib/seo";
import { EventsUmschalter } from "@/components/events-umschalter";

const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";
const PFAD = "/ausblick";

function seitenTitel(letzter: string | null): string {
  return letzter ? `Ausblick: Große Events in Düsseldorf bis ${monatName(letzter)}` : "Ausblick: Große Events in Düsseldorf";
}

export async function generateMetadata(): Promise<Metadata> {
  const { letzter, eintraege } = await ausblickLaden();
  return seitenMetadaten({
    pfad: PFAD,
    titel: seitenTitel(letzter),
    beschreibung: "Konzerte, Shows, Theater und Sport in Düsseldorf, Neuss und Ratingen in den nächsten Monaten – zum Vormerken, nach Monat sortiert.",
    // Eine leere Seite nicht indexieren (Filter-Adressen: robots.txt und Canonical)
    noindex: eintraege.length === 0,
  });
}

export default async function Ausblick() {
  const { heute, eintraege, letzter } = await ausblickLaden();
  const kategorien = ausblickKategorien(eintraege);
  const nachEvent = new Map(eintraege.map((x) => [x.e.id, x]));
  const titel = seitenTitel(letzter);
  const jsonLd = eventListeJsonLd(SITE_URL, titel, [{ name: "Start", pfad: "/" }, { name: "Ausblick", pfad: PFAD }], eintraege.map((x) => x.e));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <style dangerouslySetInnerHTML={{ __html: filterRegeln(kategorien.map((k) => k.slug)) }} />
      <EventsUmschalter aktiv="ausblick" />
      <section className="wk-hero">
        <div className="container">
          <span className="overline overline--gold">Zum Vormerken</span>
          <h1 className="d">{titel}</h1>
          <p>
            Große Konzerte, Shows, Theater und Sport später im Jahr – direkt von den Häusern und Ticketanbietern. Was in den
            nächsten zwei Monaten passiert, findest du unter <Link href="/entdecken">Entdecken</Link>.
          </p>
        </div>
      </section>

      <div className="container">
        {eintraege.length ? (
          <AusblickFilter
            pfad={PFAD}
            gesamt={eintraege.length}
            kategorien={kategorien.map((k) => ({ ...k, name: kategorieInfo(k.slug).name }))}
          >
            {nachMonat(eintraege.map((x) => x.e)).map((g) => (
              <section
                key={g.monat}
                className="sektion"
                aria-labelledby={`ab-${g.termine[0].datum.slice(0, 7)}`}
                data-kategorien={[...new Set(g.termine.map((e) => e.kategorie))].join(" ")}
              >
                <div className="sektionskopf">
                  <h2 className="d" id={`ab-${g.termine[0].datum.slice(0, 7)}`}>{g.monat}</h2>
                </div>
                <div className="raster" role="list">
                  {g.termine.map((e) => (
                    <EventKarte key={e.id} e={e} heute={heute} variante="grid" mitKategorie grund={termineHinweis(nachEvent.get(e.id)!) ?? undefined} />
                  ))}
                </div>
              </section>
            ))}
          </AusblickFilter>
        ) : (
          <div className="sektion">
            <Leer titel="Gerade stehen hier noch keine Termine.">
              <Link href="/entdecken" className="link">
                Alle Events der nächsten Wochen <Icon name="arrow_forward" />
              </Link>
            </Leer>
          </div>
        )}
      </div>
    </>
  );
}
