# Cursor-Prüfung 6: SQL aus Schritt 3 und Regeln S5–S9 — 30.11.2026

Geprüft: `database/social_2026-11-30.sql` gegen `docs/plan-social-2026-11-25.md` (E7, E10, Abschnitt 7, S5–S9) und gegen `database/admin_magazin_2026-11-23.sql`, `database/admin_grundlagen_2026-11-23.sql`. Kein Code und kein Plan geändert. Die Kontrolle „26 × ok“ wurde nicht erneut in der Datenbank ausgeführt.

**Schritt 4 kann beginnen: ja.** Tabellen, Rechte und der Automat tragen den Bau. Zwei Funktionen sollten per `CREATE OR REPLACE` nachgezogen werden, bevor die zugehörigen Admin-Knöpfe verdrahtet sind. Ein `ALTER TABLE` braucht Schritt 4 nicht.

---

## Mittel

### 1. Verwerfen setzt das Karussell auch bei gesperrtem Reel zurück

**Fundstelle:** `database/social_2026-11-30.sql:441–464`. Plan E7: Wird das Wochenend-Karussell bearbeitet oder verworfen und das Reel ist schon in einem gesperrten Status, wird das Karussell nicht angetastet.

**Befund:** `admin_social_bearbeiten` lehnt ab, wenn das Reel derselben Woche (`tag + 1`) auf `wird_gepostet`, `container_wartet`, `teilweise`, `unklar` oder `gepostet` steht (`:393–396`). `admin_social_verwerfen` prüft das nicht. Es setzt das Karussell immer auf `verworfen` und ruft danach `social_reel_zuruecksetzen` auf. Die setzt nur ein Reel in `freigegeben` oder `bereit` zurück (`:320`). Ein Reel, das schon postet oder online ist, bleibt liegen, das Karussell ist aber schon verworfen. Der Admin kann den Grund nicht mehr zeigen, weil die Funktion nicht ablehnt.

**Vorschlag:** Dieselbe Prüfung wie beim Bearbeiten an den Anfang von `admin_social_verwerfen` setzen und bei Treffer `{ok: false, grund: reel_gesperrt}` zurückgeben, ohne das Karussell zu ändern.

### 2. Die Reel-Freigabe verlangt einen Schnappschuss, den E10 ihr nicht gibt

**Fundstelle:** `database/social_2026-11-30.sql:351–356`. Plan E10: Alles-oder-nichts gilt für Feed, Karussell und Story. Das Reel geht von `vorschlag` nach `freigegeben`, das Video baut der Job aus den JPEGs des Karussells.

**Befund:** Die Anzahlprüfung läuft für jeden Typ, auch für das Reel, und sie läuft nach dem Kopieren der Karussell-Folien. `cardinality(p_bilder)` muss der Folienzahl entsprechen, sonst `schnappschuss_unvollstaendig`. Die Funktion übernimmt `event_ids` und `folien` vom Karussell, nicht dessen `bilder`. Ruft die Route die Freigabe ohne eine eigene Bilderliste auf, wie E10 es beschreibt, lehnt das schon ausgeführte SQL ab. Das Reel wird nicht `freigegeben`.

**Vorschlag:** Beim Reel die Prüfung aussetzen und `bilder` aus der Karussell-Zeile übernehmen. Feed, Karussell und Story behalten die Anzahlprüfung.

---

## Gering

### 3. Rausgegangen auf Amazon-S3 fällt durch die Host-Prüfung

**Fundstelle:** `database/social_2026-11-30.sql:89` (der Ausdruck sucht nur im Host). `pipeline/deduplication.py:46–47` und `database/client.py:117–118`. Plan S8 nennt die Hosts `rausgegangen.de` und `imageflow.rausgegangen.de`.

**Befund:** Der Scraper speichert die erste Adresse aus dem `srcset` (`scraper/tier1/rausgegangen.py:264–269`). In `tests/fixtures/rausgegangen_startseite.html` ist das `imageflow.rausgegangen.de`. Der Ausdruck sperrt diesen Host, weil er `rausgegangen` enthält. Dieselbe Erkennung im Dedup sucht `rausgegangen` in der ganzen URL und nennt als zweiten Ursprung `s3.eu-central-1.amazonaws.com/rausgegangen`. Dessen Host ist `s3.eu-central-1.amazonaws.com`. Der Ausdruck sperrt ihn nicht. Liegt so eine Adresse in `events.bild_url`, gilt das Bild als erlaubt, solange es 800 × 800 erreicht.

**Vorschlag:** Zusätzlich sperren, wenn der Host `amazonaws.com` ist und der Pfad `rausgegangen` enthält. Die Host-Liste aus S8 allein reicht für diesen Ursprung nicht.

### 4. Anhang B und die Schrittzeile beschreiben die alten Bildregeln

**Fundstelle:** Plan Anhang B, Zeile 504 („Grafiken, Symbolbilder“ und „Fotos, deren Rechteinhaber zugestimmt haben“). Schritt 2 in Abschnitt 11, Zeile 320 („mit Foto, Symbolbild, ohne Foto“). Zeile S3 daneben, die S5 und S8 ausdrücklich ändern.

**Befund:** E6, 5.1, Abschnitt 6, A3, A4 und Schritt 9 folgen S5 und S8: keine Symbolbilder, Veranstalterfotos ohne Einzel-Erlaubnis, Rausgegangen, Ticketmaster und Google bleiben draußen. Anhang B verspricht noch die Zustimmung jedes Rechteinhabers und nennt Symbolbilder. Anhang C ist nur noch die Nachfragevorlage. Das passt zu Abschnitt 6. Der Datenschutztext geht erst nach A1 live (Schritt 8). Für den Bau von Schritt 4 ändert der alte Absatz nichts. Wer Anhang B unverändert einsetzt, widerspricht S8.

**Vorschlag:** Anhang B an S5 und S8 anpassen, bevor er in den Deploy kommt. Die Schrittzeile 2 ist Historie. S3 nicht mehr als geltende Regel lesen.

### 5. Die Story-Anzahlprüfung sitzt nicht in `social_status_setzen`

**Fundstelle:** `database/social_2026-11-30.sql:202–233` und `:351–353`. Plan E10: Die Story wird im Takt nach vollständigem Schnappschuss `bereit`.

**Befund:** Stories legt der Job als `freigegeben` an (`:166`). `admin_social_freigeben` verlangt `status = 'vorschlag'` und prüft dort die Bildanzahl. Den Übergang `freigegeben` → `bereit` macht `social_status_setzen`. Das prüft nur den alten Status und übernimmt `bilder`, auch wenn die Liste kürzer ist als die Folien. Die Alles-oder-nichts-Regel muss die Takt-Route selbst einhalten. Das SQL verhindert eine halbe Story nicht.

**Vorschlag:** In der Takt-Route erst `bereit` setzen, wenn jede verbliebene Folie ein JPEG hat. Eine zusätzliche SQL-Prüfung ist nicht nötig, wenn der Test aus Abschnitt 12 das abdeckt.

---

## Zu den Fragen, ohne eigenen Befund

**Zustandsautomat.** `social_vorschlag_setzen` schreibt nur bei `ON CONFLICT`, wenn `status = 'vorschlag'` und `bearbeitet_am IS NULL` ist (`:185–192`). Trifft das nicht zu, liefert `RETURNING` keine Zeile und die Funktion `unveraendert`. `xmax = 0` unterscheidet in diesem Befehl eine neue Zeile von einer aktualisierten. Der Selbsttest deckt angelegt, aufgefrischt und unveraendert ab. `social_status_setzen` übernimmt nur `bilder`, `version`, `video_url`, `ig_container_ids`, `ig_media_ids`, `ig_permalink`, `fb_post_id`, `fb_video_id`, `fehler`, `versuche`, `container_seit`, `gepostet_am` und hängt den Verlauf an, höchstens 50 Einträge. `social_faellige` und `social_beanspruchen` nutzen dieselbe Bedingung: `bereit`, `teilweise` oder `container_wartet`, und `geplant_fuer <= now()`. `social_aufraeumen` geht a, dann b, dann c. `container_wartet` unter 60 Minuten fällt nicht unter die 6-Stunden-Frist. `IS DISTINCT FROM` ist die Verneinung von `IS NOT DISTINCT FROM`. Die erste Freigabe mit `bearbeitet_am IS NULL` trifft. Das Reel sucht das Karussell unter `tag - 1` mit Status `bereit` oder `gepostet`. Bearbeiten und das Reel-Zurücksetzen koppeln über `tag + 1`. Donnerstag plus ein Tag ist Freitag.

**Rechte.** Die Funktionen sind `SECURITY DEFINER` mit `search_path = public, pg_temp`, außer der reinen Host-Prüfung. `social_*` darf nur `service_role` ausführen, `admin_social_*` nur `authenticated`, niemand `anon`. Jede Admin-Funktion ruft zuerst `admin_pflicht()` auf. Die vier Tabellen haben RLS, `anon` hat keine Tabellenrechte, `authenticated` nur `SELECT` auf Einstellungen, Posts und Bild-Hosts, und die Policy verlangt `ist_admin()`. Ein angemeldeter Nicht-Admin sieht keine Zeile und hat kein Schreibrecht. Ein Aufruf von `admin_social_*` endet in `admin_pflicht()`, bevor etwas geschrieben wird. `social_bildpruefung` ist für `authenticated` weder freigegeben noch mit einer Policy lesbar. Der Dienst-Schlüssel umgeht RLS, wie bei den anderen Job-Tabellen.

**Bucket.** `social` ist öffentlich, `file_size_limit` 100 MB, nur JPEG und MP4, und das SQL legt keine Storage-Policy an (`:610–614`). Ohne Policy lässt die RLS von `storage.objects` weder `anon` noch `authenticated` auflisten oder hochladen. Die öffentliche Adresse einer bekannten Datei ist lesbar. Das ist der Weg, über den Meta die Datei holt. Schreiben bleibt beim Dienst-Schlüssel.

**Was Schritt 4 nicht als neue Spalte braucht.** Lesen läuft über die Admin-Policy, nicht über eine Extra-Funktion. Fehler 190 setzt den Post mit `social_status_setzen` zurück. `modus = vorschau` kann der Dienst-Schlüssel direkt in `social_einstellungen` schreiben. Der Abgleich speichert Media-IDs über die Felderliste. `social_bildpruefung` ist eine Tabelle mit vollem Recht für `service_role`. Dafür ist kein `ALTER TABLE` nötig.

**Sperrliste.** Der Ausdruck deckt die Liste aus E6 ab: Rausgegangen im Host, Ticketmaster, `googleusercontent`, `gstatic`, `ggpht`, Reservix, Prinz, AllEvents, Eventbrite, Meetup, Eventfinder, meinestadt, `ra.co` nur als ganzer Host oder als Endung `.ra.co`, dazu `facebook`, `fbcdn`, `instagram`. `cdninstagram.net` fällt unter `instagram`. Frei bleiben `www.eventim.de`, `mein.toubiz.de`, `cdn.bookingkit.de`, `www.tonhalle.de` und Hosts, die `ra.co` nur als Buchstabenfolge enthalten (`myra.co`, `ra.coach`). Der erste Teil ist nicht verankert, deshalb sperrt er auch einen erfundenen Host wie `notprinz.de`. Die im Auftrag genannten freien Hosts trifft das nicht.

**800 × 800.** `bildHolenGeprueft` gibt es in `web/lib/bild-proxy.ts` noch nicht. Der vorhandene Abruf liefert die Original-Bytes (`vonQuelleHolen`), und `bildVerkleinern` fasst erst danach an, und nur über 1,5 MB (`:206–213`). `sharp().metadata()` auf diesen Bytes vor dem Verkleinern ist die Originalgröße. Eigene Pfade unter `/ort-bilder/…` gehen nicht durch den Proxy. Die liest die Route von der Platte und legt dieselbe Grenze an. Die Positivliste aus E6 bleibt davor: Lizenz, Weihnachtsmärkte ohne `koe-on-ice.webp`, Ordner `events/`. Ein Bild unter 800 in einer Richtung fällt raus, auch eine Infokachel. Bei EXIF-Orientierung 5 bis 8 sind Breite und Höhe in den Metadaten getauscht. Dafür die gedrehten Maße nehmen.

**40 Kandidaten.** Die Route prüft sie nacheinander und hört auf, sobald der Slot voll ist. Wiederholungen kommen sieben Tage aus `social_bildpruefung`. Gleichzeitig verkleinern höchstens zwei sharp-Läufe (`MAX_GLEICHZEITIG_VERKLEINERN`). Das ist für den Server vom 23.11. die richtige Obergrenze, kein Grund, sie zu erhöhen. An einem Tag, an dem die ersten 40 Treffer fast nur Rausgegangen-Bilder sind, kann der Slot trotzdem leer bleiben. Das zeigt der Admin als „entfällt“.

---

## Gesamturteil

**Schritt 4 kann beginnen: ja.**

Der Automat, die Rechte und der Bucket entsprechen dem Plan. Ein Nicht-Admin kommt nicht an die Zeilen. Für Lesen, Fehler 190, den Abgleich und die Bildprüfung fehlt keine Spalte. Vor dem Knopf „Verwerfen“ und vor der Reel-Freigabe die beiden Funktionen ersetzen. Der Amazon-S3-Ursprung von Rausgegangen gehört in die Host-Prüfung der Route, nicht in ein neues Tabellenfeld. Anhang B bleibt bis zur Anwaltsfassung der alte Text.
