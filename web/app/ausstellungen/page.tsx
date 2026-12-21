// /ausstellungen – laufende und bald eröffnende Ausstellungen in Düsseldorf (Plan docs/plan-ausstellungen-2026-12-10.md,
// 4.5, Schritt 6). Erst die laufenden (bald endende zuerst, „Ende offen“ dahinter), dann die kommenden nach Eröffnung.
// Daten aus eventPoolLaden (Cache-Tag EVENTS_CACHE_TAG, kein eigener Cache); Liste in lib/landing-listen.ts.
// Tageslisten bleiben unverändert (Langläufer nur am Starttag).
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, Krumen, LinkChips } from "@/components/landing";
import { EventKarte, Icon, Leer } from "@/components/karten";
import { EventsUmschalter } from "@/components/events-umschalter";
import { eventPoolLaden } from "@/lib/daten";
import { kurzDatum } from "@/lib/datum";
import { LANDING_TAGE } from "@/lib/landing";
import { ausstellungenIndexierbar, ausstellungenListe } from "@/lib/landing-listen";
import { AUSSTELLUNGEN_TEXTE } from "@/lib/landing-texte";
import { eventListeJsonLd } from "@/lib/listen-json-ld";
import { seitenMetadaten } from "@/lib/seo";
import type { DddEvent } from "@/lib/typen";

const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";
const PFAD = "/ausstellungen";

export async function generateMetadata(): Promise<Metadata> {
  const pool = await eventPoolLaden();
  const { laufend, bald } = ausstellungenListe(pool);
  return seitenMetadaten({
    pfad: PFAD,
    titel: "Ausstellungen in Düsseldorf",
    beschreibung: `Ausstellungen in Düsseldorf: ${laufend.length} laufen gerade, ${bald.length} eröffnen in den nächsten ${LANDING_TAGE} Tagen. ${AUSSTELLUNGEN_TEXTE[0]}`.slice(0, 300),
    // Unter fünf Einträgen: für Besucher da, aber nicht im Index
    noindex: !ausstellungenIndexierbar(pool),
  });
}

/** Kommende Ausstellung: die Karte zeigt den Eröffnungstag, darunter das Ende (bei „Ende offen“ kein vorläufiges Datum). */
function endeText(e: DddEvent): string {
  return e.ende_offen ? "Ende offen" : `läuft bis ${kurzDatum(e.datum_bis!)}`;
}

export default async function Ausstellungen() {
  const pool = await eventPoolLaden();
  const { laufend, bald } = ausstellungenListe(pool);
  const anzahl = laufend.length + bald.length;
  const satz =
    pool.quelle !== "supabase"
      ? null
      : anzahl === 0
        ? "Gerade ist in Düsseldorf keine Ausstellung mit Laufzeit eingetragen."
        : `${laufend.length === 1 ? "Eine Ausstellung läuft" : `${laufend.length} Ausstellungen laufen`} gerade, ${bald.length === 1 ? "eine eröffnet" : `${bald.length} eröffnen`} in den nächsten ${LANDING_TAGE} Tagen.`;

  const krumen = [{ name: "Start", pfad: "/" }, { name: "Ausstellungen", pfad: PFAD }];
  const jsonLd = eventListeJsonLd(SITE_URL, "Ausstellungen in Düsseldorf", krumen, [...laufend, ...bald]);

  return (
    <div className="container sektion landing">
      <JsonLd daten={jsonLd} />
      <EventsUmschalter aktiv={null} innen />
      <Krumen teile={krumen} />
      <h1 className="d">Ausstellungen in Düsseldorf</h1>
      {AUSSTELLUNGEN_TEXTE.map((t) => (
        <p key={t} className="landing__text">{t}</p>
      ))}
      {satz && <p className="tagesatz">{satz}</p>}

      {anzahl === 0 ? (
        <div className="sektion">
          <Leer titel="Gerade keine Ausstellungen eingetragen.">
            <Link href="/kategorie/kultur" className="link">
              Kultur in Düsseldorf <Icon name="arrow_forward" />
            </Link>
          </Leer>
        </div>
      ) : (
        <>
          {laufend.length > 0 && (
            <section className="sektion" aria-labelledby="ausstellungen-laufend">
              <h2 id="ausstellungen-laufend" className="d">Läuft gerade</h2>
              <div className="sektion raster" role="list">
                {laufend.map((e) => (
                  <EventKarte key={e.id} e={e} heute={pool.heute} variante="grid" />
                ))}
              </div>
            </section>
          )}
          {bald.length > 0 && (
            <section className="sektion" aria-labelledby="ausstellungen-bald">
              <h2 id="ausstellungen-bald" className="d">Eröffnet bald</h2>
              <div className="sektion raster" role="list">
                {bald.map((e) => (
                  <EventKarte key={e.id} e={e} heute={pool.heute} variante="grid" grund={endeText(e)} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <LinkChips
        titel="Weiter stöbern"
        links={[
          { name: "Kultur", pfad: "/kategorie/kultur" },
          { name: "Heute", pfad: "/heute" },
          { name: "Wochenende", pfad: "/wochenende" },
          { name: "Kostenlos", pfad: "/kostenlos" },
          { name: "Ausblick", pfad: "/ausblick" },
        ]}
      />
    </div>
  );
}
