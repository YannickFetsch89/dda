// Liefert das Foto eines Ortes über den eigenen Server aus (Bild-Proxy, siehe lib/bild-proxy.ts).
//
// - Eigenes Bild (orte.bild_url): wird geholt, auf der Platte gecached und durchgereicht.
//   Liegt es in web/public/ort-bilder/… (lib/orte.ts lokalesBild), verweist die Route nur per 308 dorthin.
// - Google-Foto (orte.extras.google_foto.name): Die Bildadresse wird serverseitig bei der Places API
//   abgefragt (skipHttpRedirect → photoUri, ohne Key) und das Bild durchgereicht. Der Browser spricht
//   dabei nie mit Google, der API-Key verlässt nie den Server. Google-Bilder werden nicht dauerhaft
//   gespeichert (Nutzungsbedingungen); nur die Bildadresse wird gecached, weil jeder Abruf kostet:
//     Treffer 30 Tage · dauerhaft kein Foto 1 Tag · vorübergehender Fehler 5 Minuten
//   Lehnt Google eine gecachte Bildadresse ab (abgelaufen), wird sie verworfen (max. 1×/Stunde je Ort).
// - ?bild=zweit: zweites Bild (Essen & Getränke, extras.bild_zweit) nach denselben Regeln (Restaurants & Cafés, 27.11.2026).
// - Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md: Der Cache-Schlüssel ist die feste Foto-Kennung (S5b,
//   Schalter FOTO_CACHE_JE_KENNUNG) – ein neuer Name desselben Fotos kostet keinen Google-Abruf. Fotos mit Markierung
//   „lädt nicht mehr“ antworten sofort 404, ohne Cache und ohne Google (S5, Schalter FOTO_MARKIERUNG_AUSBLENDEN).
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { bildAntwort, bildHolen } from "@/lib/bild-proxy";
import { clubLaden } from "@/lib/clubs-daten";
import { istSichtbarerClub } from "@/lib/clubs";
import { cacheSchluessel, rollenQuelle, type Rolle } from "@/lib/ort-foto-quelle";
import { lokalesBild, ortLaden, slugDekodieren, titelGoogleFotoWeg, zweitGoogleWeg } from "@/lib/orte";
import { spielplatzLaden } from "@/lib/spielplaetze-daten";
import { leseClient } from "@/lib/supabase-server";
import type { DddOrt } from "@/lib/typen";
import { weihnachtsmarktLaden } from "@/lib/weihnachtsmaerkte-daten";

const FOTO_BREITE = 1200;
// Nur echte Ressourcennamen gehen an Google (rollenQuelle in lib/ort-foto-quelle.ts prüft sie)
const TAG = 24 * 3600;

type Ergebnis = { adresse: string | null; voruebergehend?: boolean };

const fotoTag = (slug: string) => `ort-foto:${slug}`.slice(0, 256);
const zuletztVerworfen = new Map<string, number>();

/** Abgelaufene Google-Bildadresse verwerfen – höchstens einmal pro Stunde je Ort (jeder Neuabruf kostet). */
function adresseVerwerfen(slug: string): void {
  const jetzt = Date.now();
  if (jetzt - (zuletztVerworfen.get(slug) ?? 0) < 3600_000) return;
  zuletztVerworfen.set(slug, jetzt);
  revalidateTag(fotoTag(slug), { expire: 0 });
}

/** Nur Bildadressen von Google ohne Key verwenden. */
function gueltigeGoogleAdresse(wert: unknown): string | null {
  if (typeof wert !== "string") return null;
  try {
    const url = new URL(wert);
    const googleHost = url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com");
    return url.protocol === "https:" && googleHost && !/[?&]key=/i.test(url.search) ? wert : null;
  } catch {
    return null;
  }
}

async function googleFotoAdresse(name: string, slug: string): Promise<Ergebnis> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    console.warn("GOOGLE_PLACES_API_KEY fehlt in .env.local – Ort-Fotos können nicht geladen werden");
    return { adresse: null, voruebergehend: true };
  }
  try {
    const antwort = await fetch(
      `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${FOTO_BREITE}&skipHttpRedirect=true`,
      { headers: { "X-Goog-Api-Key": key } },
    );
    if (!antwort.ok) {
      // 400/403/404: Foto-Name abgelaufen o.ä. → erneuert der Job scraper/orte/google_fotos_erneuern.py (alle 2 Wochen)
      console.warn(`Ort-Foto für '${slug}' nicht geladen: HTTP ${antwort.status}`);
      return { adresse: null, voruebergehend: antwort.status === 429 || antwort.status >= 500 };
    }
    const adresse = gueltigeGoogleAdresse(((await antwort.json()) as { photoUri?: unknown }).photoUri);
    return { adresse, voruebergehend: false };
  } catch (err) {
    console.warn(`Ort-Foto für '${slug}' nicht geladen: ${err instanceof Error ? err.message : err}`);
    return { adresse: null, voruebergehend: true };
  }
}

/** Ort zum Slug, wie die Website ihn zeigt (Daten aus dem gecachten Pool – kein Google-Abruf). */
async function fotoOrt(slug: string) {
  // Club-Hub: Orte mit auch_club (z. B. Konvex) sind im Club-Hub sichtbar, auch wenn ihr Score im Haupt-Hub < 7 ist.
  // Club-Zeilen (typ = club) nur, wenn sie im Hub sichtbar sind (Freigabe!) – ortLaden kennt die Freigabe nicht.
  const geladen = await ortLaden(slug);
  // Spielplätze haben keinen qualitaets_score: eigener Zweig, nur aktive (abgeschaltete → 404, keine Weiterleitung)
  // Weihnachtsmärkte ebenso ohne Score: eigener Zweig, nur aktive
  return (geladen && (geladen.typ !== "club" || istSichtbarerClub(geladen)) ? geladen : null) ?? (await clubLaden(slug))
    ?? (await spielplatzLaden(slug)) ?? (await weihnachtsmarktLaden(slug));
}

/**
 * Foto-Stand eines Ortes direkt aus der Datenbank, ohne eigenen Cache. Nur für bildQuelle: Ein gecachter Lader
 * (ortLaden & Co.) würde seine Tags an den Foto-Eintrag vererben – dann machte jede Admin-Änderung an irgendeinem Ort
 * (Tag „orte“) alle Foto-Einträge alt, und jeder kostete wieder einen Google-Abruf. Ob der Ort gezeigt werden darf,
 * prüft GET vorher über fotoOrt (Plan S5b, Abweichung vom Plantext „derselbe Weg wie fotoOrt“, Historie 01.01.2027).
 */
async function fotoStand(slug: string): Promise<DddOrt | null> {
  const client = leseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("orte")
      .select("slug,typ,bild_url,google_foto:extras->google_foto,bild_zweit:extras->bild_zweit")
      .eq("aktiv", true)
      .eq("slug", slug)
      .maybeSingle();
    if (error || !data) return null;
    const z = data as { slug: string; typ: DddOrt["typ"]; bild_url: string | null; google_foto: unknown; bild_zweit: unknown };
    return { slug: z.slug, typ: z.typ, bild_url: z.bild_url, extras: { google_foto: z.google_foto, bild_zweit: z.bild_zweit } } as unknown as DddOrt;
  } catch (err) {
    console.warn(`Foto-Stand für '${slug}' nicht gelesen: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

/**
 * Bildquelle eines Ortes: { adresse, google } – gecached nach Ergebnis (siehe Kopfkommentar). Genau drei Argumente
 * (Plan K4): Slug, Rolle, Schlüssel. Den aktuellen Namen liest die Funktion selbst (fotoStand), damit er nicht Teil
 * des Cache-Schlüssels wird. Passt der gelesene Stand nicht mehr zum Schlüssel (Foto gerade getauscht, Lesefehler),
 * gibt es kurz kein Bild statt einer falschen Adresse.
 */
async function bildQuelle(slug: string, rolle: Rolle, schluessel: string): Promise<{ adresse: string | null; google: boolean }> {
  "use cache";
  cacheTag(fotoTag(slug));
  const ort = await fotoStand(slug);
  const q = rollenQuelle(ort, rolle);
  if (cacheSchluessel(q) !== schluessel) {
    cacheLife({ stale: 60, revalidate: 300, expire: 600 });
    return { adresse: null, google: false };
  }
  if (q.eigenes) {
    cacheLife({ stale: 3600, revalidate: TAG, expire: 7 * TAG });
    return { adresse: q.eigenes, google: false };
  }
  const ergebnis: Ergebnis = q.google ? await googleFotoAdresse(q.google, slug) : { adresse: null };
  // Genau ein cacheLife-Aufruf je Durchlauf, abhängig vom Ergebnis
  // Weihnachtsmärkte: gemerkte Google-Bildadresse höchstens 30 Tage (Plan Weihnachtsmärkte E12); übrige Hubs: Folgepunkt
  const hoechstens30Tage = ort?.typ === "weihnachtsmarkt";
  if (ergebnis.adresse) cacheLife(hoechstens30Tage ? { stale: TAG, revalidate: 20 * TAG, expire: 30 * TAG } : { stale: TAG, revalidate: 30 * TAG, expire: 45 * TAG });
  else if (ergebnis.voruebergehend) cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  // Dauerhaft kein Foto: bis S4 wie bisher 1–2 Tage (Plan K3/L2); S4 stellt auf { stale: 60, revalidate: 300, expire: 3600 } um
  else cacheLife(FEHLSCHLAG);
  return { adresse: ergebnis.adresse, google: true };
}

/** Fehlschlag-Profil (Plan S5b): bis zum Website-Deploy von S4 wie bisher, danach 1 Stunde. */
const FEHLSCHLAG = { stale: 3600, revalidate: TAG, expire: 2 * TAG };

export async function GET(req: NextRequest, ctx: RouteContext<"/ort-foto/[slug]">) {
  const slug = slugDekodieren((await ctx.params).slug);
  const ort = slug ? await fotoOrt(slug) : null;
  const rolle: Rolle = req.nextUrl.searchParams.get("bild") === "zweit" ? "zweit" : "titel";
  const quelleJetzt = rollenQuelle(ort, rolle);
  // Bild aus web/public (z. B. vom Veranstalter): direkt dorthin verweisen, nicht durch den Proxy holen
  const lokal = lokalesBild(quelleJetzt.eigenes);
  if (lokal) return new Response(null, { status: 308, headers: { Location: lokal, "Cache-Control": `public, max-age=${TAG}` } });
  // „lädt nicht mehr“ (nur der Job setzt das): ohne Cache-Zugriff und ohne Google-Abruf 404 (S5, Plan M1/K1)
  if (ort && (rolle === "zweit" ? zweitGoogleWeg(ort) : titelGoogleFotoWeg(ort))) return bildAntwort(null, TAG);
  const schluessel = slug ? cacheSchluessel(quelleJetzt) : null;
  // Ohne Foto gar nicht erst in den Cache bzw. zu Google
  const quelle = slug && schluessel ? await bildQuelle(slug, rolle, schluessel) : null;
  // Google-Fotos nur durchreichen (nicht auf der Platte speichern), eigene Bilder cachen
  if (!slug || !quelle?.adresse) return bildAntwort(null, TAG);
  const { bild, status } = await bildHolen(quelle.adresse, !quelle.google);
  // 400/403/404/410 von Google = Bildadresse abgelaufen oder ungültig → beim nächsten Aufruf neu abfragen
  if (!bild && quelle.google && status !== undefined && [400, 403, 404, 410].includes(status)) adresseVerwerfen(slug);
  // Google-Fotos: nur der Browser darf cachen (keine geteilten Caches)
  return bildAntwort(bild, TAG, quelle.google);
}
