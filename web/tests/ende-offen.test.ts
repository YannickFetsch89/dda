// Plan Ausstellungen 4.8 (docs/plan-ausstellungen-2026-12-10.md), Schritt 2: „Ende offen“ – datum_bis ist vorläufig
// (Lauftag + 10 Tage) und wird weder in der Meta-Zeile noch im JSON-LD als echtes Ende genannt.
import { describe, expect, it } from "vitest";
import { metaZeile } from "@/lib/datum";
import { eventJsonLd } from "@/lib/json-ld";
import { spielstaetteJsonLd } from "@/lib/spielstaetten-json-ld";
import { eingabenPruefen, updateBauen, type EventZeile } from "@/lib/admin/events";
import { normalisieren } from "@/lib/daten";
import type { DddOrt } from "@/lib/typen";
import { ev } from "./hilfen";

const SITE = "https://diesdas.events";
const HEUTE = "2026-12-18";
const ausstellung = ev({ id: "a1", titel: "Franz Marc", kategorie: "kultur", datum: "2026-09-12", datum_bis: "2027-01-24" });
const offen = { ...ausstellung, id: "a2", datum_bis: "2026-12-28", ende_offen: true };

describe("Meta-Zeile", () => {
  // Seit Schritt 6 (4.7) steht bei ganztägigen Langläufern ohne Uhrzeit „ganztägig · “ davor
  it("echtes Ende: „läuft bis …“", () => {
    expect(metaZeile(ausstellung, HEUTE)).toBe("ganztägig · läuft bis 24.01.");
    expect(metaZeile({ ...ausstellung, ganztaegig: false }, HEUTE)).toBe("läuft bis 24.01.");
  });
  it("Ende offen: kein vorläufiges Datum", () => {
    expect(metaZeile(offen, HEUTE)).toBe("ganztägig · Ende offen");
    expect(metaZeile({ ...offen, uhrzeit: "10:00" }, HEUTE)).toBe("Ende offen");
  });
  it("Beginn in der Zukunft: Tag wie bisher, auch bei offenem Ende", () => {
    expect(metaZeile({ ...offen, datum: "2026-12-20" }, HEUTE)).not.toContain("28.12.");
  });
});

describe("JSON-LD", () => {
  it("Event: mit echtem Ende endDate, bei offenem Ende keins", () => {
    expect(eventJsonLd(ausstellung, `${SITE}/x`, SITE).endDate).toBe("2027-01-24");
    expect(eventJsonLd(offen, `${SITE}/x`, SITE)).not.toHaveProperty("endDate");
  });
  it("Ortsseite: Events mit offenem Ende ohne endDate", () => {
    const ort = { id: "k20", name: "K20", slug: "k20", typ: "spielstaette", adresse: "Grabbeplatz 5, 40213 Düsseldorf", extras: {} } as unknown as DddOrt;
    const ld = spielstaetteJsonLd(ort, null, SITE, "/orte/k20", null, [ausstellung, offen], true)!;
    const liste = ld.event as Record<string, unknown>[];
    expect(liste[0].endDate).toBe("2027-01-24");
    expect(liste[1]).not.toHaveProperty("endDate");
  });
});

describe("Event-Pool", () => {
  it("ende_offen nur bei true, fehlende Spalte = false", () => {
    const zeile = { id: 1, titel: "A", datum: "2026-09-12", datum_bis: "2026-12-28", ort: "K20", kategorie: "kultur" };
    expect(normalisieren({ ...zeile, ende_offen: true }).ende_offen).toBe(true);
    expect(normalisieren({ ...zeile, ende_offen: false }).ende_offen).toBe(false);
    expect(normalisieren(zeile).ende_offen).toBe(false);
  });
});

describe("Admin: Ende offen", () => {
  const bisher: EventZeile = {
    id: "e1", titel: "Franz Marc", datum: "2026-09-12", uhrzeit: null, ort: "K20 Grabbeplatz",
    datum_bis: "2026-12-28", ende_offen: true, redaktion_felder: [], abgleich_datum: null,
  };

  it("Schalter ist bearbeitbar und verlangt ja/nein", () => {
    expect(eingabenPruefen({ ende_offen: false })).toEqual({ ok: true, felder: { ende_offen: false } });
    expect(eingabenPruefen({ ende_offen: "nein" }).ok).toBe(false);
  });

  it("neues Ende schaltet ende_offen im selben Speichern aus und schützt beides", () => {
    const { update, geaendert } = updateBauen(bisher, { datum_bis: "2027-01-24" });
    expect(update).toMatchObject({ datum_bis: "2027-01-24", ende_offen: false });
    expect(geaendert).toEqual(["datum_bis", "ende_offen"]);
    expect(update.redaktion_felder).toEqual(["datum_bis", "ende_offen"]);
  });

  it("mitgeschickter Schalter gilt (Rückgängig, bewusst offen gelassen)", () => {
    const { update } = updateBauen(bisher, { datum_bis: "2027-01-10", ende_offen: true });
    expect(update).toEqual({ datum_bis: "2027-01-10", redaktion_felder: ["datum_bis"] });
  });

  it("ohne offenes Ende ändert ein neues Datum nur datum_bis; Ende leeren schaltet nichts", () => {
    expect(updateBauen({ ...bisher, ende_offen: false }, { datum_bis: "2027-01-24" }).geaendert).toEqual(["datum_bis"]);
    expect(updateBauen(bisher, { datum_bis: null }).geaendert).toEqual(["datum_bis"]);
  });
});

describe("Eröffnungstag einer Ausstellung (Cursor-Befund 46)", () => {
  const HEUTE_46 = "2026-12-21";
  const basis = { id: "x46", titel: "Neue Ausstellung", datum: HEUTE_46, datum_bis: "2027-01-24", uhrzeit: null,
    ort: "K20", kategorie: "kultur" } as unknown as Parameters<typeof metaZeile>[0];

  it("zeigt am Eröffnungstag „Heute“ und das Ende", () => {
    expect(metaZeile(basis, HEUTE_46)).toBe("Heute · ganztägig · läuft bis 24.01.");
    expect(metaZeile({ ...basis, ende_offen: true }, HEUTE_46)).toBe("Heute · ganztägig · Ende offen");
    expect(metaZeile({ ...basis, uhrzeit: "18:00" }, HEUTE_46)).toBe("Heute · 18:00 · läuft bis 24.01.");
  });

  it("ändert nichts an kommenden Terminen und eintägigen Events", () => {
    expect(metaZeile({ ...basis, datum: "2026-12-22" }, HEUTE_46)).toBe("Morgen · ganztägig");
    expect(metaZeile({ ...basis, datum_bis: null, uhrzeit: "20:00" }, HEUTE_46)).toBe("Heute · 20:00");
    expect(metaZeile({ ...basis, datum_bis: HEUTE_46, uhrzeit: "20:00" }, HEUTE_46)).toBe("Heute · 20:00");
  });
});
