// Sammelabschnitte auf /kategorie/stadtfuehrung (Teilplan docs/plan-sammelabschnitte-2027-01-01.md, 3.1):
// Sprungleiste „Beliebte Touren“ und je Format ein Abschnitt mit Text, Faktenzeile, Terminzeilen und Links auf die Reihen.
// Ohne Suspense, alles im ersten HTML; die Daten kommen fertig aus lib/sammelabschnitte.ts.
import { Fragment } from "react";
import Link from "next/link";
import { Icon, ListenZeile } from "./karten";
import { DAUER_HINWEIS, istDauerangebot, tagKurz } from "@/lib/datum";
import type { SammelAbschnitt } from "@/lib/sammelabschnitte";

export function SammelAbschnitte({ abschnitte }: { abschnitte: SammelAbschnitt[] }) {
  if (!abschnitte.length) return null;
  return (
    <>
      <nav className="sa-sprung" aria-labelledby="sa-sprung-titel">
        <h2 id="sa-sprung-titel">Beliebte Touren</h2>
        <div className="filterleiste">
          {abschnitte.map((a) => (
            <a key={a.format.anker} className="chip chip--tint" href={`#${a.format.anker}`}>
              {a.format.name}
            </a>
          ))}
        </div>
      </nav>
      {abschnitte.map((a) => (
        <section key={a.format.anker} className="sa" id={a.format.anker} aria-labelledby={`sa-${a.format.anker}`}>
          <h2 className="d" id={`sa-${a.format.anker}`}>{a.format.ueberschrift}</h2>
          <p className="landing__text">{a.format.text}</p>
          <p className="sa__fakten">
            {a.preis && (
              <span>
                <Icon name="confirmation_number" />
                {a.preis}
              </span>
            )}
            {a.touren > 1 && (
              <span>
                <Icon name="tour" />
                {a.touren} Touren
              </span>
            )}
            <span>
              <Icon name="event_repeat" />
              {a.anzahl === 1 ? "1 Termin" : `${a.anzahl} Termine`} in den nächsten 60 Tagen
            </span>
          </p>
          <div className="reihe__termine">
            {a.zeilen.map((e) => (
              <ListenZeile key={e.id} e={e} zeit={istDauerangebot(e) ? DAUER_HINWEIS : tagKurz(e.datum)} />
            ))}
          </div>
          {a.links.length > 0 && (
            <p className="sa__mehr">
              <Icon name="event_repeat" /> Alle Termine:{" "}
              {a.links.map((l, i) => (
                <Fragment key={l.slug}>
                  {i > 0 && " · "}
                  <Link className="link" href={`/reihe/${encodeURIComponent(l.slug)}`}>
                    {l.name}
                  </Link>
                </Fragment>
              ))}
            </p>
          )}
        </section>
      ))}
    </>
  );
}
