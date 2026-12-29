// Hinweis oben auf der Seite eines abgelaufenen Events. Die Seite bleibt online und indexierbar.
// Führt zum nächsten Termin derselben Reihe, sonst zum nächsten Termin am selben Ort, sonst zu /entdecken
// (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 4, E7).
import Link from "next/link";
import { terminZeit, type NaechsterTermin } from "@/lib/abgelaufen";
import { eventPfad } from "@/lib/pfade";
import { anzeigeTitel } from "@/lib/termine";

export function AbgelaufenHinweis({ abgelaufen, naechster = null, heute }: { abgelaufen: boolean; naechster?: NaechsterTermin; heute?: string }) {
  if (!abgelaufen) return null;
  return (
    <p className="abgelaufen-hinweis" role="status">
      <span className="icon" aria-hidden data-icon="history" />
      <span>
        <b>Dieses Event hat bereits stattgefunden.</b>{" "}
        {naechster && heute ? (
          naechster.art === "reihe" ? (
            <>
              Nächster Termin:{" "}
              <Link href={eventPfad(naechster.e)} className="link">
                {terminZeit(naechster.e, heute)}
              </Link>
            </>
          ) : (
            <>
              Als Nächstes am selben Ort:{" "}
              <Link href={eventPfad(naechster.e)} className="link">
                {anzeigeTitel(naechster.e.titel, naechster.e.ort)}
              </Link>{" "}
              ({terminZeit(naechster.e, heute)})
            </>
          )
        ) : (
          <Link href="/entdecken" className="link">
            Aktuelle Events in Düsseldorf entdecken
          </Link>
        )}
      </span>
    </p>
  );
}
