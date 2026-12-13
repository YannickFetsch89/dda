// Admin Social: Filter nach Art und Status (Wunsch des Auftraggebers 10.12.2026)
import { describe, expect, it } from "vitest";
import { postSichtbar, SOCIAL_STATUS_TEXT, STATUS_GRUPPEN, statusGruppe, TYP_TEXT } from "@/lib/admin/social";

describe("Filter Art und Status", () => {
  const standard = new Set(STATUS_GRUPPEN.filter((g) => g.standard).map((g) => g.wert));
  const alleArten = new Set(Object.keys(TYP_TEXT));

  it("jeder bekannte Status gehört zu genau einer Gruppe", () => {
    for (const s of Object.keys(SOCIAL_STATUS_TEXT)) {
      expect(STATUS_GRUPPEN.filter((g) => g.status.includes(s))).toHaveLength(1);
    }
  });

  it("verworfen und verfallen sind beim Öffnen aus, „zu prüfen“ an", () => {
    expect(postSichtbar({ typ: "karussell", status: "verworfen" }, alleArten, standard)).toBe(false);
    expect(postSichtbar({ typ: "story", status: "verfallen" }, alleArten, standard)).toBe(false);
    expect(postSichtbar({ typ: "reel", status: "vorschlag" }, alleArten, standard)).toBe(true);
    expect(postSichtbar({ typ: "feed", status: "container_wartet" }, alleArten, standard)).toBe(true);
  });

  it("Art abgewählt blendet aus; unbekannter Status landet bei „Fehler / unklar“", () => {
    expect(postSichtbar({ typ: "story", status: "vorschlag" }, new Set(["feed"]), standard)).toBe(false);
    expect(statusGruppe("etwas_neues")).toBe("problem");
  });
});
