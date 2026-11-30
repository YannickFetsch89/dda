// Social-Posts: Graph-API-Client (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E13) – aufgezeichnete Antworten, kein Netz
import { describe, expect, it } from "vitest";
import { GRAPH, MetaClient, MetaFehler } from "@/lib/social/meta";

function client(antworten: Record<string, unknown>[], aufrufe: { url: string; init: RequestInit }[]) {
  let i = 0;
  return new MetaClient({
    systemToken: "SYSTEM",
    pageId: "PAGE",
    igId: "IG",
    abruf: async (url, init) => {
      aufrufe.push({ url, init });
      const a = antworten[i++] ?? {};
      return new Response(JSON.stringify(a), { status: "error" in a ? 400 : 200 });
    },
  });
}

describe("MetaClient", () => {
  it("holt den Seiten-Token mit dem Systembenutzer-Token und nutzt ihn für Instagram (E13)", async () => {
    const aufrufe: { url: string; init: RequestInit }[] = [];
    const m = client([{ access_token: "SEITE" }, { id: "c1" }], aufrufe);
    expect(await m.igBild("https://x/1.jpg", "Hallo")).toBe("c1");
    expect(aufrufe[0].url).toBe(`${GRAPH}/PAGE?fields=access_token`);
    expect((aufrufe[0].init.headers as Record<string, string>).Authorization).toBe("Bearer SYSTEM");
    expect(aufrufe[1].url).toBe(`${GRAPH}/IG/media`);
    expect((aufrufe[1].init.headers as Record<string, string>).Authorization).toBe("Bearer SEITE");
    // Token nie in einer URL
    expect(aufrufe.every((a) => !a.url.includes("SYSTEM") && !a.url.includes("SEITE"))).toBe(true);
    expect(String(aufrufe[1].init.body)).toContain("caption=Hallo");
  });

  it("Seiten-Token wird eine Stunde wiederverwendet", async () => {
    const aufrufe: { url: string; init: RequestInit }[] = [];
    const m = client([{ access_token: "SEITE" }, { id: "a" }, { id: "b" }], aufrufe);
    await m.igStory("https://x/1.jpg");
    await m.igStory("https://x/2.jpg");
    expect(aufrufe.filter((a) => a.url.includes("fields=access_token"))).toHaveLength(1);
  });

  it("Fehler werden eingeordnet: 190 Token, Limits wiederholbar, kein JPEG endgültig", async () => {
    const fall = async (error: Record<string, unknown>) => {
      const m = client([{ access_token: "S" }, { error }], []);
      try {
        await m.igVeroeffentlichen("c1");
      } catch (e) {
        return e as MetaFehler;
      }
      throw new Error("kein Fehler");
    };
    expect((await fall({ code: 190, message: "x" })).token).toBe(true);
    for (const code of [4, 17, 32, 613, 80001]) expect((await fall({ code, message: "x" })).wiederholbar).toBe(true);
    expect((await fall({ code: 9004, error_subcode: 2207052, message: "x" })).wiederholbar).toBe(true);
    expect((await fall({ code: 36001, error_subcode: 2207005, message: "x" })).wiederholbar).toBe(false);
  });

  it("Netzfehler = ohne Antwort", async () => {
    const m = new MetaClient({ systemToken: "S", pageId: "P", igId: "I", abruf: async () => { throw new TypeError("fetch failed"); } });
    await expect(m.token()).rejects.toMatchObject({ ohneAntwort: true });
  });

  it("Facebook-Reel: Upload geht an die upload_url aus start (Cursor-Prüfung 6, Befund 6)", async () => {
    const aufrufe: { url: string; init: RequestInit }[] = [];
    const m = client([{ access_token: "S" }, { video_id: "v9", upload_url: "https://rupload.facebook.com/video-upload/v27.0/v9" }, { success: true }], aufrufe);
    const s = await m.fbReelStart();
    await m.fbReelUpload(s.uploadUrl, "https://x/v.mp4");
    expect(aufrufe[2].url).toBe("https://rupload.facebook.com/video-upload/v27.0/v9");
    expect((aufrufe[2].init.headers as Record<string, string>).file_url).toBe("https://x/v.mp4");
  });

  it("Karussell auf Facebook: Fotos als attached_media", async () => {
    const aufrufe: { url: string; init: RequestInit }[] = [];
    const m = client([{ access_token: "S" }, { id: "post1" }], aufrufe);
    await m.fbBeitrag("Text", ["f1", "f2"]);
    const body = new URLSearchParams(String(aufrufe[1].init.body));
    expect(body.get("attached_media[1]")).toBe(JSON.stringify({ media_fbid: "f2" }));
  });
});
