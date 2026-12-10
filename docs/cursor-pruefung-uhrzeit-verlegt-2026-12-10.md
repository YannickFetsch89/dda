# Cursor-Prüfung: Geänderte Uhrzeit wird kein zweiter Termin (10.12.2026)

Grundlage: Auftrag `docs/cursor-auftrag-uhrzeit-verlegt-2026-12-10.md`.
Worktree `C:\Claude_DDD\.claude\worktrees\fork-scraper-6874a2`, Branch `claude/fork-scraper-6874a2`,
Umsetzung `ace1b37` (HEAD zusätzlich `97e43cf`, nur der Auftrag). Diff der Umsetzung:
`database/client.py`, `tests/test_uhrzeit_verlegt_2026_12_10.py`, `database/uhrzeit_verlegt_2026-12-10.sql`, Handoff.
Kein Anwendungscode geändert, kein Commit, kein Push.

## Selbst nachvollzogen

- Gelesen: `database/client.py` (Schlüssel, Index, Schritt 1b, Ausblenden, Einbindung in `events_speichern`),
  die acht Tests, das SQL, `pipeline/deduplication.py` (`url_ist_eigen`, `deduplizieren`),
  `pipeline/quellen_rang.py` (`ZULETZT_AKTUALISIEREN_TAGE`), `pipeline/dubletten_sql.py`,
  `web/proxy.ts`, `web/lib/seo-entscheidungen.ts`, `web/lib/pfad-pruefung.ts`,
  `database/event_seo_2026-11-05.sql`, `database/event_seo_ziel_2026-11-05.sql`,
  `database/auth_rollen.sql`, `database/schema.sql` (Unique auf Titel+Datum+Ort+Uhrzeit),
  `scraper/tier2/dlive.py` (URL-Deduplizierung).
- `postgrest/base_request_builder.py` `range`: `range(start, start+999)` wird zu `offset=start` und `limit=1000`.
- Python-Suite im Worktree, Interpreter `C:\Claude_DDD\.venv\Scripts\python.exe`:
  `unittest discover -s tests` → **1126 Tests, OK, 1 skipped** (11,8 s). Die acht neuen Fälle stecken darin.
- Dieselbe In-Memory-Datenbank wie die Tests (`FakeDb`), zusätzlich nachgestellt:
  zweiter Lauf nach dem Umstellen, Event ohne Uhrzeit, leere `quellen`, Ausblenden bei altem `zuletzt`,
  Deckel 40, Verbindungsabriss mitten in der Uhrzeit-Änderung, Rückkehr einer ausgeblendeten Vorstellung,
  Schritt 1b mit anderem Titel auf derselben Adresse. Ergebnisse stehen bei den Befunden.

## Befunde

### 1. mittel · `database/client.py` `_veraltete_ausblenden` (397–401, 684) · Eine fehlende Vorstellung wird dauerhaft ausgeblendet

Die Bedingung „zuletzt gesehen vor `erstellt_am` der behaltenen Zeile“ trägt nur, wenn `zuletzt` den letzten Lauf abbildet.
`zuletzt` wird höchstens alle 7 Tage neu geschrieben (`pipeline/quellen_rang.py` 196, 228–237). Eine Vorstellung, die
weiter im Programm steht, kann ein `zuletzt` von vor dem Anlegen der Schwesterzeile tragen.

Nachgestellt: gespeichert 15:00 (`zuletzt` 2026-11-01) und 20:00 (`erstellt_am` 2026-11-05), der Lauf liefert nur 20:00.
Ergebnis: die 15:00-Zeile wird `abgelehnt` und bekommt eine 301. Liegt `zuletzt` der 15:00-Zeile nach dem Anlegen der
20:00-Zeile, bleiben beide stehen (der vorhandene Test deckt nur diese zweite Lage).

Dass der Lauf nur eine Uhrzeit liefert, heißt bei mehreren Scrapern schon vor `events_speichern`, dass eine zweite
Zeile derselben Adresse verworfen wurde. `scraper/tier2/dlive.py` 330–341 behält je `url_detail` nur den ersten
API-Eintrag; dasselbe Muster haben unter anderem Schauspielhaus (707–709), Ticketmaster, Rausgegangen und zakk.
Zwei Vorstellungen mit derselben Detailadresse kommen in `einzel` (client.py 550) deshalb immer als eine Uhrzeit an.

Die Ausblendung bleibt. Der nächste Lauf mit beiden Uhrzeiten setzt `abgelehnt` nicht zurück: Schritt 1 (584–600)
filtert `abgelehnt` nicht und schreibt die 15:00-Lieferung auf die unsichtbare Zeile. Nachgestellt: beide Zeiten im
Folgelauf, sichtbar bleibt nur 20:00, Zähler `veraltet_ausgeblendet` ist 0.

Vorschlag: Altzeilen nur ausblenden, wenn die behaltene Zeile in diesem Lauf neu angelegt oder per Schritt 1b
umgestellt wurde. Solange historisch schon zwei Uhrzeiten derselben Seite existieren, nichts ausblenden.
`zuletzt` für diesen Vergleich nicht als „im letzten Lauf gesehen“ lesen.

### 2. mittel · `database/client.py` `_verlegter_termin` (360–375, 658–662) · Die einzige Zeile wird umgestellt, auch wenn es eine andere Vorstellung ist

Schritt 1b verlangt eine gespeicherte Zeile, eine andere Uhrzeit und keine Zeile mit der neuen Uhrzeit. Titelgleichheit
prüft er nicht. `url_ist_eigen` gilt für die ankommende Überschrift.

Nachgestellt, dieselbe Castello-Adresse wie im Test:

- Gespeichert „Die ProSieben Promi Tischtennis WM“ um 20:00. Geliefert „Promi Tischtennis Matinee“ um 15:00.
  Ergebnis: eine Zeile, Titel bleibt der alte, Uhrzeit wird 15:00, `uhrzeit_verlegt` 1, nichts neu gespeichert.
- Dieselbe Überschrift, nur die Uhrzeit wechselt von der einzigen gespeicherten Zeit auf eine andere: die Zeile wird
  umgestellt. Das ist die gewollte d.live-Verlegung und zugleich der Fall „20:00 gestrichen, 15:00 neu unter derselben
  Adresse“.

`quellen`, Rang und Quellenwechsel laufen danach über `_anreicherungs_update_bauen`. Der Schlüssel verlangt dieselbe
Hauptquelle, ein Rangwechsel findet auf diesem Treffer deshalb nicht statt. Die Uhrzeit wird danach erzwungen, außer
`uhrzeit` steht in `redaktion_felder`. Eine zweite Quelle auf der Zeile hält Schritt 1b nicht auf (`_nur_von` gilt nur
beim Ausblenden).

Vorschlag: Schritt 1b an dieselbe normalisierte Überschrift binden (wie Schritt 1). Die reine Uhrzeit-Verlegung der
drei d.live-Fälle bleibt damit möglich. Nach dem ersten Lauf die Zeile „Geänderte Uhrzeiten“ und die betroffenen
Slugs stichprobenartig ansehen.

### 3. mittel · `database/client.py` `events_speichern` (658–668, 686–690) · Abgerissene Verbindung legt die zweite Zeile doch an

Die Uhrzeit im Index wird geändert, bevor `update` zur Datenbank geht. Der zweite Versuch (Kommentar 575–576: je Lauf
etwa ein Event) läuft mit diesem Index weiter. `_verlegter_termin` sieht die neue Uhrzeit schon im Speicher und gibt
`None` zurück. Schritt 2 vergibt `-b`, es wird eingefügt. Die alte Zeile in der Datenbank hat die alte Uhrzeit noch.

Nachgestellt: erstes `update` wirft `ConnectionTerminated`, der Schreibvorgang ist nicht angekommen.
Ergebnis: zwei sichtbare Zeilen (20:15 und 20:00), Zähler gleichzeitig `gespeichert` 1, `duplikate` 1,
`uhrzeit_verlegt` 1. Der Zähler meldet eine Umstellung, die nicht stattgefunden hat.

Doppeltes Ausblenden ist auf diesem Pfad unkritisch: `_veraltete_ausblenden` fängt Fehler je Zeile ab und entfernt
sie erst nach beiden Schreibvorgängen aus dem Index. Der Schaden sitzt in der Reihenfolge Index vor `update`.

Vorschlag: Index und Zähler erst nach erfolgreichem `update` anfassen. Dann findet der zweite Versuch die Zeile
entweder schon mit der neuen Uhrzeit (Schritt 1) oder stellt sie erneut um (Schritt 1b).

### 4. gering · `database/client.py` `_nur_von` (354–357) · Leere Quellenliste gilt als „nur diese Quelle“

Nachgestellt: Altzeile mit `quellen = []`, neuere Zeile mit der neuen Uhrzeit, Lauf liefert nur die neue Zeit.
Die Altzeile wird ausgeblendet (`veraltet_ausgeblendet` 1). Dieselbe Wahrheit gilt, wenn die Spalte fehlt
(`_QUELLEN_SPALTE["da"]` falsch, Index ohne `quellen`, 324): die leere Menge ist Teilmenge von `{quelle}`.

In der laufenden Datenbank ist die Spalte vorbelegt (`database/quellen_spalte_2026-11-24.sql` 18–88, inkl. `zuletzt`).
Neue Zeilen bekommen die Liste in `events_speichern`. Offen ist der Zweig „Spalte fehlt oder Liste leer“.

Vorschlag: bei fehlender oder leerer Liste `False` zurückgeben und nicht ausblenden.

### 5. gering · `database/client.py` `_termin_schluessel` (295–303) und Index (335–336) · Adresse nur ohne Schrägstrich am Ende

Verglichen wird `strip` plus `rstrip("/")`, sonst Zeichen für Zeichen. `url_ist_eigen` kleinschreibt für sich,
der Schlüssel nicht. `https://Host/pfad`, `www`, Abfrageteil oder `#…` treffen die gespeicherte Zeile nicht.
Es entsteht eine weitere Zeile, wie vor dem Fix. Ein falsches Ausblenden entsteht daraus nicht.

Vorschlag: nur angleichen, wenn eine Quelle die Adresse wirklich so schwankend liefert (Host klein, `www` weg,
Abfrage und Fragment weg).

### 6. gering · `database/client.py` `_termin_index_laden` (316–344) · Alle sichtbaren Termine ab heute, seitenweise

Jeder Speicherlauf liest `abgelehnt = false` und `datum >= heute`, Spalten schmal plus `quellen`, geordnet nach `id`.
`.range(start, start+999)` fordert 1000 Zeilen an; die Schleife geht weiter, solange eine Seite voll ist, und hört
bei einer kürzeren auf. Das ist dieselbe Seitengröße wie `pipeline/dubletten_sql.py` und `pipeline/indexnow.py`
(`SEITENGROESSE = 1000`). Ein stilles Abschneiden nach der ersten Seite setzt voraus, dass jede Antwort genau 1000
Zeilen hätte und `offset` ignoriert würde; der Client schickt `offset` und `limit`.

Größenordnung: der Quellen-Plan nannte am 23.11. 1.647 sichtbare künftige Events, damals bei einem Fenster von
60 Tagen (`docs/plan-quellen-ausbau-2026-11-23.md`). Fenster gehen inzwischen bis 365 Tage, die Zahl liegt höher
und bleibt bei einigen Tausend: wenige Anfragen, Sekunden, nicht der Posten der 185 von 240 Minuten.
Ein Fehler verwirft den ganzen Index und lässt die alte Logik laufen (Test `test_index_fehler_alte_logik`).

Vorschlag: nichts vor dem ersten Deploy. Später optional `quelle_name` / `quelle_url` der Schlüssel serverseitig filtern.

### 7. gering · `database/client.py` (397–401) · Uhrzeiten-Vergleich der Zeitstempel als Text `[:19]`

`_jetzt_iso` (133–135) und die übliche PostgREST-Antwort sind `YYYY-MM-DDTHH:MM:SS` plus Offset, optional mit
Mikrosekunden. `[:19]` schneidet beide auf die Sekunde. Dieselbe Zeitzone und dasselbe `T` vorausgesetzt, stimmt
die Reihenfolge. Ein Leerzeichen statt `T` oder ein anderes Offset (`+01:00` gegen `+00:00`) dreht den Vergleich,
weil nur die ersten 19 Zeichen zählen und nicht der absolute Zeitpunkt. `quellen_vereinigen` parst dafür
`datetime.fromisoformat`.

Vorschlag: denselben Parse für `zuletzt` und `erstellt_am` verwenden.

### 8. gering · `database/client.py` (408–415) · Ausblenden und 301 sind zwei Aufrufe

Zuerst `abgelehnt = true`, danach Upsert in `event_seo_entscheidungen`. Schlägt der zweite Aufruf fehl, bleibt die
Zeile unsichtbar und der erste Aufruf ist schon gespeichert. Der Index lädt beim nächsten Lauf nur
`abgelehnt = false`, der Upsert wird nicht wiederholt. `pfadPruefen` findet abgelehnte Events nicht
(`web/lib/pfad-pruefung.ts` 182): die alte Adresse antwortet 404.

Der Normalfall schreibt beide Zeilen. Das Ziel `/event/<kategorie_web>/<slug>` erfüllt `zielErlaubt` und den
Check `event_seo_ziel_intern`. Eine falsche Kategorie im Pfad leitet die Website per 308 auf die kanonische
Adresse (`pfad-pruefung.ts` 468).

Vorschlag: bei fehlgeschlagenem Upsert `abgelehnt` in diesem Lauf nicht stehen lassen, oder den Upsert beim
nächsten Lauf für bereits abgelehnte Zeilen dieses Schlüssels nachholen.

### 9. gering · `tests/test_uhrzeit_verlegt_2026_12_10.py` · Die mittleren Fälle fehlen

Die acht Tests sind grün und treffen Umstellen, zwei Uhrzeiten im selben Lauf, Redaktion, Übersichtsadresse,
Altlast plus 301, ausverkaufte Vorstellung mit frischem `zuletzt`, zweite Quelle, leeren Index.

Es fehlt: Folgelauf nach dem Umstellen, Event ohne Uhrzeit, leere `quellen`, Deckel 40, Verbindungsabriss
während des Uhrzeit-Updates (Befund 3), älteres `zuletzt` bei zwei echten Vorstellungen (Befund 1), anderer Titel
auf derselben eigenen Adresse (Befund 2).

Vorschlag: Befund 1 und 3 als Tests festnageln, bevor der Pfad live läuft.

### 10. gering · `database/uhrzeit_verlegt_2026-12-10.sql` Teil 1 · Verdachtsliste mit demselben 7-Tage-Loch

Teil 1 ist lesend. Typen passen: `uhrzeit` ist `TIME` (`database/schema.sql`), `redaktion_felder` ist `TEXT[]`
(`database/admin_events_2026-11-23.sql`), `quellen` ist `JSONB`. `array_length` einer leeren Liste ist NULL,
`COALESCE` macht daraus 0. `zuletzt` aus der Vorbelegung ist ein Zeitstempel und lässt sich zurückcasten.

Die Liste kennt den aktuellen Lauf nicht. Zwei echte Vorstellungen derselben Seite erscheinen dort, solange
`zuletzt` der älteren Zeile (bis zu 7 Tage alt) vor `erstellt_am` der neueren liegt, auch wenn beide weiter
geliefert werden. Der Kommentar im SQL („normalerweise nicht“) gilt erst nach der nächsten `zuletzt`-Schreibung.
Teil 1 nicht als Liste zum Ausblenden verwenden.

Teil 2 trifft nur die drei Slugs und nur, wenn die alte Uhrzeit noch auf der alten Zeile steht und die neue Zeile
sichtbar ist. Wiederholbar (`UPDATE` plus `ON CONFLICT (event_id)`). Der Kontrollblock unterscheidet `ok`,
fehlende Zeile und „Uhrzeit oder neue Zeile passt nicht“. Ein schon erreichter Zielzustand (abgelehnt und dasselbe
Ziel) erscheint als `ok`. Gegen die Live-Datenbank nicht ausgeführt; die Slugs sind eng genug, dass ein Fehltreffer
die Kontrolle auf „nicht geändert“ setzt.

## Geprüft, ohne Befund

1. **Reihenfolge.** Schritt 0 (`_abgleich_redaktion`, Uhrzeit gleich oder eine fehlt) → Schritt 1 (Titel, Datum, Ort,
   Uhrzeit gleich oder eine fehlt) → Schritt 1b → Slug → `bester_treffer`. 1b läuft nur, wenn 0 und 1 leer sind.
   Die Redaktion behält ihre Uhrzeit, die Zeile wird nicht ein zweites Mal angelegt (Test). Jedes gesetzte
   `redaktion_felder` blockiert das Ausblenden, auch wenn das Feld nicht `uhrzeit` ist.

2. **Schlüssel nach `deduplizieren`.** Der Schlüssel ist die Hauptquelle des Laufs (`quelle_name`, `quelle_url`, Datum),
   der Index gruppiert die gespeicherten Hauptfelder genauso. Nach einem Rangwechsel der gespeicherten Hauptquelle
   trifft 1b daneben; es bleibt bei der alten Logik (weitere Zeile), ein Ausblenden der fremden Hauptquelle findet
   nicht statt. Rausgegangen hat keinen Sonderpfad.

3. **Event ohne Uhrzeit.** `None` kommt nicht in `einzel` (550), Schritt 1b kehrt sofort zurück (366). Nachgestellt:
   Lieferung ohne Uhrzeit auf eine Zeile mit 20:15 → keine zweite Zeile, Uhrzeit bleibt 20:15, `uhrzeit_verlegt` 0.
   Das ist Schritt 1 (fehlende Uhrzeit zählt als derselbe Termin), nicht der neue Pfad.

4. **Zweiter Lauf nach gelungener Umstellung.** Nachgestellt: erster Lauf stellt 20:15 auf 20:00 (`uhrzeit_verlegt` 1),
   zweiter Lauf findet die Zeile über Schritt 1 (`gespeichert` 0, `uhrzeit_verlegt` 0). Eine Zeile.

5. **Deckel.** Nachgestellt mit 41 anderen Uhrzeiten: 40 ausgeblendet, eine bleibt, 40 SEO-Zeilen, Warnung im Log,
   der Lauf läuft weiter.

6. **Unique `(titel, datum, ort, uhrzeit)`.** Schritt 1b läuft nur, wenn Schritt 1 keine Zeile mit der neuen oder
   einer leeren Uhrzeit gefunden hat. Das `UPDATE` der Uhrzeit kollidiert damit nicht mit einer zweiten Zeile
   desselben Titels. Der Slug der umgestellten Zeile bleibt. `event_seo_entscheidungen.slug` ist je Event eindeutig;
   der Upsert geht über `event_id`.

7. **301 auf der Website.** `proxy.ts` 124–130 liest `event_seo_entscheidungen` über den Slug (`seoAktionFuer`),
   vor der Pfadprüfung, Cache bis 10 Minuten (`seo-entscheidungen.ts`). Ziel wie `dubletten_sql.py`:
   `/event/<kategorie_web>/<slug>`, `family` wird `familie` (`pipeline/indexnow.py` `kategorie_web`).
   Lesen ist für `anon` erlaubt. Schreiben: die Pipeline nutzt `SUPABASE_SERVICE_KEY`; `service_role` umgeht RLS
   (`database/auth_rollen.sql` 157, dasselbe Muster wie das Schreiben nach `events`). Die Policies der SEO-Tabelle
   nennen nur `anon`/`authenticated`. Teil 2 im SQL-Editor läuft als postgres und hängt nicht an diesem Schlüssel.
   Ohne Service-Schlüssel scheitert schon das Event-Update, die Zeile bleibt sichtbar.

8. **Index bei Netzfehler.** Exception → `{}` → alte Logik, auch wenn eine frühere Seite schon gelesen war.
   Der zweite Versuch eines anderen Fehlers (kein Verbindungsabriss) zählt als Fehler und legt nichts an.

## Gesamturteil

Die drei bekannten d.live-Fälle (eine Seite, alte und neue Uhrzeit, zweite Zeile `-b`) trifft der vorgesehene Weg:
Schritt 1 findet die Zeile mit der neuen Uhrzeit, das Ausblenden trifft die ältere, sofern sie vor dem Anlegen der
neuen zuletzt bestätigt wurde. Teil 2 des SQL ist dafür eng und wiederholbar.

Vor dem Deploy von `events_speichern` Befund 3 korrigieren: der zweite Versuch nach einem Verbindungsabriss legt
die Dublette an, die der Fix verhindern soll, und das Log zählt eine Umstellung, die nicht geschrieben wurde.
Befund 1 und 2 sind das Restrisiko, sobald eine Quelle für eine eigene Adresse nur eine von mehreren Vorstellungen
liefert oder die einzige gespeicherte Zeile eine andere Vorstellung ist. Teil 1 nur ansehen, nicht als
Ausblend-Liste ausführen. Nach dem ersten Lauf die Logzeile „Geänderte Uhrzeiten“ und die ausgeblendeten Slugs prüfen.

## Bewertung durch Claude (10.12.2026)

Alle Befunde am Code nachvollzogen; 1–3 bestätigt.

| Nr. | Status | Umsetzung |
|---|---|---|
| 1 | angenommen, anders gelöst | Das Ausblenden im Lauf ist ganz entfernt (`_veraltete_ausblenden`, Deckel, `_nur_von`, `_zuletzt_gesehen`). Es fängt nur Altlasten ab, und dafür trägt `zuletzt` nicht sicher. Altlasten: SQL Teil 2 (drei d.live-Fälle), weitere über Teil 1 ansehen und im Admin ausblenden. Test `test_altzeilen_werden_nicht_ausgeblendet` |
| 2 | angenommen | Schritt 1b nur bei gleichem Titel (normalisiert: klein, Umlaute, nur Buchstaben/Ziffern) und genau einer gespeicherten Zeile des Schlüssels. Tests `test_anderer_titel_…`, `test_titel_schreibweise_egal` |
| 3 | angenommen | Index und Zähler erst nach erfolgreichem `update`; der zweite Versuch stellt wieder um. Test `test_abgerissene_verbindung_beim_umstellen` |
| 4, 7, 8 | entfallen | betrafen nur das Ausblenden |
| 5 | angenommen | `_url_norm`: Schema/Host klein, ohne `www.`, ohne Fragment und Schrägstrich am Ende; Abfrageteil bleibt. Test `test_adresse_mit_www_und_schraegstrich` |
| 6 | so belassen | Index lädt jetzt nur `id,titel,uhrzeit,quelle_name,quelle_url,datum` (ohne `quellen`) |
| 9 | angenommen | Tests ergänzt: Folgelauf, ohne Uhrzeit, Verbindungsabriss, anderer Titel, Adresse, zweite Quelle (13 Tests) |
| 10 | angenommen | Teil 1: alte Zeile seit über 12 Tagen nicht bestätigt, die andere innerhalb von 12 Tagen; nur Zeilen mit genau einer Quelle. Bleibt „nur ansehen“ |

Python-Tests: 1131, OK (1 übersprungen).
