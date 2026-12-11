// Takt für Social-Posts (Plan docs/plan-social-2026-11-25.md, E9, E10, Abschnitt 8). Aufruf alle 5 Minuten
// (Supabase pg_cron + pg_net oder crontab), POST mit Header x-social-schluessel = SOCIAL_TAKT_SCHLUESSEL.
// Ohne/mit falschem Schlüssel → 404. Antwort: kurzer Bericht ohne Token oder Inhalte. Immer no-store.
import type { NextRequest } from "next/server";
import { heuteBerlin } from "@/lib/datum";
import { schluesselOk } from "@/lib/magazin-auswahl";
import { bildHostsLaden } from "@/lib/social/bildpruefung";
import { metaAusUmgebung } from "@/lib/social/meta";
import { schnappschussErstellen } from "@/lib/social/schnappschuss";
import { taktAusfuehren } from "@/lib/social/takt";
import { taktDb } from "@/lib/social/takt-db";
import { taktMarkeEntfernen, taktMarkeSetzen } from "@/lib/social/takt-marke";
import { dienstClient } from "@/lib/supabase-server";

export const maxDuration = 60;
const KOPF = { "Cache-Control": "no-store" };
const nichtDa = () => new Response("Nicht gefunden", { status: 404, headers: { ...KOPF, "Content-Type": "text/plain; charset=utf-8" } });

// Nur ein Takt gleichzeitig je Prozess (zusätzlich zum atomaren Beanspruchen in der Datenbank)
let laeuft = false;

export async function GET() {
  return nichtDa();
}

export async function POST(req: NextRequest) {
  if (!schluesselOk(req.headers.get("x-social-schluessel"), process.env.SOCIAL_TAKT_SCHLUESSEL)) return nichtDa();
  const db = dienstClient();
  if (!db) return Response.json({ fehler: "Datenbank nicht konfiguriert" }, { status: 503, headers: KOPF });
  if (laeuft) return Response.json({ hinweis: "Takt läuft schon" }, { status: 202, headers: KOPF });
  laeuft = true;
  // Markierung für website.sh: ein Deploy-Neustart wartet, bis der Takt fertig ist (lib/social/takt-marke.ts)
  await taktMarkeSetzen();
  try {
    const bericht = await taktAusfuehren({
      db: taktDb(db),
      meta: metaAusUmgebung(),
      heute: () => heuteBerlin(),
      jetzt: () => Date.now(),
      storySchnappschuss: async (p, version, auslassen) => {
        const r = await schnappschussErstellen(db, p.id, p.folien, "story", version, await bildHostsLaden(db), new Set(auslassen), p.serie ?? null);
        return r.ok ? { ok: true, bilder: r.bilder } : { ok: false, grund: r.grund };
      },
    });
    return Response.json(bericht, { headers: KOPF });
  } catch (e) {
    console.error(`Social-Takt fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    return Response.json({ fehler: "Takt fehlgeschlagen" }, { status: 500, headers: KOPF });
  } finally {
    laeuft = false;
    await taktMarkeEntfernen();
  }
}
