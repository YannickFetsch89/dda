// Bauen neben der laufenden Website (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md, E1/E7): Der Deploy baut
// abwechselnd nach web/.next-a und web/.next-b; website.sh setzt DDA_NEXT_ORDNER vor „next start“ auf den Ordner, aus
// dem die Website tatsächlich läuft (auch nach einem Ausweichen). Dieselbe Liste steht in next.config.ts – ein Test
// (tests/next-ordner.test.ts) hält beide gleich.

export const NEXT_ORDNER_ERLAUBT = [".next", ".next-a", ".next-b"] as const;
export type NextOrdner = (typeof NEXT_ORDNER_ERLAUBT)[number];

/** Aktiver Build-Ordner; fehlt die Variable oder steht etwas anderes darin → „.next“ (lokal wie bisher). */
export function aktiverNextOrdner(wert: string | undefined = process.env.DDA_NEXT_ORDNER): NextOrdner {
  return (NEXT_ORDNER_ERLAUBT as readonly string[]).includes(wert ?? "") ? (wert as NextOrdner) : ".next";
}
