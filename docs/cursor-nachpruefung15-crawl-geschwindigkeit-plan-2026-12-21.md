# Cursor-Nachprüfung Runde 17 – Plan Crawl-Geschwindigkeit (22.12.2026)

Vom Auftraggeber im Chat übergeben (Cursor hat Runde 17 geprüft, parallel zur eigenen Runde 18; der Bericht lag nicht
als Datei vor). Wortlaut der Befunde zusammengefasst; eingearbeitet in Runde 19, Anhang P des Plans.

- **AD1 · mittel · E4 `…MetaDaten`, Tabelle „Hauptdatensatz“, Pool-Regel:** Die Wurf-Regel gilt nur für die Seite und
  `eventMetaDaten`. Die übrigen Metadaten lesen denselben Hauptdatensatz und setzen daraus `noindex` oder Trefferzahlen:
  `/kategorie/[slug]` (Pool, `noindex: anzahl < MIN_EINTRAEGE`, `page.tsx` Z. 51–58, `quelle` ungeprüft),
  `/stadtteil/[slug]` (Z. 38–45), `/kategorie/[slug]/[unter]` (`unterkategorieIndexierbar` setzt bei Beispieldaten
  `noindex`, Beschreibung mit Beispielzahl), `/tag/[datum]` (Fernpool-Fehler → leere Liste → `fernOhneTermine`,
  Z. 14–21), Guide-Stadtteil (`hubOrte` verwirft `fehler`, `guide-stadtteile.ts` Z. 12–13), `/orte/[slug]`
  (`programm.fehler`/`listeFehler` → `noindex`, Z. 90–91). Wirft nur die Seite, kann ein gespeicherter Metadaten-Eintrag
  falsches `robots` oder eine falsche Beschreibung tragen. Vorschlag: dieselbe Wurf-Regel für jedes `…MetaDaten` der
  Gruppen 1–4.
- **AD2 · niedrig · E4 Test:** Slug-Tag-Prüfung auf die Gruppen 1–3 begrenzen (Gruppe 4 hat keinen Einzel-Datensatz).
- **AD3 · niedrig · Pool-Regel, Schritt 3:** Club-Detail lädt den Pool in `AehnlicheClubs` (`clubs/[slug]/page.tsx`
  Z. 70/91), `naechsteEvents` prüft nur `quelle === "beispiel"`, nicht `fehler`. Club in Prüfliste und Pool-Test,
  `naechsteEvents` über `poolLadbar`.
- **AD4 · niedrig · E5 K3:** `OrtProgramm` (`ort-programm.tsx` Z. 18) hängt `ort-<id>` auch an Club-, Restaurant- und
  Kneipen-Details; in K3 aufnehmen.
- **AD5 · niedrig · Schritt 2:** Punkt 4 in die Bestätigung von E2/E4 aufnehmen, Punkt 1 als Voraussetzung nennen.
- **AD6 · niedrig · E4 `/tag/[datum]`:** `Tagesplaner` rendert auch `/heute` und `/morgen`; der Wurf gehört in die
  umgestellte Route, `/heute`/`/morgen` behalten den weichen Pfad.
- **AD7 · niedrig · Abschnitt 3:** Nach Kategorie-Wechsel zeigt die neue Adresse bis zu 10 Minuten auf die alte
  (Proxy-Treffer); als Ausnahme nennen oder Merker leeren.

Weiter stimmig laut Cursor: Rahmen-Tabelle und AC1, K3 mit `eventOrtLink`, G2 in Ziel und Abnahme, E13, Proxy-Matcher,
`ensureStatic = 'navigation'`, sieben Admin-Routen plus Magazin, `stadtereignisse`, `ort-foto`; Slug ist im Admin nicht
änderbar. „Nach Einarbeitung von AD1 ist der Plan wieder ohne offenen Befund hoch oder mittel.“
