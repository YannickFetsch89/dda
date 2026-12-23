// SEO-/GEO-Plan Nov. 2026, Phase A2: Sätze aus echten Daten, Stand-Zeile, ItemList/BreadcrumbList, EventSeries
import { describe, expect, it } from "vitest";
import { eventJsonLd } from "@/lib/json-ld";
import { eventListeJsonLd, MAX_LISTE, reiheJsonLd } from "@/lib/listen-json-ld";
import { aufzaehlung, datumText, standText, tagesSatz, topKategorien, wochenendSatz } from "@/lib/tagestext";
import type { DddEvent, KategorieSlug } from "@/lib/typen";

const ev = (i: number, kategorie: KategorieSlug = "musik") =>
  ({ id: `e${i}`, titel: `Event ${i}`, kategorie, slug: `event-${i}`, datum: "2026-11-12" }) as DddEvent;

describe("Tages-Satz", () => {
  it("nennt die Zahl der Zeilen und die häufigsten Kategorien", () => {
    const events = [ev(1, "musik"), ev(2, "musik"), ev(3, "kultur"), ev(4, "nightlife"), ev(5, "kultur"), ev(6, "musik")];
    expect(tagesSatz("2026-11-11", events)).toBe("Am 11. November 2026 stehen in Düsseldorf 6 Events an, die meisten aus Musik, Kultur und Nightlife.");
  });

  it("Grenzfälle ohne holprige Sätze", () => {
    expect(tagesSatz("2026-11-11", [])).toBe("Für den 11. November 2026 sind in Düsseldorf noch keine Events eingetragen.");
    expect(tagesSatz("2026-11-11", [ev(1)])).toBe("Am 11. November 2026 steht in Düsseldorf ein Event an.");
    expect(tagesSatz("2026-11-11", [ev(1), ev(2)])).toBe("Am 11. November 2026 stehen in Düsseldorf 2 Events an.");
  });

  it("Hilfen", () => {
    expect(datumText("2027-01-05")).toBe("5. Januar 2027");
    expect(aufzaehlung(["Musik"])).toBe("Musik");
    expect(aufzaehlung(["Musik", "Kultur"])).toBe("Musik und Kultur");
    expect(topKategorien([ev(1, "kultur"), ev(2, "musik")])).toEqual(["Kultur", "Musik"]); // Gleichstand: alphabetisch
    expect(topKategorien([ev(1, "family" as KategorieSlug)])).toEqual([]); // unbekannt → Sonstiges, und das zählt nicht
    expect(topKategorien([ev(1, "sonstiges"), ev(2, "musik")])).toEqual(["Musik"]);
  });
});

describe("Wochenend-Satz", () => {
  it("Zeitraum, Zahl, Kategorien und Tipps", () => {
    const events = [ev(1, "musik"), ev(2, "musik"), ev(3, "kultur")];
    expect(wochenendSatz("2026-11-13", "2026-11-15", events, 9)).toBe(
      "Vom 13. bis 15. November 2026 stehen in Düsseldorf 3 Events an, die meisten aus Musik und Kultur; neun davon empfehlen wir.",
    );
    // Monatswechsel
    expect(wochenendSatz("2026-11-27", "2026-11-29", [], 0)).toBe("Vom 27. bis 29. November 2026 sind in Düsseldorf noch keine Events eingetragen.");
    expect(wochenendSatz("2027-01-29", "2027-01-31", events, 3)).toContain("drei davon empfehlen wir");
    expect(wochenendSatz("2026-12-31", "2027-01-02", events, 0)).toMatch(/^Vom 31\. Dezember bis 2\. Januar 2027/);
    // Sonntag: nur noch ein Tag
    expect(wochenendSatz("2026-11-15", "2026-11-15", events, 3)).toBe(
      "Am 15. November 2026 stehen in Düsseldorf 3 Events an, die meisten aus Musik und Kultur; drei davon empfehlen wir.",
    );
  });
});

describe("Stand-Zeile", () => {
  it("Berliner Zeit, auch über die Zeitumstellung", () => {
    expect(standText("2026-11-11T13:05:00Z")).toBe("Stand: 11.11.2026, 14:05 Uhr");
    expect(standText("2026-07-01T04:30:00Z")).toBe("Stand: 01.07.2026, 06:30 Uhr");
    expect(standText(null)).toBeNull();
    expect(standText("kaputt")).toBeNull();
  });
});

describe("Listen-JSON-LD", () => {
  it("ItemList verweist auf die kanonischen Event-URLs, gedeckelt", () => {
    const events = Array.from({ length: 40 }, (_, i) => ev(i));
    const [krumen, liste] = eventListeJsonLd("https://diesdas.events", "Heute", [{ name: "Start", pfad: "/" }, { name: "Heute", pfad: "/heute" }], events);
    expect(krumen["@type"]).toBe("BreadcrumbList");
    expect(liste["@type"]).toBe("ItemList");
    const eintraege = liste.itemListElement as { url: string; name: string }[];
    expect(eintraege).toHaveLength(MAX_LISTE);
    expect(eintraege[0]).toMatchObject({ url: "https://diesdas.events/event/musik/event-0", name: "Event 0" });
  });

  it("ohne Einträge keine leere ItemList", () => {
    expect(eventListeJsonLd("https://x", "Heute", [{ name: "Start", pfad: "/" }], [])).toHaveLength(1);
  });

  it("EventSeries mit Verweisen per @id", () => {
    const d = reiheJsonLd("https://diesdas.events", { slug: "comedy-zakk", titel: "Comedy im zakk", ort: "zakk" }, [ev(1)])!;
    expect(d).toMatchObject({ "@type": "EventSeries", url: "https://diesdas.events/reihe/comedy-zakk" });
    // Gleiche @id wie der superEvent-Verweis der Eventseiten
    expect(d["@id"]).toBe("https://diesdas.events/reihe/comedy-zakk");
    const termin = eventJsonLd({ ...ev(1), reihe: { slug: "comedy-zakk", titel: "Comedy im zakk" } } as DddEvent, "https://diesdas.events/e", "https://diesdas.events");
    expect(termin.superEvent).toEqual({ "@id": d["@id"] });
    expect(d.subEvent).toEqual([{ "@id": "https://diesdas.events/event/musik/event-1", url: "https://diesdas.events/event/musik/event-1", name: "Event 1" }]);
  });

  // Search Console 21.12.2026: „location“ und „startDate“ fehlten auf 369 Reihen-Seiten
  const termin = (i: number, extra: Partial<DddEvent>) => ({ ...ev(i), ort: "zakk", adresse: "Fichtenstr. 40", ...extra }) as DddEvent;
  const REIHE = { slug: "comedy-zakk", titel: "Comedy im zakk", ort: "zakk" };

  it("EventSeries mit Beginn, Ende und Ort aus den kommenden Terminen", () => {
    const d = reiheJsonLd("https://x", REIHE, [
      termin(1, { datum: "2027-01-14", uhrzeit: "20:00" }),
      termin(2, { datum: "2027-03-05", datum_bis: "2027-03-07" }),
      termin(3, { datum: "2027-02-01" }),
    ])!;
    expect(d.startDate).toBe("2027-01-14T20:00:00+01:00");
    expect(d.endDate).toBe("2027-03-07");
    expect(d.location).toEqual({
      "@type": "Place",
      name: "zakk",
      address: { "@type": "PostalAddress", streetAddress: "Fichtenstr. 40", addressLocality: "Düsseldorf", addressCountry: "DE" },
    });
  });

  it("Ort gleich wie auf der Eventseite (gemeinsame Funktion)", () => {
    const e = termin(1, { datum: "2027-01-14", quelle_url: "https://zakk.de/x" });
    expect(reiheJsonLd("https://x", REIHE, [e])!.location).toEqual(eventJsonLd(e, "https://x/e", "https://x").location);
  });

  it("Ende offen zählt nicht mit: endDate aus den übrigen Terminen, ohne bekanntes Ende keins", () => {
    const d = reiheJsonLd("https://x", REIHE, [termin(1, { datum: "2027-01-14" }), termin(2, { datum: "2027-02-01", ende_offen: true })])!;
    expect(d.startDate).toBe("2027-01-14");
    expect(d.endDate).toBe("2027-01-14");
    const offen = reiheJsonLd("https://x", REIHE, [termin(1, { datum: "2026-12-01", datum_bis: "2027-03-01", ende_offen: true })])!;
    expect(offen).not.toHaveProperty("endDate");
  });

  // Cursor-Prüfung Reihen-JSON-LD, Befund 1: abgesagter erster Termin darf nicht der Serienbeginn sein
  it("abgesagte Termine zählen nicht für Beginn, Ort und Ende, bleiben aber in subEvent", () => {
    const d = reiheJsonLd("https://x", REIHE, [
      termin(1, { datum: "2026-12-22", abgesagt: true, ort: "Anderswo", datum_bis: "2027-12-31" }),
      termin(2, { datum: "2027-01-12", uhrzeit: "18:00" }),
      termin(3, { datum: "2027-02-09" }),
    ])!;
    expect(d.startDate).toBe("2027-01-12T18:00:00+01:00");
    expect(d.endDate).toBe("2027-02-09");
    expect((d.location as { name: string }).name).toBe("zakk");
    expect(d.subEvent).toHaveLength(3);
  });

  it("nur abgesagte kommende Termine → keine EventSeries", () => {
    expect(reiheJsonLd("https://x", REIHE, [termin(1, { datum: "2026-12-22", abgesagt: true })])).toBeNull();
  });

  it("ohne Uhrzeit nur das Datum; laufender Termin: Beginn in der Vergangenheit, Ende in der Zukunft", () => {
    const d = reiheJsonLd("https://x", REIHE, [termin(1, { datum: "2026-10-01", datum_bis: "2027-04-30", uhrzeit: null })])!;
    expect(d.startDate).toBe("2026-10-01");
    expect(d.endDate).toBe("2027-04-30");
  });

  // Befund 2: Ort „Online …“ bleibt VirtualLocation; nur der Titel klingt online, Saal mit Adresse → Place
  it("Online-Ort → VirtualLocation, Online-Titel mit Saal und Adresse → Place", () => {
    const online = termin(1, { datum: "2027-01-11", ort: "Online (IHK Düsseldorf)", adresse: null, titel: "KI-Manager/in" });
    expect(reiheJsonLd("https://x", REIHE, [online])!.location).toMatchObject({ "@type": "VirtualLocation" });
    const saal = termin(2, { datum: "2027-01-11", ort: "Zentralbibliothek KAP1", adresse: "Konrad-Adenauer-Platz 1, 40210 Düsseldorf", titel: "Digital – nicht egal" });
    expect(reiheJsonLd("https://x", REIHE, [saal])!.location).toMatchObject({ "@type": "Place", name: "Zentralbibliothek KAP1" });
    // Eventseite unverändert: dort entscheidet weiter istOnline (Titel eingeschlossen)
    expect(eventJsonLd(saal, "https://x/e", "https://x").location).toMatchObject({ "@type": "VirtualLocation" });
  });

  it("Termin ohne Adresse: Place mit Name, Ortschaft und Land", () => {
    const d = reiheJsonLd("https://x", REIHE, [termin(1, { datum: "2027-01-11", adresse: null })])!;
    expect(d.location).toEqual({ "@type": "Place", name: "zakk", address: { "@type": "PostalAddress", addressLocality: "Düsseldorf", addressCountry: "DE" } });
  });

  it("subEvent höchstens MAX_LISTE, endDate aus allen Terminen", () => {
    // Sortiert wie aus reiheLaden (Datum aufsteigend); das späteste Ende liegt hinter der 30er-Kappe von subEvent
    const termine = Array.from({ length: 40 }, (_, i) => termin(i, { datum: `2027-0${Math.floor(i / 28) + 1}-${String((i % 28) + 1).padStart(2, "0")}` }));
    termine.push(termin(99, { datum: "2027-06-30" }));
    const d = reiheJsonLd("https://x", REIHE, termine)!;
    expect(d.subEvent).toHaveLength(MAX_LISTE);
    expect(d.startDate).toBe("2027-01-01");
    expect(d.endDate).toBe("2027-06-30");
  });
});
