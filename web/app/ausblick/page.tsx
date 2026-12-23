// Ausblick (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1/6.4, Schritt W2): große Events ab heute bis Tag 365
// (seit Plan Ausblick-Highlights E2, vorher ab Tag 61),
// nach Monaten, Filter Kategorie. Nur Quellen mit Rang 1–2, Orte mit Ortsseite und große Events; gleiche Titel am
// gleichen Ort gebündelt (lib/ausblick.ts).
// Seit Plan Sitemap-Indexierung 6a (E12): Die Liste wird nur einmal gerendert (vorher Standardansicht als
// Suspense-Fallback plus Filter-Variante, 2,6 MB). Der Filter (Kategorien und Monate, Mehrfachauswahl, Plan
// Ausblick-Highlights 7b U10) läuft im Browser (components/ausblick-filter.tsx); die Seite liest keine searchParams,
// /ausblick? steht in ROBOTS_GESPERRT, das Canonical zeigt auf /ausblick.
import type { Metadata } from "next";
import Link from "next/link";
import { AusblickFilter } from "@/components/ausblick-filter";
import { EventKarte, Icon, Leer } from "@/components/karten";
import { ausblickKategorien, ausblickLaden, ausblickMonate, termineHinweis } from "@/lib/ausblick";
import { monatName } from "@/lib/datum";
import { jsonLdText } from "@/lib/json-ld";
import { kategorie as kategorieInfo } from "@/lib/kategorien";
import { eventListeJsonLd } from "@/lib/listen-json-ld";
import { seitenMetadaten } from "@/lib/seo";
import { EventsUmschalter } from "@/components/events-umschalter";
import { AusblickHighlights } from "@/components/ausblick-highlights";
import { AusblickSprung } from "@/components/ausblick-sprung";
import { alsKarten, highlightsJeMonat, ohneSensible, zwoelfMonate } from "@/lib/highlights";
import { sensibleIdsLaden } from "@/lib/highlights-sensibel";
import { kontenAktiv } from "@/lib/konto/konfig";
import { HIGHLIGHTS_AKTIV } from "@/lib/schalter";
import { ortKlassenLaden } from "@/lib/spielstaetten-daten";
import { bandJeMonat, stadtereignisseLaden } from "@/lib/stadtereignisse";

const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";
const PFAD = "/ausblick";

// Seit dem Umbau 22.12. (Plan Ausblick-Highlights 7b, U7) mit Highlights im Namen, wenn die Seite sie zeigt
function seitenTitel(letzter: string | null, mitHighlights: boolean): string {
  const vorne = mitHighlights ? "Ausblick & Highlights" : "Ausblick";
  return letzter ? `${vorne}: Große Events in Düsseldorf bis ${monatName(letzter)}` : `${vorne}: Große Events in Düsseldorf`;
}

/** Karten je Kategorie in einem Monat (Monats- und Kategorie-Chips des Filters, 7b U10) */
function zaehlen(termine: { kategorie: string }[]): Record<string, number> {
  const z: Record<string, number> = {};
  for (const e of termine) z[e.kategorie] = (z[e.kategorie] ?? 0) + 1;
  return z;
}

const SPRUNG_ZIELE = [
  { id: "highlights", text: "★ Highlights" },
  { id: "alle-events", text: "Alle Events nach Monat" },
];

/**
 * Zeigt die Seite Highlights? Dieselbe Bedingung wie in Ausblick() (Schalter, Einträge, Sensibel-Menge lesbar), damit
 * <title>/og:title und h1/JSON-LD nie auseinanderlaufen (Cursor-Prüfung Umbau, Befund 1). Alles gecacht.
 */
async function mitHighlights(eintraegeDa: boolean): Promise<boolean> {
  return HIGHLIGHTS_AKTIV && eintraegeDa && (await sensibleIdsLaden()) !== null;
}

export async function generateMetadata(): Promise<Metadata> {
  const { letzter, eintraege } = await ausblickLaden();
  return seitenMetadaten({
    pfad: PFAD,
    titel: seitenTitel(letzter, await mitHighlights(eintraege.length > 0)),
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
  // Highlights (Plan Ausblick-Highlights, E16): Stadt-Highlights rendert der Server, das Persönliche lädt der Browser.
  // Seit 22.12. (7b) ist die Seite zweigeteilt: oben die Highlights auf der dunklen Bühne, unten die Liste mit Filter.
  const highlights = (await mitHighlights(eintraege.length > 0)) ? await highlightsDaten(heute, eintraege) : null;
  const titel = seitenTitel(letzter, !!highlights);
  const monate = ausblickMonate(eintraege.map((x) => x.e), heute);
  const jsonLd = eventListeJsonLd(SITE_URL, titel, [{ name: "Start", pfad: "/" }, { name: "Ausblick", pfad: PFAD }], eintraege.map((x) => x.e));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <EventsUmschalter aktiv="ausblick" />
      <section className={highlights ? "wk-hero ab-hero" : "wk-hero"}>
        <div className="container">
          <span className="overline overline--gold">Zum Vormerken</span>
          <h1 className="d">{titel}</h1>
          <p>
            {highlights
              ? "Oben die Highlights jedes Monats auf einen Blick, darunter alle großen Konzerte, Shows, Theater und Sport Monat für Monat – direkt von den Häusern und Ticketanbietern."
              : "Große Konzerte, Shows, Theater und Sport ab diesem Monat – direkt von den Häusern und Ticketanbietern."}{" "}
            Alles für die nächsten Tage findest du unter <Link href="/entdecken">Entdecken</Link>.
          </p>
        </div>
      </section>

      <div className={highlights ? "ab-seite" : undefined}>
        {highlights && (
          <>
            <AusblickSprung ziele={SPRUNG_ZIELE} />
            <div className="hl-buehne">
              <div className="container">
                <AusblickHighlights {...highlights} />
              </div>
            </div>
          </>
        )}

        <div className="container" id={highlights ? "alle-events" : undefined}>
          {highlights && eintraege.length > 0 && (
            <div className="ab-teilkopf">
              <h2 className="d">Alle großen Events, Monat für Monat</h2>
              <p>Jedes Konzert, jede Show, jedes Spiel in den nächsten Monaten – nach Kategorie und Monat filterbar.</p>
            </div>
          )}
          {eintraege.length ? (
            <AusblickFilter
              pfad={PFAD}
              kategorien={kategorien.map((k) => ({ slug: k.slug, name: kategorieInfo(k.slug).name }))}
              monate={monate.map((g) => ({ schluessel: g.schluessel, kategorien: zaehlen(g.termine) }))}
            >
              {monate.map((g) => {
                // Mit Abschnittsüberschrift darüber sind die Monate h3 (7b U6)
                const Ueberschrift = highlights ? "h3" : "h2";
                return (
                  <section
                    key={g.schluessel}
                    className="sektion"
                    aria-labelledby={`ab-${g.schluessel}`}
                    data-monat={g.schluessel}
                  >
                    <div className="sektionskopf">
                      <Ueberschrift className="d" id={`ab-${g.schluessel}`}>{g.monat}</Ueberschrift>
                    </div>
                    <div className="raster" role="list">
                      {g.termine.map((e) => (
                        <EventKarte key={e.id} e={e} heute={heute} variante="grid" mitKategorie grund={termineHinweis(nachEvent.get(e.id)!) ?? undefined} />
                      ))}
                    </div>
                  </section>
                );
              })}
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
      </div>
    </>
  );
}
