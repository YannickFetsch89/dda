// Admin-Bereich – Daten fürs Cockpit (Plan Admin-Dashboard 4.2). Alles parallel, jede Quelle einzeln abgesichert:
// Fällt eine aus, zeigt das Cockpit dort grau statt gar nichts.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eventPoolLaden } from "../daten";
import { BEREICH_KOPF } from "./konfig";
import { eventLuecken, scraperAmpel, tokenAmpel, workflowAmpel, type Ampel, type EventLuecken, type Farbe } from "./ampeln";
import { letzterLauf } from "./github";
import { warnungenBerechnen, type ErgebnisZeile, type LaufZeile, type Warnung } from "./warnregeln";
import { ticketLinkKennzahl } from "../tickets";
import { fotoCockpit, fotoCockpitHinweis, instagramOffen, weitereNamen } from "./orte";
import { beschreibungAufgabe, beschreibungStand, type BeschreibungStand } from "./beschreibung-zahlen";

export interface Aufgabe {
  schluessel: string;
  titel: string;
  anzahl: number | null;
  farbe: Farbe;
  link: string | null;
  hinweis?: string;
}

export interface CockpitDaten {
  jetzt: string;
  ampeln: Ampel[];
  warnungen: Warnung[];
  aufgaben: Aufgabe[];
  kennzahlen: {
    eventsHeute: number | null;
    events7Tage: number | null;
    neuSeitLauf: number | null;
    konten: number | null;
    /** Letzter beendeter Lauf: künftige Events, davon nur bei Rausgegangen (Plan Quellen-Ausbau 4.3) */
    nurRausgegangen: { anzahl: number; von: number } | null;
    /** Kommende Events (60 Tage) mit Ticket-Link des Hauses, davon partnerfähig je Anbieter (Plan Quellen-Ausbau P1/P2) */
    ticketLinks: ReturnType<typeof ticketLinkKennzahl> | null;
    /** Künftige Termine ohne Beschreibung, aus admin_beschreibung_zahlen() (Plan Beschreibungen E10) */
    beschreibung: BeschreibungStand;
  };
  luecken: EventLuecken | null;
}

function website(): string {
  return (process.env.SITE_URL ?? "https://diesdas.events").replace(/\/+$/, "");
}

async function sicher<T>(f: () => Promise<T>, ersatz: T): Promise<T> {
  try {
    return await f();
  } catch (e) {
    console.error("Cockpit-Quelle fehlgeschlagen:", e);
    return ersatz;
  }
}

type CockpitLauf = LaufZeile & { github_run_url: string | null; kuenftige_events?: number | null; nur_rausgegangen?: number | null };

async function scraperLaden(db: SupabaseClient) {
  const { data: laeufe, error } = await db
    .from("scraper_laeufe")
    .select("id, gestartet_am, beendet_am, status, speicher_fehler, github_run_url, kuenftige_events, nur_rausgegangen, luecken")
    .order("gestartet_am", { ascending: false })
    .limit(8);
  if (error) throw new Error(error.message);
  const ids = (laeufe ?? []).map((l) => l.id as string);
  if (!ids.length) return { laeufe: [] as CockpitLauf[], ergebnisse: [] as ErgebnisZeile[] };
  const { data: ergebnisse, error: f2 } = await db
    .from("scraper_ergebnisse")
    .select("lauf_id, quelle, status, anzahl, meldung")
    .in("lauf_id", ids)
    .limit(2000);
  if (f2) throw new Error(f2.message);
  return { laeufe: (laeufe ?? []) as CockpitLauf[], ergebnisse: (ergebnisse ?? []) as ErgebnisZeile[] };
}

/** Antwortet die Website? (robots.txt) */
async function websiteAmpel(): Promise<Ampel> {
  const basis = { schluessel: "website", titel: "Website", link: website(), zeitpunkt: new Date().toISOString() };
  try {
    const r = await fetch(`${website()}/robots.txt`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    return { ...basis, farbe: r.ok ? "gruen" : "rot", text: r.ok ? "antwortet" : `antwortet mit ${r.status}` };
  } catch {
    return { ...basis, farbe: "grau", text: "Vom Server aus nicht prüfbar." };
  }
}

/**
 * Host-Trennung (Plan 4.2 und 8): Die öffentliche Website muss /admin auch mit selbst gesetztem Admin-Kopf
 * verweigern. Sonst fehlt `proxy_set_header X-DDD-Bereich web;` in nginx. Ob der Server sich selbst über die
 * öffentliche Adresse erreicht, zeigt erst der Betrieb – sonst grau.
 */
async function trennungAmpel(): Promise<Ampel> {
  const basis = { schluessel: "trennung", titel: "Trennung Website/Admin", link: null, zeitpunkt: new Date().toISOString() };
  try {
    const r = await fetch(`${website()}/admin`, {
      headers: { [BEREICH_KOPF]: "admin" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    return r.status === 404
      ? { ...basis, farbe: "gruen", text: "diesdas.events/admin bleibt gesperrt." }
      : { ...basis, farbe: "rot", text: `diesdas.events/admin antwortet mit ${r.status} – nginx-Kopf auf diesdas.events prüfen!` };
  } catch {
    return { ...basis, farbe: "grau", text: "Vom Server aus nicht prüfbar." };
  }
}

export async function cockpitLaden(db: SupabaseClient): Promise<CockpitDaten> {
  const jetzt = new Date();
  const [scraper, pool, meldungen, vorschlaege, zahlen, deploy, waechter, geburtstag, magazin, web, trennung, social, fotoNeu, instagramPruefen, beschreibung] = await Promise.all([
    sicher(() => scraperLaden(db), null),
    sicher(() => eventPoolLaden(), null),
    sicher(async () => {
      const { count, error } = await db.from("event_meldungen").select("id", { count: "exact", head: true }).eq("status", "neu");
      if (error) throw new Error(error.message);
      return count ?? 0;
    }, null),
    sicher(async () => {
      const { data, error } = await db.from("admin_vorschlaege").select("art").eq("status", "offen").limit(5000);
      if (error) throw new Error(error.message);
      return (data ?? []).length;
    }, null),
    sicher(async () => {
      const { data, error } = await db.rpc("admin_cockpit_zahlen");
      if (error) throw new Error(error.message);
      return data as { magazin_in_pruefung: number; magazin_naechste: string | null; magazin_entwurf: number; konten: number };
    }, null),
    letzterLauf("deploy"),
    letzterLauf("waechter"),
    letzterLauf("geburtstag"),
    letzterLauf("magazin"),
    websiteAmpel(),
    trennungAmpel(),
    // Social (Plan docs/plan-social-2026-11-25.md, E16): offene Vorschläge ab heute und Probleme der letzten 7 Tage
    sicher(async () => {
      const ab = new Date(jetzt.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);
      const { data, error } = await db.from("social_posts").select("status, geplant_fuer, tag").gte("tag", ab).in("status", ["vorschlag", "fehler", "unklar", "teilweise"]);
      if (error) throw new Error(error.message);
      const heute = jetzt.toISOString().slice(0, 10);
      const offen = (data ?? []).filter((p) => p.status === "vorschlag" && p.tag >= heute).sort((a, b) => String(a.geplant_fuer).localeCompare(String(b.geplant_fuer)));
      const probleme = (data ?? []).filter((p) => p.status !== "vorschlag").length;
      return { offen: offen.length, naechste: (offen[0]?.geplant_fuer as string | undefined) ?? null, probleme };
    }, null),
    // Foto-Erneuerungs-Job (scraper/orte/google_fotos_erneuern.py): aktive Orte mit noch geltender Markierung
    sicher(async () => {
      const { data, error } = await db
        .from("orte")
        .select("bild_url, markierung:extras->foto_neu_waehlen, titel_name:extras->google_foto->>name, zweit_name:extras->bild_zweit->google_foto->>name, bilder_weitere:extras->bilder_weitere")
        .eq("aktiv", true)
        .not("extras->foto_neu_waehlen", "is", null)
        .limit(2000);
      if (error) throw new Error(error.message);
      return fotoCockpit((data ?? []).map(({ bilder_weitere, ...z }) => ({ ...z, weitere_namen: weitereNamen(bilder_weitere) })));
    }, null),
    // Instagram-Kandidaten (scraper/orte/instagram_handles.py) ohne gesetztes Handle – auch inaktive Orte (Spielstätten
    // mit Events sind nicht immer aktiv), Plan docs/plan-orte-instagram-2026-12-16.md 4.4
    sicher(async () => {
      const { data, error } = await db
        .from("orte")
        .select("instagram, kandidaten:extras->instagram_kandidaten")
        .not("extras->instagram_kandidaten", "is", null)
        .limit(3000);
      if (error) throw new Error(error.message);
      return (data ?? []).filter((z) => instagramOffen(z.instagram, z.kandidaten) > 0).length;
    }, null),
    // Events ohne Beschreibung (Plan docs/plan-beschreibungen-2027-01-01.md, E10): alle künftigen Termine als Zeilen,
    // über eine SQL-Funktion; fehlt sie noch, zeigt das Cockpit „SQL ausstehend“
    sicher(async (): Promise<BeschreibungStand> => {
      const { data, error } = await db.rpc("admin_beschreibung_zahlen");
      if (error) console.error("Cockpit: admin_beschreibung_zahlen fehlgeschlagen:", error.code, error.message);
      return beschreibungStand(data, error);
    }, { art: "fehler" } as BeschreibungStand),
  ]);

  const warnungen = scraper ? warnungenBerechnen(scraper.laeufe, scraper.ergebnisse, jetzt) : [];
  const ampeln: Ampel[] = [
    scraper
      ? scraperAmpel(scraper.laeufe, warnungen, jetzt, "/admin/scraper")
      : { schluessel: "scraper", titel: "Scraper-Lauf", farbe: "grau", text: "Protokoll nicht lesbar.", zeitpunkt: null, link: null },
    workflowAmpel("deploy", "Deploy", deploy, jetzt, null),
    // GitHub führt den 15-Minuten-Zeitplan nur alle paar Stunden aus (gemessen 20.–23.11.: Abstände 4–8 h); der
    // eigentliche Wächter ist der Cron auf dem Server. Gelb erst ab 12 Stunden ohne Lauf.
    workflowAmpel("waechter", "Website-Wächter", waechter, jetzt, 12),
    workflowAmpel("geburtstag", "Geburtstagsmails", geburtstag, jetzt, 26),
    workflowAmpel("magazin", "Magazin-Job", magazin, jetzt, 3),
    web,
    trennung,
  ];
  if (pool?.quelle === "beispiel") {
    ampeln.push({ schluessel: "events", titel: "Event-Datenbank", farbe: "rot", text: `Events nicht ladbar: ${pool.fehler}`, zeitpunkt: null, link: null });
  }
  const ablauf = [deploy, waechter, geburtstag, magazin].find((g) => g.art === "ok" && g.tokenAblauf);
  const token = tokenAmpel(ablauf && ablauf.art === "ok" ? ablauf.tokenAblauf : null, jetzt);
  if (token) ampeln.push(token);

  const luecken = pool && pool.quelle === "supabase" ? eventLuecken(pool.events, pool.heute) : null;
  const zweiTage = new Date(jetzt.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const aufgaben: Aufgabe[] = [
    { schluessel: "meldungen", titel: "Offene Event-Meldungen", anzahl: meldungen, farbe: meldungen ? "gelb" : "gruen", link: "/admin/meldungen" },
    {
      schluessel: "magazin",
      titel: "Magazin-Entwürfe zur Prüfung",
      anzahl: zahlen?.magazin_in_pruefung ?? null,
      farbe: !zahlen ? "grau" : zahlen.magazin_in_pruefung === 0 ? "gruen" : zahlen.magazin_naechste && zahlen.magazin_naechste <= zweiTage ? "rot" : "gelb",
      link: "/admin/magazin",
      hinweis: zahlen?.magazin_naechste ? `nächste Ausgabe ab ${zahlen.magazin_naechste}` : undefined,
    },
    { schluessel: "vorschlaege", titel: "Offene Vorschläge", anzahl: vorschlaege, farbe: vorschlaege ? "gelb" : "gruen", link: "/admin/vorschlaege" },
    {
      schluessel: "foto_neu",
      titel: "Orte: Foto neu wählen",
      anzahl: fotoNeu?.orte ?? null,
      // Rot, sobald ein Bild auf der Website schon fehlt („lädt nicht mehr“, Plan Fingerabdruck S5)
      farbe: fotoNeu === null ? "grau" : fotoNeu.ausgeblendet ? "rot" : fotoNeu.orte ? "gelb" : "gruen",
      link: "/admin/orte?filter=foto_neu",
      hinweis: fotoNeu?.orte ? fotoCockpitHinweis(fotoNeu) : undefined,
    },
    {
      schluessel: "instagram_pruefen",
      titel: "Orte: Instagram prüfen",
      anzahl: instagramPruefen,
      farbe: instagramPruefen === null ? "grau" : instagramPruefen ? "gelb" : "gruen",
      link: "/admin/orte?filter=instagram_pruefen",
      hinweis: instagramPruefen ? "Kandidaten übernehmen oder verwerfen" : undefined,
    },
    {
      schluessel: "social",
      titel: "Social-Posts zur Freigabe",
      anzahl: social?.offen ?? null,
      farbe: !social ? "grau" : social.probleme ? "rot" : social.offen === 0 ? "gruen" : social.naechste && Date.parse(social.naechste) - jetzt.getTime() < 36 * 3_600_000 ? "rot" : "gelb",
      link: "/admin/social",
      hinweis: social?.probleme
        ? `${social.probleme} mit Fehler oder unklar`
        : social?.naechste
          ? `nächster ${new Date(social.naechste).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", hour: "2-digit", minute: "2-digit" })}`
          : undefined,
    },
    {
      schluessel: "tipps",
      titel: "Tage ohne Redaktions-Tipp (14 Tage)",
      anzahl: luecken?.tageOhneTipp.length ?? null,
      farbe: !luecken ? "grau" : luecken.tageOhneTipp.length ? "gelb" : "gruen",
      link: "/admin/empfehlungen",
      hinweis: luecken?.tageOhneTipp.length
        ? luecken.tageOhneTipp.slice(0, 5).map((t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`).join(", ") + (luecken.tageOhneTipp.length > 5 ? " …" : "")
        : undefined,
    },
    beschreibungAufgabe(beschreibung),
    { schluessel: "ohne_bild", titel: "Events ohne Bild (7 Tage)", anzahl: luecken?.ohneBild ?? null, farbe: luecken ? (luecken.ohneBild ? "gelb" : "gruen") : "grau", link: "/admin/events?filter=ohne_bild" },
    { schluessel: "ohne_stadtteil", titel: "Events ohne Stadtteil (7 Tage)", anzahl: luecken?.ohneStadtteil ?? null, farbe: luecken ? (luecken.ohneStadtteil ? "gelb" : "gruen") : "grau", link: "/admin/events?filter=ohne_stadtteil" },
    { schluessel: "ohne_adresse", titel: "Events ohne Adresse (7 Tage)", anzahl: luecken?.ohneAdresse ?? null, farbe: luecken ? (luecken.ohneAdresse ? "gelb" : "gruen") : "grau", link: "/admin/events?filter=ohne_adresse" },
  ];

  const letzterStart = scraper?.laeufe[0]?.gestartet_am ?? null;
  const beendeterLauf = scraper?.laeufe.find((l) => l.status !== "laeuft");
  const nurRausgegangen =
    beendeterLauf && typeof beendeterLauf.nur_rausgegangen === "number" && typeof beendeterLauf.kuenftige_events === "number"
      ? { anzahl: beendeterLauf.nur_rausgegangen, von: beendeterLauf.kuenftige_events }
      : null;
  const neuSeitLauf = pool && letzterStart ? pool.alle.filter((e) => (e.erstellt_am ?? "") >= letzterStart).length : null;

  return {
    jetzt: jetzt.toISOString(),
    ampeln,
    warnungen,
    aufgaben,
    kennzahlen: {
      eventsHeute: luecken?.eventsHeute ?? null,
      events7Tage: luecken?.events7Tage ?? null,
      neuSeitLauf,
      konten: zahlen?.konten ?? null,
      nurRausgegangen,
      ticketLinks: pool && pool.quelle === "supabase" ? ticketLinkKennzahl(pool.alle.filter((e) => !e.abgesagt)) : null,
      beschreibung,
    },
    luecken,
  };
}
