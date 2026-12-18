// Tests zu den Instagram-Handles im Admin (Plan docs/plan-orte-instagram-2026-12-16.md, 4.4): Handle-Regel wie in SQL
// (database/orte_instagram_2026-12-17.sql) und Python (scraper/orte/instagram_handles.py), Kandidaten lesen, Stammdaten-Feld.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InstagramZelle } from "@/app/admin/orte/instagram-zelle";
import { INSTAGRAM_RESERVIERT, instagramHandle, instagramKandidaten, instagramOffen, stammdatenPruefen } from "@/lib/admin/orte";

const SQL = readFileSync(fileURLToPath(new URL("../../database/orte_instagram_2026-12-17.sql", import.meta.url)), "utf8");

describe("instagramHandle", () => {
  it("nimmt Handle, @Handle und Profil-Links (auch _u/, m., Query) und schreibt klein", () => {
    expect(instagramHandle("zakk_duesseldorf")).toBe("zakk_duesseldorf");
    expect(instagramHandle(" @Boston.Club ")).toBe("boston.club");
    expect(instagramHandle("https://www.instagram.com/_u/Zakk_Duesseldorf/?hl=de")).toBe("zakk_duesseldorf");
    expect(instagramHandle("https://m.instagram.com/kulturhaus.sued")).toBe("kulturhaus.sued");
    expect(instagramHandle("instagram.com/ihkduesseldorf#x")).toBe("ihkduesseldorf");
    expect(instagramHandle("//instagram.com/savoytheaterduesseldorf/")).toBe("savoytheaterduesseldorf");
  });

  it("lehnt Beiträge, Weiterleitungen, Fremdes, eigenes Konto und falsche Zeichen ab", () => {
    for (const roh of [
      "https://www.instagram.com/p/ABC123/",
      "https://www.instagram.com/reel/x",
      "https://l.instagram.com/?u=https%3A%2F%2Fx.de",
      "https://example.com/zakk",
      "dies.das.duesseldorf",
      "@dies.das.duesseldorf",
      "zu-langer name",
      "a".repeat(31),
      "",
      "   ",
      null,
      42,
    ]) {
      expect(instagramHandle(roh), String(roh)).toBeNull();
    }
  });

  it("Liste RESERVIERT ist in SQL und TS gleich", () => {
    const m = /h = ANY \(ARRAY\[([^\]]+)\]\)/.exec(SQL);
    expect(m).not.toBeNull();
    const sql = [...m![1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    expect(sql).toEqual(INSTAGRAM_RESERVIERT);
  });

  it("SQL-Kontrollblock nutzt dieselben Beispiele wie dieser Test", () => {
    expect(SQL).toContain("instagram_handle_normal('https://www.instagram.com/_u/Zakk_Duesseldorf/?hl=de') = 'zakk_duesseldorf'");
    expect(instagramHandle("https://l.instagram.com/?u=x")).toBeNull();
  });
});

describe("instagramKandidaten", () => {
  it("liest gültige Einträge, entfernt Doppelte und Ungültige, höchstens 5", () => {
    const roh = [
      { handle: "OperAmRhein", bewertung: "sicher", name: "Deutsche Oper am Rhein", follower: 31000, name_passt: true, quelle: "https://operamrhein.de/", datum: "2026-12-17" },
      { handle: "operamrhein", bewertung: "sicher" },
      { handle: "p", bewertung: "sicher" },
      { handle: "ballettamrhein", bewertung: "quatsch", name_passt: false, follower: -3, quelle: "javascript:alert(1)", gruppe_orte: 4, gruppe_empfehlung: "übergeordnetes Konto" },
      "kaputt",
      ["a"],
      { handle: "a1" },
      { handle: "a2" },
      { handle: "a3" },
      { handle: "a4" },
    ];
    const k = instagramKandidaten(roh);
    expect(k.map((x) => x.handle)).toEqual(["operamrhein", "ballettamrhein", "a1", "a2", "a3"]);
    expect(k[0]).toMatchObject({ bewertung: "sicher", follower: 31000, name_passt: true, quelle: "https://operamrhein.de/", datum: "2026-12-17" });
    expect(k[1]).toMatchObject({ bewertung: "prüfen", follower: null, name_passt: false, quelle: null, gruppe_orte: 4, gruppe_empfehlung: "übergeordnetes Konto" });
    expect(instagramKandidaten(null)).toEqual([]);
    // Befunde 1 und 3 der Cursor-Prüfung: Website nur http(s)/ohne Schema, Gruppen-Empfehlung nur bekannte Werte
    const w = instagramKandidaten([
      { handle: "a", website: "javascript:alert(1)", gruppe_empfehlung: "irgendwas" },
      { handle: "b", website: "https://www.zakk.de/programm" },
      { handle: "c", website: "zakk.de" },
      { handle: "d", website: "data:text/html,x" },
    ]);
    expect(w.map((x) => x.website)).toEqual([null, "https://www.zakk.de/programm", "zakk.de", null]);
    expect(w[0].gruppe_empfehlung).toBeNull();
    expect(instagramKandidaten({ handle: "x" })).toEqual([]);
  });

  it("offen nur ohne gesetztes Handle", () => {
    expect(instagramOffen(null, [{ handle: "zakk_duesseldorf" }])).toBe(1);
    expect(instagramOffen("  ", [{ handle: "zakk_duesseldorf" }])).toBe(1);
    expect(instagramOffen("zakk_duesseldorf", [{ handle: "zakk_duesseldorf" }])).toBe(0);
    expect(instagramOffen(null, null)).toBe(0);
  });
});

describe("Stammdaten-Feld Instagram", () => {
  it("speichert nur das Handle, leer wird NULL, Ungültiges wird abgelehnt", () => {
    expect(stammdatenPruefen({ instagram: "https://www.instagram.com/Zakk_Duesseldorf/" }, "club")).toEqual({ ok: true, felder: { instagram: "zakk_duesseldorf" } });
    expect(stammdatenPruefen({ instagram: "@boston.club" }, "kneipe")).toEqual({ ok: true, felder: { instagram: "boston.club" } });
    expect(stammdatenPruefen({ instagram: "" }, "club")).toEqual({ ok: true, felder: { instagram: null } });
    expect(stammdatenPruefen({ instagram: "https://www.instagram.com/p/ABC/" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ instagram: "zakk düsseldorf" }, "club").ok).toBe(false);
  });
});

describe("Instagram-Spalte der Orte-Liste", () => {
  const k = (handle: string, bewertung: "sicher" | "prüfen", name_passt = true) =>
    instagramKandidaten([{ handle, bewertung, name_passt, follower: 1200, name: "Haus" }])[0];

  it("ohne gesetztes Handle steht der beste Vorschlag im Feld, alle Vorschläge mit Profil-Link", () => {
    const html = renderToStaticMarkup(<InstagramZelle id="1" instagram={null} kandidaten={[k("operamrhein", "sicher"), k("ballettamrhein", "prüfen", false)]} />);
    expect(html).toContain('value="operamrhein"');
    expect(html).toContain("Vorschlag · sicher");
    expect(html).toContain('href="https://www.instagram.com/ballettamrhein/"');
    expect(html).toContain("⚠");
    expect(html).toContain("kein Instagram (alle verwerfen)");
  });

  it("mit gesetztem Handle steht es im Feld, keine Vorschläge, Speichern erst nach Änderung", () => {
    const html = renderToStaticMarkup(<InstagramZelle id="1" instagram="zakk_duesseldorf" kandidaten={[]} />);
    expect(html).toContain('value="zakk_duesseldorf"');
    expect(html).toContain("gesetzt:");
    expect(html).not.toContain("alle verwerfen");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>✓<\/button>/);
  });

  it("leer ohne Vorschläge", () => {
    const html = renderToStaticMarkup(<InstagramZelle id="1" instagram={null} kandidaten={[]} />);
    expect(html).toContain('value=""');
    expect(html).toContain("noch nicht gesetzt");
  });
});
