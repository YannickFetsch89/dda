// Weg aus der App in den Systembrowser (Plan docs/plan-app-2026-11-25.md, Abschnitt 5; Cursor-Prüfung Schritt 2, Befund 1).
// Eine eigene Seite wie /konto/datenschutz öffnet über AppLauncher wieder die App, weil sie ein App-Link ist. Diese
// Adresse ist bewusst KEIN App-Link (in der AASA ausgeschlossen, nicht in der Android-Positivliste): Das System gibt sie
// an Safari bzw. Chrome, und der Browser folgt der Umleitung auf die eigentliche Seite. Nur relative Ziele auf dieser
// Website, keine offene Weiterleitung (lib/im-browser.ts).
import { zielPfad } from "@/lib/im-browser";

export function GET(request: Request): Response {
  const ziel = zielPfad(new URL(request.url).searchParams.get("ziel"));
  return new Response(null, {
    status: 307,
    headers: { Location: ziel, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
