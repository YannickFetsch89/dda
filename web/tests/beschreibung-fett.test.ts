// Plan docs/plan-beschreibungen-2027-01-01.md, Schritt 2 (E8/E9): Fettschrift in Event-Beschreibungen, Klartext ohne „**“.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { fettTeile, kurzBeschreibung, ohneFett } from "@/lib/beschreibung";
import { eventJsonLd } from "@/lib/json-ld";
import { kurzBeschreibung as socialKurz } from "@/lib/social/konfig";
import { symbolMotiv } from "@/lib/symbolbild";
import { ev } from "./hilfen";

describe("ohneFett", () => {
  it("entfernt Paare und übrig gebliebene Sternchen", () => {
    expect(ohneFett("Mit **Nina Petri** und **Jazz**.")).toBe("Mit Nina Petri und Jazz.");
    expect(ohneFett("Kaputt **halb")).toBe("Kaputt halb");
    expect(ohneFett(null)).toBe("");
  });
  it("gleiche Ergebnisse wie pipeline/fett.py ohne_fett", () => {
    // dieselben Fälle stehen in tests/test_beschreibungen_schritt2.py (OhneFettTest)
    expect(ohneFett("**a** **b")).toBe("a b");
    expect(ohneFett("x ** y")).toBe("x  y");
    expect(ohneFett("**Zeile\nzwei**")).toBe("Zeile\nzwei");
  });
  it("lässt Gender-Sternchen stehen", () => {
    expect(ohneFett("Für Künstler*innen und **Fans**.")).toBe("Für Künstler*innen und Fans.");
  });
});

describe("Anzeige und Klartext", () => {
  it("Eventseite: fettTeile zerlegt Paare", () => {
    expect(fettTeile("Mit **Jazz** im Hof")).toEqual([
      { text: "Mit ", fett: false },
      { text: "Jazz", fett: true },
      { text: " im Hof", fett: false },
    ]);
  });
  it("Teaser und Meta-Description ohne Sternchen", () => {
    expect(kurzBeschreibung("Ein Abend mit **Jazz** und **Wein**.")).toBe("Ein Abend mit Jazz und Wein.");
  });
  it("Social: beschreibung_kurz ohne Sternchen (Fassung 3, Befund 13)", () => {
    expect(socialKurz("Ein Abend mit **Jazz** und **Wein**.")).toBe("Ein Abend mit Jazz und Wein.");
  });
  it("JSON-LD: description ohne Sternchen", () => {
    const daten = eventJsonLd(ev({ id: "j1", beschreibung: "Ein Abend mit **Jazz** im Hof." }), "https://diesdas.events/event/musik/j", "https://diesdas.events");
    expect(daten.description).toBe("Ein Abend mit Jazz im Hof.");
  });
  it("Symbolbild: Stichwörter auch in fetten Wörtern", () => {
    const ohne = symbolMotiv({ titel: "Abend", beschreibung: "Ein Abend mit Flohmarkt.", datum: "2027-05-01", quelle_name: "x", kategorie: "food" });
    const mit = symbolMotiv({ titel: "Abend", beschreibung: "Ein Abend mit **Flohmarkt**.", datum: "2027-05-01", quelle_name: "x", kategorie: "food" });
    expect(mit).toBe(ohne);
  });
});

// ── Wächter (Plan E9, Fassung 2): jede Stelle, die `.beschreibung` liest, nutzt ohneFett/kurzBeschreibung/
// BeschreibungText oder steht in dieser Liste. Eine neue Stelle fällt so auf.
const WURZEL = join(__dirname, "..");
const ORDNER = ["app", "lib", "components"];

/** Erlaubte Rohtext-Stellen: [Datei, Teil der Zeile, Grund] */
const ERLAUBT: [string, string, string][] = [
  ["lib/daten.ts", "beschreibung: text(z.beschreibung)", "Laden der Events"],
  ["lib/orte.ts", "beschreibung: text(z.beschreibung)", "Laden der Orte"],
  ["lib/admin/meldungen.ts", "events.beschreibung ist seit", "Kommentar"],
  ["lib/admin/orte.ts", "extras.spielplatz.beschreibung", "Kommentar, Orte"],
  ["lib/clubs.ts", "o.beschreibung", "Ort, kein Event"],
  ["lib/magazin-json-ld.ts", "seite.beschreibung", "Magazinseite, kein Event"],
  ["lib/spielplaetze-json-ld.ts", "sp.beschreibung", "Spielplatz, ohne Fettschrift"],
  ["lib/spielplaetze.ts", "sp.beschreibung?.trim()", "Spielplatz, nur Prüfung"],
  ["lib/weihnachtsmaerkte.ts", "!!o.beschreibung", "Ort, nur Prüfung"],
  ["lib/ableitungen.ts", "!!e.beschreibung && sprachtreffer(ohneFett", "nur Prüfung"],
  ["lib/ableitungen.ts", "if (e.beschreibung && saetze(ohneFett", "nur Prüfung"],
  ["lib/magazin-auswahl.ts", "e.beschreibung ? ohneFett(e.beschreibung) : e.beschreibung", "null bleibt null"],
  ["app/admin/cockpit.tsx", "kennzahlen.beschreibung", "Kennzahl, kein Text"],
  ["app/admin/meldungen/liste.tsx", "defaultValue={m.beschreibung}", "Textfeld der Meldung"],
  ["app/admin/orte/[id]/bearbeiten.tsx", "{o.beschreibung}", "Ort im Admin"],
  ["app/admin/orte/[id]/bearbeiten.tsx", "o.beschreibung ?? \"\"", "Textfeld Ort"],
  ["app/api/event-melden/route.ts", "felder.beschreibung", "Prüfung der Meldung"],
  ["app/event/[kategorie]/[slug]/page.tsx", "{e.beschreibung && (", "nur Prüfung"],
  ["app/orte/[slug]/page.tsx", "stand.ort.beschreibung", "Ort"],
  ["app/orte/[slug]/page.tsx", "ort.beschreibung && (", "Ort, nur Prüfung"],
  ["app/guides/", "beschreibung", "Guides: Orte, eigene Texte"],
  ["app/page.tsx", "{e.beschreibung && <p", "Prüfung, Text über kurzBeschreibung"],
  ["app/wochenende/page.tsx", "{e.beschreibung && <p>", "Prüfung, Text über kurzBeschreibung"],
  ["app/entdecken/page.tsx", "{top.beschreibung && <p>", "Prüfung, Text über kurzBeschreibung"],
];

function dateien(ordner: string): string[] {
  const liste: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) liste.push(...dateien(pfad));
    else if (/\.tsx?$/.test(name)) liste.push(pfad);
  }
  return liste;
}

describe("Wächter: Rohtext von .beschreibung", () => {
  const fundstellen: { datei: string; zeile: string }[] = [];
  for (const o of ORDNER) {
    for (const pfad of dateien(join(WURZEL, o))) {
      const datei = relative(WURZEL, pfad).replaceAll("\\", "/");
      for (const zeile of readFileSync(pfad, "utf-8").split("\n")) {
        if (/\.beschreibung\b(?!_)/.test(zeile)) fundstellen.push({ datei, zeile: zeile.trim() });
      }
    }
  }

  it("jede Stelle nutzt ohneFett, kurzBeschreibung oder BeschreibungText – oder steht in der Liste", () => {
    const offen = fundstellen.filter(({ datei, zeile }) =>
      !/ohneFett\(|kurzBeschreibung\(|<BeschreibungText /.test(zeile) &&
      !ERLAUBT.some(([d, t]) => datei.startsWith(d) && zeile.includes(t)));
    expect(offen).toEqual([]);
  });

  it("die Liste hat keine veralteten Einträge", () => {
    const veraltet = ERLAUBT.filter(([d, t]) => !fundstellen.some(({ datei, zeile }) => datei.startsWith(d) && zeile.includes(t)));
    expect(veraltet).toEqual([]);
  });

  it("Eventseite zeigt Fettschrift, Meldungen entfernen sie", () => {
    const seite = readFileSync(join(WURZEL, "app/event/[kategorie]/[slug]/page.tsx"), "utf-8");
    expect(seite).toContain("<BeschreibungText text={e.beschreibung} fett />");
    const meldungen = readFileSync(join(WURZEL, "app/api/admin/meldungen/route.ts"), "utf-8");
    expect(meldungen).toContain("beschreibung: kuerzen(ohneFett(w.beschreibung))");
  });
});
