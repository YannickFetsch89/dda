// Tagesplaner (Design-Ansicht 04), genutzt von /heute und /tag/[datum]
import Link from "next/link";
import { Icon, Leer, eventPfad } from "./karten";
import { Zeitleiste, type Abschnitt } from "./zeitleiste";
import { eventPoolLaden, fernPoolLaden, istFern } from "@/lib/daten";
import { TAGESZEITEN, ersteUhrzeitIn, filtern, istKostenlos, nachZeit, tageszeiten } from "@/lib/ableitungen";
import { WT_LANG, plusTage, tagMonat, wochentag } from "@/lib/datum";
import { jsonLdText } from "@/lib/json-ld";
import { eventListeJsonLd } from "@/lib/listen-json-ld";
import { datumText, hoehepunkte, standText, tagesSatz } from "@/lib/tagestext";
import { anzeigeTitel } from "@/lib/termine";
import { EventsUmschalter } from "@/components/events-umschalter";

const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";

// In „Tagesminuten“ wie die Zuordnung in lib/ableitungen.ts (tageszeitVon): Zeiten vor 6 Uhr gehören
// zur Nacht und zählen als 24:00 + Uhrzeit (00:30 → 1470), siehe tagesminuten() in zeitleiste.tsx
const GRENZEN: Record<string, [number, number]> = {
  morgens: [6 * 60, 12 * 60],
  nachmittags: [12 * 60, 18 * 60],
  abends: [18 * 60, 23 * 60],
  nachts: [23 * 60, 30 * 60],
};

function tagHref(tag: string, heute: string) {
  return tag === heute ? "/heute" : tag === plusTage(heute, 1) ? "/morgen" : `/tag/${tag}`;
}

/** Tage, die es als indexierte Seite gibt (Sitemap-Fenster: heute plus 13 Tage) – nur dorthin verlinkt die Leiste unten. */
const FENSTER_TAGE = 14;

/**
 * pfad: kanonischer Pfad der Seite („/heute“ oder „/tag/2026-11-12“) – für Brotkrumen und ItemList.
 * Rendert ohne Suspense direkt ins erste HTML (Daten aus dem Cache): H1, Tages-Satz und die Liste stehen als Text da.
 */
export async function Tagesplaner({ tag: tagProp, tageVoraus, pfad }: { tag?: string; tageVoraus?: number; pfad: string }) {
  const pool = await eventPoolLaden();
  const { heute } = pool;
  // /morgen: Tag relativ zu heute (aus dem Pool, damit Seite und Daten denselben „heute“ haben)
  const tag = tagProp ?? (tageVoraus ? plusTage(heute, tageVoraus) : undefined);
  // Vergangene Tage: Der Pool beginnt mit heute – nie die heutigen Events unter ein altes Datum schreiben
  if (tag && tag < heute) return <VergangenerTag tag={tag} heute={heute} pfad={pfad} />;
  const d = tag ?? heute;
  const istHeute = d === heute;
  const titel = istHeute ? "Heute" : d === plusTage(heute, 1) ? "Morgen" : WT_LANG[wochentag(d)];
  const untertitel = istHeute || d === plusTage(heute, 1) ? `${WT_LANG[wochentag(d)]}, ${tagMonat(d)}` : tagMonat(d);

  // Tage hinter Tag 60 kommen aus dem Fernpool (Plan Quellen-Ausbau 6.1, W1)
  const quelle = istFern(d, heute) ? await fernPoolLaden() : pool;
  const events = filtern(quelle.events, { von: d, bis: d }).sort(nachZeit);
  const ganztags = events.filter((e) => !e.uhrzeit);
  const abschnitte: Abschnitt[] = TAGESZEITEN.map((t) => ({
    name: t.name,
    bereich: t.bereich,
    icon: t.icon,
    von: GRENZEN[t.key][0],
    bis: GRENZEN[t.key][1],
    // Events nach Mitternacht (vor 6 Uhr) laufen unter "Nachts" ans Ende.
    // Gebündelte Termine (z.B. 11 und 19 Uhr) erscheinen in jedem passenden Abschnitt.
    events: events.filter((e) => tageszeiten(e).includes(t.key)).sort((a, b) => {
      const n = (x: string | null) => (x && x < "06:00" ? `3${x}` : `1${x}`);
      return n(ersteUhrzeitIn(a, t.key)).localeCompare(n(ersteUhrzeitIn(b, t.key)));
    }),
  }));
  if (ganztags.length) abschnitte.unshift({ name: "Ganztägig", bereich: "ohne feste Uhrzeit", icon: "calendar_today", von: -1, bis: -1, events: ganztags });

  // Satz aus denselben Zeilen, die die Liste zeigt (gebündelte Termine zählen einmal) – nicht bei Beispieldaten
  // (Ausfall der Datenbank): die wären keine echte Zählung
  const satz = pool.quelle === "supabase" ? tagesSatz(d, events) : null;
  const stand = pool.quelle === "supabase" ? standText(pool.jetzt) : null;
  // Höhepunkte und Sprünge in passende Filter (Plan Search-Console-Befunde, Schritt 3, E6) – nur bei echten Daten
  const spitze = satz ? hoehepunkte(events) : [];
  const morgen = d === plusTage(heute, 1);
  const datumKey = istHeute ? "heute" : morgen ? "morgen" : d;
  const sprung = [
    ...(satz && events.some((e) => tageszeiten(e).includes("abends"))
      ? [{ href: `/entdecken?datum=${datumKey}&tageszeit=abends`, text: istHeute ? "Heute Abend" : morgen ? "Morgen Abend" : "Am Abend" }]
      : []),
    ...(satz && events.some(istKostenlos)
      ? [{ href: `/entdecken?datum=${datumKey}&preis=kostenlos`, text: istHeute ? "Kostenlos heute" : morgen ? "Kostenlos morgen" : "Kostenlos an diesem Tag" }]
      : []),
  ];
  const jsonLd = eventListeJsonLd(
    SITE_URL,
    `Events in Düsseldorf am ${datumText(d)}`,
    [{ name: "Start", pfad: "/" }, { name: istHeute ? "Heute" : pfad === "/morgen" ? "Morgen" : `Events am ${datumText(d)}`, pfad }],
    events,
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <EventsUmschalter aktiv={pfad === "/heute" ? "heute" : pfad === "/morgen" ? "morgen" : null} />
      <div className="tagleiste">
        <div className="container tagleiste__inner">
          <Link href={tagHref(plusTage(d, -1), heute)} className="icon-btn" aria-label="Vorheriger Tag" aria-disabled={istHeute ? "true" : undefined} tabIndex={istHeute ? -1 : undefined}>
            <Icon name="chevron_left" />
          </Link>
          <div className="tagleiste__mitte">
            <h1 className="d">{titel}</h1>
            <span>
              {untertitel} · {events.length} Events in Düsseldorf
            </span>
          </div>
          <Link href={tagHref(plusTage(d, 1), heute)} className="icon-btn" aria-label="Nächster Tag">
            <Icon name="chevron_right" />
          </Link>
        </div>
      </div>
      <div className="container planer">
        {satz && <p className="tagesatz">{satz}</p>}
        {spitze.length > 0 && (
          <p className="tagesatz tagesatz__hoehepunkte">
            {spitze.length === 1 ? "Höhepunkt: " : "Höhepunkte: "}
            {spitze.map((e, i) => (
              <span key={e.id}>
                {i > 0 && (i === spitze.length - 1 ? " und " : ", ")}
                <Link href={eventPfad(e)} className="link">
                  {anzeigeTitel(e.titel, e.ort)}
                </Link>
              </span>
            ))}
            .
          </p>
        )}
        {sprung.length > 0 && (
          <p className="tagesatz__links">
            {sprung.map((l) => (
              <Link key={l.href} href={l.href} className="link">
                {l.text} <Icon name="arrow_forward" />
              </Link>
            ))}
          </p>
        )}
        {stand && <p className="tagesatz__stand muted">{stand}</p>}
        {events.length ? (
          <Zeitleiste abschnitte={abschnitte} istHeute={istHeute} />
        ) : (
          <div className="sektion">
            <Leer titel={istHeute ? "Heute ist es ruhig." : "Für diesen Tag ist noch nichts eingetragen."}>
              <Link href="/wochenende" className="link">
                Schau mal ins Wochenende <Icon name="arrow_forward" />
              </Link>
            </Leer>
          </div>
        )}
        <TagNavigation tag={d} heute={heute} />
      </div>
    </>
  );
}

/** Vortag, Heute, Folgetag als Textlinks unter der Liste – nur Tage im Sitemap-Fenster (kein leeres Archiv). */
function TagNavigation({ tag, heute }: { tag: string; heute: string }) {
  const ende = plusTage(heute, FENSTER_TAGE - 1);
  const vortag = plusTage(tag, -1);
  const folgetag = plusTage(tag, 1);
  const links = [
    ...(vortag >= heute ? [{ href: tagHref(vortag, heute), text: `← ${vortag === heute ? "Heute" : `${WT_LANG[wochentag(vortag)]}, ${tagMonat(vortag)}`}`, rel: "prev" }] : []),
    ...(tag !== heute && vortag !== heute ? [{ href: "/heute", text: "Heute", rel: undefined }] : []),
    ...(folgetag <= ende ? [{ href: tagHref(folgetag, heute), text: `${folgetag === plusTage(heute, 1) ? "Morgen" : `${WT_LANG[wochentag(folgetag)]}, ${tagMonat(folgetag)}`} →`, rel: "next" }] : []),
  ];
  if (!links.length) return null;
  return (
    <nav className="tagnav sektion" aria-label="Weitere Tage">
      {links.map((l) => (
        <Link key={l.href} href={l.href} rel={l.rel} className="link">
          {l.text}
        </Link>
      ))}
    </nav>
  );
}

/** Ein vergangener Tag: ehrlich als vorbei zeigen (die Seite ist noindex, siehe app/tag/[datum]/page.tsx). */
function VergangenerTag({ tag, heute, pfad }: { tag: string; heute: string; pfad: string }) {
  const jsonLd = eventListeJsonLd(SITE_URL, "", [{ name: "Start", pfad: "/" }, { name: `Events am ${datumText(tag)}`, pfad }], []);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <EventsUmschalter aktiv={pfad === "/heute" ? "heute" : pfad === "/morgen" ? "morgen" : null} />
      <div className="tagleiste">
        <div className="container tagleiste__inner">
          <span className="icon-btn" aria-hidden />
          <div className="tagleiste__mitte">
            <h1 className="d">{WT_LANG[wochentag(tag)]}</h1>
            <span>{datumText(tag)}</span>
          </div>
          {/* Liegt auch der Folgetag zurück, direkt auf /heute – nicht weiter durchs leere Archiv */}
          <Link href={plusTage(tag, 1) < heute ? "/heute" : tagHref(plusTage(tag, 1), heute)} className="icon-btn" aria-label={plusTage(tag, 1) < heute ? "Heute" : "Nächster Tag"}>
            <Icon name="chevron_right" />
          </Link>
        </div>
      </div>
      <div className="container planer sektion">
        <p className="tagesatz">Der {datumText(tag)} ist vorbei.</p>
        <Leer titel="Dieser Tag liegt in der Vergangenheit.">
          <Link href="/heute" className="link">
            Was heute in Düsseldorf los ist <Icon name="arrow_forward" />
          </Link>
        </Leer>
      </div>
    </>
  );
}

export function TagesplanerSkeleton() {
  return (
    <>
      <EventsUmschalter aktiv={null} />
      <div className="tagleiste">
        <div className="container tagleiste__inner" style={{ height: 82 }} />
      </div>
      <div className="container planer sektion">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 84, marginBottom: 12, borderRadius: 16 }} />
        ))}
      </div>
    </>
  );
}
