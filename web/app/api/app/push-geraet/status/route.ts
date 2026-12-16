// Status eines Push-Geräts (Plan App Abschnitt 4 Punkt 3): { token } → { bekannt, wochenende, erinnerungen, mit_konto }.
// Das Token steht im Body, nie in der Adresse. Schreibt nichts, auch zuletzt_gesehen_am nicht. Nennt nie die nutzer_id.
// Gleiche Ursprungsprüfung, 4 KB und Limit „push“ wie die anonyme Meldung.
import { absenderIp, zuVieleAnfragen } from "@/lib/formulare";
import { kontoAntwort } from "@/lib/konto/route";
import { PUSH_LIMIT, statusAus, tokenGueltig } from "@/lib/push-geraet";
import { anonymPruefen, statusLesen } from "@/lib/push-geraet-server";
import { APP_PUSH } from "@/lib/schalter";
import { dienstClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const ip = absenderIp(request.headers);
  if (!APP_PUSH) return kontoAntwort(404, { fehler: "Nicht gefunden." });
  const nein = anonymPruefen(request);
  if (nein) return kontoAntwort(nein.status, { fehler: nein.fehler });
  if (zuVieleAnfragen(PUSH_LIMIT.name, ip, PUSH_LIMIT.max, PUSH_LIMIT.fensterMs)) {
    return kontoAntwort(429, { fehler: "Zu viele Anfragen. Bitte versuch es später noch einmal.", code: "zu_viele" });
  }
  let token: unknown;
  try {
    token = ((await request.json()) as Record<string, unknown> | null)?.token;
  } catch {
    return kontoAntwort(400, { fehler: "Ungültige Anfrage." });
  }
  if (!tokenGueltig(token)) return kontoAntwort(400, { fehler: "Ungültige Anfrage." });
  const db = dienstClient();
  if (!db) return kontoAntwort(503, { fehler: "Gerade nicht möglich. Bitte versuch es später." });
  const zeile = await statusLesen(db, token);
  if (zeile === "fehler") return kontoAntwort(503, { fehler: "Gerade nicht möglich. Bitte versuch es später." });
  return kontoAntwort(200, statusAus(zeile));
}
