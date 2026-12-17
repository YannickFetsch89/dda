import { describe, expect, it } from "vitest";
import { kontoHinweisErlaubt, kontoHinweisFaellig, kontoHinweisZiel } from "@/lib/konto-hinweis";

const TAG = 24 * 60 * 60 * 1000;
const JETZT = Date.UTC(2026, 11, 15, 10);

describe("Konto-Hinweis fällig (E10)", () => {
  it("erstes Mal ohne Merker", () => expect(kontoHinweisFaellig(null, JETZT)).toBe(true));
  it("unlesbarer Merker zählt wie keiner", () => expect(kontoHinweisFaellig("quatsch", JETZT)).toBe(true));
  it("27 Tage danach noch nicht", () => expect(kontoHinweisFaellig(String(JETZT - 27 * TAG), JETZT)).toBe(false));
  it("ab 28 Tagen wieder", () => expect(kontoHinweisFaellig(String(JETZT - 28 * TAG), JETZT)).toBe(true));
  it("Merker in der Zukunft: nicht", () => expect(kontoHinweisFaellig(String(JETZT + TAG), JETZT)).toBe(false));
});

describe("Konto-Hinweis erlaubt (E10)", () => {
  it("App, Konten an, nicht angemeldet", () => expect(kontoHinweisErlaubt(true, true, undefined)).toBe(true));
  it("abgemeldet gemerkt (0)", () => expect(kontoHinweisErlaubt(true, true, "0")).toBe(true));
  it("angemeldet: nie", () => expect(kontoHinweisErlaubt(true, true, "1")).toBe(false));
  it("Browser: nie", () => expect(kontoHinweisErlaubt(false, true, undefined)).toBe(false));
  it("Konten aus: nie", () => expect(kontoHinweisErlaubt(true, false, undefined)).toBe(false));
});

describe("Konto-Hinweis Ziele", () => {
  it("Account erstellen öffnet „neu“ und kehrt zurück", () =>
    expect(kontoHinweisZiel(true, "/guides/clubs")).toBe("/konto/anmelden?neu=1&weiter=%2Fguides%2Fclubs"));
  it("Anmelden", () => expect(kontoHinweisZiel(false, "/")).toBe("/konto/anmelden?weiter=%2F"));
  it("Konto-Bereich führt zurück auf /konto, die Lösch-Anleitung nicht", () => {
    expect(kontoHinweisZiel(false, "/konto/einstellungen")).toBe("/konto/anmelden?weiter=%2Fkonto");
    expect(kontoHinweisZiel(false, "/konto")).toBe("/konto/anmelden?weiter=%2Fkonto");
    expect(kontoHinweisZiel(false, "/konto-loeschen")).toBe("/konto/anmelden?weiter=%2Fkonto-loeschen");
  });
  it("aus dem Kontobereich zurück aufs Konto", () => expect(kontoHinweisZiel(false, "/konto/anmelden")).toBe("/konto/anmelden?weiter=%2Fkonto"));
  it("fremde Adresse nie als Ziel", () => expect(kontoHinweisZiel(false, "//boese.de")).toBe("/konto/anmelden?weiter=%2Fkonto"));
});
