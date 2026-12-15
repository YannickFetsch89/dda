// Push-Gerät mit Konto melden (Plan App A6, Abschnitt 4 Punkt 2 und 5): { token, plattform, vorher?, wochenende?,
// erinnerungen? }. Trägt die nutzer_id aus der geprüften Sitzung ein; wechselt sie, wird erinnerungen false.
// Cookie + Origin der eigenen Seite (aendernd). Bei 401 schickt die App dieselbe Meldung an /api/app/push-geraet.
import { kontoAntwort, kontoRoute, ZEIT } from "@/lib/konto/route";
import { meldungLesen, PUSH_BODY_MAX } from "@/lib/push-geraet";
import { meldungAusfuehren } from "@/lib/push-geraet-server";
import { APP_PUSH } from "@/lib/schalter";
import { dienstClient } from "@/lib/supabase-server";

export const POST = kontoRoute(
  {
    anmeldung: true, json: true, aendernd: true, ohneMindestalter: true, maxBytes: PUSH_BODY_MAX,
    limit: { name: "push-geraet", max: 120, fensterMs: ZEIT.STUNDE },
  },
  async (ctx) => {
    if (!APP_PUSH) return kontoAntwort(404, { fehler: "Nicht gefunden." });
    const m = meldungLesen(ctx.body);
    if (!m) return kontoAntwort(400, { fehler: "Ungültige Anfrage." });
    const db = dienstClient();
    if (!db) return kontoAntwort(503, { fehler: "Gerade nicht möglich. Bitte versuch es später." });
    const r = await meldungAusfuehren(db, m, ctx.sitzung!.nutzerId, ctx.ip);
    return r.ok ? kontoAntwort(200, { ok: true, ...r.zustand }) : kontoAntwort(r.status, { fehler: r.fehler, code: r.code });
  },
);
