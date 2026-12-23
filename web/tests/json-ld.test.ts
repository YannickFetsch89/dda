import { describe, expect, it } from "vitest";
import { berlinVersatz, eventJsonLd, jsonLdText, ortschaft, preisBetrag, startDatum } from "@/lib/json-ld";
import { ev } from "./hilfen";

const SITE = "https://diesdas.events";

describe("Zeitzone und Startdatum", () => {
  it("Winter- und Sommerzeit in Berlin", () => {
    expect(berlinVersatz("2026-01-15")).toBe("+01:00");
    expect(berlinVersatz("2026-07-15")).toBe("+02:00");
  });
  it("Umstellungssonntage (29.03. und 25.10.2026)", () => {
    expect(berlinVersatz("2026-03-29", "00:30")).toBe("+01:00");
    expect(berlinVersatz("2026-03-29", "01:30")).toBe("+01:00");
    expect(berlinVersatz("2026-03-29", "03:30")).toBe("+02:00");
    expect(berlinVersatz("2026-10-25", "00:30")).toBe("+02:00");
    expect(berlinVersatz("2026-10-25", "01:30")).toBe("+02:00");
    expect(berlinVersatz("2026-10-25", "03:30")).toBe("+01:00");
  });
  it("Startdatum mit Uhrzeit trägt den Versatz, ohne Uhrzeit nur das Datum", () => {
    expect(startDatum({ datum: "2026-11-10", uhrzeit: "20:00" })).toBe("2026-11-10T20:00:00+01:00");
    expect(startDatum({ datum: "2026-06-10", uhrzeit: "19:30" })).toBe("2026-06-10T19:30:00+02:00");
    expect(startDatum({ datum: "2026-11-10", uhrzeit: null })).toBe("2026-11-10");
  });
});

describe("preisBetrag", () => {
  it("liest eindeutige Beträge", () => {
    expect(preisBetrag("ab 12 €")).toBe(12);
    expect(preisBetrag("15,50 EUR")).toBe(15.5);
    expect(preisBetrag("€ 8")).toBe(8);
  });
  it("nimmt bei Spannen und mehreren Beträgen den niedrigsten, ermäßigte nur ohne regulären", () => {
    expect(preisBetrag("4,00 bis 7,00 €")).toBe(4);
    expect(preisBetrag("12–18 €")).toBe(12);
    expect(preisBetrag("VVK 12,50 € / AK 13,00 €")).toBe(12.5);
    expect(preisBetrag("AK 10,00 €")).toBe(10);
    expect(preisBetrag("EUR 49")).toBe(49);
    expect(preisBetrag("12 € / ermäßigt 8 €")).toBe(12);
    expect(preisBetrag("Kinder 5 €")).toBe(5);
    expect(preisBetrag("0,00 bis 4,00 €")).toBe(4);
    expect(preisBetrag("0 €")).toBe(0);
  });
  it("gibt ohne Betrag null zurück", () => {
    expect(preisBetrag("siehe Veranstalter")).toBeNull();
    expect(preisBetrag("Ausverkauft")).toBeNull();
    expect(preisBetrag(null)).toBeNull();
  });
});

describe("eventJsonLd", () => {
  const basis = ev({
    id: "11111111-1111-1111-1111-111111111111",
    titel: "Jazz am Abend",
    datum: "2026-11-01",
    uhrzeit: "20:00",
    ort: "Jazz-Schmiede",
    adresse: "Himmelgeister Str. 107g",
    preis: "ab 12 €",
    quelle_url: "https://example.org/tickets",
    beschreibung: "Ein Abend mit Jazz.",
  });

  it("gibt die echten Daten aus – auch für ein abgelaufenes Event", () => {
    const d = eventJsonLd(basis, `${SITE}/event/musik/jazz`, SITE);
    expect(d["@type"]).toBe("Event");
    expect(d.startDate).toBe("2026-11-01T20:00:00+01:00");
    expect(d.eventStatus).toBe("https://schema.org/EventScheduled");
    expect(d.location).toMatchObject({ "@type": "Place", name: "Jazz-Schmiede", address: { streetAddress: "Himmelgeister Str. 107g", addressLocality: "Düsseldorf" } });
    expect(d.offers).toEqual({ "@type": "Offer", url: "https://example.org/tickets", price: 12, priceCurrency: "EUR" });
    expect(d.endDate).toBe("2026-11-01");
    expect(d.offers).not.toHaveProperty("availability");
  });

  it("abgesagt → EventCancelled", () => {
    expect(eventJsonLd({ ...basis, abgesagt: true }, SITE, SITE).eventStatus).toBe("https://schema.org/EventCancelled");
  });

  it("mehrtägig → endDate, kostenlos → Preis 0", () => {
    const d = eventJsonLd({ ...basis, datum_bis: "2026-11-30", preis: "kostenlos" }, SITE, SITE);
    expect(d.endDate).toBe("2026-11-30");
    expect(d.offers).toMatchObject({ price: 0, priceCurrency: "EUR" });
  });

  it("ausverkauft laut Quelle → availability SoldOut", () => {
    expect(eventJsonLd({ ...basis, preis: "Ausverkauft" }, SITE, SITE).offers).toMatchObject({ availability: "https://schema.org/SoldOut" });
  });

  it("online → VirtualLocation", () => {
    const d = eventJsonLd({ ...basis, ort: "Online", titel: "Webinar" }, SITE, SITE);
    expect(d.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect(d.location).toMatchObject({ "@type": "VirtualLocation" });
  });

  it("Bild als absolute URL", () => {
    const d = eventJsonLd({ ...basis, bild_url: "https://example.org/b.jpg" }, SITE, SITE);
    expect(d.image).toEqual([`${SITE}/bild/event/${basis.id}`]);
  });

  it("Einzeltermin einer Reihe verweist per superEvent auf die Reihenseite", () => {
    const d = eventJsonLd({ ...basis, reihe: { slug: "jazz-am-abend-jazz-schmiede", titel: "Jazz am Abend" } }, SITE, SITE);
    // Mit @type EventSeries: einen Knoten ohne @type (auch reinen @id-Verweis) wertet Google als ungültiges Event
    // (Rich-Results-Test 23.12.2026)
    expect(d.superEvent).toEqual({
      "@type": "EventSeries",
      "@id": `${SITE}/reihe/jazz-am-abend-jazz-schmiede`,
      name: "Jazz am Abend",
      url: `${SITE}/reihe/jazz-am-abend-jazz-schmiede`,
    });
    expect(eventJsonLd(basis, SITE, SITE).superEvent).toBeUndefined();
  });

  it("jsonLdText maskiert </script>", () => {
    const text = jsonLdText({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("</script>");
    expect(JSON.parse(text).name).toBe("</script><script>alert(1)</script>");
  });
});

// Cursor-Prüfung Reihen-JSON-LD, Befund 5: Ortschaft aus der Adresse statt immer Düsseldorf
describe("Ortschaft (addressLocality)", () => {
  it("aus Postleitzahl und Ort, Stadtteil-Zusatz fällt weg", () => {
    expect(ortschaft({ ort: "KAP1", adresse: "Konrad-Adenauer-Platz 1, 40210 Düsseldorf" })).toBe("Düsseldorf");
    expect(ortschaft({ ort: "Theater", adresse: "Oberstr. 95, 41460 Neuss" })).toBe("Neuss");
    expect(ortschaft({ ort: "Halle", adresse: "Am Hafen 1, 40221 Düsseldorf-Hafen" })).toBe("Düsseldorf");
    expect(ortschaft({ ort: "X", adresse: "Rheinstr. 1, 40789 Monheim am Rhein" })).toBe("Monheim am Rhein");
    expect(ortschaft({ ort: "Fatty's Irish Pub", adresse: "Hunsrückenstraße 13 40213 Dusseldorf" })).toBe("Düsseldorf");
    expect(ortschaft({ ort: "X", adresse: "Altstadt 1, 40213 Duesseldorf-Altstadt" })).toBe("Düsseldorf");
  });
  it("ohne Postleitzahl: genannte Nachbarstadt, sonst Düsseldorf", () => {
    expect(ortschaft({ ort: "Das Rheinische Landestheater – Kleine Bühne, Neuss", adresse: null })).toBe("Neuss");
    expect(ortschaft({ ort: "Industriemuseum", adresse: "Cromforder Allee 24, Ratingen" })).toBe("Ratingen");
    expect(ortschaft({ ort: "Jazz-Schmiede", adresse: "Himmelgeister Str. 107g" })).toBe("Düsseldorf");
    expect(ortschaft({ ort: "zakk", adresse: null })).toBe("Düsseldorf");
  });
  it("Eventseite nutzt die Ortschaft", () => {
    const d = eventJsonLd(ev({ id: "n1", ort: "Theater", adresse: "Oberstr. 95, 41460 Neuss" }), `${SITE}/e`, SITE);
    expect(d.location).toMatchObject({ address: { addressLocality: "Neuss" } });
  });
});
