// Plan Ausstellungen (docs/plan-ausstellungen-2026-12-10.md), Schritt 6: „ganztägig“ (4.7), Wochenend-Tipps mit
// ganztägigen Langläufern, Social ohne sie, Seite /ausstellungen (4.5) – Tests nach Abschnitt 7.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { amFokustag, fokustag, startPlaetze, stufenKontext, wochenendProgramm, wochenendZahlen } from "@/lib/ableitungen";
import { eingabenPruefen, updateBauen, type EventZeile } from "@/lib/admin/events";
import { rueckgaengigPlan } from "@/lib/admin/rueckgaengig";
import { normalisieren } from "@/lib/daten";
import { ganztaegigAnzeigen, istGanztaegig, istLanglaeufer, metaZeile } from "@/lib/datum";
import { ausstellungenListe, istAusstellung } from "@/lib/landing-listen";
import { wochenendKandidaten } from "@/lib/social/auswahl";
import { wannText } from "@/lib/social/folien";
import { zeitKurz, zeitLang } from "@/lib/termine";
import type { DddEvent, EventPool } from "@/lib/typen";
import { config as proxyConfig } from "@/proxy";
import { ev } from "./hilfen";

const BILD = "https://x/bild.jpg";
const pool = (events: DddEvent[], heute: string): EventPool => ({ heute, jetzt: `${heute}T08:00:00Z`, events, alle: events, quelle: "supabase", fehler: null });

// Franz Marc wie in der Datenbank (K20, 12.9.2026–24.1.2027, ohne Uhrzeit)
const marc = ev({ id: "marc", titel: "Franz Marc. Die Suche nach einer besseren Welt", kategorie: "kultur", unterkategorie: "ausstellungen", ort: "K20 Grabbeplatz", datum: "2026-09-12", datum_bis: "2027-01-24", bild_url: BILD });

describe("istGanztaegig (4.7)", () => {
  it("Langläufer ohne Uhrzeit: ja – auch genau 10 Tage (rollierendes Ende, 4.8)", () => {
    expect(istGanztaegig(marc)).toBe(true);
    expect(istGanztaegig(ev({ id: "z", kategorie: "kultur", datum: "2026-12-21", datum_bis: "2026-12-31" }))).toBe(true);
  });
  it("Handmade-Adventsmarkt (2 Tage, community, ohne Uhrzeit): nein", () => {
    expect(istGanztaegig(ev({ id: "m", titel: "Handmade-Adventsmarkt", kategorie: "community", datum: "2026-11-28", datum_bis: "2026-11-29" }))).toBe(false);
  });
  it("genau 7 Tage, Food und Nightlife: nein (Langläufer-Regel unverändert)", () => {
    const sieben = ev({ id: "s", kategorie: "kultur", datum: "2026-12-01", datum_bis: "2026-12-08" });
    expect(istLanglaeufer(sieben)).toBe(false);
    expect(istGanztaegig(sieben)).toBe(false);
    expect(istGanztaegig({ ...marc, kategorie: "food" })).toBe(false);
    expect(istGanztaegig({ ...marc, kategorie: "nightlife" })).toBe(false);
  });
  it("Uhrzeit schlägt alles, auch die Redaktion", () => {
    expect(istGanztaegig({ ...marc, uhrzeit: "11:00" })).toBe(false);
    expect(istGanztaegig({ ...marc, uhrzeit: "11:00", ganztaegig: true })).toBe(false);
  });
  it("Redaktion ja/nein geht vor der Automatik", () => {
    expect(istGanztaegig({ ...marc, ganztaegig: false })).toBe(false);
    expect(istGanztaegig(ev({ id: "f", titel: "Rätselrallye", kategorie: "outdoor", datum: "2026-12-22", ganztaegig: true }))).toBe(true);
  });
  it("Zeitfenster (uhrzeit_hinweis) gewinnt die Anzeige, die Regel selbst bleibt", () => {
    const buecherei = { ...marc, uhrzeit_hinweis: "Mo–Fr 9–21 Uhr, Sa 9–18 Uhr" };
    expect(istGanztaegig(buecherei)).toBe(true);
    expect(ganztaegigAnzeigen(buecherei)).toBe(false);
  });
});

describe("Anzeige (4.7, 4.8)", () => {
  const HEUTE = "2026-12-21";
  it("Meta-Zeile laufend: „ganztägig · läuft bis …“ und „ganztägig · Ende offen“", () => {
    expect(metaZeile(marc, HEUTE)).toBe("ganztägig · läuft bis 24.01.");
    expect(metaZeile({ ...marc, datum_bis: "2026-12-31", ende_offen: true }, HEUTE)).toBe("ganztägig · Ende offen");
  });
  it("Meta-Zeile: ein Zeitfenster steht statt „ganztägig“ (Befund 26); Redaktion nein = kein Wort", () => {
    expect(metaZeile({ ...marc, uhrzeit_hinweis: "Di–So 11–18 Uhr" }, HEUTE)).toBe("Di–So 11–18 Uhr · läuft bis 24.01.");
    expect(metaZeile(ev({ id: "m", datum: "2026-12-23", uhrzeit_hinweis: "zwischen 09:00–23:00 Uhr" }), HEUTE)).toBe("Mi 23.12. · zwischen 09:00–23:00 Uhr");
    expect(metaZeile({ ...marc, ende_offen: true, ganztaegig: false }, HEUTE)).toBe("Ende offen");
    // Uhrzeit geht vor dem Zeitfenster
    expect(metaZeile(ev({ id: "u", datum: "2026-12-23", uhrzeit: "19:00", uhrzeit_hinweis: "x" }), HEUTE)).toBe("Mi 23.12. · 19:00");
  });
  it("Meta-Zeile vor Beginn: Tag · ganztägig", () => {
    expect(metaZeile({ ...marc, datum: "2026-12-23", datum_bis: "2027-02-01" }, HEUTE)).toBe("Mi 23.12. · ganztägig");
  });
  it("Zeitspalte und langer Text", () => {
    expect(zeitKurz(marc)).toBe("ganztägig");
    expect(zeitLang(marc)).toBe("ganztägig");
    expect(zeitKurz({ ...marc, uhrzeit: "10:00" })).toBe("10:00");
    expect(zeitKurz(ev({ id: "x", datum: "2026-12-22" }))).toBeNull();
  });
  it("Social-Folie: dasselbe Wort, Uhrzeit geht vor", () => {
    expect(wannText("2026-12-23", null, true)).toBe("MI 23.12. · ganztägig");
    expect(wannText("2026-12-23", "19:00", true)).toBe("MI 23.12. · 19:00");
    expect(wannText("2026-12-23", null)).toBe("MI 23.12.");
  });
  it("Event-Pool liest die Spalte: true/false, sonst null (automatisch)", () => {
    const zeile = { id: 1, titel: "A", datum: "2026-09-12", datum_bis: "2027-01-24", ort: "K20", kategorie: "kultur" };
    expect(normalisieren({ ...zeile, ganztaegig: true }).ganztaegig).toBe(true);
    expect(normalisieren({ ...zeile, ganztaegig: false }).ganztaegig).toBe(false);
    expect(normalisieren(zeile).ganztaegig).toBeNull();
  });
});

describe("Admin: Schalter „ganztägig“", () => {
  const bisher: EventZeile = { id: "e1", titel: "Franz Marc", datum: "2026-09-12", uhrzeit: null, ort: "K20", ganztaegig: null, redaktion_felder: [], abgleich_datum: null };
  it("ja/nein/automatisch, sonst Fehler", () => {
    expect(eingabenPruefen({ ganztaegig: true })).toEqual({ ok: true, felder: { ganztaegig: true } });
    expect(eingabenPruefen({ ganztaegig: null })).toEqual({ ok: true, felder: { ganztaegig: null } });
    expect(eingabenPruefen({ ganztaegig: "ja" }).ok).toBe(false);
  });
  it("Wahl landet in redaktion_felder; zurück auf automatisch ebenso", () => {
    expect(updateBauen(bisher, { ganztaegig: false }).update).toEqual({ ganztaegig: false, redaktion_felder: ["ganztaegig"] });
    expect(updateBauen({ ...bisher, ganztaegig: true }, { ganztaegig: null }).geaendert).toEqual(["ganztaegig"]);
    expect(updateBauen(bisher, { ganztaegig: null }).geaendert).toEqual([]);
  });
});

describe("Wochenend-Tipps mit ganztägigen Langläufern (4.7, Nr. 16)", () => {
  const HEUTE = "2026-12-16"; // Mittwoch; Wochenende 18.–20.12.
  const termin = (id: string, datum: string, kategorie: DddEvent["kategorie"], uhrzeit = "20:00") =>
    ev({ id, titel: `Konzert ${id}`, kategorie, ort: `Ort ${id}`, datum, uhrzeit, bild_url: BILD });
  const vollerTag = (datum: string, n: number) =>
    (["musik", "kultur", "sport", "community", "familie", "outdoor"] as const).slice(0, n).map((k, i) => termin(`${datum}-${i}`, datum, k));

  it("volle Tage behalten ihre Termine, die Ausstellung kommt nicht dazu", () => {
    const events = [marc, ...vollerTag("2026-12-18", 3), ...vollerTag("2026-12-19", 4), ...vollerTag("2026-12-20", 3)];
    const box = wochenendProgramm(pool(events, HEUTE));
    expect(box.map((t) => t.events.length)).toEqual([3, 4, 3]);
    expect(box.flatMap((t) => t.events).some((e) => e.id === "marc")).toBe(false);
  });

  it("freier Platz: höchstens eine, ans Ende, nur an einem Tag", () => {
    const events = [marc, ...vollerTag("2026-12-18", 3), ...vollerTag("2026-12-19", 2), ...vollerTag("2026-12-20", 1)];
    const box = wochenendProgramm(pool(events, HEUTE));
    expect(box[0].events.map((e) => e.id)).not.toContain("marc"); // Freitag voll
    expect(box[1].events.at(-1)!.id).toBe("marc"); // Samstag: freier Platz, ans Ende
    expect(box[2].events.map((e) => e.id)).not.toContain("marc"); // nicht am zweiten Tag
    expect(box.flatMap((t) => t.events).filter((e) => istGanztaegig(e))).toHaveLength(1);
  });

  it("je Tag höchstens ein ganztägiger Langläufer, auch wenn mehrere passen", () => {
    const zweite = { ...marc, id: "schuette", titel: "Thomas Schütte", ort: "K21" };
    const box = wochenendProgramm(pool([marc, zweite], HEUTE));
    expect(box.map((t) => t.events.length)).toEqual([1, 1, 0]);
  });

  it("Redaktion „nein“ und „nicht empfehlen“ (ohne Stufe) bleiben draußen; eintägig „ja“ ist kein Langläufer", () => {
    expect(wochenendProgramm(pool([{ ...marc, ganztaegig: false }], HEUTE)).flatMap((t) => t.events)).toHaveLength(0);
    expect(wochenendProgramm(pool([{ ...marc, nicht_empfehlen: true }], HEUTE)).flatMap((t) => t.events)).toHaveLength(0);
    const eintaegig = ev({ id: "r", titel: "Rätselrallye", kategorie: "outdoor", datum: "2026-12-19", ganztaegig: true, bild_url: BILD });
    expect(wochenendProgramm(pool([eintaegig], HEUTE)).flatMap((t) => t.events)).toHaveLength(0);
  });

  it("Fokustag, Startseiten-Plätze und Ausstellung mit Uhrzeit unverändert", () => {
    // Fokustag und Startseiten-Plätze: dieselben Werte wie ohne „ganztägig“ (Redaktion nein = alte Welt)
    const fokus = fokustag(marc);
    expect(amFokustag(marc, fokus)).toBe(true);
    expect(fokustag({ ...marc, ganztaegig: false })).toBe(fokus);
    for (const tag of ["2026-12-18", "2026-12-19", "2026-12-20"]) {
      const ids = (e: DddEvent) => startPlaetze([e], stufenKontext([e], HEUTE), tag).plaetze.map((x) => x?.id ?? null);
      expect(ids(marc)).toEqual(ids({ ...marc, ganztaegig: false }));
    }
    // Mit Uhrzeit gilt weiter der Fokustag (kein zweiter Weg): an einem anderen Tag nicht in der Box
    const mitUhr = { ...marc, uhrzeit: "11:00" };
    const tage = ["2026-12-18", "2026-12-19", "2026-12-20"];
    const box = wochenendProgramm(pool([mitUhr], HEUTE));
    tage.forEach((t, i) => expect(box[i].events.length).toBe(fokustag(mitUhr) === t ? 1 : 0));
  });

  it("Social: Karussell-Kandidaten und „Wochenende in Zahlen“ ohne die Ausstellung", () => {
    const events = [marc, ...vollerTag("2026-12-18", 1)];
    const p = pool(events, HEUTE);
    expect(wochenendProgramm(p).flatMap((t) => t.events).map((e) => e.id)).toContain("marc");
    expect(wochenendKandidaten(p).map((e) => e.id)).not.toContain("marc");
    expect(wochenendZahlen(p, HEUTE, new Set()).beispiele.map((e) => e.id)).not.toContain("marc");
  });
});

describe("Vergangene Wochenendtage (Cursor-Befund 41)", () => {
  const termin = (id: string, datum: string, kategorie: DddEvent["kategorie"]) =>
    ev({ id, titel: `Konzert ${id}`, kategorie, ort: `Ort ${id}`, datum, uhrzeit: "20:00", bild_url: BILD });
  // Freitag mit freiem Platz (2 von 3), Samstag und Sonntag ebenso
  const fr = [termin("f1", "2026-12-18", "musik"), termin("f2", "2026-12-18", "sport")];
  const sa = [termin("s1", "2026-12-19", "musik"), termin("s2", "2026-12-19", "sport")];
  const so = [termin("o1", "2026-12-20", "musik")];
  const ids = (box: ReturnType<typeof wochenendProgramm>) => box.map((t) => t.events.filter((e) => e.id === "marc").length);

  it("Freitag nimmt die Ausstellung; am Samstag und Sonntag bleibt sie beim Freitag", () => {
    expect(ids(wochenendProgramm(pool([marc, ...fr, ...sa, ...so], "2026-12-18")))).toEqual([1, 0, 0]);
    // Am Samstag: die vergangenen Events enthalten die laufende Ausstellung (vergangeneWochenendEvents lädt sie mit)
    expect(ids(wochenendProgramm(pool([marc, ...sa, ...so], "2026-12-19"), [marc, ...fr]))).toEqual([1, 0, 0]);
    expect(ids(wochenendProgramm(pool([marc, ...so], "2026-12-20"), [marc, ...fr, ...sa]))).toEqual([1, 0, 0]);
  });

  it("vergangeneWochenendEvents lädt Events, die vor heute begonnen haben und den Freitag noch erreichen", () => {
    const quelle = readFileSync(join(__dirname, "..", "lib/daten.ts"), "utf8");
    const funktion = quelle.slice(quelle.indexOf("export async function vergangeneWochenendEvents"));
    expect(funktion.slice(0, 1500)).toContain(".or(`datum.gte.${fr},datum_bis.gte.${fr}`)");
    expect(funktion.slice(0, 1500)).toContain('.lt("datum", heute)');
    // /wochenende rechnet mit den vergangenen Tagen (zeigt sie aber nicht)
    const seite = readFileSync(join(__dirname, "..", "app/wochenende/page.tsx"), "utf8");
    expect(seite).toContain("wochenendProgramm(pool, vergangene)");
  });
});

describe("Rückgängig der Wahl „ganztägig“ (Cursor-Befund 42)", () => {
  const ID = "11111111-1111-4111-8111-111111111111";
  const eintrag = (vorher: unknown, nachher: unknown) => ({ id: "p1", aktion: "event_bearbeiten", tabelle: "events", ziel_id: ID, vorher, nachher });

  it("erste Wahl (vorher automatisch = null) lässt sich zurücknehmen", () => {
    const p = rueckgaengigPlan(eintrag({ ganztaegig: null }, { ganztaegig: true }), { ganztaegig: true });
    expect(p).toEqual({ ok: true, tabelle: "events", id: ID, felder: { ganztaegig: null }, erwartet: [["ganztaegig", true]] });
    if (p.ok) expect(eingabenPruefen(p.felder)).toEqual({ ok: true, felder: { ganztaegig: null } });
  });
  it("ja → nein zurück; leerer Text gilt als automatisch", () => {
    const p = rueckgaengigPlan(eintrag({ ganztaegig: true }, { ganztaegig: false }), { ganztaegig: false });
    expect(p.ok && p.felder).toEqual({ ganztaegig: true });
    expect(p.ok && p.erwartet).toEqual([["ganztaegig", false]]);
    expect(eingabenPruefen({ ganztaegig: "" })).toEqual({ ok: true, felder: { ganztaegig: null } });
  });
});

describe("/ausstellungen (4.5)", () => {
  const HEUTE = "2026-12-21";
  const a = (teil: Partial<DddEvent> & { id: string }) => ev({ kategorie: "kultur", unterkategorie: "ausstellungen", ort: "Kunsthalle", ...teil });

  it("Franz Marc bis 24.1.2027 ist dabei; Führungen ohne Laufzeit und Bühnen-Spielzeiten nicht", () => {
    expect(istAusstellung(marc)).toBe(true);
    expect(istAusstellung(a({ id: "f", titel: "Öffentliche Kurzführung", datum: "2027-01-10", uhrzeit: "15:00" }))).toBe(false);
    expect(istAusstellung(ev({ id: "v", titel: "Leise rieselt der Schmäh", kategorie: "kultur", unterkategorie: "comedy", datum: "2026-11-30", datum_bis: "2027-01-10" }))).toBe(false);
    // Kultur-Langläufer mit falscher Unterkategorie (Lesung über Monate) bleibt eine Ausstellung
    expect(istAusstellung(ev({ id: "s", titel: "Thomas Schütte", kategorie: "kultur", unterkategorie: "lesungen", datum: "2026-11-14", datum_bis: "2027-04-11" }))).toBe(true);
    // Kurze Ausstellung (Unterkategorie, 5 Tage) zählt, kurzer Kultur-Termin ohne Unterkategorie nicht
    expect(istAusstellung(a({ id: "k", datum: "2026-12-22", datum_bis: "2026-12-27" }))).toBe(true);
    expect(istAusstellung(ev({ id: "k2", kategorie: "kultur", datum: "2026-12-22", datum_bis: "2026-12-27" }))).toBe(false);
    expect(istAusstellung({ ...marc, abgesagt: true })).toBe(false);
  });

  it("sortiert: laufende nach Ende (Ende offen dahinter), dann kommende nach Eröffnung; Fenster 30 Tage", () => {
    const events = [
      marc,
      a({ id: "bald-endet", datum: "2026-10-01", datum_bis: "2027-01-05" }),
      a({ id: "offen", datum: "2026-12-01", datum_bis: "2026-12-31", ende_offen: true }),
      a({ id: "eroeffnet-spaeter", datum: "2027-01-15", datum_bis: "2027-03-01" }),
      a({ id: "eroeffnet-bald", datum: "2026-12-28", datum_bis: "2027-02-01" }),
      a({ id: "zu-spaet", datum: "2027-01-25", datum_bis: "2027-04-01" }),
      a({ id: "vorbei", datum: "2026-11-01", datum_bis: "2026-12-20" }),
    ];
    const { laufend, bald } = ausstellungenListe(pool(events, HEUTE));
    expect(laufend.map((e) => e.id)).toEqual(["bald-endet", "marc", "offen"]);
    expect(bald.map((e) => e.id)).toEqual(["eroeffnet-bald", "eroeffnet-spaeter"]);
  });

  it("Proxy (Bremse) und Sitemap kennen den Pfad, das Menü verlinkt ihn", () => {
    expect(proxyConfig.matcher).toEqual(expect.arrayContaining(["/ausstellungen"]));
    const quelle = (datei: string) => readFileSync(join(__dirname, "..", datei), "utf8");
    expect(quelle("lib/sitemap-gruppen.ts")).toContain("`${SITE_URL}/ausstellungen`");
    expect(quelle("lib/sitemap-alt.ts")).toContain("`${SITE_URL}/ausstellungen`");
    expect(quelle("components/client.tsx")).toContain('href: "/ausstellungen"');
    expect(quelle("components/rahmen.tsx")).toContain('href="/ausstellungen"');
  });
});

describe("Automatisch ganztägig nur ohne Konzertreihen und Spielzeiten (Prüfung 21.12., D29)", () => {
  const reihe = { datum: "2026-11-06", datum_bis: "2027-07-12", uhrzeit: null, kategorie: "musik" } as const;
  it("Tonhalle-Reihe (Musik) und Varieté-Show (Comedy) sind nicht ganztägig", () => {
    expect(istGanztaegig(reihe)).toBe(false);
    expect(istGanztaegig({ ...reihe, kategorie: "kultur", unterkategorie: "comedy" })).toBe(false);
    expect(istGanztaegig({ ...reihe, kategorie: "kultur", unterkategorie: "theater" })).toBe(false);
  });
  it("Ausstellung, Kultur ohne Unterkategorie und Familie bleiben ganztägig; Wahl ja gilt auch bei Musik", () => {
    expect(istGanztaegig({ ...reihe, kategorie: "kultur", unterkategorie: "ausstellungen" })).toBe(true);
    expect(istGanztaegig({ ...reihe, kategorie: "kultur" })).toBe(true);
    expect(istGanztaegig({ ...reihe, kategorie: "outdoor" })).toBe(true);
    expect(istGanztaegig({ ...reihe, ganztaegig: true })).toBe(true);
  });
});

describe("Anzeige folgt D30 (Cursor-Befund 56)", () => {
  const HEUTE = "2026-12-21";
  const show = ev({ id: "schmaeh", titel: "Leise rieselt der Schmäh", datum: "2026-11-20", datum_bis: "2027-01-10", uhrzeit: null, kategorie: "kultur", unterkategorie: "comedy" });
  it("Comedy-Laufzeit ohne Uhrzeit: kein „ganztägig“ in Meta-Zeile, Zeitspalte und Eventseite", () => {
    expect(ganztaegigAnzeigen(show)).toBe(false);
    expect(metaZeile(show, HEUTE)).toBe("läuft bis 10.01.");
    expect(zeitKurz(show)).toBeNull();
    expect(zeitLang(show)).toBeNull();
  });
  it("dieselbe Laufzeit als Ausstellung bleibt „ganztägig“", () => {
    const schau = { ...show, unterkategorie: "ausstellungen" };
    expect(ganztaegigAnzeigen(schau)).toBe(true);
    expect(metaZeile(schau, HEUTE)).toBe("ganztägig · läuft bis 10.01.");
    expect(zeitKurz(schau)).toBe("ganztägig");
  });
});
