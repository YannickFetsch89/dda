# Cursor-Prüfung 7 – Schritt 4 (Website), 30.11.2026

Geprüft: Umsetzung von Schritt 4 gegen `docs/plan-social-2026-11-25.md` (Stand „Schritt 4 gebaut“), gegen `database/social_2026-11-30.sql` und `database/social_2026-11-30_2.sql` (beide ausgeführt) und gegen die Meta-Doku Graph v27.0. Kein Code geändert.

Bewusst aus dem Plan übernommen und hier nicht als Befund gewertet: kein Tausch von Ersatz-Events im Admin (nur „Neu erzeugen“), kein „letzter Takt“ im Cockpit, Prozess-Sperre `laeuft` im Takt. `social.yml` gibt es noch nicht; sie kommt mit Schritt 5. Die Anstöße schicken bereits `aktion`, `slot`, `post`, `dry_run`.

## Befunde

### 1 · mittel · `web/lib/social/takt.ts:243-253` und `:276-278`

**Befund.** Ein Facebook-Foto oder ein Facebook-Karussell kann beim nächsten Takt ein zweites Mal erscheinen. Der Abgleich läuft nur, wenn derselbe Aufruf eine Fehlerantwort liefert. Findet er den Beitrag nicht, geht der Post auf `bereit` oder `teilweise`. Der nächste Takt veröffentlicht zuerst und gleicht erst ab, wenn auch dieser Aufruf fehlschlägt. Beim Karussell werden die Foto-IDs nicht gespeichert (`takt.ts:249-251`): jeder neue Versuch lädt alle Fotos neu hoch und legt einen neuen Feed-Beitrag an. War der erste Beitrag schon live, die Liste aber noch leer oder der Text nicht exakt gleich, entsteht ein zweiter öffentlicher Beitrag. Bis zu zwei Wiederholungen (`VERSUCHE_MAX`).

Instagram ist enger: dort wird derselbe Container erneut veröffentlicht, nicht ein neuer. Stories werden bei einer Fehlerantwort sofort `unklar` und nicht wiederholt. Das Facebook-Reel ruft nach einer Fehlerantwort auf `finish` kein zweites `finish` auf.

**Vorschlag.** Vor jedem neuen Versuch zuerst abgleichen, und die IDs der unveröffentlichten Facebook-Fotos am Post speichern. Einen schon bekannten `fb_post_id` nie erneut anlegen.

### 2 · mittel · `web/lib/social/takt.ts:222-228`

**Befund.** Der Facebook-Reel-Upload wird nicht wiederholt. `fb_video_id` wird gespeichert, bevor `fbReelUpload` zurück ist. Schlägt der Upload fehl (auch ohne Antwort; das zählt als wiederholbar), setzt der Takt den Post auf `bereit` oder `teilweise`. Der nächste Takt sieht die Video-ID, überspringt den Upload und ruft `finish` auf. `finish` findet das Video nicht in der Liste und setzt `unklar`. Ein zweites `finish` gibt es nicht, aber der eigentliche Upload läuft auch nicht noch einmal. „Erneut posten“ macht dasselbe, weil die Video-ID stehen bleibt.

**Vorschlag.** Die Video-ID erst nach gelungenem Upload speichern, oder einen fehlgeschlagenen Upload beim nächsten Takt mit derselben ID wiederholen und `finish` erst danach aufrufen.

### 3 · gering · `web/lib/social/auswahl.ts:153-164`

**Befund.** Die Gratis-Regel kann die Kategorie-Grenze aushebeln. Ein kostenloses Event, das wegen „höchstens zwei je Kategorie“ nicht in die Auswahl kommt, wird als Reserve gehalten und ersetzt am Ende das letzte kostenpflichtige Event. Danach können drei Events derselben Kategorie im Karussell stehen. Die Grenze von 40 Bildprüfungen, die 14-Tage-Sperre und „mindestens ein kostenloses, wenn eines da ist“ bleiben erhalten.

**Vorschlag.** Die Reserve nur aus einer Kategorie nehmen, die noch Platz hat, oder nach dem Tausch die Grenze erneut prüfen und sonst das nächste kostenlose Event einer anderen Kategorie verwenden.

### 4 · gering · `web/lib/social/folien.tsx:166-189`

**Befund.** Das Rendern nutzt sharp außerhalb der Warteschlange in `bild-proxy.ts` (höchstens zwei Verkleinerungen gleichzeitig). Der Schnappschuss rendert Folien nacheinander, und es gibt keine öffentliche Render-Route. Zwei Admin-Vorschauen oder ein Takt parallel zum Bilder-Proxy der Website können sharp aber zusätzlich starten. Der Speicher bleibt damit nicht auf die vorhandene Warteschlange begrenzt.

**Vorschlag.** `bildFuerFolie` und `folieRendern` über dieselbe Warteschlange schicken wie `bildVerkleinern`.

## Durchgespielt, ohne Befund

**Zustandsautomat.** Die RPC-Aufrufe heißen wie in der SQL und nutzen dieselben Parameter: `social_aufraeumen()`, `social_faellige({p_limit})`, `social_beanspruchen({p_id})`, `social_status_setzen({p_id, p_alt, p_neu, p_felder, p_grund})`. Beansprucht wird nur `bereit`, `teilweise`, `container_wartet`. Ein Vorschlag oder eine bloße Freigabe wird nicht gepostet. Stories wechseln von `freigegeben` nach `bereit` nur, wenn der Schnappschuss vollständig ist.

Absturz nach `media_publish`, bevor die ID gespeichert ist: der Post bleibt `wird_gepostet`, nach 15 Minuten `unklar`, kein automatischer zweiter Versuch. Fehlerantwort mit Treffer im Abgleich: die ID wird übernommen. Ohne Antwort: `unklar`. Story: jede Fehlerantwort beim Veröffentlichen ist `unklar`, kein zweite Veröffentlichung dieser Folie. Reel `IN_PROGRESS`: `container_wartet`, der nächste Takt nutzt denselben Container. Token 190: Post zurück auf `bereit` oder `teilweise`, dann Modus `vorschau`, der Takt stoppt. Abbruch mitten im Instagram-Karussell: Container-IDs liegen je Folie, der nächste Takt macht nur die fehlenden. Facebook nach Instagram: ist die Instagram-ID da, wird nur Facebook nachgeholt.

Die Marke `"-"` für übersprungene Story-Folien gilt nur in `takt.ts`. Sie ist wahr, deshalb wird die Folie nicht veröffentlicht, und `igFertig` zählt sie als erledigt. `istMedia` schließt sie von „etwas ist online“ aus. Eine Story ohne verbleibende Event-Folie wird `fehler` und nicht gepostet.

**Bildregeln.** Auswahl, Schnappschuss und Admin-Vorschau laufen über `bildEinordnen`, die Host-Sperre und `grossGenug` (800×800, Maße vor dem Verkleinern, EXIF 5–8 getauscht). Ein gesperrtes oder zu kleines Bild liefert `null` und kommt in keine Folie. Rausgegangen wird auch im Pfad geprüft. `bildHolen` bekommt `hostErlaubt` nicht; Cache und gemeinsamer Abruf der Website bleiben. `bildHolenGeprueft` umgeht beides und prüft jeden Sprung. Eigene Pfade müssen `/ort-bilder/<ordner>/<datei>.<endung>` sein; `..` passt nicht. `pfadeAusUrls` verwirft Pfade mit `..`.

**Auswahl-Route.** Pool über `magazinPoolLaden` (wirft, kein Startseiten-Cache). Schlüssel `SOCIAL_JOB_SCHLUESSEL` als zweites Argument, sonst 404. Datenfehler 503. `beschreibung_kurz` nur mit `beschreibung_quelle` oder `beschreibung` in `redaktion_felder`. 14 Tage, Stories ausgenommen. Höchstens 40 Bildprüfungen, Kategorie und Gratis wie oben, mit Befund 3.

**Meta-Client.** v27.0. Karussell mit `children` als Komma-Liste (Form-Body). Story `STORIES` ohne Text. Reel mit `cover_url` und `share_to_feed=true`. Facebook-Fotos `published=false`, Feed mit `attached_media`. Reel in drei Schritten; Upload mit `Authorization: OAuth` und Kopf `file_url`, die `upload_url` kommt aus `start`. Der Token steht im Authorization-Kopf, nicht in der URL und nicht im Log. Die Takt-Antwort enthält keinen Token.

**Admin.** Status über `admin_social_*` mit dem Nutzer-Client. Schnappschuss mit dem Dienst-Client; schlägt die Freigabe fehl, wird die Version gelöscht. Reel: 9:16 aus den Folien des Karussells (`formatFuer` → `story`, 1080×1920). Die SQL übernimmt diese Folien vor der Längenprüfung und verlangt genauso viele Bilder. `aenderungenPruefen` lässt bei Folien nur Entfernen, Umsortieren und „warum“ zu. `/api/admin/social` liegt unter `istAdminPfad`.

**Cockpit, /links, Magazin, Deploy.** `/links` liest nur in `use cache`. Das Cockpit hängt an der Admin-Sitzung (Cookies, nicht vorgerendert); „letzter Takt“ fehlt wie im Plan beschrieben. Der Magazin-Anstoß geht nach erfolgreichem Veröffentlichen nur für `wochenvorschau` und `monats-tipps`, mit `aktion=vorschlaege`. `META_TOKEN` steht in `deploy.yml` nur beim Schreiben von `web/.env.local` (Log: Länge), und wird zusammen mit den anderen Social-Variablen geleert, bevor `npm run build` läuft. `WORKFLOWS.social` zeigt auf `social.yml`.

**Speicher.** Rendern nur in Admin-Vorschau, Freigabe und Story-Schnappschuss des Takts. Folien nacheinander. Die sharp-Warteschlange der Website gilt für das Rendern nicht (Befund 4).

## Testlücken

Die Tests in `web/tests/social-*.test.ts` würden Folgendes nicht sehen:

- den zweiten Facebook-Beitrag aus Befund 1 (der Abgleich-Test prüft nur „gefunden → keine Wiederholung“, nicht „nicht gefunden → nächster Takt veröffentlicht zuerst“)
- den übersprungenen Reel-Upload aus Befund 2
- drei Events einer Kategorie durch die Gratis-Reserve
- einen Pfad mit `..` gegen `web/public` (die Regex schließt ihn aus, ein Test dafür fehlt)
- EXIF-Orientierung 5–8 an echten Bytes
- `META_TOKEN` zur Build-Zeit (das steht nur in `deploy.yml`)
- dass `/links` unter Cache Components keine Laufzeitdaten außerhalb von `"use cache"` liest
- zwei Admins gleichzeitig, und ob die SQL `admin_pflicht` einem normalen Nutzer die RPC verweigert
- die Reel-Liste von Facebook, wenn sie den neuen Film erst später zeigt (der Code setzt dann `unklar`, ein Test mit verzögerter Liste fehlt)

## Gesamturteil

**Schritt 5 kann beginnen: ja.**

Die beiden mittleren Befunde sitzen im Takt, nicht in dem, was Schritt 5 baut. Der Modus bleibt `aus`, bis Schritt 8 scharf schaltet. Beide sollten behoben sein, bevor der erste echte Post läuft.
