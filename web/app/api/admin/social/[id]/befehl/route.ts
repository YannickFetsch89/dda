// Admin-Bereich – Social: KI-Befehlsfeld (Plan docs/plan-social-folienkorrektur-2026-12-10.md, Stufe B, 3.1–3.5).
// POST { befehl, folien } → { folien, erklaerung, rueckfrage, verworfen, kosten_usd }.
// Die Route speichert den Post NIE und gibt nie frei: das Ergebnis ist eine ungespeicherte Änderung im Admin.
// Ablauf: Schalter/Schlüssel → Rate-Grenze → Post lesen (bearbeitbar) → Ausgangsstand prüfen wie beim Speichern →
// Monatsdeckel → Modell → Operationen anwenden (dieselben Funktionen wie die Knöpfe) → Ergebnis prüfen → Protokoll.
import { BEARBEITBAR, aenderungenPruefen, SERIE_TEXT, SLOT_TEXT } from "@/lib/admin/social";
import { BEFEHL_DECKEL_USD, BEFEHL_MAX_ZEICHEN, BEFEHL_SYSTEM, befehlAntwortLesen, befehlBeschreibung, befehlErlaubt, befehlKosten, befehlVorbehalt } from "@/lib/admin/social-befehl";
import { operationenAnwenden } from "@/lib/admin/social-operationen";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { befehlAufrufen, befehlBereit, befehlFehlerText } from "@/lib/social/befehl-ki";
import type { Folie } from "@/lib/social/folien";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, ctx: RouteContext<"/api/admin/social/[id]/befehl">) {
  return adminRoute(request, { maxBytes: 64 * 1024 }, async ({ admin, body, setCookies }) => {
    const antwort = (status: number, daten: unknown) => adminAntwort(status, daten, setCookies);
    const { id } = await ctx.params;
    if (!UUID.test(id)) return antwort(400, { fehler: "Ungültige Anfrage." });

    const bereit = befehlBereit();
    if (!bereit.ok) return antwort(403, { fehler: bereit.grund });
    const befehl = typeof body.befehl === "string" ? body.befehl.trim() : "";
    if (!befehl) return antwort(400, { fehler: "Bitte einen Befehl eingeben." });
    if (befehl.length > BEFEHL_MAX_ZEICHEN) return antwort(400, { fehler: `Befehl höchstens ${BEFEHL_MAX_ZEICHEN} Zeichen.` });
    const nutzer = admin!.sitzung.nutzerId;
    if (!befehlErlaubt(nutzer)) return antwort(429, { fehler: "Höchstens 10 Befehle je Minute." });

    const { data: p, error } = await admin!.db.from("social_posts").select("id, slot, typ, serie, status, folien").eq("id", id).maybeSingle();
    if (error) return antwort(500, { fehler: "Post nicht lesbar." });
    if (!p) return antwort(404, { fehler: "Post nicht gefunden." });
    if (!BEARBEITBAR.has(p.status)) return antwort(409, { fehler: "Dieser Post lässt sich nicht mehr bearbeiten." });

    // Ausgangsstand (evtl. ungespeichert) wie beim Speichern prüfen: nur Bilder und Events, die schon im Post stehen
    const gespeichert = (p.folien as Folie[]) ?? [];
    const start = body.folien === undefined ? { ok: true as const, werte: { folien: gespeichert } } : aenderungenPruefen({ folien: body.folien }, gespeichert);
    if (!start.ok) return antwort(400, { fehler: start.fehler });
    const folien = start.werte.folien ?? gespeichert;

    const beschreibung = befehlBeschreibung(
      { slot_text: SLOT_TEXT[p.slot] ?? p.slot, typ: p.typ, serie_text: p.serie ? SERIE_TEXT[p.serie] ?? p.serie : null },
      folien,
    );

    // Monatsdeckel atomar (SQL-Funktion mit Sperre): Zeile mit dem Höchstbetrag als Vorbehalt, danach echte Kosten
    const dienst = dienstClient();
    if (!dienst) return antwort(500, { fehler: "Datenbank-Dienst fehlt." });
    const vorbehalt = befehlVorbehalt(BEFEHL_SYSTEM.length + beschreibung.length + befehl.length);
    const beginn = await dienst.rpc("social_befehl_beginnen", { p_post_id: id, p_nutzer_id: nutzer, p_befehl: befehl, p_vorbehalt: vorbehalt, p_deckel: BEFEHL_DECKEL_USD });
    if (beginn.error) return antwort(500, { fehler: "Kostenprotokoll nicht erreichbar (SQL social_befehle ausgeführt?)." });
    if (!beginn.data) return antwort(429, { fehler: `Monatsdeckel von ${BEFEHL_DECKEL_USD} $ erreicht – Befehle wieder ab dem 1.` });
    const zeileId = beginn.data as string;

    const protokoll = async (zeile: Record<string, unknown>) => {
      const r = await dienst.from("social_befehle").update(zeile).eq("id", zeileId);
      if (r.error) console.error(`Social-Befehl: Protokoll nicht geschrieben: ${r.error.message}`);
    };
    let ki;
    try {
      ki = await befehlAufrufen(beschreibung, befehl);
    } catch (e) {
      const text = befehlFehlerText(e);
      // Kosten unbekannt (z. B. Zeitüberschreitung nach Abrechnung): der Vorbehalt bleibt stehen, lieber zu hoch gezählt
      await protokoll({ fehler: text.slice(0, 2000) });
      return antwort(502, { fehler: text });
    }
    const kosten = befehlKosten(ki.modell, ki.tokensEin, ki.tokensAus);
    const gelesen = befehlAntwortLesen(ki.roh);
    const angewendet = operationenAnwenden(folien, gelesen.operationen);
    const verworfen = [...gelesen.ungueltig, ...angewendet.fehler];
    // Ergebnis noch einmal wie beim Speichern prüfen; geht das schief, bleibt der Ausgangsstand
    let ergebnis = angewendet.folien;
    if (angewendet.angewendet.length) {
      const g = aenderungenPruefen({ folien: angewendet.folien }, gespeichert);
      if (g.ok) ergebnis = g.werte.folien ?? angewendet.folien;
      else {
        verworfen.push(g.fehler);
        ergebnis = folien;
      }
    }
    await protokoll({
      operationen: angewendet.angewendet,
      verworfen,
      erklaerung: gelesen.erklaerung || null,
      modell: ki.modell,
      tokens_ein: ki.tokensEin,
      tokens_aus: ki.tokensAus,
      kosten_usd: kosten,
    });
    return antwort(200, {
      folien: ergebnis,
      geaendert: ergebnis !== folien,
      erklaerung: gelesen.erklaerung,
      rueckfrage: gelesen.rueckfrage,
      verworfen,
      kosten_usd: kosten,
    });
  });
}
