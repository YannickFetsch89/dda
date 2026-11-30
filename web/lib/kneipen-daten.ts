// Daten für den Kneipen-Hub. Regel seit 30.11.2026 (Auftraggeber): jeder Ort erscheint in genau EINEM Guide –
// Brauhäuser und Kneipen nur bei Kneipen & Bars (typ „kneipe“), Restaurants nur bei Restaurants & Cafés.
// Die alten Merker extras.auch_kneipe / auch_restaurant (Entscheidung E1, 07.11.2026) wirken nicht mehr.
import { orteLaden } from "./orte";
import type { DddOrt } from "./typen";

export async function kneipenLaden(): Promise<DddOrt[]> {
  return orteLaden(["kneipe"]);
}
