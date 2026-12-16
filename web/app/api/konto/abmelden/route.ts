// Abmelden (Plan 3.2, 5.6): { ueberall: boolean, push_token?: string }. „Dieses Gerät“ = scope local, „Überall“ = scope global.
// Push-Geräte (Plan App Abschnitt 3 Punkt 5, nur mit APP_PUSH): „Dieses Gerät“ betrifft die Zeile mit push_token (die App
// schickt es mit), „Überall“ jede Zeile des Kontos. Mit Wochenend-Tipps bleibt die Zeile ohne Konto, sonst wird sie gelöscht.
// Beide Cookies werden in jedem Fall gelöscht, auch wenn Supabase nicht antwortet.
import { authClientAnfrage } from "@/lib/konto/clients";
import { cookiesLoeschen } from "@/lib/konto/cookies";
import { kontoAntwort, kontoRoute } from "@/lib/konto/route";
import { tokenGueltig } from "@/lib/push-geraet";
import { geraeteAbmelden } from "@/lib/push-geraet-server";
import { APP_PUSH } from "@/lib/schalter";
import { dienstClient } from "@/lib/supabase-server";

export const POST = kontoRoute(
  { anmeldung: true, json: true, aendernd: true, resetErlaubt: true, ohneMindestalter: true },
  async (ctx) => {
    const scope = ctx.body.ueberall === true ? "global" : "local";
    if (APP_PUSH) {
      const dienst = dienstClient();
      const token = tokenGueltig(ctx.body.push_token) ? ctx.body.push_token : null;
      if (dienst && (scope === "global" || token)) await geraeteAbmelden(dienst, ctx.sitzung!.nutzerId, scope === "global" ? null : token);
    }
    const auth = authClientAnfrage();
    if (auth) {
      // admin.signOut(jwt, scope) meldet mit dem Token der Person selbst ab (kein Service-Key nötig)
      const { error } = await auth.auth.admin.signOut(ctx.sitzung!.access, scope);
      if (error) console.warn(`Abmelden: Supabase meldet ${error.code ?? error.status ?? "Fehler"}`);
    }
    ctx.ohneHinweis = true;
    ctx.setCookies.push(...cookiesLoeschen(ctx.lokal));
    return kontoAntwort(200, { ok: true });
  },
);
