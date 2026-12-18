// Admin für die Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, Schritt 7, Cursor 23, 26, 30):
// Redaktion „Ausblick-Highlight“ an Events, Ortsgröße an Orten.
import { describe, expect, it } from "vitest";
import { BEARBEITBAR, eingabenPruefen, updateBauen, type EventZeile } from "@/lib/admin/events";
import { KAPAZITAET_FELDER, OHNE_KAPAZITAET, STAMMDATEN_FELDER, stammdatenPruefen } from "@/lib/admin/orte";

describe("Event: Ausblick-Highlight", () => {
  it("steht in der Whitelist und nimmt nur ja, nein oder leer", () => {
    expect(BEARBEITBAR).toContain("ausblick_highlight");
    expect(eingabenPruefen({ ausblick_highlight: "ja" })).toEqual({ ok: true, felder: { ausblick_highlight: "ja" } });
    expect(eingabenPruefen({ ausblick_highlight: " Nein " })).toEqual({ ok: true, felder: { ausblick_highlight: "nein" } });
    expect(eingabenPruefen({ ausblick_highlight: "" })).toEqual({ ok: true, felder: { ausblick_highlight: null } });
    for (const falsch of ["vielleicht", true, 1]) expect(eingabenPruefen({ ausblick_highlight: falsch }).ok).toBe(false);
  });

  it("eine Änderung kommt in redaktion_felder (Feldschutz)", () => {
    const bisher: EventZeile = { id: "e", titel: "T", datum: "2027-03-01", uhrzeit: null, ort: "O", redaktion_felder: [], abgleich_datum: null, ausblick_highlight: null };
    const { update, geaendert } = updateBauen(bisher, { ausblick_highlight: "nein" });
    expect(geaendert).toEqual(["ausblick_highlight"]);
    expect(update.ausblick_highlight).toBe("nein");
    expect(update.redaktion_felder).toContain("ausblick_highlight");
  });
});

describe("Ort: Kapazität (eigene Zweige, nicht der Text-Zweig)", () => {
  it("Felder stehen in der Whitelist; ohne Spalten lädt der Admin die übrigen", () => {
    for (const f of KAPAZITAET_FELDER) expect(STAMMDATEN_FELDER).toContain(f);
    expect(OHNE_KAPAZITAET.some((f) => f.startsWith("kapazitaet"))).toBe(false);
  });

  it("kapazitaet: ganze Zahl über 0 oder leer, Tausenderpunkte erlaubt", () => {
    expect(stammdatenPruefen({ kapazitaet: "3.300" }, "spielstaette")).toEqual({ ok: true, felder: { kapazitaet: 3300 } });
    expect(stammdatenPruefen({ kapazitaet: "" }, "spielstaette")).toEqual({ ok: true, felder: { kapazitaet: null } });
    for (const falsch of ["0", "-5", "12,5", "viele", "900000"]) expect(stammdatenPruefen({ kapazitaet: falsch }, "spielstaette").ok, falsch).toBe(false);
  });

  it("Klasse S/M/L/XL oder leer, Quelle belegt/geschätzt oder leer, Beleg nur https", () => {
    expect(stammdatenPruefen({ kapazitaet_klasse: "xl" }, "spielstaette")).toEqual({ ok: true, felder: { kapazitaet_klasse: "XL" } });
    expect(stammdatenPruefen({ kapazitaet_klasse: "" }, "spielstaette")).toEqual({ ok: true, felder: { kapazitaet_klasse: null } });
    expect(stammdatenPruefen({ kapazitaet_klasse: "XXL" }, "spielstaette").ok).toBe(false);
    expect(stammdatenPruefen({ kapazitaet_quelle: "geschaetzt" }, "spielstaette")).toEqual({ ok: true, felder: { kapazitaet_quelle: "geschätzt" } });
    expect(stammdatenPruefen({ kapazitaet_quelle: "gefühlt" }, "spielstaette").ok).toBe(false);
    expect(stammdatenPruefen({ kapazitaet_quelle_url: "https://www.castello-duesseldorf.de/raeume" }, "spielstaette").ok).toBe(true);
    expect(stammdatenPruefen({ kapazitaet_quelle_url: "http://unsicher.de" }, "spielstaette").ok).toBe(false);
    expect(stammdatenPruefen({ kapazitaet_quelle_url: "javascript:alert(1)" }, "spielstaette").ok).toBe(false);
  });
});

describe("Stadtereignisse pflegen", async () => {
  const { ereignisPruefen } = await import("@/lib/admin/stadtereignisse");
  it("neu: Name und Monat Pflicht; Termin nur mit Beginn und Quelle", () => {
    expect(ereignisPruefen({ name: "Japan-Tag" }, null).ok).toBe(false);
    expect(ereignisPruefen({ name: "Japan-Tag", monat: "2027-05" }, null)).toEqual({ ok: true, felder: { name: "Japan-Tag", monat: "2027-05" } });
    expect(ereignisPruefen({ name: "Japan-Tag", monat: "2027-05", termin_belegt: true, datum_von: "2027-05-22" }, null).ok).toBe(false);
    const ok = ereignisPruefen({ name: "Japan-Tag", monat: "2027-04", termin_belegt: true, datum_von: "2027-05-22", quelle_url: "https://www.japantag-duesseldorf-nrw.de" }, null);
    expect(ok.ok && ok.felder.monat).toBe("2027-05"); // Monat folgt dem belegten Beginn
  });
  it("ändern: Regeln über mehrere Felder mit den bisherigen Werten", () => {
    const bisher = { name: "Rheinkirmes", monat: "2027-07", datum_von: "2027-07-09", datum_bis: "2027-07-18", termin_belegt: true, quelle_url: "https://www.rheinkirmes.de" };
    expect(ereignisPruefen({ datum_bis: "2027-07-01" }, bisher).ok).toBe(false); // Ende vor Beginn
    expect(ereignisPruefen({ quelle_url: "" }, bisher).ok).toBe(false); // belegt ohne Quelle
    expect(ereignisPruefen({ termin_belegt: false, quelle_url: "" }, bisher).ok).toBe(true);
  });
  it("Adressen und Werte", () => {
    expect(ereignisPruefen({ website: "http://x.de" }, {}).ok).toBe(false);
    expect(ereignisPruefen({ link_intern: "/Weihnachtsmaerkte" }, {}).ok).toBe(false);
    expect(ereignisPruefen({ link_intern: "/weihnachtsmaerkte" }, {}).ok).toBe(true);
    expect(ereignisPruefen({ bedeutung: 4 }, {}).ok).toBe(false);
    expect(ereignisPruefen({ monat: "2027-13" }, {}).ok).toBe(false);
    expect(ereignisPruefen({ geheim: 1 }, {}).ok).toBe(false);
  });
});
