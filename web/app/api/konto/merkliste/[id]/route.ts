// Ein Event merken (PUT) bzw. entfernen (DELETE) – beides idempotent (Plan 5.5).
// PUT antwortet { gespeichert: 'konto' } oder, für ein Event, das ohne Einwilligung (b) nicht ins Konto darf,
// neutral { gespeichert: 'geraet' } (Plan 5.8). Beides 200, ohne Grund.
// PATCH { geplant_am: 'YYYY-MM-DD' | null }: gewählter Tag bei einem mehrtägigen Event (Plan App A19, nur mit APP_PUSH).
// Erlaubt von max(heute, datum) bis datum_bis; nur die eigene Zeile (Nutzer-Client, Policy „Eigene Merkliste planen“).
import { kontoAntwort, kontoRoute, dbFehlercode, ZEIT } from "@/lib/konto/route";
import { uuidGueltig } from "@/lib/konto/pruefungen";
import { kalenderdatum } from "@/lib/formulare";
import { geplantErlaubt } from "@/lib/push-geraet";
import { APP_PUSH } from "@/lib/schalter";
import { leseClient } from "@/lib/supabase-server";

const OPT = { anmeldung: true, aendernd: true, limit: { name: "merken", max: 300, fensterMs: ZEIT.STUNDE } } as const;

export const PUT = kontoRoute(OPT, async (ctx, { params }) => {
  const { id } = await params;
  if (!uuidGueltig(id)) return kontoAntwort(400, { fehler: "Unbekanntes Event.", code: "event" });
  const { error } = await ctx.db!
    .from("merkliste")
    .upsert({ nutzer_id: ctx.sitzung!.nutzerId, event_id: id.toLowerCase(), quelle: "konto" }, {
      onConflict: "nutzer_id,event_id",
      ignoreDuplicates: true,
    });
  if (!error) return kontoAntwort(200, { ok: true, gespeichert: "konto" });

  const code = dbFehlercode(error);
  if (code === "nur_geraet") return kontoAntwort(200, { ok: true, gespeichert: "geraet" });
  if (code === "merkliste_voll") {
    return kontoAntwort(409, { fehler: "Deine Merkliste ist voll (höchstens 500 Events).", code });
  }
  if (code === "mindestalter_fehlt") return kontoAntwort(403, { fehler: "Bitte bestätige zuerst dein Alter.", code });
  if (error.code === "23503") return kontoAntwort(404, { fehler: "Unbekanntes Event.", code: "event" });
  console.error(`Merken fehlgeschlagen (${error.code})`);
  return kontoAntwort(500, { fehler: "Das hat leider nicht geklappt." });
});

export const DELETE = kontoRoute(OPT, async (ctx, { params }) => {
  const { id } = await params;
  if (!uuidGueltig(id)) return kontoAntwort(400, { fehler: "Unbekanntes Event.", code: "event" });
  const { error } = await ctx.db!
    .from("merkliste")
    .delete()
    .eq("nutzer_id", ctx.sitzung!.nutzerId)
    .eq("event_id", id.toLowerCase());
  if (error) {
    console.error(`Entfernen fehlgeschlagen (${error.code})`);
    return kontoAntwort(500, { fehler: "Das hat leider nicht geklappt." });
  }
  return kontoAntwort(200, { ok: true });
});

const berlinHeute = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());

export const PATCH = kontoRoute({ ...OPT, json: true }, async (ctx, { params }) => {
  if (!APP_PUSH) return kontoAntwort(404, { fehler: "Nicht gefunden." });
  const { id } = await params;
  if (!uuidGueltig(id)) return kontoAntwort(400, { fehler: "Unbekanntes Event.", code: "event" });
  const roh = ctx.body.geplant_am;
  const tag = roh === null ? null : typeof roh === "string" && kalenderdatum(roh) ? roh : undefined;
  if (tag === undefined) return kontoAntwort(400, { fehler: "Ungültiger Tag.", code: "tag" });

  const lese = leseClient();
  if (!lese) return kontoAntwort(503, { fehler: "Gerade nicht möglich." });
  const { data: ev, error: f1 } = await lese.from("events").select("datum, datum_bis").eq("id", id.toLowerCase()).maybeSingle();
  if (f1) return kontoAntwort(503, { fehler: "Gerade nicht möglich." });
  if (!ev) return kontoAntwort(404, { fehler: "Unbekanntes Event.", code: "event" });
  if (!geplantErlaubt(tag, ev as { datum: string; datum_bis: string | null }, berlinHeute())) {
    return kontoAntwort(400, { fehler: "Dieser Tag liegt nicht in der Laufzeit.", code: "tag" });
  }
  const { data, error } = await ctx.db!
    .from("merkliste")
    .update({ geplant_am: tag })
    .eq("nutzer_id", ctx.sitzung!.nutzerId)
    .eq("event_id", id.toLowerCase())
    .select("event_id");
  if (error) {
    console.error(`Tag speichern fehlgeschlagen (${error.code})`);
    return kontoAntwort(500, { fehler: "Das hat leider nicht geklappt." });
  }
  if (!data?.length) return kontoAntwort(404, { fehler: "Nicht auf deiner Merkliste.", code: "nicht_gemerkt" });
  return kontoAntwort(200, { ok: true, geplant_am: tag });
});
