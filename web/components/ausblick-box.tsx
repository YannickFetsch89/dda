// Startseiten-Box „Große Events später im Jahr“ (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1 Q10, Schritt W2):
// sechs Einträge aus dem Ausblick (große Events, je Haus höchstens einer, über die Monate verteilt) und Link auf /ausblick.
// Eigene Suspense-Grenze auf der Startseite: der Fernpool lädt nach, die Startseite wartet nicht darauf.
import Link from "next/link";
import { Icon, KompaktKarte } from "@/components/karten";
import { Reihe } from "@/components/client";
import { AUSBLICK_BOX, ausblickBox, ausblickLaden } from "@/lib/ausblick";
import { highlightsJeMonat, ohneSensible, stadtHighlightEintraege } from "@/lib/highlights";
import { sensibleIdsLaden } from "@/lib/highlights-sensibel";
import { HIGHLIGHTS_AKTIV } from "@/lib/schalter";
import { ortKlassenLaden } from "@/lib/spielstaetten-daten";

export async function AusblickStartBox() {
  const { heute, eintraege } = await ausblickLaden();
  // Mit Highlights (Plan docs/plan-ausblick-highlights-2026-12-18.md, E17): aus den Stadt-Highlights, nach Highlight-Wert,
  // weiter je Haus einer und über die Monate verteilt
  // ohne sensible Events (Cursor-Prüfung Befund 1); ist die Sensibel-Menge nicht lesbar, Box wie bisher
  const sensibleIds = HIGHLIGHTS_AKTIV ? await sensibleIdsLaden() : null;
  const sensibel = sensibleIds ? new Set(sensibleIds) : null;
  const kandidaten = sensibel
    ? stadtHighlightEintraege(highlightsJeMonat(ohneSensible(eintraege, sensibel), new Map(await ortKlassenLaden()), heute))
    : eintraege;
  const auswahl = ausblickBox(kandidaten, AUSBLICK_BOX, !sensibel, heute).map((x) => x.e);
  if (!auswahl.length) return null;
  return (
    <section className="sektion" aria-labelledby="ausblick-start-titel">
      <div className="sektionskopf sektionskopf--stapeln">
        <h2 className="d" id="ausblick-start-titel">Große Events später im Jahr</h2>
        <Link href="/ausblick">
          Zum Ausblick <Icon name="arrow_forward" />
        </Link>
      </div>
      <div className="nur-mobil">
        <Reihe breite={280} label="Große Events später im Jahr">
          {auswahl.map((e) => <KompaktKarte key={e.id} e={e} heute={heute} />)}
        </Reihe>
      </div>
      <div className="picks-raster nur-desktop" role="list">
        {auswahl.map((e) => <KompaktKarte key={e.id} e={e} heute={heute} />)}
      </div>
    </section>
  );
}
