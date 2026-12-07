// Guide-Detail Kneipe/Bar (Design-Handoff v2, Ansichten 20 und 21)
// Name, Beschreibung und Adresse stehen außerhalb jeder Suspense-Grenze (erste HTML-Antwort);
// nur Öffnungszeiten (Wochentag), Events und Ähnliche Kneipen werden nachgeladen.
export const instant = false;
import { guideStadtteilPfad, stadtteilPfad } from "@/lib/landing";
import { seitenAlternates } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { istSichtbarerClub } from "@/lib/clubs";
import { Suspense } from "react";
import { GoogleKarte, Reihe } from "@/components/client";
import { ClubProfilLink } from "@/components/club-karte";
import { EventKarte, Icon } from "@/components/karten";
import { KneipenKarte } from "@/components/kneipen-karte";
import { InfoZeile, Oeffnungszeiten, domain } from "@/components/ort-detail";
import { OrtProgramm } from "@/components/ort-programm";
import { eventPoolLaden } from "@/lib/daten";
import { dddWertung, istEmpfehlung, sortieren, wertungText } from "@/lib/guide-filter";
import { RAUCHER_TEXT, artInfo, happyHour, preisStufeKneipe, raucher, spezialitaeten, vibes } from "@/lib/kneipen";
import { kneipenLaden } from "@/lib/kneipen-daten";
import { barOrPubJsonLd, brotkrumenJsonLd } from "@/lib/kneipen-json-ld";
import { jsonLdText } from "@/lib/json-ld";
import { ortBildUrl, ortLaden, sichereUrl, slugDekodieren } from "@/lib/orte";
import { OrtHero } from "@/components/ort-hero";
import { BeschreibungText } from "@/components/beschreibung-text";
import { kurzBeschreibung } from "@/lib/beschreibung";
import type { DddOrt } from "@/lib/typen";

const BASIS = "/guides/kneipen-bars";
const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";
type Props = { params: Promise<{ slug: string }> };

const artName = (o: DddOrt) => artInfo(o).label;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const slug = slugDekodieren((await props.params).slug);
  const ort = slug ? await ortLaden(slug) : null;
  if (!ort || ort.typ !== "kneipe") return { title: "Nicht gefunden" };
  const bild = ortBildUrl(ort);
  const titel = `${ort.name} – ${artName(ort)} in ${ort.stadtteil ?? "Düsseldorf"}`;
  const beschreibung =
    kurzBeschreibung(ort.beschreibung, 160) ??
    `${ort.name}: ${artName(ort)} in ${ort.stadtteil ?? "Düsseldorf"}. Empfohlen von dies.das.düsseldorf.`;
  const pfad = `${BASIS}/${encodeURIComponent(ort.slug)}`;
  return {
    title: titel,
    description: beschreibung,
    alternates: seitenAlternates(pfad),
    openGraph: { title: titel, description: beschreibung, url: pfad, type: "website", siteName: "dies.das.düsseldorf", locale: "de_DE", ...(bild ? { images: [{ url: bild }] } : {}) },
    twitter: { card: bild ? "summary_large_image" : "summary", title: titel, description: beschreibung, ...(bild ? { images: [bild] } : {}) },
  };
}

// Events in der Nähe: Nightlife und Musik zuerst (Events haben keine Koordinaten → gleicher Stadtteil)
const BEVORZUGT = new Set(["nightlife", "musik"]);

async function EventsInDerNaehe({ ort }: { ort: DddOrt }) {
  if (!ort.stadtteil) return null;
  const pool = await eventPoolLaden();
  const events = pool.events
    .filter((e) => e.stadtteil === ort.stadtteil && !e.abgesagt && (e.datum >= pool.heute || (e.datum_bis ?? "") >= pool.heute))
    .sort((a, b) =>
      Number(!BEVORZUGT.has(a.kategorie)) - Number(!BEVORZUGT.has(b.kategorie)) ||
      a.datum.localeCompare(b.datum) || (a.uhrzeit ?? "").localeCompare(b.uhrzeit ?? ""))
    .slice(0, 12);
  if (!events.length) return null;
  return (
    <section className="gd-abschnitt">
      <div className="gd-abschnitt__kopf">
        <h2 className="d">Events in der Nähe</h2>
        <Link href={stadtteilPfad(ort.stadtteil) ?? `/entdecken?stadtteil=${encodeURIComponent(ort.stadtteil)}&datum=woche`} className="link">Alle in {ort.stadtteil}</Link>
      </div>
      <Reihe breite={258} label={`Events in ${ort.stadtteil}`}>
        {events.map((e) => <EventKarte key={e.id} e={e} heute={pool.heute} variante="reihe" />)}
      </Reihe>
    </section>
  );
}

async function AehnlicheKneipen({ ort }: { ort: DddOrt }) {
  const eigene = new Set(spezialitaeten(ort));
  const alle = sortieren(await kneipenLaden(), "empfohlen").filter((o) => o.id !== ort.id);
  // Erst gleiche Spezialität im selben Stadtteil, dann gleicher Stadtteil, dann gleiche Spezialität
  const passt = (o: DddOrt) => spezialitaeten(o).some((s) => eigene.has(s));
  const auswahl = [
    ...new Map(
      [
        ...alle.filter((o) => o.stadtteil === ort.stadtteil && passt(o)),
        ...alle.filter((o) => o.stadtteil === ort.stadtteil),
        ...alle.filter(passt),
      ].map((o) => [o.id, o]),
    ).values(),
  ].slice(0, 4);
  if (!auswahl.length) return null;
  return (
    <section className="gd-abschnitt">
      <div className="gd-abschnitt__kopf">
        <h2 className="d">Ähnliche Kneipen</h2>
        <Link href={BASIS} className="link">Alle Kneipen &amp; Bars</Link>
      </div>
      <div className="gd-grid gd-grid--4 gd-grid--abend" role="list">
        {auswahl.map((o) => <KneipenKarte key={o.id} o={o} />)}
      </div>
    </section>
  );
}

export default async function KneipeDetail(props: Props) {
  const slug = slugDekodieren((await props.params).slug);
  const ort = slug ? await ortLaden(slug) : null;
  // Eine URL pro Ort: Restaurants bleiben unter /guides/restaurants-cafes
  // Zum Club umgetypt (früher hier gelistet, extras.vorher_typ): alte URL dauerhaft auf die Club-Seite
  if (ort?.typ === "club" && istSichtbarerClub(ort)) permanentRedirect(`/guides/clubs/${encodeURIComponent(ort.slug)}`);
  if (!ort || ort.typ !== "kneipe") notFound();

  const webseite = sichereUrl(ort.webseite);
  // Karte auf der Seite (Google erst nach Zustimmung, Zwei-Klick-Lösung wie bei den Events); „Route“ öffnet Google Maps
  const kartenAdresse = [ort.name, ort.adresse ?? `${ort.stadtteil ?? ""} Düsseldorf`.trim()].join(", ");
  const routeUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    ort.latitude != null && ort.longitude != null ? `${ort.latitude},${ort.longitude}` : kartenAdresse,
  )}`;
  const [strasse, ...ortTeil] = (ort.adresse ?? "").split(", ");
  const spez = spezialitaeten(ort);
  const vibe = vibes(ort);
  const hh = happyHour(ort);
  const rauch = raucher(ort);
  const preis = preisStufeKneipe(ort);
  const wertung = dddWertung(ort);
  const typZeile = [artName(ort), ort.stadtteil].filter(Boolean).join(" · ");
  const details = [
    spez.length > 0 && { label: "Spezialität", wert: spez.join(", ") },
    vibe.length > 0 && { label: "Atmosphäre", wert: vibe.join(", ") },
  ].filter(Boolean) as { label: string; wert: string }[];
  const pfad = `${BASIS}/${encodeURIComponent(ort.slug)}`;
  const jsonLd = [
    barOrPubJsonLd(ort, SITE_URL),
    brotkrumenJsonLd(SITE_URL, [
      { name: "Start", pfad: "/" },
      { name: "Kneipen & Bars", pfad: BASIS },
      { name: ort.name, pfad },
    ]),
  ];

  return (
    <div className="container gd-detail gd-seite gd-seite--abend">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <nav className="gd-krumen" aria-label="Brotkrumen">
        <Link href="/">Start</Link><span>/</span>
        <Link href={BASIS}>Kneipen &amp; Bars</Link><span>/</span>
        <span aria-current="page">{ort.name}</span>
      </nav>

      <OrtHero ort={ort} alt={`${ort.name}, ${artName(ort)} in ${ort.stadtteil ?? "Düsseldorf"}`} icon={artInfo(ort).icon}
        kreisAlt={`${ort.name}: Getränke und Essen`} />

      <div className="gd-detail__spalten">
        <div className="gd-detail__haupt">
          <span className="gd-typ gd-typ--gross gd-typ--abend"><Icon name={artInfo(ort).icon} />{typZeile}</span>
          <h1 className="d">{ort.name}</h1>
          {ort.highlight && <blockquote className="gd-zitat">{ort.highlight}</blockquote>}
          {/* Eigene redaktionelle Texte: Absätze und „**fett**“ wie bei Restaurants (30.11.2026) */}
          {ort.beschreibung && <div className="gd-detail__text"><BeschreibungText text={ort.beschreibung} fett /></div>}
          {vibe.length > 0 && (
            <div className="gd-detail__tags">{vibe.map((t) => <span key={t} className="gd-tag gd-tag--gross">{t}</span>)}</div>
          )}
          {details.length > 0 && (
            <div className="gd-details">
              <h2 className="d">Details</h2>
              {details.map((d) => (
                <div key={d.label} className="gd-details__zeile"><span className="muted">{d.label}</span><b>{d.wert}</b></div>
              ))}
            </div>
          )}
        </div>

        <aside className="gd-detail__seite">
          <div className="gd-info">
            <h2>Infos</h2>
            {ort.adresse && <InfoZeile icon="location_on" l1={strasse} l2={ortTeil.join(", ") || undefined} />}
            {ort.oeffnungszeiten && (
              <Suspense fallback={<InfoZeile icon="schedule" l1="Öffnungszeiten" />}>
                <Oeffnungszeiten text={ort.oeffnungszeiten} />
              </Suspense>
            )}
            {ort.telefon && <InfoZeile icon="phone" l1={<a href={`tel:${ort.telefon.replace(/[^\d+]/g, "")}`}>{ort.telefon}</a>} />}
            {spez.length > 0 && <InfoZeile icon="sports_bar" l1={spez.join(" · ")} l2="Spezialität" />}
            {hh && <InfoZeile icon="schedule" l1={`Happy Hour ${hh}`} l2="laut Gästebewertungen" />}
            {rauch && <InfoZeile icon="smoking_rooms" l1={RAUCHER_TEXT[rauch]} l2="laut Gästebewertungen" />}
            {preis && <InfoZeile icon="payments" l1={preis.zeile} l2={preis.text} />}
            {/* Eigene dies.das-Wertung wie bei Restaurants & Cafés; ab 8,5 „dies.das Empfehlung“ in Gold darüber (30.11.2026) */}
            {wertung != null && (istEmpfehlung(ort) ? (
              <InfoZeile icon="verified" l1={<span className="gd-gold">dies.das Empfehlung</span>}
                l2={<>dies.das-Wertung {wertungText(wertung)} / 10</>} />
            ) : (
              <InfoZeile icon="verified" l1={<>dies.das-Wertung <b>{wertungText(wertung)}</b> / 10</>} />
            ))}
          </div>
          {webseite && (
            <a href={webseite} target="_blank" rel="noopener" className="gd-knopf gd-knopf--navy">
              <Icon name="language" />Website<span className="gd-knopf__zusatz">{domain(webseite)}</span>
            </a>
          )}
          {ort.instagram && (
            <a href={`https://instagram.com/${encodeURIComponent(ort.instagram.replace(/^@/, ""))}`} target="_blank" rel="noopener" className="gd-knopf">
              <Icon name="photo_camera" />Instagram<span className="gd-knopf__zusatz muted">@{ort.instagram.replace(/^@/, "")}</span>
            </a>
          )}
          <ClubProfilLink o={ort} />
          <GoogleKarte adresse={kartenAdresse} routeUrl={routeUrl} />
          {ort.stadtteil && (
            <Link href={guideStadtteilPfad("kneipen-bars", ort.stadtteil)} className="link">Mehr Kneipen &amp; Bars in {ort.stadtteil}</Link>
          )}
        </aside>
      </div>

      {/* Programm über events.ort_id (Plan Locations 3.2/3.9) */}
      <Suspense fallback={null}>
        <OrtProgramm ort={ort} />
      </Suspense>
      <Suspense fallback={null}>
        <EventsInDerNaehe ort={ort} />
      </Suspense>
      <Suspense fallback={null}>
        <AehnlicheKneipen ort={ort} />
      </Suspense>
    </div>
  );
}
