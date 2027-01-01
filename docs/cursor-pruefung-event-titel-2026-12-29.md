# Cursor-Prüfung: Seitentitel der Eventseiten (Plan Search-Console-Befunde, Schritt 2)

Geprüft am 29.12.2026, nur gelesen. Stand `353eabb` („Cursor-Prüfauftrag Event-Titel: Testzahl“) auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Umsetzung in `144955f`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Kein Code geändert, nichts committet, nichts gepusht. Maßstab: „pushfähig: ja“ nur ohne offene Befunde hoch oder mittel.

## Umfang

Geänderte Dateien der Umsetzung: `web/lib/event-titel.ts`, `web/tests/event-titel.test.ts`, `web/lib/seo.ts`, `web/lib/schalter.ts`, `web/app/event/[kategorie]/[slug]/page.tsx`. Gegenstück: E3, E4 und Schritt 2 in `docs/plan-search-console-befunde-2026-12-29.md`.

## Tests

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/event-titel.test.ts` | 34 Tests, grün |
| `npm test` in `web/` | 112 Dateien, 1.468 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` auf den fünf geänderten Dateien | ohne Befund |

`npm run build` war nicht verlangt und wurde nicht ausgeführt. Die Live-Stichprobe aus dem Prüfauftrag der Sitzung wurde hier nicht wiederholt; die Prüfung ist lokal gegen Plan und Code.

## Prüffragen

### 1. `seitenTitelEvent` gegen E3 und E4

Die Funktion setzt `anzeigeTitel`, schreibt Versalien nur für den Seitentitel um und hängt Datum und Ort nach E3 an.

- Ein Tag im Jahr des Pool-Tags: `4.12.`. Anderes Jahr: `4.1.2027` bzw. nach dem Jahreswechsel `4.12.2026`.
- Zeitraum im selben Jahr: `4.12.–11.12.`. Liegt der ganze Zeitraum in einem anderen Jahr: `4.1.–11.4.2027` bzw. `4.12.–11.12.2026`.
- Jahreswechsel: `28.12.2026–3.1.2027` und `20.11.2026–6.1.2027`.
- Ende offen: `ab 4.12.`, mit Jahr `ab 1.2.2027`. Das vorläufige `datum_bis` erscheint nicht.
- Ort: nur das ganze Wort Düsseldorf, Duesseldorf und Dusseldorf fällt weg. „Düsseldorfer“ bleibt. Randtrenner fallen weg. Bleibt nichts, endet der Titel nach dem Datum. Die acht Planzeilen der Ortstabelle treffen zu.
- Vergleich wortweise, Satzzeichen und Bindestrich als Leerzeichen. „Hof“ steckt nicht in „Bahnhof“, „FFT“ steht als Wort in „FFT-Nacht“. Kurze Ortsnamen unter fünf Buchstaben treffen bei dieser Wortregel nur als ganzes Wort; eine eigene Längengrenze steht nicht im Code, das Ergebnis der Planregel bleibt gleich.
- `ortIstOnline`: Ort wird `Online`. Steht „Online“ schon im Titel, fällt der Zusatz weg. Ein Saal, der nur im Titel „digital“ heißt, bleibt Ort.
- Abgesagt: `Abgesagt:` vorn. Beginnt der Titel schon mit „abgesagt“, bleibt der Zusatz einfach.
- Länge: über 60 Zeichen ohne Marke fällt zuerst der Ort, dann wird der Eventtitel an einer Wortgrenze mit „…“ gekürzt. Datum und „Abgesagt:“ bleiben.
- E4: die Plantabelle trifft zu. `KISS` bleibt. Gemischte Titel bleiben. `K20` bleibt. `DJ` und `XXL` bleiben. `LUDWIG II` wird `Ludwig II`.

Zusätzlich entfernt die Funktion U+00AD, U+200B und U+FEFF aus dem Seitentitel. H1 und Open Graph behalten den bisherigen `anzeigeTitel`. Das ändert den Plan nicht.

Quellentitel, die „Düsseldorf“ selbst tragen, behalten das Wort. E3 lässt den Eventnamen aus `anzeigeTitel` und streicht die Stadt nur im Ortsnamen. `anzeigeTitel` entfernt weiter nur ein „Düsseldorf“ am Titelende.

### 2. Regex-Fallen

- `DUESSELDORF_WORT` trägt `giu`. Lookbehind und Lookahead auf Buchstabe oder Ziffer greifen: „Düsseldorfer“ bleibt, „xDüsseldorf“ bleibt, „DÜSSELDORF“, „DUESSELDORF“ und „Dusseldorf“ fallen weg. „Tonhalle, Düsseldorf“ und „Düsseldorf: Stadtmuseum“ werden zu „Tonhalle“ bzw. „Stadtmuseum“.
- `ROEMISCH` trifft den leeren String. `wortUmschreiben` bricht vorher ab, wenn nach dem Entfernen der Satzzeichen nichts übrig ist. „I“, „V“, „X“, „II“, „IV“, „IX“ und „XX“ bleiben groß. „XXI“, „IIII“, „MIX“, „C“ und „L“ sind keine Treffer. „MIX & MATCH“ bleibt der Plantest.
- Innerer Punkt: das Muster verlangt Buchstabe oder Ziffer auf beiden Seiten. „ST. MARTIN“ und „DR. JEKYLL“ werden `St. Martin` und `Dr. Jekyll`. „K.I.Z“, „U.S.A.“ und „A.C.A.B“ bleiben ganz. „AC/DC“ bleibt ganz. Ein Stück mit Schrägstrich bleibt nach dem Plan als Ganzes stehen, auch „AC/DC-TRIBUTE“.
- Anführungszeichen: „„HAMLET““ wird „„Hamlet““, `"HAMLET" LIVE` wird `"Hamlet" Live`. Der erste Buchstabe wird groß, die Zeichen bleiben.
- Apostroph: siehe Befund 1.

### 3. `socialTitel` für andere Seiten

`seitenMetadaten` nimmt `socialTitel ?? titel`. Ohne das Feld bleiben Open Graph, Twitter und der Standard-Alt-Text beim Seitentitel. Der bestehende Test in `seo-a1.test.ts` erwartet weiter den Alt-Text „Markt“. Nur die Eventseite setzt `socialTitel`, und zwar auf den kurzen `anzeigeTitel`.

### 4. Cache

`eventMetaDaten` liegt unter `cacheLife("seite")`: neu nach 10 Minuten, verworfen nach 14 Tagen. `heute` kommt aus dem Pool. Das Jahr kann bis zur Neuerzeugung vom Pool-Jahr abweichen. E3 nimmt das hin, weil Tag und Ort stimmen.

Admin-Änderungen am Event rufen `eventsVerwerfen` auf. Die Metadaten tragen `event-<id>`, `event-seite-<id>` und den Slug-Tag; diese Tags werden mit `{ expire: 0 }` verworfen. Der nächste Abruf baut den Seitentitel neu.

### 5. H1, JSON-LD, Listen, Social-Folien

Die H1 der Eventseite bleibt `anzeigeTitel` (`page.tsx`, die gespeicherte Seite, nicht `generateMetadata`). `eventJsonLd` setzt `name` weiter aus `anzeigeTitel`. Listen und Karten nutzen weiter `anzeigeTitel`. Social-Folien lesen den gespeicherten Folientitel und importieren `event-titel` nicht.

### 6. Schalter

`TITEL_VORLAGE_NEU` steht auf `true`. Aus setzt den Seitentitel wieder auf `anzeigeTitel`. Open Graph und Twitter bleiben beim kurzen Titel. Der Rückweg ist aus plus Deploy, wie in Schritt 2.

## Befunde

### 1. Apostroph bleibt im Versalien-Titel klein — niedrig

E4 zerlegt zuerst an Leerzeichen, danach an `–`, `-`, `:`, `&` und Klammern. Der Apostroph ist kein Trenner. `wortUmschreiben` macht nur den ersten Buchstaben groß. „O'BRIEN LIVE“ wird `O'brien Live`, „ROCK'N'ROLL“ wird `Rock'n'roll`. Für die genannten Trenner und die Plantabelle stimmt die Umschrift. Namen mit Apostroph sind selten; der Seitentitel bleibt lesbar.

### 2. Kein Test für Neuss oder Ratingen — niedrig

Schritt 2 nennt Tests für Neuss/Ratingen. `web/tests/event-titel.test.ts` hat keinen solchen Fall. Die Ortsregel streicht nur „Düsseldorf“. „Globe Neuss“ bleibt als Ortsname stehen, eine Stadt wird nicht extra angehängt. Das entspricht den ausgeschriebenen Ortsregeln in E3.

## Nicht als Befund

- Die Fünf-Buchstaben-Grenze steht nicht als eigener Zweig im Code. Die Wortfolge liefert für die Planfälle dasselbe Ergebnis.
- `ROEMISCH` kann den leeren String treffen; leere Wörter erreichen die Prüfung nicht.
- Ein überzähliges oder fehlendes Jahr im Seitentitel um den Jahreswechsel ist in E3 hingenommen.

Keine Befunde hoch oder mittel.

pushfähig: ja

## Ergebnis der Prüfung (29.12.2026, Stand 353eabb)

„pushfähig: ja“, zwei niedrige Befunde, beide behoben:
1. Apostroph im Versalien-Titel: „O'BRIEN LIVE“ wurde „O'brien Live“. Jetzt wird der Buchstabe nach einem Apostroph groß,
   wenn davor genau ein Buchstabe steht („O'Brien“). „Ski's“ und „Rock'n'roll“ bleiben klein (Test).
2. Test für Neuss/Ratingen ergänzt: Der Ortsname bleibt, es wird keine Stadt angehängt.
