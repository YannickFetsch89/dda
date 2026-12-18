# Plan: Highlights im Ausblick

Stand 18.12.2026 · Status: **Entwurf, wartet auf Freigabe** · Mockup: `docs/mockups/ausblick-highlights-2026-12-18.html`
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
| E4 | Darstellung (Auftraggeber) | Zwei Ansichten zum Umschalten: **B „Jahresplaner“** (Monate als Spalten, Standard) und **A „Plakatwand“** (Monatsreiter, bis zu 12 Plakate). Die zuletzt gewählte Ansicht wird gespeichert (E15). Variante C entfällt. |
| E5 | Texte (Auftraggeber) | Eingeloggt: „Deine persönlichen Highlights“, darunter „Große Events der kommenden Monate in Düsseldorf“. Nicht eingeloggt oder ohne Einwilligung: „Highlights in Düsseldorf“, darunter „Große Events der kommenden Monate“. Keine Vorschaubilder im Kopf. |
| E6 | Ohne Login (Auftraggeber + Vorschlag) | Ohne Login gibt es keine Gründe und keine Kennzeichnung „passt zu dir“. Statt der Legende steht dort „Die größten Events jedes Monats. **Mit Konto** siehst du Highlights passend zu deinen Interessen.“ Der Hinweis erscheint nur bei `KONTEN_AKTIV`. Eingeloggt ohne Einwilligung zur Personalisierung: Inhalt wie ohne Login, aber der Hinweis verweist auf die Interessen-Einstellungen. |
| E7 | Highlight-Wert (Vorschlag) | Punkte je Event aus mehreren Signalen (Abschnitt 4). Kein einzelnes Signal entscheidet allein. |
| E8 | Vielfalt (Vorschlag) | Je Monat höchstens 2 Highlights aus demselben Haus, höchstens 4 aus derselben Kategorie und höchstens 1 Heimspiel je Verein. Gleicher Titel am gleichen Ort erscheint nur einmal (Bündelung wie heute). |
| E9 | Redaktion (Vorschlag) | Neues Feld `events.highlight` (leer / ja / nein). „ja“ ist immer dabei und steht vor den anderen, zählt aber in die 12. „nein“ ist nie dabei. Pflege im Admin unter Events → Bearbeiten. |
| E10 | Ortsgrößen (Auftraggeber + Vorschlag) | Neue Spalten `orte.kapazitaet` (Zahl, ungefähr), `kapazitaet_klasse` (S/M/L/XL) und `kapazitaet_quelle` (belegt/geschätzt + URL). Startbestand aus der Recherche (241 Orte, 43 belegt), nach Durchsicht durch den Auftraggeber. Neue Spielstätten bekommen eine KI-Schätzung (Claude, „geschätzt“), korrigierbar im Admin unter Orte. Kinos und Museen bekommen keine Klasse, weil ihre Zahl keine Saalgröße ist. |
| E11 | Bekanntheit per KI (Vorschlag) | Neue Spalte `events.bekanntheit` (1–5): „Wie bekannt ist dieser Künstler oder dieses Event überregional?“ Gefragt wird in der bestehenden Kategorisierung (`pipeline/categorizer.py`, Haiku), nur für Kandidaten (Grundstufe ≥ 2, Tag 0–365). Einmaliger Nachlauf für den Bestand. Notaus `HIGHLIGHT_KI_AUS`. |
| E12 | Stadtereignisse (Auftraggeber + Vorschlag) | Neue Tabelle `stadtereignisse`. Pflege im Admin, Startbestand aus der Recherche. Ein Termin geht nur live, wenn eine Quelle ihn belegt, sonst steht „Termin folgt“ mit Monat. Die Einträge stehen als Band über den 12 Highlights und zählen nicht mit. Im Dezember verlinkt das Band auf den Weihnachtsmarkt-Guide (`link_intern`). Gibt es später ein passendes echtes Event (gleicher Name im Zeitraum), verlinkt das Band darauf. |
| E13 | Personalisierung (Vorschlag) | Gleiche Daten und Regeln wie „Für dich“ (`web/lib/fuer-dich.ts`): Interessen (Kategorien, Unterkategorien, Orte, Stadtteile) und Merkliste, nur mit Einwilligung (`profiles.personalisierung`). Sensible Events sind weder Eingabe noch Vorschlag. Jede persönliche Karte nennt einen Grund („Weil du Konzerte magst“, „Du hast Fortuna gemerkt“). |
| E14 | Technik (Vorschlag) | Die Seite bleibt für alle gleich und schnell: Die allgemeinen Highlights rendert der Server. Den persönlichen Teil holt der Browser nach, über eine neue Route `GET /api/konto/highlights` (ohne Cache, nur eingeloggt). So bleiben Canonical, Sitemap und Indexierung unverändert. |
| E15 | Ansicht merken (Vorschlag) | Die gewählte Ansicht steht in `localStorage` (`ddd-highlights-ansicht`) und gilt auf dem Gerät, auch in der App. Standard ist B. |
| E16 | Schalter (Vorschlag) | `HIGHLIGHTS_AKTIV` in `web/lib/schalter.ts`. Ist er aus, bleibt der Ausblick wie heute, nur mit Beginn im aktuellen Monat (E2). |

### Fragen an den Auftraggeber

- **Q1 Kalender-Export:** „In meinen Kalender“ (.ics mit allen Highlights) gleich mitbauen oder in einer zweiten Stufe?
- **Q2 Ansicht geräteübergreifend:** Soll die gewählte Ansicht bei Nutzern mit Konto zusätzlich im Profil stehen, damit
  sie auf Handy und Rechner gleich ist? Vorschlag: nein, das Gerät reicht.
- **Q3 Ortsliste:** Schaust du die Kapazitäten der wichtigsten Häuser selbst durch (Vorschlag: alle L/XL und die als
  „geschätzt“ markierten M-Orte, etwa 40 Zeilen), oder übernehmen wir die Recherche so?
- **Q4 Aufräumen der Orte:** In der Ortsliste stehen Supermärkte, Läden, Cafés und 13 Stadtbüchereien als
  „Spielstätte“. Außerdem gibt es einen Doppeleintrag (Ghorban), der zakk-Hauptort fehlt und ein Café hat die
  Website einer Agentur. Eigene Aufgabe für die Orte-Sitzung?
- **Q5 Startseite:** Die Ausblick-Box auf der Startseite (6 Einträge) später auch aus den Highlights füllen?

## 4. Der Highlight-Wert

Startgewichte, die nach dem ersten echten Lauf angepasst werden (Abnahme 6):

| Signal | Quelle | Punkte |
|---|---|---|
| Größe des Ortes | `orte.kapazitaet_klasse` | XL 40 · L 25 · M 10 · S 0 · unbekannt 5 |
| Grundstufe | `grundstufe()` | 3 → 15 · 2 → 5 |
| Bekanntheit | `events.bekanntheit` (KI) | (Stufe − 1) × 8, also 0–32 |
| Mehrere Quellen | Dublettenerkennung, Anzahl der Quellen (prüfen in Schritt 3, ob die Zahl schon gespeichert wird) | +5 je weitere Quelle, höchstens 15 |
| Mehrere Tage oder Serie | `datum_bis`, Bündelung | +5 |
| Eigenes Bild | `bild_url`, kein Symbolbild | +5 (Highlights sollen gut aussehen) |
| Redaktion | `events.highlight` | ja → immer dabei · nein → nie |

Ausgeschlossen bleiben abgesagte und abgelehnte Events, Stammformate und sensible Events. Bei Gleichstand gilt die
bestehende Beliebtheit (`nachBeliebtheit`).

**Stadt-Highlights** sind die besten nach diesem Wert. **Persönliche Highlights** sind Events mit Wert ab einer
Mindestschwelle (Vorschlag: 25), die zu den Interessen passen, sortiert nach Interessen-Punkten und dann nach Wert.

## 5. Schritte

| Nr. | Schritt | Inhalt |
|---|---|---|
| 0 | SQL | `database/ausblick_highlights_<datum>.sql`: Spalten an `orte` (E10) und `events` (`highlight`, `bekanntheit`), Tabelle `stadtereignisse` mit RLS (lesen öffentlich, schreiben nur Service-Rolle) und Kontrollblock. Führt der Auftraggeber aus. |
| 1 | Daten | Kapazitäten nach Durchsicht importieren (Q3). Stadtereignisse importieren, vorher jeden Termin gegen seine Quelle prüfen. Unsichere Termine (Rheinkirmes-Ende, Frankreichfest, Lichterfest) stehen bis zur Bestätigung als „Termin folgt“. |
| 2 | Ausblick ab heute | `ausblickLaden` nimmt den Nahpool (Tag 0–60) und den Fernpool. Die Teil-Sitemap `ausblick` bleibt bei Tag 61–365, weil Tag 0–60 schon in der Sitemap der Events steht (Plan Sitemap-Indexierung E4). Tests anpassen. |
| 3 | Highlight-Wert und Auswahl | `web/lib/highlights.ts` (rein, getestet): Wert, Vielfalt, 12 je Monat, Mischung 8 + 4 mit Auffüllen. |
| 4 | Bekanntheit per KI | Frage in `pipeline/categorizer.py`, Notaus, Nachlauf für den Bestand, Python-Tests. Kosten schätzen und im Plan nachtragen. |
| 5 | Personalisierung | Route `/api/konto/highlights`. Nutzt die Logik von „Für dich“, Einwilligung, sensible Events und Gründe. Tests. |
| 6 | Darstellung | Filter-Chip, eingeklappter Abschnitt, Ansichten B und A, Umschalter mit Speichern, Band der Stadtereignisse, Texte für eingeloggt und nicht eingeloggt, Handy und Desktop, helles und dunkles Design, Tastatur und Vorlesen. |
| 7 | Admin | Highlight ja/nein an Events, Kapazität an Orten, Seite „Stadtereignisse“. KI-Schätzung der Kapazität für neue Spielstätten. |
| 8 | Prüfung und Livegang | Cursor-Prüfung (Anhang A). Danach Deploy mit Schalter aus, Schalter an nach der Abnahme. |

## 6. Abnahme

1. Der Ausblick beginnt im aktuellen Monat. Die Teil-Sitemap `ausblick` ist unverändert.
2. Der Abschnitt ist eingeklappt. Der Chip „★ Highlights“ klappt ihn auf und springt hin.
3. Ohne Login: neutrale Texte, keine Gründe, Hinweis auf das Konto. Mit Login und Einwilligung: persönliche Texte,
   bis zu 8 Karten mit Grund und der Rest als Stadt-Highlights. Insgesamt nie mehr als 12 je Monat.
4. Die Ansicht B ist Standard. Ein Wechsel zu A bleibt nach Neuladen und in der App erhalten.
5. Japan-Tag, Rheinkirmes, Karneval und die Weihnachtsmärkte erscheinen im Band ihres Monats. Termine stehen nur mit
   Beleg, sonst „Termin folgt“.
6. Stichprobe Januar bis Juni durch den Auftraggeber: Sind die Stadt-Highlights die Events, die man erwartet?
   Gegebenenfalls Gewichte anpassen.
7. Tests (vitest, Python), `tsc` und Lint sind grün. Handy und Desktop sind geprüft.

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

## Anhang A – Prüfauftrag für Cursor (Plan und Umsetzung)

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) den Plan docs/plan-ausblick-highlights-2026-12-18.md und – sobald
gebaut – die Umsetzung (git diff origin/claude/setup-project-structure-5QNOf..HEAD). Nichts ändern außer deinem Bericht,
nicht pushen. Grundlage CLAUDE.md.
Prüfe besonders: Ausblick ab heute ohne Doppelungen mit der Event-Sitemap; Highlight-Wert und Vielfalt (Tests,
Grenzfälle: Monat mit < 12 Kandidaten, nur Heimspiele, Redaktion ja/nein); Mischung 8 + 4 mit Auffüllen; Einwilligung
und sensible Events wie in lib/fuer-dich.ts; Route /api/konto/highlights (nur eingeloggt, kein Cache, keine fremden
Daten); Texte eingeloggt/nicht eingeloggt; Ansicht B Standard und gespeichert; Termine der Stadtereignisse nur mit
Beleg; SQL wiederholbar mit Kontrollblock und RLS; Schalter HIGHLIGHTS_AKTIV und HIGHLIGHT_KI_AUS; Barrierefreiheit
(Tastatur, Vorlesen, Kontrast) und Handy.
Tests: cd web; npx vitest run; npx tsc --noEmit · Python: .\.venv\Scripts\python.exe -m unittest discover -s tests
Bericht nach docs/cursor-pruefung-ausblick-highlights-<datum>.md, Befunde mit Schwere, Datei:Zeile, Ersatztext, am
Ende „pushfähig: ja/nein“.
```
