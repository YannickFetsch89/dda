import type { NextConfig } from "next";

// Bauen neben der laufenden Website (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md, E1/E6): Der Deploy baut abwechselnd
// nach web/.next-a und web/.next-b, website.sh startet Next mit demselben Ordner. Erlaubt sind nur diese drei Namen
// (gleiche Liste wie lib/next-ordner.ts); fehlt die Variable oder steht etwas anderes darin → .next, lokal wie bisher.
const NEXT_ORDNER_ERLAUBT = [".next", ".next-a", ".next-b"] as const;
const nextOrdnerWert = process.env.DDA_NEXT_ORDNER;
const nextOrdner = (NEXT_ORDNER_ERLAUBT as readonly string[]).includes(nextOrdnerWert ?? "") ? nextOrdnerWert! : ".next";

const nextConfig: NextConfig = {
  distDir: nextOrdner,
  // Eigene tsconfig je A/B-Ordner (E6): Sie schließt nur die Typen dieses Ordners ein. Sonst prüfte der Build die
  // veraltete validator.ts des anderen Ordners mit und scheiterte, sobald eine Seite gelöscht oder umbenannt wurde.
  typescript: nextOrdner === ".next" ? {} : { tsconfigPath: `tsconfig${nextOrdner}.json` },
  cacheComponents: true,
  partialPrefetching: true,
  // Gespeicherte Detailseiten (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E4): nach 10 Minuten im Hintergrund
  // neu, verworfen erst nach 14 Tagen – ein seltener Abruf (Google) bekommt die gespeicherte Fassung sofort.
  // Antwort-Kopf: s-maxage=600, stale-while-revalidate=1209000.
  cacheLife: {
    seite: { stale: 300, revalidate: 600, expire: 1209600 },
  },
  // Eigener Seiten-Speicher (E15): der Datei-Speicher von Next plus fehlende .rsc-Datei und gespeicherte Tag-Liste –
  // sonst rendert Next 16.4.6 gespeicherte Seiten nach Neustart oder Verdrängung neu (Begründung in cache-speicher.cjs).
  cacheHandler: require.resolve("./cache-speicher.cjs"),
  // HSTS (SEO-/GEO-Plan, Maßnahme 10): Browser rufen die Domain ein Jahr lang nur noch per HTTPS auf.
  // Hier statt in nginx, weil der verwaltete Server keinen Zugriff auf die nginx-Konfiguration erlaubt.
  // includeSubDomains: alle Subdomains (www, admin) sprechen HTTPS – neue Subdomains brauchen ein Zertifikat.
  // Über http (lokale Entwicklung) ignorieren Browser den Header.
  async headers() {
    return [
      {
        source: "/:pfad*",
        headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }],
      },
      // Konto-Seiten nie in den Index (Plan Nutzerkonten 12) – zusätzlich zur Metadata; KEIN Disallow in robots.ts,
      // sonst sähe Google das noindex nicht. Zweiter Eintrag im selben Array, damit die HSTS-Regel bleibt.
      {
        source: "/konto/:pfad*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // Admin-Bereich (Plan Admin-Dashboard 3.2): nie in den Index, nie zwischenspeichern, keinen Referrer weitergeben.
      // Zusätzlich zu den Köpfen aus proxy.ts (zweite Sicherung).
      {
        source: "/admin/:pfad*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/api/admin/:pfad*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      // App-Links (Plan App, Abschnitt 3 Punkt 4): beide Dateien als JSON, ohne Umleitung. Die AASA-Datei hat keine Endung,
      // ohne diesen Kopf läge der Typ nicht fest. Apple holt sie über sein CDN; eine Stunde Cache reicht.
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      // Eigene Fotos (web/public/ort-bilder): eine Woche cachen statt max-age=0 (Cursor-Prüfung 19.11.2026).
      // Getauschte Weihnachtsmarkt-Fotos bekommen über foto_version eine neue URL (?v=), alte Kopien stören also nicht.
      {
        source: "/ort-bilder/:pfad*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      // Karten-Daten (50-MB-Kartendatei, Schriften, Symbole): einen Tag im Browser cachen statt max-age=0 (Plan
      // Crawl-Geschwindigkeit E6). Dateinamen ohne Prüfsumme, daher kein immutable. Bewusst NICHT der MapLibre-Worker
      // (/karte/maplibre-gl-worker.mjs): Er wird bei jedem Build neu kopiert und muss zur Version im Bundle passen.
      ...["/karte/region.pmtiles", "/karte/fonts/:pfad*", "/karte/sprites/:pfad*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      })),
    ];
  },
  // Der Restaurant-Guide ist von /restaurants nach /guides/restaurants-cafes umgezogen (Design-Handoff v2)
  async redirects() {
    return [
      { source: "/restaurants", destination: "/guides/restaurants-cafes", permanent: true },
      { source: "/restaurants/:slug", destination: "/guides/restaurants-cafes/:slug", permanent: true },
    ];
  },
};

export default nextConfig;
