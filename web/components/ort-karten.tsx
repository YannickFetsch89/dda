// Darstellungs-Komponenten für Orte (Guides) – Card nach Design-Handoff v2, Ansicht 12/14
import Link from "next/link";
import { BildImg } from "./client";
import { Icon } from "./karten";
import { dddWertung, istEmpfehlung, istKindercafe, kueche, preisKurz, wertungText, zahl } from "@/lib/guide-filter";
import { artInfo } from "@/lib/kneipen";
import { ortBildUrl } from "@/lib/orte";
import type { DddOrt } from "@/lib/typen";
import type { KartenOrt } from "./guide-karte";

/** Basis-Route eines Ort-Typs (Guide-Hub). */
export function ortRoute(typ: string): string {
  switch (typ) {
    case "restaurant":
    case "imbiss":
    case "cafe":
      return "/guides/restaurants-cafes";
    case "kneipe":
      return "/guides/kneipen-bars";
    case "club":
      return "/guides/clubs";
    case "spielplatz":
      return "/guides/spielplaetze";
    case "ausflug":
      return "/guides/ausfluege";
    case "wochenendtipp":
      return "/guides/wochenend-trips";
    case "weihnachtsmarkt":
      return "/guides/weihnachtsmaerkte";
    default:
      return "/guides/restaurants-cafes";
  }
}

/** URL-Pfad zur Detailseite eines Ortes. */
export function ortPfad(o: DddOrt): string {
  return `${ortRoute(o.typ)}/${encodeURIComponent(o.slug)}`;
}

const TYP_ICON: Record<string, string> = {
  restaurant: "restaurant",
  imbiss: "lunch_dining",
  cafe: "local_cafe",
  kneipe: "sports_bar",
  club: "nightlife",
  spielplatz: "sp:spielplatz",
  ausflug: "hiking",
  wochenendtipp: "luggage",
  weihnachtsmarkt: "wm:markt",
};

export function typIcon(typ: string): string {
  return TYP_ICON[typ] ?? "place";
}

export function typLabel(typ: string): string {
  switch (typ) {
    case "restaurant": return "Restaurant";
    case "imbiss": return "Schnellimbiss";
    case "cafe": return "Café";
    case "kneipe": return "Kneipe";
    case "club": return "Club";
    case "spielplatz": return "Spielplatz";
    case "ausflug": return "Ausflug";
    case "wochenendtipp": return "Wochenend-Trip";
    case "weihnachtsmarkt": return "Weihnachtsmarkt";
    case "baeckerei": return "Bäckerei";
    default: return typ;
  }
}

/** Typ-Label eines Ortes: Kneipen zeigen ihre Unterart (Brauhaus, Bar, Kneipe) – auch im Restaurant-Hub; Kindercafés eigenes Label. */
export function ortTypLabel(o: DddOrt): string {
  if (istKindercafe(o)) return "Kindercafé";
  return o.typ === "kneipe" ? artInfo(o).label : typLabel(o.typ);
}

/** Schaukelpferd für Kindercafés (eigenes Piktogramm, public/guides/icons/sp-schaukelpferd.svg) */
export const KINDERCAFE_ICON = "sp:schaukelpferd";

export function ortTypIcon(o: DddOrt): string {
  if (istKindercafe(o)) return KINDERCAFE_ICON;
  return o.typ === "kneipe" ? artInfo(o).icon : typIcon(o.typ);
}

/** dies.das-Wertung als kleine Plakette („dies.das 8,9“), nur wenn die Website sie zeigt (siehe dddWertung). */
export function WertungPlakette({ o }: { o: DddOrt }) {
  const w = dddWertung(o);
  if (w == null) return null;
  return (
    <span className="gd-wertung" aria-label={`dies.das-Wertung ${wertungText(w)} von 10`}>
      <span className="gd-wertung__marke">dies.das</span><b>{wertungText(w)}</b>
    </span>
  );
}

/** Untertitel der Card: "Japanisch · Flingern · €€" (fehlende Teile entfallen). */
export function ortUntertitel(o: DddOrt): string {
  return [o.untertitel ?? kueche(o)?.name, o.stadtteil].filter(Boolean).join(" · ");
}

/** `hinweis`: kleine Pill oben links auf dem Bild, z. B. „Empfehlung“ bei Cafés neben Spielplätzen */
export function OrtKarte({ o, hinweis }: { o: DddOrt; hinweis?: string }) {
  const bild = ortBildUrl(o);
  // Label „dies.das Empfehlung“ ab empfehlungAb (Restaurants/Cafés 8,9, Kindercafés 8,5; nur wo die Wertung gezeigt wird)
  const pill = hinweis ?? (istEmpfehlung(o) ? "dies.das Empfehlung" : undefined);
  return (
    <article className="gd-karte" role="listitem">
      <Link href={ortPfad(o)} className="gd-karte__link">
        <div className="gd-karte__bild">
          {/* Name steht im selben Link – Bild ist dekorativ */}
          <BildImg src={bild} alt="" icon={ortTypIcon(o)} />
          {pill && <span className="badge badge--tipp gd-karte__hinweis">{pill}</span>}
          {preisKurz(o) && <span className="gd-karte__preis">{preisKurz(o)}</span>}
          {bild && o.bild_attribution && <span className="gd-karte__credit">Foto: {o.bild_attribution}</span>}
        </div>
        <div className="gd-karte__text">
          <span className="gd-typ"><Icon name={ortTypIcon(o)} />{ortTypLabel(o)}</span>
          <h3 className="gd-karte__name d">{o.name}</h3>
          <span className="gd-karte__sub">{ortUntertitel(o)}</span>
          <span className="gd-karte__meta">
            <WertungPlakette o={o} />
            {o.stadtteil && <span className="gd-karte__ort"><Icon name="location_on" />{o.stadtteil}</span>}
          </span>
          {o.tags.length > 0 && (
            <span className="gd-karte__tags">
              {o.tags.slice(0, 3).map((t) => <span key={t} className="gd-tag">{t}</span>)}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}

export function OrtKartenGrid({ orte, spalten = 3 }: { orte: DddOrt[]; spalten?: 3 | 4 }) {
  return (
    <div className={`gd-grid gd-grid--${spalten}`} role="list">
      {orte.map((o) => <OrtKarte key={o.id} o={o} />)}
    </div>
  );
}

/** Kompakter Datensatz für die Kartenansicht (nur was Liste, Pins und Popup brauchen). */
export function kartenOrte(orte: DddOrt[]): KartenOrt[] {
  return orte
    .filter((o) => o.latitude != null && o.longitude != null)
    .map((o) => ({
      id: o.id,
      name: o.name,
      typLabel: ortTypLabel(o),
      icon: ortTypIcon(o),
      stadtteil: o.stadtteil,
      preis: preisKurz(o),
      // Keine Google-Sterne/-Bewertungszahlen mehr (Wunsch 26.11.2026); eigene dies.das-Wertung, wo die Website sie zeigt
      rating: null,
      anzahl: null,
      wertung: dddWertung(o) != null ? wertungText(dddWertung(o)!) : null,
      empfehlung: istEmpfehlung(o) || undefined,
      bild: ortBildUrl(o),
      href: ortPfad(o),
      lat: o.latitude!,
      lng: o.longitude!,
    }));
}

/**
 * Treffer als einfache Linkliste unter der Karte: die Karte entsteht erst im Browser – so stehen die Orte
 * trotzdem im HTML (Suchmaschinen, KI-Crawler, Screenreader, ohne JavaScript). Höchstens `max` Einträge,
 * damit die Seite klein bleibt; alle Detailseiten stehen ohnehin in der Sitemap.
 */
export function OrtLinkListe({ orte, alleHref, max = 100, zusatz, pfad = ortPfad, typLabel = ortTypLabel, einheit = "Empfehlungen" }: {
  orte: DddOrt[];
  alleHref: string; // Kachelansicht mit allen Treffern
  max?: number;
  zusatz?: (o: DddOrt) => string | null | undefined;
  pfad?: (o: DddOrt) => string; // Club-Hub: Club-URL statt Haupt-URL
  typLabel?: (o: DddOrt) => string;
  einheit?: string;
}) {
  const liste = orte.slice(0, max);
  const gekuerzt = orte.length > liste.length;
  return (
    <details className="gd-alle-liste">
      <summary>
        <Icon name="list" />
        {gekuerzt ? `Die ${zahl(liste.length)} beliebtesten ${einheit} als Liste` : `Alle ${zahl(orte.length)} ${einheit} als Liste`}
      </summary>
      <ul>
        {liste.map((o) => (
          <li key={o.id}>
            <Link href={pfad(o)}>{o.name}</Link>
            <span className="muted">{[typLabel(o), zusatz?.(o), o.stadtteil].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
      {gekuerzt && (
        <Link href={alleHref} className="gd-alle-liste__mehr">
          Alle {zahl(orte.length)} {einheit} in der Kachelansicht<Icon name="arrow_forward" />
        </Link>
      )}
    </details>
  );
}
