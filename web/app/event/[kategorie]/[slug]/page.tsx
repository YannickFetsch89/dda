// Event-Detail via SEO-Slug: /event/{kategorie}/{slug}
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { ErwaehntImMagazin } from "@/components/magazin-verweise";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GoogleKarte, HerzButton, Reihe, TeilenButton, TeilenLeiste, ZurueckButton } from "@/components/client";
import { Bild, EventKarte, Icon, KatBadge, MonatsLabel, eventPfad } from "@/components/karten";
import { SAMMELABSCHNITTE_AKTIV, TITEL_VORLAGE_NEU, WEIHNACHTSMAERKTE_VERLINKT } from "@/lib/schalter";
import { sammelRueckverweis } from "@/lib/sammelabschnitte";
import { seitenTitelEvent } from "@/lib/event-titel";
import { KURZ_MUSTER, WM_BASIS, eintragFuerEvent, wmPfad } from "@/lib/weihnachtsmaerkte";
import { weihnachtsmaerkteLaden } from "@/lib/weihnachtsmaerkte-daten";
import { eventEinzelnLaden, eventPoolLaden, fernPoolLaden, istFern } from "@/lib/daten";
import { eventSeiteTag, eventTag, poolPflicht, slugTag } from "@/lib/seiten-speicher";
import { eventStartmenge } from "@/lib/sitemap-gruppen";
import { filtern, istKostenlos, istOnline, nachBeliebtheit } from "@/lib/ableitungen";
import { ganztaegigAnzeigen, istDauerangebot, kurzDatum, plusTage, tagLang } from "@/lib/datum";
import { stadtteilName } from "@/lib/stadtteile";
import { symbolbild } from "@/lib/symbolbild";
import { eventBildUrl } from "@/lib/bilder";
import { anzeigeTitel, termineAmTag, terminSchluessel } from "@/lib/termine";
import { istAbgelaufen, kommendeEmpfehlungen, naechsterTermin, ortSchluessel } from "@/lib/abgelaufen";
import { eventJsonLd, jsonLdText } from "@/lib/json-ld";
import { AbgelaufenHinweis } from "@/components/abgelaufen-hinweis";
import { BeschreibungText } from "@/components/beschreibung-text";
import { kurzBeschreibung } from "@/lib/beschreibung";
import { seitenMetadaten } from "@/lib/seo";
import { kategorie as kategorieInfo } from "@/lib/kategorien";
import { GUIDE_HUBS, guideStadtteilPfad, hubPasstZuEvent, inStadtteil, kanonischerStadtteil, kategoriePfad, stadtteilPfad, unterkategoriePfad, type GuideHub } from "@/lib/landing";
import { unterkategorieIndexierbar } from "@/lib/landing-listen";
import { hubOrte, stadtteileImHub } from "@/lib/guide-stadtteile";
import { clubProfil } from "@/lib/clubs";
import { clubsLaden } from "@/lib/clubs-daten";
import { eventOrtLink, ortZeileLaden } from "@/lib/spielstaetten-daten";
import { eventQuellenLaden, ortWebsite, ticketZiel } from "@/lib/ticket-button";
import { RAUSGEGANGEN, TICKETVERKAUF, rangGespeichert } from "@/lib/quellen-rang";
import { partnerLink } from "@/lib/tickets";
import { PartnerHinweis } from "@/components/partner-links";
import { ortPfad } from "@/components/ort-karten";
import { Krumen } from "@/components/landing";
import { brotkrumenJsonLd } from "@/lib/kneipen-json-ld";

const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";

type Props = { params: Promise<{ kategorie: string; slug: string }> };

// Gespeicherte Detailseite (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E2/E4/E5):
// - Startmenge: die nächsten Events aus der Teil-Sitemap; jede andere Adresse wird beim ersten Abruf vollständig
//   erzeugt (ensureStatic 'navigation' wartet auf die ganze Seite statt einer Hülle) und gespeichert.
// - Die ganze Seite liegt in EINER gespeicherten Komponente mit Profil „seite“ (neu nach 10 min, verworfen nach 14 Tagen);
//   der Default-Export liest nur params. Nichts Anfrageabhängiges (connection, searchParams, Uhr) – der Build prüft das.
// - Unbekannte Slugs beantwortet proxy.ts mit 404; notFound() bleibt Rückfall.
export async function generateStaticParams() {
  return eventStartmenge();
}

export const ensureStatic = "navigation";

// Ohne äußere Suspense-Grenze (Muster der Guide-Details): H1, Termin, Ort und Beschreibung stehen im ersten HTML.
export const instant = false;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params;
  return eventMetaDaten(decodeURIComponent(slug));
}

/**
 * Metadaten als eigener gespeicherter Eintrag (E4): Slug-Tag vor dem Laden (auch „nicht gefunden“ trägt ihn), ID-Tags
 * danach. Nicht ladbares Event oder nicht ladbarer Pool → wirft (keine gespeicherte „nicht gefunden“-/noindex-Fassung).
 */
async function eventMetaDaten(slug: string): Promise<Metadata> {
  "use cache";
  cacheTag(slugTag("event", slug));
  cacheLife("seite");
  const e = await eventEinzelnLaden(slug);
  if (!e) return { title: "Event nicht gefunden" };
  cacheTag(eventTag(e.id), eventSeiteTag(e.id));
  const beschreibung = kurzBeschreibung(e.beschreibung, 160) ?? `${tagLang(e.datum)}${e.uhrzeit ? `, ${e.uhrzeit} Uhr` : ""} · ${e.ort}`;
  const kurz = anzeigeTitel(e.titel, e.ort);
  // Vergangene Events: Seite bleibt (HTTP 200), aber 30 Tage nach dem letzten Event-Tag noindex (Maßnahme 13)
  // „heute“ aus dem gecachten Pool wie /tag/[datum] (kein new Date() beim Rendern)
  const { heute } = poolPflicht(await eventPoolLaden(), "Event-Pool");
  const langeVorbei = (e.datum_bis ?? e.datum) < plusTage(heute, -30);
  // <title> „Titel · Datum · Ort“ (Plan Search-Console-Befunde, Schritt 2); geteilte Links behalten den kurzen Titel
  const titel = TITEL_VORLAGE_NEU ? seitenTitelEvent(e, heute) : kurz;
  return seitenMetadaten({ pfad: eventPfad(e), titel, socialTitel: kurz, beschreibung, bild: eventBildUrl(e) ?? symbolbild(e), noindex: langeVorbei });
}

export default async function EventSeite(props: Props) {
  const { slug } = await props.params;
  return <EventSeiteGespeichert slug={decodeURIComponent(slug)} />;
}

function routenLink(adresse: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse)}`;
}

/**
 * Der ganze bisherige Seiteninhalt in einer gespeicherten Grenze (E4). Slug-Tag als erste Anweisung (vor notFound()),
 * Seiten-Tag nach dem Laden. Pool und – bei Events hinter Tag 60 – Fernpool sind Hauptdatensatz: nicht ladbar → wirft
 * (Pool-Regel), damit nie Beispieldaten oder leere Nachbarlisten gespeichert werden.
 */
async function EventSeiteGespeichert({ slug }: { slug: string }) {
  "use cache";
  cacheTag(slugTag("event", slug));
  cacheLife("seite");
  const e = await eventEinzelnLaden(slug);
  if (!e) notFound();
  cacheTag(eventTag(e.id), eventSeiteTag(e.id));

  const pool = poolPflicht(await eventPoolLaden(), "Event-Pool");
  const { heute } = pool;
  // Liegt das Event hinter Tag 60, kommen Nachbarn (weitere Uhrzeiten, ähnliche Events) aus dem Fernpool (Plan 6.1)
  const nachbarn = istFern(e.datum, heute) ? poolPflicht(await fernPoolLaden(), "Fernpool") : pool;
  // Weitere Uhrzeiten desselben Events am selben Tag (je Uhrzeit eine eigene Event-Seite)
  const termine = termineAmTag(nachbarn.alle, e);
  const titel = anzeigeTitel(e.titel, e.ort);
  // „Zum Termin um …“ nur, wenn dieser Termin einen eigenen Link hat (sonst führen alle Uhrzeiten zur selben Seite)
  const eigenerTerminLink = termine.length > 0 && !!e.quelle_url && termine.filter((t) => t.quelle_url === e.quelle_url).length === 1;
  const eigenerSchluessel = terminSchluessel(e);
  // Abgelaufen: Seite bleibt (HTTP 200, indexierbar), zeigt aber einen Hinweis und kommende Events
  const abgelaufen = istAbgelaufen(e, heute);
  const empfehlungen = abgelaufen ? kommendeEmpfehlungen(e, pool.events, heute) : [];
  // Nächster Termin derselben Reihe oder am selben Ort für den Hinweis (Plan Search-Console-Befunde, Schritt 4, E7)
  const naechster = abgelaufen ? naechsterTermin(e, pool.events, heute) : null;
  // Rückverweis auf den Sammelabschnitt der Kategorieseite: nur nach dem 60-Tage-Pool, nie nach dem Fernpool (Teilplan 3.2)
  const sammel = SAMMELABSCHNITTE_AKTIV && pool.quelle === "supabase" ? sammelRueckverweis(e, pool) : null;
  // „Weitere Events an diesem Ort“ nur, wenn die Suche dort auch kommende Events findet (keine leere Seite)
  const ortHatMehr =
    !!ortSchluessel(e.ort) &&
    filtern(pool.events, { von: heute, bis: plusTage(heute, 59), suche: e.ort, mitLanglaeufern: true }).some((x) => x.id !== e.id);
  const ortSuche = ortHatMehr ? `/entdecken?q=${encodeURIComponent(e.ort)}&datum=alle` : null;
  const aehnliche = abgelaufen ? [] : filtern(nachbarn.events, { von: plusTage(e.datum, -7) < heute ? heute : plusTage(e.datum, -7), bis: plusTage(e.datum, 7), kategorie: e.kategorie })
    .filter((x) => x.id !== e.id && terminSchluessel(x) !== eigenerSchluessel)
    .sort(nachBeliebtheit)
    .slice(0, 8);

  const online = istOnline(e);
  const adresse = e.adresse ?? `${e.ort}, Düsseldorf`;
  // Ende offen: nicht das vorläufige Datum nennen (Plan Ausstellungen 4.8)
  // Dauerangebot: kein Beginn als Termin (Plan Dauerangebote E7)
  const dauer = istDauerangebot(e);
  const zeitText = dauer
    ? "Jederzeit"
    : e.ende_offen
    ? `ab ${tagLang(e.datum, false)} · Ende offen`
    : e.datum_bis && e.datum_bis !== e.datum ? `${tagLang(e.datum, false)} bis ${kurzDatum(e.datum_bis)}` : tagLang(e.datum);
  const pfad = eventPfad(e);
  const kat = kategorieInfo(e.kategorie);
  const katPfad = kategoriePfad(e.kategorie);

  // Brotkrume (Feinschliff-Roadmap, Paket 1): immer Start › Kategorie › Eventtitel, bei „Sonstiges“ Start › Eventtitel.
  // Nie mit Unterkategorie oder Stadtteil – die stehen als eigene Links daneben.
  const krumen = [{ name: "Start", pfad: "/" }, ...(katPfad ? [{ name: kat.name, pfad: katPfad }] : []), { name: titel, pfad }];
  const jsonLd = [eventJsonLd(e, `${SITE_URL}${pfad}`, SITE_URL), brotkrumenJsonLd(SITE_URL, krumen)];

  // Unterkategorie-Seite nur verlinken, wenn sie indexierbar ist (Text freigegeben, genug Termine)
  const unter = e.unterkategorie && kat.unterkategorien.find((u) => u.slug === e.unterkategorie);
  const unterLink = unter && unterkategorieIndexierbar(pool, e.kategorie, unter.slug) ? { name: unter.name, pfad: unterkategoriePfad(e.kategorie, unter.slug) } : null;

  // Guide-Stadtteile, die es für den Stadtteil des Events gibt (nur indexierbare, ab fünf Orten)
  const st = kanonischerStadtteil(e.stadtteil);
  // Spielplätze nur bei Kategorie Familie (E16); die Schwelle (≥ 5 Plätze) prüft stadtteileImHub wie bei allen Hubs
  const hubs = (Object.keys(GUIDE_HUBS) as GuideHub[]).filter((h) => hubPasstZuEvent(h, e.kategorie));
  const [hubListen, clubs] = await Promise.all([st && !online ? Promise.all(hubs.map((h) => hubOrte(h))) : Promise.resolve([]), clubsLaden()]);
  const guideLinks = st
    ? hubs.flatMap((h, i) => (hubListen[i] && stadtteileImHub(h, hubListen[i]).some((x) => x.stadtteil === st) ? [{ name: `${GUIDE_HUBS[h].name} ${inStadtteil(st)}`, pfad: guideStadtteilPfad(h, st) }] : []))
    : [];
  // Guide-Ort: nur echte Clubs (typ club), exakt über die gepflegten Schreibweisen – auch_club-Orte haben eine andere Haupt-URL
  const clubTreffer = clubs.find((o) => o.typ === "club" && (clubProfil(o)?.eventOrte ?? []).includes(e.ort)) ?? null;
  // Genau ein Ortslink (Plan Locations 3.2): kanonische Seite des zugeordneten Ortes (events.ort_id); dann entfallen
  // der Suchlink und ein Club-Link, der auf ein anderes Ziel zeigen würde
  const ortLink = await eventOrtLink(e.id);
  // Ticket-Button (Plan Quellen-Ausbau 5.5.3/6.3): Ticket-Link des Hauses, sonst Ticketverkaufs-Quelle aus der Liste.
  // Nur für kommende, nicht abgesagte Events. Partner-Links kommen erst mit P2 (dann rel="sponsored").
  const ticketUrl = !abgelaufen && !e.abgesagt ? ticketZiel(e, e.ticket_url ? [] : await eventQuellenLaden(e.id)) : null;
  // Partner-Links (P2, 5.5.5): der Ticket-Button und – wenn die Hauptquelle selbst ein Ticketanbieter ist – der
  // Haupt-Button. Ohne Schalter/Kennung bleibt alles ein normaler Link (lib/tickets.ts).
  const tickets = ticketUrl ? partnerLink(ticketUrl) : null;
  const haupt = e.quelle_url && rangGespeichert(e) === TICKETVERKAUF && !e.abgesagt ? partnerLink(e.quelle_url) : e.quelle_url ? { url: e.quelle_url, partner: false } : null;
  const mitPartner = !abgelaufen && (!!tickets?.partner || !!haupt?.partner);
  // „Website von <Ort>“ (4.4): nur bei Events, die nur Rausgegangen kennt, über die Ortszuordnung (ort_id)
  const ortSeite = rangGespeichert(e) === RAUSGEGANGEN && e.ort_id ? ortWebsite(e, await ortZeileLaden(e.ort_id)) : null;
  const club = ortLink ? null : clubTreffer;
  // Weihnachtsmarkt-Guide (Plan Weihnachtsmärkte 3.3/5.6, Stufe 1b): Event meint einen Guide-Eintrag → Markt-Kasten,
  // sonst bei Weihnachtsmarkt im Titel ein Link auf den Hub. Nur mit Schalter.
  const wmEintraege = WEIHNACHTSMAERKTE_VERLINKT ? await weihnachtsmaerkteLaden() : [];
  const wmEintrag = WEIHNACHTSMAERKTE_VERLINKT ? eintragFuerEvent(e, wmEintraege) : null;
  const wmHubLink = WEIHNACHTSMAERKTE_VERLINKT && !wmEintrag && KURZ_MUSTER.test(e.titel);

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />
      <div className="detail-hero">
        <Bild e={e} eager vollstaendig alt={`${titel}, ${e.ort}`} symbolAlt={`Symbolbild: ${titel}`} />
        <div className="detail-hero__btns">
          <ZurueckButton />
          <div>
            <TeilenButton titel={titel} pfad={pfad} />
            <HerzButton id={e.id} titel={titel} gross laufzeit={e.datum_bis && e.datum_bis > e.datum ? { datum: e.datum, datumBis: e.datum_bis, endeOffen: e.ende_offen } : undefined} />
          </div>
        </div>
      </div>

      <div className="detail-sheet">
        <div className="container detail-raster">
          <div style={{ display: "flex", flexDirection: "column", gap: 28, minWidth: 0 }}>
            <header>
              <Krumen teile={krumen} />
              <AbgelaufenHinweis abgelaufen={abgelaufen} naechster={naechster} heute={heute} />
              {abgelaufen && (kategoriePfad(e.kategorie) || stadtteilPfad(e.stadtteil)) && (
                <p className="abgelaufen-links">
                  {kategoriePfad(e.kategorie) && (
                    <Link className="link" href={kategoriePfad(e.kategorie)!}>
                      Kommende {kategorieInfo(e.kategorie).name}-Events <Icon name="arrow_forward" />
                    </Link>
                  )}
                  {stadtteilPfad(e.stadtteil) && (
                    <Link className="link" href={stadtteilPfad(e.stadtteil)!}>
                      Was {inStadtteil(e.stadtteil!)} los ist <Icon name="arrow_forward" />
                    </Link>
                  )}
                </p>
              )}
              {/* Badge verlinkt die Kategorieseite – die Kante sagt Crawlern, wozu das Event gehört */}
              {kategoriePfad(e.kategorie) ? (
                <Link href={kategoriePfad(e.kategorie)!} className="badge-link" aria-label={`Alle Events: ${kategorieInfo(e.kategorie).name}`}>
                  <KatBadge slug={e.kategorie} />
                </Link>
              ) : (
                <KatBadge slug={e.kategorie} />
              )}
              {unterLink && (
                <Link href={unterLink.pfad} className="chip chip--tint unter-link">
                  {unterLink.name} in Düsseldorf
                </Link>
              )}
              <h1 className="detail__titel d">{titel}</h1>
              {e.abgesagt && (
                <p className="abgesagt-hinweis" role="status">
                  <Icon name="event_busy" />
                  <span>
                    <b>Dieses Event wurde abgesagt.</b> Ob es einen Ersatztermin gibt oder Tickets erstattet werden, erfährst du beim Veranstalter.
                  </span>
                </p>
              )}
              <div className="infozeilen">
                <div className="infozeile">
                  <span className="infozeile__kachel">
                    <Icon name="calendar_today" />
                  </span>
                  <div>
                    <b>
                      <MonatsLabel datum={e.datum} heute={heute} />
                      <time dateTime={e.datum_bis && e.datum_bis !== e.datum ? e.datum : `${e.datum}${e.uhrzeit ? `T${e.uhrzeit}` : ""}`}>{zeitText}</time>
                    </b>
                    <span>
                      {termine.length > 0
                        ? `${e.uhrzeit} Uhr · ${termine.length} Termine an diesem Tag`
                        : e.uhrzeit
                          ? `${e.uhrzeit} Uhr`
                          : dauer
                            ? "Ende offen"
                            : (e.uhrzeit_hinweis ?? (ganztaegigAnzeigen(e) ? "ganztägig" : "Uhrzeit siehe Veranstalter"))}
                    </span>
                  </div>
                </div>
                <div className="infozeile">
                  <span className="infozeile__kachel">
                    <Icon name={online ? "videocam" : "location_on"} />
                  </span>
                  <div>
                    <b>{e.ort}</b>
                    <span>
                      {online ? "Online-Veranstaltung" : (e.adresse ?? "Düsseldorf")}
                      {!online && e.stadtteil ? " · " : ""}
                      {!online && e.stadtteil && (stadtteilPfad(e.stadtteil) ? <Link href={stadtteilPfad(e.stadtteil)!}>{stadtteilName(e.stadtteil)}</Link> : stadtteilName(e.stadtteil))}
                    </span>
                  </div>
                </div>
                <div className="infozeile">
                  <span className="infozeile__kachel">
                    <Icon name="confirmation_number" />
                  </span>
                  <div>
                    <b>{e.preis ?? "Preis siehe Veranstalter"}</b>
                    {istKostenlos(e) && <span>Kein Eintritt</span>}
                  </div>
                </div>
              </div>
              {e.reihe && (
                <Link className="link reihen-link" href={`/reihe/${encodeURIComponent(e.reihe.slug)}`}>
                  <Icon name="event_repeat" /> Alle Termine dieser Reihe <Icon name="arrow_forward" />
                </Link>
              )}
              {sammel && (
                <Link className="link reihen-link reihen-link--sammel" href={sammel.pfad}>
                  <Icon name="tour" /> {sammel.text} <Icon name="arrow_forward" />
                </Link>
              )}
              {termine.length > 0 && (
                <div className="uhrzeit-wahl" role="group" aria-labelledby="uhrzeit-wahl-label">
                  <span className="uhrzeit-wahl__label" id="uhrzeit-wahl-label">Uhrzeit wählen</span>
                  <div className="uhrzeit-wahl__chips">
                    {termine.map((t) =>
                      t.id === e.id ? (
                        <span key={t.id} className="chip" aria-current="true">
                          {t.uhrzeit ?? "ohne Uhrzeit"}
                        </span>
                      ) : (
                        <Link
                          key={t.id}
                          href={eventPfad(t)}
                          className={`chip${t.abgesagt ? " chip--abgesagt" : ""}`}
                          aria-label={`${t.uhrzeit ?? "ohne Uhrzeit"} Uhr${t.abgesagt ? " (abgesagt)" : ""}`}
                          replace
                          scroll={false}
                        >
                          {t.uhrzeit ?? "ohne Uhrzeit"}
                        </Link>
                      ),
                    )}
                  </div>
                </div>
              )}
            </header>

            {!online && <GoogleKarte adresse={adresse} routeUrl={routenLink(adresse)} />}

            {e.beschreibung && (
              <section className="detail__abschnitt">
                <h2 className="d">Worum geht&apos;s</h2>
                <BeschreibungText text={e.beschreibung} fett />
              </section>
            )}

            {wmEintrag && (
              <p className="wm-eventkasten">
                <Icon name="wm:markt" />
                <span>
                  Alle Infos zum Markt – Öffnungszeiten, Sonderzeiten, Anfahrt und Besonderheiten:{" "}
                  <Link href={wmPfad(wmEintrag)}>{wmEintrag.name}</Link>
                </span>
              </p>
            )}
            {wmHubLink && (
              <p className="wm-eventkasten">
                <Icon name="wm:markt" />
                <span>Wer hat heute geöffnet? <Link href={WM_BASIS}>Alle Weihnachtsmärkte in Düsseldorf</Link></span>
              </p>
            )}
          </div>

          <aside className="detail-seite" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {haupt && !abgelaufen && (
              <a className="btn btn--gold btn--gross btn--block" href={haupt.url} target="_blank" rel={haupt.partner ? "sponsored noopener" : "noopener"}>
                {eigenerTerminLink && e.uhrzeit ? `Zum Termin um ${e.uhrzeit} Uhr` : "Zur Veranstalter-Seite"}
                <Icon name="open_in_new" />
              </a>
            )}
            {tickets && (
              <a className="btn btn--outline btn--gross btn--block" href={tickets.url} target="_blank" rel={tickets.partner ? "sponsored noopener" : "noopener"}>
                Tickets
                <Icon name="confirmation_number" />
              </a>
            )}
            {mitPartner && (
              <PartnerHinweis />
            )}
            {/* Abgelaufen: kein Ticket-Button mehr, nur ein schlichter Verweis auf den Original-Eintrag */}
            {e.quelle_url && abgelaufen && (
              <a className="link" href={e.quelle_url} target="_blank" rel="noopener">
                Original-Eintrag beim Veranstalter <Icon name="open_in_new" />
              </a>
            )}
            <section className="detail__abschnitt">
              <h2 className="d" style={{ fontSize: 22 }}>
                Teilen
              </h2>
              <TeilenLeiste titel={titel} pfad={pfad} />
            </section>
            {ortSeite && (
              <a className="link" href={ortSeite.url} target="_blank" rel="noopener">
                Website von {ortSeite.name} <Icon name="open_in_new" />
              </a>
            )}
            {e.quelle_name && <p className="quelle">Quelle: {e.quelle_name}</p>}
            {ortLink ? (
              <Link className="link" href={ortLink.pfad}>
                Mehr über {ortLink.name} und weitere Events dort <Icon name="arrow_forward" />
              </Link>
            ) : ortSuche && (
              <Link className="link" href={ortSuche}>
                Weitere Events an diesem Ort <Icon name="arrow_forward" />
              </Link>
            )}
            {e.stadtteil && (
              <Link className="link" href={stadtteilPfad(e.stadtteil) ?? `/entdecken?stadtteil=${encodeURIComponent(e.stadtteil)}&datum=woche`}>
                Was {inStadtteil(e.stadtteil)} los ist <Icon name="arrow_forward" />
              </Link>
            )}
            {club && (
              <Link className="link" href={ortPfad(club)}>
                Mehr über {club.name} im Club-Guide <Icon name="arrow_forward" />
              </Link>
            )}
            {guideLinks.length > 0 && (
              <section className="detail__abschnitt" aria-labelledby="guide-links">
                <h2 className="d" id="guide-links" style={{ fontSize: 22 }}>
                  Vorher oder nachher
                </h2>
                {guideLinks.map((g) => (
                  <Link key={g.pfad} className="link" href={g.pfad}>
                    {g.name} <Icon name="arrow_forward" />
                  </Link>
                ))}
              </section>
            )}
            {/* „Erwähnt im Magazin“ (Plan Redaktion 5.9): höchstens zwei Beiträge, die dieses Event einbetten */}
            <ErwaehntImMagazin eventId={e.id} />
          </aside>
        </div>

        {empfehlungen.length > 0 && (
          <section className="container sektion" aria-labelledby="kommende-events">
            <div className="sektionskopf">
              <h2 className="d" id="kommende-events">Kommende Events</h2>
              <Link href="/entdecken">Alle kommenden Events</Link>
            </div>
            <Reihe breite={200} label="Kommende Events">
              {empfehlungen.map((x) => (
                <EventKarte key={x.id} e={x} heute={heute} variante="reihe" />
              ))}
            </Reihe>
          </section>
        )}

        {aehnliche.length > 0 && (
          <section className="container sektion">
            <div className="sektionskopf">
              <h2 className="d">Ähnliche Events</h2>
              <Link href={katPfad ?? `/entdecken?kategorie=${e.kategorie}&datum=woche`}>
                {katPfad ? `Alle ${kat.name}-Events in Düsseldorf` : "Alle"}
              </Link>
            </div>
            <Reihe breite={200} label="Ähnliche Events">
              {aehnliche.map((x) => (
                <EventKarte key={x.id} e={x} heute={heute} variante="reihe" />
              ))}
            </Reihe>
          </section>
        )}
      </div>
    </article>
  );
}
