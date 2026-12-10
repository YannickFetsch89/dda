// Social-Admin: Modellaufruf des KI-Befehlsfelds (Plan docs/plan-social-folienkorrektur-2026-12-10.md, Stufe B, 3.3/3.4).
// Nur auf dem Server: der Schlüssel ANTHROPIC_API_KEY steht in web/.env.local (deploy.yml) und verlässt den Server nie.
// Ein Aufruf je Befehl, strukturierte Ausgabe, Ausweich auf ein anderes Modell bei Ablehnung (wie pipeline/social.py).
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { BEFEHL_MAX_TOKENS, BEFEHL_MODELL, BEFEHL_SCHEMA, BEFEHL_SYSTEM } from "@/lib/admin/social-befehl";

export interface BefehlAntwort {
  roh: unknown;
  modell: string;
  tokensEin: number;
  tokensAus: number;
}

/** Schalter und Schlüssel: ohne beides bleibt das Befehlsfeld aus */
export function befehlBereit(): { ok: true } | { ok: false; grund: string } {
  if ((process.env.SOCIAL_BEFEHL_AKTIV ?? "").trim() !== "1") return { ok: false, grund: "Das Befehlsfeld ist ausgeschaltet (SOCIAL_BEFEHL_AKTIV)." };
  if (!(process.env.ANTHROPIC_API_KEY ?? "").trim()) return { ok: false, grund: "Auf dem Server fehlt der Anthropic-Schlüssel." };
  return { ok: true };
}

export async function befehlAufrufen(beschreibung: string, befehl: string): Promise<BefehlAntwort> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 30_000, maxRetries: 1 });
  const antwort = await client.beta.messages.create({
    model: BEFEHL_MODELL,
    max_tokens: BEFEHL_MAX_TOKENS,
    system: BEFEHL_SYSTEM,
    output_config: { effort: "low", format: { type: "json_schema", schema: BEFEHL_SCHEMA as unknown as Record<string, unknown> } },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content: `<post>\n${beschreibung}\n</post>\n\nBefehl der Redaktion: ${befehl}` }],
  });
  if (antwort.stop_reason === "refusal") throw new Error("Das Modell hat den Befehl abgelehnt.");
  if (antwort.stop_reason === "max_tokens") throw new Error("Antwort des Modells abgeschnitten.");
  const text = antwort.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")?.text;
  if (!text) throw new Error("Leere Antwort des Modells.");
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    throw new Error("Antwort des Modells ist kein gültiges JSON.");
  }
  return { roh, modell: antwort.model, tokensEin: antwort.usage.input_tokens, tokensAus: antwort.usage.output_tokens };
}

/** Fehler des Pakets in eine deutsche Meldung (typisierte Klassen, keine Textvergleiche) */
export function befehlFehlerText(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "Anthropic-Schlüssel ungültig.";
  if (e instanceof Anthropic.RateLimitError) return "Anthropic meldet zu viele Anfragen – bitte gleich noch einmal.";
  if (e instanceof Anthropic.APIConnectionTimeoutError) return "Zeitüberschreitung beim Modell – bitte noch einmal.";
  if (e instanceof Anthropic.APIConnectionError) return "Modell nicht erreichbar.";
  if (e instanceof Anthropic.APIError) return `Fehler beim Modell (${e.status ?? "?"}).`;
  return e instanceof Error ? e.message : String(e);
}
