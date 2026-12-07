# Cursor-Prüfung 8 – Schritte 4 und 5, 30.11.2026

Geprüft: die Umsetzung der Schritte 4 und 5 im Worktree `DD-social` gegen `docs/plan-social-2026-11-25.md` (Abschnitt 15), gegen `database/social_2026-11-30.sql` und `database/social_2026-11-30_2.sql`, gegen Graph API v27.0 und gegen den Claude-Aufruf, wie ihn `pipeline/magazin.py` schon benutzt. Kein Code geändert.

Die Befunde aus Prüfung 7 sind im Takt, in der Auswahl und in der Bild-Warteschlange so eingearbeitet, wie Abschnitt 15 sie beschreibt. `social.yml` ist neu; sie enthält kein `META_*`.

## Befunde

### 1 · mittel · `web/app/admin/social/liste.tsx:175-178`, `web/app/api/admin/social/route.ts:81-96`, `database/social_2026-11-30.sql:398-408`

**Befund.** Ein Vorschlag mit `pruefung.ergebnis = rot` lässt sich in der Oberfläche nicht freigeben, auch nicht nachdem der Text korrigiert wurde. Der Knopf ist bei Rot aus (`pruefRot`). Speichern schreibt Caption und Folien, lässt `pruefung` aber stehen (`admin_social_bearbeiten` setzt sie nicht zurück). Nach dem Speichern ist der Knopf wieder da und weiter gesperrt. Abschnitt 5.3 sagt: speichern trotz Rot, freigeben erst nach einer Bearbeitung. Die Bearbeitung hebt die Sperre nicht auf. Umgekehrt prüft die Route `freigeben` das Vermerk-Feld nicht. Ein direkter Aufruf gibt einen roten Text frei, auch mit Link oder falschem Preis, ohne dass jemand ihn angefasst hat.

**Vorschlag.** Die Route lehnt `freigeben` ab, solange `ergebnis` rot ist und `bearbeitet_am` leer ist. Eine gespeicherte Bearbeitung hebt die Sperre auf, oder das Speichern setzt den Vermerk auf „bearbeitet“, ohne die Meldungen zu löschen.

### 2 · mittel · `pipeline/social.py:591-617` und `database/social_2026-11-30.sql:346-357`

**Befund.** Die Reel-Caption kann andere Events beschreiben als das Video. Der Job schreibt die Caption aus den Folien des Karussell-Vorschlags. Die SQL-Freigabe kopiert danach die Folien und `event_ids` des bereits freigegebenen Karussells, die Caption nicht. Bearbeitet jemand das Karussell, setzt `social_reel_zuruecksetzen` das Reel nur auf `vorschlag` zurück und löscht das Video; Caption und Folien des Reels bleiben die alten. Gibt man das Reel frei, bevor der nächste Lauf die Caption neu schreibt, entstehen die Bilder aus dem neuen Karussell und der Text aus dem alten. Danach ist das Reel `freigegeben`, der tägliche Lauf fasst es nicht mehr an (`gesperrt`).

**Vorschlag.** Beim Freigeben die Caption verwerfen, wenn die `event_ids` des Karussells nicht mehr die des Reel-Vorschlags sind, und den Job zwingend neu schreiben lassen. Oder die Freigabe in diesem Fall ablehnen.

### 3 · mittel · `pipeline/social.py:614-617`, `web/lib/social/pruefen.ts:38`

**Befund.** „Dieselben Event-IDs, kein neuer Text“ ist für Datum und Ort vertretbar, für Uhrzeit und Bild nicht. Der tägliche Lauf lässt Folien und Caption stehen, sobald die IDs gleich sind. Die Vorab-Prüfung vergleicht nur Datum und Ort (außerdem Absage, Ablehnung, „vorbei“, gesperrten Host). Eine geänderte Uhrzeit bleibt auf der Folie und in der Caption; eine neue `bild_url` am Event auch, solange die alte Adresse nicht gesperrt ist. Bei einer Story mit `story_auto` sieht das niemand vor dem Schnappschuss: die Story ist schon `freigegeben`, der Lauf überschreibt sie nicht. Datum oder Ort führen zum Abbruch (`fehler` bzw. Folie übersprungen), der Post geht damit nicht falsch hinaus, der Slot ist aber bis „Neu erzeugen“ tot, weil der Lauf ihn nicht auffrischt.

**Vorschlag.** Zusätzlich zu den IDs Uhrzeit, Ort und `bild.original` vergleichen. Weicht etwas ab, Folien neu bauen; den Modelltext nur neu anfordern, wenn sich die Auswahl der Events ändert. In der Vorab-Prüfung die Uhrzeit wie Datum und Ort behandeln.

### 4 · gering · `pipeline/social.py:426-522`

**Befund.** Von den genannten Prüflücken sind drei echt, zwei nicht. „Samstag“ ohne Datum und eine Uhrzeit („20 Uhr“, „20:00“) prüft der Code nicht; `daten_im_text` kennt nur Tag plus Monat und `TT.MM.`. „12 Euro“ und „12 €“ erkennt `BETRAG`. Nicht erkannt werden „Euro 12“ und ausgeschriebene Beträge. Ein `@` in einer Mailadresse löst keinen Fehlalarm aus (`(?<![\w.])`). Fehlalarme gibt es bei Domain-Wörtern im Titel (`stadt.de`, `radio.nrw`) und bei einem Datum im Titel, das nicht das Veranstaltungsdatum ist (`Jubiläum 1.5.`). Der zweite Versuch bekommt die Meldungen als `korrekturen_aus_der_pruefung`. Bleibt es rot, wird mit `ergebnis: rot` und `meldungen` gespeichert; die Liste liest genau diese Felder.

**Vorschlag.** Wochentage nur zulassen, wenn sie zum Datum eines Events des Posts passen, und Uhrzeiten gegen das Feld `uhrzeit` prüfen. Das URL-Muster nicht auf Tokens anwenden, die aus einem Event-Titel stammen.

### 5 · gering · `pipeline/social.py:860-878`

**Befund.** `ffprobe_pruefen` prüft H.264, `yuv420p`, 1080×1920, AAC 48 kHz stereo und die Dauer. Profil high, 30 fps und geschlossene GOP prüft es nicht. `atome_pruefen` prüft moov vor mdat und kein `elst`. Der ffmpeg-Befehl setzt das Fehlende (`-profile:v high`, `-r 30`, `-flags +cgop`, `-movflags +faststart`, `-use_editlist 0`). Ein unbekannter Schalter bricht den Lauf ab (`check=True`), ein still abweichendes Profil würde die Prüfung aber bestehen. Die 45-MB-Grenze liegt unter der Bucket-Grenze von 100 MB (`file_size_limit` 104857600).

**Vorschlag.** In `ffprobe_pruefen` `profile`, `avg_frame_rate` und, soweit ffprobe sie liefert, die GOP-Flags mitprüfen.

## Durchgespielt, ohne weiteren Befund

**Prüfung 7.** Vor jedem Facebook-Foto und -Karussell gleicht der Takt zuerst ab (`takt.ts:265-271`). Ein Treffer wird gespeichert, es wird nicht erneut gepostet. Scheitert der Abruf, wird nichts gepostet. Ein Doppelpost ist damit ausgeschlossen, solange der Beitrag in `/posts` steht und der Text nach dem Zusammenziehen der Leerzeichen gleich ist. Bleibt ein Rest: die Liste führt den Beitrag auch fünf Minuten später nicht, oder Facebook verändert den Text. Dann veröffentlicht der nächste Takt neu. Ein leerer Text trifft nie. Dasselbe Fenster kann einen anderen Beitrag mit demselben Text erwischen (erster Treffer in den letzten zehn Einträgen, ab frühestem Zeitpunkt minus 24 h). Dann wird dieser Post nicht veröffentlicht und bekommt die fremde ID. Zwei gleiche Captions an einem Tag sind bei den festen Hashtags und den unterschiedlichen Formaten unwahrscheinlich; das Fenster erzeugt so einen ausgelassenen Post, keinen zweiten. Instagram nutzt `gefunden` nur nach einer Fehlerantwort, mit demselben Bezug, und veröffentlicht denselben Container erneut, nicht einen neuen.

**Facebook-Reel.** `fb_video_id` wird erst nach gelungenem Upload geschrieben. Ein Upload-Fehler ist `UploadFehler` und zählt bis `VERSUCHE_MAX`; der nächste Takt macht einen neuen Start. Der erste Start wird nie per `finish` veröffentlicht. Nach einem `finish` mit Fehlerantwort und ohne Listeneintrag wird `unklar`, ohne zweites `finish`. Zwei veröffentlichte Reels entstehen automatisch nicht. Offen bleibt nur „Erneut posten“, wenn ein `finish` ohne Antwort schon veröffentlicht hat und die ID nicht gespeichert wurde. Das ist der bekannte Rest von E10, kein neuer Weg.

**Gratis-Regel und Warteschlange.** Ist die Kategorie voll, ersetzt das kostenlose Event das letzte derselben Kategorie, sonst das letzte insgesamt. Drei gleiche entstehen so nicht. `mitBildPlatz` und `bildFuerFolie` rufen sich nicht verschachtelt auf: der Schnappschuss holt den Platz ab, bevor die Folie gerendert wird. Ein Deadlock entsteht daraus nicht.

**Wochenplan.** `zeitpunkt` hängt `Europe/Berlin` an. Die Slots liegen bei 8:30, 12:00, 17:00 und 18:00, also außerhalb der fehlenden Stunde im März. Der Cron 04:00 UTC ist im Winter 05:00 und im Sommer 06:00 Berliner Zeit, immer vor der Story um 8:30. Es werden nur Termine mit `geplant_fuer > jetzt` genommen. Sortiert wird nach Tag und `SLOT_REIHE`; das Karussell (Do) steht vor dem Reel (Fr). Im selben Lauf sieht das Reel das eben geschriebene Karussell. Fehlt es, entfällt das Reel.

**Magazin.** 12 Stunden Vorlauf. Die Woche hat als einzigen Kandidaten `gueltig_von`; der Magazin-Job lässt dort nur einen Montag zu (`magazin.py:91`). Der Monat probiert den 1., 2. und 3. und entfällt sonst. Der tägliche Lauf holt nach, solange der Termin in der Zukunft liegt und `gueltig_von` nicht älter als sieben Tage ist. Der Anstoß übergibt `slot`.

**Nutzlast.** `social_vorschlag_setzen` bekommt slot, typ, kanaele, geplant_fuer, tag, event_ids, beitrag_id, folien, Captions, pruefung, ki_kosten_usd. `status = freigegeben` setzt der Job nur bei einer Story mit `story_auto`; die Funktion lehnt es sonst ab. `ki_kosten_usd` kommt als Zahl und wird addiert. Ein Post mit anderem Status oder gesetztem `bearbeitet_am` liefert `unveraendert` und wird nicht überschrieben. Der Job prüft dasselbe vorher und ruft dann gar nicht erst auf.

**Folien.** `art`, `event_id`, `datum`, `ort`, `bild` passen zu `folien.tsx`, `pruefen.ts` und `schnappschuss.ts`. `url` und `ort_instagram` stehen nicht im Typ `EventFolie`. `aenderungenPruefen` übernimmt die alte Folie per Spread, die Zusatzfelder bleiben erhalten und werden nirgends gerendert oder geprüft. Sie schaden nicht.

**Claude.** Modell `claude-sonnet-5-5`, `output_config` mit `json_schema` und `effort: medium`, Ausweich-Header und `fallbacks: default` wie im Magazin. `refusal` und `max_tokens` werfen, der Slot wird nicht gespeichert, die anderen laufen weiter. Kosten $2 und $10 je Million. Die Eingabe enthält Event-Felder und `beschreibung_kurz` (nur mit Nachweis). Keine Konten, keine Mailadressen, keine IP.

**Links und Hashtags.** Der Code hängt an Instagram keinen Link, nur „Link in Bio“ und die Liste aus `social_hashtags.py` (drei feste, höchstens fünf weitere, zusammen 8). An Facebook hängen nur `SITE_URL` plus die Event-URL der Route (`https://diesdas.events/...`) oder der Magazin-Slug. Ein Link, den das Modell trotzdem schreibt, bleibt im Text, wird rot markiert und fällt unter Befund 1.

**Reel-Video.** Der Befehl ist in sich stimmig: Standbild, `zoompan` mit `d` Frames, `settb=AVTB`, xfade-Offset je um die Überblendung vor dem Ende des bisherigen Stücks, stille Stereospur in derselben Länge, `-t` und `-shortest`. Upload nach `social/<id>/<version>/reel.mp4` mit upsert, öffentliche URL. `freigegeben → bereit` nur aus `freigegeben`; lehnt die Funktion ab, wird die Datei gelöscht. ffmpeg läuft nur bei `vorschlaege`, `reel` und `taeglich`.

**Aufräumen und Erinnerung.** Nur `gepostet`, `verfallen`, `verworfen`, `fehler`, und nur wenn `geaendert_am` 30 bis 60 Tage zurückliegt. `gepostet` zusätzlich erst 30 Tage nach `gepostet_am`. Ordner ohne `id` werden bis Tiefe 3 betreten, Dateien gelöscht. Vorschlag, freigegeben, bereit, wird_gepostet, container_wartet, teilweise und unklar fallen nicht in die Abfrage. Die Mail nennt Slot, Wochentag und Uhrzeit, keine Event-Texte und keine Konten. Ein Lauf schickt höchstens eine Mail. Ein zweites `taeglich` am selben Tag würde erneut schicken; der Cron läuft einmal. `concurrency` lässt Läufe nacheinander, bricht keinen ab.

**Workflow.** Cron ohne Eingaben setzt die Aufgabe auf `taeglich` und läuft nur bei `SOCIAL_AKTIV == 1`. `dry_run: "false"` aus `job-anstoss.ts` ist die Textform, die die Dispatch-API für eine boolesche Eingabe verlangt. In der `if`-Bedingung ist das falsch, der Lauf hängt dann am Schalter. Die Shell hängt `--dry-run` nur an, wenn der Wert `true` ist. Zusätzlich bricht `main` ohne `SOCIAL_AKTIV=1` ab, bevor etwas geschrieben wird. Post-ID und Slot werden gegen UUID und die Slot-Liste geprüft, bevor sie in der Kommandozeile stehen. Die drei Anstöße passen: Reel `reel --post`, Neu erzeugen `vorschlaege --post`, Magazin `vorschlaege --slot`.

**Eine Woche.** Montag 05:00 MEZ: Stories bis Donnerstag, Tipp Dienstag, Karussell Donnerstag, Reel Freitag, soweit die Termine vorausliegen. Freigabe rendert den Schnappschuss und setzt bereit (Reel: freigegeben, Video im nächsten Lauf oder per Anstoß, dann bereit). Der Takt postet nur bei Modus `an`. `/links` zeigt gepostete Events der letzten sieben Tage. Auswahl 503 oder Timeout: der Slot bleibt leer, der nächste Tag holt ihn, solange der Termin noch in der Zukunft liegt. Modell lehnt ab: der Slot wird übersprungen, die anderen nicht. Karussell nach der Reel-Freigabe bearbeitet: das Reel geht auf `vorschlag` zurück, das Video wird gelöscht; die Caption bleibt (Befund 2), solange das Reel noch nicht `wird_gepostet` oder weiter ist, sonst sperrt die SQL die Bearbeitung. Story ohne `story_auto`: Status `vorschlag`, der Takt fasst sie nicht an. Sommerzeit: die festen Uhrzeiten existieren, der Lauf am Sonntagmorgen bleibt vor 08:30.

**Rechte.** Der Schlüssel steht im Kopf `x-social-schluessel`, httpx loggt auf Warnung, die Tests prüfen, dass er nicht in der Meldung steht. Der Job hat keine Meta-Variablen. Bilder kommen nur aus der Auswahl-Route; der Schnappschuss prüft sie erneut. Der Job kann die Regeln S5, S8 und S9 nicht durch eine eigene Adresse ersetzen.

## Testlücken

`tests/test_social.py` und `web/tests/social-*.test.ts` würden Folgendes nicht sehen:

- Freigeben bleibt nach einer Korrektur gesperrt, und die Route lässt Rot ohne Bearbeitung durch (Befund 1).
- Reel-Caption und Karussell-Folien laufen auseinander, wenn das Karussell zwischen Vorschlag und Freigabe verändert wird (Befund 2).
- Uhrzeit oder Bild ändern sich bei gleichen Event-IDs (Befund 3). Der Test „doppelter Lauf“ prüft nur, dass kein zweites Mal das Modell gerufen wird.
- Wochentag „Samstag“, Uhrzeiten und „Euro 12“; Fehlalarm durch `stadt.de` oder ein Datum im Titel.
- Profil, Bildrate und GOP in `ffprobe_pruefen`. Ein echtes ffmpeg läuft nur, wo es installiert ist; lokal ist es das nicht.
- `inputs.dry_run` als Text `"false"` gegen einen echten Dispatch. Der Workflow-Test liest die Datei, er startet sie nicht.
- Zwei Admins gleichzeitig und `admin_pflicht` mit einem normalen Nutzer-JWT. Das ist in Prüfung 7 offen geblieben.

## Gesamturteil

**Abnahmefähig für den Deploy im Modus vorschau (Schritt 8): ja.**

Im Modus vorschau postet der Takt nicht, und der Job hat keinen Meta-Zugang. Die drei mittleren Befunde verfälschen Texte und können eine Freigabe blockieren; sie sollten behoben sein, bevor der Modus auf `an` geht. Für den Probebetrieb mit Freigabe in der Oberfläche reichen sie nicht, um den Deploy aufzuschieben.
