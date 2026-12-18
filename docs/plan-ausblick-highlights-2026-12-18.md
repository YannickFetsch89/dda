# Plan: Highlights im Ausblick

Stand 18.12.2026 · Status: **Bauplan, zur Cursor-Prüfung (Anhang A), danach Freigabe** · Design-Referenz: `docs/mockups/ausblick-highlights-2026-12-18.html` (verbindlich für Aufbau, Texte und Abläufe; Farben und Schriften aus `web/app/globals.css`)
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
| E8 | Vielfalt (Auftraggeber) | Je Monat höchstens **4** Highlights aus demselben Haus, höchstens **6** aus derselben Kategorie und höchstens 1 Heimspiel je Verein. Gleicher Titel am gleichen Ort erscheint nur einmal (Bündelung wie heute). |
| E9 | Redaktion (Vorschlag) | Neues Feld `events.highlight` (leer / ja / nein). „ja“ ist immer dabei und steht vor den anderen, zählt aber in die 12. „nein“ ist nie dabei. Pflege im Admin unter Events → Bearbeiten. |
| E10 | Ortsgrößen (Auftraggeber + Vorschlag) | Neue Spalten `orte.kapazitaet` (Zahl, ungefähr), `kapazitaet_klasse` (S/M/L/XL) und `kapazitaet_quelle` (belegt/geschätzt + URL). Startbestand aus der Recherche (241 Orte, 43 belegt), danach eine zweite, unabhängige Prüfung durch einen Agenten (`docs/highlights/kapazitaet-pruefung-2026-12-18.csv`). Der Auftraggeber sieht das Ergebnis vor der Freigabe durch, kontrolliert und ergänzt Fehlendes. Neue Spielstätten bekommen eine KI-Schätzung (Claude, „geschätzt“), korrigierbar im Admin unter Orte. Kinos und Museen bekommen keine Klasse, weil ihre Zahl keine Saalgröße ist. **Clubs** (`typ = club`, z. B. Stahlwerk, zakk, Kulturschlachthof, Ratinger Hof, Salon des Amateurs) und Kneipen mit Bühne (Pitcher) fehlen in der ersten Recherche, weil sie nur `typ = spielstaette` umfasste – sie werden in Schritt 1 nachgeholt. |
| E11 | Bekanntheit per KI (Vorschlag) | Neue Spalte `events.bekanntheit` (1–5): „Wie bekannt ist dieser Künstler oder dieses Event überregional?“ Gefragt wird in der bestehenden Kategorisierung (`pipeline/categorizer.py`, Haiku), nur für Kandidaten (Grundstufe ≥ 2, Tag 0–365). Einmaliger Nachlauf für den Bestand. Notaus `HIGHLIGHT_KI_AUS`. |
| E12 | Stadtereignisse (Auftraggeber + Vorschlag) | Neue Tabelle `stadtereignisse`. Pflege im Admin, Startbestand aus der Recherche. Ein Termin geht nur live, wenn eine Quelle ihn belegt, sonst steht „Termin folgt“ mit Monat. Die Einträge stehen als Band über den 12 Highlights und zählen nicht mit. Im Dezember verlinkt das Band auf den Weihnachtsmarkt-Guide (`link_intern`). Gibt es später ein passendes echtes Event (gleicher Name im Zeitraum), verlinkt das Band darauf. |
| E13 | Personalisierung (Vorschlag + Auftraggeber) | Gleiche Daten und Regeln wie „Für dich“ (`web/lib/fuer-dich.ts`): Interessen (Kategorien, Unterkategorien, Orte, Stadtteile) und Merkliste, nur mit Einwilligung (`profiles.personalisierung`). **Ähnliche gemerkte Events** zählen als eigenes Signal (Auftraggeber 18.12.): gemerkte Events in Zukunft **und Vergangenheit** (vergangene Events bleiben in der Datenbank, siehe „Erlebt“) zeigen, was passt. Ähnlich heißt: gleiche Reihe oder gleicher Künstler/Titelkern, gleiches Haus, gleiche Unterkategorie (Gewichte in Abschnitt 4). Sensible Events sind weder Eingabe noch Vorschlag. Jede persönliche Karte nennt einen Grund („Weil du Konzerte magst“, „Du hast Fortuna gemerkt“). |
| E14 | Technik (Vorschlag) | Die Seite bleibt für alle gleich und schnell: Die allgemeinen Highlights rendert der Server. Den persönlichen Teil holt der Browser nach, über eine neue Route `GET /api/konto/highlights` (ohne Cache, nur eingeloggt). So bleiben Canonical, Sitemap und Indexierung unverändert. |
| E15 | Ansicht merken (Auftraggeber) | Die gewählte Ansicht steht in `localStorage` (`ddd-highlights-ansicht`) und bei Nutzern mit Konto zusätzlich im Profil (`profiles.praeferenzen.highlights_ansicht`), damit sie auf allen Geräten gleich ist; beim Anmelden gewinnt der Wert aus dem Konto. Standard ist B. |
| E16 | Schalter (Vorschlag) | `HIGHLIGHTS_AKTIV` in `web/lib/schalter.ts`. Ist er aus, bleibt der Ausblick wie heute, nur mit Beginn im aktuellen Monat (E2). |
| E17 | Startseite (Auftraggeber) | Die Ausblick-Box der Startseite (6 Einträge, `ausblickBox`) kommt künftig aus den Stadt-Highlights, verteilt über die Monate wie heute. |
| E18 | Nur mit eigenem Bild (Auftraggeber) | Events ohne eigenes Bild (kein `bild_url` oder nur Symbolbild aus `web/public/fallback/`) erscheinen **nirgends im Ausblick**: weder in den Highlights noch in der Liste, auch nicht in der Startseiten-Box. Die Regel gehört in `istAusblickEvent` – damit ändert sich auch die Teil-Sitemap `ausblick` (Plan Sitemap-Indexierung E4); die Events bleiben über Entdecken, Ortsseiten und ihre eigene Seite erreichbar. Ein kaputtes Bild (Bild-Proxy 404) zählt wie kein Bild, soweit es bekannt ist. |
| E19 | Kalender-Export mit Auswahl (Auftraggeber) | Kein Abo (verworfen). „In meinen Kalender“ öffnet unter der Leiste eine Auswahl mit **„Alle Events markieren“** und **„Eigene Auswahl erstellen“** (dazu „Abbrechen“). Im Auswahlmodus öffnen Kacheln nicht ihr Event; ein Tipp legt ein halbtransparentes grünes Overlay „Für Kalender-Export markiert“ darüber, ein zweiter Tipp nimmt es wieder weg. Nach „Eigene Auswahl erstellen“ heißt der Knopf sofort **„Erstelle deine Auswahl“** (zurückhaltend gefärbt), und alle nicht markierten Kacheln bekommen einen leichten Graufilter mit „Wird nicht exportiert“ – so ist sichtbar, dass der Auswahlmodus läuft. Sobald ein Event markiert ist, heißt der Knopf **„Auswahl exportieren (n)“** (wird die letzte Markierung entfernt, wieder „Erstelle deine Auswahl“); exportiert werden nur die markierten Events als eine `.ics`-Datei (Bausteine aus `docs/plan-kalender-export-2026-12-18.md`). „Alle Events markieren“ markiert alle Events der aktuellen Ansicht (Übersicht: alle Monate; Galerie: der gezeigte Monat); danach lässt sich einzeln abwählen. Stadtereignisse mit „Termin folgt“ sind nicht exportierbar. |
| E20 | Klebende Leiste (Auftraggeber) | Am Handy (und am Desktop) klebt unter dem Website-Kopf eine Leiste: in der Galerie mit Ansichtsumschalter und „In meinen Kalender“, in der Übersicht zusätzlich mit der Monatsnavigation (Tipp springt zur Monatsspalte, der sichtbare Monat ist hervorgehoben). Die offene Export-Auswahl klebt mit. Der Abschnitt darf dafür kein `overflow: hidden` haben (`overflow: clip`). |
| E21 | Nach dem Export merken (Auftraggeber) | Nach dem Download fragt ein Dialog: „Im Kalender – auch merken?“ mit „Ja, merken“ (Standard-Fokus) und „Nein, danke“. Text je nach Anzahl („Soll er …“ / „Sollen sie …“ / „Sollen die 3 noch nicht gemerkten …“); schon gemerkte Events werden übersprungen. „Ja“ nutzt den bestehenden Merk-Weg (`web/lib/konto/merk-logik.ts`, `merk-store.ts`): mit Konto in die Konto-Merkliste (Regeln für sensible Events, Mindestalter und 500er-Grenze gelten unverändert; abgewiesene Events werden im Hinweis genannt), ohne Konto in die Geräte-Merkliste. Danach ein kurzer Hinweis („3 Events in deiner Merkliste“). Abbrechen per Esc oder Tipp daneben = „Nein“. |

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

Startgewichte, die nach dem ersten echten Lauf angepasst werden (Abnahme 6):

| Signal | Quelle | Punkte |
|---|---|---|
| Größe des Ortes | `orte.kapazitaet_klasse` | XL 40 · L 25 · M 10 · S 0 · unbekannt oder keine Spielstätte 5 |
| Grundstufe | `grundstufe()` | 3 → 15 · 2 → 5 |
| Bekanntheit | `events.bekanntheit` (KI) | (Stufe − 1) × 8, also 0–32 |
| Mehrere Quellen | Dublettenerkennung, Anzahl der Quellen (prüfen in Schritt 3, ob die Zahl schon gespeichert wird) | +5 je weitere Quelle, höchstens 15 |
| Mehrere Tage oder Serie | `datum_bis`, Bündelung | +5 |
| Redaktion | `events.highlight` | ja → immer dabei · nein → nie |

Ausgeschlossen bleiben abgesagte und abgelehnte Events, Stammformate, sensible Events und Events ohne eigenes Bild (E18). Bei Gleichstand gilt die
bestehende Beliebtheit (`nachBeliebtheit`).

**Persönliche Punkte** (nur mit Einwilligung, zusätzlich zum Wert): passende Kategorie 10, Unterkategorie 15, Haus aus
den Interessen 15, Stadtteil 5, **ähnliches gemerktes Event** (E13, Zukunft oder Vergangenheit): gleiche Reihe oder
gleicher Titelkern 30, gleiches Haus 15, gleiche Unterkategorie 10 – je Signal nur das stärkste. Ein Event, das der
Nutzer selbst schon gemerkt hat, bekommt den Grund „Gemerkt“ und belegt einen Platz.

**Stadt-Highlights** sind die besten nach diesem Wert. **Persönliche Highlights** sind Events mit Wert ab einer
Mindestschwelle (Vorschlag: 25), die zu den Interessen passen, sortiert nach Interessen-Punkten und dann nach Wert.

## 5. Schritte

| Nr. | Schritt | Inhalt |
|---|---|---|
| 0 | SQL | `database/ausblick_highlights_<datum>.sql`: Spalten an `orte` (E10) und `events` (`highlight`, `bekanntheit`), Tabelle `stadtereignisse` mit RLS (lesen öffentlich, schreiben nur Service-Rolle) und Kontrollblock. Führt der Auftraggeber aus. |
| 1 | Daten | Kapazitäten nach Prüf-Agent und Durchsicht durch den Auftraggeber importieren (E10). Stadtereignisse importieren, vorher jeden Termin gegen seine Quelle prüfen. Unsichere Termine (Rheinkirmes-Ende, Frankreichfest, Lichterfest) stehen bis zur Bestätigung als „Termin folgt“. |
| 2 | Ausblick ab heute, nur mit eigenem Bild | Regel E18 in `istAusblickEvent` (Tests). |
| 2b | Ausblick ab heute | `ausblickLaden` nimmt den Nahpool (Tag 0–60) und den Fernpool. Die Teil-Sitemap `ausblick` bleibt bei Tag 61–365, weil Tag 0–60 schon in der Sitemap der Events steht (Plan Sitemap-Indexierung E4). Tests anpassen. |
| 3 | Highlight-Wert und Auswahl | `web/lib/highlights.ts` (rein, getestet): Wert, Vielfalt, 12 je Monat, Mischung 8 + 4 mit Auffüllen. |
| 4 | Bekanntheit per KI | Frage in `pipeline/categorizer.py`, Notaus, Nachlauf für den Bestand, Python-Tests. Kosten schätzen und im Plan nachtragen. |
| 5 | Personalisierung | Route `/api/konto/highlights`. Nutzt die Logik von „Für dich“, Einwilligung, sensible Events und Gründe. Tests. |
| 6 | Darstellung | Filter-Chip, eingeklappter Abschnitt, Ansichten B und A, Umschalter mit Speichern, klebende Leiste (E20), Kalender-Export mit Auswahl (E19) und Merkliste-Frage (E21), Band der Stadtereignisse, Texte für eingeloggt und nicht eingeloggt, Handy und Desktop, helles und dunkles Design, Tastatur und Vorlesen. |
| 6b | Startseite | Ausblick-Box aus den Stadt-Highlights (E17). |
| 7 | Admin | Highlight ja/nein an Events, Kapazität an Orten, Seite „Stadtereignisse“. KI-Schätzung der Kapazität für neue Spielstätten. |
| 8 | Prüfung und Livegang | Cursor-Prüfung (Anhang A). Danach Deploy mit Schalter aus, Schalter an nach der Abnahme. |

## 6. Abnahme

1. Der Ausblick beginnt im aktuellen Monat. Die Teil-Sitemap `ausblick` ist unverändert.
2. Der Abschnitt ist eingeklappt. Der Chip „★ Highlights“ klappt ihn auf und springt hin.
3. Ohne Login: neutrale Texte, keine Gründe, Hinweis auf das Konto. Mit Login und Einwilligung: persönliche Texte,
   bis zu 8 Karten mit Grund und der Rest als Stadt-Highlights. Insgesamt nie mehr als 12 je Monat.
4. Kein Event ohne eigenes Bild im Ausblick, in den Highlights oder in der Startseiten-Box (E18).
5. Kalender-Export: Auswahl wie E19 (Graufilter und „Erstelle deine Auswahl“ sofort nach dem Tipp), Frage nach der
   Merkliste wie E21 (mit und ohne Konto, mit einem sensiblen Event ohne Einwilligung), die Datei öffnet sich in Apple-Kalender, Google Kalender und Outlook mit
   richtigen Zeiten. Die Leiste klebt am Handy wie E20.
6. Die Ansicht B ist Standard. Ein Wechsel zu A bleibt nach Neuladen und in der App erhalten.
7. Japan-Tag, Rheinkirmes, Karneval und die Weihnachtsmärkte erscheinen im Band ihres Monats. Termine stehen nur mit
   Beleg, sonst „Termin folgt“.
8. Stichprobe Januar bis Juni durch den Auftraggeber: Sind die Stadt-Highlights die Events, die man erwartet?
   Gegebenenfalls Gewichte anpassen.
9. Tests (vitest, Python), `tsc` und Lint sind grün. Handy und Desktop sind geprüft.

## 7. Risiken und Rückweg

- **Schätzungen:** Fehlende oder falsche Größen verzerren die Auswahl. Die Redaktion kann mit „ja“ und „nein“
  übersteuern, und die Größe ist im Admin korrigierbar.
- **KI-Bekanntheit irrt bei unbekannten Namen:** Das Signal ist eins von mehreren und auf 32 Punkte begrenzt.
- **Sommer und Herbst sind dünn**, weil die Quellen wenig weit voraus melden. Das Band der Stadtereignisse füllt
  diese Monate. Leere Monate zeigen einen ehrlichen Hinweis.
- **Rückweg:** Schalter `HIGHLIGHTS_AKTIV` aus. Die neuen Spalten stören nicht, wenn sie leer sind.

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

## Anhang A – Prüfauftrag für Cursor (Umsetzung, nach dem Bau)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) den Plan docs/plan-ausblick-highlights-2026-12-18.md und – sobald
gebaut – die Umsetzung (git diff origin/claude/setup-project-structure-5QNOf..HEAD). Nichts ändern außer deinem Bericht,
nicht pushen. Grundlage CLAUDE.md.
Prüfe besonders: Ausblick ab heute ohne Doppelungen mit der Event-Sitemap; Regel „nur mit eigenem Bild“ (E18) überall im Ausblick; Kalender-Auswahl (E19) und klebende Leiste (E20); Highlight-Wert und Vielfalt (Tests,
Grenzfälle: Monat mit < 12 Kandidaten, nur Heimspiele, Redaktion ja/nein); Mischung 8 + 4 mit Auffüllen; Einwilligung
und sensible Events wie in lib/fuer-dich.ts; Route /api/konto/highlights (nur eingeloggt, kein Cache, keine fremden
Daten); Texte eingeloggt/nicht eingeloggt; Ansicht B Standard und gespeichert; Termine der Stadtereignisse nur mit
Beleg; SQL wiederholbar mit Kontrollblock und RLS; Schalter HIGHLIGHTS_AKTIV und HIGHLIGHT_KI_AUS; Barrierefreiheit
(Tastatur, Vorlesen, Kontrast) und Handy.
Tests: cd web; npx vitest run; npx tsc --noEmit · Python: .\.venv\Scripts\python.exe -m unittest discover -s tests
Bericht nach docs/cursor-pruefung-ausblick-highlights-<datum>.md, Befunde mit Schwere, Datei:Zeile, Ersatztext, am
Ende „pushfähig: ja/nein“.
```
