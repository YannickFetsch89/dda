# Plan: Automatische Posts auf Instagram und Facebook – sechste Fassung, 26.11.2026

**Status:** **FREIGEGEBEN 26.11.2026** durch den Auftraggeber („Ja, freigegeben“), sechste Fassung, einschließlich „Deine Woche“ montags 18:00 und Monats-Tipps 1.–3. Umsetzung ab Schritt 0/1. Eingearbeitet sind:
- Cursor-Prüfung 1: 12 Befunde, davon 2 kritisch (Anhang E).
- Cursor-Prüfung 2: Urteil „freigabefähig“, 7 Befunde (Anhang G).
- Cursor-Prüfung 3 (vollständig): Urteil „nicht freigabefähig“, 13 Befunde, davon 6 mittel (Anhang I).
- Cursor-Prüfung 4: Urteil „nicht freigabefähig“, 10 von 13 gelöst, 3 mittlere und 3 geringe Befunde (Anhang K).
- Cursor-Prüfung 5: **Urteil „freigabefähig: ja“**, alle 6 Befunde aus Prüfung 4 gelöst; der eine geringe Rest (Facebook-Reel nicht sofort in `video_reels`) ist in E10 eingearbeitet (Anhang M).

Technisch freigabefähig und vom Auftraggeber freigegeben.

**Kanäle:** Instagram (Business-Konto, mit der Facebook-Seite verknüpft) und Facebook-Seite [facebook.com/dies.das.duesseldorf](https://www.facebook.com/dies.das.duesseldorf).
**Grundlage:** `CLAUDE.md` (Phase 1: Instagram-Pipeline), Platzhalter im Admin-Plan (`docs/plan-admin-dashboard-2026-11-23.md`, Abschnitte 1.4 und 4.8, Frage Q7). Diesen Plan hat der Admin-Plan als „eigener Plan Instagram-Posting“ vorgemerkt.

---

## 1. Ausgangslage (Bestand am 25.11.2026, Stand origin dd63059, nachgeprüft in drei Cursor-Runden bis 26.11.2026)

| Baustein | Zustand | Was damit passiert |
|---|---|---|
| `pipeline/publisher.py` | Graph API v21.0. Kann nur Einzelbild-Feed-Posts (`image_url` + Caption). **Hat nie gepostet:** `INSTAGRAM_ACCESS_TOKEN`/`INSTAGRAM_ACCOUNT_ID` fehlen in `scrape.yml`. Setzt `events.status` auf `gepostet`/`fehler` und mischt damit Posten in den Event-Status. Wird in `main.py` als Schritt 5 aufgerufen. | **entfernen** (Schritt 1). Der Zwei-Schritt-Ablauf (Container anlegen → veröffentlichen) wird im neuen Code in TypeScript nachgebaut. |
| `pipeline/caption_generator.py` | Schreibt in jedem Scraper-Lauf bis zu 50 Captions mit `claude-sonnet-4-6` in `events.instagram_caption` und setzt `status` von `neu` auf `aufbereitet`. **Niemand nutzt sie**, sie kosten nur Geld (Q7 im Admin-Plan). | **entfernen** (Schritt 1). Der Prompt dient als Vorlage. Der Kategorisierer lädt nur `status = neu` mit `beschreibung IS NULL` (`categorizer.py:182–189`). Events mit leerem Text `""` bleiben dort wie bisher `neu`, der Caption-Generator lässt sie ohnehin aus (`caption_generator.py:218`). Der Wegfall ändert die Kategorisierung also nicht. Bei einem API-Fehler setzt der Caption-Generator heute `status = 'fehler'` (`:254`); das fällt mit ihm weg, und vorhandene Werte `aufbereitet`/`fehler` sind unschädlich. Website und Admin filtern nicht auf `status`, `aufbereitet`, `gepostet` oder `instagram_caption`. `dashboard/` gibt es nicht mehr. **Tests und Konfiguration** hängen an beiden Dateien: `tests/test_vorschau.py:94–99`, `test_pipeline.py:26` und `:83`, `config.py:19–20`, `.env.example` (Schritt 1). |
| `test_instagram.py` | Hilfsskript: Account-ID über `/me/accounts` ermitteln. | wird durch `tools/meta_pruefen.py` ersetzt (Schritt 0). |
| `visual/` (brand.py, image_renderer.py, image_generator.py, reel_renderer.py), `assets/templates/`, DALL-E 3, Canva-Vorlagen, ffmpeg-Reels | **Gibt es nicht.** Steht nur in `CLAUDE.md`. `openai` steht in `requirements.txt`, wird aber nirgends importiert. | `CLAUDE.md` und `requirements.txt` aufräumen (Schritt 1). |
| Spalten `events.instagram_caption`, `events.instagram_location_id`, `events.gepostet_am`, Status `aufbereitet/gepostet` | `post_typ` steht nur in `CLAUDE.md`, nicht im Schema. | bleiben vorerst stehen (unschädlich). Löschen in einem späteren Aufräum-SQL. |
| Admin | Menüpunkt „Instagram“ mit Hinweis „eigener Plan“ (`web/app/admin/rahmen.tsx:17`). Tabelle `instagram_posts` im Admin-Plan 4.8 nur vorgemerkt, nicht angelegt. | wird „Social“ (Abschnitt 8). |
| Datenschutzerklärung | Die Abschnitte „Instagram und Facebook (Meta)“ und „Instagram Graph API (automatisches Posting)“ gibt es schon (`web/app/datenschutz/page.tsx:192–224`), inklusive Art. 26 (Seiten-Insights). | kleine Anpassung (Abschnitt 10). |
| `web/lib/seo.ts:44` | Ein Kommentar sagt, dass `sameAs` (Social-Media-Profile) wiederkommt, „wenn Instagram aktiv bespielt wird“. Ein auskommentierter Block ist es nicht. | `sameAs` nach dem Livegang neu eintragen. |
| Marke | Logos `web/public/logo/*.svg`, Farben Navy `#1b2540` und Gold `#c9a84c`, Schriften DM Serif Display und Inter, eigene KI-Symbolbilder `web/public/fallback/` (`docs/fallback-bilder.md`). | Grundlage der Folien. |
| Muster im Projekt | Auswahl über eine Website-Route mit Job-Schlüssel (Magazin `api/magazin/auswahl`, Geburtstag `api/intern/geburtstag-tipps`); Job-Anstoß aus der Website (`web/lib/job-anstoss.ts`); Supabase Storage (`event-bilder`); `sharp` im Web-Paket. | wiederverwenden. |

**Wichtig für den Takt:** Zeitpläne in GitHub Actions sind unzuverlässig. Die Magazin-Wochenvorschau kam am Freitag um 23:58 statt um 18 Uhr, und der 15-Minuten-Zeitplan der Newsletter-Bestätigung lief am 24.11. gar nicht (`web/lib/job-anstoss.ts:1–3`). Feste Postzeiten können deshalb nicht an einem GitHub-Zeitplan hängen (E9).

---

## 2. Entscheidungen des Auftraggebers (25.11.2026)

| Nr. | Entscheidung |
|---|---|
| S1 | **Formate:** Karussell, tägliche Story, Feed-Einzeltipp **und Reels gleich zum Start**. |
| S2 | **Freigabe:** Feed-Posts, Karussells und Reels brauchen eine Freigabe im Admin. **Stories laufen automatisch** (mit Notaus). |
| S3 | **Bilder:** eigene Grafiken im Markenstil und eigene KI-Symbolbilder (gekennzeichnet), **dazu Veranstalterfotos, wenn das Haus schriftlich zugestimmt hat** (Liste im Admin). |
| S4 | **Meta:** Das Instagram-Business-Konto existiert und ist mit der Facebook-Seite verknüpft. |
| S5 | **Nur Events mit echtem Bild** (Entscheidung 30.11.2026, ändert S3 und E6): In die Auswahl kommen nur Events, deren **eigenes Bild** ein echtes, zulässiges Bild ist. Events, die auf der Website ein Symbolbild zeigen (also ohne eigenes Bild), und Events ohne Bild bleiben draußen. **Mindestgröße des Originalbilds: 800 × 800 Pixel** (Breite und Höhe). KI-Symbolbilder und Event-Folien ohne Foto entfallen damit. |
| S6 | **Eigene Infokacheln** (30.11.2026): Bilder wie `ort-bilder/events/rennbahn-weihnacht.webp` sind vom Auftraggeber selbst mit KI erzeugte, **nicht fotorealistische** Infokacheln im Plakat- bzw. Posting-Stil. Sie gelten als eigene Bilder und bekommen **keinen KI-Hinweis** (Absicherung über A4). Solche Kacheln sollen künftig die Symbolbilder ersetzen; das ist ein **eigenes Projekt**, nicht Teil dieses Plans. |
| S8 | **Veranstalterfotos ohne Einzel-Erlaubnis** (Entscheidung 30.11.2026, ändert S3): Bilder der Häuser und Veranstalter dürfen in Posts, **auf Risiko des Auftraggebers**. Die meisten Häuser haben schon zugestimmt; bei den übrigen nimmt er das Risiko in Kauf (kostenlose Werbung für das Haus). **Ausnahme: Rausgegangen.** Bilder, die bei Rausgegangen liegen (Host `rausgegangen.de` oder `imageflow.rausgegangen.de`), kommen nie in Posts. Rausgegangen ist direkte Konkurrenz, deshalb ist das Abmahnrisiko dort hoch. Geprüft wird an der Bildadresse, also auch dann, wenn das Event nach dem Zusammenführen eine andere `quelle_name` trägt. **Wie in `pipeline/deduplication.py:46–47` reicht `rausgegangen` irgendwo in der URL** (Cursor-Prüfung 6, Befund 3). So fallen auch Bilder auf `s3.eu-central-1.amazonaws.com/rausgegangen/…` heraus. Die Spalte `bild_hosts` kann nur Hosts sperren; diese Pfadregel steht deshalb in `web/lib/social/bildquellen.ts`. Vertraglich gesperrt bleiben außerdem **Ticketmaster** (API-Bedingungen verbieten das Bild-Hosting) und **Google** (Places-Bedingungen); beides sind Vertrags- und keine Urheberrechtsfragen. Ein Haus, das widerspricht, sperrt der Auftraggeber im Admin (`bild_hosts.gesperrt`). |
| S9 | **Sperrliste angepasst** (30.11.2026): **Resident Advisor gesperrt** (Plattform, nicht der Club). **Eventim freigeschaltet**, weil die Partnerschaft mit Eventim zugesagt ist. Die übrige Sperrliste aus E6 bestätigt der Auftraggeber. |
| S7 | **Gestaltung** (Schritt 2, 30.11.2026): Die Entwürfe sind **vorläufig freigegeben**. Der Stil ist dem Auftraggeber noch „etwas zu langweilig“. Eine Überarbeitung folgt später, vor dem Livegang oder kurz danach (offener Punkt O9). |

---

## 3. Vorschläge zur Bestätigung

| Nr. | Frage | Vorschlag |
|---|---|---|
| E1 | Datenmodell | **Eigene Tabellen** `social_posts`, `social_einstellungen`, `bild_hosts` und `social_bildpruefung` (Abschnitt 7). `events.status` wird für Social nicht mehr benutzt. Ein Post kennt seine Events über `event_ids uuid[]`. |
| E2 | Wochenplan und Zeiten (Europe/Berlin) | **Story täglich 08:30** „Heute in Düsseldorf“. **Di 18:00** Feed-Einzeltipp „Tipp der Woche“. **Do 17:00** Karussell „Wochenende in Düsseldorf“. **Fr 12:00** Reel zum Wochenende. **Mo 18:00** Karussell „Deine Woche“ aus der Magazin-Wochenvorschau. Die Wochenvorschau erscheint laut Redaktionsplan E6 sonntags um 8:00 (Entwurf Fr 17:00 UTC, `magazin.yml:11`), deshalb Montag statt Sonntag (Cursor-Prüfung 3, Befund 2). **Karussell „Top-Events im <Monat>“** aus den Monats-Tipps (Entwurf am 28. um 17:00 UTC, `magazin.yml:13`): um 18:00 am **ersten Tag ab dem 1., der mindestens 12 Stunden nach der Veröffentlichung liegt**, spätestens am 3. um 18:00 (Cursor-Prüfung 4, Befund 4). Veröffentlicht am 28. → 1. um 18:00. Veröffentlicht am 2. um 10:00 → 2. um 18:00 geht nicht (8 h), also 3. um 18:00. Veröffentlicht am 3. um 05:00 → 3. um 18:00 (13 h). Für beide Magazin-Slots gilt die eigene Regel in E7. Das sind 4 Feed-Posts in der Woche plus 7 Stories. Der Plan steht als JSON in `social_einstellungen.wochenplan` und lässt sich ohne Deploy ändern. Der Job legt Vorschläge für die **nächsten 4 Tage** an. Das Wochenend-Karussell (Do) und das Reel (Fr) entstehen deshalb **im selben Lauf am Montag oder Dienstag**, beide als `vorschlag` (Befund 6). |
| E3 | Auswahl der Events | Rechnet die Website. Eine interne Route `POST /api/intern/social-auswahl` nutzt dieselbe Logik wie Startseite und Magazin, damit Social nie etwas anderes empfiehlt als die Website (Abschnitt 5). |
| E4 | Texte | **Claude Sonnet 5.5** (`claude-sonnet-5-5`) schreibt die Captions für Instagram und Facebook sowie je Folie eine kurze Zeile „Warum hin?“ (höchstens 80 Zeichen). Anrede **du**, Marke „dies.das.düsseldorf“. Danach laufen Prüfungen wie beim Magazin (Abschnitt 5.3). **Stories bekommen keinen KI-Text**, nur Daten aus der Datenbank (Titel, Zeit, Ort, Kategorie). So bleibt der automatische Teil frei von KI-Fehlern. |
| E5 | Wie entstehen die Bilder? | Die Folien rendert **die Website selbst** mit `next/og` (Satori), `sharp` macht daraus JPEG. Formate: Feed **1080×1350** (4:5), Story und Reel **1080×1920** (9:16). Alle Folien eines Karussells sind dasselbe 4:5-JPEG, weil Meta jedes Karussell auf das Format der ersten Folie zuschneidet (Standard 1:1). Die Vorschau im Admin zeigt genau dieses Bild. **Bei der Freigabe** (bei Stories: beim Posten) wird ein **Schnappschuss** als JPEG in den öffentlichen Storage-Bucket `social` gelegt. Meta holt die Bilder von dort und nicht von unserem Server (keine Last, keine Bremse aus `lib/bremse.ts`). Gepostet wird, was freigegeben wurde. **Alternative:** Rendern mit Playwright im GitHub-Job. Das ist langsamer, und die Vorschau im Admin wäre nicht sofort da. |
| E6 | Bildquelle je Folie (Rangfolge) | Die Herkunft eines Bildes erkennt der Code **am Host der gespeicherten `bild_url`**, nicht an `quelle_name`. Nach dem Zusammenführen von Dubletten kann das Bild von einer anderen Quelle stammen (`pipeline/deduplication.py`), eine Herkunftsspalte gibt es nicht (Befund 4). Rangfolge: (1) **Veranstalterfoto** (seit S8 ohne Einzel-Erlaubnis): zulässig, wenn der Host von `bild_url` **nicht auf der Sperrliste** steht und **nicht in `bild_hosts` gesperrt** ist. Die Folie zeigt „Foto: <Nennung>“; die Nennung kommt aus `bild_hosts.nennung`, sonst aus dem Namen des Ortes (`orte.name`), sonst „Foto: Veranstalter“. (2) **Ortsbild** aus `web/public/ort-bilder/`, nur wenn `data/spielstaetten/bilder.csv` für den Slug als `lizenz` `CC0`, `Public Domain`/`Public domain` oder `Gemeinfrei (Public Domain)` nennt, oder wenn es ein eigenes Bild des Auftraggebers ist (Ordner `web/public/ort-bilder/weihnachtsmaerkte/` ohne `koe-on-ice.webp`, Ordner `web/public/ort-bilder/events/`). Die Zuordnung Slug → Lizenz erzeugt ein Skript beim Bau als `web/lib/social/ortsbild-lizenzen.json`; ein Test prüft, dass sie zu `bilder.csv` passt. **Google-Fotos** (`orte.extras.google_foto`, Route `/ort-foto/…`) sind **nie** zulässig. ~~(3) KI-Symbolbild, (4) reine Grafik ohne Foto~~ – **entfallen durch S5:** Eine Event-Folie hat immer das **eigene Bild des Events** (`events.bild_url`), und zwar nur, wenn es nach (1) oder der Positivliste für eigene Pfade zulässig ist und mindestens 800 × 800 Pixel hat. Ein Ortsbild (2) ersetzt kein fehlendes Event-Bild; es bleibt nur für spätere Formate (z. B. Orte-Posts) vorgesehen. Titel- und Schlussfolien bleiben reine Grafik. **Sperrliste, nie zulässig** (Stand 30.11.2026, S9): Rausgegangen (S8), Ticketmaster, Google (Places/Maps: `googleusercontent`, `gstatic`, `ggpht`), Reservix, Prinz, AllEvents, Eventbrite, Meetup, Eventfinder, meinestadt.de, **Resident Advisor** (`ra.co`, `images.ra.co`) sowie Facebook/Instagram-CDN (`facebook`, `fbcdn`, `instagram`, `cdninstagram`). **Eventim ist erlaubt** (Partnerschaft zugesagt, S9). Die Liste ist die Social-eigene Liste in `web/lib/social/bildquellen.ts`. Sie weicht bewusst von `_VERBOTEN` in `scraper/orte/ortsbilder.py:52` ab (dort bleibt Eventim für Ortsbilder gesperrt, RA fehlt). Ein Test hält jeden Eintrag fest. **Pfade ohne Host** (Cursor-Prüfung 2, Befund 4): `events.bild_url` kann ein eigener Pfad sein (`/ort-bilder/…`), und `lokalesBild()` akzeptiert jeden Ordner darunter. Relative Pfade gelten deshalb nur aus einer **Positivliste**:
- `/ort-bilder/orte/<slug>…` nur mit erlaubter Lizenz laut `bilder.csv`
- `/ort-bilder/weihnachtsmaerkte/…` **außer `koe-on-ice.webp`** (Fremdfoto, wie `FREMDFOTO` in `web/lib/magazin-bilder.ts:40`)
- `/ort-bilder/events/…` (eigene Fotos der kleinen Märkte, `scraper/tier3/kleine_weihnachtsmaerkte.py:7`)
- ~~`/fallback/…` als Symbolbild~~ – entfällt durch S5 (Symbolbilder kommen nie in Posts)
- Eigene Infokacheln (S6) liegen wie die Fotos der kleinen Märkte unter `/ort-bilder/events/` und sind damit schon erfasst

Alles andere fällt durch. **`/bild/event/<id>` ist nie eine Bildquelle**, denn dieser Proxy-Pfad verdeckt den Host. Die Folie speichert in `bild` zusätzlich `original` (die gespeicherte `bild_url` bzw. den Pfad) und `host`, sodass Schnappschuss und Admin dieselbe Prüfung auf der ursprünglichen Adresse wiederholen können.

**Dieselbe Prüfung** (`bildZulaessig(original)` in `web/lib/social/bildquellen.ts`) gilt beim Vorschlag in der Auswahl-Route, beim Umstellen der Bildquelle und beim Tauschen von Events im Admin sowie beim Schnappschuss. |
| E7 | Freigabe-Ablauf | Vorschläge für Feed, Karussell und Reel entstehen **mindestens 2 Tage vorher** als `vorschlag`. **Ausnahme Magazin-Slots** (`wochenvorschau`, `monats-tipps`, Cursor-Prüfung 3, Befund 2): Sie entstehen, **sobald der Beitrag veröffentlicht ist**. Den Anstoß setzt die **Admin-Route** `web/app/api/admin/magazin/[id]/route.ts` nach erfolgreichem `veroeffentlichen` (nach `:86`). Die SQL-Funktion kann keinen Workflow starten (Cursor-Prüfung 4, Befund 4). Er gilt nur bei den Rubriken `wochenvorschau` und `monats-tipps`, nicht bei `zurueckziehen`: `jobAnstossen("social", { aktion: "vorschlaege", slot: <rubrik> })` über `lib/job-anstoss.ts`. Dazu kommt `social` in `WORKFLOWS` (`lib/admin/github.ts`) und `slot` als Eingabe in `social.yml`. `anstossPlanen` startet je Workflow höchstens einmal in 5 Minuten und verwirft einen dritten Anstoß in der Sperrzeit. Der **tägliche Lauf** fängt verworfene Anstöße auf, solange er vor dem letzten Termin kommt. Mindestvorlauf: 12 Stunden vor der Postzeit, sonst gilt der nächste zulässige Termin aus E2. Gibt es bis zum letzten Termin keinen Beitrag (Woche: Mo 06:00; Monat: der 3. um 06:00), entfällt der Slot. Damit klappt auch der Februar. **Leere Slots** (Cursor-Prüfung 3, Befund 7): Karussell, Reel und Magazin-Karussell entfallen bei weniger als 2 Events, der Einzeltipp ohne Highlight, die Story ohne Event (auch mit `story_auto`). Der Admin zeigt dann „entfällt: zu wenige Events“, und es wird kein Ersatz gesucht. Ohne Freigabe bis zur Postzeit wird ein Post zu `verfallen`: Es wird nichts gepostet, es gibt keinen Ersatz. Stories legt der Job mit `status = 'freigegeben'` und `freigegeben_von = 'auto'` an, solange `story_auto` an ist. Bis zur Postzeit lassen sie sich im Admin verwerfen. **Das Reel** lässt sich erst freigeben, wenn das Wochenend-Karussell derselben Woche freigegeben ist (Status `bereit` oder `gepostet`). Bei seiner Freigabe übernimmt es dessen `event_ids` und Folien. Die Zwei-Tage-Regel gilt für das Reel dann nicht mehr; der Admin zeigt „wartet auf Karussell“ bzw. „Video wird gebaut“. **Jede Bearbeitung** nach der Freigabe (Caption, Events, Bild, Zeit) setzt den Post zurück auf `vorschlag`, weil der Schnappschuss nicht mehr stimmt. Das geht **nur aus `freigegeben` und `bereit`**. In `wird_gepostet`, `container_wartet`, `teilweise`, `unklar` und `gepostet` ist der Post gesperrt: Die Funktion lehnt ab, und der Admin zeigt „wird gerade gepostet“ bzw. „schon online“ (Cursor-Prüfung 2, Befund 2). **Karussell und Reel hängen zusammen** (Befund 3): Wird das Wochenend-Karussell bearbeitet oder verworfen, setzt dieselbe Aktion das Reel derselben Woche mit auf `vorschlag`, sofern es noch `freigegeben` oder `bereit` ist. Dabei wird `video_url` geleert und das alte Video gelöscht. Die nächste Reel-Freigabe kopiert Events und Folien neu und stößt den Video-Bau wieder an. Ist das Reel schon in einem gesperrten Status, wird das Karussell nicht zurückgesetzt, und der Admin sagt warum. **Kurz vor jedem Post** prüft der Takt erneut: Ist ein Event inzwischen abgelehnt, abgesagt, vorbei oder geändert (Datum oder Ort anders als beim Schnappschuss)? Bei Stories fällt dann nur diese Folie weg. Bei Feed, Karussell und Reel wird nicht gepostet, der Post wird `fehler` mit Grund und erscheint im Cockpit. |
| E8 | Was geht auf Facebook? | Feed-Einzeltipp, Karussell (als Beitrag mit mehreren Fotos) und Reel, **mit klickbaren Links** auf die Event-Seiten (`/event/<kategorie>/<slug>`) bzw. den Magazin-Beitrag. **Facebook-Stories nicht** (geringe Reichweite, eigener API-Weg). Instagram-Captions enthalten keine Links, sondern „Link in Bio“ (E14). Facebook lässt sich in `social_einstellungen.facebook` getrennt abschalten. |
| E9 | Wo läuft was? | **Vorbereiten** (Auswahl abrufen, Texte mit Claude, Prüfungen, Reel-Video mit ffmpeg) läuft im **GitHub-Job** `social.yml`: täglich gegen 04:00 UTC, manuell und per Anstoß aus dem Admin. Die Vorschläge liegen Tage im Voraus, deshalb schadet ein verspäteter Lauf nicht. **Veröffentlichen** übernimmt die **Website** (Next.js auf unserem Server) in `POST /api/intern/social-takt`. Diese Route ruft **Supabase `pg_cron` + `pg_net` alle 5 Minuten** auf, mit einem Schlüssel aus dem Supabase-Vault. Der Meta-Token liegt nur auf dem Server. **Alternative zum Auslöser:** ein `crontab`-Eintrag auf dem Server (`curl` alle 5 Minuten), den der Auftraggeber anlegt wie den nginx-Block. Der Takt-Schlüssel steht nur im Kopf `x-social-schluessel`, nie in der URL. Ob `pg_cron`, `pg_net` und Vault im Projekt verfügbar sind, prüft Schritt 0. **`aus` und `vorschau`** (Cursor-Prüfung 3, Befund 13): Der Takt räumt dann nur auf (15-Minuten- und 60-Minuten-Regel, Fristen) und veröffentlicht nichts. Zeilen in `teilweise` oder `container_wartet` bleiben liegen, bis `an` zurückkommt oder die Fristen greifen. Das ist gewollt: Notaus heißt „nichts mehr an Meta schicken“. |
| E10 | Zustandsautomat und Schutz vor doppelten Posts | **Nur `bereit` ist postbar, und `bereit` entsteht nur durch eine Freigabe mit vollständigem Schnappschuss** (Befund 2). Übergänge, jeweils als bedingtes `UPDATE … WHERE id = … AND status = <alt> RETURNING`: <br>• **Feed und Karussell:** `vorschlag → bereit` in einem Schritt durch `admin_social_freigeben`. Vorher rendert die Admin-Route alle Folien und lädt sie mit dem **Dienst-Client** unter einer neuen Version `social/<id>/<version>/` hoch (der Bucket erlaubt Schreiben nur `service_role`). Den Status setzt sie danach nur über `admin_social_freigeben` mit dem Nutzer-Client (`nutzerClient`, `web/lib/admin/sitzung.ts:74`). **Alles oder nichts** (Cursor-Prüfung 3, Befund 4): Erst wenn jede Folie als JPEG im Bucket liegt, ruft die Route die Freigabe mit der vollständigen Liste `bilder[]` auf. Scheitert eine Folie oder die Freigabe (Status inzwischen anders), löscht die Route die ganze Version, und der Post bleibt `vorschlag`. <br>• **Reel:** `vorschlag → freigegeben` (Admin, nur wenn das Karussell `bereit` oder `gepostet` ist). **Eigener 9:16-Schnappschuss** (Cursor-Prüfung 6, Befund 2): Die Admin-Route rendert bei der Reel-Freigabe die Folien des Karussells im Format 9:16 und lädt sie unter einer eigenen Version hoch. `admin_social_freigeben` prüft die Anzahl gegen die Folien des Karussells (alles oder nichts) und übernimmt dessen `event_ids` und `folien`. Aus diesen 9:16-JPEGs baut der Job das Video. Danach `freigegeben → bereit` durch den Job, wenn das Video hochgeladen ist (`WHERE status = 'freigegeben'`, sonst löscht der Job sein Video). <br>• **Story:** Anlage als `freigegeben` (auto). `freigegeben → bereit` im Takt nach vollständigem Schnappschuss, mit derselben Alles-oder-nichts-Regel. <br>• **„Jetzt posten“** (Cursor-Prüfung 3, Befund 5): nur `admin_social_jetzt(id)` mit `UPDATE … SET geplant_fuer = now() WHERE status = 'bereit'`. Die Admin-Route ruft Meta **nie** selbst auf, der nächste Takt (höchstens 5 Minuten) beansprucht den Post. Aus jedem anderen Status tut der Button nichts. `tag` bleibt der Slot-Tag. „Zeit ändern“ ändert ebenfalls nur `geplant_fuer`, nicht `tag`. <br>• **Beanspruchen** im Takt: `UPDATE … SET status = 'wird_gepostet', takt_am = now() WHERE id = … AND status IN ('bereit','teilweise','container_wartet') AND geplant_fuer <= now() RETURNING`. Die **Auswahl** der fälligen Posts benutzt **genau diese Bedingung**; ein Post in `wird_gepostet` wird nie ausgewählt. <br>• Ein Aufruf arbeitet einen beanspruchten Post vollständig ab (höchstens 45 s) und setzt am Ende `gepostet`, `teilweise`, `container_wartet` oder `fehler`. `wird_gepostet` gibt es also nur während eines laufenden Aufrufs. **Fortschritt je Kanal und Folie** wird nach jedem Meta-Aufruf sofort gespeichert (`ig_container_ids[n]`, `ig_media_ids[n]`, `fb_post_id`, `fb_video_id`). Ein erneut beanspruchter Post bearbeitet **nur Kanäle und Folien ohne gespeicherte Media-ID** (gilt für `teilweise`, Story-Folien nach Abbruch und „erneut posten“). <br>• **Reel-Container in Arbeit:** Ist `status_code = IN_PROGRESS`, setzt der Aufruf `container_wartet` (nicht `wird_gepostet`), und der nächste Takt fragt erneut. `FINISHED` → veröffentlichen. `ERROR`/`EXPIRED` oder länger als 60 Minuten → `fehler` (nichts wurde veröffentlicht). <br>• **Unklar:** Steht ein Post länger als 15 Minuten auf `wird_gepostet`, ist der Aufruf abgebrochen → `unklar`. Ebenso sofort `unklar`, wenn ein `media_publish`- oder Facebook-Veröffentlichen-Aufruf **ohne Antwort** endet (Zeitüberschreitung, Netzfehler). **Nie ein automatischer zweiter Versuch** nach einem Veröffentlichen-Aufruf ohne Antwort. Bei `unklar` schaut der Auftraggeber in der App nach und markiert im Admin „ist online“ (→ `gepostet`) oder „erneut posten“ (→ `teilweise`, nur fehlende Kanäle/Folien). <br>• **Wiederholbar** sind nur Fehler mit klarer Fehlerantwort von Meta (Container ließ sich nicht anlegen, Limit, Bild nicht abrufbar): `teilweise` bzw. `bereit` bleibt, `versuche + 1`, höchstens 3, dann `fehler`. **Fehlerantwort auf einen Veröffentlichen-Aufruf** (`media_publish`, Facebook `photos`/`feed`/`finish`; Cursor-Prüfung 3, „Doppelpost“): Meta kann einen Fehler melden, obwohl der Post online ist. Vor jedem neuen Versuch gleicht der Takt deshalb ab, **je Format eigens** (Cursor-Prüfung 4, Befund 2):
- **Instagram Feed, Karussell, Reel:** `GET /{ig-id}/media?fields=id,timestamp,caption&limit=10`. Gesucht wird ein Eintrag mit Zeitstempel nach `takt_am` und gleicher Caption (Reels stehen dort, Stories nicht).
- **Facebook Foto und Karussell:** `GET /{page-id}/posts?fields=id,created_time,message&limit=10`, Zeitstempel nach `takt_am` und gleiche `message`.
- **Facebook-Reel:** `/posts` liefert keine Reels. Deshalb `GET /{page-id}/video_reels?fields=id,description,updated_time`. Gesucht wird zuerst die beim `start` gespeicherte `fb_video_id`, sonst `description` gleich `caption_fb`. Die Doku garantiert nicht, dass ein gerade veröffentlichtes Reel sofort in der Liste steht. Deshalb wird **nach einer Fehlerantwort auf `finish` nie ein zweites `finish` geschickt**: nicht gefunden → `unklar` (Cursor-Prüfung 5).
- **Instagram-Story:** Stories haben keine Caption, und `GET /{ig-id}/stories` kann die Folien dieses Posts nicht eindeutig zuordnen. Deshalb **kein Abgleich**: Eine Fehlerantwort auf das Veröffentlichen einer Story-Folie setzt den Post sofort auf `unklar`, ohne zweiten Versuch. Fehler beim Anlegen des Containers bleiben wiederholbar.

Gefunden → ID speichern, Kanal gilt als online. Nicht gefunden → erneuter Versuch (außer beim Facebook-Reel, dort `unklar`). Abgleich selbst scheitert → `unklar`. <br>• **Token-Fehler 190** (Cursor-Prüfung 3, Befund 13): Der Aufruf, der ihn bekommt, setzt seinen Post vor dem Umschalten zurück, auf `teilweise`, wenn schon ein Kanal oder eine Folie eine Media-ID hat, sonst auf `bereit`. Danach `modus = vorschau`. 190 ist eine klare Fehlerantwort, in diesem Aufruf wurde nichts veröffentlicht. Kein Post bleibt in `wird_gepostet` liegen. <br>• **Bild-Host kurz vor dem Posten** (Cursor-Prüfung 3, Befund 4; seit S8): Die Vorab-Prüfung liest vor dem ersten Kanal `bild_hosts` für alle Hosts der Folien neu (`folien[].bild.host`). Ist ein Host inzwischen gesperrt, wird der Post `fehler` („Bild-Host gesperrt“), und es wird nichts gepostet. Ein geänderter Event-Titel bricht nicht ab: Gepostet wird der freigegebene Schnappschuss, und der Admin zeigt „Titel seit Freigabe geändert“. <br>• **Frist:** Ist ein Post 6 Stunden nach `geplant_fuer` noch nicht auf einem Kanal online, wird er `verfallen`; ist er `teilweise`, wird er `fehler` mit „Facebook/Instagram nicht nachgeholt“. Freigegebene, aber nie `bereit` gewordene Posts (Reel-Video nicht fertig) verfallen ebenso. Ausnahme: `container_wartet` unter 60 Minuten bleibt stehen; die 60-Minuten-Regel greift vor der Frist (Abschnitt 8, Takt-Route Punkt 2). |
| E11 | Reels | Eine **Diashow in 9:16** aus den Wochenend-Events: Titelfolie, bis zu 8 Event-Folien (je etwa 2,5 s, leichter Zoom, weiche Überblendung) und eine Schlussfolie, zusammen etwa 25 s. ffmpeg im GitHub-Job baut sie aus den Schnappschuss-JPEGs, **nach Metas Reel-Vorgabe** (Cursor-Prüfung 3, Befund 1): MP4, `-c:v libx264 -profile:v high -pix_fmt yuv420p` (4:2:0, progressiv), `-r 30`, geschlossene GOP (`-g 60 -keyint_min 60 -sc_threshold 0 -flags +cgop`), `-movflags +faststart` (moov-Atom vorn) und `-use_editlist 0` (keine Edit-List; ffmpeg schreibt sonst für AAC oft ein `elst`-Atom, Cursor-Prüfung 4, Befund 6), Ton `-c:a aac -ar 48000 -ac 2` aus stiller Quelle (`anullsrc`), `-shortest`, 3 bis 90 s, unter 300 MB. Ein Test prüft die fertige Datei mit `ffprobe` (Pixelformat, Dauer, Audio) und liest die MP4-Atome selbst: `moov` vor `mdat` und **kein `elst`** in der Datei. **Ohne Musik**, weil die Musikbibliothek von Instagram über die API nicht nutzbar ist (O6). Das Titelbild ist die erste Folie (`cover_url`), `share_to_feed = true`. Weil Instagram das Reel-Cover im Raster auf das mittlere Quadrat schneidet, steht alles Wichtige der Titelfolie im mittleren Quadrat (Befund 5). Vorschlag zusammen mit dem Karussell, Freigabe und Video wie in E7/E10: Die Freigabe stößt `social.yml reel --post <id>` über `lib/job-anstoss.ts` an. |
| E12 | Schalter | In der Datenbank, damit sie sofort wirken (der Takt liest sie bei jedem Aufruf): `social_einstellungen.modus` (`aus` = nichts / `vorschau` = Vorschläge ja, Posten nein / `an`), `story_auto`, `facebook`. Im Admin unter Social. Die GitHub-Variable `SOCIAL_AKTIV` schaltet nur den Job (`1` = Vorschläge erzeugen). |
| E13 | Token | Ein **Token für einen Systembenutzer** im Business-Portfolio, **ohne Ablauf**, nur mit den nötigen Rechten (Abschnitt 9). Er liegt als Secret `META_TOKEN` nur in `web/.env.local` auf dem Server. Nur `deploy.yml` schreibt ihn dorthin, wie die Job-Schlüssel. `social.yml` übernimmt ihn **nicht** in `env:`. **Instagram und Facebook rufen wir beide mit dem Seiten-Token auf**, den der Server aus `GET /{page-id}?fields=access_token` mit dem Systembenutzer-Token holt (im Speicher, höchstens 1 Stunde). Bei Instagram mit Facebook-Login verlangt Meta den Seiten-Token (Befund 5). Lässt Meta den Systembenutzer ohne Freischaltung nicht zu, gibt es als **Ersatzweg** ein Seiten-Token ohne Ablauf, abgeleitet aus einem langlebigen Nutzer-Token des Auftraggebers. Ein Token-Fehler (Code 190) schaltet `modus` auf `vorschau` und meldet das im Cockpit. **Ausnahme (Auftraggeber 17.12.2026):** der Workflow `instagram-handles.yml` (Orte-Plan `docs/plan-orte-instagram-2026-12-16.md`, F4) bekommt `META_TOKEN` für Business Discovery – nur von Hand, nur Leserechte, Token nie ausgegeben; abgesichert in `web/tests/social-bildquellen.test.ts`. |
| E14 | „Link in Bio“ | Eine neue Seite **`diesdas.events/links`**. Sie zeigt die Events der Posts der letzten 7 Tage mit Links zu den Event-Seiten, den neuesten Magazin-Beitrag sowie Impressum und Datenschutz. Ohne eigene Cookies und ohne eigenes Tracking (der Cookie-Banner der Website gilt auch hier), `noindex`. Diese Adresse steht in der Instagram-Bio. So ist das Impressum mit 2 Klicks erreichbar (Abschnitt 10). |
| E15 | Häuser erwähnen | Hat der Ort eines Events in `orte.instagram` ein Profil, nennt die Caption es als `@handle`, höchstens 3 je Post und nur, wenn das Muster passt (`^[A-Za-z0-9._]{1,30}$`). Das bringt Reichweite, und Häuser teilen solche Posts oft. Markierungen im Bild (`user_tags`) und Einladungen als Mitwirkende (`collaborators`) kommen erst später. **Seit 18.12.2026 ersetzt durch `docs/plan-social-erwaehnungen-2026-12-18.md` (M1–M9): Einzeltipp 3, Karussell/Reel 5 Erwähnungen, Markierungen im Bild, Collabs von Hand, `#visitduesseldorf`.** |
| E16 | Erinnerung an Freigaben | Im **Cockpit**: „x Social-Posts warten auf Freigabe, der nächste in y Stunden“. Dazu eine **Sammelmail** an `hallo@diesdas.events`, wenn ein Post der nächsten 36 Stunden noch nicht freigegeben ist. Höchstens eine Mail am Tag, verschickt aus dem täglichen Job über das vorhandene SMTP-Postfach (wie `geburtstag_mails.py`). |
| E17 | Altbestand | **Captions und Publisher jetzt entfernen** (Q7 = ja, Schritt 1), unabhängig vom Rest dieses Plans. Das spart sofort die Kosten für bis zu 50 Captions je Lauf. |

---

## 4. Formate im Einzelnen

Alle Folien folgen einem gemeinsamen Raster: Navy-Fläche oder Foto mit Abdunklung, Wortmarke „dies.das.düsseldorf“ klein oben, Gold als Akzentfarbe für Datum und Kategorie, Titel in DM Serif Display, Angaben in Inter. Die Entwürfe gibt der Auftraggeber vor dem Bau frei (Schritt 2).

| Format | Slot (`slot`) | Inhalt | Folien | Caption |
|---|---|---|---|---|
| **Story** „Heute in Düsseldorf“ | `story-heute` | Tipp des Tages und die ersten 3 Picks des Tages (die Startseite liefert Tipp + bis zu 4 Picks, `startPlaetze`, `web/lib/ableitungen.ts:756–804`) | 1 Titelfolie („Heute · Mi 26.11.“), bis zu 4 Event-Folien (eigenes Bild des Events, Kategorie, Titel, Uhrzeit, Ort, „gratis“ falls zutreffend; S5), 1 Schlussfolie („Alle Tipps auf diesdas.events“). **Jede Folie ist eine eigene Veröffentlichung** (`media_publish` je Folie, also bis zu 6). Nach einem Abbruch gilt E10: gespeicherte Folien werden nicht erneut veröffentlicht. | keine (Stories haben keine Caption, Link-Sticker gibt es über die API nicht) |
| **Feed-Einzeltipp** „Tipp der Woche“ | `tipp-woche` | Highlight der kommenden 7 Tage | 1 Folie, 4:5 | IG: 2–4 Sätze, Datum/Zeit/Ort, „Mehr: Link in Bio“, bis zu 8 Hashtags. FB: dasselbe ohne Hashtag-Block, mit Link zur Event-Seite |
| **Karussell** „Wochenende in Düsseldorf“ | `wochenende` | Fr–So, bis zu 8 Events | Titelfolie, bis zu 8 Event-Folien, Schlussfolie (höchstens 10) | IG: kurze Einleitung und je Event eine Zeile (Tag, Titel, Ort). FB: dasselbe mit einem Link je Event |
| **Reel** zum Wochenende | `reel-wochenende` | dieselben Events wie das freigegebene Karussell | 9:16-Fassungen der Karussell-Folien als Video (E11) | wie das Karussell, gekürzt |
| **Karussell** „Deine Woche“ | `wochenvorschau` | die Events aus dem **veröffentlichten** Magazin-Beitrag Wochenvorschau | wie oben | Verweis auf den Beitrag („ganzer Artikel: Link in Bio“, auf FB als Link) |
| **Karussell** „Top-Events im <Monat>“ | `monats-tipps` | die Events aus dem veröffentlichten Beitrag Monats-Tipps | wie oben | wie oben |

Ist der Magazin-Beitrag bis zum letzten Termin (E7) nicht veröffentlicht, **entfällt** der Slot (kein Ersatz aus der Startseiten-Logik, damit Social und Magazin nicht auseinanderlaufen).

---

## 5. Auswahl und Texte

### 5.1 Interne Auswahl-Route

`POST /api/intern/social-auswahl`, Kopf `x-social-schluessel` = `SOCIAL_JOB_SCHLUESSEL`. Ohne gültigen Schlüssel gibt es 404, bei einem Datenbankfehler 503, und die Antwort ist immer `no-store`, nach dem Muster von `api/magazin/auswahl`. Eingabe: `{ slot, datum }`. Ausgabe: `{ slot, datum, events: [...], ersatz: [...], beitrag? }`, je Event `id`, `titel`, `datum`, `uhrzeit`, `ort`, `ort_id`, `ort_instagram`, `kategorie`, `gratis`, `url`, `bild` (Vorschlag nach E6), `preis`, `beschreibung_kurz`. **`beschreibung_kurz`** (Cursor-Prüfungen 3 und 4, jeweils Befund 8 bzw. 1): die ersten 400 Zeichen von `events.beschreibung`, an einer Satzgrenze gekürzt, **aber nur, wenn der Text nachweislich in eigenen Worten steht**. Das ist der Fall, wenn `beschreibung_quelle` gesetzt ist (Haiku hat ihn in `pipeline/beschreibung_quellen.py` neu geschrieben, längere wörtliche Übernahmen verworfen, `MAX_UEBERNAHME`) oder wenn `beschreibung` in `redaktion_felder` steht (von der Redaktion im Admin gesetzt). **Sonst bleibt das Feld leer.** Viele Scraper legen den Quellentext direkt in `beschreibung` (z. B. `scraper/utils/jsonld_events.py:143`, `scraper/utils/ical.py:141`, `wp_tribe.py`, `toubiz_lesen.py`), und `ersetzen_erlaubt` tauscht lange Quellentexte nicht aus. Das Modell bekommt dann nur die strukturierten Felder. Die Ersatzliste (bis zu 10 weitere Kandidaten) dient dem Tauschen im Admin.

**Pool (Befund 3):** Die Auswahlfunktionen rechnen mit `pool.heute`. `eventPoolLaden()` setzt `heute` immer auf den echten heutigen Tag und liegt im Cache der Startseite (`web/lib/daten.ts:238–254`). Die Route nutzt deshalb **`magazinPoolLaden(stichtag, bis)`** (`daten.ts:263`, ohne Cache, `heute = von`, wirft bei Fehlern statt Beispieldaten zu liefern). So sieht der Pool aus wie der Pool der Startseite am Stichtag. Der Cache der Startseite bleibt unberührt. Der Name bleibt (die Funktion wird nur mitbenutzt); ein Kommentar ergänzt „auch Social“.

| Slot | Stichtag (`pool.heute`) | Logik (vorhandene Funktionen) |
|---|---|---|
| `story-heute` | Tag der Story | `startseitenAuswahl(pool, [], undefined)` → `tipp` + die ersten 3 `picks` (Zeitraum „heute“ = Stichtag). **Ergänzung 18.12.2026 (Auftraggeber „Ja, so umbauen“):** davor alle Events mit geltender Tipp-Markierung des Tages (`tippGilt`, Bild vor ohne Bild), weil die Startseite nur eine davon als Tipp zeigt und sonst bei einem untauglichen Bild die Picks nachrückten. **Ergänzung 18.12.2026 (Auftraggeber):** Ziel 5 Events Mo–Fr, 8 am Samstag und Sonntag statt 4 (`regelFuer`, `STORY_HEUTE_WOCHENENDE`); überzählige löscht der Auftraggeber im Admin |
| `tipp-woche` | Tag des Posts | `highlightsImZeitraum(pool, {von: stichtag, bis: stichtag + 6}, "highlight")` |
| `wochenende` | Donnerstag des Slots | `wochenendProgramm(pool)` (hat kein Datumsargument und hängt nur an `pool.heute`) |
| `wochenvorschau`, `monats-tipps` | – | `magazin_beitraege.event_ids` des veröffentlichten Beitrags für den Zeitraum. Die IDs stammen aus den Einbettungen `{{event:<uuid>}}` in der Reihenfolge des Beitrags (`web/lib/admin/magazin-pruefung.ts:44`). Die Event-Daten kommen aus einem Pool mit Stichtag = Posttag. |
| `reel-wochenende` | – | keine eigene Auswahl. Der Vorschlag zeigt die Events des Karussell-Vorschlags derselben Woche; bei der Reel-Freigabe übernimmt es `event_ids` und Folien des **freigegebenen** Karussells (E7) |

Die Sensibel-Menge ist `sensibelMenge()` aus `web/lib/konto/mein-bereich.ts:22`, dieselbe wie bei der Geburtstagsmail.

**Zusätzliche Regeln für Social** (in der Route, getestet): Nie abgelehnte, abgesagte oder als sensibel markierte Events (gleiche Menge wie bei der Geburtstagsmail). Nur Events mit Ort und Datum. **Nur Events mit zulässigem eigenem Bild ab 800 × 800 Pixel (S5):**
- `bild_url` leer → Event fällt raus. Ein Symbolbild der Website zählt nicht.
- `bild_url` nicht zulässig nach E6 (Host auf der Sperrliste, vor allem Rausgegangen; Host in `bild_hosts` gesperrt; eigener Pfad nicht in der Positivliste) → fällt raus.
- **Größe:** Für fremde Bilder lädt `bildHolenGeprueft` das Original und liest Breite und Höhe mit `sharp().metadata()` **vor** dem Verkleinern (bei EXIF-Orientierung 5–8 die gedrehten Maße); eigene Dateien werden direkt von der Platte gelesen. Unter 800 in einer Richtung → fällt raus. Das Ergebnis (URL, Breite, Höhe, zulässig ja/nein, geprüft am) steht in der Tabelle `social_bildpruefung` (Abschnitt 7), damit nicht jeder Vorschlag dieselben Bilder neu lädt. Neu geprüft wird nach 7 Tagen oder wenn sich `bild_url` ändert.
- Weil die Prüfung Bilder lädt, prüft die Route nur die nach der Startseiten-Logik **bestplatzierten 40 Kandidaten** je Slot, der Reihe nach, bis genug gültige da sind.

Seit S8 zählen auch Veranstalterfotos ohne Einzel-Erlaubnis. Raus fallen vor allem Events, die nur ein Rausgegangen-Bild oder gar kein eigenes Bild haben.

Weitere Regeln: Ein Event steht höchstens einmal in 14 Tagen in einem Feed-Post (Stories dürfen wiederholen). Im Karussell höchstens 2 Events derselben Kategorie und, wenn vorhanden, mindestens 1 kostenloses. Der Pool kommt nur aus Supabase: Wirft `magazinPoolLaden`, antwortet die Route mit 503, und der Job legt für diesen Slot nichts an (Lehre aus der Geburtstagsmail). Die Route prüft den Schlüssel mit `schluesselOk(kopf, process.env.SOCIAL_JOB_SCHLUESSEL)`. Das zweite Argument ist Pflicht, denn ohne prüft `schluesselOk` den Magazin-Schlüssel (`web/lib/magazin-auswahl.ts:142`, Befund 10).

### 5.2 Texte (Job)

`pipeline/social.py vorschlaege` ruft je Slot die Auswahl ab, dann Claude (`claude-sonnet-5-5`, ein Aufruf je Post, strukturierte Ausgabe). Ergebnis: `caption_ig`, `caption_fb`, je Event-Folie `warum` (höchstens 80 Zeichen). Eingabe sind nur die Felder aus der Route. `beschreibung_kurz` ist nur gefüllt, wenn der Text in eigenen Worten steht (5.1), sonst leer. Fremde Texte im Wortlaut bekommt das Modell also nicht. Ton: locker, empfehlend, du, kein Clickbait, höchstens 2 Emojis. Hashtags: fest `#düsseldorf #duesseldorf #diesdasduesseldorf`, dazu bis zu 5 passende aus einer festen Liste je Kategorie (`pipeline/social_hashtags.py`). Die KI erfindet keine Hashtags.

### 5.3 Prüfungen vor dem Speichern

Wie beim Magazin (`pipeline/magazin.py` `daten_im_text`, `CLICKBAIT`), dazu:
- Jedes Datum im Text gehört zu einem Event des Posts.
- Keine URL in `caption_ig`. In `caption_fb` nur URLs auf `diesdas.events`.
- `@handles` nur aus `ort_instagram`.
- Länge: IG höchstens 2200 Zeichen und 30 Hashtags (Instagram-Grenzen), unser Ziel sind 600 Zeichen und 8 Hashtags.
- Kein Hinweis „ausverkauft“, „letzte Tickets“ oder Preise, die nicht in den Daten stehen.

Fällt eine Prüfung durch, versucht der Job es einmal neu. Fällt sie wieder durch, wird der Post trotzdem als `vorschlag` gespeichert, mit Prüfvermerk in `pruefung` (rot im Admin). Freigeben geht erst nach einer Bearbeitung.

Die Kosten je Aufruf schreibt der Job in `social_posts.ki_kosten_usd`. Das Cockpit summiert sie wie beim Magazin.

---

## 6. Bilder und Rechte

- **Rendern** (E5): `web/lib/social/folien.tsx` (Satori-JSX) und die Route `GET /api/admin/social/[id]/folie/[n]` (nur Admin) für die Vorschau. Für den Schnappschuss schreibt `lib/social/schnappschuss.ts` nach `social/<post-id>/<version>/<n>.jpg` (JPEG, Qualität 88, sRGB, unter 8 MB). Die Schriften liegen als Dateien im Repo (`web/lib/social/schriften/`, OFL-Lizenzen beigelegt), weil `next/font/google` für Satori keine Dateien liefert. **Bilder für Satori** wandelt `sharp` vorher in PNG um, auf das Zielmaß verkleinert und als Data-URL eingebettet, weil offen ist, ob Satori WebP direkt lädt. **Speicher:** Rendern und Umwandeln laufen über dieselbe Warteschlange wie die Verkleinerung im Bild-Proxy (höchstens 2 gleichzeitig, `lib/bild-proxy.ts`), Folien eines Posts nacheinander. Eine öffentliche Render-Route gibt es nicht.
- **Veranstalterfotos** (S3): Sie werden über den vorhandenen Bild-Proxy (`lib/bild-proxy.ts`, verkleinert große Bilder) geholt, wenn der Host von `bild_url` nicht auf der Sperrliste steht und nicht gesperrt ist (E6, S8). Die Folie nennt „Foto: <Nennung>“. **Weiterleitungen** (Cursor-Prüfung 3, Befund 3): Der Bild-Proxy prüft bei jedem Sprung nur, ob die Adresse öffentlich ist (`vonQuelleHolen`, `bild-proxy.ts:172–184`). Für Social gibt es eine **eigene Funktion** `bildHolenGeprueft(url, hostErlaubt)` in `bild-proxy.ts` (Cursor-Prüfung 4, Befund 3):
- Sie liest **nicht** aus dem Platten-Cache und hängt sich **nicht** an laufende Abrufe (`laufend`). `bildHolen` gibt einen Cache-Treffer zurück, bevor eine Weiterleitung geprüft wird (`:300–316`), und ein früherer Abruf der Website könnte über einen fremden Host gelaufen sein.
- Sie schreibt auch nichts in den Cache.
- Dafür bekommt `vonQuelleHolen` einen optionalen Parameter `hostErlaubt`. Ohne ihn verhält sich die Funktion wie bisher.
- Sie prüft mit `hostErlaubt` die Startadresse und nach jedem Sprung den Ziel-Host: Er darf weder auf der Sperrliste stehen noch in `bild_hosts` gesperrt sein. Eine Weiterleitung von einem Hausserver zu Rausgegangen fällt also ebenfalls heraus. Sonst bricht der Abruf ab, und das Event fällt aus der Auswahl (S5); beim Schnappschuss wird der Post `fehler`.
- Danach verkleinert sie über dieselbe Warteschlange (`bildVerkleinern`).

Hosts gelten **exakt**: `cdn.tonhalle.de` ist nicht `tonhalle.de` und muss eigens eingetragen werden. `bildHolen` und damit die Website bleiben unverändert.
- **Bild-Hosts** (`bild_hosts`, Abschnitt 7) pflegt der Auftraggeber im Admin, nur bei Bedarf: Host, Nennung („Foto: …“), **gesperrt** ja/nein mit Grund (z. B. „Haus hat widersprochen, Mail vom …“), optional Nachweis einer Zustimmung. Standard ohne Eintrag ist **erlaubt** (S8). Die Hosts der Sperrliste stehen fest im Code und lassen sich im Admin nicht freigeben. Die Vorlage in Anhang C dient nur noch dazu, bei Häusern ohne Antwort nachzufragen.
- ~~KI-Symbolbilder mit Hinweis~~ – **entfällt durch S5:** Symbolbilder kommen nicht in Posts. **Eigene Infokacheln** (S6, nicht fotorealistisch, Plakatstil) bekommen keinen KI-Hinweis. Fotorealistische KI-Bilder würden einen Hinweis brauchen, sind aber derzeit nicht vorgesehen.
- **Ortsbilder von Wikimedia Commons** mit CC BY, CC BY-SA, FAL oder ohne Lizenzangabe kommen vorerst **nicht** in Posts (O7). Laut `bilder.csv` betrifft das 71 von 89 Zeilen. Erlaubt sind nur CC0 und gemeinfreie Bilder (18 Zeilen) sowie die eigenen Bilder der Weihnachtsmärkte (ohne `koe-on-ice.webp`) und der kleinen Märkte (E6). **Google-Fotos nie.**

---

## 7. Datenmodell (SQL, führt der Auftraggeber aus)

`database/social_2026-11-xx.sql`:

**`social_posts`**
`id uuid pk`, `slot text` (CHECK: Liste aus Abschnitt 4), `typ text` (`feed | karussell | story | reel`), `kanaele text[]` (`instagram`, `facebook`), `geplant_fuer timestamptz`, `tag date` (Berliner Kalendertag von `geplant_fuer`, vom Anleger gesetzt), `event_ids uuid[]`, `beitrag_id uuid null` (→ `magazin_beitraege`), `folien jsonb` (je Folie: `art` = titel/event/schluss, `event_id`, `bild` = {`quelle`: veranstalter/ort/symbol/keins, `pfad`, `original` (ursprüngliche `bild_url` bzw. Pfad), `host` (leer bei Pfaden), `nennung`}, `warum`, Stand von Datum und Ort für die Vorab-Prüfung), `caption_ig text`, `caption_fb text`, `pruefung jsonb`, `status text` (`vorschlag | freigegeben | bereit | wird_gepostet | container_wartet | gepostet | teilweise | fehler | unklar | verworfen | verfallen`), `bilder text[]` (Schnappschuss-URLs), `video_url text`, `ig_container_ids text[]` (je Folie bzw. ein Eintrag), `ig_media_ids text[]` (je veröffentlichter Story-Folie bzw. ein Eintrag), `ig_permalink text`, `fb_post_id text`, `fb_video_id text`, `fehler text`, `versuche int default 0`, `takt_am timestamptz`, `container_seit timestamptz`, `freigegeben_von text` (Nutzer-ID oder `auto`), `freigegeben_am`, `bearbeitet_am` (letzte Bearbeitung im Admin), `gepostet_am`, `ki_kosten_usd numeric`, `verlauf jsonb` (Schritte von Job und Takt, siehe unten), `erstellt_am`, `geaendert_am`.
**Eindeutig: `UNIQUE (slot, tag)`** (Befund 1). Ein Ausdrucksindex mit `AT TIME ZONE` ginge nicht, weil der Ausdruck nicht `IMMUTABLE` ist. Der Job legt Vorschläge **nur über die SQL-Funktion `social_vorschlag_setzen(daten jsonb)`** an (nur `service_role`, Cursor-Prüfung 2, Befund 1). Sie enthält `INSERT … ON CONFLICT (slot, tag) DO UPDATE … WHERE social_posts.status = 'vorschlag' AND social_posts.bearbeitet_am IS NULL` und gibt `angelegt`, `aufgefrischt` oder `unveraendert` zurück. **Kein `upsert` aus supabase-py:** Das kann die `WHERE`-Bedingung nicht. Ein normales `upsert` würde freigegebene Posts überschreiben, und `ignore_duplicates` würde unbearbeitete Vorschläge nie auffrischen. „Neu erzeugen“ im Admin setzt vorher `bearbeitet_am = NULL` (nur bei `vorschlag`).
`teilweise` = ein Kanal oder ein Teil der Story-Folien ist online, der Rest fehlt. Was schon eine Media-ID hat, wird nie neu gepostet (E10).
Übergänge nur über die Funktionen `social_status_setzen(id, alt[], neu, felder jsonb)` (prüft den alten Status, schreibt `geaendert_am`), `social_beanspruchen(id)` (E10), und `social_vorschlag_setzen(daten)` (Anlegen/Auffrischen, siehe oben). Alle nur für `service_role`, für Job und Takt. **Bearbeiten gibt es nur als Admin-Funktion** `admin_social_bearbeiten` (unten). Eine zweite Bearbeitungslogik für `service_role` entfällt, damit nichts auseinanderläuft (Cursor-Prüfung 4, Befund 5).

**Admin-Aktionen und Protokoll** (Cursor-Prüfung 3, Befund 6): `admin_protokoll.admin_id` ist `NOT NULL DEFAULT auth.uid()` (`database/admin_grundlagen_2026-11-23.sql:19`), und unter `service_role` ist `auth.uid()` leer. Deshalb laufen **alle Aktionen eines Admins** als eigene Funktionen für `authenticated` mit `admin_pflicht()`, wie die Magazin-Funktionen (`admin_magazin_2026-11-23.sql`). Die Admin-Route ruft sie mit dem Client des angemeldeten Nutzers auf, `auth.uid()` füllt `admin_id`. Dazu gehören:
- `admin_social_freigeben(id, version, bilder[], erwartet_bearbeitet_am)`. Der Wert stammt aus der Seite, die der Admin vor sich hat. Die Freigabe ist `UPDATE … SET status = <'bereit' bzw. beim Reel 'freigegeben'>, bilder = …, freigegeben_von = auth.uid(), freigegeben_am = now() WHERE id = p_id AND status = 'vorschlag' AND bearbeitet_am IS NOT DISTINCT FROM p_erwartet_bearbeitet_am RETURNING` (Cursor-Prüfung 4, Befund 5). Hat ein zweiter Tab inzwischen bearbeitet, trifft das Update keine Zeile. Die Route löscht dann ihren Schnappschuss und meldet „inzwischen geändert, bitte neu laden“. Beim Reel prüft die Funktion zusätzlich, dass das Karussell der Woche `bereit` oder `gepostet` ist, und kopiert dessen `event_ids` und Folien.
- `admin_social_verwerfen`
- `admin_social_bearbeiten(id, aenderungen jsonb, erwartet_bearbeitet_am)`: nur aus `vorschlag`, `freigegeben`, `bereit`, mit derselben Bedingung auf `bearbeitet_am`. Sie setzt `bearbeitet_am = now()` und setzt aus `freigegeben`/`bereit` zurück auf `vorschlag`. Beim Wochenend-Karussell setzt sie in derselben Transaktion das Reel der Woche zurück (E7). Danach schreibt sie ins Protokoll.
- `admin_social_jetzt`
- `admin_social_ist_online` / `admin_social_erneut` (bei `unklar`)
- `admin_social_einstellungen`
- `admin_social_bild_host_setzen` (Nennung, sperren, entsperren)

Job und Takt haben keinen Admin und schreiben **nicht** ins Admin-Protokoll. Ihre Schritte landen in `social_posts.verlauf jsonb` (angehängt: Zeit, von → nach, Grund, Meta-ID), höchstens 50 Einträge je Post. Die Funktionen für `service_role` rufen `admin_pflicht()` nicht auf.

**`social_einstellungen`** (genau eine Zeile): `modus text` (`aus | vorschau | an`, Start: `aus`), `story_auto bool` (Start: `false`), `facebook bool` (Start: `false`), `wochenplan jsonb` (E2), `geaendert_von`, `geaendert_am`.

**`bild_hosts`** (ersetzt die frühere `bild_erlaubnisse`, S8): `host text pk` (klein geschrieben, exakt), `nennung text null`, `gesperrt bool default false`, `grund text null`, `nachweis text null` (z. B. Zustimmung per Mail), `ort_id uuid null` (zur Anzeige), `geaendert_von`, `geaendert_am`. Ein CHECK verhindert Einträge für Hosts der festen Sperrliste mit `gesperrt = false`.

**`social_bildpruefung`** (S5): `bild_url text pk`, `breite int`, `hoehe int`, `abrufbar bool`, `geprueft_am timestamptz`. Ob ein Bild genommen wird, entscheidet `abrufbar AND breite >= 800 AND hoehe >= 800` **und** die Rechteprüfung nach E6. Nur `service_role`. Die Rechteprüfung (Sperrliste, `bild_hosts`) läuft immer gegen den aktuellen Stand; gespeichert werden nur Größe und Abrufbarkeit, damit eine Sperre sofort greift.

**RLS:** Alle drei Tabellen nur über `ist_admin()` bzw. `service_role` lesbar und schreibbar. Die Linkseite `/links` liest über den Dienst-Client nur `event_ids` und `gepostet_am` gesendeter Posts.

**Storage:** Bucket `social`, öffentlich lesbar (Meta muss die Bilder holen), Schreiben nur `service_role`. Aufräumen: Schnappschüsse 30 Tage nach `gepostet_am` bzw. `verfallen` löschen (im täglichen Job).

**Takt-Auslöser** (eigenes SQL nach dem Deploy, E9): `pg_cron`-Job `social-takt` alle 5 Minuten, `net.http_post('https://diesdas.events/api/intern/social-takt', headers: x-social-schluessel aus vault.decrypted_secrets)`. Kontrollabfrage am Ende jedes SQL wie bisher.

Protokoll: Freigeben, Verwerfen, Bearbeiten, Jetzt posten, „ist online“/„erneut posten“, Schalter und Bild-Hosts schreiben über die `admin_social_*`-Funktionen ins vorhandene Admin-Protokoll. Job und Takt schreiben in `social_posts.verlauf`.

---

## 8. Bauteile

**Website (`web/`)**
- `lib/social/meta.ts`: Graph-API-Client (Version als Konstante, beim Bau die aktuelle Version prüfen). Instagram: `POST /{ig-id}/media` (Bild, `is_carousel_item`, `CAROUSEL` mit `children`, `STORIES`, `REELS` mit `video_url`/`cover_url`/`share_to_feed`), Status des Containers über `GET /{container}?fields=status_code` (Reels: über mehrere Takte als `container_wartet`, bis `FINISHED`, E10), `POST /{ig-id}/media_publish`, Permalink über `GET /{media}?fields=permalink`. **Alle Aufrufe mit dem Seiten-Token** (E13). Facebook: Einzelbild über `POST /{page-id}/photos` (`url`, `message`). Mehrere Bilder: zuerst unveröffentlicht hochladen (`published=false`), dann `POST /{page-id}/feed` mit `attached_media`. **Reel in drei Schritten** (Befund 5): `POST /{page-id}/video_reels` mit `upload_phase=start` → `video_id` und `upload_url`; dann `POST <upload_url>` (die Adresse aus der Antwort, nicht selbst gebaut; Cursor-Prüfung 2, Befund 6) mit Kopf `file_url: <video_url>`; dann `POST /{page-id}/video_reels` mit `upload_phase=finish`, `video_id`, `video_state=PUBLISHED`, `description`. Fehler (Befund 5): 190 (Token) → `modus = vorschau` (E13). **4, 17, 32, 613 und 80001** (Limits) → bleibt postbar, im nächsten Takt erneut. 9004/2207052 (Bild nicht abrufbar) → erneut bis 3 Versuche. 36001/2207005 (kein JPEG) → `fehler`. Zeitüberschreitung bei einem Veröffentlichen-Aufruf → `unklar` (E10). Token und Schlüssel erscheinen nie im Log.
- `lib/social/folien.tsx`, `lib/social/schnappschuss.ts`, Schriften (Abschnitt 6).
- `lib/social/pruefen.ts`: Vorab-Prüfung vor dem Posten (E7), rein und getestet.
- `app/api/intern/social-auswahl/route.ts` (5.1) und `app/api/intern/social-takt/route.ts` (E9, E10). Die Takt-Route prüft `schluesselOk(kopf, process.env.SOCIAL_TAKT_SCHLUESSEL)` und arbeitet je Aufruf in dieser Reihenfolge:
  1. `modus` lesen. Bei `aus` oder `vorschau` folgt nur noch Punkt 2 (Aufräumen), danach endet der Aufruf (E9).
  2. Aufräumen in dieser Reihenfolge (Cursor-Prüfung 2, Befund 5):
     - (a) `wird_gepostet` älter als 15 Minuten → `unklar`.
     - (b) `container_wartet` mit `container_seit` älter als 60 Minuten → `fehler`. `container_seit` wird **einmal** beim ersten `IN_PROGRESS` gesetzt und bei späteren Abfragen nicht erneuert. `container_wartet` unter 60 Minuten bleibt unangetastet, auch jenseits der 6-Stunden-Frist.
     - (c) Erst danach die 6-Stunden-Frist nach E10 → `verfallen` bzw. `fehler`.
  3. Fällige Stories in `freigegeben`: Vorab-Prüfung, Schnappschuss → `bereit`. **Erst wenn jede verbliebene Folie ein JPEG im Bucket hat** (Cursor-Prüfung 6, Befund 5). `social_status_setzen` prüft die Anzahl nicht, die Regel liegt hier in der Route und wird getestet. Scheitert eine Folie, wird die Version gelöscht, und die Story bleibt `freigegeben` bis zum nächsten Takt.
  4. Höchstens 3 Posts mit `status IN ('bereit','teilweise','container_wartet') AND geplant_fuer <= now()` auswählen, einzeln beanspruchen, Vorab-Prüfung (nur vor dem ersten Kanal), dann abarbeiten. Zeitbudget 45 s.
  5. Jüngere `wird_gepostet` (laufender Aufruf) bleiben unangetastet.
- **Admin „Social“** (statt „Instagram“ in `rahmen.tsx`):
  - Wochenansicht mit den nächsten 14 Tagen, Slots mit Status-Farbe.
  - „Freigeben“ macht bei Feed und Karussell sofort den Schnappschuss (→ `bereit`). Beim Reel ist der Button gesperrt, bis das Karussell derselben Woche freigegeben ist; danach stößt er den Video-Bau an (E7, E10).
  - Post-Seite mit Folienvorschau, Captions für IG und FB zum Bearbeiten, Events tauschen und umsortieren (aus `ersatz`), Bildquelle je Folie, Postzeit ändern. Buttons: Freigeben, Verwerfen, Neu erzeugen (stößt `social.yml` für diesen Post an), Jetzt posten (mit Rückfrage, nur bei `bereit`: setzt `geplant_fuer = now()`, gepostet wird im nächsten Takt, E10), bei `unklar`: „ist online“ / „erneut posten“.
  - Verlauf mit Permalinks und Fehlern, Bild-Hosts (Nennung, sperren), Schalter (E12) und eine Verbindungsprüfung (Token gültig, Rechte, `content_publishing_limit`).
- Cockpit: Kachel „Social“ (wartet auf Freigabe, Fehler/unklar, Token-Zustand).
- `app/links/page.tsx` (E14).
- `lib/admin/github.ts`: Workflow `social` in `WORKFLOWS`.
- `deploy.yml`: `META_TOKEN`, `META_IG_ID`, `META_PAGE_ID`, `SOCIAL_JOB_SCHLUESSEL` und `SOCIAL_TAKT_SCHLUESSEL` nach `web/.env.local` (mit `tr -d` wie die anderen Schlüssel, `lib/schluessel.ts`).
- Datenschutz-Text (Abschnitt 10), `seo.ts` `sameAs`, Footer mit Links zu Instagram und Facebook (nach dem Livegang).

**Pipeline**
- `pipeline/social.py`:
  - `vorschlaege [--tage 4] [--slot …] [--post <id>] [--dry-run]` (5.2, 5.3)
  - `reel --post <id>`: Schnappschüsse laden, ffmpeg, Upload nach `social/<id>/<version>/reel.mp4`, dann `social_status_setzen(id, ['freigegeben'], 'bereit', {video_url})`. Lehnt die Funktion ab (Post inzwischen bearbeitet oder verworfen), löscht der Job sein Video wieder (Cursor-Prüfung 2, Befund 7).
  - `aufraeumen` (Storage, Abschnitt 7)
  - `erinnern` (E16)
  - Log nur mit Zahlen und Slot-Namen.
- `pipeline/social_hashtags.py`.
- `.github/workflows/social.yml`:
  - täglich 04:00 UTC, manuell (Eingaben `aktion` = `vorschlaege | reel | aufraeumen | erinnern`, `post`, `slot`, `dry_run`) und per Anstoß aus dem Admin (Reel-Freigabe, Magazin-Veröffentlichung, „neu erzeugen“). Weil `anstossPlanen` Anstöße in der Sperrzeit verwerfen kann, baut der tägliche Lauf mit `vorschlaege` auch das Video für jedes `freigegeben`e Reel ohne `video_url`.
  - `if: vars.SOCIAL_AKTIV == '1'` (manueller `--dry-run` auch ohne).
  - `apt-get install ffmpeg`.
  - Secrets `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ANTHROPIC_API_KEY`, `SOCIAL_JOB_SCHLUESSEL`, SMTP wie Geburtstag.
- Aus `main.py` die Schritte 4/5 entfernen (Schritt 1).

**Keine neue Bibliothek** (Regel aus `CLAUDE.md`): `next/og` gehört zu Next. `sharp`, `anthropic` und `httpx` sind schon da. ffmpeg kommt nur als Systempaket in den GitHub-Job (`apt-get`), so wie es `requirements.txt` schon vorsieht.

**Aufräumen (Schritt 1):** `pipeline/caption_generator.py`, `pipeline/publisher.py` und `test_instagram.py` löschen. Dazu gehören (Befund 7):
- In `tests/test_vorschau.py` den Test `test_captions_und_publisher_bleiben_nah` (`:94–99`) entfernen.
- In `test_pipeline.py` den Import (`:26`) und den Caption-Schritt (`:83`) entfernen.
- In `config.py:19–20` die Instagram-Variablen entfernen.
- In `.env.example` die Instagram-Variablen entfernen.
- `openai` aus `requirements.txt` entfernen (wird nirgends importiert, folgenlos).
- Danach die Python-Tests laufen lassen.
- Doku auf diesen Plan umschreiben:
  - `CLAUDE.md`: Phase-1-Beschreibung, Tech-Stack (DALL-E, Canva, Pillow-Overlay), Struktur (`visual/`, `assets/`), Regeln (Reels via ffmpeg Phase 1)
  - `HANDOVER.md`: Hinweise auf den Publisher
  - **Agenten-Anleitungen** (Cursor-Prüfung 3, Befund 9): `agents/developer/CLAUDE.md` (`:132`, `:162`, `:174–195`: openai, DALL-E, Publisher-Beispiele), `agents/orchestrator/CLAUDE.md` (`:69`, `:87–88`), `agents/qa/CLAUDE.md` (`:127` ff., Tests für den Publisher). Die alten Absätze kommen raus, an ihre Stelle tritt ein Verweis auf diesen Plan.

---

## 9. Meta-Einrichtung (Schritt 0, Auftraggeber mit Anleitung)

Ausführliche Klickanleitung in Anhang D. Kurzfassung:

1. **Business-Portfolio** (business.facebook.com): Facebook-Seite und Instagram-Konto sind dort als Assets eingetragen, der Auftraggeber ist Admin, die Zwei-Faktor-Anmeldung ist an.
2. **Meta for Developers** (developers.facebook.com): Entwicklerkonto, neue App vom Typ **Business**, mit dem Business-Portfolio verbunden. Anwendungsfälle: „Instagram API mit Facebook-Login“ und „Alles auf deiner Seite verwalten“. App-Icon (`web/public/logo/app-icon.svg` als PNG). Datenschutz-URL `https://diesdas.events/datenschutz`. Die Kontaktadresse ist `hallo@diesdas.events`.
3. **Berechtigungen (Standardzugriff):** `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management` und **`ads_read`**. Meta verlangt `ads_read` oder `ads_management` zusätzlich, wenn die Rolle für die Seite über den Business Manager vergeben wurde, wie bei Punkt 4 (Befund 5). `ads_read` genügt, Anzeigen schalten wir nicht. Laut Meta braucht eine App, die nur eigene Konten bespielt, **kein App-Review** (Standardzugriff genügt). Später optional `instagram_manage_insights` und `read_insights` für Zahlen.
4. **Systembenutzer** (Unternehmenseinstellungen → Nutzer → Systembenutzer):
   - Name `diesdas-social`, Rolle **Mitarbeiter** (nicht Admin; Meta rät davon ab, Assets über einen Admin-Systembenutzer zu verwalten).
   - Assets zuweisen: die App (verwalten), die Seite (Inhalte erstellen) und das Instagram-Konto (Inhalte).
   - **Token erzeugen** mit Ablauf „nie“ und den Rechten aus Punkt 3.
   - Verweigert Meta das (fehlender Marketing-API-Zugang), nehmen wir den Ersatzweg aus E13.
5. **App-Modus:** Ob Posts im Entwicklungsmodus öffentlich erscheinen oder die App „live“ sein muss, zeigt der Test in Punkt 6. Für „live“ braucht die App die Datenschutz-URL, eine URL für die Datenlöschung (`/datenschutz`) und vielleicht eine Unternehmensverifizierung.
6. **Prüfung:** `python tools/meta_pruefen.py` (liest `META_TOKEN` aus `secrets/.env`, gibt den Token nie aus):
   - Token gültig, alle Rechte aus Punkt 3 einschließlich `ads_read` (`debug_token`)
   - Seiten-ID und Instagram-ID, Seiten-Token abrufbar
   - `content_publishing_limit`
   - optional `--test-story`: eine Story mit der Testfolie, die nach 24 h verschwindet.
   - `--test-reel` (Cursor-Prüfung 3, Befund 1): Das Skript baut mit demselben ffmpeg-Aufruf wie `social.py reel` ein 6-Sekunden-Video aus 2 Testfolien und lädt es in den Bucket `social/test/`. Dann legt es einen Instagram-Reel-**Container** an und fragt `status_code` ab, bis `FINISHED` oder `ERROR`. Es **veröffentlicht nicht**. Ein nicht veröffentlichter Container verfällt nach 24 h. So zeigt sich, ob Meta Datei und Supabase-URL annimmt, ohne einen öffentlichen Post. Dasselbe mit einem Bild-Container für eine Testfolie (JPEG aus dem Bucket).
   - Es prüft auch, ob sich das Label „KI-Info“ setzen lässt und ob die API Posts löschen kann.
   - Supabase (im SQL-Editor, Anleitung): Sind die Erweiterungen `pg_cron` und `pg_net` und der Vault verfügbar? Legt `pg_net` die Anfrage-Köpfe dauerhaft ab (`net.http_request_queue`, `net._http_response`)? Wenn ja, wird der Takt-Schlüssel regelmäßig gewechselt, oder wir nehmen den `crontab`-Weg (E9).
7. **Secrets** in GitHub: `META_TOKEN`, `SOCIAL_JOB_SCHLUESSEL`, `SOCIAL_TAKT_SCHLUESSEL` (zufällig, hex). Variablen: `META_IG_ID`, `META_PAGE_ID`, `SOCIAL_AKTIV` (zuerst leer).
8. **Profile:**
   - Instagram-Bio mit Link `diesdas.events/links`.
   - Facebook-Seite: Feld „Impressum“ mit `https://diesdas.events/impressum` und Website `https://diesdas.events`.

---

## 10. Datenschutz, Impressum, Anwalt

**Datenschutzerklärung** (Abschnitt „Soziale Netzwerke“, Sie-Form; Entwurf in Anhang B):
- Instagram-Profil mit Namen und Facebook-Seite mit Adresse nennen; das „ggf.“ fällt weg.
- Den Unterabschnitt „Instagram Graph API“ zu „Automatisches Veröffentlichen auf Instagram und Facebook“ erweitern: Über die Schnittstellen von Meta gehen nur von uns erstellte Inhalte raus (Texte, Grafiken, Fotos mit Erlaubnis der Rechteinhaber) sowie öffentliche Event-Angaben. Daten von Website-Nutzern werden nicht übermittelt.
- Die Seite `/links` setzt keine Cookies und nutzt kein Tracking.
- Die Hinweise zu Art. 26 (Seiten-Insights) bleiben.

**Impressum in den Profilen:** Nach § 5 DDG muss das Impressum auch von den Profilen aus leicht erreichbar sein. Lösung: die Instagram-Bio verlinkt `/links`, dort steht „Impressum“ ganz oben. Auf Facebook steht es im Feld „Impressum“ (A2).

**Fragen an den Anwalt** (eine Vorlage `docs/anwalt-social-2026-11-xx.md` entsteht in Schritt 7):
- A1: Neuer Text für die Datenschutzerklärung (Anhang B).
- A2: Reicht die Impressum-Lösung über `/links` für Instagram?
- A3: Seit S8 nutzen wir Veranstalterfotos auch ohne Einzel-Erlaubnis, auf Risiko des Auftraggebers; ausgenommen sind Rausgegangen-, Ticketmaster- und Google-Bilder. Frage an den Anwalt: Wie hoch ist das Risiko (Urheberrecht der Fotografen, abgebildete Personen), und hilft die Nennung „Foto: …“? Die Vorlage in Anhang C bleibt für Nachfragen bei Häusern ohne Antwort.
- A4: KI-Kennzeichnung. Symbolbilder kommen nicht mehr in Posts (S5). Frage 1: Brauchen eigene, **nicht fotorealistische** KI-Infokacheln im Plakatstil (S6, z. B. „Rennbahn-Weihnacht“) einen Hinweis? Unser Verständnis: nein, Art. 50 Abs. 4 KI-VO zielt auf täuschend echte Inhalte (Deepfakes). Frage 2: Müssen KI-gestützte Captions gekennzeichnet werden? Unser Verständnis: Die Captions gibt der Auftraggeber frei und trägt dafür die redaktionelle Verantwortung (Art. 50 Abs. 4 KI-VO). Die automatischen Stories enthalten keinen KI-Text.
- A5: Können Künstler:innen und Häuser genannt und per `@handle` erwähnt werden, ohne vorher zu fragen?
- A6: Werbung. Posts über Events mit Partnerlinks (Awin und andere) verlinken auf Instagram gar nicht und auf Facebook nur auf unsere Event-Seite, wo der Partnerlink gekennzeichnet ist. Braucht der Post selbst eine Kennzeichnung? Unser Vorschlag: nein, solange kein Haus für einen Post bezahlt.

---

## 11. Schritte

| Schritt | Wer | Inhalt | Ergebnis |
|---|---|---|---|
| 0 | Auftraggeber (Anleitung von Claude) | Meta-Einrichtung (Abschnitt 9), `tools/meta_pruefen.py`, Test-Story, Test-Container für Reel und Bild, Supabase-Erweiterungen | Token gilt, IDs bekannt, Test-Story sichtbar, Reel-Container `FINISHED`, `pg_cron`-Weg entschieden |
| 1 | Claude | Altbestand aufräumen (E17, Abschnitt 8). Kann **sofort** und unabhängig vom Rest live gehen (Deploy nur mit OK) | keine ungenutzten Captions mehr |
| 2 | Claude → Auftraggeber | Folien-Entwürfe: Titel, Event (mit Foto, Symbolbild, ohne Foto), Schluss, je 4:5 und 9:16, mit echten Events gerendert, als Bilder in `docs/social-vorlagen/` | **Freigabe der Gestaltung** |
| 3 | Claude, Auftraggeber führt aus | SQL (Abschnitt 7, ohne `pg_cron`) | Tabellen, Bucket, Kontrollabfrage ok |
| 4 | Claude | Website: Rendern, Auswahl-Route, Meta-Client, Takt-Route, Admin Social, Cockpit, `/links`, Tests | lokal grün |
| 5 | Claude | Pipeline: `social.py`, Hashtags, `social.yml`, Tests | lokal grün, `--dry-run` gegen die Live-Daten |
| 6 | Cursor, dann Claude | Prüfung der Umsetzung (Prompt wie Anhang A, Fassung „Umsetzung“), Befunde beheben | abnahmefähig |
| 7 | Anwalt (ab Schritt 2 parallel) | A1–A6 | Texte freigegeben |
| 8 | Auftraggeber + Claude | Deploy (nach OK), Secrets, `pg_cron`-SQL. `modus = vorschau`, `SOCIAL_AKTIV = 1`. **Eine Woche nur Vorschläge**, Abnahme im Admin. Der **neue Datenschutztext** (Anhang B) geht erst mit, wenn A1 beantwortet ist; bis dahin bleibt der bisherige Text (Cursor-Prüfung 3, Befund 12) | Vorschläge stimmen |
| 9 | Auftraggeber | **Voraussetzung:** A1–A4 beantwortet und der Datenschutztext live. Dann `modus = an`: zuerst `story_auto` an (3 Tage beobachten), dann die ersten Feed-Freigaben, dann `facebook` an. Veranstalterfotos gelten seit S8 auf Risiko des Auftraggebers, ohne auf A3 zu warten. Danach `sameAs` und Footer-Links (kleiner Deploy) | live |
| später | – | Zahlen (Insights) im Admin, `collaborators`/`user_tags` für Häuser, Musik in Reels (O6), Kommentare im Cockpit, Commons-Bilder (O7) | eigener Mini-Plan |

---

## 12. Tests

- **Website:**
  - Auswahl-Route: 404 ohne Schlüssel, 503 bei Beispieldaten; nie abgelehnte, abgesagte oder sensible Events; 14-Tage-Sperre; Kategorie-Mischung; die Magazin-Slots übernehmen die Reihenfolge des Beitrags.
  - Vorab-Prüfung: Datum oder Ort geändert → Feed `fehler`, bei der Story fällt die Folie weg.
  - Auswahl mit Stichtag: `story-heute` für morgen nutzt `pool.heute` = morgen; `wochenende` rechnet vom Donnerstag des Slots; der Cache der Startseite wird nicht berührt; `schluesselOk` mit Social-Schlüssel (der Magazin-Schlüssel öffnet die Route nicht).
  - Takt (Zustandsautomat E10):
    - Beanspruchen ist atomar: Zwei gleichzeitige Takte ergeben einen Post.
    - Ein `vorschlag` oder ein nur `freigegeben`er Post wird nie gepostet. Der Job setzt `bereit` für ein Reel nur aus `freigegeben`; ein verworfenes Reel bleibt verworfen.
    - `wird_gepostet` wird nie ausgewählt. Nach 15 Minuten → `unklar`, ohne neuen Versuch.
    - Zeitüberschreitung bei `media_publish` → `unklar` und kein zweiter Aufruf.
    - `teilweise`: Nur der fehlende Kanal wird nachgeholt. Story-Abbruch nach Folie 3: nur die Folien 4–6 werden veröffentlicht.
    - Reel: `IN_PROGRESS` → `container_wartet` über mehrere Takte, nicht `unklar`. `FINISHED` → veröffentlicht. Nach 60 Minuten → `fehler`.
    - Limit-Fehler (4, 17, 32, 613, 80001) → erneut im nächsten Takt, höchstens 3 Versuche.
    - Fehler 190 → `modus = vorschau`.
    - 6-Stunden-Frist → `verfallen` bzw. `fehler` bei `teilweise`.
    - Eine Bearbeitung nach der Freigabe setzt auf `vorschlag` zurück, aber nur aus `freigegeben` und `bereit`. Während `wird_gepostet`, `container_wartet`, `teilweise`, `unklar` und `gepostet` wird sie abgelehnt.
    - Eine Bearbeitung des Karussells setzt ein `freigegeben`es oder `bereit`es Reel der Woche mit zurück und leert `video_url`.
    - `container_seit` bleibt beim zweiten bis vierten `IN_PROGRESS` unverändert. Bei 61 Minuten → `fehler`, bei 59 Minuten und mehr als 6 Stunden nach `geplant_fuer` kein `verfallen`.
    - Facebook-Reel: Der Upload geht an die `upload_url` aus der Antwort von `start`.
    - Der Schnappschuss scheitert bei Folie 4 von 9: Die Version wird gelöscht, der Post bleibt `vorschlag`, `bilder` bleibt leer.
    - „Jetzt posten“ ändert nur `geplant_fuer` und nur bei `bereit`; die Route ruft Meta nicht auf. Gleichzeitig mit einem laufenden Takt entsteht kein zweiter Post.
    - Host zwischen Freigabe und Takt in `bild_hosts` gesperrt → `fehler`, nichts gepostet.
    - Fehlerantwort auf `media_publish`, Post laut Abgleich online → ID gespeichert, kein zweiter Versuch. Laut Abgleich nicht online → erneuter Versuch. Abgleich scheitert → `unklar`.
    - Fehler 190 mitten im Post → Post `bereit` bzw. `teilweise`, dann `modus = vorschau`. Bei `aus`/`vorschau` räumt der Takt auf, veröffentlicht aber nichts.
    - Leere Slots: Karussell mit 1 Event, Einzeltipp ohne Highlight und Story ohne Event werden nicht angelegt.
    - Magazin-Slots: Beitrag am So 08:00 veröffentlicht → „Deine Woche“ am Mo 18:00. Monats-Tipps im Februar, Beitrag am 28.02. um 20:00 veröffentlicht → 01.03. 18:00 (12 h Vorlauf). Beitrag erst am 03. um 10:00 → Slot entfällt.
    - Admin-Aktionen landen mit `admin_id` im Protokoll, Job und Takt in `verlauf`.
    - Abgleich nach einer Fehlerantwort: Ein Facebook-Reel, das in `video_reels` mit der gespeicherten `fb_video_id` steht, gilt als online und wird nicht erneut gepostet. Steht es (noch) nicht in der Liste → `unklar`, kein zweites `finish`. Eine Fehlerantwort beim Veröffentlichen einer Story-Folie → `unklar`, kein zweiter Versuch und kein Zählen von Stories.
    - `bildHolenGeprueft` liefert keinen Cache-Treffer und teilt keinen laufenden Abruf der Website. Ein Bild, das die Website schon über einen fremden Host im Cache hat, wird für Social neu geholt und geprüft.
    - `beschreibung_kurz`: gefüllt bei gesetztem `beschreibung_quelle` oder `beschreibung` in `redaktion_felder`; leer bei einem Event, dessen Text ein Scraper direkt übernommen hat (z. B. JSON-LD-`description`).
    - Zwei Tabs: Tab A bearbeitet, Tab B gibt mit dem alten `bearbeitet_am` frei → keine Zeile getroffen, Schnappschuss gelöscht, Hinweis „inzwischen geändert“.
    - Magazin-Anstoß nur nach `veroeffentlichen`, nur für `wochenvorschau` und `monats-tipps`, nicht nach `zurueckziehen`.
  - Meta-Client gegen aufgezeichnete Antworten (kein echter Aufruf in Tests). Seiten-Token für Instagram und Facebook; drei Schritte beim Facebook-Reel.
  - Folien:
    - Die Sperrliste greift am Host von `bild_url`, auch wenn `quelle_name` etwas anderes sagt: Ein Bild von `imageflow.rausgegangen.de` fällt raus, auch bei einem Event, das nach dem Zusammenführen als Haus-Quelle geführt wird. Ticketmaster-, Google- und Resident-Advisor-Bilder fallen ebenfalls raus; ein Eventim-Bild ist zulässig (S9).
    - Weiterleitung von einem erlaubten Host auf einen gesperrten oder nicht eingetragenen Host (auch `cdn.` desselben Hauses) → Abbruch, Event fällt raus. Die Website ohne Parameter verhält sich wie bisher.
    - WebP-Eingaben werden vor Satori in PNG umgewandelt, und nie laufen mehr als 2 Umwandlungen gleichzeitig.
    - Pfade ohne Host: `/ort-bilder/weihnachtsmaerkte/koe-on-ice.webp` wird abgelehnt, ein CC-BY-Ortsbild als `bild_url` (`/ort-bilder/orte/…`) wird abgelehnt, `/bild/event/<id>` wird abgelehnt, `/ort-bilder/events/rennbahn-weihnacht.webp` ist erlaubt.
    - Ein Veranstalterfoto eines nicht gesperrten Hosts ist ohne Eintrag zulässig (S8). Ein in `bild_hosts` gesperrter Host fällt raus. Die Nennung kommt aus `bild_hosts`, sonst vom Ort, sonst „Foto: Veranstalter“.
    - Ortsbilder nur bei CC0, gemeinfrei oder eigenem Bild; Google-Fotos nie. Dieselbe Prüfung gilt beim Tauschen und Umstellen im Admin.
    - Der Hinweis „Foto: …“ steht auf der Folie. Kein Event ohne eigenes Bild, mit Symbolbild oder mit Bild unter 800 × 800 Pixel kommt in einen Vorschlag (S5), auch nicht über „Events tauschen“ im Admin. Eine eigene Infokachel unter `/ort-bilder/events/` ist zulässig und ohne KI-Hinweis (S6).
    - `social_bildpruefung`: Ein zweiter Vorschlag lädt dasselbe Bild nicht erneut (innerhalb von 7 Tagen, gleiche `bild_url`); eine geänderte `bild_url` wird neu geprüft.
    - Alle Karussell-Folien haben 1080×1350.
    - `ortsbild-lizenzen.json` passt zu `bilder.csv`. Die Social-Sperrliste (S9) wird je Eintrag getestet: `images.ra.co` und `imageflow.rausgegangen.de` gesperrt, ein Eventim-Bild zulässig. Nutzt der Python-Job dieselbe Liste, gilt für ihn derselbe Testvektor.
  - Schnappschuss-JPEG mit der richtigen Größe.
  - `/links`: ohne Cookies, `noindex`.
  - Admin-Rechte: nur `ist_admin()`.
- **Pipeline:**
  - Prüfungen (Datum fremd, URL in IG, fremder `@handle`, Clickbait, Länge), zweiter Versuch.
  - Eindeutigkeit über `social_vorschlag_setzen` (kein `upsert`): Ein doppelter Lauf erzeugt keine zweiten Vorschläge und überschreibt keinen bearbeiteten oder freigegebenen Post.
  - Karussell und Reel entstehen im selben Lauf.
  - Story ohne KI-Aufruf.
  - Reel-Befehl für ffmpeg. Die erzeugte Datei wird geprüft: mit `ffprobe` auf `yuv420p`, H.264, AAC 48 kHz stereo und 3–90 s; über die MP4-Atome auf moov vor mdat und **kein `elst`**. `reel` setzt `bereit` nur aus `freigegeben`.
  - Der tägliche Lauf baut das Video für ein `freigegeben`es Reel ohne `video_url`, falls der Anstoß verworfen wurde.
  - Magazin-Anstoß: Ein veröffentlichter Beitrag legt den Slot an. Fehlt der Anstoß, holt ihn der tägliche Lauf nach. Monats-Tipps veröffentlicht am 2. um 10:00 → 3. um 18:00; veröffentlicht am 3. um 05:00 → 3. um 18:00.
  - `META_TOKEN` steht nicht in `social.yml`, und das Log enthält keine Schlüssel.
  - Nach Schritt 1 laufen `test_vorschau.py` und `test_pipeline.py` ohne die gelöschten Module.
- **SQL:** RLS (anon und angemeldet sehen nichts), `UNIQUE (slot, tag)`, `social_vorschlag_setzen` (neu → `angelegt`; unbearbeiteter `vorschlag` → `aufgefrischt`; bearbeiteter `vorschlag` und `freigegeben` → `unveraendert`), `admin_social_bearbeiten` (gesperrte Status, Reel-Kopplung, `erwartet_bearbeitet_am`), `admin_social_freigeben` (trifft keine Zeile, wenn `bearbeitet_am` inzwischen anders ist), `social_status_setzen` lehnt einen falschen alten Status ab, `bild_hosts`: kein Eintrag `gesperrt = false` für einen Host der festen Sperrliste, Kontrollabfrage.

---

### Mengen und Kosten (Cursor-Prüfung 3, Befund 11)

Keine Euro-Schätzung, die Preise ändern sich. Die Mengen:
- **Claude:** Stories rufen kein Modell auf. Je Woche gibt es 4 Feed-Posts (Einzeltipp, Wochenend-Karussell, Reel, „Deine Woche“), dazu monatlich die Monats-Tipps. Das sind 4–5 Aufrufe, mit zweitem Versuch und „neu erzeugen“ höchstens etwa 12 Aufrufe in der Woche. Die Eingabe hat unter 4.000 Tokens, die Ausgabe unter 1.500. Die tatsächlichen Kosten stehen je Post in `ki_kosten_usd` und im Cockpit.
- **GitHub Actions:** ein täglicher Lauf `social.yml` von einigen Minuten. Dazu einmal je Woche ffmpeg für ein Video von etwa 25 s, unter 2 Minuten.
- **Storage:** je Woche etwa 7 Stories mit je bis zu 6 JPEGs, 3 Karussells mit je bis zu 10 JPEGs und ein MP4. Jede Datei ist unter 1 MB, das Video unter 20 MB. Gelöscht wird 30 Tage nach `gepostet`/`verfallen`, verworfene Versionen sofort.
- **Meta:** kostenlos. Das Tageslimit (50–100 Veröffentlichungen in 24 h) liegt weit über unseren höchstens etwa 10 am Tag.

## 13. Risiken

- **Meta sperrt oder drosselt automatisierte Konten**, wenn sie wie Spam wirken. Gegenmittel: höchstens 4 Feed-Posts in der Woche, wenige feste Hashtags, keine Massen-Erwähnungen, alle Feed-Posts von Hand freigegeben.
- **Fehler in den Daten** (falsches Datum, abgesagtes Event) gehen öffentlich raus. Gegenmittel: Freigabe, Vorab-Prüfung kurz vor dem Post, Stories nur mit Datenbank-Daten. Bleibt ein Rest: Eine Story mit falscher Uhrzeit ist bis zu 24 h sichtbar. Wir löschen sie dann in der App.
- **Reels ohne Musik** erreichen weniger Leute. Das wird hingenommen, Musik ist O6.
- **Token und API-Änderungen:** Meta ändert die Graph-API-Versionen etwa zweimal im Jahr. Die Version steht in einer Konstante, und die Verbindungsprüfung im Admin zeigt Abkündigungen.
- **Supabase `pg_cron` fällt aus:** Dann wird nichts gepostet, und Posts werden `verfallen` (kein Doppelpost). Das Cockpit zeigt „letzter Takt vor x Minuten“. Ersatzweg ist der `crontab` auf dem Server.
- **Speicher auf dem Server:** Gerendert wird nur bei Vorschau und Schnappschuss, und nur für Admins. Keine öffentliche Render-Route, die Bots auslösen könnten.
- **Veranstalterfotos mit Personen:** Für die Rechte steht das Haus ein (Vorlage Anhang C). Bei einem Widerruf: Erlaubnis im Admin widerrufen und alte Posts in der App löschen. Ob die API Posts löschen kann, klärt Schritt 0.

---

## 14. Offene Fragen an den Auftraggeber

| Nr. | Frage | Vorschlag |
|---|---|---|
| O1 | Wie heißt das Instagram-Konto (`@…`)? | **beantwortet 26.11.2026:** `@dies.das.duesseldorf` ([instagram.com/dies.das.duesseldorf](https://www.instagram.com/dies.das.duesseldorf)), für Datenschutz, `sameAs` und Footer |
| O2 | Passen Wochenplan und Uhrzeiten aus E2? | wie E2 |
| O3 | Takt-Auslöser: Supabase `pg_cron` oder `crontab` auf dem Server? | `pg_cron` (kein Eingriff am Server) |
| O4 | Adresse der Linkseite: `/links`? | `/links` |
| O5 | Erinnerungsmail bei offenen Freigaben (E16) gewünscht? | ja, höchstens 1 am Tag |
| O6 | Musik in Reels: lizenzfreie Musik (z. B. gekaufte Lizenz) in das Video einbauen? | zuerst ohne, später entscheiden |
| O7 | Commons-Bilder (CC BY/BY-SA) mit Nennung in Posts? | vorerst nein |
| O8 | Wer fragt die Häuser nach der Foto-Erlaubnis, und welche zuerst? | Claude stellt eine Liste der 20 Häuser zusammen, die in der Startseiten-Logik am häufigsten vorn liegen und Bilder ab 800 × 800 liefern. Der Auftraggeber schreibt mit der Vorlage aus Anhang C. Seit S8 nur noch für Häuser nötig, die ausdrücklich gefragt werden sollen; kein Engpass mehr. |
| O9 | Folien-Stil: „noch etwas zu langweilig“ (S7). Was soll lebendiger werden? | Später; Vorschläge von Claude als zweite Entwurfsrunde vor oder kurz nach dem Livegang |

---

## 15. Prüfhistorie

- 25.11.2026: Bestandsaufnahme und erste Fassung (Claude), nach den Entscheidungen S1–S4 des Auftraggebers.
- 25.11.2026: **Cursor-Prüfung 1** der ersten Fassung: „nicht freigabefähig“ (2 kritisch, 5 mittel, 5 gering). Alle 12 Befunde eingearbeitet → **zweite Fassung** (Anhang E).
- 25.11.2026: **Cursor-Prüfung 2** der zweiten Fassung (`docs/cursor-pruefung-social-plan-2-2026-11-25.md`): **„freigabefähig: ja“**. Alle 12 Befunde gelöst, sieben Durchläufe des Zustandsautomaten halten. 4 mittlere und 3 geringe neue Befunde.
- 26.11.2026: Befunde der Prüfung 2 eingearbeitet → **dritte Fassung** (Anhang G). O1 beantwortet: `@dies.das.duesseldorf`.
- 26.11.2026: **Cursor-Prüfung 3** (vollständig und kritisch, `docs/cursor-pruefung-social-plan-3-2026-11-26.md`): „freigabefähig: nein“, 6 mittlere und 7 geringe Befunde. Alle eingearbeitet → **vierte Fassung** (Anhang I).
- 26.11.2026: **Cursor-Prüfung 4** (`docs/cursor-pruefung-social-plan-4-2026-11-26.md`): „freigabefähig: nein“, 10 von 13 gelöst. Offen waren meine Begründung zu Befund 8 (sie war falsch, Cursor hat recht), der Abgleich eines Facebook-Reels, der Bild-Cache vor der Host-Prüfung, dazu 3 geringe Punkte. Alle eingearbeitet → **fünfte Fassung** (Anhang K).
- 26.11.2026: **Cursor-Prüfung 5** (`docs/cursor-pruefung-social-plan-5-2026-11-26.md`): **„freigabefähig: ja“**. Ein geringer Rest (Facebook-Reel nicht sofort in `video_reels` → `unklar` statt zweitem `finish`) ist eingearbeitet → **sechste Fassung** (Anhang M).
- 26.11.2026: **Vom Auftraggeber freigegeben** („Ja, freigegeben“), sechste Fassung.
- Hinweis zur vierten Fassung, **geändert gegenüber den Entscheidungen:** „Deine Woche“ geht **montags** um 18:00 statt sonntags, die Monats-Tipps um 18:00 am 1. bis 3. je nach Veröffentlichung.
- 26.11.2026: **Schritt 1 gebaut** (lokal, nicht gepusht).
  - `pipeline/caption_generator.py`, `pipeline/publisher.py` und `test_instagram.py` gelöscht; Schritte 4/5 aus `main.py` entfernt.
  - `tests/test_vorschau.py`: Der alte Test ist durch `test_alter_instagram_weg_ist_entfernt` ersetzt. `test_pipeline.py` und `config.py` sind bereinigt.
  - `.env.example` enthält jetzt die Meta-Variablen statt der Instagram- und OpenAI-Variablen; `openai` ist aus `requirements.txt` entfernt.
  - Doku auf diesen Plan umgestellt: `CLAUDE.md`, `HANDOVER.md` und die Agenten-Anleitungen `developer`, `orchestrator`, `qa` und zusätzlich `architect`, die ebenfalls die DALL-E/Canva-Idee beschrieb.
  - Python-Suite 929/929 grün (lokale Testumgebung im Scratchpad).
  - Nicht geändert: `web/app/datenschutz/page.tsx:287` nennt noch „OpenAI DALL-E“ bei der KI-Nutzung. Das ist ein Rechtstext, die Korrektur geht mit A1 an den Anwalt.
- 26.11.2026: **Schritt 0 vorbereitet:** `tools/meta_pruefen.py` (Grundprüfung ohne Veröffentlichen, Test-Container Bild/Reel ohne Veröffentlichen, Test-Story nur mit `--wirklich-veroeffentlichen`, Testvideo mit den Parametern aus E11 samt Atom-Prüfung; Token nur im `Authorization`-Kopf), Tests `tests/test_meta_pruefen.py` (4), Vorlage `secrets/meta.env.example`, Klickanleitung `docs/meta-einrichtung-anleitung.md`. **Abweichung von Abschnitt 9 Punkt 6:** Der Reel-Test-Container kommt erst mit dem Social-Job (Schritt 8). Lokal ist kein ffmpeg installiert, und den Bucket `social` legt erst Schritt 3 an.
- 26.11.2026: Schritt 1 und das Werkzeug für Schritt 0 **LIVE** (29e25d2, Deploy grün).
- 30.11.2026: **Schritt 0, Meta-Einrichtung durch den Auftraggeber:**
  - App `diesdas-social`, Systembenutzer `diesdas-social` (Mitarbeiter) mit Token ohne Ablauf; der Token liegt in `secrets/meta.env` des Hauptordners.
  - **Grundprüfung bestanden:** Token gültig (SYSTEM_USER), läuft nie ab, alle Rechte außer `ads_read`, Seiten-Token abrufbar, Instagram @dies.das.duesseldorf verknüpft, Limit 0 von 100 in 24 h.
  - **IDs:** `META_PAGE_ID=1046044835253638`, `META_IG_ID=17841446417599531`.
  - **Bild-Container** (ohne Veröffentlichen, eigenes JPEG von diesdas.events): angelegt und `FINISHED`. Meta holt Bilder von unserer Domain ab, und das Anlegen klappt **ohne `ads_read`**. Ob das Veröffentlichen `ads_read` braucht, zeigt die erste Veröffentlichung (Test-Story oder Schritt 9). Wenn nötig, wird `ads_read` beim Token ergänzt.
  - Das Instagram-Konto ließ sich dem Systembenutzer wegen einer Instagram-Anmeldesperre (HTTP 429) noch nicht direkt zuweisen. Die Prüfung läuft trotzdem über die verknüpfte Seite.
  - Offen aus Schritt 0: Supabase-Erweiterungen (Anleitung Teil 8), GitHub-Secret und -Variablen (Teil 9), Impressum-Feld der Facebook-Seite (Teil 10), optional die Test-Story.
- 30.11.2026: **Schritt 2, Folien-Entwürfe** (`docs/social-vorlagen/`, 70b34bb): Karussell, Einzeltipp und Story mit echten Events vom 4.–6.12., gerendert mit Satori und `sharp` wie später auf der Website; die Schriften liegen als Dateien unter `web/lib/social/schriften/` (OFL). **Vom Auftraggeber vorläufig freigegeben** („für den Moment in Ordnung, vom Stil noch etwas zu langweilig“, S7, O9). **Neue Entscheidungen** dazu:
  - S5: nur Events mit eigenem echtem Bild ab 800 × 800 Pixel; keine Symbolbilder, keine Event-Folien ohne Foto.
  - S6: eigene, nicht fotorealistische KI-Infokacheln (z. B. Rennbahn-Weihnacht) gelten als eigene Bilder, ohne KI-Hinweis; Infokacheln statt Symbolbilder werden ein eigenes Projekt.
  - Eingearbeitet in E6, 5.1 (Regeln, Größenprüfung, `social_bildpruefung`), Abschnitte 4, 6 und 7, Tests 12, A4, O8 und O9.
  - Die Entwürfe `karussell-3-symbolbild`, `karussell-4-ohne-foto`, `story-3-symbolbild` und `story-4-ohne-foto` zeigen damit Fälle, die es nicht mehr gibt.
- 30.11.2026: **S8 (Auftraggeber):** Veranstalterfotos dürfen ohne Einzel-Erlaubnis in Posts, auf seine Verantwortung (die meisten Häuser haben zugestimmt, für die übrigen nimmt er das Risiko in Kauf). Ausgenommen sind Bilder, die bei Rausgegangen liegen (Abmahnrisiko, direkte Konkurrenz). Die Prüfung läuft am Bild-Host; Ticketmaster und Google bleiben aus Vertragsgründen gesperrt. Umgesetzt im Plan:
  - `bild_erlaubnisse` (Erlaubnis nötig) wird durch `bild_hosts` ersetzt (Standard erlaubt, Sperre bei Widerspruch).
  - Angepasst sind E1, E6, E10 (Prüfung kurz vor dem Posten), 5.1, Abschnitte 6 und 7, die Admin-Funktionen, Tests 12, A3 und Schritt 9.
  - O8 (Anfragen an die Häuser) ist kein Engpass mehr.
- 30.11.2026: **S9:** Resident Advisor gesperrt, Eventim freigeschaltet (Partnerschaft zugesagt), übrige Sperrliste bestätigt. Die Social-Sperrliste ist eine eigene Liste und nicht mehr gleich `_VERBOTEN` der Ortsbilder.
- 30.11.2026: **Schritt 3 gebaut:** `database/social_2026-11-30.sql`.
  - **Tabellen:** `social_einstellungen` (eine Zeile, `modus = aus`, Wochenplan E2), `social_posts` (`UNIQUE (slot, tag)`, alle Status aus E10), `bild_hosts` (S8, CHECK gegen die feste Sperrliste S9) und `social_bildpruefung` (S5). RLS ist an, Admins lesen über `ist_admin()`.
  - **Funktionen für service_role:** `social_vorschlag_setzen`, `social_status_setzen`, `social_faellige`, `social_beanspruchen`, `social_aufraeumen`, `social_reel_zuruecksetzen`.
  - **Admin-Funktionen** (mit `admin_pflicht` und Protokoll): `admin_social_freigeben`, `_bearbeiten`, `_neu_erzeugen`, `_verwerfen`, `_jetzt`, `_unklar_klaeren`, `_einstellungen`, `_bild_host_setzen`.
  - **Bucket** `social`: öffentlich, JPEG und MP4, bis 100 MB.
  - Am Ende stehen ein Selbsttest (12 Prüfungen, hinterlässt keine Daten) und eine Kontrollabfrage.
  - **Geprüft mit PGlite** (Postgres im Speicher, nur im Scratchpad, keine Projekt-Abhängigkeit), mit Platzhaltern für `auth`, `storage`, `profiles` und `admin_protokoll`: Das Skript läuft zweimal hintereinander ohne Fehler, die Kontrolle zeigt 26 × ok. 14 Abläufe bestanden, darunter Reel vor dem Karussell abgelehnt, unvollständiger Schnappschuss abgelehnt, zweiter Tab abgelehnt, Kopplung Karussell → Reel, Protokoll mit `admin_id`, Nicht-Admin abgewiesen und automatische Story.
  - **Abweichungen vom Plantext:** `admin_social_ist_online` und `admin_social_erneut` sind in `admin_social_unklar_klaeren(id, ist_online)` zusammengefasst; `social_status_setzen` hat zusätzlich `p_grund` für den Verlauf.
- 30.11.2026: **SQL ausgeführt** (Auftraggeber, Supabase-SQL-Editor). Die Kontrolle zeigt 26 × ok: Selbsttest, RLS und anon-Sperre für alle 4 Tabellen, Rechte aller 14 Funktionen, Bucket `social`, `modus = aus`.
- 30.11.2026: **Cursor-Prüfung 6** (SQL und S5–S9, `docs/cursor-pruefung-social-6-2026-11-30.md`): „Schritt 4 kann beginnen: ja“, 2 mittlere und 3 geringe Befunde. Eingearbeitet:
  - (1) `admin_social_verwerfen` lehnt bei gesperrtem Reel ab, Nachtrag `database/social_2026-11-30_2.sql`, mit PGlite geprüft.
  - (2) Das Reel hat einen eigenen 9:16-Schnappschuss (E10); das passt zum ausgeführten SQL, keine SQL-Änderung.
  - (3) `rausgegangen` irgendwo in der URL sperrt das Bild (Amazon-S3-Ursprung).
  - (4) Anhang B an S5/S8 angepasst.
  - (5) Story im Takt erst `bereit`, wenn alle Folien hochgeladen sind.
  - Zusätzlich: EXIF-Orientierung bei der Größenprüfung.
- 30.11.2026: **Nachtrags-SQL `social_2026-11-30_2.sql` ausgeführt** (Auftraggeber).
- 30.11.2026: **Schritt 4 gebaut** (Website, lokal im Worktree DD-social, nicht gepusht; Commits 20024d6, bcb0b6a, 9d70467, c2195f5, f9bf081):
  - `lib/social/bildquellen.ts`: Sperrliste (S8/S9, Rausgegangen auch im Pfad), Positivliste eigener Pfade, Größe ≥ 800 × 800, EXIF.
  - `lib/social/bildpruefung.ts` mit `social_bildpruefung` (7 Tage); `scripts/social-ortsbild-lizenzen.mjs` → `ortsbild-lizenzen.json`.
  - `lib/bild-proxy.ts`: `bildHolenGeprueft` ohne Cache und ohne `laufend`, Hostprüfung je Sprung, Originalmaße; Website unverändert.
  - `lib/social/auswahl.ts` und `app/api/intern/social-auswahl`: Pool mit Stichtag, Regeln 5.1, höchstens 40 Bildprüfungen, `beschreibung_kurz` nur mit `beschreibung_quelle` oder `redaktion_felder`.
  - `lib/social/folien.tsx`: Satori/`sharp`, wie die Entwürfe, mit „Foto: …“.
  - `lib/social/schnappschuss.ts`: alles oder nichts, Bilder neu geprüft.
  - `lib/social/meta.ts`: Seiten-Token, Graph v27.0, Fehlerarten, Facebook-Reel über `upload_url`.
  - `lib/social/pruefen.ts` (Vorab-Prüfung) und `lib/social/takt.ts` + `takt-db.ts` + `app/api/intern/social-takt`: Zustandsautomat E10, Abgleich je Format, Story ohne Abgleich, 190 → vorschau.
  - Admin `/admin/social` + `/api/admin/social` (+ Folienvorschau): Freigeben mit Schnappschuss, Bearbeiten, Verwerfen, Neu erzeugen, Jetzt posten, Unklar klären, Schalter, Bild-Hosts; Navigation „Social“.
  - Cockpit-Kachel „Social-Posts zur Freigabe“; Linkseite `/links`; Magazin-Anstoß in der Admin-Route; `social` in `WORKFLOWS`; `deploy.yml` schreibt `META_*` und `SOCIAL_*` nach `web/.env.local`.
  - **Tests:** 81 neue (social-bildquellen, -auswahl, -folien, -takt, -meta, -admin); gesamt 834/834 grün, TypeScript ohne Fehler.
  - **Abweichungen vom Plantext:**
    - (1) Im Admin lassen sich Event-Folien entfernen, umsortieren und im Text „Warum hin?“ ändern, aber nicht gegen Ersatz-Events **tauschen**. Ein Tausch läuft über „Neu erzeugen“. Grund: Ein getauschtes Event bräuchte neue Bildprüfung und KI-Text; das macht der Job.
    - (2) Das Cockpit zeigt noch **nicht „letzter Takt vor x Minuten“**, weil der Takt keinen Zeitpunkt speichert. Das kommt mit Schritt 8 (pg_cron-Protokoll `cron.job_run_details` oder eine Spalte).
    - (3) Die Funktion des Takts ist zusätzlich je Prozess gegen gleichzeitige Läufe gesperrt (`laeuft`).
  - **Noch offen:** Datenschutztext (wartet auf A1), `sameAs` und Footer (Schritt 9), pg_cron-SQL (Schritt 8), Schritt 5 (Pipeline).
- 30.11.2026: **Cursor-Prüfung 7** (Umsetzung Schritt 4, Zwischenstand, `docs/cursor-pruefung-social-7-2026-11-30.md`): „Schritt 5 kann beginnen: ja“, 2 mittlere und 2 geringe Befunde. Eingearbeitet (lokal, nicht gepusht):
  - **Mittel 1 (Facebook-Foto/Karussell doppelt):** Der Takt gleicht vor **jedem** Facebook-Versuch (Feed und Karussell) zuerst mit den letzten Beiträgen ab; ein Treffer wird gespeichert, es wird nicht erneut gepostet. Scheitert dieser Abruf, wird nichts gepostet (wiederholbar wie andere Fehler). Der Abgleich hat jetzt einen **festen Bezug**: frühester Zeitpunkt aus `geplant_fuer` und `takt_am`, minus 24 Stunden (statt `takt_am` − 60 s, das bei jedem Beanspruchen neu gesetzt wird). Das 24-Stunden-Fenster fängt auch „Jetzt posten“ ab, das `geplant_fuer` verschiebt. Texte werden nach Leerzeichen normalisiert verglichen, ein leerer Text gleicht nie ab. Gilt ebenso für den Instagram- und den Facebook-Reel-Abgleich. Die IDs der unveröffentlichten Facebook-Fotos werden bewusst **nicht** gespeichert: Ein neuer Versuch lädt sie neu hoch, liegengebliebene unveröffentlichte Fotos erscheinen nirgends.
  - **Mittel 2 (Facebook-Reel-Upload übersprungen):** `fb_video_id` wird erst **nach** gelungenem Upload gespeichert. Scheitert der Upload, startet der nächste Takt neu (neuer Start, neuer Upload). Upload-Fehler zählen als wiederholbar (bis `VERSUCHE_MAX`), Fehler 190 bleibt Token-Fehler.
  - **Gering 3 (Gratis-Reserve):** Ist die Kategorie des Gratis-Events schon voll, ersetzt es das letzte Event derselben Kategorie, sonst das letzte insgesamt. Nebenbei behoben: Lag die Reserve nicht in der vollen Ersatzliste, überschrieb der Tausch deren letzten Eintrag.
  - **Gering 4 (sharp außerhalb der Warteschlange):** `lib/bild-proxy.ts` exportiert `mitBildPlatz()` (dieselbe Warteschlange, höchstens 2 gleichzeitig). `bildFuerFolie` und das Rendern in `folieRendern` (Satori/resvg + `sharp`) laufen darüber.
  - **Testlücken geschlossen:** Facebook-Beitrag erscheint erst nach dem Fehler (kein zweiter Beitrag), Abgleich vorab scheitert, Reel-Upload scheitert (Neustart bzw. nach 3 Versuchen `fehler`), Reel-Liste zeigt den Film erst später (bleibt `unklar`, kein zweites finish), `gefunden` (Bezug, Leerzeichen, leerer Text), Kategoriegrenze mit Gratis-Event, volle Ersatzliste, `..`-Pfade, EXIF-Orientierung an echten Bytes, `META_TOKEN` nur in `deploy.yml` und vor `npm run build` geleert. Gesamt 845/845 grün, TypeScript und ESLint ohne Fehler.
  - **Offen gelassen (Testlücken):** `/links` unter Cache Components (im Dev-Server geprüft), zwei Admins gleichzeitig und `admin_pflicht` für normale Nutzer (SQL-Selbsttest und PGlite-Probe decken die Versionsprüfung ab; ein Test mit echtem Nutzer-JWT folgt in Schritt 6).
- 30.11.2026: **Schritt 5 gebaut** (Pipeline, lokal im Worktree DD-social, nicht gepusht):
  - `pipeline/social.py` mit den Aufgaben `vorschlaege`, `reel`, `aufraeumen`, `erinnern` und `taeglich` (= Vorschläge + offene Reel-Videos + Aufräumen + Erinnerung; so läuft der tägliche Cron). Schreiben nur mit `SOCIAL_AKTIV=1`, `--dry-run` ruft weder das Modell noch schreibt es.
  - **Vorschläge:** Wochenplan aus `social_einstellungen` (Berliner Zeit, Sommerzeit über `zoneinfo`), nächste 4 Tage, nur Termine in der Zukunft; Karussell (Do) vor Reel (Fr) im selben Lauf. Magazin-Slots aus veröffentlichten Beiträgen mit der Regel aus E2/E7 (12 h Vorlauf; Woche nur Mo, Monat 1.–3.; sonst entfällt der Slot). Das Reel übernimmt Folien und Events des Karussell-Vorschlags derselben Woche, ohne eigene Auswahl. Speichern nur über `social_vorschlag_setzen`. `modus = aus` → keine Vorschläge.
  - **Kosten:** Ein vorhandener, unbearbeiteter Vorschlag mit **denselben Events** bekommt im täglichen Lauf keinen neuen Text (kein Modellaufruf). Nur eine andere Auswahl oder „Neu erzeugen“ (`--post`) schreibt neu. Abweichung vom Wortlaut „auffrischen“ in Abschnitt 7: Ohne diese Regel entstünde jeder Text bis zu viermal.
  - **Texte:** Claude Sonnet 5.5 (`claude-sonnet-5-5`, $2/$10 je 1 Mio. Tokens), strukturierte Ausgabe `caption_ig`, `caption_fb`, `warum[]`, effort `medium`, server-seitiger Ausweich bei Ablehnung wie im Magazin. Stories ohne Modell. **Links und Hashtags setzt der Code, nicht das Modell:** IG = Text + „… Link in Bio“ + feste Hashtags (`social_hashtags.py`, 3 feste + bis zu 5 aus der Liste je Kategorie); FB = Text + Links auf die Event-Seiten bzw. den Magazin-Beitrag. Die Event-Folien tragen dafür zusätzlich `url` und `ort_instagram` (der Admin behält unbekannte Felder).
  - **Prüfungen 5.3** am Modelltext: fremdes Datum (mit Jahreswechsel), Link im IG-Text, fremder Link im FB-Text, Hashtag im Text, `@`-Erwähnung nicht aus `orte.instagram` oder mehr als 3, Clickbait, erfundene Verfügbarkeit, Preis nicht in den Daten, „kostenlos“ ohne Gratis-Event, mehr als 2 Emojis, „Warum hin?“ über 80 Zeichen oder zu fremdem Event; am fertigen Text die Grenzen von Instagram (2200 Zeichen, 30 Hashtags) und Facebook. Zielängen (600 bzw. 1000 Zeichen) nur als Hinweis. Rot → ein zweiter Versuch mit den Prüfpunkten als Korrektur; danach wird trotzdem gespeichert, `pruefung.ergebnis = rot` mit `meldungen` (so liest es der Admin).
  - **Reel:** ffmpeg-Befehl nach E11 (Zoom, Überblendung 0,5 s, Titel/Schluss 3 s, Events 2,5 s), danach prüft der Job die Datei selbst mit `ffprobe` (H.264 yuv420p 1080×1920, AAC 48 kHz stereo, 3–90 s) und über die MP4-Atome (moov vor mdat, kein `elst`). Erst dann Upload nach `social/<id>/<version>/reel.mp4` und `freigegeben → bereit`; lehnt die Funktion ab, wird das Video gelöscht. Größe höchstens 45 MB (Upload-Grenze des Buckets, Meta erlaubt mehr).
  - **Aufräumen:** Dateien von Posts, die seit 30–60 Tagen beendet sind (`gepostet`, `verfallen`, `verworfen`, `fehler`), alle Versionen. **Erinnerung:** eine Sammelmail an `hallo@` über das SMTP-Postfach der Geburtstagsmail, wenn Posts der nächsten 36 Stunden noch `vorschlag` sind; der Workflow ruft `erinnern` nur im täglichen Lauf.
  - `.github/workflows/social.yml`: täglich 04:00 UTC (`taeglich`), manuell und per Anstoß (`aktion`, `post`, `slot`, `dry_run`), `if: vars.SOCIAL_AKTIV == '1'` oder manueller Probelauf, Eingaben geprüft (UUID, Slot-Liste), ffmpeg nur bei `vorschlaege`/`reel`/`taeglich`, **kein `META_*`**.
  - **Tests:** `tests/test_social.py` (44 Tests: Hashtags, Wochenplan, Sommerzeit, Magazin-Termine aus Abschnitt 12, Route, Prüfungen, doppelter Lauf, Karussell + Reel im selben Lauf, Story ohne KI, zweiter Versuch, Dry-Run, Fehler eines Slots, Log ohne Schlüssel, ffmpeg-Befehl, MP4-Atome, Reel `bereit` nur aus `freigegeben`, Aufräumen, Erinnerung, Workflow ohne Meta-Token). Der Test mit echtem ffmpeg läuft nur, wo ffmpeg installiert ist (lokal nicht; im Job prüft `video_bauen` jede Datei vor dem Upload). Python-Tests von Magazin, Vorschau und Geburtstagsmail weiter grün.
  - **Probelauf gegen die Live-Daten** (30.11.2026, `taeglich --dry-run`, Website aus dem Worktree lokal mit der Live-Datenbank, Job-Schlüssel nur lokal, danach gelöscht): ohne Fehler. Stories 1.–4.12. je 4 Events, Tipp der Woche 1.12. mit 1 Event, Wochenend-Karussell 3.12. mit **6 Events** (Ziel 8; S5 lässt nicht mehr zu). Das Reel entfällt im Probelauf, weil das Karussell dort nicht angelegt wird. Keine Erinnerung (noch keine Vorschläge), Aufräumen 0 Dateien. Die Auswahl-Route braucht je Slot 4–23 s (Bildprüfung). Nebenwirkung: Die Route schreibt die Bildmaße in `social_bildpruefung` (gewollter Zwischenspeicher).
  - **Noch nicht geprüft:** ein echter Modellaufruf (kostet; kommt mit dem ersten Lauf nach dem Deploy in Schritt 8, `modus = vorschau`) und ein echtes Video (ffmpeg nur im Job). Danach folgt Schritt 6 (Cursor-Prüfung der Umsetzung).
- 30.11.2026: **Schritt 6, Cursor-Prüfung 8** (Umsetzung Schritte 4 und 5, Prompt Anhang P, `docs/cursor-pruefung-social-8-2026-11-30.md`): „**abnahmefähig für den Deploy im Modus vorschau: ja**“, 3 mittlere und 2 geringe Befunde, alle eingearbeitet (lokal, nicht gepusht):
  - **Mittel 1 (rote Prüfung):** Die Admin-Route lehnt die Freigabe ab, solange `pruefung.ergebnis = rot` gilt und niemand bearbeitet hat (`freigabeSperre` in `lib/admin/social.ts`). Eine gespeicherte Bearbeitung (`bearbeitet_am`) hebt die Sperre auf; die Oberfläche gibt den Button dann wieder frei und zeigt „bearbeitet, Freigabe möglich“.
  - **Mittel 2 (Reel-Caption zu anderen Events):** Die Reel-Freigabe wird abgelehnt, wenn die Events des Reels (Caption) nicht mehr genau, in derselben Reihenfolge, den Events des freigegebenen Karussells entsprechen. Hinweis im Admin: „Reel neu erzeugen“. Der nächste Lauf bzw. „Neu erzeugen“ übernimmt dann die Folien des aktuellen Karussells und schreibt den Text neu. Kein neues SQL nötig.
  - **Mittel 3 (Uhrzeit und Bild bei gleichen Events):** Der Job vergleicht bei gleichen Event-IDs die Folien (`folien_aenderung`): nichts geändert → nichts schreiben; nur die Bildadresse geändert → Folien neu, Text und „Warum hin?“ bleiben (kein Modellaufruf); Titel, Datum, Uhrzeit oder Ort geändert → neuer Text. Die Vorab-Prüfung im Takt vergleicht zusätzlich die **Uhrzeit** (Feed/Karussell/Reel → `fehler`, Story → Folie fällt weg) und bei Stories das **Bild** (der Story-Schnappschuss entsteht erst im Takt). Für automatische Stories läuft die Vorab-Prüfung jetzt schon **vor dem Schnappschuss**: Ausgelassene Folien bekommen die Marke „-“ statt eines Bildes und werden nicht gepostet; ohne gültige Event-Folie wird die Story `fehler`. `eventsLaden` liest dafür `uhrzeit` und `bild_url`.
  - Nebenbei: Beim Tipp der Woche standen alle Events der Auswahl in `event_ids`, obwohl nur eins eine Folie hat. Jetzt kommen `event_ids` und die Modell-Eingabe nur aus den Event-Folien.
  - **Gering (Prüfmuster):** Uhrzeiten („20 Uhr“, „20:00“, „19.30 Uhr“) nur aus den Daten; Wochentage nur, wenn an dem Tag ein Event des Posts liegt; „Euro 25“ wird als Preis erkannt; Adressen und Daten, die im Event-Titel stehen, lösen keinen Fehlalarm mehr aus. Regeln im Prompt ergänzt (`PROMPT_VERSION` 2026-11-30.2).
  - **Gering (ffprobe):** prüft zusätzlich Profil High und 30 fps. Die geschlossene GOP lässt sich mit ffprobe nicht lesen; sie folgt aus `-flags +cgop` im Befehl (Test). Die 45-MB-Grenze bleibt bewusst unter der Bucket-Grenze (100 MB), weil die projektweite Upload-Grenze von Supabase niedriger sein kann.
  - **Tests:** Python 49 (neu: Bild/Uhrzeit bei gleichen Events, `folien_aenderung`, Uhrzeit/Wochentag/„Euro 25“, Titel ohne Fehlalarm), Website 850/850 (neu: `freigabeSperre`, Uhrzeit → `fehler`, Story mit ausgelassener Folie, Story ohne gültige Folie). TypeScript und ESLint ohne Fehler.
  - **Nächster Schritt:** Schritt 8 (Deploy im Modus `vorschau`, nur mit OK), davor Secrets/Variablen in GitHub und die Supabase-Abfrage zu `pg_cron`/`pg_net`/Vault (Schritt 0, Teil 8).
- 30.11.2026: **Schritt 8 vorbereitet** (lokal, nicht gepusht): Worktree auf den aktuellen Stand von origin rebased (ohne Konflikte), Tests danach grün. Anleitung `docs/social-schritt8-anleitung-2026-11-30.md` (A Supabase-Abfrage, B GitHub-Secrets/-Variablen mit Schlüsselerzeugung direkt in die Zwischenablage, Deploy durch Claude nur mit OK, C Vault + Takt-SQL, D Modus `vorschau` + `SOCIAL_AKTIV` + erster echter Lauf + Test von Schnappschuss und Video ohne Posten, E eine Woche Abnahme, Notaus). Takt-SQL `database/social_takt_2026-11-30.sql`: `pg_cron`-Job `social-takt` alle 5 Minuten, `net.http_post` mit dem Schlüssel aus `vault.decrypted_secrets` (nicht in der Datei), ohne Schlüssel kein Aufruf, Zeitlimit 60 s, Kontrollabfrage. „Letzter Takt“ im Cockpit bleibt offen (Abweichung 2); bis dahin zeigt die Abfrage auf `net._http_response` die letzten Takte.
- 30.11.2026: **Schritt 8 – Deploy LIVE** (`77c4121`, Fix `cda2bd2`): Teil A ergab `pg_cron` 1.6.4, `pg_net` 0.19.5, Vault 0.3.1 (alle installiert, Takt über Supabase). Teil B: alle Secrets in GitHub; die IDs liegen als Secrets, `deploy.yml` liest sie jetzt aus Variable oder Secret. Beim ersten Deploy kamen alle Social-Werte mit 0 Zeichen an: `appleboy/ssh-action` setzt die `envs` ohne `export`, `printenv` sah sie nicht. Derselbe Fehler steckte schon in der Partner-Schleife (`GYG_PARTNER_ID` kam leer an, folgenlos, weil `PARTNERLINKS_AKTIV` aus ist). Fix: Werte per Name lesen (`eval "WERT=${$NAME:-}"`). Zweiter Deploy: Token 201 Zeichen, beide IDs gesetzt, beide Schlüssel je 32 Zeichen, `GYG_PARTNER_ID` gesetzt. Live geprüft: Website und `/links` 200 (Impressum oben, noindex), Admin leitet zur Anmeldung, Takt-Route ohne bzw. mit falschem Schlüssel 404. Weiter mit Teil C (Vault + Takt-SQL) und D beim Auftraggeber.
- 30.11.2026: **Teil C erledigt:** Takt-Schlüssel im Vault, `social_takt_2026-11-30.sql` ausgeführt. `net._http_response` zeigt ab 15:00 UTC alle 5 Minuten Status 200 mit `"modus":"aus"` – der Takt aus Supabase läuft. Weiter mit Teil D (Modus `vorschau`, `SOCIAL_AKTIV = 1`, erster echter Lauf).
- 30.11.2026: **Teil D, erster echter Lauf** (nachdem `SOCIAL_AKTIV` von Secret auf Variable umgestellt war – im `if` eines Jobs sind Secrets nicht lesbar): 7 Vorschläge angelegt (4 Stories ohne KI, Tipp der Woche 0,0068 $, Wochenend-Karussell mit 6 Events 0,0159 $, Reel 0,0107 $), alle Prüfungen grün. Im Admin sehen Folien und Texte richtig aus. Befund des Auftraggebers bzw. bei der Durchsicht: Die Reel-Caption nennt 4.–6.12. „das zweite Dezemberwochenende“ (sachlich falsch, es ist das erste bzw. das zweite Adventswochenende) – solche Zählungen prüft 5.3 nicht.
- 30.11.2026: **Nach dem ersten Lauf** (lokal, Push nur mit OK): (1) **Reel-Video** scheiterte an der eigenen Prüfung („nicht H.264 yuv420p“): Die Schnappschuss-JPEGs sind „full range“, x264 schrieb das Full-Range-Flag, ffprobe meldet dann `yuvj420p`. Fix: im Filter `scale=…:out_range=tv` und `setparams=range=tv`, dazu `-color_range tv`; die Fehlermeldung nennt jetzt Codec, Pixelformat und Bereich. Der Probelauf `reel --dry-run` baut und prüft das Video jetzt (ohne Upload, ohne Statuswechsel), sodass sich ffmpeg im Job testen lässt, ohne etwas zu ändern. (2) **Zählregel** im Prompt und in 5.3: keine Zählungen von Wochen, Wochenenden oder Adventen („das zweite Dezemberwochenende“, „am 3. Advent“, „KW 49“); Daten wie „Sa 5.12. Adventsmarkt“ lösen keinen Fehlalarm aus (`PROMPT_VERSION` 2026-11-30.3). (3) **Admin:** Ein fertiges Reel zeigt das Video als Player mit Link; ein freigegebenes Reel ohne Video zeigt „Video wird gebaut“.
- 30.11.2026: **LIVE `7b59c35`** (Deploy grün). Reel-Video neu gebaut (Workflow `social.yml`, `reel --post 3b42c97a…`): ffprobe- und Atom-Prüfung bestanden, 5 MB, Upload nach `social/<id>/1/reel.mp4`, öffentlich abrufbar (`video/mp4`, 200), Reel steht auf `bereit`. Damit ist der Video-Weg im echten Job geprüft. **Wichtig vor Schritt 9:** Die Test-Freigaben (Wochenend-Karussell 3.12., Reel 4.12.) verwerfen, falls der Modus vor ihrer Postzeit auf `an` geht.

---

- 10.12.2026: **Schritt 9 vorbereitet:** Datenschutz Abschnitt 8 nach Anhang B (Anwalt ohne Bedenken 08.12.), Stand
  Dezember 2026; `sameAs` und Footer-Links hinter `SOCIAL_PROFILE_VERLINKT` (aus, `web/lib/schalter.ts`).

## Anhang A: Cursor-Prüf-Prompt (Prüfung 1, erste Fassung; für Prüfung 2 siehe Anhang F)

> Prüfe den Plan `docs/plan-social-2026-11-25.md` (automatische Posts auf Instagram und Facebook für diesdas.events) gegen den tatsächlichen Code im Repo. Ändere keinen Code und keinen Plan, liefere nur Befunde.
>
> Prüfe bitte besonders:
> 1. **Bestand (Abschnitt 1):** Stimmen die Aussagen zu `pipeline/publisher.py`, `pipeline/caption_generator.py`, `main.py` (Schritte 4/5) und `test_instagram.py`? Bricht etwas, wenn Captions und Publisher wegfallen? Prüfe vor allem `categorizer.py` (lädt `status = neu`), `web/` und `dashboard/` auf Abhängigkeiten von `status = aufbereitet/gepostet` oder `instagram_caption`.
> 2. **Auswahl (5.1):** Lassen sich `startseitenAuswahl`, `highlightsImZeitraum` und `wochenendProgramm` (`web/lib/startseite.ts`, `web/lib/ableitungen.ts`) für ein beliebiges `datum` aufrufen, ohne den Cache der Startseite zu teilen? Wo steht die Sensibel-Menge, die die Geburtstagsmail benutzt (`web/app/api/intern/geburtstag-tipps/route.ts`), und lässt sie sich hier gleich verwenden? Woher kommen die Event-IDs eines Magazin-Beitrags (`magazin_beitraege`)?
> 3. **Rendern (E5, Abschnitt 6):** Ist `next/og` (`ImageResponse`) in Next 16.4 mit unserem Setup (Cache Components, `"use cache"`, `proxy.ts`, nginx) auf dem Server lauffähig? Fehlen Schriften als Dateien? Kann `sharp` PNG → JPEG ohne neue Abhängigkeit?
> 4. **Takt (E9, E10):** Ist das Beanspruchen wirklich atomar? Lücken im Zustandsautomaten (`freigegeben → bereit → wird_gepostet → gepostet/teilweise/fehler/unklar/verfallen`)? Besonders: Reel-Container, der über mehrere Takte wartet; Absturz zwischen `media_publish` und dem Speichern; Facebook nach Instagram.
> 5. **Meta-API (Abschnitt 8, 9):** Stimmen Endpunkte, Parameter und Rechte für Instagram (Bild, Karussell bis 10, Story, Reel) und für die Facebook-Seite (Foto, mehrere Fotos über `attached_media`, `video_reels`) mit der aktuellen Meta-Dokumentation überein? Reichen die Rechte aus Abschnitt 9 Punkt 3?
> 6. **Sicherheit:** Token nur auf dem Server? Interne Routen 404 ohne Schlüssel, keine Schlüssel im Log? Admin-Routen nur mit `ist_admin()`? Ist der öffentliche Bucket `social` unbedenklich (nur freigegebene Inhalte, kein Auflisten)? Admin-Host-Trennung (`X-DDD-Bereich`, Admin-Plan 1a) für die neuen Admin-Routen?
> 7. **Bildrechte (E6):** Greift die Sperrliste für alle Wege, auf denen ein Bild in eine Folie kommt (auch beim Tauschen im Admin)? Woran erkennt der Code, aus welcher Quelle `bild_url` stammt?
> 8. **Widersprüche** zwischen den Abschnitten 3–12 und zu bestehenden Plänen (Admin-Plan 4.8, Magazin-Plan, Quellen-Ausbau-Plan 5.3 `INSTAGRAM_TAGE`).
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt + Datei:Zeile) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (freigabefähig ja/nein). Die offenen Fragen O1–O8 und die Anwaltsfragen A1–A6 sind bekannt und blockieren die technische Freigabe nicht.

---

## Anhang B: Entwurf Datenschutzerklärung (ersetzt `web/app/datenschutz/page.tsx:192–224`)

> **Instagram und Facebook (Meta)**
> Wir betreiben das Instagram-Profil @dies.das.duesseldorf (instagram.com/dies.das.duesseldorf) und die Facebook-Seite facebook.com/dies.das.duesseldorf. Betreiber der Plattformen ist die Meta Platforms Ireland Limited, Merrion Road, Dublin 4, D04 X2K5, Irland. Wenn Sie unsere Profile besuchen, verarbeitet Meta Ihre Daten nach der Meta-Datenschutzrichtlinie, u. a. Ihre IP-Adresse, Browser-Informationen und Ihr Nutzungsverhalten.
> *(Absätze zu Seiten-Insights/Art. 26 und zur Rechtsgrundlage unverändert.)*
>
> **Automatisches Veröffentlichen auf Instagram und Facebook**
> Wir veröffentlichen Beiträge auf unseren Profilen teilweise automatisiert über die Schnittstellen von Meta (Instagram Graph API, Facebook Graph API). Dabei übermitteln wir von uns gestaltete Grafiken und Texte, Bilder zu den vorgestellten Veranstaltungen sowie öffentliche Angaben zu Veranstaltungen (Titel, Datum, Ort). Personenbezogene Daten von Nutzerinnen und Nutzern unserer Website werden dabei nicht übermittelt.
> *(Angepasst an S5/S8 am 30.11.2026: keine Symbolbilder, Veranstalterbilder ohne Einzel-Zustimmung; Wortlaut prüft der Anwalt mit A1/A3.)*
>
> **Linkseite für Instagram**
> Die Seite diesdas.events/links, auf die unser Instagram-Profil verweist, ist ein Teil dieser Website. Sie setzt selbst keine zusätzlichen Cookies und nutzt kein zusätzliches Tracking; es gelten die Angaben zum Server-Log in Abschnitt <n> und die Auswahl im Cookie-Banner (Google Analytics nur nach Einwilligung).
> *(Korrigiert 30.11.2026 beim Bau: Der Cookie-Banner der Website erscheint auch auf /links. „Ohne Tracking“ gilt also nur ohne Einwilligung. Wortlaut prüft der Anwalt mit A1.)*

---

## Anhang C: Vorlage Anfrage Foto-Erlaubnis (Entwurf, prüft der Anwalt)

> Betreff: Eure Fotos auf dies.das.düsseldorf
>
> Hallo <Name>,
>
> wir sind dies.das.düsseldorf (diesdas.events), ein unabhängiger Stadtguide für Düsseldorf. Wir stellen eure Veranstaltungen auf unserer Website und ab Dezember auch auf Instagram und Facebook vor.
>
> Dürfen wir dafür die Pressefotos nutzen, die ihr auf eurer Website zu euren Veranstaltungen zeigt? Konkret: auf diesdas.events und in unseren Posts auf Instagram und Facebook, jeweils mit dem Vermerk „Foto: <euer Name oder Fotograf:in>“. Die Fotos werden nur zugeschnitten und mit Titel, Datum und Ort versehen, sonst nicht verändert.
>
> Wenn ihr einverstanden seid, bestätigt das bitte kurz per Mail. Bitte schreibt dazu, ob ihr die Rechte an den Fotos habt und ob abgebildete Personen einverstanden sind, und wie der Fotovermerk lauten soll. Widerrufen könnt ihr jederzeit mit einer Mail an hallo@diesdas.events; neue Posts nutzen eure Fotos dann nicht mehr.
>
> Viele Grüße
> <Signatur>

---

## Anhang D: Klickanleitung Meta (für Schritt 0)

Die Anleitung entsteht als eigene Datei `docs/meta-einrichtung-anleitung.md` direkt nach der Freigabe, mit Screenshots der aktuellen Oberflächen (Meta ändert die Menüs häufig). Inhalt wie Abschnitt 9, Punkte 1–8, je Punkt: wo klicken, was eintragen, woran man erkennt, dass es geklappt hat.

---

## Anhang E: Einarbeitung Cursor-Prüfung 1 (25.11.2026)

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 1 Eindeutigkeits-Index mit `AT TIME ZONE` nicht anlegbar | kritisch | Abschnitt 7: Spalte `tag date`, `UNIQUE (slot, tag)`, `ON CONFLICT` mit Schutz bearbeiteter Posts; Tests 12 |
| 2 Zustandsautomat: Reel ohne Freigabe, `teilweise`, 15-Minuten-Regel bei Reels, Auswahl nur nach Uhrzeit | kritisch | E10 neu (Übergänge, `container_wartet`, Fortschritt je Kanal/Folie, `unklar` nur bei abgebrochenem Aufruf oder Veröffentlichen ohne Antwort), E7 (Reel-Freigabe), Abschnitt 7 (Status, Funktionen), Abschnitt 8 (Ablauf der Takt-Route), Tests 12 |
| 3 Auswahlfunktionen ohne Stichtag, Cache der Startseite | mittel | 5.1: `magazinPoolLaden(stichtag, bis)` mit `heute` = Stichtag je Slot; Tabelle mit Stichtag; Tests 12 |
| 4 Bildherkunft nur über URL, Ortsbild-Lizenz in `bilder.csv`, Google-Fotos | mittel | E6 (Host der `bild_url`, Sperrliste wie `_VERBOTEN`, Erlaubnis je Host, Lizenzliste aus `bilder.csv`, Google nie, dieselbe Prüfung überall), Abschnitt 6, 7 (`hosts`), Tests 12 |
| 5 Seiten-Token für Instagram, `ads_read`, Facebook-Reel über `rupload`, Karussell-Format, Reel-Cover, Limits 613/80001 | mittel | E13, E5, E11, Abschnitt 8 (`meta.ts`), Abschnitt 9 Punkte 3 und 6 |
| 6 Reel und Karussell zeitlich | mittel | E2 (beide im selben Lauf, 4 Tage Vorlauf), E7 (Reel-Freigabe nach Karussell, ohne Zwei-Tage-Regel), Admin in Abschnitt 8 |
| 7 Schritt 1 bricht Tests | mittel | Abschnitt 1 (Tabelle), Abschnitt 8 (Aufräumen), Tests 12 |
| 8 Kategorisierer: NULL statt leerer Text, `fehler` vom Caption-Generator | gering | Abschnitt 1 (Tabelle) |
| 9 `sameAs` ist ein Kommentar | gering | Abschnitt 1 (Tabelle) |
| 10 `schluesselOk()` ohne Argument = Magazin-Schlüssel; `META_TOKEN` nur über `deploy.yml` | gering | 5.1, Abschnitt 8 (Takt-Route), E13, Tests 12 |
| 11 Story: Tipp + 4 Picks, eine Veröffentlichung je Folie | gering | Abschnitt 4 (Story: Tipp + 3 Picks, Abbruchregel), 5.1, Tests 12 |
| 12 `INSTAGRAM_TAGE` / Admin-Plan 4.8 | gering | kein Widerspruch; `INSTAGRAM_TAGE` fällt mit Schritt 1 weg, `social_posts` löst `instagram_posts` ab, den Button „für Instagram vormerken“ gibt es im Code nicht (entfällt) |

---

## Anhang F: Cursor-Prüf-Prompt (Prüfung 2, zweite Fassung)

> Prüfe die **zweite Fassung** des Plans `docs/plan-social-2026-11-25.md` (automatische Posts auf Instagram und Facebook für diesdas.events) erneut gegen den Code im Repo. Ändere keinen Code und keinen Plan, liefere nur Befunde.
>
> Deine Prüfung 1 hatte 12 Befunde (2 kritisch, 5 mittel, 5 gering). Anhang E nennt, wo jeder eingearbeitet ist.
>
> Prüfe bitte:
> 1. Sind alle 12 Befunde gelöst (Anhang E)? Besonders Befund 2.
> 2. **Zustandsautomat (E10, Abschnitt 7 und 8):** Gibt es noch einen Weg, auf dem ein Post ohne Freigabe online geht oder ein Kanal oder eine Story-Folie zweimal veröffentlicht wird? Spiele durch:
>    - zwei gleichzeitige Takte
>    - Absturz zwischen `media_publish` und dem Speichern
>    - Reel mit `IN_PROGRESS` über 4 Takte
>    - `teilweise` → „erneut posten“
>    - Bearbeitung nach der Freigabe, während der Job das Reel-Video baut
>    - Story-Abbruch nach Folie 3
>    - die 6-Stunden-Frist bei `container_wartet`
> 3. **`UNIQUE (slot, tag)` mit `ON CONFLICT`:** Lässt sich die Regel „nur überschreiben, wenn `vorschlag` und `bearbeitet_am IS NULL`“ mit supabase-py (`upsert`) umsetzen, oder braucht es eine SQL-Funktion?
> 4. **Auswahl (5.1):** Liefert `startseitenAuswahl(magazinPoolLaden(morgen, …), [], undefined)` den Tipp und die Picks, die die Startseite morgen zeigen würde? Gibt es Teile, die mit `jetzt` statt `pool.heute` rechnen (Stufen, „Neu“, Fokustag)? Passt `wochenendProgramm` mit `heute` = Donnerstag?
> 5. **Bildquellen (E6):** Erfasst die Host-Prüfung alle Wege, auf denen ein Bild in eine Folie kommt? Kann ein Bild-Proxy-Pfad (`/bild/event/<id>`) oder ein lokales Bild (`lokalesBild`) die Prüfung umgehen? Gibt es Ortsbilder ohne Zeile in `bilder.csv`?
> 6. **Meta (Abschnitt 8, 9):** Stimmen jetzt Seiten-Token für Instagram, `ads_read`, der Facebook-Reel in drei Schritten (`rupload`) und die Fehlercodes mit der aktuellen Doku?
> 7. **Widersprüche** zwischen E2/E7/E10/E11, Abschnitt 4, 7, 8, 12 und den Anhängen.
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt + Datei:Zeile) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (freigabefähig ja/nein). O1–O8 und A1–A6 sind bekannt und blockieren die technische Freigabe nicht. Speichere das Ergebnis als `docs/cursor-pruefung-social-plan-2-2026-11-25.md`.

---

## Anhang G: Einarbeitung Cursor-Prüfung 2 (26.11.2026)

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 1 `ON CONFLICT … WHERE` geht nicht mit supabase-py `upsert` | mittel | Abschnitt 7: SQL-Funktion `social_vorschlag_setzen`, Rückgabe `angelegt/aufgefrischt/unveraendert`, kein `upsert`; Tests 12 (Pipeline, SQL) |
| 2 Rücksetzen auf `vorschlag` ohne erlaubte Alt-Status | mittel | E7 (nur aus `freigegeben`/`bereit`, sonst gesperrt), Abschnitt 7 (`social_bearbeiten`), Tests 12 |
| 3 Änderung am Karussell lässt das Reel stehen | mittel | E7 (Kopplung Karussell → Reel, `video_url` leeren, Neu-Freigabe kopiert neu), Abschnitt 7 (`social_bearbeiten` in einer Transaktion), Tests 12 |
| 4 Pfade ohne Host, `/bild/event/`, `koe-on-ice.webp` | mittel | E6 (Positivliste für Pfade, `/bild/event/` nie, `original`/`host` in der Folie, `bildZulaessig`), Abschnitt 6, Abschnitt 7 (`folien.bild`), Tests 12 |
| 5 `container_seit` einmal setzen, Reihenfolge der Fristen | gering | E10 (Ausnahme bei der Frist), Abschnitt 8 (Takt-Route Punkt 2 a–c), Tests 12 |
| 6 `upload_url` aus der Antwort von `start` | gering | Abschnitt 8 (`meta.ts`), Tests 12 |
| 7 `reel --post` ohne Statusbedingung | gering | Abschnitt 8 (Pipeline: `social_status_setzen(id, ['freigegeben'], 'bereit', …)`, sonst Video löschen) |

Bewusst verbleibender Rest (laut Prüfung 2): Der Button „erneut posten“ nach `unklar` kann doppelt posten, wenn die Media-ID nach einem Absturz nicht gespeichert wurde. Deshalb steht vor dem Button der Blick in die App (E10).

---

## Anhang H: Cursor-Prüf-Prompt (Prüfung 3, vollständige kritische Prüfung der dritten Fassung)

> Prüfe die **dritte Fassung** des Plans `docs/plan-social-2026-11-25.md` (automatische Posts auf Instagram @dies.das.duesseldorf und auf der Facebook-Seite facebook.com/dies.das.duesseldorf) **vollständig und kritisch** gegen den Code im Repo und gegen die aktuelle Meta-Dokumentation. Ändere keinen Code und keinen Plan, liefere nur Befunde.
>
> Das ist **keine Nachprüfung** der Befunde aus den Prüfungen 1 und 2 (Anhänge E und G). Lies den Plan so, als würdest du ihn zum ersten Mal sehen und morgen danach bauen müssen. Suche aktiv nach Fehlern, Lücken, Widersprüchen und Annahmen, die nicht stimmen. Ein „passt“ ohne Beleg aus dem Code oder der Doku zählt nicht. Wenn du etwas nicht prüfen kannst, sag das ausdrücklich.
>
> **A. Stimmt der Plan mit dem Code?**
> 1. Jede Datei-, Zeilen- und Funktionsangabe im Plan: Gibt es sie, und tut sie, was der Plan behauptet? Das gilt besonders für `magazinPoolLaden`, `startseitenAuswahl`, `highlightsImZeitraum`, `wochenendProgramm`, `startPlaetze`, `sensibelMenge`, `schluesselOk`, `lokalesBild`, `bild-proxy.ts`, `job-anstoss.ts`, `lib/admin/github.ts`, `magazin-pruefung.ts`, `_VERBOTEN`, `bilder.csv` und `deploy.yml`.
> 2. Schritt 1 (Altbestand entfernen): Bricht danach irgendetwas, das der Plan nicht nennt? Durchsuche das ganze Repo (Python, `web/`, Workflows, Doku, `agents/`).
> 3. Passen die neuen Tabellen und Funktionen zu den Konventionen der vorhandenen SQL-Dateien: RLS, `ist_admin()`, `service_role`, `security definer` mit `search_path`, Kontrollabfrage, Admin-Protokoll?
>
> **B. Zustandsautomat und Nebenläufigkeit (E7, E10, Abschnitt 7 und 8)**
> 4. Zeichne alle Status und Übergänge auf und prüfe jeden Übergang: Wer setzt ihn, mit welcher Bedingung, über welche Funktion? Gibt es Status ohne Ausgang, Übergänge ohne Funktion oder doppelte Wege?
> 5. Spiele zusätzlich durch:
>    - Admin klickt „Jetzt posten“, während der Takt läuft.
>    - Zwei Admin-Tabs geben gleichzeitig frei bzw. bearbeiten gleichzeitig.
>    - Der Job läuft doppelt (manuell und geplant) für denselben Slot.
>    - Freigabe 1 Minute vor `geplant_fuer`.
>    - Der Schnappschuss schlägt bei der Freigabe halb fehl (3 von 9 Bildern hochgeladen).
>    - Ein Event wird nach dem Schnappschuss im Admin geändert (Titel, Bild).
>    - Die Sommerzeit wechselt zwischen Vorschlag und Postzeit.
>    - `modus` wird von `an` auf `aus` gestellt, während ein Post `container_wartet` ist.
>    - Der Token läuft ab, während ein Post `teilweise` ist.
> 6. Ist der verbleibende Rest „erneut posten nach `unklar`“ wirklich der einzige Weg zu einem Doppelpost?
>
> **C. Meta (Abschnitt 8 und 9) gegen die aktuelle Doku**
> 7. Endpunkte, Parameter, Grenzen und Fehlercodes für Instagram (Bild, Karussell, Story, Reel inklusive `cover_url`, `share_to_feed`, Videoformat, Länge, Seitenverhältnis, Dateigröße) und für die Facebook-Seite (Foto, mehrere Fotos über `attached_media`, Reel in drei Schritten). Belege jede Abweichung mit dem Link zur Doku.
> 8. Rechte, Systembenutzer, Seiten-Token, Standardzugriff ohne App-Review, Entwicklungs- oder Live-Modus, Unternehmensverifizierung: Ist Schritt 0 so durchführbar? Was fehlt in der Anleitung?
> 9. Kann Meta Bilder und Videos aus einem öffentlichen Supabase-Storage-Bucket abrufen (Content-Type, Weiterleitungen, Cache, Größe)? Ist JPEG aus `sharp` mit sRGB ausreichend?
> 10. Gibt es Meta-Regeln (Plattformrichtlinien, Automatisierung, Hashtags, Erwähnungen, KI-Kennzeichnung über die API), gegen die der Wochenplan oder die Captions verstoßen könnten?
>
> **D. Auswahl, Texte, Bilder**
> 11. Liefert die Auswahl an jedem Wochentag brauchbare Events? Prüfe das auch für schwache Tage (Montag, Feiertage, Januar). Was passiert, wenn ein Slot 0, 1 oder 2 Events hat?
> 12. Abhängigkeit vom Magazin: Die Wochenvorschau kam schon einmal erst Freitag 23:58. Wann muss der Beitrag veröffentlicht sein, damit der Sonntags-Slot 2 Tage Vorlauf hat? Dasselbe für die Monats-Tipps (Beitrag am 28., Post am 1.).
> 13. Caption-Prüfungen (5.3): Was rutscht durch? Zum Beispiel falsche Uhrzeiten, erfundene Künstler:innen, Preise, „ausverkauft“, Partnerlinks, fremde Texte im Wortlaut (Rausgegangen-Beschreibungen), `@handles` aus `orte.instagram`, die nicht mehr existieren.
> 14. Bildrechte (E6, Abschnitt 6): Gibt es noch einen Weg, auf dem ein fremdes Bild ohne Erlaubnis in eine Folie oder ein Reel kommt? Dazu gehören Weiterleitungen, Hosts mit `www`/CDN-Subdomains, Bilder in `beschreibung`, `orte.extras`, Magazin-Bilder und Symbolbilder, die aus fremden Fotos abgeleitet sind.
> 15. Satori (`next/og`) in Next 16.4: Was kann es nicht (CSS, Schriften, WebP-Bilder als Eingabe, Bildgrößen)? Reicht der Speicher auf dem Server, ohne die Website zu gefährden (Ausfall 23.11., `lib/bremse.ts`)?
>
> **E. Betrieb, Sicherheit, Recht**
> 16. Interne Routen (`/api/intern/social-*`): Sind sie auf diesdas.events öffentlich erreichbar? Reicht der Schlüssel? Spielen `proxy.ts`, nginx und die Bremse mit? Woher bekommt `pg_net` den Schlüssel, und ist der Vault-Weg im Supabase-Projekt verfügbar?
> 17. Welche Secrets und Variablen kommen wohin (GitHub, `web/.env.local`, Supabase-Vault)? Gibt es irgendwo einen Weg, auf dem `META_TOKEN` ins Log, in den Browser oder in den GitHub-Job gerät?
> 18. Notaus und Rückweg: Wie schnell ist alles gestoppt? Was bleibt online, und wie werden falsche Posts entfernt?
> 19. Kosten: Claude-Aufrufe je Woche, Storage, GitHub-Minuten (ffmpeg). Ist die Schätzung realistisch?
> 20. Datenschutz, Impressum, Kennzeichnung (Abschnitt 10, Anhänge B und C): Widersprüche zur bestehenden `web/app/datenschutz/page.tsx`, zu `web/app/impressum/page.tsx` und zu den Partnerlink-Regeln (P2)? Fehlt etwas Rechtliches, das in A1–A6 nicht vorkommt?
>
> **F. Plan als Ganzes**
> 21. Widersprüche zwischen allen Abschnitten und Anhängen, auch zu `CLAUDE.md` und zu den Plänen Admin-Dashboard, Redaktion und Quellen-Ausbau.
> 22. Reihenfolge der Schritte 0–9: Was blockiert was? Kann etwas live gehen, bevor seine Voraussetzung da ist (SQL, Secrets, `pg_cron`, Anwalt)?
> 23. Testlücken in Abschnitt 12: Welche Fehler aus A bis E würden die Tests nicht finden?
> 24. Ist der Plan für den ersten Livegang zu groß? Welche Teile könnte man in eine zweite Stufe schieben, ohne die Entscheidungen S1–S4 zu verletzen? Nenne konkret, was wegfällt und was dadurch einfacher wird.
>
> **Ausgabe:** je Befund Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt + Datei:Zeile bzw. Doku-Link) · Befund · Vorschlag. Nach Schweregrad sortiert. Danach eine kurze Liste „geprüft und in Ordnung“ mit Beleg und eine Liste „nicht prüfbar“. Am Ende das Gesamturteil (freigabefähig ja/nein) mit Begründung.
>
> O2–O8 und A1–A6 sind bekannt und blockieren die technische Freigabe nicht. Melde aber, wenn eine davon eine Bauentscheidung verändert.
>
> Speichere das Ergebnis als `docs/cursor-pruefung-social-plan-3-2026-11-26.md`.

---

## Anhang I: Einarbeitung Cursor-Prüfung 3 (26.11.2026)

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 1 Reel-Datei: moov vorn, 4:2:0, geschlossene GOP, AAC | mittel | E11 (ffmpeg-Parameter, `ffprobe`-Test), Abschnitt 9 Punkt 6 (`--test-reel` als Container ohne Veröffentlichen), Schritt 0, Tests 12 |
| 2 Magazin-Slots entstehen zum Termin nie (Fr-Entwurf, So-Veröffentlichung, Februar) | mittel | E2 („Deine Woche“ **Mo** 18:00, Monats-Tipps 1.–3.), E7 (Anlage bei Veröffentlichung per Anstoß, 12 h Vorlauf, letzter Termin), Abschnitt 4, Tests 12 |
| 3 Weiterleitung umgeht die Positivliste | mittel | Abschnitt 6 (Host-Prüfung bei jedem Sprung über Parameter `hostErlaubt`, Hosts exakt), Tests 12 |
| 4 Schnappschuss ohne Abschluss, Erlaubnis beim Posten nicht neu gelesen | mittel | E10 (alles oder nichts, Version löschen; Erlaubnis vor dem ersten Kanal neu lesen → `fehler`; geänderter Titel nur als Hinweis), Tests 12 |
| 5 „Jetzt posten“ ohne Übergang | mittel | E10 (`admin_social_jetzt`: nur `bereit`, nur `geplant_fuer = now()`, kein Meta-Aufruf aus der Admin-Route), Abschnitt 8 (Admin), Tests 12 |
| 6 Admin-Protokoll: `admin_id NOT NULL`, `auth.uid()` leer unter `service_role` | mittel | Abschnitt 7 (Admin-Aktionen als `admin_social_*` für `authenticated` mit `admin_pflicht()`; Job und Takt schreiben in `social_posts.verlauf`), Tests 12 |
| 7 Leere Slots ohne Regel | gering | E7 (Mindestzahl je Format, „entfällt“ im Admin), Tests 12 |
| 8 `beschreibung_kurz` nicht hergeleitet | gering | 5.1 (erste 400 Zeichen von `events.beschreibung`). **Abweichung von der Prüfung:** `beschreibung` ist kein Quellentext, sondern laut `pipeline/beschreibung_quellen.py:1–12` schon von Haiku in eigenen Worten neu geschrieben, mit Verwerfen längerer wörtlicher Übernahmen. Deshalb darf sie ins Modell; die Prüfung 5.3 und die Freigabe bleiben der Auffang. |
| 9 Agenten-Anleitungen in Schritt 1 | gering | Abschnitt 8 (Aufräumen: `agents/developer`, `agents/orchestrator`, `agents/qa`) |
| 10 Zeilenangabe `startPlaetze` | gering | Abschnitt 4 (`ableitungen.ts:756–804`), Kopf Abschnitt 1 |
| 11 Keine Kosten | gering | Abschnitt 12 „Mengen und Kosten“ (Mengen statt Euro) |
| 12 Livegang vor den Anwaltsantworten | gering | Schritte 8 und 9 (Datenschutztext erst nach A1, `modus = an` erst nach A1–A4, Veranstalterfotos erst nach A3) |
| 13 `aus`/`vorschau` überspringen das Aufräumen, 190 lässt `wird_gepostet` liegen | gering | E9 (Aufräumen läuft auch bei `aus`/`vorschau`, sonst nichts), E10 (190 setzt den Post zurück, bevor umgeschaltet wird), Abschnitt 8 (Takt Punkt 1), Tests 12 |
| Doppelpost nach einer Fehlerantwort, obwohl der Post online ist (Abschnitt „Was die Fragen sonst ergeben haben“) | – | E10 (Abgleich mit den letzten Medien vor jedem neuen Versuch, sonst `unklar`), Tests 12 |
| Satori/WebP, Speicher; Takt-Schlüssel in `pg_net` | – | Abschnitt 6 (PNG-Umwandlung vorab, Warteschlange mit höchstens 2), E9 und Schritt 0 (Schlüssel nur im Kopf; prüfen, ob `pg_net` Köpfe speichert, sonst Wechsel oder `crontab`) |

Nicht prüfbar laut Cursor, und deshalb jetzt Teil von Schritt 0: Meta-Abruf einer Supabase-URL (Test-Container), `pg_cron`/`pg_net`/Vault im Projekt. Der Speicher des Servers wird nach dem Deploy im Vorschau-Modus beobachtet (Schritt 8).

---

## Anhang J: Cursor-Prüf-Prompt (Prüfung 4, Nachprüfung der vierten Fassung)

> Prüfe die **vierte Fassung** des Plans `docs/plan-social-2026-11-25.md` gegen den Code im Repo und gegen die aktuelle Meta-Doku. Ändere keinen Code und keinen Plan, liefere nur Befunde.
>
> Deine Prüfung 3 (`docs/cursor-pruefung-social-plan-3-2026-11-26.md`) urteilte „nicht freigabefähig“: 6 mittlere und 7 geringe Befunde. Anhang I nennt, wo jeder eingearbeitet ist. Bei Befund 8 weiche ich ab und begründe es dort.
>
> Prüfe bitte:
> 1. Sind alle 13 Befunde und die zwei Zusatzpunkte (Doppelpost nach einer Fehlerantwort; Satori/`pg_net`) gelöst? Ist meine Begründung zu Befund 8 richtig? Prüfe dafür `pipeline/beschreibung_quellen.py`, `pipeline/categorizer.py` und alle Scraper, die `beschreibung` direkt aus der Quelle schreiben.
> 2. **Neue Teile auf Fehler prüfen:**
>    - Magazin-Anstoß aus `admin_magazin_veroeffentlichen`: Wo sitzt er in `web/app/api/admin/magazin/[id]/route.ts`, und passt er zu `lib/job-anstoss.ts` (Sperrzeit, `WORKFLOWS`)?
>    - Termine 12 h / Mo 06:00 / der 3. um 06:00, besonders um die Zeitumstellung.
>    - Abgleich nach einer Fehlerantwort: Stimmen die Felder in der Doku? Liefern `/{ig-id}/stories` und `/{page-id}/posts` mit dem Seiten-Token, was der Abgleich braucht?
>    - Parameter `hostErlaubt` in `bildHolen`/`vonQuelleHolen`, ohne das Verhalten der Website zu ändern.
>    - `admin_social_*` für `authenticated` mit `admin_pflicht()` neben den `service_role`-Funktionen: Gibt es zwei Wege für denselben Übergang, die auseinanderlaufen können? Ist `admin_social_freigeben` mit `erwartet_bearbeitet_am` sicher gegen eine gleichzeitige Bearbeitung?
>    - Die ffmpeg-Parameter in E11 gegen die Reel-Vorgabe.
>    - `--test-reel` als Container ohne Veröffentlichen: Geht das so, und verfällt der Container?
> 3. **Widersprüche** zwischen E2, E7, E9, E10, Abschnitt 4, 5.1, 6, 7, 8, 9, 11, 12 und den Anhängen nach diesen Änderungen.
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt + Datei:Zeile bzw. Doku-Link) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (freigabefähig ja/nein). O2–O8 und A1–A6 blockieren die technische Freigabe nicht. Speichere das Ergebnis als `docs/cursor-pruefung-social-plan-4-2026-11-26.md`.

---

## Anhang K: Einarbeitung Cursor-Prüfung 4 (26.11.2026)

| Befund | Schwere | Eingearbeitet in |
|---|---|---|
| 1 Begründung zu Befund 8 falsch: Scraper schreiben Quellentext in `beschreibung` | mittel | **Cursor hat recht, meine Abweichung in Anhang I ist zurückgenommen.** 5.1: `beschreibung_kurz` nur bei gesetztem `beschreibung_quelle` oder `beschreibung` in `redaktion_felder`, sonst leer. 5.2 angepasst. Tests 12 |
| 2 Abgleich sieht Facebook-Reels nicht; Stories über die Anzahl unsicher | mittel | E10: Abgleich je Format; Facebook-Reel über `GET /{page-id}/video_reels` (zuerst gespeicherte `fb_video_id`, sonst `description`); Story ohne Abgleich → `unklar`. Tests 12 |
| 3 `bildHolen` liefert Cache-Treffer vor der Host-Prüfung | mittel | Abschnitt 6: eigene Funktion `bildHolenGeprueft` ohne Cache-Lesen, ohne `laufend`, ohne Cache-Schreiben; Host-Prüfung an Start und jedem Sprung; `bildHolen` unverändert. Tests 12 |
| 4 Magazin-Anstoß nicht in der SQL-Funktion; `WORKFLOWS`, Eingabe `slot`; „Tag danach“-Kante | gering | E7 (Anstoß in `web/app/api/admin/magazin/[id]/route.ts` nach `:86`, nur `veroeffentlichen` und die zwei Rubriken), Abschnitt 8 (`social` in `WORKFLOWS`, Eingabe `slot`; der tägliche Lauf baut auch verpasste Reel-Videos), E2 (Postzeit = erster Tag ab dem 1. mit ≥ 12 h Abstand, spätestens 3. um 18:00, mit Beispielen). Tests 12 |
| 5 `erwartet_bearbeitet_am` ohne Bedingung; zwei Bearbeitungsfunktionen; Upload-Client | gering | Abschnitt 7: `WHERE … bearbeitet_am IS NOT DISTINCT FROM p_erwartet_bearbeitet_am` in Freigabe und Bearbeitung; `social_bearbeiten` (service_role) gestrichen, nur `admin_social_bearbeiten`; E10: Upload mit Dienst-Client, Status nur über `admin_social_freigeben` mit `nutzerClient`. Tests 12 |
| 6 Edit-List nicht verhindert | gering | E11: `-use_editlist 0`; Test liest die MP4-Atome (kein `elst`, moov vor mdat). Tests 12 |

Bestätigt laut Prüfung 4: `--test-reel` ohne Veröffentlichen verfällt nach 24 h, die Uhrzeiten vertragen die Zeitumstellung, und die zehn übrigen Befunde aus Prüfung 3 sind gelöst.

---

## Anhang L: Cursor-Prüf-Prompt (Prüfung 5, Nachprüfung der fünften Fassung)

> Prüfe die **fünfte Fassung** des Plans `docs/plan-social-2026-11-25.md` gegen den Code im Repo und gegen die aktuelle Meta-Doku. Ändere keinen Code und keinen Plan, liefere nur Befunde.
>
> Deine Prüfung 4 (`docs/cursor-pruefung-social-plan-4-2026-11-26.md`) hatte 3 mittlere und 3 geringe Befunde. Anhang K nennt, wo jeder eingearbeitet ist. Befund 1 habe ich übernommen, meine Abweichung aus Anhang I ist zurückgenommen.
>
> Prüfe bitte:
> 1. Sind alle 6 Befunde gelöst? Insbesondere:
>    - `beschreibung_kurz`: Reicht `beschreibung_quelle IS NOT NULL` oder `beschreibung` in `redaktion_felder` als Nachweis für eigene Worte? Gibt es Wege, auf denen `beschreibung_quelle` gesetzt ist, der Text aber nicht von Haiku stammt? Prüfe `pipeline/beschreibung_quellen.py` und die Stellen, die `beschreibung_quelle` schreiben.
>    - Facebook-Reel-Abgleich über `GET /{page-id}/video_reels`: Stimmen Felder und Token laut Doku? Steht ein gerade veröffentlichtes Reel sofort in der Liste?
>    - `bildHolenGeprueft`: Lässt sich die Funktion in `web/lib/bild-proxy.ts` neben `bildHolen` so bauen, dass sie `vonQuelleHolen` und `bildVerkleinern` nutzt, die Host-Prüfung an jedem Sprung hat und keinen Cache und kein `laufend` berührt?
>    - `admin_social_freigeben` und `admin_social_bearbeiten` mit `IS NOT DISTINCT FROM`: Ist das gegen zwei Tabs sicher? Was passiert beim allerersten Freigeben, wenn `bearbeitet_am` noch `NULL` ist?
>    - `-use_editlist 0` mit `-movflags +faststart` und AAC: Entsteht wirklich kein `elst`? Gibt es Nebenwirkungen (Ton-Versatz)?
>    - Magazin-Anstoß in `route.ts`, `WORKFLOWS`, Eingabe `slot`, Beispiele zur Postzeit der Monats-Tipps.
> 2. Widersprüche, die durch diese Änderungen neu entstanden sind (E2, E7, E10, E11, Abschnitt 5, 6, 7, 8, 12, Anhänge).
> 3. Wenn du sonst etwas Neues findest, das einen Bau falsch machen würde, melde es auch.
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt + Datei:Zeile bzw. Doku-Link) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (freigabefähig ja/nein). O2–O8 und A1–A6 blockieren die technische Freigabe nicht. Speichere das Ergebnis als `docs/cursor-pruefung-social-plan-5-2026-11-26.md`.

---

## Anhang M: Cursor-Prüfung 5 (26.11.2026)

Ergebnis in `docs/cursor-pruefung-social-plan-5-2026-11-26.md`: **freigabefähig: ja.** Alle 6 Befunde aus Prüfung 4 sind gelöst. `beschreibung_quelle` setzt nur der geprüfte Haiku-Weg, `IS NOT DISTINCT FROM` deckt auch die erste Freigabe mit `bearbeitet_am IS NULL` ab, und `-use_editlist 0` ist der richtige Schalter.

| Rest | Schwere | Eingearbeitet in |
|---|---|---|
| Ein gerade veröffentlichtes Facebook-Reel steht nicht garantiert sofort in `video_reels` | gering | E10: nach einer Fehlerantwort auf `finish` nie ein zweites `finish`; nicht gefunden → `unklar`. Tests 12 |
| `vonQuelleHolen` braucht einen optionalen Host-Parameter | Hinweis | Abschnitt 6 |

---

## Anhang N: Cursor-Prüf-Prompt (Prüfung 6: SQL aus Schritt 3 und Regeln S5–S9, vor Schritt 4)

> Prüfe zwei Dinge gegen den Code im Repo, ohne Code oder Plan zu ändern. Liefere nur Befunde.
>
> **A. `database/social_2026-11-30.sql`** (im Supabase-SQL-Editor ausgeführt, Kontrolle 26 × ok) gegen den Plan `docs/plan-social-2026-11-25.md` (E7, E10, Abschnitt 7) und die Konventionen der vorhandenen SQL-Dateien (`database/admin_magazin_2026-11-23.sql`, `database/admin_grundlagen_2026-11-23.sql`, `database/auth_rollen.sql`):
> 1. Bildet das SQL den Zustandsautomaten aus E10 vollständig und richtig ab? Prüfe insbesondere:
>    - `social_vorschlag_setzen`: `ON CONFLICT … WHERE`; `xmax = 0` als Unterscheidung zwischen „angelegt“ und „aufgefrischt“
>    - `social_status_setzen`: Liste der zulässigen Felder, Verlauf
>    - `social_faellige` und `social_beanspruchen`: gleiche Bedingung
>    - `social_aufraeumen`: Reihenfolge a–c, Ausnahme `container_wartet`
>    - `admin_social_freigeben`: Alles-oder-nichts nach Anzahl der Folien, `IS DISTINCT FROM`, Reel nur nach freigegebenem Karussell
>    - `admin_social_bearbeiten` und `admin_social_verwerfen`: gesperrte Status, Kopplung Karussell → Reel über `tag + 1`
> 2. **Rechte und Sicherheit:**
>    - `SECURITY DEFINER` mit festem `search_path`
>    - `EXECUTE` nur für `service_role` bzw. `authenticated`, nie für `anon`
>    - RLS und Lese-Policy über `ist_admin()`
>    - Kann ein angemeldeter Nicht-Admin irgendetwas lesen oder schreiben?
>    - Bucket `social`: öffentlich und ohne Policies. Ist Auflisten oder Hochladen für `anon` ausgeschlossen?
> 3. Fehlt etwas, das Schritt 4 laut Plan braucht? Zum Beispiel eine Lesefunktion, eine Funktion für den Takt zum Zurücksetzen bei Fehler 190, für den Abgleich oder für `social_bildpruefung`. Wäre ein späteres `ALTER` nötig?
> 4. Die feste Sperrliste in `social_host_fest_gesperrt`: Deckt der reguläre Ausdruck genau die Liste aus E6/S9 ab, ohne Fehltreffer? Gesperrt sein müssen zum Beispiel `ra.co` und `images.ra.co`; frei bleiben müssen `www.eventim.de`, `mein.toubiz.de`, `cdn.bookingkit.de` und auch Hosts, die nur zufällig „ra.co“ enthalten.
>
> **B. Neue Entscheidungen S5–S9** im Plan (Abschnitt 2, eingearbeitet in E6, 5.1, Abschnitte 6 und 7, Tests 12, A3/A4, O8/O9):
> 5. Widersprechen sich Stellen im Plan nach diesen Änderungen? Gemeint sind besonders Reste der alten Regeln (Symbolbilder, `bild_erlaubnisse`, Erlaubnis je Host, „ohne Foto“) in E6, E7, E10, E11, Abschnitt 4, 6, 8, 12 und in den Anhängen B/C.
> 6. S5, Mindestgröße 800 × 800:
>    - Geht das so mit `bildHolenGeprueft` (`web/lib/bild-proxy.ts`), also Maße vor dem Verkleinern?
>    - Was passiert mit eigenen Pfaden unter `/ort-bilder/…`?
>    - Ist die Begrenzung auf 40 Kandidaten je Slot sinnvoll angesichts der Bremse und des Speichers auf dem Server?
> 7. S8, Rausgegangen am Bild-Host: Welche Hosts nutzt Rausgegangen in `events.bild_url` tatsächlich (siehe `scraper/tier1/rausgegangen.py` und `pipeline/deduplication.py`)? Erfasst der Ausdruck alle?
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Datei:Zeile bzw. Plan-Abschnitt) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (Schritt 4 kann beginnen: ja/nein). Speichere das Ergebnis als `docs/cursor-pruefung-social-6-2026-11-30.md`.

---

## Anhang O: Cursor-Prüf-Prompt (Prüfung 7: Umsetzung Schritt 4, Zwischenstand)

> Prüfe die **Umsetzung von Schritt 4** (Website-Teil) des Plans `docs/plan-social-2026-11-25.md` gegen den Plan, gegen `database/social_2026-11-30.sql` und `database/social_2026-11-30_2.sql` (beide ausgeführt) und gegen die aktuelle Meta-Doku. Ändere keinen Code, liefere nur Befunde. Die Prüfhistorie im Plan (Eintrag „Schritt 4 gebaut“) nennt die Dateien und zwei bewusste Abweichungen.
>
> Neu oder geändert sind: `web/lib/social/*`, `web/lib/bild-proxy.ts` (`bildHolenGeprueft`, `bildMasse`, Parameter `hostErlaubt`), `web/app/api/intern/social-auswahl`, `web/app/api/intern/social-takt`, `web/app/api/admin/social` (+ `[id]/folie/[n]`), `web/app/admin/social`, `web/lib/admin/social.ts`, `web/lib/admin/cockpit.ts`, `web/app/links`, `web/app/admin/rahmen.tsx`, `web/lib/admin/github.ts`, `web/app/api/admin/magazin/[id]/route.ts`, `.github/workflows/deploy.yml`, `web/scripts/social-ortsbild-lizenzen.mjs` und die Tests `web/tests/social-*.test.ts`.
>
> Prüfe bitte besonders:
> 1. **Zustandsautomat (E10)** in `lib/social/takt.ts` und `takt-db.ts` gegen die SQL-Funktionen:
>    - Stimmen Namen und Parameter der RPC-Aufrufe (`social_status_setzen`, `social_beanspruchen`, `social_faellige`, `social_aufraeumen`)?
>    - Gibt es einen Weg zu einem Doppelpost oder zu einem Post ohne Freigabe? Spiele durch: Absturz nach `media_publish`, Fehlerantwort mit und ohne Abgleich, Story (kein Abgleich), Facebook-Reel (nie zweites `finish`), `teilweise`, Token 190, Reel `container_wartet`, Abbruch mitten in einem Karussell, Facebook nach Instagram.
>    - Die Marke „-“ für übersprungene Story-Folien: Ist sie überall richtig behandelt?
> 2. **Bildregeln (E6, S5, S8, S9):**
>    - Gibt es einen Weg, auf dem ein gesperrtes oder zu kleines Bild in eine Folie kommt? Prüfe Auswahl, Schnappschuss, Admin-Vorschau und das Bearbeiten.
>    - Bleibt das Verhalten von `bildHolen` für die Website unverändert?
>    - Ist der Pfad-Zugriff auf `web/public` gegen `..` sicher?
> 3. **Auswahl-Route (5.1):** Pool mit Stichtag ohne den Cache der Startseite; Schlüssel `SOCIAL_JOB_SCHLUESSEL`; 404 ohne Schlüssel; 503 bei Datenfehlern; `beschreibung_kurz` nur mit Nachweis; 14-Tage-Sperre; Kategorie- und Gratis-Regel; höchstens 40 Bildprüfungen.
> 4. **Meta-Client:**
>    - Stimmen Endpunkte und Parameter mit der aktuellen Doku (v27.0)? Dazu gehören Karussell mit `children`, Story `STORIES`, Reel mit `cover_url` und `share_to_feed`, Facebook `photos` (`published=false`), `feed` mit `attached_media`, `video_reels` in drei Schritten und der Upload-Kopf `file_url` mit `OAuth`.
>    - Steht der Token nie in einer URL oder im Log?
> 5. **Admin:**
>    - Laufen alle Statusänderungen über `admin_social_*`?
>    - Schnappschuss mit dem Dienst-Client, Freigabe mit dem Nutzer-Client, und wird bei Misserfolg gelöscht?
>    - Reel-Freigabe mit den 9:16-Folien des Karussells?
>    - Ist `aenderungenPruefen` dicht, also nur entfernen, umsortieren und Text „warum“ ändern?
>    - Host-Trennung über `/api/admin`?
> 6. **Cockpit, `/links`, Magazin-Anstoß, `deploy.yml`:**
>    - Cache Components: Laufzeitdaten nur in `"use cache"`?
>    - Taucht `META_TOKEN` nur in `deploy.yml` auf, und wird es geleert, bevor gebaut wird?
>    - Passen die Eingaben des Anstoßes (`aktion`, `slot`, `post`, `dry_run`) zum geplanten `social.yml`?
> 7. **Speicher und Last auf dem Server:** Rendern nur im Admin und im Takt; Folien nacheinander; die Warteschlange von `sharp`.
> 8. **Testlücken:** Was würden die Tests in `web/tests/social-*.test.ts` nicht finden?
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Datei:Zeile) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (Schritt 5 kann beginnen: ja/nein). Speichere das Ergebnis als `docs/cursor-pruefung-social-7-2026-11-30.md`.

## Anhang P: Cursor-Prüf-Prompt (Prüfung 8 = Schritt 6: Umsetzung Schritte 4 und 5, vor dem Deploy)

> Prüfe die **vollständige Umsetzung** des Plans `docs/plan-social-2026-11-25.md` (Schritte 4 und 5) im Worktree `C:\Claude_DDD\DD-social`: gegen den Plan, gegen `database/social_2026-11-30.sql` und `database/social_2026-11-30_2.sql` (beide ausgeführt), gegen die aktuelle Meta-Doku (Graph API v27.0) und die Anthropic-Doku. Ändere keinen Code, liefere nur Befunde. Die Prüfhistorie (Abschnitt 15) nennt alle Dateien, die eingearbeiteten Befunde aus Prüfung 7 und die bewussten Abweichungen. Seit Prüfung 7 neu: Commit „Befunde aus Cursor-Prüfung 7“ (`web/lib/social/takt.ts`, `auswahl.ts`, `folien.tsx`, `web/lib/bild-proxy.ts`, Tests) und Commit „Schritt 5“ (`pipeline/social.py`, `pipeline/social_hashtags.py`, `.github/workflows/social.yml`, `tests/test_social.py`).
>
> Prüfe bitte besonders:
> 1. **Einarbeitung Prüfung 7:**
>    - Facebook-Abgleich **vor jedem Versuch** mit festem Bezug (frühester Zeitpunkt aus `geplant_fuer` und `takt_am`, minus 24 h) und normalisiertem Text: Ist ein Doppelpost jetzt ausgeschlossen? Kann das 24-h-Fenster einen **falschen Treffer** liefern (gleicher Text eines anderen Posts, leere `message`, Instagram-Abgleich mit demselben Bezug)?
>    - Facebook-Reel: `fb_video_id` erst nach dem Upload; Upload-Fehler wiederholbar. Bleibt ein Weg zu zwei veröffentlichten Reels?
>    - Gratis-Regel ohne dritte gleiche Kategorie; `mitBildPlatz` ohne Verschachtelung (Deadlock?).
> 2. **Job `pipeline/social.py` gegen 5.2, 5.3, 7, E2, E4, E7, E11, E16:**
>    - Wochenplan und Zeitzone (Sommer-/Winterzeit), nur Termine in der Zukunft, Karussell vor Reel im selben Lauf.
>    - Magazin-Slots: 12 h Vorlauf, Woche nur Montag, Monat 1.–3., sonst entfällt; Nachholen im täglichen Lauf; Anstoß mit `slot`.
>    - Passt die Nutzlast an `social_vorschlag_setzen` zur SQL-Funktion (Felder, Typen, `status` nur `freigegeben` bei Story mit `story_auto`, `beitrag_id`, `ki_kosten_usd`)? Wird je ein freigegebener oder bearbeiteter Post überschrieben?
>    - **Abweichung „gleiche Events → kein neuer Text“:** Ist das vertretbar? Was passiert, wenn sich Uhrzeit, Ort oder Bild eines Events ändern, die Event-IDs aber gleich bleiben (veraltete Folien im Vorschlag, Vorab-Prüfung im Takt)?
>    - Folien-JSON: kompatibel mit `web/lib/social/folien.tsx`, `pruefen.ts` (Vorab-Prüfung mit `datum`/`ort` als Stand), `schnappschuss.ts` und `aenderungenPruefen` im Admin? Die Event-Folien tragen zusätzlich `url` und `ort_instagram`: Schadet das irgendwo?
>    - Reel-Vorschlag übernimmt Folien und Events des **Karussell-Vorschlags**; die SQL-Freigabe kopiert später die des **freigegebenen** Karussells. Kann die Reel-Caption dann zu anderen Events passen als das Video?
>    - Prüfungen 5.3: Lücken (z. B. Datum als Wochentag „Samstag“, Uhrzeiten, Preise als „12 Euro“ ohne Ziffernformat) und Fehlalarme (URL-Muster, Daten in Event-Titeln, `@` in Mailadressen). Zweiter Versuch mit den Prüfpunkten; Speichern mit `pruefung.ergebnis = rot` und `meldungen` (so liest es `web/app/admin/social/liste.tsx`).
>    - Claude-Aufruf: Modell `claude-sonnet-5-5`, `output_config` mit `json_schema`, `effort`, Ausweich-Header, Behandlung von `refusal`/`max_tokens`, Kostenrechnung. Gehen personenbezogene Daten an das Modell?
>    - Links und Hashtags setzt der Code: Ist der IG-Text sicher ohne Link, der FB-Text nur mit Links auf `diesdas.events`? Hashtags nur aus `social_hashtags.py`, höchstens 8?
> 3. **Reel-Video (E11):** Ist der ffmpeg-Befehl lauffähig (zoompan auf Einzelbild, `xfade`-Offsets, `settb`, `-t`/`-shortest`, stille Tonspur) und erfüllt er Metas Reel-Vorgabe (H.264 high, yuv420p, 30 fps, geschlossene GOP, AAC 48 kHz stereo, moov vorn, kein `elst`)? Prüft `ffprobe_pruefen`/`atome_pruefen` das Richtige? Upload nach `social/<id>/<version>/reel.mp4` mit `upsert`, öffentliche URL, `freigegeben → bereit` nur aus `freigegeben`, Löschen bei Ablehnung. Passt die Grenze 45 MB zur Upload-Grenze des Buckets?
> 4. **Aufräumen und Erinnerung:** Fenster 30–60 Tage über `geaendert_am`; rekursive Liste im Storage (Ordner ohne `id`); wird je etwas Aktives gelöscht? Sammelmail höchstens einmal am Tag (nur im täglichen Lauf), Inhalt ohne Kundendaten.
> 5. **Workflow `social.yml`:**
>    - `if: vars.SOCIAL_AKTIV == '1' || (workflow_dispatch && inputs.dry_run)`: Verhalten beim Cron (keine Eingaben) und beim Anstoß aus `lib/job-anstoss.ts`, der `dry_run: "false"` als Text schickt (boolesche Eingabe).
>    - Eingaben nur über `env` in das Skript, Prüfung von Post-ID und Slot (Shell-Injektion?).
>    - Kein `META_*`, keine Ausgabe von Secrets; ffmpeg nur bei Bedarf; `concurrency`.
>    - Passen die Eingaben zu allen drei Anstößen: Reel-Freigabe (`aktion=reel`, `post`), „Neu erzeugen“ (`aktion=vorschlaege`, `post`), Magazin (`aktion=vorschlaege`, `slot`)?
> 6. **Durchspielen einer Woche** von Montag 04:00 UTC bis Sonntag: täglicher Lauf → Vorschläge → Freigabe im Admin (Schnappschuss) → Reel-Freigabe → Video → Takt postet → `/links`. Dazu Fehlerfälle: Auswahl-Route 503 oder langsam (Timeout 90 s, bis zu 40 Bildprüfungen je Slot), Modell lehnt ab, Karussell wird nach der Reel-Freigabe bearbeitet, Story ohne `story_auto`, Wechsel auf Sommerzeit.
> 7. **Sicherheit und Rechte:** Schlüssel nur im Kopf, nie im Log; der Job hat keinen Meta-Zugang; Bildregeln (S5, S8, S9) können vom Job nicht umgangen werden (er übernimmt nur Bilder aus der Route).
> 8. **Testlücken** in `tests/test_social.py` und `web/tests/social-*.test.ts`.
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Datei:Zeile) · Befund · Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (**abnahmefähig für den Deploy im Modus `vorschau` (Schritt 8): ja/nein**). Speichere das Ergebnis als `docs/cursor-pruefung-social-8-2026-11-30.md`.
- 02.12.2026: **Vorlauf 7 statt 4 Tage** (Entscheidung des Auftraggebers zu Stufe 2, E3): Der Job legt Vorschläge für die nächsten 7 Tage an (`VORSCHLAG_TAGE = 7` in `pipeline/social.py`), damit jeder Post eine Woche vorher im Admin steht. Magazin-Slots bleiben an die Veröffentlichung gebunden. Test `test_sieben_tage_vorlauf`; 52 Python-Tests grün. Lokal, Push mit OK.
