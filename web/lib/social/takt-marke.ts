// Social-Takt: Markierung „Takt läuft“ für den Neustart nach einem Deploy (Fehlersuche 10.12.2026: ein Deploy hat die
// Website neu gestartet, während der Takt ein Karussell postete – Instagram war raus, Facebook nicht mehr).
// Der Takt legt die Datei logs/social-takt.lauf an und löscht sie am Ende; web/deploy/website.sh wartet beim
// „neustart“, solange sie existiert (höchstens 120 s, ältere Dateien gelten als liegengeblieben).
import "server-only";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Gleicher Ort wie LOGDIR in web/deploy/website.sh (dda/logs neben dda/web) */
export function taktMarkePfad(basis = process.cwd()): string {
  return path.join(basis, "..", "logs", "social-takt.lauf");
}

/** Markierung setzen; Fehler (z. B. lokal ohne logs-Ordner) halten den Takt nie auf */
export async function taktMarkeSetzen(pfad = taktMarkePfad()): Promise<void> {
  try {
    await mkdir(path.dirname(pfad), { recursive: true });
    await writeFile(pfad, `${new Date().toISOString()} pid=${process.pid}\n`);
  } catch (e) {
    console.warn(`Social-Takt: Markierung nicht gesetzt: ${e instanceof Error ? e.message : e}`);
  }
}

export async function taktMarkeEntfernen(pfad = taktMarkePfad()): Promise<void> {
  try {
    await rm(pfad, { force: true });
  } catch (e) {
    console.warn(`Social-Takt: Markierung nicht entfernt: ${e instanceof Error ? e.message : e}`);
  }
}
