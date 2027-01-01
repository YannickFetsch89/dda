# Cursor-Prüfung: Ausstellungen Häuser 2, D10 und D11 (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commits `e48aaa9` (D10) und `7ed0fc8` (D11). Grundlage: `docs/plan-ausstellungen-haeuser-2-2026-12-22.md`, Anhang D D10 und D11. Kein Code geändert. `tests.test_haus_ausstellung_kategorie` lief grün (6 Tests), `web/tests/ortsseiten.test.ts` ebenfalls (22 Tests). Den Bestand der sichtbaren Laufzeiten ohne Uhrzeit habe ich nur gelesen.

**Ergebnis:** ein Befund mittel, ein Befund niedrig. pushfähig: nein.

## Was hält

### D10: Haus-Ausstellung bleibt kultur

`ist_haus_ausstellung` verlangt Kategorie kultur, `datum_bis` nach `datum`, keine Uhrzeit und `quellen_rang(...) == HAUS` (`pipeline/categorizer.py:192–204`). Die Kategorisierung schreibt die KI-Kategorie dann nicht, loggt „Kategorie bleibt kultur (Ausstellung eines Hauses)“ und speichert Beschreibung und `ist_wiederkehrend` weiter (`:346–348`, `:337–340`). Der Reisefilter steht danach unverändert (`:358–367`). Eine redaktionell geschützte Kategorie bleibt schon über `redaktion_felder` stehen (`:345`).

Beide Ladeabfragen lesen jetzt `uhrzeit` und `quelle_url` (`:244`, `:271`). Ohne `uhrzeit` wäre jede Haus-Laufzeit „ohne Uhrzeit“, auch ein Termin mit Beginn. `quellen_rang` erkennt Rausgegangen am Namen oder an `rausgegangen.de` in der URL und liefert dann Rang 5 (`pipeline/quellen_rang.py:152–154`, `:178–179`). Eine gespeicherte Hauszeile ohne `_scraper` geht über `quelle_name` in `RANG_GESPEICHERT` (`:183–184`, `:135–136`); die Namen der Häuser stehen dort mit Rang 1, darunter „Insel Hombroich“, „Gerhart Hauptmann Haus“, „Aquazoo Löbbecke Museum“ und „Roncalli's Apollo Varieté“ (`:84–85`, `:94`, `:101`, `:82`). Unbekannte gespeicherte Namen haben Rang 3 und fallen nicht unter den Schutz.

Gegenfälle, die die KI weiter korrigieren darf: VisitDüsseldorf und Kulturportal (Rang 3), Rausgegangen per Name oder URL, Laufzeit mit Uhrzeit, `datum_bis` gleich `datum`, fehlendes Ende, Kategorie nicht kultur. Die Tests decken Sammelquelle, Rausgegangen-Name, Uhrzeit, eintägig, ohne Ende und andere Kategorie ab (`tests/test_haus_ausstellung_kategorie.py:20–31`) und prüfen, dass die erste Abfrage `uhrzeit` und `quelle_url` liest (`:67–71`). Beschreibung und Log sind im Lauf mit Mock geprüft (`:52–57`).

Familien-Ausstellungen mit Kategorie `family` fallen durch die Kultur-Bedingung. Im gelesenen Bestand gibt es keine sichtbare Laufzeit ohne Uhrzeit mit Kategorie `family`. Aquazoo setzt `family` bei Kinder/Familie im Titel (`scraper/tier2/aquazoo.py:69–71`) und übernimmt ein Ende nur, wenn es nach dem Beginn liegt (`:131–133`).

### D11: Ortsseite teilt Laufzeiten

`programmTeilen` legt jede geladene Zeile in genau eine Liste (`web/lib/spielstaetten.ts:150–159`):

- Laufzeit mit Beginn ≤ heute → „Läuft gerade“
- Laufzeit mit Beginn nach heute und ≤ `grenze` → „Eröffnet bald“
- keine Laufzeit (`datum_bis` fehlt oder `datum_bis` ≤ `datum`) und Beginn ≤ `grenze` → Termine
- Beginn nach `grenze` → Ausblick, auch eine spätere Laufzeit

`grenze` ist Tag 60 (`web/app/orte/[slug]/page.tsx:149`). Beginn = heute landet unter „Läuft gerade“, Beginn = `grenze` unter „Eröffnet bald“, `datum_bis` = `datum` zählt als Termin. `programmLaden` liefert nur Zeilen mit `datum` ≥ heute oder `datum_bis` ≥ heute, sortiert nach Beginn (`web/lib/spielstaetten-daten.ts:208–210`). Der Saal-Filter läuft vor der Aufteilung (`page.tsx:145`, `:66–67`). Die Kappung auf 60 Karten gilt weiter nur für die Terminliste (`:187`, `:192`). Die Zählung „N Termine“ bleibt die Länge der gefilterten Liste (`:156`). Der Leer-Hinweis erscheint nur, wenn weder Laufzeit noch „Eröffnet bald“ noch Termine da sind (`:190`).

`/ausstellungen` teilt ebenso: laufend bei Beginn ≤ heute, „Eröffnet bald“ bei späterem Beginn (`web/lib/landing-listen.ts:61–64`, `web/app/ausstellungen/page.tsx:84–86`). Der Test setzt Taras und eine am 01.01. beginnende Laufzeit unter „Läuft gerade“, Diary unter „Eröffnet bald“, den Vortrag zu den Terminen, die Laufzeit ab 03.03. und das Konzert in den Ausblick (`web/tests/ortsseiten.test.ts:185–197`).

## Befunde

### 1. mittel – Neue Apollo-Spielzeit bleibt kultur

D10 nimmt an, die Apollo-Shows stünden schon auf musik oder nightlife und seien deshalb nicht betroffen. Der Scraper schreibt aber `KATEGORIE_STANDARD = "kultur"`, `uhrzeit` None und bei einem Zeitraum `datum_bis` (`scraper/tier2/apollo_variete.py:42`, `:164–167`, `:177–178`). Rang ist HAUS. Eine neu gespeicherte Spielzeit erfüllt damit `ist_haus_ausstellung`, solange die Kategorie noch kultur ist. Die Kategorisierung läuft nach dem Speichern (`main.py:382`) und lässt die KI-Kategorie dann nicht mehr zu (`pipeline/categorizer.py:346–348`). Die Show bleibt kultur.

Im Bestand ist „Club Tropicana“ (16.04.–11.07.2027, ohne Uhrzeit) schon nightlife, die Beschreibung ist der leere String. Die Kategorisierung lädt nur `beschreibung` null (`pipeline/categorizer.py:246`), diese Zeile kommt also nicht erneut dran. „Camden Chaos“ ist musik mit Beschreibung. „Leise rieselt der Schmäh“ ist kultur mit Beschreibung und wird ebenfalls nicht neu geladen. Betroffen ist die nächste Spielzeit, die der Scraper noch als kultur und ohne Beschreibung speichert. `SPIELZEIT_HAEUSER` enthält nur Apollo (`pipeline/deduplication.py:443`); ein `uhrzeit_hinweis` allein ändert die D10-Bedingung nicht. Die Tests haben keinen Fall für eine Haus-Laufzeit, die keine Ausstellung ist.

### 2. niedrig – „Eröffnet bald“ reicht weiter als auf /ausstellungen

D11 setzt „Eröffnet bald“ bis Tag 60 (`web/app/orte/[slug]/page.tsx:149`, `web/lib/spielstaetten.ts:156`). `/ausstellungen` nimmt kommende Ausstellungen nur in den nächsten `LANDING_TAGE` Tagen, also bis heute + 29 (`web/lib/landing.ts:12`, `web/lib/landing-listen.ts:58–64`). Die Aufteilung nach Beginn stimmt, der Zeitraum nicht. Eine Ausstellung mit Beginn an Tag 31 bis 60 steht auf der Ortsseite unter „Eröffnet bald“ und fehlt auf `/ausstellungen`, bis sie in das 30-Tage-Fenster rückt. Auf der Ortsseite geht sie nicht verloren.

## pushfähig: nein

## Nachprüfung

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `6814600`, gegen die Befunde 1–2 oben und Plan-Anhang D D12. Kein Code geändert. `tests.test_haus_ausstellung_kategorie` lief grün (7 Tests). `import pipeline.categorizer` und `import pipeline.deduplication` liefen in beiden Reihenfolgen ohne Zirkel.

**Befund 1 ist behoben.** `ist_haus_ausstellung` verlangt zusätzlich, dass `quelle_name` nicht in `SPIELZEIT_HAEUSER` steht (`pipeline/categorizer.py:207`). Die Menge enthält nur „Roncalli's Apollo Varieté“ (`pipeline/deduplication.py:443`), denselben Namen wie der Scraper (`scraper/tier2/apollo_variete.py:39`). Eine neue Apollo-Spielzeit mit Kategorie kultur, ohne Uhrzeit und mit `datum_bis` nach `datum` ist damit keine Haus-Ausstellung. Die Kategorisierung schreibt die KI-Kategorie wieder (`pipeline/categorizer.py:353–354`). Der Test „Spielzeit Apollo“ erwartet `ist_haus_ausstellung` falsch (`tests/test_haus_ausstellung_kategorie.py:28`), `test_spielzeit_wird_korrigiert` erwartet im Update `kategorie` musik (`:64–67`).

Wachhaus #24 bleibt geschützt: Quelle „Insel Hombroich“, `test_haus_ausstellung` bleibt wahr (`tests/test_haus_ausstellung_kategorie.py:17–18`). Eine Zeitfenster-Ausstellung eines Hauses bleibt ebenfalls geschützt. D12 nimmt nur `SPIELZEIT_HAEUSER` aus, nicht den Hinweis „Zeitfenster-Tickets“. Eine kultur-Laufzeit ohne Uhrzeit von „Kunstpalast Düsseldorf“ mit diesem Hinweis ergibt weiter wahr; dieselbe Laufzeit von VisitDüsseldorf bleibt wegen Rang 3 außerhalb des Schutzes. `ist_spielzeit` würde beide über den Hinweis als Spielzeit sehen (`pipeline/deduplication.py:454–463`), der Kategorie-Schutz tut das nicht.

Der neue Import ist `from pipeline.deduplication import SPIELZEIT_HAEUSER` (`pipeline/categorizer.py:18`). `deduplication.py` importiert `ortsnamen`, `stadtteil_mapper`, `unsichtbare_zeichen` und `quellen_rang` (`pipeline/deduplication.py:20–23`), nicht `categorizer`. `database/client.py` importiert `deduplication` (`:16`), `categorizer` holt von dort nur `get_supabase_client` (`pipeline/categorizer.py:16`).

**Befund 2 bleibt als bewusste Abweichung, die Begründung in D12 trägt.** Die Ortsseite setzt `grenze` auf heute + 60 für Termine, „Eröffnet bald“ und den Ausblick (`web/app/orte/[slug]/page.tsx:149`, `web/lib/spielstaetten.ts:156–158`). `/ausstellungen` nimmt kommende Ausstellungen nur bis heute + `LANDING_TAGE` − 1 (`web/lib/landing.ts:12`, `web/lib/landing-listen.ts:58`). Würde „Eröffnet bald“ auf der Ortsseite bei 30 Tagen enden, während Termine und Ausblick bei 60 bleiben, fiele eine Laufzeit mit Beginn an Tag 31–60 in keine der vier Listen: nicht „Läuft gerade“, nicht „Eröffnet bald“, kein Termin, noch nicht im Ausblick. Dieselbe Grenze wie die übrigen Termine der Ortsseite vermeidet diese Lücke. Auf der Ortsseite geht die Laufzeit nicht verloren; auf `/ausstellungen` erscheint sie erst im 30-Tage-Fenster.

Die beiden Befunde der ersten Prüfung sind damit erledigt. Kein neuer Befund.

**pushfähig: ja**
