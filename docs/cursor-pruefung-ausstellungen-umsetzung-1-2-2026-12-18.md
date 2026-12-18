# Cursor-Prüfung: Ausstellungen, Schritt 1 und 2

Geprüft am 18.12.2026 auf `claude/fork-scraper-6874a2`, Commits `7e82dcc` (Schritt 1) und `c7698d7` (Schritt 2), Diff gegen `claude/setup-project-structure-5QNOf`. Plan `docs/plan-ausstellungen-2026-12-10.md`, zuerst Anhang D (D1–D11). SQL `database/ausstellungen_ende_offen_2026-12-18.sql` gilt als ausgeführt. Kein Code, kein SQL, kein Commit.

**Ergebnis:** 1 hoch, 1 mittel, 2 niedrig. pushfähig: nein.

Nachprüfung (Commit `2de4796`): Befunde 32, 33 und 34 behoben, 35 nur in Schritt 1. Neu: 1 mittel, 1 niedrig. pushfähig: nein. Abschnitt „Nachprüfung“.

Zweite Nachprüfung (Commit `133f2a6`): Befunde 36 und 37 behoben. Neu: 1 niedrig (Schritt 0). pushfähig: ja. Abschnitt „Zweite Nachprüfung“.

## Befunde

| Nr. | Schwere | Stelle | Befund | Vorschlag |
|---|---|---|---|---|
| 32 | hoch | `scraper/tier2/kunstsammlung.py:617–623` | Die Liste mit Detailseiten läuft nur, wenn JSON-LD **kein** Event behält. Ein behaltenes JSON-LD-Event (Beginn ab heute, auch ohne `endDate`, `:198–200`) überspringt Spanne, Haus und `ende_offen` für alle laufenden Ausstellungen. | Liste immer ausführen. JSON-LD nur für Termine, die nicht schon aus der Liste kommen. Test: ein künftiges JSON-LD-Event, die vier Ausstellungen kommen trotzdem aus der Liste. |
| 33 | mittel | `web/app/admin/events/[id]/bearbeiten.tsx:118–120` | „Ende offen“ lässt sich nicht abwählen. Ein abgewähltes Kontrollfeld steht nicht in den Formulardaten, `f.has("ende_offen")` ist dann falsch. Die anderen Schalter nutzen `f.get(s) === "on"` (`:115–116`) und gehen in beide Richtungen. | Wie bei „abgesagt“ vergleichen, aber nur wenn der Schalter geladen wurde (`e.ende_offen !== undefined`). Ein gesetztes Datum schaltet serverseitig schon aus (`events.ts:175–177`). |
| 34 | niedrig | `web/components/karten.tsx:105`, `web/components/push.tsx:285`, `pipeline/magazin.py:475` | Merk-Dialog: „Läuft bis {vorläufiges Ende}“, das Herz gibt `datum_bis` auch bei `ende_offen` weiter (ebenso die Eventseite `:154`). Das Magazin gibt der KI `datum_bis` ohne `ende_offen` (`magazin-auswahl.ts:62`). | Bei `ende_offen` keinen Endtag in den Dialog und `datum_bis` in der Magazin-Eingabe weglassen. |
| 35 | niedrig | `database/client.py:602–607`, `:231` | Kalender-Termin und Ausstellung kollidieren nicht über `deduplizieren` (anderes Datum). Gleicher Titel, gleicher Beginn und gleiches Haus schon: die Ausstellung hat keine Uhrzeit, der Termin gilt als dasselbe Event, die Uhrzeit der Führung landet auf der Ausstellung. | Beim Speichern eine Ausstellung ohne Uhrzeit nicht mit einem Termin mit Uhrzeit am Beginn-Tag zusammenlegen. Heute tragen Führungen andere Titel; der Fall ist die Eröffnung. |

## 1. `spanne_parsen` und `laufzeit_felder`

Die Schreibweisen aus 4.1 und den Tests stehen in `scraper/utils/laufzeit.py:33–35` und `:76–103`. Geviertstrich, „ - “, „bis“, Monatsnamen und ein Beginn ohne Jahr über den Jahreswechsel sind getestet (`tests/test_laufzeit.py:27–39`).

Keine falschen Treffer bei den genannten Fallen:

- „15.30 Uhr“: der Monat 30 ist ungültig (`:41`), der Treffer wird verworfen (`:99–103`). Test `:47–49`.
- „31.02.“: `date()` wirft, `_datum` gibt None (`:59–61`). Test `:51–52`.
- „täglich 11–18 Uhr“: kein Datum mit Punkt und gültigem Monat. Test `:47`.

Ein Datum im Fließtext wird zum Beginn ohne Ende (`:99–103`), aber die Kunstsammlung liest nur `p.date` (`kunstsammlung.py:304–307`, `:346–348`), nicht den Beschreibungstext. Ende vor Beginn ist keine Spanne (`laufzeit.py:84`).

`laufzeit_felder` (`:121–138`): Ende vor heute → nichts; ohne Beginn → nichts; Ende vor Beginn → nichts; nur Beginn → `max(Beginn, heute) + 10` und `ende_offen`. `ROLL_TAGE = 10` (`:24`) ist größer als 7. Tests `:73–85`.

## 2. Speichern (4.8, Nr. 18 und 23)

`_laufzeit_update` (`database/client.py:127–152`), aufgerufen nach der Anreicherung und vor dem Feldschutz (`:271–279`).

- Nachziehen nur bei demselben `quelle_name` **oder** strikt besserem Rang (`:139–141`). Gleicher Name zieht auch nach, wenn der Rang schlechter wäre. Der Rang hängt am Namen (`quellen_rang.py:166–183`), derselbe Name hat denselben Rang. Eine **umbenannte** Quelle mit schlechterem Rang zieht nicht nach, weil der Name dann verschieden ist.
- Vorläufiges Ende nur, wenn es später ist (`:145–146`). Echtes Ende auch früher, danach `ende_offen = false` (`:147–152`). Ist `ende_offen` schon falsch, passiert nichts (`:137–138`).
- `ende_offen` steht nicht in `_ANREICHERBARE_FELDER` (`:38–47`). Dort gälte `false` als leer (`:231`).
- Feldschutz streicht am Schluss beide Felder, wenn sie in `redaktion_felder` stehen (`:277–279`). Test `tests/test_laufzeit.py:151–156`.

Fehlende Spalte (D5): `_ENDE_SPALTE` startet mit „nicht da“ (`:80`). Erst `_ende_spalte_pruefen` in `events_speichern` (`:548`) schaltet ein. Ohne Spalte fliegt `ende_offen` aus dem Insert (`:573–574`), und `_abgleich_spalten` lädt weder `datum_bis` noch `ende_offen` (`:83–89`). `quellen_nachziehen` und `rausgegangen_nachziehen` rufen die Probe nicht auf.

Netzfehler in der Probe: nur ein echter Fehlens-Fehler (`42703`, `PGRST204`, „does not exist“) schaltet ab. Jeder andere Fehler, auch ein Netzfehler, nimmt an, dass die Spalte da ist (`:97–108`). Die SQL ist ausgeführt, der Lauf speichert dann mit `ende_offen`.

## 3. Pipeline-Filter (4.2)

Umgestellt auf `laeuft_noch_filter` (`laufzeit.py:141–144`), und-verknüpft mit den übrigen Filtern. `or_` hängt einen weiteren `or`-Parameter an (`postgrest` `QueryParams.add`); PostgREST und-verknüpft mehrere `or`. Das trifft auch `offene_rausgegangen_events` mit zwei `or_` (`beschreibung_quellen.py:475` und `:480`): läuft noch **und** Rausgegangen.

| Stelle aus 1.3 | Stand |
|---|---|
| `categorizer.py:233` und `:258–259` | ab heute zuerst, danach Beginn vor heute und `datum_bis` ab heute |
| `beschreibung_quellen.py:475`, `:630`, `:666` | umgestellt; Fernfenster bleibt `datum >= ab` (`:630`) |
| `unterkategorien.py:133`, `:228` | umgestellt |
| `adressen_ergaenzen.py:410` | die offenen Events. Der Adressen-Stamm `:360` bleibt `datum >= ab`, wie in 1.3 „bewusst so lassen“ |
| `reihen_zuordnen.py:121` | f-String `datum.gte.{Rückblick},datum_bis.gte.{heute}` (D11). Daten sind ISO-Tage |
| `quellen_nachziehen.py:75` | umgestellt |
| `vorschlaege.py:272`, `:285` | umgestellt |
| `quellen_kennzahlen.py:72` | umgestellt |

`rausgegangen_nachziehen.py:25` bleibt `datum >= heute` und filtert auf Rausgegangen (`:26`). Das stimmt: die Funktion lädt nur Rausgegangen-Zeilen (`:16–17`). Deren Datum ist der Tag der Kopie, keine Ausstellung mit Beginn in der Vergangenheit. `main` reicht an `quellen_nachziehen` durch (`:13–14`, `:39`).

Kategorisierung (D6), `categorizer.py:220–271`: erst Events ab heute, bis das Kontingent voll ist; dann laufende, sortiert nach `datum_bis`, im selben Limit. Scheitert die zweite Abfrage, bleiben die Events ab heute (`:269–271`). Zusätzliche KI-Aufrufe nur für laufende Events ohne Beschreibung, beim ersten Mal die vier Kunstsammlung-Zeilen, sofern das Kontingent nicht schon voll ist (Q6). Gegen 185 Minuten Laufzeit nicht spürbar. Eine zweite Abfrage ist ein Lesezugriff.

## 4. W7 (4.3)

`luecken_berechnen` (`quellen_kennzahlen.py:41–57`) merkt sich je Haus die Tage von `datum` bis `datum_bis`, nur bei Rang 1 (`:43`). Grenzen sind eingeschlossen (`b <= tag <= z`, `:56`); ISO-Daten vergleichen sich als Text richtig. Tests `tests/test_laufzeit.py:198–218` decken Zwischentage, den letzten Tag und einen Termin nach dem Ende ab.

Eine lange Spanne einer Rang-1-Quelle deckt **jeden** Rausgegangen-Termin an diesem Haus in der Spanne ab, nicht nur die Ausstellung. K20 und K21 haben fast durchgehend eine Ausstellung, W7 wird dort für die ganze Spanne still, auch bei einem verpassten Talk. Das ist die Tagesdeckung aus 4.3, kein Titelabgleich (der kommt in Schritt 5). Hinnehmbar.

## 5. Kunstsammlung (4.1)

Die Listen-Funktion tut, was 4.1 und D1–D4 sagen, **wenn sie läuft** (Befund 32):

- Detailseiten über `seite_abrufen`, Abstand 2 s (`kunstsammlung.py:327`, `http_client.py:34` und `:47`).
- Haus aus der Klasse, nicht aus dem aria-label „Ausstellungen K20“ (`:295–302`, D3). Fixture: Thomas Schütte ist K21 (`test_kunstsammlung_ausstellungen.py:39`).
- Titel mit „. “ zwischen den Zeilen (`:268–277`, D4).
- Dauerausstellung, „Ständige Sammlung“ und Titel, die mit „K20/K21 Sammlung“ beginnen (`:264`, `:339–341`). „K21 Sammlung. Internationale Gegenwartskunst“ entfällt. „Porzellan-Sammlung van Meeteren“ bleibt (Q3, Nr. 29, D1). Tests `:76–84`.
- Detailseite fehlt oder wirft: die Ausstellung fehlt in diesem Lauf, kein Ersatzort (`:352–361`, D2). Tests `:54–66`.
- Ohne Beginn: nichts, nur eine Logzeile (`:374–377`). D7 weicht von 4.8 ab: nicht in `scraper_laeufe`, nur im Log der Quelle. Für Schritt 2 tragbar.
- Ohne Ende auf der Detailseite: rollierendes Ende (`:68–74` im Test).
- JSON-LD-Zweig behält Beginn vor heute nur mit Ende ab heute (`:197–200`). Test `:88–95`. Er setzt kein `ende_offen`; ein echtes Ende bekommt den Standard `false`.

Neue Zeile bei Titel- oder Hauswechsel: ja. Der Abgleich ist Titel + Beginn + Ort (`client.py:596–598`). Die Schreibweise und das Haus sind bei gleichem HTML stabil (`test_gleiche_zeile_in_jedem_lauf`). Ändert das Haus den Titel oder erkennt der Lauf das Haus einmal nicht, entsteht eine zweite Zeile; die alte bleibt bis Schritt 7.

Kalender: `deduplizieren` ist in diesem Diff nicht geändert. Ausstellung am Beginn-Tag, Führung an einem späteren Tag: kein Treffer. Die Ausnahme ist Befund 35.

## 6. Website (4.8)

- Pool: `ende_offen` in der ersten Spaltenvariante (`daten.ts:19–21`). `spaltenFehlt` erkennt den Namen (`:114`). `normalisieren` setzt nur echtes `true` (`:89`).
- Meta-Zeile: „Ende offen“ statt „läuft bis“, nur wenn der Beginn vor heute liegt (`datum.ts:90–91`). Karten lesen diese Zeile. Ein künftiger Beginn zeigt den Tag, nicht das vorläufige Datum (Test `ende-offen.test.ts:24–26`).
- Eventseite: „ab {Beginn} · Ende offen“ (`page.tsx:99–101`). Das `dateTime` bleibt der Beginn, nicht das vorläufige Ende (`:209`).
- JSON-LD Event ohne `endDate` (`json-ld.ts:103–104`), Ortsseite ebenso (`spielstaetten-json-ld.ts:41`). Tests `:29–40`.
- Sitemap: kein Enddatum im XML, nur `istAbgelaufen` (`web/lib/sitemap.ts:206`, `abgelaufen.ts:12–13`). Eine offene Ausstellung bleibt gelistet, solange das vorläufige Ende nicht vor heute liegt. Das ist 4.8.

Weitere Stellen, die `datum_bis` als echtes Ende zeigen könnten:

- Karten, Reihenseite, Ausblick: die Karten nutzen `metaZeile`. Der Ausblick lädt nur Termine, die am Ferntag **beginnen** (`daten.ts:152–154`); laufende Ausstellungen mit Beginn in der Vergangenheit erscheinen dort nicht (1.3, bewusst).
- Newsletter (`web/lib/newsletter.ts`) und Geburtstagsmail nennen `datum_bis` nicht.
- Es gibt keinen Kalender-Export (.ics).
- Magazin und Merk-Dialog: Befund 34.

## 7. Admin (D10)

- `ende_offen` in `BEARBEITBAR` (`events.ts:13`). `eingabenPruefen` verlangt ja/nein (`:69–71`).
- Ein neues `datum_bis` bei offenem Ende setzt im selben Speichern `ende_offen = false` und schützt beides (`:175–177`), außer der Schalter kommt mit (`:175`). Tests `ende-offen.test.ts:63–73`.
- Der Schalter ist nur sichtbar, wenn die Spalte geladen wurde (`bearbeiten.tsx:225`). `eventLaden` versucht `ende_offen` zuerst und fällt zurück, wenn die Fehlermeldung den Namen enthält (`route.ts:26–33`).
- Protokoll: `vorher` enthält jedes geänderte Feld (`route.ts:107–108`), die Rückgängig-Abfrage lädt `ende_offen` (`protokoll/route.ts:21`). Eine Ende-Änderung schreibt `datum_bis` und `ende_offen` nach `vorher`; Rückgängig schickt beide, `updateBauen` behält den mitgeschickten Schalter. Den Schalter allein abwählen geht nicht (Befund 33), dafür entsteht auch kein Protokolleintrag.

## 8. Social (D9) und Meldungs-Mail (D8)

D9 stimmt. Die Auswahl gibt `datum_bis` und `ende_offen` mit (`social-auswahl/route.ts:158–160`). Die KI-Eingabe leert `datum_bis` und setzt `ende_offen` (`social.py:731–737`). `erlaubte_tage` liest das ursprüngliche Event und rechnet weiter mit dem vorläufigen Ende (`:795–800`).

Folien: `wannText` nennt nur den Beginn und die Uhrzeit (`folien.tsx:166–169`). Kein „bis …“.

D8 stimmt. `termin_text` ist unverändert (`meldung_mail.py:85–92`). Der Versand liest die RPC `meldung_mail_beanspruchen` (`:250`), nicht die Scraper-Spalte. Freigegebene Meldungen haben `ende_offen` nicht gesetzt. Eine Meldung, die nachträglich mit einer offenen Ausstellungs-Zeile verknüpft wird, würde das vorläufige Ende nennen; das ist nicht der Weg von Schritt 2.

## 9. Tests

Vorhanden und passend zu Schritt 1 und 2: `tests/test_laufzeit.py` (Spannen, Speicherregeln inklusive Rang, Redaktion, fehlende Spalte, W7), `tests/test_kunstsammlung_ausstellungen.py` (vier Ausstellungen, gleicher Schlüssel am nächsten Lauf, Ende vorbei, Detailseite fehlt, rollierendes Ende, Dauerausstellung, JSON-LD), `web/tests/ende-offen.test.ts` (Meta, JSON-LD, Pool, Admin). Die Ersatz-Datenbanken nennen die neue Spalte mit: `tests/test_quellen_liste.py`, `tests/test_redaktion_feldschutz.py`, `tests/test_lauf_2026_11_25_fixes.py`.

Aus Abschnitt 7 für diese Schritte fehlt: die Eventseite als Vitest (der Text steht in `page.tsx:99–101`, ungetestet) und ein Test, dass JSON-LD die Liste nicht verdrängt (Befund 32). Ganztägig, Wochenend-Tipps, VisitDüsseldorf und der Rausgegangen-Mix gehören zu Schritt 5 und 6.

Die Kategorisierung (Reihenfolge, Kontingent, Fehler der zweiten Abfrage) hat keinen Test. Der Code ist unter Punkt 3 gelesen und stimmig.

## 10. Deploy und Abnahme

Die SQL ist ausgeführt. Der erste Lauf legt für die vier Ausstellungen **neue** Zeilen an: Beginn ist der echte Beginn, Ort ist K20 oder K21, der Titel hat „. “. Die alten Lauftags-Zeilen (Ort „Kunstsammlung NRW“, Datum eines früheren Laufs) treffen den Abgleich nicht und werden nicht überschrieben. Liegt ihr Datum vor heute, gelten sie als vorbei. Eine Zeile, deren Lauftag heute ist, stünde einen Tag neben der neuen Spanne. Schritt 7 blendet sie aus; das ist nach dem Deploy von Schritt 2 vorgesehen (`Plan`, Abschnitt 5).

Rausgegangen-Kopien bleiben bis Schritt 5 eigene Events. Sie stehen neben der neuen Spanne. Das ist der Plan, kein Datenverlust.

Abnahme „beim nächsten Lauf keine neue Zeile“: ja, solange Titel, Beginn und Haus gleich bleiben (`test_gleiche_zeile_in_jedem_lauf`). Der erste Lauf erzeugt die vier Zeilen erst. „4 laufende Ausstellungen mit Spanne und Haus“ gilt auf dem Stand von Anhang C, weil JSON-LD dort nichts behält und die Liste läuft. Sobald die Seite ein behaltenes JSON-LD-Event hat, gilt die Abnahme nicht mehr (Befund 32).

pushfähig: nein

---

## Nachprüfung

Commit `2de4796` gegen `c7698d7`, gelesen am 18.12.2026. Kein Code geändert. Die Punkte 1–10 der ersten Prüfung sind nicht schlechter geworden: `laufzeit.py`, die Filter, W7, Haus/Titel/Dauerausstellung, die Anzeige „Ende offen“, Social und die Meldungs-Mail sind unverändert. Der Modulkommentar von `kunstsammlung.py:8–12` beschreibt die alte Reihenfolge (JSON-LD zuerst); `scrape` tut das nicht mehr.

### 32 behoben

`_ausstellungen_lesen` holt die Liste mit Detailseiten immer und hängt JSON-LD nur an, wenn der Titelschlüssel noch nicht vorkommt (`kunstsammlung.py:605–611`). `__NEXT_DATA__` läuft nur, wenn diese Liste leer ist (`:638–640`). Der Test `JsonLdVerdraengtListeNichtTest` (`tests/test_kunstsammlung_ausstellungen.py:102–118`) hält Franz Marc aus der Liste (Spanne, K20) und nimmt die Führung aus JSON-LD dazu.

Der Schlüssel (`:594–596`) lässt nur Buchstaben und Ziffern übrig, klein. Zwei verschiedene Ausstellungen fallen nur zusammen, wenn sie sich ausschließlich in Leerzeichen oder Satzzeichen unterscheiden („Thomas Schütte“ und „Thomas Schütte!“). Das ist an diesem Haus kein realistisches Paar. Ein Untertitel nur auf einer Seite lässt das Doppel durch: „Playground“ und „Playground. Ein Spielplatz …“ sind verschiedene Schlüssel. Die Listen-Zeile bleibt; die JSON-LD-Zeile kommt zusätzlich, mit anderem Titel und oft anderem Ort (`_ort_erkennen`, `:143–158`). Heute trifft das die vier laufenden Ausstellungen nicht: JSON-LD ohne `endDate` und mit Beginn vor heute wird vorher verworfen (`:198–200`, Anhang C). Eine künftige Ausstellung mit kurzem JSON-LD-Namen würde doppelt gespeichert. Befund 37.

### 33 behoben

Der Schalter geht in beide Richtungen, aber nur wenn die Spalte geladen wurde (`bearbeiten.tsx:121`). Abgewählt fehlt das Feld in den Formulardaten; verglichen wird trotzdem mit `e.ende_offen`, wie bei „abgesagt“ (`:115–116`).

Zusammenspiel mit `updateBauen` (`events.ts:175–177`):

- Schalter bleibt an, neues Ende: der Client schickt `ende_offen` nicht mit. Der Server setzt es auf false und schützt beide Felder.
- Schalter abgewählt und neues Ende: der Client schickt `false` mit. Die Server-Regel greift nur, wenn `ende_offen` fehlt, und lässt den mitgeschickten Wert stehen.
- Nur abwählen, Datum unverändert: `false` wird gespeichert und geschützt.

### 34 behoben, Erinnerung tragbar

Der Dialog nennt bei offenem Ende kein Datum (`push.tsx:284–286`). „Tag ändern“ aus der Merkliste gibt `endeOffen` mit (`:352`). Herz, Karte und Eventseite reichen es durch (`client.tsx:56`, `karten.tsx:105`, `page.tsx:154`). Das Magazin gibt der KI bei `ende_offen` kein `datum_bis` (`magazin-auswahl.ts:63`); `pipeline/magazin.py:475` kopiert nur noch dieses Feld.

Keine weitere Stelle nennt das vorläufige Ende als „bis …“. Karten und Eventseite bleiben bei „Ende offen“. Der Merk-Dialog begrenzt die Datumsauswahl weiter auf `datumBis` (`push.tsx:294`); das ist das Fenster, kein angezeigtes Datum. „Erlebt“ sortiert nach dem Endtag (`mein-bereich.tsx:220`), ohne ihn hinzuschreiben.

Die Erinnerung ohne gewählten Tag bleibt am Vorabend von `datum_bis` (`pipeline/push_versand.py:148` und `:158`). Bei offenem Ende wandert dieses Datum mit jedem Lauf um zehn Tage weiter. Die Erinnerung rutscht mit und fällt erst, wenn die Quelle die Ausstellung nicht mehr führt und das letzte vorläufige Ende erreicht ist. Ein selbst gewählter Tag erinnert weiter am Vorabend dieses Tags. Das ist tragbar: es steht kein falsches Enddatum im Text, und die Erinnerung ohne Tag kommt nicht mitten in der Laufzeit.

### 35 nur in Schritt 1 behoben

`_laufzeit_und_termin` (`client.py:161–171`) trennt eine Spanne und einen Termin mit Uhrzeit. `datum` kommt aus dem Suchwert, weil die Abgleich-Select es nicht lädt (`:625–626`). Ohne geladenes `datum_bis` bleibt die alte Regel (`:167–168`, Test `test_laufzeit.py:242–244`). Der Test durch `events_speichern` legt die Eröffnung als zweite Zeile an (`test_uhrzeit_verlegt_2026_12_10.py:235–242`). Die gespeicherte Zeile in diesem Test hat keinen Slug.

Die Regel trifft auch andere mehrtägige Events: Festival oder Markt mit `datum_bis` und ein Einzeltermin mit Uhrzeit am ersten Tag, gleicher Titel und Ort, bleiben zwei Zeilen. Das ist dieselbe Entscheidung wie bei der Ausstellung und hier richtig. Zwei Spannen, oder eine Spanne und eine Tageszeile ohne Uhrzeit, fallen weiter zusammen (`:168–169`). Eine Spanne, die selbst schon eine Uhrzeit hat, nimmt einen Einzeltermin mit Uhrzeit ebenfalls nicht mehr auf, auch bei gleicher Uhrzeit. Kunstsammlung-Ausstellungen haben keine Uhrzeit; für sie ändert das nichts.

In der echten Datenbank hat die Ausstellung einen Slug aus Titel, Ort und Beginn (`slug_generator.py:102–108`). Die Eröffnung am Beginn-Tag bekommt denselben Slug. `_slug_pruefen` behandelt eine fehlende Uhrzeit als dasselbe Event (`client.py:488`) und gibt die Ausstellung zurück. Die Anreicherung schreibt die Uhrzeit der Eröffnung darauf (`:231`). Schritt 1b und der Ähnlichkeitsabgleich tun das bei gleicher Quelle und verschiedener Uhrzeit nicht (`deduplication.py:249–252`). Der Test sieht das nicht, weil die Ersatzzeile keinen Slug hat. Befund 36.

### Neue Befunde

| Nr. | Schwere | Stelle | Befund | Vorschlag |
|---|---|---|---|---|
| 36 | mittel | `database/client.py:486–493` | Befund 35 gilt nur für den Titel-Abgleich in Schritt 1. Dieselbe Eröffnung läuft über den Slug wieder in die Ausstellung, sobald die Zeile einen Slug hat. | Dieselbe Regel `_laufzeit_und_termin` in `_slug_pruefen`. Test mit gesetztem Slug an der Ausstellungszeile. |
| 37 | niedrig | `kunstsammlung.py:594–608` | Ein JSON-LD-Name ohne den Untertitel der Liste ist ein anderer Schlüssel und wird zusätzlich gespeichert. | JSON-LD-Ausstellung verwerfen, wenn ihr Schlüssel im Listenschlüssel steckt oder umgekehrt. Test mit „Playground“ gegen „Playground. Ein Spielplatz …“. |

pushfähig: nein

---

## Zweite Nachprüfung

Commit `133f2a6` gegen `24de8b5`, gelesen am 18.12.2026. Kein Code geändert. Die erste Prüfung und die Nachprüfung sind nicht schlechter geworden: Speicherregeln, Filter, W7, Anzeige und Admin-Schalter sind unberührt.

### 36 behoben

`_slug_pruefen` bekommt das neue Event (`client.py:660–661`). Kandidaten, bei denen `_laufzeit_und_termin` greift, werden übersprungen (`:495–496`). `datum` kommt aus dem neuen Event, weil der Slug den Tag enthält und die Select ihn nicht lädt (`:494`). Die Eröffnung fällt durch die Schleife und bekommt den freien Slug (`:504–505`, erstes Suffix `-b` in `slug_generator.py:91`).

Der Test `test_eroeffnung_ueber_den_slug_bleibt_eigenes_event` setzt den Slug der Ausstellung, schreibt den Titel in anderer Großschreibung (Schritt 1 trifft nicht) und erwartet die zweite Zeile mit `{slug}-b` und die Ausstellung ohne Uhrzeit (`tests/test_uhrzeit_verlegt_2026_12_10.py:244–262`).

Weitere Stellen in `events_speichern`:

- **Schritt 1b, Gegenbeleg.** `_verlegter_termin` verlangt eine vorhandene, andere Uhrzeit (`client.py:441`). Die Ausstellung hat keine. Zusätzlich muss die eigene Seite dieselbe sein (`:429–430`); die Eröffnung liegt auf der Kalender-Adresse. Der Index enthält nur Termine ab heute (`:408`). Der Beginn der vier Ausstellungen liegt davor.
- **Schritt 3, Gegenbeleg für dieselbe Quelle.** `aehnliches_event` führt gleiche Quelle und verschiedene Uhrzeit nicht zusammen, auch wenn eine Uhrzeit fehlt (`deduplication.py:249–252`). `bester_treffer` (`:346`) sieht die Ausstellung deshalb nicht. Eine fremde Quelle am selben Tag schon: fehlende Uhrzeit gilt dort als nah genug (`:250–251`), und `bester_treffer` nimmt den einzigen Treffer (`:359`). Der Tag der Ausstellung ist der Beginn. Rausgegangen-Kopien tragen einen späteren Tag und liegen nicht im Tagesbestand. Die vier laufenden Ausstellungen trifft das nicht. Eine Ausstellung, die erst beginnt, kann an diesem einen Tag die Uhrzeit einer anderen Quelle bekommen. Das ist der geplante Mix aus Schritt 5, nicht der Weg der Eröffnung.
- **Schritt 0, bleibt.** `_abgleich_redaktion` (`:318–324`) kennt `_laufzeit_und_termin` nicht. Fehlt `abgleich_uhrzeit`, zählt der Termin mit Uhrzeit als Treffer. `abgleich_*` wird erst gesetzt, wenn die Redaktion Titel, Datum, Uhrzeit oder Ort geändert hat. Danach läuft eine Eröffnung mit dem ursprünglichen Titel am Beginn-Tag in die Ausstellung, und die leere Uhrzeit wird gefüllt (`:231`). Vor so einer Änderung trifft Schritt 0 nicht. Befund 38.

### 37 behoben, Abweichung tragbar

Ein JSON-LD-Eintrag entfällt bei gleichem Schlüssel oder, nur wenn er mehrtägig ist (`datum_bis` nach `datum`) und der Schlüssel mindestens 5 Zeichen hat, bei gleichem Titelanfang in eine der beiden Richtungen (`kunstsammlung.py:611–619`). „Playground“ mit Ende fällt weg, „Thomas Schütte – Dialogführung“ ohne Ende bleibt (`tests/test_kunstsammlung_ausstellungen.py:130–139`).

Das ist enger als „steckt im Schlüssel“ und hier richtig: eine Führung, die mit dem Künstlernamen beginnt, ist kein zweites Exemplar der Ausstellung. Der Preis: eine mehrtägige JSON-LD-Zeile, deren Titel mit dem vollen Listentitel anfängt, entfällt ebenfalls. An diesem Haus ist das dieselbe Ausstellung mit längerem Namen, nicht eine zweite. Ein Termin ohne Spanne bleibt immer, außer der Schlüssel ist genau gleich.

### Modulkommentar

Der Kopf der Datei nennt die neue Reihenfolge (`kunstsammlung.py:9–13`). Der Docstring von `scrape` nennt noch JSON-LD, `__NEXT_DATA__`, HTML (`:631–634`). Das Verhalten folgt dem Kopf und `_ausstellungen_lesen`.

### Neuer Befund

| Nr. | Schwere | Stelle | Befund | Vorschlag |
|---|---|---|---|---|
| 38 | niedrig | `database/client.py:318–324` | Nach einer Änderung von Titel, Datum, Uhrzeit oder Ort im Admin läuft eine Eröffnung mit dem ursprünglichen Titel am Beginn-Tag über Schritt 0 in die Ausstellung. Die vier laufenden Ausstellungen haben den Beginn in der Vergangenheit; der Kalender liefert diesen Tag nicht. | Dieselbe Regel `_laufzeit_und_termin` in `_abgleich_redaktion`, `datum` aus `abgleich_datum`. |

pushfähig: ja
