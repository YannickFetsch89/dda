// HTTP-Antworten der Sitemap-Routen (Plan Sitemap-Indexierung E9, E11): 200 mit XML und 10 Minuten Cache, 503 bei
// Ladefehlern ohne Cache und mit Retry-After, 404 für unbekannte Teil-Sitemaps.
export const SITEMAP_RETRY_AFTER = 600;

export function xmlAntwort(xml: string): Response {
  return new Response(xml, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" },
  });
}

export function fehlerAntwort(): Response {
  return new Response("Sitemap gerade nicht verfügbar. Bitte später noch einmal versuchen.", {
    status: 503,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": String(SITEMAP_RETRY_AFTER),
    },
  });
}

export function nichtGefunden(): Response {
  return new Response("Nicht gefunden", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
