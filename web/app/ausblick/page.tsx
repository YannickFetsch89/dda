// Ausblick (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1/6.4, Schritt W2): große Events ab heute bis Tag 365
// (seit Plan Ausblick-Highlights E2, vorher ab Tag 61),
// nach Monaten, Filter Kategorie. Nur Quellen mit Rang 1–2, Orte mit Ortsseite und große Events; gleiche Titel am
// gleichen Ort gebündelt (lib/ausblick.ts).
// Seit Plan Sitemap-Indexierung 6a (E12): Die Liste wird nur einmal gerendert (vorher Standardansicht als
// Suspense-Fallback plus Filter-Variante, 2,6 MB). Der Kategorie-Filter läuft im Browser (components/ausblick-filter.tsx);
// die Seite liest keine searchParams, /ausblick? steht in ROBOTS_GESPERRT, das Canonical zeigt auf /ausblick.
import type { Metadata } from "next";
import Link from "next/link";
import { AusblickFilter } from "@/components/ausblick-filter";
import { EventKarte, Icon, Leer } from "@/components/karten";
import { ausblickKategorien, ausblickLaden, ausblickMonate, termineHinweis } from "@/lib/ausblick";
import { filterRegeln } from "@/lib/ausblick-filter";
import { monatName } from "@/lib/datum";
import { jsonLdText } from "@/lib/json-ld";
import { kategorie as kategorieInfo } from "@/lib/kategorien";
import { eventListeJsonLd } from "@/lib/listen-json-ld";
import { seitenMetadaten } from "@/lib/seo";
import { EventsUmschalter } from "@/components/events-umschalter";
import { AusblickHighlights, HighlightsChip } from "@/components/ausblick-highlights";
import { alsKarten, highlightsJeMonat, ohneSensible, zwoelfMonate } from "@/lib/highlights";
import { sensibleIdsLaden } from "@/lib/highlights-sensibel";
import { kontenAktiv } from "@/lib/konto/konfig";
import { HIGHLIGHTS_AKTIV } from "@/lib/schalter";
import { ortKlassenLaden } from "@/lib/spielstaetten-daten";
import { bandJeMonat, stadtereignisseLaden } from "@/lib/stadtereignisse";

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

async function highlightsDaten(heute: string, eintraege: Awaited<ReturnType<typeof ausblickLaden>>["eintraege"]) {
  const [klassen, ereignisse, sensibleIds] = await Promise.all([ortKlassenLaden(), stadtereignisseLaden(), sensibleIdsLaden()]);
  // Ohne Sensibel-Menge keine Highlights (lieber keinen Abschnitt als ein sensibles Event als Stadt-Highlight)
  if (!sensibleIds) return null;
  const sensibel = new Set(sensibleIds);
  return {
    heute,
    monate: zwoelfMonate(heute),
    stadt: alsKarten(highlightsJeMonat(ohneSensible(eintraege, sensibel), new Map(klassen), heute)),
    band: bandJeMonat(ereignisse, heute, eintraege),
    kontenAktiv: kontenAktiv(),
  };
}

export default async function Ausblick() {
  const { heute, eintraege, letzter } = await ausblickLaden();
  const kategorien = ausblickKategorien(eintraege);
  const nachEvent = new Map(eintraege.map((x) => [x.e.id, x]));
  const titel = seitenTitel(letzter);
  // Highlights (Plan Ausblick-Highlights, E16): Stadt-Highlights rendert der Server, das Persönliche lädt der Browser
  const highlights = HIGHLIGHTS_AKTIV && eintraege.length ? await highlightsDaten(heute, eintraege) : null;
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
            Große Konzerte, Shows, Theater und Sport ab diesem Monat – direkt von den Häusern und Ticketanbietern. Alles für
            die nächsten Tage findest du unter <Link href="/entdecken">Entdecken</Link>.
          </p>
        </div>
      </section>

      <div className="container">
        {eintraege.length ? (
          <AusblickFilter
            pfad={PFAD}
            gesamt={eintraege.length}
            kategorien={kategorien.map((k) => ({ ...k, name: kategorieInfo(k.slug).name }))}
            vorne={highlights ? <HighlightsChip /> : undefined}
            zwischen={highlights ? <AusblickHighlights {...highlights} /> : undefined}
          >
            {ausblickMonate(eintraege.map((x) => x.e), heute).map((g) => (
              <section
                key={g.schluessel}
                className="sektion"
                aria-labelledby={`ab-${g.schluessel}`}
                data-kategorien={[...new Set(g.termine.map((e) => e.kategorie))].join(" ")}
              >
                <div className="sektionskopf">
                  <h2 className="d" id={`ab-${g.schluessel}`}>{g.monat}</h2>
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
