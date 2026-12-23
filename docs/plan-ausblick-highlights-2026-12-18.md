# Plan: Highlights im Ausblick

Stand 19.12.2026 · Status: **live mit Schalter an (19.12.), Abnahme durch den Auftraggeber auf der Live-Seite; Schritt 5b offen**; Bauplan baubereit laut Cursor (A7), Befunde 1–39 eingearbeitet, Bau freigegeben 18.12. („Ja, bauen“) · Design-Referenz: `docs/mockups/ausblick-highlights-2026-12-18.html` (verbindlich für Aufbau, Texte und Abläufe; Farben und Schriften aus `web/app/globals.css`; der Abschnitt ist dort wie im Produkt eingeklappt, der Chip oder `#highlights` klappt ihn auf – Cursor 20)
Abhängigkeit: `docs/plan-kalender-export-2026-12-18.md` (Bausteine für die `.ics`-Datei, Route mit ID-Liste)
Recherche-Entwürfe: `docs/highlights/jahreskalender-entwurf-2026-12-18.csv`, `docs/highlights/kapazitaet-entwurf-2026-12-18.csv`

## 1. Anlass

Der Ausblick (`/ausblick`) zeigt große Events ab Tag 61, sortiert nach Monat. Er wirkt unvollständig, weil er erst
im übernächsten Monat beginnt, und er hebt nichts hervor. Die großen Stadtereignisse fehlen ganz: Rheinkirmes,
Japan-Tag, CSD und Karneval tauchen nicht auf, weil die Quellen sie Monate vorher noch nicht führen (Stichprobe
18.12.2026).

Heute ist der Ausblick schon stark gefiltert (`web/lib/ausblick.ts`, `istAusblickEvent`). Aufgenommen werden nur
Events, die alle diese Bedingungen erfüllen:
- Quelle mit Rang 1–2 (das Haus selbst oder ein Ticketverkauf)
- Ort mit eigener Ortsseite
- Grundstufe 3 (Zugpferd-Haus, Zugpferd-Titel oder Heimspiel)
- kein Stammformat
- gleiche Titel am gleichen Ort sind gebündelt

Beispiel März: ~1.000 Events in der Datenbank, 76 Einträge im Ausblick.

## 2. Ziel

1. Der Ausblick beginnt im **aktuellen Monat**.
2. Neuer Filter **„★ Highlights“** und direkt unter den Filtern ein auffälliger Abschnitt, **standardmäßig
   eingeklappt**.
3. Je Monat zeigt der Abschnitt höchstens **12 Highlights**. Für eingeloggte Nutzer mit Einwilligung sind davon
   8 persönlich und 4 Stadt-Highlights. Gibt es weniger als 8 persönliche Treffer, wird mit Stadt-Highlights auf 12
   aufgefüllt.
4. Ein **Jahreskalender der Stadtereignisse** (Japan-Tag, Rheinkirmes, Karneval, Festivals, Weihnachtsmärkte …)
   erscheint als eigenes Band je Monat.

## 3. Entscheidungen

Mit E und Auftraggeber markierte Punkte sind am 18.12.2026 entschieden. Mit E und Vorschlag markierte Punkte
schlage ich vor, sie werden mit der Freigabe verbindlich.

| Nr. | Thema | Entscheidung |
|---|---|---|
| E1 | Filter und Abschnitt (Auftraggeber) | Der Filter-Chip „★ Highlights“ steht als erster in der Filterreihe. Er klappt den Abschnitt auf und springt hin. Es gibt **eine** Sache, nicht zwei. |
| E2 | Zeitraum (Auftraggeber) | Highlights **und** die normale Ausblick-Liste beginnen im aktuellen Monat (ab heute). Gezeigt werden 12 Monate. |
| E3 | Mischung (Auftraggeber) | Je Monat 8 persönliche und 4 Stadt-Highlights. Fehlen persönliche Treffer, wird mit Stadt-Highlights auf 12 aufgefüllt. Hat ein Monat insgesamt weniger als 12 Kandidaten, werden weniger gezeigt. |
| E4 | Darstellung (Auftraggeber) | Zwei Ansichten zum Umschalten: **B „Übersicht“** (Monate als Spalten, Standard) und **A „Galerie“** (Monatsreiter, bis zu 12 große Bilder). Namen „Übersicht“ und „Galerie“ vom Auftraggeber bestätigt (18.12.), Symbole im Website-Stil (Material Symbols `view_week` und `grid_view`). Die zuletzt gewählte Ansicht wird gespeichert (E15). Variante C entfällt. |
| E5 | Texte (Auftraggeber) | Eingeloggt: „Deine persönlichen Highlights“, darunter „Große Events der kommenden Monate in Düsseldorf“. Nicht eingeloggt oder ohne Einwilligung: „Highlights in Düsseldorf“, darunter „Große Events der kommenden Monate“. Keine Vorschaubilder im Kopf. |
| E6 | Ohne Login (Auftraggeber + Vorschlag) | Ohne Login gibt es keine Gründe und keine Kennzeichnung „passt zu dir“. Statt der Legende steht dort „Die größten Events jedes Monats. **Mit Konto** siehst du Highlights passend zu deinen Interessen.“ Der Hinweis erscheint nur bei `KONTEN_AKTIV`. Eingeloggt ohne Einwilligung zur Personalisierung: Inhalt wie ohne Login, aber der Hinweis verweist auf die Interessen-Einstellungen. |
| E7 | Highlight-Wert (Vorschlag) | Punkte je Event aus mehreren Signalen (Abschnitt 4). Kein einzelnes Signal entscheidet allein. |
| E8 | Vielfalt (Auftraggeber) | Je Monat höchstens **4** Highlights aus demselben Haus, höchstens **6** aus derselben Kategorie und höchstens 1 Heimspiel je Verein. Gleicher Titel am gleichen Ort erscheint nur einmal (Bündelung wie heute). **Die Grenzen gelten auch für Redaktion „ja“ (E9):** Gibt es in einem Monat mehr „ja“ aus einem Haus oder einer Kategorie als erlaubt, kommen die ersten nach Highlight-Wert und dann Beliebtheit hinein, die übrigen nicht (Cursor 25). |
| E9 | Redaktion (Vorschlag) | Neues Feld `events.ausblick_highlight` (`NULL` / `'ja'` / `'nein'`, CHECK), im Admin „Ausblick-Highlight“ – bewusst nicht `highlight`, weil es `highlight_der_woche` und das Empfehlungs-Flag „Highlight“ (`web/lib/admin/empfehlungen.ts`) sowie das Freitextfeld `orte.highlight` schon gibt (Cursor 21). „ja“ ist immer dabei – innerhalb der Vielfaltsgrenzen aus E8, die auch für „ja“ gelten – und steht vor den anderen, zählt aber in die 12. „nein“ ist nie dabei. Pflege im Admin unter Events → Bearbeiten. |
| E10 | Ortsgrößen (Auftraggeber + Vorschlag) | Neue Spalten `orte.kapazitaet` (Zahl, ungefähr), `kapazitaet_klasse` (S/M/L/XL) und `kapazitaet_quelle` (belegt/geschätzt + URL). Startbestand aus der Recherche (241 Orte, 43 belegt), danach eine zweite, unabhängige Prüfung durch einen Agenten (`docs/highlights/kapazitaet-pruefung-2026-12-18.csv`). Der Auftraggeber sieht das Ergebnis vor der Freigabe durch, kontrolliert und ergänzt Fehlendes. Neue Spielstätten bekommen eine KI-Schätzung (Claude, „geschätzt“), korrigierbar im Admin unter Orte. Kinos und Museen bekommen keine Klasse, weil ihre Zahl keine Saalgröße ist. **Clubs** (`typ = club`, z. B. Stahlwerk, zakk, Kulturschlachthof, Ratinger Hof, Salon des Amateurs) und Kneipen mit Bühne (Pitcher) fehlen in der ersten Recherche, weil sie nur `typ = spielstaette` umfasste – sie werden in Schritt 1 nachgeholt. |
| E11 | Bekanntheit per KI (Vorschlag) | Neue Spalte `events.bekanntheit` (1–5): „Wie bekannt ist dieser Künstler oder dieses Event überregional?“ Gefragt wird in der bestehenden Kategorisierung (`pipeline/categorizer.py`, Haiku), nur für Ausblick-Kandidaten, je Event einmal. Weil `istAusblickEvent` (Grundstufe, Zugpferde, Stammformate) nur in TypeScript existiert, fragt Python mit einer **bewusst weiteren Näherung** (Cursor 19, Variante c): Tag 0–365, `ort_id` an einem Ort vom Typ `spielstaette` oder `club`, `bild_url` gesetzt und nicht `/fallback/`, nicht abgesagt, nicht abgelehnt. Am 18.12. sind das 2.162 Events statt der rund 500 echten Kandidaten; der Wert wird nur bei echten Kandidaten benutzt, die Näherung kostet also nur etwas mehr KI, verpasst aber keinen. Einmaliger Nachlauf für den Bestand. Kosten (Cursor 28): **Laufend** ist es ein zusätzliches Feld in der ohnehin laufenden Kategorisierung neuer Events, wenige Dutzend je Lauf – Cent-Beträge im Monat. **Der einmalige Nachlauf** für rund 2.200 Events der Näherung sind eigene Haiku-Aufrufe (je etwa 300 Eingabe-Token) – geschätzt unter 1 $. Ein Teil davon (z. B. Club-Abende ohne Zugpferd) nützt dem Ausblick nie; das ist der bewusste Preis der Näherung; Deckel über den bestehenden KI-Monatsdeckel der Kategorisierung (Cursor 12). Notaus `HIGHLIGHT_KI_AUS`: keine neuen Werte, die Highlights laufen ohne dieses Signal weiter. |
| E12 | Stadtereignisse (Auftraggeber + Vorschlag) | Neue Tabelle `stadtereignisse`. Pflege im Admin, Startbestand aus der Recherche. Ein Termin geht nur live, wenn eine Quelle ihn belegt, sonst steht „Termin folgt“ mit Monat. Die Einträge stehen als Band über den 12 Highlights und zählen nicht mit. Im Dezember verlinkt das Band auf den Weihnachtsmarkt-Guide (`link_intern`). Gibt es später ein passendes echtes Event (gleicher Name im Zeitraum), verlinkt das Band darauf. |
| E13 | Personalisierung (Vorschlag + Auftraggeber) | Gleiche **Datenquellen** wie „Für dich“ (`web/lib/fuer-dich.ts`), aber eigene Gewichte (Abschnitt 4): Interessen (Kategorien, Unterkategorien, Stadtteile, Merkmale) und Merkliste – Lieblingshäuser gibt es in den Interessen nicht (`orte` dort sind Guide-Bereiche wie Clubs oder Spielplätze); ein Haus zählt nur über die Merkliste (Cursor 18), nur mit Einwilligung (`profiles.personalisierung`). **Ähnliche gemerkte Events** zählen als eigenes Signal (Auftraggeber 18.12.): gemerkte Events in Zukunft **und Vergangenheit** (vergangene Events bleiben in der Datenbank, siehe „Erlebt“) zeigen, was passt. Ähnlich heißt: gleiche Reihe oder gleicher Künstler/Titelkern, gleiches Haus, gleiche Unterkategorie (Gewichte in Abschnitt 4). Sensible Events sind weder Eingabe noch Vorschlag. Jede persönliche Karte nennt einen Grund („Weil du Konzerte magst“, „Du hast Fortuna gemerkt“). |
| E14 | Technik (Vorschlag) | Die Seite bleibt für alle gleich und schnell: Die allgemeinen Highlights rendert der Server. Den persönlichen Teil holt der Browser nach, über eine neue Route `GET /api/konto/highlights` (ohne Cache, nur eingeloggt). So bleiben Canonical, Sitemap und Indexierung unverändert. |
| E15 | Ansicht merken (Auftraggeber) | Die gewählte Ansicht steht in `localStorage` (`ddd-highlights-ansicht`) und bei Nutzern mit Konto zusätzlich in einer **eigenen Spalte** `profiles.highlights_ansicht` (`'uebersicht'` oder `'galerie'`, leer = Standard), damit sie auf allen Geräten gleich ist; beim Anmelden gewinnt der Wert aus dem Konto. Standard ist B. Nicht in `profiles.praeferenzen`: `vorliebenPruefen` (`web/lib/konto/vorlieben.ts`) baut das Objekt nur aus den Interessen-Listen (`version: 1`) und würde das Feld beim nächsten Speichern der Interessen löschen (Cursor 2). Lesen mit `GET`, schreiben mit `PATCH /api/konto/highlights` (E14; nur die eigene Zeile, nur die zwei Werte). Datenschutzerklärung §7 nennt den neuen localStorage-Schlüssel, der Konto-Abschnitt die gespeicherte Ansicht (Cursor 10). |
| E16 | Schalter (Vorschlag) | `HIGHLIGHTS_AKTIV` in `web/lib/schalter.ts`. Ist er aus, bleibt der Ausblick wie heute, nur mit Beginn im aktuellen Monat (E2). |
| E17 | Startseite (Auftraggeber) | Die Ausblick-Box der Startseite (6 Einträge, `ausblickBox`) kommt künftig aus den Stadt-Highlights, verteilt über die Monate wie heute. |
| E18 | Nur mit eigenem Bild (Auftraggeber) | Events ohne eigenes Bild (kein `bild_url` oder nur Symbolbild aus `web/public/fallback/`) erscheinen **nirgends im Ausblick**: weder in den Highlights noch in der Liste, auch nicht in der Startseiten-Box. Die Regel gehört in `istAusblickEvent` – damit ändert sich auch die Teil-Sitemap `ausblick` (Plan Sitemap-Indexierung E4); die Events bleiben über Entdecken, Ortsseiten und ihre eigene Seite erreichbar. Folge für die Sitemap: Ein solches Event fällt nach der bestehenden Zuordnung (`eventsZuordnen` in `web/lib/sitemap-gruppen.ts`) in die Gruppe `events`, wenn es im Nahbereich (Tag 0–60) liegt; liegt es weiter weg, steht es bis dahin in keiner Teil-Sitemap – das ist gewollt. Erkennung: `bild_url` ist gesetzt und zeigt nicht auf `/fallback/` (das Symbolbild ist nur ein Anzeige-Ersatz und steht praktisch nie in `bild_url`). Kaputte Bilder (Bild-Proxy 404) speichert heute niemand; der Start kommt ohne sie aus, nachgezogen wird erst, wenn Proxy-Fehler einmal gespeichert werden (Cursor 9). |
| E19 | Kalender-Export mit Auswahl (Auftraggeber) | Kein Abo (verworfen). „In meinen Kalender“ öffnet unter der Leiste eine Auswahl mit **„Alle Events markieren“** und **„Eigene Auswahl erstellen“** (dazu „Abbrechen“). Im Auswahlmodus öffnen Kacheln nicht ihr Event; ein Tipp legt ein halbtransparentes grünes Overlay „Für Kalender-Export markiert“ darüber, ein zweiter Tipp nimmt es wieder weg. Nach „Eigene Auswahl erstellen“ heißt der Knopf sofort **„Erstelle deine Auswahl“** (zurückhaltend gefärbt), und alle nicht markierten Kacheln bekommen einen leichten Graufilter mit „Wird nicht exportiert“ – so ist sichtbar, dass der Auswahlmodus läuft. Sobald ein Event markiert ist, heißt der Knopf **„Auswahl exportieren (n)“** (wird die letzte Markierung entfernt, wieder „Erstelle deine Auswahl“); exportiert werden nur die markierten Events als eine `.ics`-Datei (Bausteine aus `docs/plan-kalender-export-2026-12-18.md`). „Alle Events markieren“ markiert alle Events der aktuellen Ansicht (Übersicht: alle Monate; Galerie: der gezeigte Monat); danach lässt sich einzeln abwählen. Stadtereignisse mit „Termin folgt“ sind nicht exportierbar. |
| E20 | Klebende Leiste (Auftraggeber) | Am Handy (und am Desktop) klebt unter dem Website-Kopf eine Leiste: in der Galerie mit Ansichtsumschalter und „In meinen Kalender“, in der Übersicht zusätzlich mit der Monatsnavigation (Tipp springt zur Monatsspalte, der sichtbare Monat ist hervorgehoben). Die offene Export-Auswahl klebt mit. Der Abschnitt darf dafür kein `overflow: hidden` haben (`overflow: clip`). Die Leiste klebt nicht an der Fensterkante wie im Mockup (`top: 0`), sondern **unter dem klebenden Website-Kopf**: `top: var(--kleben-oben)` (enthält schon `--app-oben` der App-Hülle); am Handy zusätzlich unter der Kategorie-Leiste, solange diese klebt (`.katleiste`, mobil `sticky`, `z-index: 30`; Verhalten `LeisteVerhalten` in `web/components/client.tsx`). Dafür eine **eigene** CSS-Variable für die Höhe der Kategorie-Leiste, gemessen am Handy mit kompakter und offener Leiste und in der App – nach dem Muster der Guide-Filterleiste, aber nicht deren Variable `--fb-leiste-h`. Monatssprünge berücksichtigen die Höhe beider Leisten (Cursor 6, 16). |
| E21 | Nach dem Export merken (Auftraggeber) | Nach dem Download fragt ein Dialog: „Im Kalender – auch merken?“ mit „Ja, merken“ (Standard-Fokus) und „Nein, danke“. Text je nach Anzahl („Soll er …“ / „Sollen sie …“ / „Sollen die 3 noch nicht gemerkten …“); schon gemerkte Events werden übersprungen. „Ja“ nutzt den bestehenden Merk-Weg (`web/lib/konto/merk-logik.ts`, `merk-store.ts`): mit Konto in die Konto-Merkliste (Regeln für sensible Events, Mindestalter und 500er-Grenze gelten unverändert; abgewiesene Events werden im Hinweis genannt), ohne Konto in die Geräte-Merkliste. Danach ein kurzer Hinweis („3 Events in deiner Merkliste“). Abbrechen per Esc oder Tipp daneben = „Nein“. |
| E22 | Sonderflächen und Freiflächen (Auftraggeber 18.12.) | Recherche 18.12. (`docs/highlights/sonderflaechen-recherche-2026-12-18.csv`, 32 Flächen): Großevents auf Freiflächen (Rheinwiesen, Rheinufer, Burgplatz, Kö, Zugwege) haben bei uns **keinen Ort** (`ort_id` leer) und können deshalb nie in den Ausblick. Drei Wege: **(a) fehlende feste Orte anlegen** (`typ = spielstaette`, mit Größe): Rheinterrasse (Joseph-Beuys-Ufer 33, bis 3.000, XL; 11 Events von D.LIVE stehen heute ohne Ort), Paul-Janes-Stadion (Flinger Broich 87, 7.200, XL), Open Air Park auf dem Messeparkplatz P1 (bis 80.000, XL). Ausblick-Kandidaten werden alle drei über E23 (Klasse XL), nicht über `ZUGPFERD_ORTE` (Cursor 31). Der Open Air Park kommt zusätzlich in `ZUGPFERD_ORTE`, weil dort nur Großkonzerte stattfinden – mit den Schreibweisen `open air park` und `messeparkplatz p1` (`istZugpferdOrt` prüft den Text `e.ort`, nicht den Orte-Namen). Weil die Ortszuordnung bei `typ = spielstaette` den Namen nicht liest, bekommt jeder neue Ort seine Schreibweisen in `extras.spielstaette.event_orte` (mindestens „Rheinterrasse“, „Rheinterrasse Düsseldorf“, „Rheinterrassen“, „Paul-Janes-Stadion“, „Open Air Park“, „Messeparkplatz P1“); der Bestand wird über `python -m pipeline.ort_zuordnung --sql` nachgezogen (Cursor 32); **(b) Großereignisse am Titel erkennen** (`ZUGPFERD_TITEL` erweitern, nur verankerte Phrasen mit Wortgrenzen wie in der bestehenden Liste, gegen den Bestand auf Fehltreffer getestet; Cursor 34): `\bfrankreichfest\b`, `\brosenmontagszug\b` (nicht „Rosenmontag“ allein: Sitzungen und Partys), `düsseldorf[-\s]?marathon` (nicht „Marathon“ allein: „Weekly 5KM Run (+ marathon prep)“), `schützenfest\s+neuss|neusser\s+bürger[-\s]?schützenfest`, `lichterfest\b.*\bbenrath|benrather\s+lichterfest` (nicht „Lichterfest“ allein), `\bbücherbummel\b`, `henkel[-\s]?renntag`, `\bopen\s+source\s+festival\b`, `\bdüsseldorf\s+festival\b` (zusammenhängend, nicht „Festival in Düsseldorf“). Vitest-Negativfälle aus echten Bestandstiteln: Lauftreffs mit „Marathon“, Karnevalssitzungen und -partys mit „Rosenmontag“, allgemeine Festival-Titel, „Lichterfest“ an anderen Orten; **(c) Band der Stadtereignisse ergänzen** um Kinderfest am Rheinufer (September), Bücherbummel, Bürger-Schützenfest Neuss (August), Marathon (April), Henkel-Renntag (August), Lichterfest (Juli). Freiflächen selbst werden **keine** Orte: Dort beginnen auch Stadtführungen und Rallyes (z. B. 202 Termine „Eingang Schlossturm (Burgplatz)“), die nie Highlights sein sollen. Das Lichterfest steht heute am Ort Schloss Benrath (Orangerie, Klasse S) und braucht deshalb Weg (b). **Wirkung (Cursor 35):** Die Titel-Erweiterung wirkt über `grundstufe`/`breite` global (Startseite, Für dich, Ausblick, Sitemap-Gruppe `ausblick`), nicht auf Social; das ist gewollt. Eine Karte im Ausblick gibt es aber weiter nur mit `ort_id` und eigenem Bild (E18) – für Freiflächen bleibt das Band (c). |
| E23 | Große Häuser sind Ausblick-Kandidaten (Auftraggeber 18.12.) | Bisher kommt nur ins Ausblick, wer Grundstufe 3 hat (Zugpferd-Haus, Zugpferd-Titel, Heimspiel). Große Häuser ohne Zugpferd-Eintrag fehlten deshalb ganz: Castello, Areal Böhler, Messe (z. B. boot), Henkel-Saal, zakk – Halle, Wetthalle Neuss, dazu die neuen Orte aus E22. Neu: **Ein Event ist auch Ausblick-Kandidat, wenn sein Ort (`ort_id`) die Größenklasse L oder XL hat** (`orte.kapazitaet_klasse`, E10) – mit denselben übrigen Bedingungen (Rang ≤ 2, Ortsseite, kein Stammformat, nicht abgesagt, eigenes Bild nach E18) und ohne Kleinformat (Kategorie `community` oder `KLEINFORMAT` in Titel/Ort, wie bei den Zugpferd-Häusern in `grundstufe`). Tipp, Plätze und Empfehlungen der Startseite ändern sich nicht: `ZUGPFERD_ORTE` und `grundstufe` bleiben, die Regel steht nur in `istAusblickEvent`. Die **Ausblick-Box der Startseite** folgt `istAusblickEvent` und zeigt damit auch Events großer Häuser – vom Auftraggeber ausdrücklich gewollt (Cursor 36). Folge: Seite `/ausblick` und Teil-Sitemap `ausblick` bekommen mehr Events (Stand 18.12. rund 100 kommende Termine an L/XL-Häusern ohne Zugpferd-Eintrag, vor dem Bildfilter). Häuser ohne Klasse (Kinos, Museen) bleiben außen vor. |

### Fragen an den Auftraggeber

- **Q1 Kalender:** entschieden → E19 (Download mit Auswahl, kein Abo). Symbol im Website-Stil (Material Symbol
  `calendar_add_on`), kein Emoji.
- **Q2 Ansicht geräteübergreifend:** entschieden → E15 (auch im Konto).
- **Q3 Ortsliste:** entschieden → E10 (Prüf-Agent, danach Durchsicht durch den Auftraggeber).
- **Q4 Aufräumen der Orte:** entschieden – Feld `orte.art` einführen (nichts löschen) und die gefundenen Fehler
  beheben; an die Orte-Sitzung zum Vormerken übergeben (18.12.), nicht Teil dieses Plans. Die Highlights brauchen
  `art` nicht: Orte ohne Größenklasse bekommen keine Größen-Punkte.
- **Q6 Namen der Ansichten:** entschieden → E4 („Übersicht“, „Galerie“).
- **Q5 Startseite:** entschieden → E17.

## 4. Der Highlight-Wert

Startgewichte, die nach dem ersten echten Lauf angepasst werden (Abnahme 8):

| Signal | Quelle | Punkte |
|---|---|---|
| Größe des Ortes | `orte.kapazitaet_klasse` | XL 40 · L 25 · M 10 · S 0 · unbekannt oder keine Spielstätte 5 |
| Bekanntheit | `events.bekanntheit` (KI) | (Stufe − 1) × 8, also 0–32 |
| Mehrere Quellen | JSONB `events.quellen` (gesetzt in `pipeline/deduplication.py`; es gibt keine Tabelle `event_quellen`), Länge − 1 = weitere Quellen. Die Website lädt die Spalte heute nicht (`SPALTEN_VARIANTEN` in `web/lib/daten.ts`) – Schritt 3 lädt sie für die Berechnung nach (Cursor 8) | +5 je weitere Quelle, höchstens 15 |
| Mehrere Tage oder Serie | `datum_bis`, Bündelung | +5 |
| Redaktion | `events.ausblick_highlight` | ja → dabei, innerhalb der Vielfaltsgrenzen aus E8 · nein → nie (Cursor 29) |

**Kandidaten** sind genau die Ausblick-Events (`istAusblickEvent` mit E18 und E23) – sie haben Grundstufe 3 oder stehen an einem Haus der Klasse L/XL; die Grundstufe ist kein Signal im Wert (Cursor 4), die Größe zählt über die Ortsklasse. Ausgeschlossen bleiben abgesagte und abgelehnte Events, Stammformate, sensible Events und Events ohne eigenes Bild (E18). Bei Gleichstand gilt die
bestehende Beliebtheit (`nachBeliebtheit`).

**Persönliche Punkte** (nur mit Einwilligung, zusätzlich zum Wert): passende Kategorie 10, Unterkategorie 15, Stadtteil
5, passendes Merkmal 5 (kostenlos, mit Kindern, abends, tagsüber, Wochenende – dieselben Regeln wie `fuer-dich.ts`,
höchstens einmal 5; Cursor 27), **ähnliches gemerktes Event** (E13, Zukunft oder Vergangenheit): gleiche Reihe oder
gleicher Titelkern 30, gleiches Haus 15, gleiche Unterkategorie 10 – je Signal nur das stärkste. Ein Event, das der
Nutzer selbst schon gemerkt hat, bekommt den Grund „Gemerkt“ und belegt einen Platz.

**Stadt-Highlights** sind die besten nach diesem Wert. **Persönliche Highlights** sind Events mit Wert ab einer
Mindestschwelle (Vorschlag: 25), die zu den Interessen passen, sortiert nach Interessen-Punkten und dann nach Wert.

## 5. Schritte

| Nr. | Schritt | Inhalt |
|---|---|---|
| 0 | SQL | `database/ausblick_highlights_<datum>.sql`: Spalten an `orte` (E10), `events` (`ausblick_highlight` mit CHECK, `bekanntheit` 1–5 mit CHECK) und `profiles` (`highlights_ansicht` mit CHECK `NULL`/`'uebersicht'`/`'galerie'`, E15; die RLS-Regel „Eigenes Profil ändern“ erlaubt nur die eigene Zeile, das Spaltenrecht kommt aber nicht von allein – `konten_2026-11-16.sql` gibt `authenticated` UPDATE nur auf vier Spalten –, deshalb `GRANT UPDATE (highlights_ansicht) ON public.profiles TO authenticated` und im Kontrollblock `has_column_privilege('authenticated', 'public.profiles', 'highlights_ansicht', 'UPDATE')`, Cursor 14), Tabelle `stadtereignisse` mit RLS (lesen öffentlich, schreiben nur Service-Rolle) und Kontrollblock. Führt der Auftraggeber aus. |
| 1 | Daten | Kapazitäten nach Prüf-Agent und Durchsicht durch den Auftraggeber importieren (E10). Sonderflächen nach E22: drei neue Spielstätten mit Größe und `extras.spielstaette.event_orte`; danach `python -m pipeline.ort_zuordnung --sql` erzeugen, der Auftraggeber führt das SQL aus, Stichprobe: die 11 Rheinterrasse-Termine (d-live, PRINZ) und die Paul-Janes-Termine haben `ort_id` (Cursor 32). `ZUGPFERD_ORTE` um den Open Air Park, `ZUGPFERD_TITEL` um die verankerten Phrasen aus E22 (b), jeweils mit Positiv- und Negativtests (Cursor 34). Stadtereignisse ergänzen (E22 c). Prüfen, ob der D.LIVE-Scraper Termine im Open Air Park liefert (heute keiner im Bestand). Stadtereignisse importieren, vorher jeden Termin gegen seine Quelle prüfen. Unsichere Termine (Rheinkirmes-Ende, Frankreichfest, Lichterfest) stehen bis zur Bestätigung als „Termin folgt“. |
| 2 | Ausblick ab heute, nur mit eigenem Bild, große Häuser | Regeln E18 und E23 in `istAusblickEvent`. Für E23 braucht die Funktion die IDs der Häuser mit Klasse L/XL: eine eigene kleine Ladefunktion `grosseOrtIdsLaden()` in `web/lib/spielstaetten-daten.ts` (aktive Orte mit `kapazitaet_klasse` in L/XL, gecacht mit `ORTE_CACHE_TAG`). `spielstaettenLaden` und sein `SPALTEN` bleiben unverändert: Jeder Fehler der neuen Abfrage (auch fehlende Spalte vor dem SQL) ergibt nur eine leere Menge und eine Log-Zeile, nie `fehler: true` – sonst würde die Sitemap mit 503 antworten (Cursor 37), alle Aufrufer übergeben sie (`ausblickAuswahl`, `ausblickLaden`, `web/lib/sitemap-gruppen.ts`). Tests: Fehler der neuen Abfrage → leere Menge, Verhalten wie heute, kein Sitemap-503; Event an XL-Haus mit Grundstufe 2 → Kandidat; dasselbe als Workshop/`community` → nicht; Haus ohne Klasse → nicht; Rheinterrasse-Event mit `ort_id`, Rang und Bild → `istAusblickEvent` true. |
| 2b | Ausblick ab heute | Nur die **Seite** ändert sich: `ausblickLaden` nimmt den Nahpool (Tag 0–60) und den Fernpool. Die Teil-Sitemaps bleiben unverändert nach Plan Sitemap-Indexierung E4: Jedes Ausblick-Event steht – unabhängig vom Datum, also schon heute Tag 0–365 – in `ausblick` und nicht in `events`; durch E18 werden es weniger, durch E23 mehr (Cursor 1, 7). **Seitengröße** messen (heute `/ausblick` 1,04 MB roh, 85 kB gzip, nur Fernpool): Ziel nach dem Bau höchstens 1,5 MB roh und ~~130~~ **150 kB gzip** (vom Auftraggeber am 19.12.2026 angehoben, siehe Abweichungen 11). Liegt die Seite darüber, rendert der Server die Liste nur bis Ende des übernächsten Monats und lädt spätere Monate per „Weitere Monate zeigen“ nach (Cursor 3). Tests anpassen. |
| 3 | Highlight-Wert und Auswahl | `web/lib/highlights.ts` (rein, getestet): Wert, Vielfalt, 12 je Monat, Mischung 8 + 4 mit Auffüllen. Die Vielfaltsgrenzen gelten auch für Redaktion „ja“ (E8, Test mit fünf „ja“ aus einem Haus). Ein Event steht je Monat nur einmal: Was persönlich gewählt ist, fällt aus den Stadt-Highlights heraus, aufgefüllt wird mit dem nächsten (Cursor 24). Daten: `kapazitaet`, `kapazitaet_klasse` in `SPALTEN` und Typen von `web/lib/orte.ts` und im Spielstätten-Select, `ausblick_highlight`, `bekanntheit`, `quellen` im Event-Select (`SPALTEN_VARIANTEN`, `web/lib/daten.ts`) – jeweils mit Rückfall, solange das SQL fehlt, wie bei früheren neuen Spalten (Cursor 22). |
| 4 | Bekanntheit per KI | Frage in `pipeline/categorizer.py` mit dem Filter der Näherung aus E11, Nachlauf für den Bestand, Python-Tests (Filter, Notaus, je Event einmal). Kosten laut E11; Notaus und Nachlauf testen (Cursor 15). |
| 5 | Personalisierung | Route `/api/konto/highlights` (`kontoRoute`): `GET` liefert immer `highlights_ansicht` (eingeloggt), die persönlichen Karten nur mit Einwilligung; `PATCH` setzt nur die Ansicht. Spalte in `PROFIL_SPALTEN` und `KontoProfil` (`web/lib/konto/route.ts`) aufnehmen (Cursor 17). Nutzt die Logik von „Für dich“, Einwilligung, sensible Events und Gründe. Tests. |
| 5b | Kalender-Bausteine | Aus `docs/plan-kalender-export-2026-12-18.md` mindestens K4, K5 und K8 (`web/lib/kalender.ts`, Route `/api/kalender?ids=`, Schalter) sowie der App-Weg K6. Voraussetzung: Kalender-Plan freigegeben. Ohne diesen Schritt kann Schritt 6 den Export nicht abnehmen (Cursor 5). |
| 6 | Darstellung | Filter-Chip, eingeklappter Abschnitt, Ansichten B und A, Umschalter mit Speichern, klebende Leiste (E20), Kalender-Export mit Auswahl (E19) und Merkliste-Frage (E21), Band der Stadtereignisse, Texte für eingeloggt und nicht eingeloggt, Handy und Desktop, helles und dunkles Design, Tastatur und Vorlesen. Barrierefreiheit (Cursor 11): Im Auswahlmodus ist jede Kachel ein Umschalter (`button` mit `aria-pressed`) statt ein Link, der Overlay-Text ist Teil der Beschriftung; der Merkliste-Dialog hat `role="dialog"`, `aria-modal`, eine Fokusfalle, Fokus auf „Ja, merken“, Esc und Tipp daneben = „Nein“, danach Fokus zurück auf den Export-Knopf. Datenschutzerklärung ergänzen (E15). |
| 6b | Startseite | Ausblick-Box aus den Stadt-Highlights (E17). |
| 7 | Admin | „Ausblick-Highlight“ ja/nein/leer an Events, Kapazität an Orten, Seite „Stadtereignisse“. KI-Schätzung der Kapazität für neue Spielstätten. Felder in die Whitelists `BEARBEITBAR` (`web/lib/admin/events.ts`, für `ausblick_highlight`) und `STAMMDATEN_FELDER` (`web/lib/admin/orte.ts`, für `kapazitaet`, `kapazitaet_klasse`, `kapazitaet_quelle`; Cursor 26), Prüfregeln (`ausblick_highlight` nur `ja`/`nein`/leer; `kapazitaet_klasse` S/M/L/XL **oder leer** – Kinos und Museen bleiben ohne Klasse, E10; in `stammdatenPruefen` eigene Zweige statt des allgemeinen Text-Zweigs: `kapazitaet` ganze Zahl > 0 oder leer, `kapazitaet_quelle` belegt/geschätzt plus gültige https-URL oder leer; Cursor 30), Änderungen in `redaktion_felder` und im Admin-Protokoll, Tests (Cursor 23). |
| 8 | Prüfung und Livegang | Cursor-Prüfung (Anhang A). Danach Deploy mit Schalter aus, Schalter an nach der Abnahme. |

### Abweichungen beim Bau (18.12.2026)

Beim Bau so umgesetzt, abweichend vom Wortlaut oben; Cursor prüft das mit (Anhang A):

1. **Bekanntheit (Schritt 4)** als eigener Schritt `pipeline/bekanntheit.py` (Schritt 3a2 in `main.py`, nach den
   Unterkategorien) statt als Frage in `pipeline/categorizer.py`. Grund: Bei der Kategorisierung ist `ort_id` oft noch
   nicht gesetzt, und dieselbe Funktion dient als Nachlauf (`python -m pipeline.bekanntheit [--limit N] [--dry-run]`).
   Claude Haiku in Stapeln zu 25, höchstens 400 je Lauf, nur Kandidaten nach E11 ohne Wert; Notaus `HIGHLIGHT_KI_AUS=1`.
2. **`highlights_ansicht` nicht in `PROFIL_SPALTEN`** (Schritt 5): Die Route `/api/konto/highlights` liest die Spalte mit
   eigener Abfrage. Sonst würde jede Konto-Route bis zum SQL mit 503 antworten. Der Konto-Export nimmt sie ebenso
   getrennt auf.
3. **E19 und E21 (Kalender-Export, Merkliste-Frage) zurückgestellt** bis Schritt 5b: Der Kalender-Plan ist noch nicht
   freigegeben (Q1/Q2 offen). Abnahme 4 und 5 entfallen bis dahin.
4. **Ladefunktionen vor dem SQL**: `ortKlassenLaden()` (Klasse je Ort, für den Highlight-Wert) neben
   `grosseOrtIdsLaden()`; beide und `stadtereignisseLaden()` cachen Fehler mit `FEHLT_NOCH` (5 min / 15 min) statt
   `KURZ`, weil ein Cache unter 5 Minuten beim Vorrendern als Laufzeitdaten gilt und die statische Seite bricht.
5. **Rückfall der Event-Spalten** (`web/lib/daten.ts`, `spaltenFehlt`) kennt jetzt `ausblick_highlight`, `bekanntheit`,
   `quellen` – ohne das fiel die ganze Website bis zum SQL auf Beispieldaten zurück (Fehler aus Commit 0748b07, mit
   Test).
6. **E23 schließt auch Grundstufe 1 aus**, nicht nur Kleinformate (wie in `istAusblickEvent` umgesetzt).
7. **Aufklappen über den Chip**: Das globale Schließen offener `<details>` (`components/client.tsx`) nimmt Elemente mit
   `data-bleibt-offen` aus, sonst klappte der Abschnitt sofort wieder zu.
8. **Kapazitäts-Beleg** steht in eigener Spalte `kapazitaet_quelle_url` (SQL Schritt 0); `kapazitaet_quelle` ist nur
   belegt/geschätzt. Das Ortsformular zeigt die vier Felder erst, wenn die Spalten da sind.
9. **Admin Stadtereignisse** schreibt mit dem Service-Schlüssel nach der Admin-Prüfung (RLS: schreiben sonst niemand),
   protokolliert jede Änderung und leert den Cache `stadtereignisse`. Ausblenden statt Löschen. Ein belegter Termin
   verschiebt den Monat auf den Monat des Beginns.
10. **Startseiten-Box (6b)**: `ausblickBox` bekommt `nachRang = false`, damit die Reihenfolge der Stadt-Highlights
    bleibt.
11. **Seitengröße** (Build mit Schalter an, Spalten noch ohne Daten): `/ausblick` 1,30 MB roh, 124 kB gzip – unter dem
    Ziel. Die Karten der Highlights tragen nur die nötigen Felder (`schlank`, leere Felder fehlen ganz). **Nach dem SQL
    (18.12., Schalter lokal an):** 1,36 MB roh, **130,5 kB gzip** (Stufe 6) – knapp über dem Ziel. Anteil der Highlights
    ≈ 11 kB gzip HTML plus Seitendaten, der Rest ist die Liste (Nahpool und E23). **Entscheidung des Auftraggebers
    (19.12.2026): „Größe von 150kb ist in Ordnung“** – Ziel jetzt höchstens 150 kB gzip, der Rückweg aus Schritt 2b wird
    nicht gebaut. Er gilt erst, wenn die Seite über 150 kB gzip oder 1,5 MB roh wächst.
13. **Bekanntheit je Veranstaltung einheitlich** (Sichtung 19.12.): Haiku gab Terminen derselben Serie mal 4, mal 5.
    Jetzt fragt der Schritt je Titel und Ort einmal, übernimmt schon gespeicherte Werte (oberer Median) und überträgt
    den Wert auf alle Termine; der Bestand ist vereinheitlicht (65 Serien, 259 Termine).
14. **Laufende Termine im aktuellen Monat** (`ausblickMonate`): Seit der Ausblick ab heute zeigt, stand eine seit
    November laufende Ausstellung unter „November 2026“. Sie steht jetzt im aktuellen Monat.
15. **`/ausblick#highlights` klappt auf**, auch beim direkten Aufruf (zurück nach der Anmeldung) und bei einem Klick auf
    den Chip vor der Hydrierung (Cursor 20).
16. **Cursor-Prüfung der Umsetzung (19.12., `docs/cursor-pruefung-ausblick-highlights-2026-12-19.md`, „pushfähig:
    nein“ wegen 1) – alle Befunde eingearbeitet:**
    1 (mittel) Sensible Events sind auch in den öffentlichen Stadt-Highlights (Seite und Startseiten-Box) keine
    Kandidaten (`ohneSensible`). Geladen über die eigene, gecachte `sensibleIdsLaden()` (`web/lib/highlights-sensibel.ts`),
    weil `sensibelMenge()` `Date.now()` liest und das Vorrendern bricht (im Browser gefunden). Nicht lesbar → Seite ohne
    Highlights-Abschnitt, Box wie bisher. · 2 `ausblickBox` mit `heute`: laufende Termine zählen zum aktuellen Monat. ·
    3 Route `/api/konto/highlights` nur mit Schalter (sonst 404), gespeichert wird also erst, wenn die
    Datenschutzerklärung es nennt; der Konto-Export nimmt einen gespeicherten Wert bewusst immer auf (Art. 15 DSGVO). ·
    4 Band trifft Events auch über den Kern des Namens (`kernName`: „Japan-Tag Düsseldorf/NRW“ → „japan tag“, Kerne unter
    6 Zeichen nie). · 5 Frankreichfest 2027 auf „Termin folgt“ (Visit Düsseldorf nennt nur den Beginn 02.07.),
    Beschreibung ohne falschen Bezug zum Nationalfeiertag; SQL `database/stadtereignisse_frankreichfest_2026-12-19.sql`,
    Daten-SQL und CSV angeglichen. · 6 PATCH bei fehlender Spalte 409 statt 503. · 7 Sprung auf `#highlights` mit
    `scroll-margin-top` für die klebende Kategorie-Leiste (Handy geprüft: 12 px darunter). · 8 Übernahme gespeicherter
    Bekanntheit über 365 statt 60 Tage. Tests: Web 1.295, Python 1.378 grün; Build mit Schalter an ok, `/ausblick`
    129,4 kB gzip.
12. **Offen aus Schritt 7**: KI-Schätzung der Kapazität für neue Spielstätten ist nicht gebaut; neue Häuser bekommen ihre
    Größe vorerst von Hand im Admin. Club-Kapazitäten wurden nicht erhoben (Clubs sind keine Ausblick-Häuser).

## 6. Abnahme

1. Die Seite `/ausblick` beginnt im aktuellen Monat. Die Teil-Sitemaps folgen weiter E4 über `istAusblickEvent` (jetzt mit E18, also ohne Events ohne Bild); kein Event steht zugleich in `events` und `ausblick`. Die Seitengröße liegt im Ziel aus Schritt 2b.
2. Der Abschnitt ist eingeklappt. Der Chip „★ Highlights“ klappt ihn auf und springt hin.
3. Ohne Login: neutrale Texte, keine Gründe, Hinweis auf das Konto. Mit Login und Einwilligung: persönliche Texte,
   bis zu 8 Karten mit Grund und der Rest als Stadt-Highlights. Insgesamt nie mehr als 12 je Monat.
4. Kein Event ohne eigenes Bild im Ausblick, in den Highlights oder in der Startseiten-Box (E18).
5. Kalender-Export: Auswahl wie E19 (Graufilter und „Erstelle deine Auswahl“ sofort nach dem Tipp), Frage nach der
   Merkliste wie E21 (mit und ohne Konto, mit einem sensiblen Event ohne Einwilligung), die Datei öffnet sich in Apple-Kalender, Google Kalender und Outlook mit
   richtigen Zeiten. Die Leiste klebt am Handy wie E20 unter Kopf und Kategorie-Leiste – mit eingeklappter und
   ausgeklappter Kategorie-Leiste und in der App-Hülle, ohne Überdeckung und ohne Springen.
6. Die Ansicht B ist Standard. Ein Wechsel zu A bleibt nach Neuladen und in der App erhalten.
7. Japan-Tag, Rheinkirmes, Karneval und die Weihnachtsmärkte erscheinen im Band ihres Monats. Termine stehen nur mit
   Beleg, sonst „Termin folgt“.
8. Stichprobe Januar bis Juni durch den Auftraggeber: Sind die Stadt-Highlights die Events, die man erwartet?
   Gegebenenfalls Gewichte anpassen.
9. Mit `HIGHLIGHT_KI_AUS` entstehen keine neuen `bekanntheit`-Werte, und die Highlights laufen ohne dieses Signal weiter
   (Cursor 13).
10. Die Ansicht bleibt beim Speichern der Interessen im Konto erhalten (E15).
11. Vielfalt und Redaktion (Tests und Stichprobe): höchstens 4 je Haus, 6 je Kategorie, 1 Heimspiel je Verein und
    Monat – auch für Redaktion „ja“ (E8); „ja“ ist innerhalb dieser Grenzen immer dabei und zählt in die 12, „nein“
    nie; kein Event doppelt in persönlich und Stadt.
12. Eingeloggt ohne Einwilligung: Inhalt wie ohne Login, Hinweis auf die Interessen-Einstellungen (E6).
13. Dunkelmodus: Abschnitt, Karten, Leiste, Overlays und Dialog sind lesbar und im Markenstil.
14. Mit `HIGHLIGHTS_AKTIV` aus gibt es keinen Chip, keinen Abschnitt und keine Leiste; der Ausblick beginnt trotzdem
    im aktuellen Monat (E2, E16).
15. Die Schwelle 25 für persönliche Highlights ist in der Stichprobe auch an Häusern ohne Größe oder mit Klasse S
    geprüft (Abnahme 8).
16. Tests (vitest, Python), `tsc` und Lint sind grün. Handy und Desktop sind geprüft.
17. Sonderflächen (E22, Cursor 33): Rheinterrasse, Paul-Janes-Stadion und Open Air Park sind Orte mit Größe; ihre
    Events (mit Bild) stehen im Ausblick. Das Band zeigt zusätzlich Kinderfest, Bücherbummel, Schützenfest Neuss,
    Marathon, Henkel-Renntag und Lichterfest (Termin nur mit Quelle, sonst „Termin folgt“). Eine Stichprobe der neuen
    Titel-Muster gegen den Bestand findet keine Fehltreffer (Lauftreffs, Karnevalssitzungen, allgemeine Festivals).
18. Große Häuser (E23): Events an Castello, Areal Böhler, Messe, Henkel-Saal und zakk – Halle (mit Bild, ohne
    Kleinformat) stehen im Ausblick und in der Teil-Sitemap `ausblick`; Tipp, Plätze und Empfehlungen der Startseite sind unverändert (Cursor 39; Vergleich
    vor und nach dem Deploy); die Ausblick-Box der Startseite darf Events großer Häuser zeigen (Cursor 36). Stichprobe
    der neu aufgenommenen Events: Kindertheater, Lesungen und Führungen an diesen Häusern sind gesichtet und, wo nötig,
    mit Redaktion „nein“ ausgeschlossen (Cursor 38). Die Seitengröße liegt weiter im Ziel aus Schritt 2b.

## 7. Risiken und Rückweg

- **Schätzungen:** Fehlende oder falsche Größen verzerren die Auswahl. Die Redaktion kann mit „ja“ und „nein“
  übersteuern, und die Größe ist im Admin korrigierbar.
- **KI-Bekanntheit irrt bei unbekannten Namen:** Das Signal ist eins von mehreren und auf 32 Punkte begrenzt.
- **Sommer und Herbst sind dünn**, weil die Quellen wenig weit voraus melden. Das Band der Stadtereignisse füllt
  diese Monate. Leere Monate zeigen einen ehrlichen Hinweis.
- **Seitengröße:** Nah- und Fernpool zusammen und die großen Häuser aus E23 machen `/ausblick` größer (Cursor 3).
  Ziel und Ausweg in Schritt 2b.
- **Große Häuser mit Kleinkram (E23):** An L/XL-Häusern finden auch Führungen, Kurse, Lesungen oder Kindertheater statt.
  Kleinformat (`community`, Workshop, Atelier, Foyer) und Stammformate fallen heraus; Lesungen, Führungen und
  Kindertheater erfasst `KLEINFORMAT` nicht (Cursor 38). Was durchrutscht, nimmt die Redaktion mit „nein“ heraus
  (Stichprobe in Abnahme 18); häuft es sich, wird die Regel nach dem Bau enger.
- **Kalender-Abhängigkeit:** Schritt 6 braucht die Bausteine aus dem Kalender-Plan (Schritt 5b). Ist der noch nicht
  freigegeben, kann der Rest gebaut und der Export-Knopf hinter `KALENDER_EXPORT_AKTIV` nachgereicht werden.
- **Rückweg:** Schalter `HIGHLIGHTS_AKTIV` aus. Die neuen Spalten stören nicht, wenn sie leer sind.

## 7b. Umbau 22.12.2026: Ausblick zweigeteilt (Auftraggeber)

Anlass: Der Highlights-Kalender hilft Nutzern mehr als die Liste darunter. Mockup
`docs/mockups/ausblick-zweigeteilt-2026-12-22.html`, gewählt: **Variante B „Dunkle Bühne“ plus Sprungleiste aus C**
(Auftraggeber 22.12.: „Gerne mit der Umsetzung starten“).

| # | Entscheidung |
|---|---|
| U1 | Die Seite hat zwei Teile: oben die Highlights, unten der bisherige Ausblick (alle Monate). |
| U2 | Die Highlights sind immer offen, nicht mehr einklappbar (`<section>` statt `<details>`); Überschrift „Highlight-Events in Düsseldorf“ (persönlich weiter „Deine persönlichen Highlights“). Standard: „Übersicht“ ab dem aktuellen Monat; die gewählte Ansicht bleibt gespeichert (E15 unverändert). |
| U3 | Optik: Die Highlights liegen auf einer dunkelblauen Bühne über die volle Breite, Auswahl (Übersicht/Galerie, Monate) in Gold; ein goldener Strich führt zum hellen Ausblick. |
| U4 | Sprungleiste unter dem Seitenkopf, klebt beim Scrollen: „★ Highlights“ · „Alle Events nach Monat“ (Anker `#highlights`, `#alle-events`), der Teil im Bild ist hervorgehoben. Ersetzt den Chip „★ Highlights“ in der Filterreihe (E1 entfällt). |
| U5 | Der Kategorie-Filter steht nur noch über der Liste unten und wirkt nur dort (wie bisher). |
| U6 | Der untere Teil bekommt die Überschrift „Alle großen Events, Monat für Monat“; die Monate darunter werden `h3`. |
| U7 | Seitenüberschrift und Seitentitel: „Ausblick & Highlights: Große Events in Düsseldorf bis <Monat Jahr>“. |
| U8 | Schalter `HIGHLIGHTS_AKTIV` aus (oder Highlights nicht ladbar): Seite wie vor den Highlights – ohne Bühne, Sprungleiste und Abschnittsüberschrift, alter Titel. |
| U9 | (Auftraggeber 22.12., nach dem Livegang) Der Seitenkopf ist hellgrau statt dunkelblau; die dunkle Bühne bleibt die einzige dunkle Fläche. Ohne Highlights (U8) bleibt der Kopf wie vorher. |
| U10 | (Auftraggeber 22.12.) Filter der Liste mit **Mehrfachauswahl**: Kategorien (mehrere) und neu eine Zeile Monate („Dez 26“, „Jan 27“ …), ebenfalls mehrere. Innerhalb einer Zeile „oder“, zwischen den Zeilen „und“. Die Monats-Chips zeigen nur Monate mit Events in den gewählten Kategorien (mit Anzahl), die Kategorie-Chips nur Kategorien mit Events in den gewählten Monaten; „Alle“ bzw. „Alle Monate“ hebt die Auswahl der Zeile auf. Adresse `?kategorie=a,b&monat=JJJJ-MM,…` per replaceState (alte Links `?kategorie=a` gelten weiter), Ausblenden per Skript (`display: none` an Karten und Monaten) statt der bisherigen CSS-Regeln, die nur eine Kategorie konnten. |

Abnahme: Desktop und Handy (hell/dunkel); Sprungleiste unter Kopf bzw. Kategorie-Leiste, ohne Überdeckung der
klebenden Highlights-Leiste; `#highlights` aus der Anmeldung landet bei den Highlights; Filter wirkt nur auf die Liste;
Seitengröße weiter ≤ 150 kB gzip. Vor dem Push Cursor-Prüfung der Umsetzung (Anhang A9).

## 8. Historie

- 18.12.2026: Brainstorming, Mockups A/B/C mit echten Daten, Recherche zu Jahreskalender und Ortsgrößen. Entscheidung
  des Auftraggebers: A und B zum Umschalten, B als Standard, Ansicht wird gespeichert, Texte nach E5, Variante ohne
  Login. Mockup angepasst. Plan als Entwurf angelegt.
- 18.12.2026: Antworten des Auftraggebers: Ansicht auch im Konto speichern (E15), Ortsgrößen durch einen Prüf-Agenten
  kontrollieren, danach Durchsicht (E10), Startseiten-Box aus den Highlights (E17), Vielfalt 4 je Haus und 6 je
  Kategorie (E8), ähnliche gemerkte Events als Signal (E13). Mockup: Umschalter Desktop/Handy, Kalender-Symbol im
  Website-Stil. Offen: Q1 (Kalender), Q4 (Art der Orte).
- 18.12.2026: Neue Regel E18 (nur Events mit eigenem Bild im Ausblick). Kalender: Abo verworfen, Download mit Auswahl
  (E19). Klebende Leiste am Handy (E20). Q4 entschieden und an die Orte-Sitzung übergeben. Namen „Übersicht“ und
  „Galerie“ vorgeschlagen (Q6). „Zum Kalender hinzufügen“ für alle Event-Seiten als eigener Plan
  `docs/plan-kalender-export-2026-12-18.md`. Mockup entsprechend erweitert.
- 18.12.2026: Namen „Übersicht“/„Galerie“ bestätigt. Auswahlmodus mit sichtbarem Feedback (E19), Frage nach der
  Merkliste nach dem Export (E21). Entwurf zum Bauplan erklärt, Cursor-Prüfung des Plans (Anhang A) beauftragt.
- 18.12.2026: Cursor-Prüfung des Bauplans (`docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md`,
  „baubereit: nein“, 1 hoch, 6 mittel, 6 niedrig) – alle 13 Befunde angenommen und eingearbeitet: Sitemap bleibt nach
  E4, nur die Seite wächst (1, 7); Ansicht in eigener Spalte statt `praeferenzen` (2); Ziel für die Seitengröße mit
  Ausweg (3); Kandidaten = Ausblick-Events, Grundstufe kein Signal mehr, KI nur für Kandidaten (4, 12); neuer Schritt
  5b Kalender-Bausteine (5); Leiste unter `--kleben-oben` und Kategorie-Leiste (6); Quellen aus `events.quellen` (8);
  Bildregel ohne „kaputt“-Liste (9); Datenschutz (10); Barrierefreiheit (11); Abnahme für `HIGHLIGHT_KI_AUS` (13).
- 18.12.2026: Nachprüfung (Anhang A1): 1–13 bestätigt. Neue Befunde eingearbeitet: Spaltenrecht
  `GRANT UPDATE (highlights_ansicht)` mit Kontrolle in Schritt 0 (14, mittel); Schritt 4 ohne veralteten Kosten-Satz
  (15); eigene Variable für die Kategorie-Leiste statt `--fb-leiste-h` (16); `PROFIL_SPALTEN` und Inhalt von `GET`
  (17). Vollprüfung des ganzen Plans beauftragt (Anhang A2).
- 18.12.2026: Vollprüfung (Anhang A2), „baubereit: nein“ – Befunde 18–24 eingearbeitet: kein „Haus aus den
  Interessen“, Haus nur über die Merkliste (18); KI-Kandidaten in Python über eine dokumentierte weitere Näherung
  (19); Mockup startet eingeklappt (20); Spalte `ausblick_highlight` statt `highlight` (21); neue Spalten in den
  Ladepfaden (22); Admin-Whitelists, Prüfregeln, Tests (23); Abnahme 11–15 für Vielfalt, Doppelungen, Einwilligung,
  Dunkelmodus, Schalter und Schwelle (24). Erneute Vollprüfung beauftragt (Anhang A3).
- 18.12.2026: Zweite Vollprüfung (A3), „baubereit: nein“ nur wegen 25 – eingearbeitet: Vielfaltsgrenzen gelten auch
  für Redaktion „ja“ (25, mittel); Kapazität in `STAMMDATEN_FELDER` (26); Merkmal-Punkte 5 (27); Kosten getrennt nach
  laufend und Nachlauf (28). Dritte Vollprüfung beauftragt (Anhang A4).
- 18.12.2026: Dritte Vollprüfung (A4): „baubereit: ja“. Niedrige Befunde eingearbeitet: Redaktionszeile in Abschnitt 4
  mit Vielfaltsgrenzen (29); leere Größenklasse für Kinos und Museen erlaubt, eigene Prüfzweige in
  `stammdatenPruefen` (30). Ortsgrößen vom Auftraggeber entschieden: Castello 3.300 (XL), zakk – Halle Klasse L
  (`docs/highlights/kapazitaet-pruefung-2026-12-18.csv`).
- 18.12.2026: Recherche Sonderflächen auf Wunsch des Auftraggebers (32 Flächen, CSV in `docs/highlights/`). Befund:
  Freiflächen haben keinen Ort, Rheinterrasse, Paul-Janes-Stadion und Open Air Park fehlen als Spielstätten. Vorschlag
  E22 (neue Orte, Titel-Erkennung, Band); vom Auftraggeber so übernommen (18.12.). Nachprüfung vor dem Bau
  beauftragt (Anhang A5).
- 18.12.2026: Nachprüfung A5 „baubereit: nein“ – eingearbeitet: neue Orte werden über E23 Kandidaten statt über
  `ZUGPFERD_ORTE`, Open Air Park mit Schreibweisen (31); `event_orte` und Nachtrag `ort_zuordnung --sql` (32);
  Abnahme 17 und 18 (33); verankerte Titel-Muster mit Negativtests (34); Satz zur globalen Wirkung (35). Neu E23 vom
  Auftraggeber: Häuser der Klasse L und XL sind Ausblick-Kandidaten, Startseite unverändert. Kurzprüfung beauftragt
  (Anhang A6).
- 18.12.2026: Kurzprüfung A6 „baubereit: nein“ (36–38) – eingearbeitet: Ausblick-Box der Startseite darf sich durch
  E23 ändern, Auftraggeber ausdrücklich einverstanden (36); L/XL-IDs über eigene Ladefunktion, Fehler ergibt leere
  Menge statt Sitemap-503 (37); Lesungen, Führungen, Kindertheater als Risiko und Stichprobe in Abnahme 18 (38).
  Letzte Kurzprüfung beauftragt (Anhang A7).
- 18.12.2026: Letzte Kurzprüfung A7: „baubereit: ja“. Befund 39 (niedrig) eingearbeitet: Abnahme 18 nennt auch die
  Empfehlungen der Startseite.
- 18.12.2026: Bau freigegeben („Ja, bauen“). Schritte 0–4, 5, 6, 6b und 7 gebaut, lokal auf `claude/highlights`
  (Schalter aus), 5b zurückgestellt; Abweichungen in Abschnitt 5 unter „Abweichungen beim Bau“. Tests grün, Build ok.
- 18.12.2026: SQL (Schema, Daten) und Ort-Nachtrag (Rheinterrasse 11, Paul-Janes-Stadion 2) vom Auftraggeber
  ausgeführt, Nachlauf Bekanntheit: 2.175 Events (Stufe 1: 838, 2: 756, 3: 362, 4: 185, 5: 34). Seitengröße 130,5 kB gzip.
- 19.12.2026: Auftraggeber hebt das Größenziel auf 150 kB gzip an; Rückweg aus 2b entfällt vorerst. Sichtung mit
  echten Daten (Schalter lokal an): 12 Monate gefüllt (Dez–Mai je 12, Aug 1), Band richtig belegt; behoben:
  Abweichungen 13–15. Befund außerhalb des Plans: Bildadressen aller kommenden d-live-Termine (202) liefern beim
  Anbieter 404 – betrifft die großen Häuser in den Highlights (Symbolbild statt Foto); an die Scraper-Sitzung übergeben.
- 19.12.2026: Cursor-Prüfung der Umsetzung (Anhang A) „pushfähig: nein“ (Befund 1 mittel, 2–8 niedrig) – alle
  eingearbeitet (Abweichung 16). Nachprüfung beauftragt (Anhang A8).
- 19.12.2026: Nachprüfung A8 „pushfähig: ja“. Frankreichfest-SQL ausgeführt, Sätze der Datenschutzerklärung vom
  Anwalt genehmigt; auf Anweisung des Auftraggebers Schalter `HIGHLIGHTS_AKTIV` an und live gepusht, Abnahme auf der
  Live-Seite durch den Auftraggeber.
- 19.12.2026: Abnahme live, Befund 1: In der Übersicht hob die Monatsnavigation nach einem Klick den letzten sichtbaren
  Monat hervor statt des geklickten (der Beobachter meldet nur Spalten, deren Sichtbarkeit sich ändert). Behoben: sichtbare
  Monate werden gemerkt, der geklickte Monat bleibt hervorgehoben, bis man selbst scrollt (`ausblick-highlights.tsx`).
- 22.12.2026: Umbau „Ausblick zweigeteilt“ (Abschnitt 7b, U1–U8) nach Mockup gebaut, Variante „Dunkle Bühne“ mit
  Sprungleiste. Chip „★ Highlights“ (E1) und Einklappen entfallen. Tests grün (Web 1.295), Build ok, `/ausblick`
  130,4 kB gzip. Lokal auf `claude/highlights`, Cursor-Prüfung Anhang A9 vor dem Push.
- 22.12.2026: Cursor-Prüfung A9 „pushfähig: nein“ (`docs/cursor-pruefung-ausblick-zweigeteilt-2026-12-22.md`):
  Befund 1 (mittel) `<title>`/`og:title` folgten nur dem Schalter, h1/JSON-LD den geladenen Highlights – jetzt prüfen
  Metadaten und Seite dieselbe Bedingung (`mitHighlights`: Schalter, Einträge, Sensibel-Menge lesbar), Test ergänzt.
  Befund 2 (niedrig) Monats-h3 am Desktop wieder 34 px, Abschnittsüberschrift 40 px. Kommentar in `schalter.ts`
  angepasst. Tests 1.296 grün, Build ok, 130,4 kB gzip. Nachprüfung Anhang A10.
- 22.12.2026: Nachprüfung A10 „pushfähig: ja“; mit Freigabe des Auftraggebers live gepusht.
- 22.12.2026: Feinschliff nach Abnahme (U9, U10): Seitenkopf hellgrau (`.ab-hero`, nur mit Highlights); Filter der Liste
  mit Mehrfachauswahl für Kategorien und Monate (`lib/ausblick-filter.ts` neu geschrieben, Ausblenden per Skript statt
  CSS-Regeln, `data-monat` an den Monaten statt `data-kategorien`). Tests 1.333 grün, Build ok, 130,3 kB gzip
  (ein erster Build lief in einen Supabase-Timeout und rendert nur den Fernpool, der zweite war sauber). Prüfung A11.
- 22.12.2026: Cursor A11 „pushfähig: nein“ (`docs/cursor-pruefung-ausblick-feinschliff-2026-12-22.md`): Befund 1 (mittel,
  Kontrast im hellen Kopf) mit dem Ersatztext behoben (Text `--ddd-text-body`, Link `--ddd-filter-fg` unterstrichen,
  Goldzeile `#6f5718`); Befund 2 (niedrig) behoben: eine geladene Adresse wird an die bereinigte Auswahl angeglichen
  (replaceState, Anker bleibt). Hinweis „kurzes Aufblitzen“: Ausblenden jetzt im Layout-Effekt. Tests 1.333 grün,
  Build ok, 130,3 kB gzip. Nachprüfung A12.
- 23.12.2026: Nachprüfung A12 „pushfähig: ja“; mit Freigabe des Auftraggebers live gepusht.

## Anhang A0 – Prüfauftrag für Cursor (Bauplan, vor dem Bau)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) den Bauplan docs/plan-ausblick-highlights-2026-12-18.md, bevor
gebaut wird. Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md. Lies dazu: die Design-Referenz
docs/mockups/ausblick-highlights-2026-12-18.html (im Browser öffnen, oben „eingeloggt/nicht eingeloggt“ und
„Desktop/Handy“ umschalten, Kalender-Auswahl durchspielen), den abhängigen Plan docs/plan-kalender-export-2026-12-18.md
und die Recherche-Dateien in docs/highlights/.
Prüfe gegen den bestehenden Code:
1. Ausblick ab heute (E2) und „nur mit eigenem Bild“ (E18): web/lib/ausblick.ts (istAusblickEvent, ausblickLaden,
   ausblickBox), web/lib/daten.ts (Nah- und Fernpool, FERN_AB_TAG), Teil-Sitemap „ausblick“ und Sitemap-Plan
   (docs/plan-sitemap-indexierung-2026-12-11.md, E4) – Doppelungen, Leistung, Seitengröße (/ausblick rendert die Liste
   einmal, Plan Sitemap 6a). Wie wird „eigenes Bild“ sicher erkannt (bild_url, /fallback/, Symbolbild-Logik
   lib/symbolbild.ts, kaputte Bilder)?
2. Highlight-Wert (Abschnitt 4, E7–E11): Sind alle Signale mit vorhandenen Daten oder geplanten Spalten belegbar? Gibt
   es die Zahl der Quellen je Event schon (Dublettenerkennung pipeline/, Tabelle event_quellen)? Sind Gewichte und
   Vielfaltsregeln (E8: 4 je Haus, 6 je Kategorie, 1 Heimspiel je Verein) widerspruchsfrei, auch für Monate mit wenigen
   Kandidaten?
3. Personalisierung (E3, E13, E14): Passt sie zu web/lib/fuer-dich.ts, Einwilligung profiles.personalisierung,
   sensible Events (event_sensibel), Merkliste inkl. vergangener Events (Erlebt)? Ist die Route /api/konto/highlights
   sicher (nur eigene Daten, kein Cache) und bleibt die Seite statisch/indexierbar?
4. Ansicht merken (E15) in localStorage und profiles.praeferenzen – Konflikte mit bestehenden Präferenz-Feldern,
   Datenschutzerklärung nötig?
5. Kalender-Export mit Auswahl (E19) und Merkliste-Frage (E21): Bedienbarkeit mit Tastatur und Vorlesehilfe (Overlay-
   Texte, Dialog mit Fokus), App-Hülle (Download), Merk-Weg web/lib/konto/merk-logik.ts und merk-store.ts (Grenzen,
   sensible Events, Gerät ohne Konto).
6. Klebende Leiste (E20) unter dem klebenden Website-Kopf und der Kategorie-Leiste (web/components/rahmen.tsx,
   LeisteVerhalten) – Höhe, Überdeckung, App.
7. SQL (Schritt 0), Stadtereignisse (E12, Termine nur mit Beleg), Ortsgrößen (E10, auch typ = club), KI-Bekanntheit
   (E11, pipeline/categorizer.py, Kosten), Admin (Schritt 7), Schalter (E16, HIGHLIGHT_KI_AUS).
8. Fehlende Schritte, Widersprüche zwischen Entscheidungen, Risiken, Reihenfolge, Abnahme vollständig?
Bericht nach docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md: Befunde mit Schwere (hoch/mittel/niedrig),
Planstelle bzw. Datei:Zeile, Vorschlag; am Ende „baubereit: ja/nein“.
```

## Anhang A1 – Nachprüfung der eingearbeiteten Befunde (vor dem Bau)

```text
Nachprüfung zu docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf
(C:\Claude_DDD). Nichts ändern außer dem Bericht, nicht pushen. Lies im Plan docs/plan-ausblick-highlights-2026-12-18.md
die Historie vom 18.12. (Cursor-Prüfung) und prüfe mit Datei:Zeile, ob die Befunde 1–13 richtig umgesetzt sind:
E15 (eigene Spalte profiles.highlights_ansicht statt praeferenzen, PATCH /api/konto/highlights – passt das zu
web/lib/konto/route.ts und den RLS-Regeln von profiles?), E18 (Erkennung und Folge für die Sitemap, stimmt das mit
eventsZuordnen in web/lib/sitemap-gruppen.ts?), E11 (Kandidatenkreis, Kosten), E20 (--kleben-oben, Kategorie-Leiste,
App), Abschnitt 4 (Grundstufe entfernt, events.quellen), Schritte 0, 2b (Sitemap, Seitengröße mit Ziel und Ausweg),
5b, 6, Abnahme 1, 5, 9–11, Risiken. Neue Widersprüche? Befunde ab 14 mit Schwere und Vorschlag. Ergänze den Bericht
um „Nachprüfung“ und schließe mit „baubereit: ja/nein“.
```

## Anhang A2 – Vollprüfung des ganzen Bauplans (vor dem Bau)

```text
Vollprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf (C:\Claude_DDD),
Stand nach den Befunden 1–17. Prüfe den GANZEN Plan von vorn bis hinten, nicht nur die bisherigen Befunde: jede
Entscheidung E1–E21, Abschnitt 4 (Highlight-Wert, persönliche Punkte), alle Schritte 0–8 einschließlich 2b, 5b und
6b, Abnahme, Risiken, Historie. Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md.
Lies dazu vollständig: die Design-Referenz docs/mockups/ausblick-highlights-2026-12-18.html (Markup, CSS und JS: Texte
eingeloggt/nicht eingeloggt, Ansichten, Monatsnavigation, Kalender-Auswahl mit Graufilter, Merkliste-Dialog), den
abhängigen Plan docs/plan-kalender-export-2026-12-18.md, die Recherche docs/highlights/*.csv und deinen bisherigen
Bericht docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md.
Halte jede Aussage des Plans gegen den Code, mindestens: web/lib/ausblick.ts, daten.ts, sitemap.ts,
sitemap-gruppen.ts, ableitungen.ts (grundstufe, istHeimspiel, ZUGPFERD_*), fuer-dich.ts, symbolbild.ts, bilder.ts,
konto/route.ts, konto/vorlieben.ts, konto/merk-logik.ts, konto/merk-store.ts, web/app/ausblick, web/app/page.tsx
(Startseiten-Box), web/components/rahmen.tsx und client.tsx (LeisteVerhalten), web/app/globals.css,
web/app/datenschutz/page.tsx, web/lib/schalter.ts, web/app/admin (Events, Orte), pipeline/categorizer.py,
pipeline/deduplication.py, database/konten_2026-11-16.sql und die übrigen profiles-/orte-/events-SQL-Dateien.
Fragen, die beantwortet sein müssen:
1. Ist jeder Schritt mit dem bestehenden Code baubar (Dateien, Funktionen, Spalten, Rechte, RLS, Schalter)?
2. Widersprechen sich Entscheidungen, Schritte, Abnahme oder Mockup irgendwo?
3. Fehlt ein Schritt (SQL, Daten, Tests, Datenschutz, Admin, App, Dunkelmodus, Leistung, Rückweg)?
4. Stimmen alle Zahlen und Grenzen (12 je Monat, 8 + 4, 4/6/1, Schwelle 25, Seitengröße, Kosten)?
5. Sind Sicherheit und Datenschutz in Ordnung (Konto-Routen, Einwilligung, sensible Events, Caching)?
6. Ist die Abnahme vollständig und prüfbar?
Bericht: Abschnitt „Vollprüfung“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md anhängen, Befunde
ab 18 mit Schwere (hoch/mittel/niedrig), Planstelle bzw. Datei:Zeile und Vorschlag; am Ende „baubereit: ja/nein“.
```

## Anhang A3 – Erneute Vollprüfung (vor dem Bau)

```text
Erneute Vollprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf
(C:\Claude_DDD), Stand nach den Befunden 1–24. Prüfe wieder den GANZEN Plan von vorn bis hinten wie in Anhang A2 –
jede Entscheidung E1–E21, Abschnitt 4, alle Schritte 0–8 mit 2b, 5b und 6b, Abnahme 1–16, Risiken, Historie –,
nicht nur die neuen Stellen. Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md.
Lies vollständig die Design-Referenz docs/mockups/ausblick-highlights-2026-12-18.html (Markup, CSS, JS; der Abschnitt
startet jetzt eingeklappt), docs/plan-kalender-export-2026-12-18.md, docs/highlights/*.csv und deinen Bericht
docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md, und halte jede Aussage gegen den Code (mindestens die
Dateien aus Anhang A2, dazu web/lib/orte.ts, web/lib/admin/events.ts, web/lib/admin/empfehlungen.ts und die
Orte-Bearbeitung im Admin).
Beantworte dieselben sechs Fragen wie in Anhang A2 (baubar, Widersprüche, fehlende Schritte, Zahlen, Sicherheit und
Datenschutz, Abnahme). Prüfe besonders, ob die Korrekturen 18–24 neue Widersprüche erzeugen (z. B. die Python-Näherung
in E11 gegen istAusblickEvent, ausblick_highlight in allen Stellen, persönliche Punkte ohne Haus-Interesse gegen die
Gründe im Mockup).
Bericht: Abschnitt „Zweite Vollprüfung“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md anhängen,
Befunde ab 25 mit Schwere (hoch/mittel/niedrig), Planstelle bzw. Datei:Zeile und Vorschlag; am Ende
„baubereit: ja/nein“.
```

## Anhang A4 – Dritte Vollprüfung (vor dem Bau)

```text
Dritte Vollprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf
(C:\Claude_DDD), Stand nach den Befunden 1–28. Prüfe wieder den GANZEN Plan von vorn bis hinten wie in Anhang A2 und
A3 – jede Entscheidung E1–E21, Abschnitt 4 (Wert, persönliche Punkte), alle Schritte 0–8 mit 2b, 5b und 6b, Abnahme
1–16, Risiken, Historie –, nicht nur die neuen Stellen. Nichts ändern außer deinem Bericht, nicht pushen. Grundlage
CLAUDE.md. Lies vollständig die Design-Referenz docs/mockups/ausblick-highlights-2026-12-18.html (Markup, CSS, JS),
docs/plan-kalender-export-2026-12-18.md, docs/highlights/*.csv und deinen Bericht
docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md, und halte jede Aussage gegen den Code (mindestens die
Dateien aus Anhang A2 und A3).
Beantworte dieselben sechs Fragen wie in Anhang A2 (baubar, Widersprüche, fehlende Schritte, Zahlen, Sicherheit und
Datenschutz, Abnahme). Prüfe besonders, ob die Korrekturen 25–28 neue Widersprüche erzeugen: Vielfaltsgrenzen auch
für Redaktion „ja“ in E8, E9, Schritt 3 und Abnahme 11 gleich formuliert? Merkmal-Punkte wie in web/lib/fuer-dich.ts?
Kapazitätsfelder in STAMMDATEN_FELDER (web/lib/admin/orte.ts) ohne Konflikt mit bestehender Prüfung?
Bericht: Abschnitt „Dritte Vollprüfung“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md anhängen,
Befunde ab 29 mit Schwere (hoch/mittel/niedrig), Planstelle bzw. Datei:Zeile und Vorschlag; am Ende
„baubereit: ja/nein“.
```

## Anhang A5 – Nachprüfung vor dem Bau (Änderungen seit der dritten Vollprüfung)

```text
Nachprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf (C:\Claude_DDD)
vor dem Baustart. Deine dritte Vollprüfung (Anhang A4) ergab „baubereit: ja“. Seitdem hat sich geändert:
1. Befund 29: Redaktionszeile in Abschnitt 4 („ja → dabei, innerhalb der Vielfaltsgrenzen aus E8“).
2. Befund 30: Schritt 7 – kapazitaet_klasse S/M/L/XL oder leer (Kinos, Museen), eigene Prüfzweige in
   stammdatenPruefen für kapazitaet (ganze Zahl > 0 oder leer) und kapazitaet_quelle.
3. Ortsgrößen vom Auftraggeber entschieden: Castello 3.300 (XL; Betreiber nennt für den Innenraum 1.500, 3.300 von
   Drittportalen), zakk – Halle Klasse L (docs/highlights/kapazitaet-pruefung-2026-12-18.csv).
4. NEU E22 Sonderflächen (vom Auftraggeber übernommen), Grundlage docs/highlights/sonderflaechen-recherche-2026-12-18.csv
   (32 Flächen): (a) neue Spielstätten Rheinterrasse, Paul-Janes-Stadion, Open Air Park (Messeparkplatz P1, zusätzlich
   in ZUGPFERD_ORTE); (b) ZUGPFERD_TITEL (web/lib/ableitungen.ts) um eindeutige Namen erweitern (Frankreichfest,
   Rosenmontagszug, Düsseldorf-Marathon, Bürger-Schützenfest Neuss, Lichterfest Benrath, Bücherbummel, Henkel-Renntag,
   Open Source Festival, Düsseldorf Festival); (c) Band der Stadtereignisse ergänzen; Freiflächen werden keine Orte.
   Schritt 1 und Historie entsprechend ergänzt.
Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md.
Prüfe vor allem E22 gegen den Code und die Daten:
- Wirkt eine Erweiterung von ZUGPFERD_TITEL über die Highlights hinaus (Grundstufe, Plätze/Ranking, Für dich,
  Ausblick-Zugehörigkeit, Sitemap-Gruppe ausblick, Social)? Welche Nebenwirkungen, und braucht es eine eigene Liste nur
  für Highlights?
- Fehltreffer-Gefahr der neuen Titel gegen typische Event-Titel (z. B. „Marathon“-Lauftreffs, „Festival“ allgemein,
  Karnevalssitzungen mit „Rosenmontag“ im Namen) – sind die Muster eng genug, und ist der geplante Test ausreichend?
- Neue Orte: Wie kommen die heute ortlosen Events (z. B. 11 Termine „Rheinterrasse“ von d-live, PRINZ „Paul-Janes-Stadion“)
  an den neuen Ort – reicht die bestehende Ortszuordnung (Alias/Abgleich), oder fehlt ein Schritt (Nachzuordnung im
  Bestand, SQL)? Passt E18 (nur Events mit eigenem Bild) und istAusblickEvent (ortIds, grundstufe 3) dazu?
- Stadtereignisse (E12): passen die neuen Einträge zu Tabelle, Pflege und Regel „Termin nur mit Quelle“?
- Widerspricht E22 einer anderen Entscheidung (E8 Vielfalt, E10 Ortsklassen, E11 Bekanntheit, E18 Bild) oder einer
  Abnahme-Zeile? Fehlt eine Abnahme für E22?
- Sind die Änderungen 1–3 sauber und widerspruchsfrei?
Bericht: Abschnitt „Nachprüfung vor dem Bau“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md anhängen,
Befunde ab 31 mit Schwere (hoch/mittel/niedrig), Planstelle bzw. Datei:Zeile und Vorschlag; am Ende „baubereit: ja/nein“.
```

## Anhang A6 – Kurzprüfung vor dem Bau (Befunde 31–35 und E23)

```text
Kurzprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf (C:\Claude_DDD)
vor dem Baustart. Deine Nachprüfung (Anhang A5) ergab „baubereit: nein“ mit den Befunden 31–35. Seitdem geändert:
1. Befund 31: Rheinterrasse und Paul-Janes-Stadion werden NICHT über ZUGPFERD_ORTE Kandidaten, sondern über die neue
   Entscheidung E23 (siehe 6). Open Air Park zusätzlich in ZUGPFERD_ORTE mit „open air park“ und „messeparkplatz p1“.
2. Befund 32: event_orte-Schreibweisen der drei neuen Orte, Nachtrag per python -m pipeline.ort_zuordnung --sql,
   Stichprobe in Schritt 1.
3. Befund 33: Abnahme 17 (Sonderflächen) und 18 (große Häuser).
4. Befund 34: verankerte Titel-Muster in E22 (b) mit Negativfällen, Schritt 1.
5. Befund 35: Satz zur globalen Wirkung in E22.
6. NEU E23 (Auftraggeber): Ein Event ist auch Ausblick-Kandidat, wenn sein Ort die Größenklasse L oder XL hat
   (orte.kapazitaet_klasse), ohne Kleinformat, mit allen übrigen Bedingungen; Startseite unverändert (ZUGPFERD_ORTE
   und grundstufe bleiben). Umsetzung in Schritt 2 (istAusblickEvent bekommt die IDs der L/XL-Häuser über
   spielstaettenLaden; Aufrufer ausblickAuswahl, ausblickLaden, sitemap-gruppen.ts). Abschnitt 4 „Kandidaten“,
   Schritt 2b und Risiken angepasst.
Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md.
Prüfe:
- Sind 31–35 erledigt, ohne neue Widersprüche?
- E23 gegen den Code: web/lib/ausblick.ts (istAusblickEvent, ausblickLaden), web/lib/spielstaetten-daten.ts,
  web/lib/sitemap-gruppen.ts, web/lib/ableitungen.ts (grundstufe, KLEINFORMAT, istStamm), Startseiten-Box
  ausblickBox. Sind alle Aufrufer genannt? Ist der Rückfall ohne Spalte kapazitaet_klasse sicher? Wirkt E23 ungewollt
  auf Startseite, Für dich oder Social? Kollidiert E23 mit Plan Sitemap-Indexierung E4 (Gruppe ausblick vs. events,
  Serienregel) oder mit E11 (Python-Näherung der KI-Kandidaten – deckt sie L/XL-Häuser ab)?
- Passt die Kleinformat-Regel für E23 zu den Daten? Stichprobe: kommende Events an L/XL-Häusern ohne Zugpferd-Eintrag
  (Castello, Areal Böhler, Messe, Henkel-Saal, zakk – Halle, Wetthalle Neuss) – was würde durchrutschen, das kein
  Ausblick-Event sein sollte?
- Seitengröße (Schritt 2b) und Abnahme 18 realistisch?
Bericht: Abschnitt „Kurzprüfung vor dem Bau“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md anhängen,
Befunde ab 36 mit Schwere (hoch/mittel/niedrig), Planstelle bzw. Datei:Zeile und Vorschlag; am Ende „baubereit: ja/nein“.
```

## Anhang A7 – Letzte Kurzprüfung vor dem Bau (Befunde 36–38)

```text
Letzte Kurzprüfung des Bauplans docs/plan-ausblick-highlights-2026-12-18.md im Projekt DiesDasDüsseldorf
(C:\Claude_DDD). Deine Kurzprüfung (Anhang A6) ergab „baubereit: nein“ mit den Befunden 36–38. Seitdem geändert:
1. Befund 36: Der Auftraggeber hat entschieden, dass sich die Ausblick-Box der Startseite durch E23 ändern darf.
   E23 und Abnahme 18 sagen jetzt: Tipp, Plätze und Empfehlungen unverändert, Ausblick-Box folgt istAusblickEvent.
2. Befund 37: Die L/XL-IDs lädt eine eigene Funktion grosseOrtIdsLaden() in web/lib/spielstaetten-daten.ts;
   spielstaettenLaden bleibt unverändert; jeder Fehler der neuen Abfrage ergibt eine leere Menge, nie fehler: true
   (kein Sitemap-503). Test in Schritt 2.
3. Befund 38: Risiko „Große Häuser mit Kleinkram“ nennt Lesungen, Führungen, Kindertheater; Stichprobe in Abnahme 18.
Nichts ändern außer deinem Bericht, nicht pushen. Grundlage CLAUDE.md.
Prüfe nur: Sind 36–38 erledigt, ohne neue Widersprüche zu E2, E17, E18, E23, Schritt 2/2b/3 und Abnahme? Ist der
Ablauf in Schritt 2 mit grosseOrtIdsLaden() gegen web/lib/ausblick.ts, web/lib/sitemap-gruppen.ts und den Cache
(ORTE_CACHE_TAG, cacheLife) baubar?
Bericht: Abschnitt „Letzte Kurzprüfung vor dem Bau“ an docs/cursor-pruefung-plan-ausblick-highlights-2026-12-18.md
anhängen, Befunde ab 39 mit Schwere, Planstelle bzw. Datei:Zeile und Vorschlag; am Ende „baubereit: ja/nein“.
```

## Anhang A8 – Nachprüfung der Umsetzung (Befunde 1–8 vom 19.12.)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) auf dem lokalen Branch claude/highlights, ob die Befunde 1–8 aus
docs/cursor-pruefung-ausblick-highlights-2026-12-19.md richtig eingearbeitet sind (Plan
docs/plan-ausblick-highlights-2026-12-18.md, Abschnitt 5, Abweichung 16). Diff: git diff 24ddea1..claude/highlights.
Nichts ändern außer deinem Bericht, nicht pushen. Prüfe außerdem, ob die Änderungen etwas Neues kaputt machen –
besonders: web/lib/highlights-sensibel.ts ("use cache", Fehler nie kürzer als 5 Minuten gecacht, IDs nie in einer
Antwort), ausblickBox mit heute auch bei Schalter aus, 404 der Route bei Schalter aus, kernName (keine falschen Treffer).
Tests: cd web; npx vitest run; npx tsc --noEmit · Python: .\.venv\Scripts\python.exe -m unittest discover -s tests
Bericht als Abschnitt „Nachprüfung“ an docs/cursor-pruefung-ausblick-highlights-2026-12-19.md anhängen, am Ende
„pushfähig: ja/nein“.
```

## Anhang A9 – Prüfung des Umbaus „Ausblick zweigeteilt“ (Abschnitt 7b, 22.12.)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) auf dem lokalen Branch claude/highlights den Umbau der Seite
/ausblick nach docs/plan-ausblick-highlights-2026-12-18.md, Abschnitt 7b (U1–U8), Mockup
docs/mockups/ausblick-zweigeteilt-2026-12-22.html (Variante B mit Sprungleiste aus C). Diff: git diff 8f62ed9..claude/highlights.
Nichts ändern außer deinem Bericht, nicht pushen. Prüfe mindestens:
1. web/app/ausblick/page.tsx: Aufbau U1–U8, Schalter aus bzw. Highlights nicht ladbar = Seite wie vorher (U8),
   Titel/Metadaten/JSON-LD, Überschriften-Hierarchie (h1, h2, Monate h3), keine doppelte Liste.
2. web/components/ausblick-sprung.tsx: Anker ohne JavaScript, Hervorhebung beim Scrollen, --hl-oben-Messung am
   Eltern-Element, Aufräumen der Listener.
3. web/components/ausblick-highlights.tsx: <section> statt <details>, entfernter Chip/Hash-Code ohne Restbezüge,
   Ansicht-Speicherung (E15) und persönliche Highlights unverändert.
4. web/components/ausblick-filter.tsx (Slots vorne/zwischen entfernt) und web/app/globals.css (Bühne, Sprungleiste,
   klebende Leisten ohne Überdeckung, scroll-margin für #highlights/#alle-events, Dunkelmodus, Kontraste auf Navy).
5. Seitengröße /ausblick ≤ 150 kB gzip (gemessen 130,4 kB), Tests web/tests/ausblick-filter.test.tsx.
Tests: cd web; npx vitest run; npx tsc --noEmit; npm run build
Bericht: docs/cursor-pruefung-ausblick-zweigeteilt-2026-12-22.md, am Ende „pushfähig: ja/nein“.
```

## Anhang A10 – Nachprüfung Befunde 1–2 zum Umbau (22.12.)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) auf dem lokalen Branch claude/highlights nur, ob die Befunde 1 und 2
aus docs/cursor-pruefung-ausblick-zweigeteilt-2026-12-22.md richtig eingearbeitet sind (Diff: git diff 0be3239..claude/highlights)
und nichts Neues kaputt geht: mitHighlights() in web/app/ausblick/page.tsx (gleiche Bedingung für Metadaten und Seite,
gecacht, kein Laufzeitzugriff beim Vorrendern), Tests in web/tests/ausblick-filter.test.tsx, Schriftgrößen in
web/app/globals.css (Monats-h3 34 px ab 1200 px, Abschnittsüberschrift darüber). Nichts ändern außer dem Bericht,
nicht pushen. Tests: cd web; npx vitest run; npx tsc --noEmit; npm run build
Bericht als Abschnitt „Nachprüfung“ an docs/cursor-pruefung-ausblick-zweigeteilt-2026-12-22.md anhängen, am Ende
„pushfähig: ja/nein“.
```

## Anhang A11 – Prüfung Feinschliff U9/U10 (22.12.)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) auf dem lokalen Branch claude/highlights den Feinschliff U9/U10 aus
Abschnitt 7b von docs/plan-ausblick-highlights-2026-12-18.md (Diff: git diff 47f0fa1..claude/highlights). Schwerpunkte:
1. web/lib/ausblick-filter.ts und web/components/ausblick-filter.tsx: Mehrfachauswahl Kategorien × Monate (innerhalb
   „oder“, zwischen „und“), Lesen der Adresse (alte Links ?kategorie=x, unbekannte Werte), bereinigen(), Zahlen an den
   Chips, Chips ohne Treffer ausgeblendet, Ausblenden per Skript (Karten [data-kategorie], Monate [data-monat]);
   gleiches HTML auf Server und beim ersten Rendern (keine Hydration-Abweichung), ohne JavaScript volle Liste und echte
   Links; Highlights oben bleiben ungefiltert; Barrierefreiheit (role="group", aria-current, Tastatur).
2. web/app/ausblick/page.tsx: Monatsdaten für den Filter, data-monat, alte CSS-Regeln entfernt, Kopf .ab-hero nur mit
   Highlights; ohne Highlights (U8) Seite wie vorher.
3. web/app/globals.css: .ab-hero (hell und dunkel, Kontrast der Texte und Links), Filterzeilen am Handy.
4. Tests in web/tests/ausblick-filter.test.tsx; Seitengröße /ausblick (≤ 150 kB gzip).
Nichts ändern außer dem Bericht, nicht pushen. Tests: cd web; npx vitest run; npx tsc --noEmit; npm run build
Bericht nach docs/cursor-pruefung-ausblick-feinschliff-2026-12-22.md, Befunde mit Schwere, Datei:Zeile, Ersatztext, am
Ende „pushfähig: ja/nein“.
```

## Anhang A12 – Nachprüfung Befunde 1–2 zum Feinschliff (22.12.)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) auf dem lokalen Branch claude/highlights nur, ob die Befunde 1 und 2
aus docs/cursor-pruefung-ausblick-feinschliff-2026-12-22.md richtig eingearbeitet sind (Diff: git diff 02865f1..claude/highlights)
und nichts Neues kaputt geht: Kontraste .ab-hero in web/app/globals.css (hell und dunkel), Angleichen der Adresse und
Layout-Effekt in web/components/ausblick-filter.tsx (keine Schleife, Anker bleibt, ohne Parameter keine Änderung).
Nichts ändern außer dem Bericht, nicht pushen. Tests: cd web; npx vitest run; npx tsc --noEmit; npm run build
Bericht als Abschnitt „Nachprüfung“ an docs/cursor-pruefung-ausblick-feinschliff-2026-12-22.md anhängen, am Ende
„pushfähig: ja/nein“.
```

## Anhang A – Prüfauftrag für Cursor (Umsetzung, nach dem Bau)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) den Plan docs/plan-ausblick-highlights-2026-12-18.md und – sobald
gebaut – die Umsetzung (git diff origin/claude/setup-project-structure-5QNOf..HEAD). Nichts ändern außer deinem Bericht,
nicht pushen. Grundlage CLAUDE.md.
Lies zuerst Abschnitt 5 „Abweichungen beim Bau“; E19/E21 (Kalender-Export) sind bewusst zurückgestellt (Schritt 5b).
Der Bau liegt auf dem lokalen Branch claude/highlights (Commits seit 8366b8a), das SQL ist noch nicht ausgeführt: Prüfe
deshalb auch, dass alles ohne die neuen Spalten und ohne die Tabelle stadtereignisse wie bisher läuft (Rückfälle,
Cache-Dauer der Fehlerfälle, keine 503 in Konto-Routen und Sitemap).
Prüfe besonders: Ausblick ab heute ohne Doppelungen mit der Event-Sitemap; Regel „nur mit eigenem Bild“ (E18) und große
Häuser (E23) überall im Ausblick; klebende Leiste (E20) unter der Kategorie-Leiste auf Handy und Desktop; Highlight-Wert und Vielfalt (Tests,
Grenzfälle: Monat mit < 12 Kandidaten, nur Heimspiele, Redaktion ja/nein); Mischung 8 + 4 mit Auffüllen; Einwilligung
und sensible Events wie in lib/fuer-dich.ts; Route /api/konto/highlights (nur eingeloggt, kein Cache, keine fremden
Daten); Texte eingeloggt/nicht eingeloggt; Ansicht B Standard und gespeichert; Termine der Stadtereignisse nur mit
Beleg; SQL wiederholbar mit Kontrollblock und RLS; Schalter HIGHLIGHTS_AKTIV und HIGHLIGHT_KI_AUS; Barrierefreiheit
(Tastatur, Vorlesen, Kontrast) und Handy; Admin: Whitelists und Prüfregeln (ausblick_highlight, Kapazität,
Stadtereignisse), redaktion_felder und Protokoll, Service-Schlüssel nur nach Admin-Prüfung; pipeline/bekanntheit.py
(Kandidatenfilter nach E11, Kostenrahmen, Notaus); Datenschutzerklärung und Konto-Export (highlights_ansicht).
Tests: cd web; npx vitest run; npx tsc --noEmit; npm run lint (bekannte Altfehler: cookie-banner.tsx, deploy/jail-shim.cjs) · Python: .\.venv\Scripts\python.exe -m unittest discover -s tests
Bericht nach docs/cursor-pruefung-ausblick-highlights-<datum>.md, Befunde mit Schwere, Datei:Zeile, Ersatztext, am
Ende „pushfähig: ja/nein“.
```
