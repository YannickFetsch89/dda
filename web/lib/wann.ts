// „Wann willst du hin?“ (Plan docs/plan-app-2026-11-25.md, A19): Der Herz-Knopf merkt sich ein mehrtägiges Event vor;
// das Fenster (components/push.tsx) öffnet erst, wenn der Server das Merken im Konto bestätigt hat
// (MERKEN_GESPEICHERT_EVENT mit gespeichert: "konto"), nicht bei „nur auf diesem Gerät“. Klein, ohne Abhängigkeiten.

export interface WannEvent {
  id: string;
  titel: string;
  datum: string;
  datumBis: string;
  /** Ende offen: datumBis ist vorläufig und wird nicht genannt (Plan Ausstellungen 4.8) */
  endeOffen?: boolean;
  geplant?: string | null;
}

/** Fenster-Ereignis: Fenster für ein Event öffnen (aus der Merkliste, „Tag ändern“) */
export const WANN_OEFFNEN_EVENT = "ddd-wann-oeffnen";

const vorgemerkt = new Map<string, WannEvent>();

/** Nach dem Merken vormerken – nur mehrtägige Events, die heute oder später noch laufen. */
export function wannVormerken(ev: WannEvent, heute: string): void {
  if (!(ev.datumBis > ev.datum) || ev.datumBis < heute) return;
  vorgemerkt.set(ev.id, ev);
  if (vorgemerkt.size > 20) vorgemerkt.delete(vorgemerkt.keys().next().value!);
}

/** Vormerkung abholen (nur einmal) */
export function wannVorgemerkt(id: string): WannEvent | null {
  const ev = vorgemerkt.get(id) ?? null;
  vorgemerkt.delete(id);
  return ev;
}
