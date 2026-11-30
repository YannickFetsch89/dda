// Linkseite für die Instagram-Bio (Plan docs/plan-social-2026-11-25.md, E14, Abschnitt 10): die Events unserer Posts der
// letzten 7 Tage, der neueste Magazin-Beitrag, Impressum und Datenschutz. Ohne eigene Cookies und eigenes Tracking
// (der Cookie-Banner der Website gilt auch hier), noindex.
// Das Impressum steht ganz oben – so ist es von Instagram aus mit 2 Klicks erreichbar (§ 5 DDG, A2).
export const instant = false;
import type { Metadata } from "next";
import Link from "next/link";
import { kurzDatum } from "@/lib/datum";
import { beitragPfad } from "@/lib/magazin";
import { beitraegeLaden } from "@/lib/magazin-daten";
import { seitenMetadaten } from "@/lib/seo";
import { linkEvents } from "@/lib/social/links";

export const metadata: Metadata = seitenMetadaten({
  pfad: "/links",
  titel: "Links aus Instagram und Facebook",
  beschreibung: "Die Events aus unseren aktuellen Posts auf Instagram und Facebook – mit Links zu allen Details.",
  noindex: true,
});

export default async function LinksSeite() {
  const [events, beitraege] = await Promise.all([linkEvents(), beitraegeLaden()]);
  const neuester = beitraege[0];
  return (
    <div className="container sektion mz-redaktion">
      <p style={{ fontSize: 14 }}>
        <Link href="/impressum">Impressum</Link> · <Link href="/datenschutz">Datenschutz</Link>
      </p>
      <h1 className="d">Aus unseren Posts</h1>
      <div className="mz-text">
        <p>Alle Events aus unseren aktuellen Posts auf Instagram und Facebook – ein Tipp, und du landest bei den Details.</p>
        {events.length ? (
          <ul>
            {events.map((e) => (
              <li key={e.pfad}>
                <Link href={e.pfad}>{e.titel}</Link>
                <br />
                <small>
                  {kurzDatum(e.datum)}
                  {e.uhrzeit ? ` · ${e.uhrzeit} Uhr` : ""} · {e.ort}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            Gerade keine Events aus unseren Posts – alle Tipps findest du auf der <Link href="/">Startseite</Link>.
          </p>
        )}
        {neuester ? (
          <p>
            Neu im Magazin: <Link href={beitragPfad(neuester)}>{neuester.titel}</Link>
          </p>
        ) : null}
        <p>
          <Link href="/">Alle Tipps auf diesdas.events</Link> · <Link href="/wochenende">Wochenende</Link> · <Link href="/magazin">Magazin</Link>
        </p>
      </div>
    </div>
  );
}
