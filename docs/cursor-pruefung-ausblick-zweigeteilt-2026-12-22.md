# Cursor-Prüfung: Ausblick zweigeteilt (22.12.2026)

Grundlage: `docs/plan-ausblick-highlights-2026-12-18.md` Abschnitt 7b (U1–U8) und Abnahme, Mockup `docs/mockups/ausblick-zweigeteilt-2026-12-22.html` (Variante B „Dunkle Bühne“ plus Sprungleiste aus C), Anhang A9. Geprüft: lokaler Branch `claude/highlights`, Commit `0be3239`, `git diff 8f62ed9..claude/highlights`. Nichts geändert außer diesem Bericht. Nicht gepusht.

`HIGHLIGHTS_AKTIV` ist im Code an. Die Seite mit Highlights wurde am Produktionsbau (`next start`, lokaler Datenstand) auf Desktop 1920 px und Handy 390 px, hell und dunkel, angesehen. Schalter aus und „Highlights nicht ladbar“ sind am Code und an `web/tests/ausblick-filter.test.tsx` geprüft; der laufende Server ließ sich dafür nicht umschalten.

## Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npx vitest run` | 103 Dateien, 1295 Tests, grün |
| `npx tsc --noEmit` | grün |
| `npm run build` | grün, `/ausblick` vorgerendert |
| Seitengröße `/ausblick` | HTTP mit gzip **129.330 Byte** (129,3 kB), roh 1.352.333 Byte. Ziel ≤ 150 kB eingehalten. Die Planangabe 130,4 kB liegt in derselben Größenordnung; der kleine Abstand passt zum anderen Datenstand. |

`web/tests/ausblick-filter.test.tsx`: mit Schalter an zweigeteilt (Titel U7, Sprungleiste, `section` statt `details`, 12 Monate, Reihenfolge Sprung → Bühne → Listenüberschrift → Filter → Liste, Monate `h3`, jede Karte einmal). Ohne Schalter alter Titel, keine Sprungleiste, Monate `h2`. Sensibel-Menge `null`: kein Abschnitt, Liste bleibt. Der Fall prüft den sichtbaren Titel und die Metadaten nicht (Befund 1).

## Geprüft ohne Befund

- **U1, U5, U6:** Oben Sprungleiste und Highlights auf der Bühne, darunter „Alle großen Events, Monat für Monat“, dann der Kategorie-Filter, dann die Monatsliste. Der Filter sitzt nur über der Liste. Im Browser blendete `?kategorie=musik` 150 von 410 Karten ein; die 12 Highlight-Spalten und die Sprungleiste blieben. Die Liste steht einmal im HTML (410 `article` nur in `.ausblick-liste`).
- **U2, U3:** Highlights immer offen als `<section id="highlights">`, Überschrift „Highlight-Events in Düsseldorf“, persönlich weiter „Deine persönlichen Highlights“. Bühne über die volle Breite, Übersicht/Galerie und Monate mit Gold als Auswahl, goldener Strich am Übergang. Standard bleibt Übersicht; ein Wechsel auf Galerie stand nach dem Neuladen wieder in `localStorage` (`ddd-highlights-ansicht`). Konto-PATCH und `usePersoenlich` sind gegenüber `8f62ed9` unverändert. Anmeldung weiter mit `weiter=/ausblick%23highlights`.
- **U4:** Anker `#highlights` und `#alle-events` stehen im Server-HTML. Ohne Lageänderung reicht der Browser-Sprung. Beim Scrollen ist der Teil hervorgehoben, dessen Anfang die Bildmitte überschritten hat. `--hl-oben` setzt `ausblick-sprung.tsx` am Eltern-Element `.ab-seite`. Am Handy entsprach der Wert der Kategorie-Leiste (ausgeklappt 103 px, eingeklappt 45 px); ab 1200 px ist die Leiste nicht klebend, die Variable fehlt, es gilt `--kleben-oben` (72 px). ResizeObserver und `resize` werden abgemeldet, ebenso `scroll` und `resize` der Hervorhebung. Die aufgeklappte Kategorie-Leiste (`.is-offen`) wird wie zuvor nicht mitgemessen; sie liegt mit `z-index: 45` darüber.
- **U7 im gerenderten Normalfall:** `h1`, `<title>` und JSON-LD-Name waren „Ausblick & Highlights: Große Events in Düsseldorf bis Dezember 2027“. Canonical `/ausblick`. Brotkrume bleibt „Ausblick“.
- **U8 bei Schalter aus:** Test und Seitenaufbau ohne Bühne, ohne Sprungleiste, ohne Abschnittsüberschrift, Monate `h2`, alter Titel. Ist die Sensibel-Menge nicht lesbar, fehlen Bühne, Sprungleiste und Abschnittsüberschrift, und die `h1` nutzt den alten Titel. Der Seitentitel in den Metadaten tut das nicht (Befund 1).
- **Überschriften:** `h1` Seite, `h2` Highlights, `h3` Monate der Übersicht, `h2` Listenüberschrift, `h3` Monate der Liste. Ohne Highlights bleiben die Listenmonate `h2`. Die Kartentitel von `EventKarte` sind weiter `h3` wie auf den übrigen Seiten; unter den Monats-`h3` stehen sie damit auf derselben Ebene. Das folgt aus U6 und der gemeinsamen Karte, kein eigener Umbau.
- **Chip und Hash:** `HighlightsChip`, `chip--hl`, das Aufklappen per Hash und die Slots `vorne`/`zwischen` sind aus Seite, Filter, Highlights und CSS entfernt. Keine Restbezüge im Website-Code. `ABSCHNITT_ID` bleibt nur als `id="highlights"`.
- **Klebende Leisten:** Desktop nach dem Scrollen Kopf unten 73 px, Sprungleiste 72–124 px, Highlights-Leiste ab 124 px, Abstand 0, keine Überdeckung. Handy eingeklappt: Kategorie-Leiste 0–45, Sprungleiste 45–97, Highlights-Leiste ab 97. `#highlights` und `#alle-events` landeten auf Handy und Desktop unter den Leisten; die Überschrift war sichtbar. `scroll-margin-top` rechnet Kategorie-Leiste und Sprungleiste ein, `html` hält schon `--kleben-oben`.
- **Dunkelmodus und Kontrast auf Navy:** Bühne und klebende Highlights-Leiste `#141c31`, Sprungleiste auf dem Seitengrund. Gold `#c9a84c` auf Navy `#1b2540` 6,63:1, auf der dunklen Bühne 7,41:1; `--ddd-on-navy-muted` `#a0aec0` auf Navy 6,72:1; Navy auf Gold 6,63:1. Hinweistext, Links „Mit Konto“, gewählte Gold-Pillen und Monatsspalten waren hell und dunkel lesbar. Galerie-Reiter im Dunkelmodus heben sich vom Bühnengrund ab.

## Befunde

### 1. mittel · Plan 7b U7 und U8 · `web/app/ausblick/page.tsx` Z. 33–36 und Z. 43–47

U8 verlangt: Sind die Highlights nicht ladbar, ist die Seite wie vor den Highlights, einschließlich des alten Titels. U7 nennt Seitenüberschrift und Seitentitel. Die `h1` und der JSON-LD-Name folgen `!!highlights` (Z. 75–76). `generateMetadata` ruft `seitenTitel(letzter)` ohne zweites Argument auf; der Standard ist `HIGHLIGHTS_AKTIV` (Z. 33, Z. 47). Der Kommentar in Z. 32 sagt ausdrücklich „solange der Schalter an ist“.

Ist der Schalter an und `highlightsDaten` liefert `null` (Sensibel-Menge nicht lesbar) oder es gibt keine Einträge, zeigt die Seite den alten Aufbau und die alte `h1`, `<title>` und `og:title` aber weiter „Ausblick & Highlights: …“. Der Test „Sensibel-Menge nicht lesbar“ (`web/tests/ausblick-filter.test.tsx` Z. 132–139) prüft nur, dass `#highlights` fehlt. Bei leerer Liste setzt die Seite zusätzlich `noindex`; der Titel bleibt trotzdem der neue.

### 2. niedrig · `web/app/globals.css` Z. 111 und Z. 118–121 · Plan 7b U6

Die Grundregel setzt Monatsüberschriften als `h2` und `h3` auf 26 px. Ab 1200 px vergrößert die bestehende Regel nur `.sektionskopf h2` auf 34 px. Mit Highlights sind die Listenmonate `h3` und bleiben am Desktop bei 26 px; ohne Highlights (`h2`) und die neue Listenüberschrift stehen bei 34 px. Vor dem Umbau waren die Monate `h2` und damit 34 px. Gemessen am Desktop: Monats-`h3` 26 px, Listen-`h2` 34 px.

## Hinweise ohne neuen Befund

- `web/lib/schalter.ts` Z. 65 nennt noch den Chip „★ Highlights“. Am Verhalten ändert das nichts.
- Die Messung von `--hl-oben` räumt die Variable beim Unmount nicht ab. Das Eltern-Element `.ab-seite` verschwindet mit der Seite.
- Oberflächen-Abnahme mit absichtlich unlesbarer Sensibel-Menge und mit Schalter aus bleibt ein Lauf, der den Schalter bzw. die Datenquelle umstellt. Hier belegt der Test den Seitenkörper, nicht die Metadaten.

## Gesamturteil

Aufbau, Sprungleiste, Bühne, Filter, Anker, klebende Leisten, Dunkelmodus, Kontrast und Seitengröße entsprechen 7b. Offen ist der Seitentitel, wenn der Schalter an ist und die Highlights nicht erscheinen.

pushfähig: nein
