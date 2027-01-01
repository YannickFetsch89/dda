// Einheitliche Seiten-Metadaten (SEO-/GEO-Plan Nov. 2026, Maßnahme 2): Canonical, Open Graph und Twitter
// aus einer Hand. metadataBase steht im Layout – Pfade bleiben relativ.
//
// Regel: Eine indexierbare Seite kanonisiert auf sich selbst. Varianten mit Filter-/Such-Parametern bekommen
// „noindex, follow“ und KEIN Canonical auf eine andere URL – beides zusammen wären widersprüchliche Signale.
import type { Metadata } from "next";
import { FACEBOOK_URL, INSTAGRAM_URL, MAGAZIN_VERLINKT, SOCIAL_PROFILE_VERLINKT } from "./schalter";

export const SITE_NAME = "dies.das.düsseldorf";

/** Feed des Magazins (Plan Redaktion 5.6). */
const FEED = { url: "/magazin/feed.xml", title: "dies.das.düsseldorf – Magazin" };
const REDAKTION = "Redaktion dies.das.düsseldorf";

/**
 * alternates für eine Seite (Plan Redaktion 5.6, Cursor-Prüfung 1 Befund 5): Canonical und – sobald das Magazin
 * verlinkt ist – der Feed-Link. Ein eigenes alternates ersetzt das des Layouts komplett; deshalb setzt jede Seite mit
 * Canonical den Feed-Link über diese Hilfe mit. Ohne canonical (Layout) nur der Feed-Link.
 */
export function seitenAlternates(canonical?: string): NonNullable<Metadata["alternates"]> {
  return {
    ...(canonical ? { canonical } : {}),
    ...(MAGAZIN_VERLINKT ? { types: { "application/rss+xml": [FEED] } } : {}),
  };
}
/** Erster Satz von /ueber – derselbe Satz steht in Organization.description (SEO-/GEO-Plan, Maßnahme 8). */
export const MARKE_SATZ =
  "dies.das.düsseldorf ist ein tagesaktueller Eventkalender und Freizeitguide für Düsseldorf, mit Guides auch für Neuss und Ratingen.";

/** Organization + WebSite fürs Layout: eine Entität für die Domain diesdas.events und die Schreibweise dies.das.düsseldorf. */
export function markeJsonLd(siteUrl: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organisation`,
        name: SITE_NAME,
        url: `${siteUrl}/`,
        logo: `${siteUrl}/icon.svg`,
        description: MARKE_SATZ,
        // Redaktionsgrundsätze des Magazins (Plan Redaktion 5.4), erst mit dem Livegang
        ...(MAGAZIN_VERLINKT ? { publishingPrinciples: `${siteUrl}/magazin/redaktion` } : {}),
        // sameAs (Social-Media-Profile) erst, wenn Instagram aktiv bespielt wird (Plan Social, Schritt 9)
        ...(SOCIAL_PROFILE_VERLINKT ? { sameAs: [INSTAGRAM_URL, FACEBOOK_URL] } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        alternateName: "diesdas.events",
        url: `${siteUrl}/`,
        inLanguage: "de-DE",
        publisher: { "@id": `${siteUrl}/#organisation` },
        // Das Suchfeld auf /entdecken schickt genau diesen Parameter (name="q")
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${siteUrl}/entdecken?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}
/** Vorschaubild für Seiten ohne eigenes Foto (Wortmarke auf Navy, 1200×630) */
export const STANDARD_BILD = { url: "/og-standard.png", width: 1200, height: 630, alt: "dies.das.düsseldorf – Was geht heute in Düsseldorf?" };

type SP = Record<string, string | string[] | undefined>;

/** Hat die URL Parameter (außer den ausdrücklich ignorierten)? */
export function hatParameter(sp: SP, ignorieren: string[] = []): boolean {
  return Object.entries(sp).some(([k, v]) => !ignorieren.includes(k) && v !== undefined && v !== "");
}

export interface SeitenAngaben {
  /** Kanonischer Pfad, z. B. „/heute“ */
  pfad: string;
  /** Titel (läuft durch das Titel-Template des Layouts); weglassen = Standardtitel des Layouts */
  titel?: string;
  beschreibung?: string;
  /** Vorschaubild (absolute oder relative URL) */
  bild?: string | null;
  /** Alt-Text des Vorschaubilds (og:image:alt, twitter:image:alt); Standard: der Social-Titel, sonst der Seitentitel */
  bildAlt?: string;
  /**
   * Eigener Titel für Open Graph und Twitter (geteilte Links); Standard: der Seitentitel. Eventseiten geben hier den
   * kurzen Titel ohne Datum und Ort (Plan Search-Console-Befunde, E3).
   */
  socialTitel?: string;
  /** Variante mit Parametern → noindex, follow, ohne Canonical */
  noindex?: boolean;
  /**
   * Magazin-Beitrag (Plan Redaktion 5.5): og:type article mit Zeiten und Rubrik; Autor ist immer die Redaktion
   * (article:author und <meta name="author">), nie das Pseudonym.
   */
  artikel?: { veroeffentlicht: string; aktualisiert?: string | null; rubrik: string };
}

/**
 * Robots für indexierbare Seiten: große Bildvorschau (Google Discover), Snippets ungekürzt. Steht im Layout; Seiten,
 * die robots selbst setzen, müssen im indexierbaren Fall diesen Wert setzen – „undefined“ würde ihn überschreiben.
 */
export const ROBOTS_INDEX = { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } as const;

/** Für robots.txt gesperrte Pfade (Begründung in app/robots.ts) */
export const ROBOTS_GESPERRT = [
  "/api/",
  "/?", // Startseite mit Datum (/?datum=…)
  "/entdecken?",
  "/wochenende?",
  "/stadtteile?",
  "/guides/*?", // Filter der Guides (?genre=, ?stadtteil=, ?tag=, …)
  "/ausblick?", // Kategorie-Filter (?kategorie=) – filtert seit Plan Sitemap-Indexierung 6a nur im Browser
  "/karte/", // Kartendatei (50 MB), Schriften, Symbole, Worker – nur für die Karte im Browser (Plan Crawl-Geschwindigkeit E6)
];

export function seitenMetadaten({ pfad, titel, beschreibung, bild, bildAlt, socialTitel, noindex = false, artikel }: SeitenAngaben): Metadata {
  // Eigenes Bild (Event-Foto/Symbolbild – dieselbe URL, die der Mensch sieht), sonst das Standardbild
  const teilen = socialTitel ?? titel;
  const alt = bildAlt ?? teilen;
  const bilder = bild ? [{ url: bild, ...(alt ? { alt } : {}) }] : [STANDARD_BILD];
  return {
    ...(titel ? { title: titel } : {}),
    ...(beschreibung ? { description: beschreibung } : {}),
    // Indexierbar: Canonical (+ Feed-Link); noindex: kein alternates (sonst fremdes Canonical, seo-a1.test.ts)
    ...(noindex ? { robots: { index: false, follow: true } } : { alternates: seitenAlternates(pfad) }),
    ...(artikel ? { authors: [{ name: REDAKTION, url: "/magazin/redaktion" }] } : {}),
    // Layout-Felder (siteName, locale, type) wiederholen: ein eigenes openGraph-Objekt ersetzt das des Layouts
    openGraph: {
      siteName: SITE_NAME,
      locale: "de_DE",
      ...(artikel
        ? {
            type: "article" as const,
            publishedTime: artikel.veroeffentlicht,
            ...(artikel.aktualisiert ? { modifiedTime: artikel.aktualisiert } : {}),
            section: artikel.rubrik,
            authors: [REDAKTION],
          }
        : { type: "website" as const }),
      url: pfad,
      ...(teilen ? { title: teilen } : {}),
      ...(beschreibung ? { description: beschreibung } : {}),
      images: bilder,
    },
    twitter: {
      card: "summary_large_image",
      ...(teilen ? { title: teilen } : {}),
      ...(beschreibung ? { description: beschreibung } : {}),
      images: bild ? [{ url: bild, ...(alt ? { alt } : {}) }] : [STANDARD_BILD],
    },
  };
}
