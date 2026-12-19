// Admin-Bereich – Stadtereignisse (Plan docs/plan-ausblick-highlights-2026-12-18.md, E12, Schritt 7).
// GET                                     → alle Einträge (auch inaktive), nach Monat
// POST { aktion: "anlegen", felder }      → neuer Eintrag
// POST { aktion: "aendern", id, felder }  → Felder ändern (Ausblenden: aktiv = false; gelöscht wird nicht)
// Schreiben nur mit dem Service-Schlüssel nach der Admin-Prüfung (RLS: lesen öffentlich, schreiben niemand sonst).
// Jede Änderung ins Admin-Protokoll, danach den Cache des Bands leeren.
import { revalidateTag } from "next/cache";
import { ereignisPruefen } from "@/lib/admin/stadtereignisse";
import { protokollieren } from "@/lib/admin/protokoll";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { STADTEREIGNISSE_CACHE_TAG } from "@/lib/stadtereignisse";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SPALTEN =
  "id, name, kategorie, monat, datum_von, datum_bis, termin_belegt, ort, beschreibung, besucher_ca, bedeutung, website, " +
  "quelle_url, link_intern, aktiv, geaendert_am";

function fehlerText(meldung: string, code?: string): string {
  if (code === "23505") return "Diesen Namen gibt es in diesem Monat schon.";
  if (code === "42P01" || meldung.includes("stadtereignisse")) return "Tabelle fehlt – SQL database/ausblick_highlights_2026-12-18.sql ausführen.";
  return meldung;
}

export async function GET(request: Request) {
  return adminRoute(request, {}, async ({ setCookies }) => {
    const dienst = dienstClient();
    if (!dienst) return adminAntwort(503, { fehler: "Service-Schlüssel fehlt." }, setCookies);
    const { data, error } = await dienst.from("stadtereignisse").select(SPALTEN).order("monat").order("name").range(0, 999);
    if (error) return adminAntwort(500, { fehler: fehlerText(error.message, error.code), code: "db" }, setCookies);
    return adminAntwort(200, { eintraege: data ?? [] }, setCookies);
  });
}

export async function POST(request: Request) {
  return adminRoute(request, {}, async ({ admin, body, setCookies }) => {
    const dienst = dienstClient();
    if (!dienst) return adminAntwort(503, { fehler: "Service-Schlüssel fehlt." }, setCookies);
    const eingabe = body.felder && typeof body.felder === "object" && !Array.isArray(body.felder) ? (body.felder as Record<string, unknown>) : {};

    if (body.aktion === "anlegen") {
      const pruefung = ereignisPruefen(eingabe, null);
      if (!pruefung.ok) return adminAntwort(400, { fehler: pruefung.fehler, code: "eingabe" }, setCookies);
      const { data, error } = await dienst.from("stadtereignisse").insert(pruefung.felder).select("id").single();
      if (error) return adminAntwort(error.code === "23505" ? 409 : 500, { fehler: fehlerText(error.message, error.code), code: "db" }, setCookies);
      await protokollieren(admin!.db, { aktion: "stadtereignis_anlegen", tabelle: "stadtereignisse", ziel_id: data.id, nachher: pruefung.felder });
      revalidateTag(STADTEREIGNISSE_CACHE_TAG, { expire: 0 });
      return adminAntwort(200, { ok: true, id: data.id }, setCookies);
    }

    if (body.aktion === "aendern") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!UUID.test(id)) return adminAntwort(400, { fehler: "Ungültige ID." }, setCookies);
      const { data: bisher, error: f1 } = await dienst.from("stadtereignisse").select(SPALTEN).eq("id", id).maybeSingle();
      if (f1) return adminAntwort(500, { fehler: fehlerText(f1.message, f1.code), code: "db" }, setCookies);
      if (!bisher) return adminAntwort(404, { fehler: "Nicht gefunden." }, setCookies);
      const pruefung = ereignisPruefen(eingabe, bisher as unknown as Record<string, unknown>);
      if (!pruefung.ok) return adminAntwort(400, { fehler: pruefung.fehler, code: "eingabe" }, setCookies);
      const alt = bisher as unknown as Record<string, unknown>;
      const update = Object.fromEntries(Object.entries(pruefung.felder).filter(([k, w]) => (alt[k] ?? null) !== (w ?? null)));
      if (!Object.keys(update).length) return adminAntwort(200, { ok: true, geaendert: [] }, setCookies);
      const { error } = await dienst.from("stadtereignisse").update({ ...update, geaendert_am: new Date().toISOString() }).eq("id", id);
      if (error) return adminAntwort(error.code === "23505" ? 409 : 500, { fehler: fehlerText(error.message, error.code), code: "db" }, setCookies);
      await protokollieren(admin!.db, {
        aktion: "stadtereignis_aendern",
        tabelle: "stadtereignisse",
        ziel_id: id,
        vorher: Object.fromEntries(Object.keys(update).map((k) => [k, alt[k] ?? null])),
        nachher: update,
      });
      revalidateTag(STADTEREIGNISSE_CACHE_TAG, { expire: 0 });
      return adminAntwort(200, { ok: true, geaendert: Object.keys(update) }, setCookies);
    }

    return adminAntwort(400, { fehler: "Unbekannte Aktion." }, setCookies);
  });
}
