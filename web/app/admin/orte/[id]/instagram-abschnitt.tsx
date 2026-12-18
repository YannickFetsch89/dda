"use client";
// Instagram-Kandidaten eines Orts bestätigen (Plan docs/plan-orte-instagram-2026-12-16.md, 4.4, F3/F6): Kandidaten aus
// scraper/orte/instagram_handles.py (extras.instagram_kandidaten) mit Bewertung, Kontoname und Follower aus Meta
// Business Discovery; Knöpfe Übernehmen/Verwerfen → admin_ort_instagram (database/orte_instagram_2026-12-17.sql).
// Das Feld „Instagram“ in den Stammdaten bleibt frei editierbar (gleiche Handle-Regel).
import { instagramKandidaten, type InstagramKandidat } from "@/lib/admin/orte";
import type { Ausfuehren } from "./guide-abschnitte";

const BEWERTUNG_TEXT: Record<InstagramKandidat["bewertung"], string> = {
  sicher: "sicher – bei Instagram ist die Website des Hauses eingetragen",
  wahrscheinlich: "wahrscheinlich – Link steht auf der Website des Hauses",
  prüfen: "prüfen",
};

const zahlDe = (n: number) => n.toLocaleString("de-DE");

export function InstagramAbschnitt({
  o,
  ausfuehren,
  laeuft,
}: {
  o: { instagram: string | null; instagram_kandidaten?: unknown; instagram_verworfen?: unknown };
  ausfuehren: Ausfuehren;
  laeuft: boolean;
}) {
  const kandidaten = instagramKandidaten(o.instagram_kandidaten);
  const verworfen = Array.isArray(o.instagram_verworfen) ? o.instagram_verworfen.filter((v): v is string => typeof v === "string") : [];
  if (!kandidaten.length && !verworfen.length) return null;

  async function uebernehmen(k: InstagramKandidat) {
    const ersetzt = o.instagram && o.instagram !== k.handle ? ` Das bisherige Handle @${o.instagram} wird ersetzt.` : "";
    if (!window.confirm(`@${k.handle} als Instagram-Handle übernehmen?${ersetzt} Social nennt es dann in Posts zu diesem Ort.`)) return;
    await ausfuehren({ aktion: "instagram", instagram: "uebernehmen", handle: k.handle }, `@${k.handle} übernommen.`);
  }

  return (
    <section className="admin-karte">
      <h2>Instagram</h2>
      <p>
        {o.instagram ? (
          <>
            Gesetzt: <strong>@{o.instagram}</strong>.{" "}
          </>
        ) : (
          "Noch kein Handle gesetzt. "
        )}
        Gefunden auf der Website des Hauses, abgeglichen mit Instagram (Meta). Vor dem Übernehmen das Profil ansehen – es öffnet
        sich in einem neuen Tab.
      </p>
      {kandidaten.length > 0 && (
        <ul className="admin-liste">
          {kandidaten.map((k) => (
            <li key={k.handle} className="admin-liste__eintrag">
              <strong>
                <a href={`https://www.instagram.com/${encodeURIComponent(k.handle)}/`} target="_blank" rel="noreferrer noopener">
                  @{k.handle}
                </a>
              </strong>
              <span>
                <span className={`admin-marke-klein${k.bewertung === "sicher" ? "" : " admin-marke-klein--warnung"}`} title={k.grund ?? undefined}>
                  {k.bewertung}
                </span>
                {!k.name_passt && (
                  <span className="admin-marke-klein admin-marke-klein--warnung" title="Kontoname passt nicht zum Namen des Orts – z. B. Künstler oder Veranstalter auf der Seite">
                    ⚠ Name passt nicht
                  </span>
                )}
                {k.gruppe_orte && (
                  <span className="admin-marke-klein" title="Dasselbe Konto steht bei mehreren Orten (F6). Empfehlung aus dem Lauf: Haben die meisten Orte ein eigenes Konto, die eigenen nehmen, sonst das übergeordnete.">
                    bei {k.gruppe_orte} Orten{k.gruppe_empfehlung ? ` · ${k.gruppe_empfehlung}` : ""}
                  </span>
                )}
                <br />
                <small>
                  {BEWERTUNG_TEXT[k.bewertung]}
                  {k.grund && k.bewertung !== "sicher" ? ` (${k.grund})` : ""}
                  {" · "}
                  {k.name ?? "Name unbekannt"}
                  {k.follower !== null && ` · ${zahlDe(k.follower)} Follower`}
                  {k.website && ` · bei Instagram: ${k.website}`}
                  {k.quelle && (
                    <>
                      {" · "}
                      <a href={k.quelle} target="_blank" rel="noreferrer noopener">
                        gefunden hier
                      </a>
                    </>
                  )}
                  {k.datum && ` · Lauf vom ${k.datum.split("-").reverse().join(".")}`}
                </small>
              </span>
              <span className="admin-knopfreihe">
                <button type="button" className="admin-knopf" disabled={laeuft} onClick={() => uebernehmen(k)}>
                  Übernehmen
                </button>
                <button
                  type="button"
                  className="admin-knopf admin-knopf--leise"
                  disabled={laeuft}
                  onClick={() => ausfuehren({ aktion: "instagram", instagram: "verwerfen", handle: k.handle }, `@${k.handle} verworfen – kommt nicht wieder.`)}
                >
                  Verwerfen
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {kandidaten.length > 1 && (
        <p>
          <button
            type="button"
            className="admin-knopf admin-knopf--leise"
            disabled={laeuft}
            onClick={() => {
              if (window.confirm("Alle Kandidaten verwerfen? Sie kommen bei späteren Läufen nicht wieder.")) {
                void ausfuehren({ aktion: "instagram", instagram: "alle_verwerfen" }, "Alle Kandidaten verworfen.");
              }
            }}
          >
            Alle verwerfen
          </button>
        </p>
      )}
      {verworfen.length > 0 && (
        <p>
          <small>Verworfen (kommt nicht wieder): {verworfen.map((v) => `@${v}`).join(", ")}</small>
        </p>
      )}
    </section>
  );
}
