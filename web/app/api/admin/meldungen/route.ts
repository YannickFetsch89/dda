// Admin-Bereich – Event-Meldungen von der Website (Plan Admin-Dashboard 4.10, Stufe 5b; Umzug aus
// dashboard/meldungen.py, gleicher Ablauf). Alles mit dem Token des Admins (RLS und Storage-Policies aus
// database/meldungen_newsletter_2026-11-05.sql: Meldungen lesen/ändern, Events anlegen, Bilder lesen/kopieren/löschen).
// GET                                         → offene Meldungen (älteste zuerst, mit Bild-Link für 1 h) und zuletzt bearbeitete
// POST { aktion: "freigeben", id, werte }     → reservieren → Bild veröffentlichen → Event anlegen → abschließen
//                                               (mail_status „offen“) → Mail-Job starten (database/meldung_mail_2026-11-24.sql)
// POST { aktion: "ablehnen", id, grund }      → reservieren → abschließen → privates Bild löschen
// POST { aktion: "vorhanden", id, event }     → Event steht schon im Kalender (event = ID oder Adresse): Meldung als
//                                               'vorhanden' mit diesem Event verknüpfen, Bild übernehmen, wenn das Event
//                                               keins hat (und die Rechte bestätigt sind), Danke-Mail mit Link anstoßen
//                                               (database/meldung_vorhanden_2026-11-30.sql)
// POST { aktion: "bild", id, bild, rechte }   → eigenes Bild hochladen oder das eingereichte ersetzen (Base64, im Browser
//                                               verkleinert; neu kodiert wie beim Formular). Landet im privaten Bucket,
//                                               bild_rechte = true (der Admin bestätigt die Rechte), altes Bild wird gelöscht.
//                                               Den Bucket beschreibt nur der Service-Schlüssel (nach Admin-Prüfung).
// GET liefert je offener Meldung mögliche Duplikate (gleicher Zeitraum, ähnlicher Titel/Ort).
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { workflowStarten } from "@/lib/admin/github";
import {
  duplikatKandidaten,
  eventKennung,
  freigabePruefen,
  kuerzen,
  slugErzeugen,
  slugMitSuffix,
  stadtteilAusAdresse,
  type DuplikatEvent,
  type FreigabeWerte,
} from "@/lib/admin/meldungen";
import { protokollieren } from "@/lib/admin/protokoll";
import { adminAntwort, adminRoute } from "@/lib/admin/route";
import { eventsVerwerfen } from "@/lib/admin/seiten-verwerfen";
import { ohneFett } from "@/lib/beschreibung";
import { kategorieAusDb } from "@/lib/kategorien";
import { bildAusBase64, bildNeuKodieren, MELDUNG_BILD_MAX_BYTES } from "@/lib/meldung-bild";
import { eventPfad } from "@/lib/pfade";
import { dienstClient } from "@/lib/supabase-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Bild-Upload kommt als Base64 im JSON (≤ 2 MB → ≈ 2,7 MB); die übrigen Aktionen bleiben klein
const MAX_ANFRAGE = 3 * 1024 * 1024;
const SPERRE_MINUTEN = 10; // so lange gilt eine angefangene Bearbeitung als „in Arbeit“ (wie im Dashboard)
const QUELLE_NAME = "Event-Meldung";
const QUELLE_STANDARD_URL = "https://diesdas.events/event-melden";

class FreigabeFehler extends Error {}

type Meldung = Record<string, unknown> & { id: string; bild_pfad: string | null; bild_rechte: boolean };

async function reservieren(db: SupabaseClient, id: string, adminId: string): Promise<string> {
  const grenze = new Date(Date.now() - SPERRE_MINUTEN * 60_000).toISOString();
  const { data, error } = await db
    .from("event_meldungen")
    .update({ bearbeitet_am: new Date().toISOString(), bearbeitet_von: adminId })
    .eq("id", id)
    .eq("status", "neu")
    .or(`bearbeitet_am.is.null,bearbeitet_am.lt.${grenze}`)
    .select("bearbeitet_am");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new FreigabeFehler("Diese Meldung wird gerade bearbeitet oder ist schon erledigt – bitte neu laden.");
  return String(data[0].bearbeitet_am);
}

async function abschliessen(db: SupabaseClient, id: string, token: string, adminId: string, werte: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await db
    .from("event_meldungen")
    .update({ ...werte, bearbeitet_am: new Date().toISOString(), bearbeitet_von: adminId })
    .eq("id", id)
    .eq("status", "neu")
    .eq("bearbeitet_am", token)
    .select("id");
  if (error) throw new Error(error.message);
  return !!data?.length;
}

/**
 * Eigenes Bild des Admins an die Meldung hängen (neu oder als Ersatz). Nur bei offener Meldung, die gerade niemand
 * freigibt, und nur, wenn das Bild seit dem Laden nicht schon ersetzt wurde. Gibt einen signierten Vorschau-Link zurück.
 */
async function bildErsetzen(db: SupabaseClient, m: Meldung, bild: Uint8Array): Promise<{ link: string | null; warnung: string | null }> {
  const jpeg = await bildNeuKodieren(bild, "Meldung (Admin-Bild)");
  if (!jpeg) throw new FreigabeFehler("Das Bild lässt sich nicht verarbeiten – bitte ein anderes versuchen.");
  if (jpeg.length > MELDUNG_BILD_MAX_BYTES) throw new FreigabeFehler("Das Bild ist auch neu kodiert größer als 2 MB.");
  const dienst = dienstClient();
  if (!dienst) throw new Error("Speicher nicht erreichbar (SUPABASE_SERVICE_KEY fehlt).");
  const pfad = `meldungen/admin-${crypto.randomUUID()}.jpg`;
  const { error: fHoch } = await dienst.storage.from("event-meldungen").upload(pfad, jpeg, { contentType: "image/jpeg", upsert: false });
  if (fHoch) throw new Error(`Bild nicht hochgeladen: ${fHoch.message}`);

  const grenze = new Date(Date.now() - SPERRE_MINUTEN * 60_000).toISOString();
  let abfrage = db
    .from("event_meldungen")
    .update({ bild_pfad: pfad, bild_rechte: true })
    .eq("id", m.id)
    .eq("status", "neu")
    .or(`bearbeitet_am.is.null,bearbeitet_am.lt.${grenze}`);
  abfrage = m.bild_pfad ? abfrage.eq("bild_pfad", m.bild_pfad) : abfrage.is("bild_pfad", null);
  const { data, error } = await abfrage.select("id");
  if (error || !data?.length) {
    await dienst.storage.from("event-meldungen").remove([pfad]);
    if (error) throw new Error(error.message);
    throw new FreigabeFehler("Die Meldung wird gerade bearbeitet oder wurde inzwischen geändert – bitte neu laden.");
  }

  let warnung: string | null = null;
  if (m.bild_pfad) {
    const { error: fAlt } = await db.storage.from("event-meldungen").remove([m.bild_pfad]);
    if (fAlt) warnung = `Bild ersetzt, aber das alte (${m.bild_pfad}) konnte nicht gelöscht werden – bitte im Supabase-Storage entfernen.`;
  }
  const { data: signiert } = await db.storage.from("event-meldungen").createSignedUrl(pfad, 3600);
  return { link: signiert?.signedUrl ?? null, warnung };
}

async function reservierungLoesen(db: SupabaseClient, id: string, token: string) {
  await db.from("event_meldungen").update({ bearbeitet_am: null, bearbeitet_von: null }).eq("id", id).eq("status", "neu").eq("bearbeitet_am", token);
}

/** Bild aus dem privaten in den öffentlichen Bucket kopieren (eigener Pfad je Versuch) → [URL, Pfad] oder [null, null] */
async function bildVeroeffentlichen(db: SupabaseClient, m: Meldung): Promise<[string | null, string | null]> {
  if (!m.bild_pfad || !m.bild_rechte) return [null, null];
  const endung = m.bild_pfad.split(".").pop()?.toLowerCase() ?? "jpg";
  const typ = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }[endung] ?? "image/jpeg";
  const { data: datei, error } = await db.storage.from("event-meldungen").download(m.bild_pfad);
  if (error || !datei) throw new Error(`Bild nicht lesbar: ${error?.message ?? "leer"}`);
  const ziel = `meldungen/${m.id}-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}.${endung}`;
  const { error: f2 } = await db.storage.from("event-bilder").upload(ziel, datei, { contentType: typ, upsert: false });
  if (f2) throw new Error(`Bild nicht hochgeladen: ${f2.message}`);
  return [db.storage.from("event-bilder").getPublicUrl(ziel).data.publicUrl, ziel];
}

/** Event anlegen; bei Slug-Kollision einmal mit neuem Slug wiederholen (wie _event_einfuegen) */
async function eventEinfuegen(db: SupabaseClient, event: Record<string, unknown>): Promise<string> {
  for (let versuch = 0; versuch < 2; versuch++) {
    const basis = slugErzeugen(String(event.titel), String(event.ort ?? ""), String(event.datum));
    // Platzhalter * wie im früheren Streamlit-Dashboard. Live geprüft 24.11.2026: % und * liefern über supabase-js dieselben
    // Treffer (Cursor-Prüfung 5b, Befund 1, war ein Fehlalarm). Slugs enthalten nur a-z, 0-9 und „-“.
    const { data: belegt, error: fBelegt } = await db.from("events").select("slug").like("slug", `${basis}*`);
    if (fBelegt) throw new Error(fBelegt.message);
    event.slug = slugMitSuffix(basis, new Set((belegt ?? []).map((z) => String(z.slug))));
    const { data, error } = await db.from("events").insert(event).select("id");
    if (!error && data?.length) return String(data[0].id);
    if (error?.code === "23505" && error.message.includes("slug") && versuch === 0) continue;
    if (error?.code === "23505") throw new FreigabeFehler("Ein Event mit gleichem Titel, Datum, Ort und Uhrzeit gibt es schon (ggf. ausgeblendet).");
    throw new Error(error?.message ?? "Event nicht angelegt.");
  }
  throw new FreigabeFehler("Slug konnte nicht vergeben werden – bitte erneut versuchen.");
}

async function freigeben(db: SupabaseClient, m: Meldung, w: FreigabeWerte, adminId: string): Promise<string> {
  const token = await reservieren(db, m.id, adminId);
  let bildZiel: string | null = null;
  let eventId: string | null = null;
  try {
    const [bildUrl, ziel] = await bildVeroeffentlichen(db, m);
    bildZiel = ziel;
    eventId = await eventEinfuegen(db, {
      titel: w.titel,
      datum: w.datum,
      datum_bis: w.datum_bis,
      uhrzeit: w.uhrzeit,
      ort: w.ort,
      adresse: w.adresse,
      stadtteil: w.stadtteil ?? stadtteilAusAdresse(w.adresse),
      kategorie: w.kategorie,
      // Meldende setzen keine Fettschrift (Plan Beschreibungen E9, Fassung 3); die Redaktion kann sie danach im Event setzen
      beschreibung: kuerzen(ohneFett(w.beschreibung)),
      preis: w.preis,
      quelle_name: QUELLE_NAME,
      quelle_url: w.link ?? QUELLE_STANDARD_URL,
      bild_url: bildUrl,
      bild_generiert: false,
      status: "neu",
    });
    if (!(await abschliessen(db, m.id, token, adminId, { status: "freigegeben", event_id: eventId, mail_status: "offen" }))) {
      throw new FreigabeFehler("Die Reservierung ist abgelaufen oder die Meldung wurde inzwischen anders bearbeitet – Freigabe zurückgenommen.");
    }
  } catch (e) {
    // Rückabwicklung: Löschen dürfen Admins Events nicht → das neue Event wird ausgeblendet
    let bildFrei = true;
    if (eventId) {
      const { error } = await db.from("events").update({ abgelehnt: true, bild_url: null }).eq("id", eventId);
      if (error) {
        bildFrei = false;
        console.error(`Meldung: Event ${eventId} nach Fehler nicht ausgeblendet – bitte prüfen`);
      }
    }
    if (bildZiel && bildFrei) await db.storage.from("event-bilder").remove([bildZiel]);
    await reservierungLoesen(db, m.id, token);
    throw e;
  }
  // Privates Original wird nicht mehr gebraucht
  if (m.bild_pfad) await db.storage.from("event-meldungen").remove([m.bild_pfad]);
  return eventId;
}

/** Bestehende Events im Zeitraum aller offenen Meldungen (seitenweise, höchstens 10.000); Fehler → keine Hinweise */
async function bestandLaden(db: SupabaseClient, offen: { datum: string; datum_bis: string | null }[]): Promise<DuplikatEvent[]> {
  if (!offen.length) return [];
  const von = offen.map((m) => m.datum).sort()[0];
  const bis = offen.map((m) => m.datum_bis || m.datum).sort().slice(-1)[0];
  const alle: DuplikatEvent[] = [];
  for (let seite = 0; seite < 10; seite++) {
    const { data, error } = await db
      .from("events")
      .select("id, titel, datum, datum_bis, uhrzeit, ort, slug, kategorie")
      .eq("abgelehnt", false)
      .lte("datum", bis)
      .or(`datum.gte.${von},datum_bis.gte.${von}`)
      .order("datum")
      .order("id")
      .range(seite * 1000, seite * 1000 + 999);
    if (error) {
      console.error(`Meldungen: Bestand für die Duplikat-Hinweise nicht ladbar (${error.message})`);
      return alle;
    }
    alle.push(...((data ?? []) as DuplikatEvent[]));
    if ((data ?? []).length < 1000) break;
  }
  return alle;
}

function mitPfad(e: DuplikatEvent) {
  return { ...e, uhrzeit: e.uhrzeit?.slice(0, 5) ?? null, pfad: eventPfad({ id: e.id, slug: e.slug, kategorie: kategorieAusDb(e.kategorie ?? "sonstiges") }) };
}

export async function GET(request: Request) {
  return adminRoute(request, {}, async ({ admin, setCookies }) => {
    const db = admin!.db;
    const [offen, erledigt] = await Promise.all([
      db.from("event_meldungen").select("*").eq("status", "neu").order("erstellt_am").limit(100),
      db.from("event_meldungen").select("id, titel, datum, status, bearbeitet_am, ablehngrund, event_id, mail_status, mail_gesendet_am, kontakt_name, kontakt_email, kontakt_rolle").neq("status", "neu").order("bearbeitet_am", { ascending: false }).limit(30),
    ]);
    if (offen.error) return adminAntwort(500, { fehler: offen.error.message, code: "db" }, setCookies);
    const bestand = await bestandLaden(db, (offen.data ?? []) as { datum: string; datum_bis: string | null }[]);
    const liste = await Promise.all(
      (offen.data ?? []).map(async (m) => {
        let bild: string | null = null;
        if (m.bild_pfad) {
          const { data } = await db.storage.from("event-meldungen").createSignedUrl(String(m.bild_pfad), 3600);
          bild = data?.signedUrl ?? null;
        }
        const duplikate = duplikatKandidaten(m as { titel: string; datum: string; datum_bis: string | null; ort: string }, bestand).map(mitPfad);
        return { ...m, bild_link: bild, stadtteil_vorschlag: stadtteilAusAdresse(m.adresse as string | null), duplikate };
      }),
    );
    return adminAntwort(200, { offen: liste, erledigt: erledigt.data ?? [] }, setCookies);
  });
}

export async function POST(request: Request) {
  return adminRoute(request, { maxBytes: MAX_ANFRAGE }, async ({ admin, body, setCookies }) => {
    const id = typeof body.id === "string" ? body.id : "";
    if (!UUID.test(id)) return adminAntwort(400, { fehler: "Ungültige Meldung." }, setCookies);
    const db = admin!.db;
    const adminId = admin!.sitzung.nutzerId;
    const { data: m, error } = await db.from("event_meldungen").select("*").eq("id", id).maybeSingle();
    if (error) return adminAntwort(500, { fehler: error.message, code: "db" }, setCookies);
    if (!m) return adminAntwort(404, { fehler: "Meldung nicht gefunden." }, setCookies);
    try {
      if (body.aktion === "bild") {
        if (body.rechte !== true) return adminAntwort(400, { fehler: "Bitte bestätige, dass wir das Bild verwenden dürfen.", code: "eingabe" }, setCookies);
        const bild = bildAusBase64(body.bild);
        if (!bild.ok) return adminAntwort(400, { fehler: bild.fehler, code: "eingabe" }, setCookies);
        const vorher = (m as Meldung).bild_pfad;
        const { link, warnung } = await bildErsetzen(db, m as Meldung, bild.bytes);
        await protokollieren(db, { aktion: "meldung_bild", tabelle: "event_meldungen", ziel_id: id, vorher: { bild_pfad: vorher }, nachher: { bild_ersetzt: !!vorher } });
        return adminAntwort(200, { ok: true, bild_link: link, warnung }, setCookies);
      }
      if (body.aktion === "freigeben") {
        const p = freigabePruefen(body.werte && typeof body.werte === "object" ? (body.werte as Record<string, unknown>) : {});
        if (!p.ok) return adminAntwort(400, { fehler: p.fehler, code: "eingabe" }, setCookies);
        const eventId = await freigeben(db, m as Meldung, p.werte, adminId);
        await protokollieren(db, { aktion: "meldung_freigeben", tabelle: "event_meldungen", ziel_id: id, nachher: { event_id: eventId } });
        // Neues Event: noch keine gespeicherte Seite; der Einzel-Tag schadet nicht und leert den Proxy-Merker (V1), damit
        // ein dort gemerkter Fehltreffer zum neuen Slug nicht bis zu 2 Minuten 404 liefert (Plan Crawl-Geschwindigkeit E5)
        eventsVerwerfen([eventId]);
        // Bestätigungsmail an den Melder sofort anstoßen (sonst nimmt der stündliche Lauf sie mit). Der Job prüft den
        // Schalter MELDUNG_MAIL_AKTIV selbst; ein Fehler hier hält die Freigabe nicht auf.
        const start = await workflowStarten("meldung-mail", { aufgabe: "senden" });
        if (!start.ok) console.error(`Meldung: Mail-Job nicht gestartet (${start.meldung}) – der stündliche Lauf holt sie nach`);
        return adminAntwort(200, { ok: true, event_id: eventId, mail_job: start.ok }, setCookies);
      }
      if (body.aktion === "ablehnen") {
        const grund = typeof body.grund === "string" ? body.grund.trim().slice(0, 300) : "";
        const token = await reservieren(db, id, adminId);
        let erledigt = false;
        try {
          erledigt = await abschliessen(db, id, token, adminId, { status: "abgelehnt", ablehngrund: grund || null });
        } catch (e) {
          await reservierungLoesen(db, id, token);
          throw e;
        }
        if (!erledigt) throw new FreigabeFehler("Diese Meldung wurde inzwischen anders bearbeitet – bitte neu laden.");
        let warnung: string | null = null;
        if (m.bild_pfad) {
          const { error: f } = await db.storage.from("event-meldungen").remove([String(m.bild_pfad)]);
          if (f) warnung = `Abgelehnt, aber das Bild konnte nicht gelöscht werden (${m.bild_pfad}) – bitte im Supabase-Storage entfernen.`;
        }
        await protokollieren(db, { aktion: "meldung_ablehnen", tabelle: "event_meldungen", ziel_id: id, nachher: { grund } });
        return adminAntwort(200, { ok: true, warnung }, setCookies);
      }
      if (body.aktion === "vorhanden") {
        const kennung = typeof body.event === "string" ? eventKennung(body.event) : null;
        if (!kennung) return adminAntwort(400, { fehler: "Bitte ein bestehendes Event wählen oder seine Adresse einfügen.", code: "eingabe" }, setCookies);
        const suche = db.from("events").select("id, titel, slug, kategorie, datum, datum_bis, bild_url, redaktion_felder, abgelehnt");
        const { data: ziel, error: fz } = await ("id" in kennung ? suche.eq("id", kennung.id) : suche.eq("slug", kennung.slug)).maybeSingle();
        if (fz) return adminAntwort(500, { fehler: fz.message, code: "db" }, setCookies);
        if (!ziel || ziel.abgelehnt) return adminAntwort(404, { fehler: "Event nicht gefunden oder ausgeblendet." }, setCookies);
        const token = await reservieren(db, id, adminId);
        let bildZiel: string | null = null;
        let bildGesetzt = false;
        try {
          // Bild der Meldung übernehmen, wenn das bestehende Event keins hat und die Rechte bestätigt sind; als
          // Redaktionsfeld markiert, damit die Pipeline es nicht überschreibt
          if (!ziel.bild_url && m.bild_pfad && m.bild_rechte) {
            const [url, pfad] = await bildVeroeffentlichen(db, m as Meldung);
            bildZiel = pfad;
            if (url) {
              const felder = [...new Set([...((ziel.redaktion_felder as string[] | null) ?? []), "bild_url"])].sort();
              const { data: gesetzt, error: fb } = await db.from("events").update({ bild_url: url, redaktion_felder: felder }).eq("id", ziel.id).is("bild_url", null).select("id");
              if (fb) throw new Error(`Bild nicht übernommen: ${fb.message}`);
              bildGesetzt = !!gesetzt?.length;
            }
          }
          const ok = await abschliessen(db, id, token, adminId, { status: "vorhanden", event_id: ziel.id, mail_status: "offen", ablehngrund: null });
          if (!ok) throw new FreigabeFehler("Die Reservierung ist abgelaufen oder die Meldung wurde inzwischen anders bearbeitet – bitte neu laden.");
        } catch (e) {
          // Rückabwicklung: Bild am Event wieder entfernen, kopierte Datei löschen, Reservierung lösen
          if (bildGesetzt) {
            await db.from("events").update({ bild_url: null, redaktion_felder: (ziel.redaktion_felder as string[] | null) ?? [] }).eq("id", ziel.id);
          }
          if (bildZiel) await db.storage.from("event-bilder").remove([bildZiel]);
          await reservierungLoesen(db, id, token);
          throw e;
        }
        if (bildZiel && !bildGesetzt) await db.storage.from("event-bilder").remove([bildZiel]);
        if (m.bild_pfad) await db.storage.from("event-meldungen").remove([String(m.bild_pfad)]);
        await protokollieren(db, { aktion: "meldung_vorhanden", tabelle: "event_meldungen", ziel_id: id, nachher: { event_id: ziel.id, bild_uebernommen: bildGesetzt } });
        if (bildGesetzt) {
          eventsVerwerfen([ziel.id], [ziel.slug]);
          revalidateTag(`event-bild-${ziel.id}`, { expire: 0 });
        }
        const start = await workflowStarten("meldung-mail", { aufgabe: "senden" });
        if (!start.ok) console.error(`Meldung: Mail-Job nicht gestartet (${start.meldung}) – der stündliche Lauf holt sie nach`);
        return adminAntwort(200, { ok: true, mail_job: start.ok, bild_uebernommen: bildGesetzt, titel: ziel.titel }, setCookies);
      }
      return adminAntwort(400, { fehler: "Unbekannte Aktion." }, setCookies);
    } catch (e) {
      if (e instanceof FreigabeFehler) return adminAntwort(409, { fehler: e.message }, setCookies);
      return adminAntwort(500, { fehler: e instanceof Error ? e.message : "Hat nicht geklappt." }, setCookies);
    }
  });
}
