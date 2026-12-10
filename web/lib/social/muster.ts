// Social Stufe 2a: Musterfolien für die Layout-Vorschau im Admin (Plan docs/plan-social-stufe2a-2026-12-02.md, Schritt 2).
// Beispieltexte, keine Live-Daten; nur eigene Bilder aus /ort-bilder (Rechte beim Auftraggeber).
import type { FolienBild } from "./bildpruefung";
import type { Folie, Serie } from "./folien";

const eigen = (datei: string): FolienBild => ({ quelle: "eigen", original: `/ort-bilder/weihnachtsmaerkte/${datei}`, host: null, nennung: null, breite: 1200, hoehe: 900 });

export interface Muster {
  name: string;
  titel: string;
  serie: Serie;
  folie: Folie;
}

const stand = (event_id: string, datum: string, uhrzeit: string | null, ort: string) => ({ event_id, datum, uhrzeit, ort });

export const MUSTER: Muster[] = [
  {
    name: "l1-geheimtipp",
    titel: "L1 Hook-Vollbild · R1 Geheimtipp",
    serie: "geheimtipp",
    folie: {
      art: "event", layout: "vollbild", event_id: "m1", kicker: "Geheimtipp", kategorie: "food", titel: "Weihnachtsmarkt auf dem Areal Böhler",
      aufhaenger: "Weihnachtsmarkt zwischen alten Industriehallen?", datum: "2026-12-12", uhrzeit: "14:00", ort: "Areal Böhler, Heerdt",
      warum: null, gratis: false, preis: "ab 5 €", bild: eigen("areal-boehler.webp"),
    },
  },
  {
    name: "event-standard-geheimtipp",
    titel: "Event Standard (Ersatz-Layout R1)",
    serie: "geheimtipp",
    folie: {
      art: "event", layout: "standard", event_id: "m1", kicker: "Geheimtipp", kategorie: "food", titel: "Weihnachtsmarkt auf dem Areal Böhler",
      aufhaenger: "Weihnachtsmarkt zwischen alten Industriehallen?", datum: "2026-12-12", uhrzeit: "14:00", ort: "Areal Böhler, Heerdt",
      warum: "Lichter, Feuerkörbe und Bühnenprogramm zwischen den alten Hallen.", gratis: false, preis: "ab 5 €", bild: eigen("areal-boehler.webp"),
    },
  },
  {
    name: "event-klassisch",
    titel: "Event Standard · klassisch (wie Stufe 1)",
    serie: "klassisch",
    folie: {
      art: "event", event_id: "m2", kategorie: "familie", titel: "Weihnachtsmarkt Schloss Benrath", datum: "2026-12-12", uhrzeit: "11:00",
      ort: "Schloss Benrath", warum: "Weihnachtsmarkt vor der Kulisse von Schloss Benrath.", gratis: true, preis: null, bild: eigen("schloss-benrath.webp"),
    },
  },
  {
    name: "l2-collage",
    titel: "L2 Collage · R2 Gratis-Wochenende (3 Bilder)",
    serie: "gratis",
    folie: {
      art: "collage", pille: "0 € Eintritt", titel: "Gratis-Wochenende", unter: "8 Tipps ohne Eintritt · 11.–13.12.",
      bilder: [
        { ...stand("m2", "2026-12-12", "11:00", "Schloss Benrath"), bild: eigen("schloss-benrath.webp") },
        { ...stand("m3", "2026-12-11", "16:00", "Flingern"), bild: eigen("kiez-advent.webp") },
        { ...stand("m4", "2026-12-13", "12:00", "Gerresheim"), bild: eigen("gerresheim.webp") },
      ],
    },
  },
  {
    name: "l2-collage-zwei",
    titel: "L2 Collage mit 2 Bildern",
    serie: "gratis",
    folie: {
      art: "collage", pille: "0 € Eintritt", titel: "Gratis-Wochenende", unter: "4 Tipps ohne Eintritt · 11.–13.12.",
      bilder: [
        { ...stand("m2", "2026-12-12", "11:00", "Schloss Benrath"), bild: eigen("schloss-benrath.webp") },
        { ...stand("m4", "2026-12-13", "12:00", "Gerresheim"), bild: eigen("gerresheim.webp") },
      ],
    },
  },
  {
    name: "l3-lastminute",
    titel: "L3 Typo-Plakat · R3 Last Minute",
    serie: "lastminute",
    folie: { art: "plakat", pille: "Last Minute", zeilen: ["Heute", "Abend", "noch", "nichts", "vor?"], hell_ab: 2, unter: "4 Tipps, falls du heute noch raus willst." },
  },
  {
    name: "l3-heute",
    titel: "L3 Typo-Plakat · Story „Heute“ (Di, Do)",
    serie: "klassisch",
    folie: { art: "plakat", pille: "Heute", zeilen: ["Heute in", "Düsseldorf"], unter: "Dienstag, 15. Dezember" },
  },
  {
    name: "l4-liste",
    titel: "L4 Liste · R4 Unter 10 € (3 Punkte)",
    serie: "unter10",
    folie: {
      art: "liste", titel: "Unter 10 €", unter: "Drei Dinge fürs Wochenende, die kaum was kosten",
      punkte: [
        { ...stand("m5", "2026-12-11", "17:00", "Altstadt"), titel: "Märchen-Weihnachtsmarkt", preis: null, gratis: true, bild: eigen("maerchen-markt.webp") },
        { ...stand("m6", "2026-12-12", "15:00", "Carlstadt"), titel: "Advent am Konvent", preis: "5 €", gratis: false, bild: eigen("advent-am-konvent.webp") },
        { ...stand("m7", "2026-12-13", "12:00", "Benrath"), titel: "Benrather Weihnachtsdörfchen", preis: "8 €", gratis: false, bild: eigen("benrather-weihnachtsdoerfchen.webp") },
      ],
    },
  },
  {
    name: "l4-liste-fuenf",
    titel: "L4 Liste mit 5 Punkten",
    serie: "unter10",
    folie: {
      art: "liste", titel: "Unter 10 €", unter: "Fünf Tipps für kleines Geld",
      punkte: [
        { ...stand("m5", "2026-12-11", "17:00", "Altstadt"), titel: "Märchen-Weihnachtsmarkt", preis: null, gratis: true, bild: eigen("maerchen-markt.webp") },
        { ...stand("m6", "2026-12-12", "15:00", "Carlstadt"), titel: "Advent am Konvent", preis: "5 €", gratis: false, bild: eigen("advent-am-konvent.webp") },
        { ...stand("m7", "2026-12-13", "12:00", "Benrath"), titel: "Benrather Weihnachtsdörfchen", preis: "8 €", gratis: false, bild: eigen("benrather-weihnachtsdoerfchen.webp") },
        { ...stand("m8", "2026-12-12", "18:00", "Bilk"), titel: "Adventsmarkt an den Bilk Arcaden", preis: null, gratis: true, bild: eigen("bilk-arcaden.webp") },
        { ...stand("m9", "2026-12-13", "14:00", "Ratingen"), titel: "Ratinger Weihnachtsmarkt", preis: "2 €", gratis: false, bild: eigen("ratinger-weihnachtsmarkt.webp") },
      ],
    },
  },
  {
    name: "l5-zahl",
    titel: "L5 Zahl · R6 Wochenende in Zahlen",
    serie: "zahlen",
    folie: {
      art: "zahl", zahl: 247, unter: "Events in Düsseldorf von Fr bis So",
      balken: [{ kategorie: "musik", anzahl: 58 }, { kategorie: "kultur", anzahl: 44 }, { kategorie: "nightlife", anzahl: 37 }, { kategorie: "food", anzahl: 31 }, { kategorie: "familie", anzahl: 29 }],
      beispiele: [],
    },
  },
  {
    name: "l6-zeitleiste",
    titel: "L6 Zeitleiste · R5 Ein Abend in …",
    serie: "stadtteil",
    folie: {
      art: "zeitleiste", titel: "So wird dein Samstag rund", ort_name: "Pempelfort", kopf_event_id: "m10", bild: eigen("nordstrasse.webp"),
      schritte: [
        { ...stand("m10", "2026-12-12", "18:00", "Nordstraße"), text: "Bummeln über den Markt an der Nordstraße" },
        { ...stand("m11", "2026-12-12", "19:30", "Pempelfort"), text: "Lesung im Buchladen um die Ecke" },
        { ...stand("m12", "2026-12-12", "21:00", "Pempelfort"), text: "Konzert im Club am Ende der Straße" },
      ],
    },
  },
  {
    name: "papier",
    titel: "Papierschnitt-Titel (Monats-Tipps, Story Fr/Sa)",
    serie: "magazin",
    folie: { art: "papier", kicker: "Monats-Tipps", titel: "Dezember in Düsseldorf", unter: "12 Tipps für den Monat · Wischen →", hinweis: "Tippen für die Tipps →" },
  },
  {
    name: "titel-klassisch",
    titel: "Titel klassisch (Story „Heute“ Mo/Mi/So, Rückfall Do)",
    serie: "klassisch",
    folie: { art: "titel", kicker: "Dein Wochenende", titel: "Was am Wochenende los ist", unter: "11.–13. Dezember", hinweis: "Wischen →" },
  },
  {
    name: "titel-magazin",
    titel: "Titel Magazin (Wochenvorschau)",
    serie: "magazin",
    folie: { art: "titel", kicker: "Aus dem Magazin", titel: "Deine Woche in Düsseldorf", unter: "14.–20. Dezember", hinweis: "Wischen →" },
  },
  {
    name: "schluss-gratis",
    titel: "Schlussfolie in Serienfarbe",
    serie: "gratis",
    folie: { art: "schluss", zeile1: "Alle Tipps fürs Wochenende", zeile2: "Link in Bio" },
  },
];

export function musterNach(name: string): Muster | undefined {
  return MUSTER.find((m) => m.name === name);
}
