# Plan: Befunde der Search-Console-Analyse umsetzen

**Stand:** 29.12.2026, **freigegeben** (Antworten F1–F6 des Auftraggebers; dritte Cursor-Nachprüfung, Stand f13ee0f: „freigabefähig: ja“, keine Befunde)
**Grundlage:** `docs/analyse-search-console-2026-12-23.md` (Befunde 1–9)
**Sitzung/Branch:** Reihen-JSON-LD-Fork, `claude/reihen-jsonld`. Der Scraper-Schritt liegt im Scraper-Fork (siehe 3).

## 1. Anlass

Die Analyse vom 23.12. hat neun Befunde ergeben. Drei sind schon erledigt oder liegen beim Auftraggeber, einer gehört in einen
laufenden Plan. Dieser Plan ordnet alle neun zu und beschreibt die übrigen als einzeln abnehmbare Schritte. Jeder Schritt
geht vor dem Push in eine Cursor-Prüfung und wird einzeln deployt.

## 2. Zuordnung der neun Befunde

| # | Befund (Kurzform) | Wo | Stand |
|---|---|---|---|
| 1 | Google findet Events zu spät, 46 % der Event-Impressionen nach dem Termin | Hauptteil: Plan Crawl-Geschwindigkeit (Sitemap-Fork). Hier: Schritte 4 und 5 (interne Links) | laufend |
| 2 | Filter-Adressen im Index trotz `noindex` | Auftraggeber, Entfernen-Tool | **erledigt 29.12.** (`entdecken?`, `stadtteile?`) |
| 3 | Weicher Trennstrich (U+00AD) in 57 Schauspielhaus-Titeln | Scraper-Fork, Schritt 1 | offen |
| 4 | Seitentitel ohne Datum oder Stadt | dieser Plan, Schritt 2 | offen |
| 5 | Viele Einzeltermine konkurrieren (Nachtwächter u. a.) | dieser Plan, Schritt 6 (+ Magazin-Fork für Saisonartikel) | offen |
| 6 | „Veranstaltungen heute Düsseldorf“ auf Position 60–70 | dieser Plan, Schritt 3 | offen |
| 7 | Fremder Ranking-Tracker verzerrt die Zahlen | Auftraggeber: gespeicherter Filter in der Search Console | offen (2 Minuten) |
| 8 | Reihen-JSON-LD „startDate/location fehlt“ | erledigt (ff0b4bc). Rest: „name fehlt“ auf 2 Seiten, siehe Schritt 0 | Validierung offen |
| 9 | Sehr große HTML-Seiten (`/ausblick` 1,35 MB) | dieser Plan, Schritt 7 | offen |

Dazu Schritt 8: die Analyse am 10.01.2027 wiederholen und an diesem Plan messen.

## 3. Entscheidungen

Die Entscheidungen E1–E10 sind mit den Antworten des Auftraggebers vom 29.12. (F1–F6, Abschnitt 4) abgestimmt.

**E1 – Ein Schritt, ein Deploy.** Jeder Schritt ist für sich nützlich und wird für sich geprüft und deployt. Titeländerungen
auf tausenden Seiten sollen nicht mit anderen Änderungen zusammenfallen, damit Effekte in der Search Console zuzuordnen sind.

**E2 – Titel-Vorlagen statt Einzelpflege.** Die Titel kommen weiter aus Code-Vorlagen (`generateMetadata` je Seitentyp,
Rahmen `template: "%s · dies.das.düsseldorf"` in `web/app/layout.tsx`). Es gibt keine Admin-Felder für Titel.

**E3 – Eventtitel (F1, freigegeben 29.12.):** `<Titel> · <Tag>.<Monat>. · <Ort>`. Beispiel: `Bulle Wintermarkt · 4.12. · Bulle Bistro`,
dahinter wie bisher die Marke: `… · dies.das.düsseldorf`. Nur der Seitentitel (`<title>`, Google-Ergebnis, Browser-Tab)
ändert sich, nicht die sichtbare Überschrift.
- Keine Stadt im Titel (F1, Auftraggeber 29.12.), auch nicht Neuss oder Ratingen. Der Ortsname reicht; die Stadt steht
  auf der Seite und im JSON-LD (`addressLocality`).
- **Datum** wie auf der Seite (Cursor-Befund 1):
  - eintägig `4.12.`;
  - mehrtägig im selben Jahr `4.12.–11.12.` (über den Jahreswechsel siehe unten, zweite Nachprüfung, Befund 2);
  - bei `ende_offen` nur `ab 4.12.`, nie das vorläufige `datum_bis` (die Seite nennt es auch nicht);
  - liegt der Beginn (bzw. das Ende eines laufenden mehrtägigen Events) nicht im Jahr des Pool-Tags (`heute`), kommt das
    Jahr dazu: `4.1.2027`. Der Titel kann bis zum Neuladen der Seite um den Jahreswechsel bis zu 14 Tage ein überzähliges
    oder fehlendes Jahr zeigen; das ist hinnehmbar, weil Datum und Ort weiter stimmen.
  - Zeitraum über den Jahreswechsel: beide Daten mit Jahr, z. B. `28.12.2026–3.1.2027`. Liegt der ganze Zeitraum in einem
    anderen Jahr als `heute`, steht das Jahr nur am Ende: `4.1.–11.4.2027` (Nachprüfung, Befund 3).
- **Ort:**
  - **Ortsname für den Titel:** Aus dem Ortsnamen fällt nur das **ganze Wort** „Düsseldorf“ (ohne Rücksicht auf Groß-
    und Kleinschreibung, auch „Duesseldorf“/„Dusseldorf“). Abgeleitete Wörter wie „Düsseldorfer“ bleiben. Übrig bleibende
    Trenner am Rand („Tonhalle – Düsseldorf“, „Düsseldorf: Stadtmuseum“) werden entfernt. Bleibt nichts übrig (der Ort
    heißt nur „Düsseldorf“, ein Sammelname der Spielstättenliste), endet der Titel nach dem Datum ohne Ort. Nach F1 soll
    kein „Düsseldorf“ im Eventtitel stehen (zweite Nachprüfung, Befund 1).
  - **Schon im Titel?** Der Ort wird nur angehängt, wenn `anzeigeTitel` ihn nicht schon enthält. Verglichen wird
    **wortweise**, nicht als Teilstring: Titel und Ortsname für den Titel werden gleich normalisiert (klein, Umlaute
    ausgeschrieben, **jedes Satzzeichen einschließlich Bindestrich durch ein Leerzeichen ersetzt**) und an Leerzeichen
    in Wörter zerlegt. Der Ort gilt als enthalten, wenn seine Wortfolge vollständig, zusammenhängend und in derselben
    Reihenfolge im Titel steht. „Hof“ steckt also nicht in „Bahnhof“. Ortsnamen, die **nach dem Streichen** weniger als
    fünf Buchstaben haben, zählen nur bei genauer Wortgleichheit.
  - **Tests** (Titel / Ort → Ergebnis):

    | Titel | Ort | Ergebnis (ohne Marke) |
    |---|---|---|
    | Bahnhof-Party | Hof | Bahnhof-Party · 4.12. · Hof |
    | Jazz im zakk | zakk | Jazz im zakk · 4.12. |
    | FFT-Nacht | FFT | FFT-Nacht · 4.12. |
    | Konzert in der Tonhalle | Tonhalle Düsseldorf | Konzert in der Tonhalle · 4.12. |
    | Neujahrskonzert | Tonhalle Düsseldorf | Neujahrskonzert · 4.12. · Tonhalle |
    | Die Physiker | Düsseldorfer Schauspielhaus | Die Physiker · 4.12. · Düsseldorfer Schauspielhaus |
    | Die Physiker | Schauspielhaus Düsseldorf | Die Physiker · 4.12. · Schauspielhaus |
    | Stadtfest | Düsseldorf | Stadtfest · 4.12. |

    (Alle Beispiele mit einem Termin am 4.12. im Jahr des Pool-Tags, also ohne Jahreszahl. Die Längenregel kann den Ort bei
    langen Namen weiterhin streichen.)
  - nennt der Ortsname selbst „online“ (`ortIstOnline`), steht `Online` statt des Ortsnamens;
  - ein Saal, der nur im Titel „digital“ heißt, bleibt Ort (wie `ableitungen.ts` es heute schon unterscheidet).
- **Abgesagt:** `Abgesagt: <Titel> · 4.12. · <Ort>`, damit das Suchergebnis nicht wie ein stattfindender Termin wirkt.
- Länge: Ist der fertige Titel ohne Marke länger als 60 Zeichen, fällt zuerst der Ort weg, dann wird der Eventtitel gekürzt
  (an einer Wortgrenze, mit „…“). Datum und „Abgesagt:“ fallen nie weg.
- Der Titel wird nicht erfunden, nur zusammengesetzt (Datenregel „nie aus dem Titel erfunden“ bleibt).
- **Nur `<title>`:** `seitenMetadaten` (`web/lib/seo.ts`) übernimmt den Titel heute auch in `openGraph.title` und
  `twitter.title`. Für Eventseiten wird das getrennt: Open Graph und Twitter behalten den kurzen Titel (`anzeigeTitel`),
  weil geteilte Links ohne Datum besser lesbar sind (Cursor-Befund 9).

**E4 – Versalien (F2, freigegeben 29.12.):** Nur `<title>` (nicht H1, nicht Open Graph, nicht die Datenbank) bekommt bei
Titeln in Großbuchstaben eine normale Schreibweise. Beispiel: „BULLE WINTERMARKT“ → „Bulle Wintermarkt“.
Regeln (überarbeitet nach Cursor-Befund 2):
- **Wann:** Der Titel enthält keinen Kleinbuchstaben und mindestens fünf Buchstaben insgesamt. Gemischte Titel
  („STEREOPHONIC – Live“) bleiben unverändert.
- **Wie:** Zuerst wird der Titel nur an **Leerzeichen** zerlegt. Jedes Stück, das einen inneren Punkt oder Schrägstrich
  enthält („K.I.Z“, „AC/DC“), bleibt als Ganzes unverändert (Nachprüfung, Befund 1). Alle übrigen Stücke werden danach an
  `–`, `-`, `:`, `&` und Klammern weiter zerlegt. Diese Trenner bleiben, wie sie sind. Jedes Wort bekommt
  einen großen Anfangsbuchstaben und sonst Kleinbuchstaben, auch Artikel und kurze Wörter („DAS NEINHORN“ → „Das
  Neinhorn“). Deutsche Groß- und Kleinschreibung (Nomen vs. Verben) lässt sich so nicht treffen; großer Anfangsbuchstabe
  je Wort ist die bewusste, einheitliche Lösung.
- **Bleibt groß:**
  - Wörter mit Ziffer („K20“, „3D“);
  - Stücke mit innerem Punkt oder Schrägstrich („K.I.Z“, „AC/DC“), weil sie fast immer Abkürzungen oder Bandnamen sind
    (geprüft vor dem weiteren Zerlegen, siehe „Wie“). Mit Bindestrich geschriebene Namen („AC-DC“) werden wie zwei Wörter
    behandelt und zu „Ac-Dc“; das ist selten und hingenommen;
  - römische Zahlen aus I, V, X (bis „XX“): „LUDWIG II“ → „Ludwig II“;
  - eine feste Liste in `web/lib/` (z. B. `DJ`, `MC`, `DEG`, `NRW`, `ZDF`, `WDR`, `USA`, `UK`, `EU`, `KI`, `XXL`,
    `TV`, `VIP`), die bei Bedarf ergänzt wird.
- **Bewusst hingenommen:** Bandnamen, die absichtlich groß geschrieben werden („KISS“, „ABBA“, „SDP“), werden im
  Seitentitel umgeschrieben, wenn sie nicht auf der Liste stehen. Die Seite selbst zeigt sie weiter wie in der Quelle.
- **Tests** (Eingabe → Ergebnis):

  | Eingabe | Ergebnis |
  |---|---|
  | BULLE WINTERMARKT | Bulle Wintermarkt |
  | DAS NEINHORN | Das Neinhorn |
  | AC/DC TRIBUTE | AC/DC Tribute |
  | K.I.Z – LIVE | K.I.Z – Live |
  | DJ SET MIT DJ KOZE | DJ Set Mit DJ Koze |
  | LUDWIG II | Ludwig II |
  | KISS | KISS (unter fünf Buchstaben, bleibt) |
  | ABBA GOLD | Abba Gold |
  | STEREOPHONIC – Live | STEREOPHONIC – Live (gemischt, bleibt) |
  | K20 FÜHRUNG | K20 Führung |
  | MIX & MATCH | Mix & Match („MIX“ ist keine römische Zahl aus I, V, X) |

**E5 – Lokale und Orte: kein „Düsseldorf“ im Titel (F1, Auftraggeber 29.12.).** Die Namen der Lokale sind bewusst
vereinheitlicht: Zusätze wie „Restaurant“ oder „Düsseldorf“ wurden entfernt. Sie kommen auch nicht über den Seitentitel
zurück. „düsseldorf“ steht ohnehin im Markenanhang „· dies.das.düsseldorf“. Restaurants, Cafés, Kneipen, Clubs und
Orte bleiben unverändert. Mögliche Verbesserungen bei diesen Seiten liegen in der Beschreibung (`description`), nicht im
Titel; sie werden hier nicht umgesetzt.

**E6 – `/heute` (F3, freigegeben 29.12.: Seitentitel UND sichtbare Unterzeile):**
- Titel `Veranstaltungen heute in Düsseldorf – Mi., 23.12.`
- Sichtbar: Die H1 bleibt „Heute“ bzw. „Morgen“. Die Unterzeile mit Wochentag, Datum und Anzahl gibt es schon
  (`web/components/tagesplaner.tsx` Z. 87–90: „Mittwoch, 30. Dezember · 85 Events“ über `tagMonat`, geprüft 29.12.; der Seitentitel nutzt die kurze Form `Mi., 30.12.`). Sie wird nur um „in
  Düsseldorf“ ergänzt. Neu ist ein kurzer Satz mit zwei, drei Höhepunkten des Tages darunter.
- Seitentitel je Seite (Nachprüfung, Befund 5):
  - `/heute`: `Veranstaltungen heute in Düsseldorf – Mi., 30.12.`
  - `/morgen`: `Veranstaltungen morgen in Düsseldorf – Do., 31.12.`
  - `/wochenende`: `Wochenende in Düsseldorf – Tipps für 1.–3.1.` (H1 „Unser Wochenend-Programm“ bleibt; die Seite liest
    zusätzlich `searchParams` und bleibt dynamisch, das Datum kommt trotzdem aus dem Pool).
- `metadata` wird dafür zu `generateMetadata`. Titel, Unterzeile und Liste lesen **denselben** `eventPoolLaden()` und
  nehmen dessen `heute`. Es gibt kein eigenes `cacheLife` für die Metadaten, insbesondere nicht das 14-Tage-Profil
  `seite` der Eventseiten. So sind alle drei gleich alt: nach Mitternacht höchstens bis zum nächsten Pool-Takt
  (`revalidate` 600 s, spätestens `expire` 3600 s). `/tag/[datum]` dient nur als Muster für den Datumstext; dort kommt der
  Titel aus der Adresse (Cursor-Befund 3).
- Die Startseite bleibt die Markenseite mit unverändertem Titel.

**E7 – Vergangene Eventseiten führen weiter.** Der Hinweis „Dieses Event hat bereits stattgefunden“
(`web/components/abgelaufen-hinweis.tsx`) verlinkt heute nur `/entdecken`. Künftig nennt er in dieser Reihenfolge, was es gibt:
1. den nächsten Termin derselben Reihe,
2. den nächsten Termin am selben Ort,
3. sonst `/entdecken`.

Gesucht wird nur im Pool, den die vergangene Seite ohnehin lädt (60 Tage nach vorn, `web/lib/abgelaufen.ts`). Es entsteht
keine neue Datenbankabfrage. Die heutigen Empfehlungen (`kommendeEmpfehlungen`) sind verwandte Events, nicht zuverlässig
der nächste Termin derselben Reihe oder desselben Orts. Deshalb kommt eine eigene Auswahl dazu:
- zuerst derselbe `reihe`-Slug,
- dann derselbe Ort (normalisierter Ortsname),
- jeweils nicht abgesagt, frühester Termin.

Liegt der nächste Reihentermin hinter Tag 60, wird er nicht gefunden; dann greift Stufe 2 oder 3. Das ist bewusst so und
im Test abgebildet (Cursor-Befund 6).

**E8 – Sammelseiten für wiederkehrende Formate (F4, Variante A freigegeben 29.12.; vor dem Bau eigener Teilplan mit
Mockups):** Variante A sind Themenabschnitte auf vorhandenen
Kategorieseiten. Beispiel `/kategorie/stadtfuehrung`: kurzer Text je Format (Nachtwächter-, Krimi-, Kulinarik-, Brauhaus-
Touren) mit den kommenden Terminen. Es entstehen keine neuen Adressen, und die Seite gewinnt Inhalt. Variante B
(Magazin-Evergreen je Format) wird nur genutzt, wenn A nach dem 10.01. nicht wirkt.

**E9 – `/ausblick` verschlanken (F5: in diesem Plan, freigegeben 29.12.).** Zuerst messen, was die 1,35 MB ausmacht (sichtbares HTML vs. Datenblock).
Dann den Datenblock je Eintrag auf das Nötige kürzen. Spätere Monate werden nur dann erst beim Aufklappen geladen,
wenn das Kürzen nicht reicht. Das sichtbare Ergebnis bleibt gleich.

**E10 – Saisonale Inhalte behalten ihre Adresse (F6, Auftraggeber 29.12.).** Wiederkehrende Saison-Inhalte haben eine
feste Adresse ohne Jahreszahl. Zur neuen Saison werden nur Jahreszahl und Inhalte aktualisiert, die Adresse bleibt.
- **Magazin:** Die Regel geht an den Magazin-Fork. Sie betrifft aktuell nur `/magazin/silvester-in-duesseldorf-2026`, gilt
  aber künftig für alle saisonalen Beiträge. Wie die Adresse umgestellt wird (301 von der alten Adresse) und ab wann,
  entscheidet der Magazin-Fork mit dem Auftraggeber.
- **Weihnachtsmärkte:** bereits erfüllt, geprüft am 29.12. Die 18 Adressen `/guides/weihnachtsmaerkte/<slug>` enthalten
  keine Jahreszahl. Die Seiten bleiben nach dem Abschalten von `WEIHNACHTSMAERKTE_VERLINKT` erreichbar und in der Sitemap
  (`web/lib/schalter.ts`, Plan Weihnachtsmärkte E10). Sie bleiben indexierbar, weil `aktuelleSaison` die jüngste Saison
  liefert, auch wenn sie vorbei ist (`web/lib/weihnachtsmaerkte.ts:148`), solange Beschreibung und eine Saison mit
  Zeitraum und Wochenzeiten da sind. Die Sitemap enthält nur Seiten mit `istIndexierbar` (`web/lib/sitemap-gruppen.ts`),
  nicht jede erreichbare Adresse. Zur Saison 2027 wird nur eine neue Saison unter derselben Seite ergänzt. Während einer
  laufenden Saison trägt der Event-Name im JSON-LD das Jahr (`${o.name} ${s.jahr}`); nach dem Ende der Saison gibt es dort
  kein Event mehr (`web/lib/weihnachtsmaerkte-json-ld.ts`). Die Adresse hat in keinem Fall ein Jahr (Cursor-Befund 8).

## 4. Antworten des Auftraggebers (29.12.2026)

- **F1:** Kein „Düsseldorf“ in Event- oder Lokal-Titeln. Lokal- und Ortstitel bleiben unverändert (E5). Eventtitel nach E3
  mit Datum und Ort: `Bulle Wintermarkt · 4.12. · Bulle Bistro · dies.das.düsseldorf`.
- **F2:** Titel in Großbuchstaben im Seitentitel in normale Schreibweise umwandeln (E4).
- **F3:** Beides: Seitentitel mit Wochentag und Datum, sichtbare Unterzeile auf der Seite (E6).
- **F4:** Variante A umsetzen. Vorher ein eigener Teilplan mit Mockups zur Freigabe (Schritt 6).
- **F5:** `/ausblick` in diesem Plan verschlanken (Schritt 7).
- **F6:** Regel an den Magazin-Fork. Bei den Weihnachtsmarkt-Guides gilt sie auch, ist dort aber schon erfüllt (E10).

## 5. Schritte

### Schritt 0 – Ohne Code (Auftraggeber)

1. Search Console → Ereignisse → „Feld name fehlt“: die zwei Beispieladressen per „URL prüfen“ → „Live-URL testen“
   ansehen. Wenn live gültig: „Fehlerbehebung überprüfen“ starten. Wahrscheinliche Ursache: Abruf am 23.12. zwischen
   09:24 und 12:00 UTC, als `superEvent` ein reiner `@id`-Verweis war. Wenn live **nicht** gültig: beide Adressen an diese
   Sitzung geben.
2. Leistungsbericht: Filter „Suchanfrage enthält nicht: gedenk“ und „… düdodenk“ setzen. Die Ansicht als Lesezeichen
   speichern, denn die Search Console merkt sich Filter nur in der Adresse.

**Abnahme:** Validierung „name fehlt“ läuft oder ist bestanden. Die Lesezeichen-Ansicht zeigt die Zahlen ohne Tracker.

### Schritt 1 – Unsichtbare Zeichen in Titeln (Scraper-Fork)

- **Zentrale Bereinigung:** U+00AD (weicher Trennstrich), U+200B (Nullbreite-Leerzeichen) und U+FEFF aus `titel` und
  `beschreibung` entfernen. Das geschieht zentral, **bevor** gegen den Bestand abgeglichen und geschrieben wird, nicht nur
  im Schauspielhaus-Scraper. Sonst findet der erste Speicherabgleich (`.eq("titel", titel)`) die Zeile nicht, und der
  Slug-Schritt, der U+00AD schon verwirft, schreibt den unbereinigten Titel zurück (Cursor-Befund 4). Die genaue Stelle
  legt der Scraper-Fork fest, in Frage kommt der Einstieg in `database/client.py` vor dem Abgleich.
- **Vergleichsschlüssel:** Dieselbe Bereinigung kommt in alle Normalisierer, die heute mit `[a-z0-9]+` zerlegen:
  - `pipeline/deduplication.py`: `_woerter` (Z. 107, darüber `titel_kern`, `_titel_passt`, `bester_treffer`) und
    `titel_norm` (Z. 406);
  - `database/client.py`: `_titel_norm` (Z. 551).
  - weitere Stellen mit demselben Muster, die der Scraper-Fork prüft: `pipeline/beschreibung_quellen.py:67`,
    `pipeline/ortsnamen.py:110`, `pipeline/ort_zuordnung.py:59` (Ortsnamen; dort ist U+00AD seltener, die Bereinigung
    schadet aber nicht);
  - ausdrücklich **ausgenommen**: `scraper/orte/clubs_profil.py:467`. Es ist ein lokales Werkzeug für Club-Profile
    und nicht Teil des Scraper-Laufs; Club-Namen werden von Hand gepflegt (Nachprüfung, Befund 4).

  Am besten über eine gemeinsame Hilfsfunktion. Muster: `pipeline/reihen_zuordnen.py:49`. Test: „Das NEIN\u00adhorn“ und
  „Das NEINhorn“ ergeben in allen drei denselben Schlüssel.
- **Reihenfolge (verbindlich):**
  1. Code deployen (Scraper-Fork, nach Cursor-Prüfung).
  2. Erst danach führt der Auftraggeber `database/unsichtbare_zeichen_<datum>.sql` aus. Sie ist wiederholbar, hat einen
     Kontrollblock und bereinigt `events.titel` **und** `events.beschreibung`. Slugs bleiben unverändert, die Adressen
     ändern sich also nicht. Läuft die SQL vorher, kann der nächste Scraper-Lauf die Zeichen wieder schreiben.
  3. Dann den Dubletten-Nachlauf `python -m pipeline.dubletten_sql` laufen lassen. Zeilen, die erst durch die Bereinigung
     gleich werden (z. B. Schauspielhaus + Rausgegangen am selben Tag), führt er zusammen.

**Abnahme:** Kein kommendes Event enthält U+00AD, U+200B oder U+FEFF in `titel` oder `beschreibung` (Abfrage aus der
Analyse, um `beschreibung` erweitert). Der Seitentitel `/reihe/das-neinhorn-…` enthält das Zeichen nicht mehr. Der
Dubletten-Nachlauf meldet seine Zusammenführungen. Die Python-Tests sind grün.
**Rückweg:** Code: Revert. Die SQL entfernt nur unsichtbare Zeichen und braucht keinen Rückweg. Zusammenführungen des
Nachlaufs werden wie sonst über den Admin geprüft.

### Schritt 2 – Titel-Vorlagen (Befund 4)

- **Eventseiten** (`web/app/event/[kategorie]/[slug]/page.tsx`, `generateMetadata`): Titel nach E3 und E4. Die
  Bausteine kommen als reine Funktion in `web/lib/` (z. B. `seitenTitelEvent(e)`) mit Tests: kurz/lang, mehrtägig,
  Neuss/Ratingen, Versalien, Abkürzungen, `ende_offen`, abgesagt („Abgesagt: …“ vorn, F1).
- **Lokale:** keine Änderung (E5).
- ~~H1 der Filterseiten~~ entfällt: Die Guide-Stadtteilseiten haben schon „Clubs in der Altstadt“ als H1 und Titel
  (`web/components/guide-stadtteil.tsx`, Cursor-Befund 7).
- **Nicht ändern:** Open-Graph- und Twitter-Titel. Sie bleiben beim kurzen Titel, `seitenMetadaten` wird dafür um einen
  getrennten Social-Titel ergänzt (E3, Cursor-Befund 9).
- **Schalter:** `TITEL_VORLAGE_NEU` in `web/lib/schalter.ts` wird mit diesem Schritt neu angelegt (an). Aus heißt: der
  bisherige Titel `anzeigeTitel`.

**Abnahme:**
- vitest grün.
- Stichprobe von 20 Eventseiten live, darunter mehrtägig, `ende_offen`, abgesagt, Online, Neuss/Ratingen, Versalien:
  Titel nach Vorlage, höchstens etwa 60 Zeichen ohne Marke, kein doppelter Ort, `og:title` unverändert kurz.
- Nach 14 Tagen: CTR der Eventseiten auf Position 1–10 im Vergleich zu den 28 Tagen vor dem Deploy (ohne Tracker-Anfragen).

**Rückweg:** Schalter `TITEL_VORLAGE_NEU` aus + Deploy.

### Schritt 3 – `/heute`, `/morgen`, `/wochenende` (Befund 6)

- Seitentitel nach E6. Die H1 bleibt unverändert („Heute“, „Morgen“, „Unser Wochenend-Programm“). Die vorhandene
  Unterzeile bekommt „in Düsseldorf“. Neu darunter: ein Satz mit Höhepunkten (vorhandene Bekanntheit/Score) und
  Hinweisen auf „heute Abend“ und „kostenlos“ (Sprungmarken auf vorhandene Filter, keine neuen Adressen).
- Cache-Regel nach E6: ein gemeinsamer Pool für Titel, Unterzeile und Liste, kein eigenes `cacheLife`.

**Abnahme:** Kurz nach Mitternacht und eine Stunde danach live geprüft: Titel, Unterzeile und Liste zeigen jeweils
denselben Tag, nach spätestens einer Stunde den neuen. Die Liste ist sonst unverändert.
**Rückweg:** Revert des Commits; `/heute` hat dann wieder das feste `metadata`.
Nach 4 Wochen: Position der Anfragen „heute / veranstaltung heute / was ist los“ (Basis: Ø-Position 42).

### Schritt 4 – Vergangene Eventseiten führen weiter (Befund 1, Teil)

- Umsetzung nach E7 in `AbgelaufenHinweis`: Ziel und Text kommen aus der Eventseite, etwa „Nächster Termin: Sa., 16.1.“
  oder „Demnächst im zakk: …“.
- Gilt bis zum `noindex` nach 30 Tagen (unverändert).

**Abnahme:** Drei Fälle live, jeweils mit Termin innerhalb der 60 Tage des geladenen Pools: Reihe mit nächstem Termin,
Ort mit nächstem Termin, keins von beiden. Tests für die Auswahl, auch für „Reihentermin erst nach Tag 60“ und „nächster
Termin abgesagt“.
**Rückweg:** Revert; der Hinweis verlinkt dann wieder nur `/entdecken`.

### Schritt 5 – Interne Links auf kommende Events (Befund 1, Teil)

- Auf Guide-Detailseiten (Restaurants & Cafés, Kneipen & Bars, Clubs) mit zugeordnetem Ort gibt es einen Block
  „Demnächst hier“ mit bis zu drei kommenden Events. Nur wenn es welche gibt, sonst kein leerer Block.
- **Vorher prüfen:** Wie viele Guide-Lokale haben überhaupt kommende Events (Zuordnung Ort ↔ Lokal)? Unter etwa 20
  lohnt der Schritt nicht. Er entfällt dann und wird in der Historie vermerkt.

- **Cache:** Die Guide-Detailseiten gehören zu Gruppe 2 von Etappe B im Plan Crawl-Geschwindigkeit (E13). Wird
  Etappe B vorher umgesetzt, liegen diese Seiten im Seitenspeicher. Der Block braucht dann den Sammel-Tag `events` und die
  dort festgelegte Regel für gespeicherte Seiten, sonst zeigt er veraltete Termine (Cursor-Befund 5). Siehe Abschnitt 6.

**Abnahme:** Stichprobe live. Die Seiten bleiben schnell (TTFB wie vorher). Nach einer Event-Änderung im Admin zeigt der
Block den neuen Stand.
**Rückweg:** Revert; die Seiten sind dann wie vorher.

### Schritt 6 – Sammelabschnitte für wiederkehrende Formate (Befund 5)

**6a – Teilplan mit Mockups (vor jedem Code).** `docs/plan-sammelabschnitte-<datum>.md` enthält:
- welche Formate und wie sie erkannt werden (Titel- und Reihenmuster), mit Trefferzahlen aus der Datenbank;
- Mockups von Kategorieseite und Eventseite (Rückverweis), mobil und Desktop, im bestehenden Markenstil;
- Textentwürfe je Format zur Freigabe.

Gebaut wird erst nach Freigabe des Teilplans durch den Auftraggeber und nach Cursor-Prüfung.

**6b – Umsetzung** nach dem freigegebenen Teilplan:

- Nach E8/F4 auf `/kategorie/stadtfuehrung`: je Format ein Abschnitt mit Überschrift („Nachtwächterführung in
  Düsseldorf“), zwei, drei Sätzen eigener Text (redaktionell, nicht KI-erfunden, Fakten aus den Terminen) und den
  kommenden Terminen. Die Formate werden über Titel- und Reihenmuster erkannt. Die Liste der Formate steht als Konstante im Code.
- Die Eventseiten eines Formats verlinken zurück auf den Abschnitt (Anker).
- **Saisonartikel unter fester Adresse:** Das gehört zum Magazin-Fork (F6). Hier steht nur der Hinweis.

**Abnahme:** Abschnitte live, interne Links vorhanden. Nach 4 Wochen: Position für „nachtwächter… düsseldorf“
(Basis: 25–60, bis zu 21 Seiten) und Zahl der Seiten, die Google je Anfrage probiert.
**Rückweg:** Legt der Teilplan 6a fest (voraussichtlich Revert oder Schalter je Abschnitt).

### Schritt 7 – `/ausblick` verschlanken (Befund 9)

- Messung: Anteil von sichtbarem HTML und Datenblock, und welche Felder je Eintrag mitkommen.
- Datenblock kürzen nach E9. Die sichtbare Seite bleibt gleich (Abnahme mit Screenshot vorher/nachher).
- Danach die Startseite (460 KB) und `/heute` (310 KB) mit derselben Messung prüfen, nur bei klarem Gewinn mit umsetzen.

**Abnahme:** `/ausblick` unter 500 KB HTML (ungezippt). Filter und Highlights funktionieren unverändert. vitest grün.
**Rückweg:** Revert; die Seite ist dann wieder groß, aber funktionsgleich.

### Schritt 8 – Wiederholung am 10.01.2027

Dieselbe Auswertung wie am 23.12.:
- Seitentypen,
- Abstand zum Termin,
- URL-Prüfung je Teil-Sitemap (feste Stichprobe),
- Tracker herausgerechnet.

Das Ergebnis kommt als Nachtrag in `docs/analyse-search-console-2026-12-23.md`. Die Skripte werden dafür als lesendes
Werkzeug in `tools/` übernommen (Erweiterung von `tools/statistik.py`, z. B. Befehl `gsc-analyse`). Das ist mit dem
Sitemap-Fork abzustimmen, dem `tools/statistik.py` gehört.

**Abnahme:** Der Nachtrag liegt vor, mit denselben Kennzahlen wie am 23.12. und einer Spalte „Veränderung“. Ein Rückweg
entfällt, weil der Schritt nur liest. Auch der Rückweg von Schritt 6 steht erst im Teilplan 6a, weil vorher kein Code entsteht.

## 6. Reihenfolge und Abhängigkeiten

1. **Schritt 0** sofort (Auftraggeber).
2. **Schritt 1** (Scraper-Fork) parallel, unabhängig.
3. **Schritt 2** zuerst im Code: größter Hebel, wenig Risiko.
4. **Schritt 3**, danach **4**.
5. **Schritt 6** nach Freigabe von F4.
6. **Schritt 5** nur nach der Zählung. Und entweder **vor** Etappe B des Plans Crawl-Geschwindigkeit, oder danach mit den
   Cache-Tags der Guide-Details (Sammel-Tag `events`); das wird vor dem Bau mit dem Sitemap-Fork abgestimmt.
7. **Schritt 7** nach F5.
8. **Schritt 8** am 10.01.2027, unabhängig vom Stand.

Schritt 2 sollte nicht in denselben Tagen live gehen wie große Änderungen aus dem Plan Crawl-Geschwindigkeit, damit Effekte zuzuordnen sind (E1).
Schritt 1 hat eine feste Reihenfolge in sich: Code, dann SQL, dann Dubletten-Nachlauf.

## 7. Risiken

- **Titeländerungen:** Google schreibt Titel teils selbst um. Kurzfristig können Positionen schwanken. Gegenmittel:
  Messung nach 14 Tagen. Rückweg: alte Vorlage per Schalter `TITEL_VORLAGE_NEU` in `web/lib/schalter.ts` (neu in
Schritt 2).
- **Datum im Titel von `/heute`:** Ein veralteter Titel nach Mitternacht wirkt unseriös. Deshalb die gemeinsame
  Cache-Regel (E6) und der Test in Schritt 3.
- **Versalien:** Absichtlich groß geschriebene Bandnamen werden im Seitentitel umgeschrieben (E4, hingenommen; Liste
  ergänzbar).
- **Sammelabschnitte:** Eigener Text ist Redaktionsarbeit. Ohne Text bringt der Abschnitt wenig. Der Umfang je Format
  ist klein zu halten (2–3 Sätze).
- **Bestandskorrektur der Titel (Schritt 1):** Kann Dubletten sichtbar machen. Deshalb der Nachlauf.

## 8. Historie

- 29.12.2026: Entwurf auf Grundlage der Analyse vom 23.12. Befund 2 durch den Auftraggeber erledigt (Entfernen-Anträge
  `entdecken?`, `stadtteile?`; `/?` bewusst nicht, weil es die ganze Website entfernt hätte).
- 29.12.2026: F1 beantwortet: kein „Düsseldorf“ in Titeln. E5 auf „unverändert“ gesetzt, E3 ohne Stadt.
- 29.12.2026: F1b–F6 beantwortet (Abschnitt 4). E10 neu (Saison-Adressen). Schritt 6 mit vorgeschaltetem Teilplan und
  Mockups (6a). F6 an den Magazin-Fork weitergegeben. Weihnachtsmärkte geprüft, die Regel ist dort schon erfüllt.
- 29.12.2026: Cursor-Prüfung des Plans (Stand 6a62f47, „freigabefähig: nein“, 9 Befunde) eingearbeitet:
  E3 Sonderfälle (ende_offen, Jahr, abgesagt, Ort doppelt, Online, Social-Titel getrennt); E4 Regeln neu (wortweise,
  Trenner, Liste, römische Zahlen); E6 gemeinsamer Pool ohne eigenes cacheLife; Schritt 1 alle Normalisierer, feste
  Reihenfolge Code → SQL (Titel + Beschreibung) → `pipeline.dubletten_sql`; Abhängigkeit Schritt 5 ↔ Etappe B; E7 an den
  geladenen Pool gebunden; H1-Punkt in Schritt 2 gestrichen; E10 präzisiert; Rückweg je Schritt. Nachprüfung: Anhang B.
- 29.12.2026: Nachprüfung (Stand abf40a7, „freigabefähig: nein“, 5 Befunde) eingearbeitet: E4 zerlegt zuerst nur an
  Leerzeichen, Stücke mit Punkt/Schrägstrich bleiben ganz, Testtabelle mit Ergebnissen; E3 Ortsvergleich wortweise statt
  Teilstring, kurze Ortsnamen nur bei genauer Gleichheit; Jahr bei Zeiträumen über den Jahreswechsel; clubs_profil.py
  ausdrücklich ausgenommen; E6 Titel für `/morgen` und `/wochenende` festgelegt, H1 bleibt, Unterzeile gibt es schon;
  Abnahme Schritt 8. Zweite Nachprüfung: Anhang C.
- 29.12.2026: Zweite Nachprüfung (Stand 1503b65, „freigabefähig: nein“, 3 Befunde) eingearbeitet: E3 streicht nur das
  ganze Wort „Düsseldorf“ („Düsseldorfer“ bleibt), Ort „Düsseldorf“ allein → kein Ort im Titel, Satzzeichen und
  Bindestrich werden für den Vergleich zu Leerzeichen, Fünf-Buchstaben-Grenze nach dem Streichen, Testtabelle mit acht
  Fällen; Muster mehrtägig im selben Jahr `4.12.–11.12.`, Jahreswechsel nur über die Jahresregel; Zitat der Unterzeile
  korrigiert („30. Dezember“). Dritte Nachprüfung: Anhang D.
- 29.12.2026: Dritte Nachprüfung (Stand f13ee0f): keine Befunde, „freigabefähig: ja“. Schritt 1 an den Scraper-Fork
  gegeben, Beginn mit Schritt 2.
- 29.12.2026: **Schritt 2 live** (Deploy ef94e83, Cursor `docs/cursor-pruefung-event-titel-2026-12-29.md` „pushfähig: ja“).
  Schritt 3 gebaut, Cursor-Prüfung offen (`docs/cursor-pruefung-tagesseiten-2026-12-29.md`).
- 29.12.2026: **Schritt 1 live** (Scraper-Fork, Commits 5804b5b + bd3bae3, Merge 1a53646, Deploy 52512378489; Cursor
  `docs/cursor-pruefung-unsichtbare-zeichen-2026-12-29.md` „pushfähig: ja“). Bestands-SQL
  `database/unsichtbare_zeichen_2026-12-29.sql` (titel, beschreibung, abgleich_titel) vom Auftraggeber ausgeführt,
  danach 0 Events mit U+00AD/U+200B/U+FEFF. Vorher waren es 106 sichtbare Titel (97 Schauspielhaus, 9 Rausgegangen), nicht 57
  wie in der Analyse. Der Dubletten-Nachlauf ergab `database/dubletten_unsichtbare_zeichen_2026-12-29.sql` (21 Paare
  Schauspielhaus ← VisitDüsseldorf, meist wegen des Visit-Orts „D'haus im Central“). Die Ausführung durch den
  Auftraggeber steht aus. **Abnahme offen:** `/reihe/das-neinhorn-central-1` zeigt das Zeichen live weiter im Titel,
  weil `reihen.titel` nicht in der SQL war (geprüft 29.12. per anon-Lesezugriff). An den Scraper-Fork zurückgegeben.
- 29.12.2026: **Schritt 1 abgenommen.** Nachtrags-SQL `database/unsichtbare_zeichen_reihen_2026-12-29.sql` (15 Reihen,
  reihen.titel/ort) und der Dubletten-Nachlauf (21 Paare, 301 stichprobenartig geprüft) wurden vom Auftraggeber
  ausgeführt. Live-Prüfung: Der `<title>` von `/reihe/das-neinhorn-central-1` lautet „Das NEINhorn – alle Termine“.
  Die drei verbleibenden U+00AD im HTML stehen absichtlich in „Weihnachts­märkte“ der Kategorie-Navigation (Trennhilfe).
  Die Code-Absicherung in `reihen_zuordnen` (Scraper-Fork 041f949) geht mit dem nächsten Scraper-Push live.
- 29.12.2026: **Schritt 3 live**. Cursor `docs/cursor-pruefung-tagesseiten-2026-12-29.md` ohne Befunde, „pushfähig: ja“.
  Zusätzlich auf Wunsch des Auftraggebers: In der Höhepunkte-Zeile werden Titel in Großbuchstaben wie nach E4 in normale
  Schreibweise gebracht (`hoehepunktName`). Am selben Tag ging Etappe A2 des Crawl-Plans live (13:10). Die Wirkung von
  Schritt 3 ist über die Anfragen „heute“, „morgen“ und „wochenende“ getrennt messbar.
- 29.12.2026: **Schritt 4 live**. Vergangene Eventseiten führen zum nächsten Termin derselben Reihe, sonst zum nächsten
  Event am selben Ort, sonst zu /entdecken (`naechsterTermin`, nur im geladenen 60-Tage-Pool). Cursor
  `docs/cursor-pruefung-abgelaufen-naechster-2026-12-29.md`: ein Befund mittel und zwei niedrig, eingearbeitet. Treffpunkte
  gelten nur bei gleichem Treffpunkt, Ausweichorte („nicht im zakk“) nie als derselbe Ort; Datum wie auf den Karten.
  Nachprüfung „pushfähig: ja“.
- 01.01.2027: **Schritt 7 live**, Weg 1 „nur kürzen“ (Entscheidung des Auftraggebers 01.01.: optisch nichts ändern).
  Die Karten der Liste gehen als fertige Daten an eine Client-Liste (`kartenDaten`, `KarteAnsicht`,
  `components/ausblick-liste.tsx`). Die Kategoriefarben an Bild und Schild stehen als Klasse `kat-<slug>` statt inline.
  `/ausblick` 1,46 MB → 804 KB (−45 %), Startseite 439 → 405 KB. **Abweichung von der Abnahme:** „unter 500 KB“ ist mit
  Weg 1 nicht erreichbar, weil das sichtbare HTML aller 453 Karten bleibt. Nachladen späterer Monate (Weg 2) nur, wenn
  sich das nach dem 10.01. als nötig zeigt. Cursor `docs/cursor-pruefung-ausblick-schlank-2027-01-01.md`: keine
  Befunde, „pushfähig: ja“.
- 01.01.2027: **Schritt 5 entfällt, weil er schon erfüllt ist.**
  - Die Detailseiten der Guides (Restaurants & Cafés, Kneipen & Bars, Clubs) zeigen bereits „Nächste Events hier“
    (`components/ort-programm.tsx`, über `events.ort_id`, Plan Locations 3.2/3.9) und „Events in der Nähe“. Live geprüft
    an `/guides/kneipen-bars/pitcher-flingern` (35 Termine).
  - Vorprüfung: 20 Guide-Lokale haben in den nächsten 60 Tagen zugeordnete Events, 16 davon mit Qualitätswert ≥ 7.
    Fast alle sind Clubs und Musikkneipen.
  - Es bleibt kein Baustein übrig.
- 01.01.2027: **Schritt 6a: Teilplan `docs/plan-sammelabschnitte-2027-01-01.md`** mit Bestand, Mockups
  (`docs/mockups/sammelabschnitte-*.html`) und Textentwürfen, zur Freigabe.
- 01.01.2027: **Schritt 6 live** (Deploy 6635b3a).
  - Auf `/kategorie/stadtfuehrung` stehen vier Sammelabschnitte: Nachtwächter, Krimitour, Altbier/Brauhaus,
    Kulinarisch.
  - Die Eventseiten dieser Touren verweisen zurück auf ihren Abschnitt.
  - Schalter `SAMMELABSCHNITTE_AKTIV`.
  - Cursor: Plan „baufähig: ja“ nach zwei Runden, Code „pushfähig: ja“, SC1 behoben. Danach die Anpassung an die
    Dauerangebote.
  - Die Wirkung misst Schritt 8 bzw. die Vier-Wochen-Abnahme im Teilplan.

## Anhang A – Prüfauftrag für Cursor (Plan)

```
Prüfe im Repo YannickFetsch89/dda den Plan docs/plan-search-console-befunde-2026-12-29.md (Branch claude/reihen-jsonld)
gegen die Analyse docs/analyse-search-console-2026-12-23.md und den Code. Antworte auf Deutsch, Befunde nach Schwere
(hoch/mittel/niedrig), am Ende „freigabefähig: ja/nein“.

Prüffragen:
1. Sind alle neun Befunde der Analyse zugeordnet, und stimmt die Zuordnung (erledigt / Auftraggeber / anderer Fork /
   dieser Plan)? Fehlt eine Abhängigkeit zum Plan Crawl-Geschwindigkeit (docs/plan-crawl-geschwindigkeit-2026-12-21.md)?
2. Stimmen die genannten Code-Stellen (web/app/layout.tsx Titel-Rahmen, event/[kategorie]/[slug]/page.tsx
   generateMetadata, web/app/heute/page.tsx statisches metadata, web/components/abgelaufen-hinweis.tsx,
   pipeline/deduplication.py titel_norm, pipeline/reihen_zuordnen.py:49, web/lib/weihnachtsmaerkte.ts aktuelleSaison)?
3. E3/E4: Gibt es Fälle, in denen der neue Eventtitel falsch oder irreführend wird (abgesagte Events, mehrtägige
   Ausstellungen mit ende_offen, Online-Events, Titel, die Ort oder Datum schon enthalten – anzeigeTitel entfernt
   Ortsanhänge bereits, sehr lange Ortsnamen)? Ist die Versalien-Regel robust (Abkürzungen, „AC/DC“, „K.I.Z“, „DJ“,
   römische Zahlen, Bandnamen, die absichtlich groß geschrieben werden)?
4. E6/Schritt 3: Ist generateMetadata mit dem Tag aus eventPoolLaden unter cacheComponents korrekt, oder kann Titel oder
   Unterzeile nach Mitternacht länger veraltet sein als die Liste?
5. Schritt 1: Ist die zentrale Bereinigung vor dem Speichern die richtige Stelle, und reicht die Bestands-SQL, ohne
   Slugs zu ändern? Entstehen neue Dubletten, und fängt der Nachlauf sie?
6. E10: Stimmt die Aussage, dass Weihnachtsmarkt-Seiten nach der Saison erreichbar, in der Sitemap und indexierbar
   bleiben (Schalter, istIndexierbar, aktuelleSaison, sitemap-gruppen.ts)?
7. Fehlen Abnahmekriterien, Risiken oder ein Rückweg je Schritt?
```

## Anhang B – Nachprüfauftrag für Cursor (nach Befunden 1–9)

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
überarbeitete Fassung von docs/plan-search-console-befunde-2026-12-29.md. Deine erste Prüfung (Stand 6a62f47,
„freigabefähig: nein“) hatte 9 Befunde; die Einarbeitung steht im Plan in der Historie (letzter Eintrag 29.12.).
Antworte auf Deutsch, Befunde nach Schwere (hoch/mittel/niedrig), am Ende „freigabefähig: ja/nein“.

Prüffragen:
1. Sind die Befunde 1–9 vollständig und sachlich richtig eingearbeitet (E3, E4, E6, E7, E10, Schritte 1–7, Abschnitte 6
   und 7)? Wo nicht, was fehlt?
2. E3: Ist die Jahresregel (Jahr, wenn nicht im Jahr des Pool-Tags) mit dem 14-Tage-Profil der Eventseite vertretbar?
   Ist „Ort enthalten“ (klein, ohne Satzzeichen/Umlaute, auch mitten im Titel) eindeutig genug, oder entstehen
   Fehlgriffe bei kurzen Ortsnamen (z. B. „zakk“, „KIT“, „FFT“)?
3. E4: Sind die Regeln widerspruchsfrei (Schwelle „keine Kleinbuchstaben und ≥ 5 Buchstaben“ vs. Einwort-Titel wie
   „KISS“; Wörter mit Ziffer, Punkt, Schrägstrich; römische Zahlen bis XX, z. B. „MIX“ oder „XL“ fälschlich als Zahl)?
4. E6: Reicht „gleicher eventPoolLaden, kein eigenes cacheLife“, damit generateMetadata unter cacheComponents nicht
   länger gecacht wird als die Liste? Gibt es eine Stelle, an der /heute ein anderes Profil erbt?
5. Schritt 1: Ist die Reihenfolge Code → SQL (Titel + Beschreibung) → python -m pipeline.dubletten_sql richtig und
   vollständig? Fehlt ein weiterer Normalisierer mit [a-z0-9]+-Muster?
6. Hat jetzt jeder Schritt einen Rückweg und eine prüfbare Abnahme?
```

## Anhang C – Zweite Nachprüfung für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Einarbeitung deiner Nachprüfung (Stand abf40a7, 5 Befunde) in docs/plan-search-console-befunde-2026-12-29.md. Was
eingearbeitet wurde, steht im letzten Historien-Eintrag. Antworte auf Deutsch, Befunde nach Schwere, am Ende
„freigabefähig: ja/nein“.

Prüffragen:
1. E4: Liefert die beschriebene Zerlegung (erst Leerzeichen, Stücke mit Punkt/Schrägstrich ganz lassen, dann weitere
   Trenner) für jede Zeile der Testtabelle genau das angegebene Ergebnis?
2. E3: Ist der wortweise Ortsvergleich eindeutig, und stimmen die drei Testfälle (Bahnhof/Hof, Jazz im zakk,
   Tonhalle Düsseldorf, Neujahrskonzert) und das Entfernen von „Düsseldorf“ aus dem Ortsnamen? Ist die Jahresregel für Zeiträume über den Jahreswechsel widerspruchsfrei mit der Regel für
   einzelne Daten?
3. E6: Stimmt die Aussage, dass /heute und /morgen die Unterzeile mit Wochentag, Datum und Anzahl schon zeigen
   (web/components/tagesplaner.tsx)? Sind die Titel für /morgen und /wochenende mit der Cache-Regel vereinbar?
4. Gibt es noch einen offenen Punkt, der die Freigabe verhindert?
```

## Anhang D – Dritte Nachprüfung für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Einarbeitung deiner zweiten Nachprüfung (Stand 1503b65, 3 Befunde) in docs/plan-search-console-befunde-2026-12-29.md.
Was eingearbeitet wurde, steht im letzten Historien-Eintrag. Antworte auf Deutsch, Befunde nach Schwere, am Ende
„freigabefähig: ja/nein“.

Prüffragen:
1. E3 Ort: Liefert die beschriebene Regel (nur ganzes Wort „Düsseldorf“ streichen, Randtrenner entfernen, leerer Ort →
   kein Ort; Vergleich mit Satzzeichen als Leerzeichen, zusammenhängende Wortfolge, Fünf-Buchstaben-Grenze nach dem
   Streichen) für jede Zeile der Testtabelle genau das angegebene Ergebnis?
2. E3 Datum: Sind das Muster `4.12.–11.12.`, die Jahresregel für einzelne Daten und die Regel für Zeiträume über den
   Jahreswechsel jetzt widerspruchsfrei?
3. E6: Stimmt das Zitat der Unterzeile mit web/components/tagesplaner.tsx und web/lib/datum.ts überein?
4. Gibt es noch einen offenen Punkt, der die Freigabe verhindert?
```
