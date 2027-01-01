// Tests zur Cockpit-Kachel „Events ohne Beschreibung“ (Plan docs/plan-beschreibungen-2027-01-01.md, E10, Schritt 0)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  beschreibungAnteil,
  beschreibungAufgabe,
  beschreibungLink,
  beschreibungStand,
  beschreibungZahlenLesen,
} from "@/lib/admin/beschreibung-zahlen";
import { LISTEN_FILTER } from "@/lib/admin/events";

const ANTWORT = { heute: "2027-01-01", bis: "2029-01-01", bis_7: "2027-01-07", gesamt: 5163, ohne: 2118, ohne_60: 935, ohne_7: 12, kurz: 308 };

describe("Antwort der SQL-Funktion lesen", () => {
  it("liest alle Felder", () => {
    expect(beschreibungZahlenLesen(ANTWORT)).toEqual({
      heute: "2027-01-01", bis: "2029-01-01", bis7: "2027-01-07", gesamt: 5163, ohne: 2118, ohne60: 935, ohne7: 12, kurz: 308,
    });
  });

  it("nimmt Zahlen auch als Text (bigint aus jsonb)", () => {
    expect(beschreibungZahlenLesen({ ...ANTWORT, gesamt: "5163" })?.gesamt).toBe(5163);
  });

  it("verwirft fehlende oder falsche Felder", () => {
    expect(beschreibungZahlenLesen(null)).toBeNull();
    expect(beschreibungZahlenLesen({ ...ANTWORT, ohne_7: undefined })).toBeNull();
    expect(beschreibungZahlenLesen({ ...ANTWORT, ohne: -1 })).toBeNull();
    expect(beschreibungZahlenLesen({ ...ANTWORT, heute: "1.1.2027" })).toBeNull();
  });
});

describe("Stand des RPC-Aufrufs", () => {
  it("fehlende Funktion heißt „SQL ausstehend“ (PostgREST und PostgreSQL)", () => {
    expect(beschreibungStand(null, { code: "PGRST202" })).toEqual({ art: "sql_fehlt" });
    expect(beschreibungStand(null, { code: "42883" })).toEqual({ art: "sql_fehlt" });
  });

  it("andere Fehler und unlesbare Antworten sind „fehler“", () => {
    expect(beschreibungStand(null, { code: "42501" })).toEqual({ art: "fehler" });
    expect(beschreibungStand({ x: 1 }, null)).toEqual({ art: "fehler" });
  });

  it("gültige Antwort ist „ok“", () => {
    expect(beschreibungStand(ANTWORT, null).art).toBe("ok");
  });
});

describe("Links und Anteil", () => {
  const z = beschreibungZahlenLesen(ANTWORT)!;

  it("Kachel verlinkt den Zeitraum der Funktion: heute bis heute + 2 Jahre", () => {
    expect(beschreibungLink(z, "alle")).toBe("/admin/events?filter=ohne_beschreibung&von=2027-01-01&bis=2029-01-01");
  });

  it("„Zu erledigen“ verlinkt heute bis heute + 6", () => {
    expect(beschreibungLink(z, "woche")).toBe("/admin/events?filter=ohne_beschreibung&von=2027-01-01&bis=2027-01-07");
  });

  it("am 29.02. nimmt der Link das Datum der Funktion (28.02.), keine eigene Rechnung", () => {
    const schalt = beschreibungZahlenLesen({ ...ANTWORT, heute: "2028-02-29", bis: "2030-02-28", bis_7: "2028-03-06" })!;
    expect(beschreibungLink(schalt, "alle")).toBe("/admin/events?filter=ohne_beschreibung&von=2028-02-29&bis=2030-02-28");
  });

  it("Anteil in ganzen Prozent, bei 0 Terminen 0", () => {
    expect(beschreibungAnteil(z)).toBe(41);
    expect(beschreibungAnteil({ ...z, gesamt: 0, ohne: 0 })).toBe(0);
  });

  it("der Filter ist in der Eventliste bekannt", () => {
    expect(LISTEN_FILTER).toContain("ohne_beschreibung");
  });
});

describe("Eintrag unter „Zu erledigen“", () => {
  it("gelb ab 1, grün bei 0", () => {
    const z = beschreibungZahlenLesen(ANTWORT)!;
    expect(beschreibungAufgabe({ art: "ok", zahlen: z })).toMatchObject({ anzahl: 12, farbe: "gelb", titel: "Events ohne Beschreibung (7 Tage)" });
    expect(beschreibungAufgabe({ art: "ok", zahlen: { ...z, ohne7: 0 } })).toMatchObject({ anzahl: 0, farbe: "gruen" });
  });

  it("ohne Funktion grau mit Hinweis, ohne Link", () => {
    expect(beschreibungAufgabe({ art: "sql_fehlt" })).toMatchObject({ anzahl: null, farbe: "grau", link: null, hinweis: "SQL ausstehend" });
    expect(beschreibungAufgabe({ art: "fehler" })).toMatchObject({ anzahl: null, farbe: "grau", link: null, hinweis: undefined });
  });
});

describe("Eventliste und SQL-Funktion nutzen dieselbe Leer-Regel", () => {
  const quelle = (pfad: string) => readFileSync(fileURLToPath(new URL(pfad, import.meta.url)), "utf8");

  it("Route: null oder leer, ohne btrim", () => {
    expect(quelle("../app/api/admin/events/route.ts")).toContain('q.or("beschreibung.is.null,beschreibung.eq.")');
  });

  it("SQL: dieselbe Regel, Obergrenze heute + 2 Jahre, Rechte wie admin_cockpit_zahlen", () => {
    const sql = quelle("../../database/beschreibung_zahlen_2027-01-01.sql");
    expect(sql).toContain("(e.beschreibung IS NULL OR e.beschreibung = '') AS leer");
    expect(sql).toContain("bis      DATE := (heute + interval '2 years')::date;");
    expect(sql).toContain("IF NOT public.ist_admin() THEN");
    expect(sql).toContain("REVOKE EXECUTE ON FUNCTION public.admin_beschreibung_zahlen() FROM PUBLIC, anon;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.admin_beschreibung_zahlen() TO authenticated;");
  });
});
