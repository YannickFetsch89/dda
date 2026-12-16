// Push-Gerät ohne Konto melden (Plan App A6, Abschnitt 4 Punkt 2 und 5): { token, plattform, vorher?, wochenende? }.
// Lebenszeichen und tokenReceived schicken nur { token, plattform } (bzw. mit `vorher` beim Token-Wechsel); der
// Wochenend-Schalter schickt { token, wochenende }. nutzer_id ändert diese Route nie, erinnerungen werden ignoriert.
// Origin muss die eigene Seite sein (auch mit Bearer), höchstens 4 KB, Limits „push“ (120/h) und „push-neu“ (10/h).
import { absenderIp, zuVieleAnfragen } from "@/lib/formulare";
import { kontoAntwort } from "@/lib/konto/route";
import { meldungLesen, PUSH_LIMIT } from "@/lib/push-geraet";
import { anonymPruefen, meldungAusfuehren } from "@/lib/push-geraet-server";
import { APP_PUSH } from "@/lib/schalter";
import { dienstClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const ip = absenderIp(request.headers); // Header zuerst: nie vorgerendert (Cache Components)
  if (!APP_PUSH) return kontoAntwort(404, { fehler: "Nicht gefunden." });
  const nein = anonymPruefen(request);
  if (nein) return kontoAntwort(nein.status, { fehler: nein.fehler });
  if (zuVieleAnfragen(PUSH_LIMIT.name, ip, PUSH_LIMIT.max, PUSH_LIMIT.fensterMs)) {
    return kontoAntwort(429, { fehler: "Zu viele Anfragen. Bitte versuch es später noch einmal.", code: "zu_viele" });
  }
  let body: Record<string, unknown>;
  try {
    const roh = await request.json();
    if (!roh || typeof roh !== "object" || Array.isArray(roh)) throw new Error("kein Objekt");
    body = roh as Record<string, unknown>;
  } catch {
    return kontoAntwort(400, { fehler: "Ungültige Anfrage." });
  }
  const m = meldungLesen(body);
  if (!m) return kontoAntwort(400, { fehler: "Ungültige Anfrage." });
  const db = dienstClient();
  if (!db) return kontoAntwort(503, { fehler: "Gerade nicht möglich. Bitte versuch es später." });
  try {
    const r = await meldungAusfuehren(db, { ...m, erinnerungen: null }, null, ip);
    return r.ok ? kontoAntwort(200, { ok: true, ...r.zustand }) : kontoAntwort(r.status, { fehler: r.fehler, code: r.code });
  } catch (e) {
    console.error(`Push-Gerät (ohne Konto) fehlgeschlagen: ${e instanceof Error ? e.name : "unbekannt"}`);
    return kontoAntwort(500, { fehler: "Das hat leider nicht geklappt." });
  }
}
