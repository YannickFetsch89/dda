# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 5)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 5), Bericht `docs/cursor-nachpruefung4-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. S1–S6

| Befund | Stand | Was noch fehlt |
|---|---|---|
| S1 Bausteine unter der Seite | erledigt für die Speicherdauer | Die ganze Seite in einer Grenze mit `cacheLife("seite")` nimmt Magazin-`expire` 600 und Guide-`expire` 3600 aus dem Seiteneintrag. Offen bleibt die Tag-Weitergabe: `ErwaehntImMagazin` ruft immer `beitraegeLaden()` (T1). |
| S2 `rahmenDaten()` und `expire` 120 | erledigt | Die Begründung trifft den Quelltext. `case 'cache'` nimmt den kurzen Eintrag nicht aus dem statischen Teil; die äußere Grenze meldet ihr eigenes `expire` (Abschnitt 3). |
| S3 Admin-IDs und Grenze 200 | teilweise | Dublette, Meldungs-Freigabe, Orts-Aktionen, Vorschlags-Arten und die gestrichene Obergrenze stimmen. Bei `ort_id` fehlt der bisherige Ort (T3). |
| S4 `reiheLaden` | erledigt | E4 nennt die Reihe als Hauptdatensatz mit Fehlerunterscheidung; die Abnahme prüft, dass ein Lesefehler keine 404 speichert. |
| S5 Testsatz im Spike | erledigt | Schritt 2 nennt `tests/seiten-speicher.test.ts` für Seite, `generateMetadata` und Rahmen. |
| S6 Club-Sichtbarkeit | erledigt | E5 und Schritt 3 verlangen `auch_club` und einen unsichtbaren Club im Vergleichstest. |

## Befunde

### T1 · hoch · Plan E4/E5 · `web/components/magazin-verweise.tsx`, `web/lib/magazin-daten.ts`, `web/app/api/admin/magazin`

Die äußere Seitengrenze meldet ihre eigene Lebensdauer, nicht die der inneren Lader (`use-cache-wrapper.js` Zeilen 801–802: `explicitExpire` gewinnt). Die Speicherdauer von 14 Tagen ist damit erreichbar.

Tags laufen anders. Eine innere `"use cache"`-Grenze schreibt ihre Tags in den Speicher der äußeren Grenze (`propagateCacheLifeAndTagsToRevalidateStore`, Zeilen 601–606 und 646–665). Der Eintrag der äußeren Grenze trägt die Vereinigung (`collectResult`, Zeile 777 und 810). Beim Lesen im Prerender gehen diese Tags an den Seiteneintrag (Zeilen 1920–1932).

`ErwaehntImMagazin` steht auf der Event-Seite und ruft bei `MAGAZIN_VERLINKT` immer `beitraegeLaden()` auf, auch wenn kein Beitrag das Event nennt (`magazin-verweise.tsx` Zeilen 95–96, `page.tsx` Zeile 367). Der Lader setzt `cacheTag("magazin")` (`magazin-daten.ts` Zeilen 82–84). Jede gespeicherte Event-Seite trägt damit den Tag `magazin`.

Die Magazin-Routen verwerfen diesen Tag weiter mit `{ expire: 0 }`: Veröffentlichen, Zurückziehen, Korrektur (`magazin/[id]/route.ts` Zeilen 87 und 107), Aufmacher und Autor. `areTagsExpired` macht den nächsten Abruf dann zum blockierenden Fehlschlag, sobald irgendein Tag des Eintrags so verworfen ist. Nach jeder Veröffentlichung oder Korrektur ist der nächste Abruf jeder Event-Seite wieder der langsame Weg. Der Plan sagt das Gegenteil: „Magazin-Tags betreffen die Gruppen 1–4 nicht“ (E5). Spike-Punkt 3 prüft nur den Kopf direkt nach dem zweiten Abruf und sieht das nicht.

Über `rahmenDaten()` trägt außerdem jede umgestellte Seite den Tag `orte`, weil `guideZahlenLaden` ihn setzt. Das ist unkritisch, sobald die sieben Admin-Routen `orte` mit `'max'` verwerfen. `stadtereignisse` lädt keine Seite der Gruppen 1–4.

Vorschlag: In E5 den Sammel-Tag `magazin` wie `events` und `orte` mit `'max'` verwerfen, auf allen Magazin-Routen, die ihn heute mit `{ expire: 0 }` leeren. Die Magazin-Seite selbst darf dabei kurz die alte Fassung zeigen; die Event-Seite bleibt schnell. Spike oder Abnahme: nach `revalidateTag("magazin", "max")` bleibt eine Event-Seite `HIT` oder `STALE`. `{ expire: 0 }` auf `magazin` nur, wenn die Event-Seite diesen Tag nicht trägt.

### T2 · mittel · Plan E4 · Hauptdatensatz und Nebenblöcke

„Nebenblock bei Fehler leer, Hauptdatensatz wirft“ ist für echte Nebenblöcke vertretbar: Magazin-Verweise, Events in der Nähe, ähnliche Orte, Cafés, Ticket-Quellen. Ein Fehler dort soll die Seite nicht verhindern. Der kurze Fehler-Takt dieser Lader (`KURZ`, `expire` 120) bricht den Build nicht, solange er innerhalb der Seitengrenze läuft (wie T1 zur Lebensdauer, Abschnitt 3).

Die Regel ist nicht vollständig, und der Plan nennt die Hauptdatensätze nicht je Route:

- Gruppe 1, `/event/[kategorie]/[slug]`: Hauptdatensatz ist das Event (`eventEinzelnLaden`). Nachbarn, Pool, Clubs, Guide-Orte, Quellen, Ortszeile, Weihnachtsmärkte und Magazin sind Nebenblöcke.
- Gruppe 2, Restaurant, Kneipe, Club, Spielplatz, Weihnachtsmarkt: Hauptdatensatz ist der Ort (`ortEinzelnLaden` bzw. die genannte Einzelabfrage). Listen für Nähe und Ähnliche sind Nebenblöcke. `ortLaden` gibt bei fehlendem Client und bei Abfragefehler heute `null` zurück (`orte.ts` Zeilen 386–410). Die Umsetzung muss werfen, sonst speichert der Rückfall `notFound()` eine 404.
- Gruppe 2, `/orte/[slug]`: Hauptdatensatz ist `spielstaetteLaden`. Das Programm ist der Hauptinhalt der Seite, kein Nebenblock. Heute zeigt die Seite bei `programm.fehler` oder `listeFehler` den Hinweis „Programm gerade nicht verfügbar“, und die Metadaten setzen `noindex` (`orte/[slug]/page.tsx` Zeilen 90–91 und 137–143). `programmLaden` und `spielstaettenLaden` liefern bei Fehler `fehler: true` und setzen `KURZ`. Wenn der Plan das Programm als leeren Nebenblock speichert, kann Google eine Ortsseite ohne Termine oder mit `noindex` aus dem Seiteneintrag bekommen, bis zur nächsten Erneuerung.
- Gruppe 3, `/reihe/[slug]`: Hauptdatensatz ist `reiheLaden`. Die Termin-Abfrage wertet `error` heute nicht aus (`reihen.ts` Zeilen 37–49); ein Lesefehler darf nicht als leere Terminliste gelten.
- Gruppe 4: Hauptdatensatz ist die Hauptliste der Seite. Kategorie, Unterkategorie, Stadtteil und die Tagesseiten lesen `eventPoolLaden`. Der Lader liefert bei Datenbankfehler Beispieldaten und behält den normalen Takt (`daten.ts` Zeilen 271–276). `rahmenDaten()` darf nicht werfen und braucht genau diesen weichen Pfad. Die Listenseite darf Beispieldaten nicht speichern. `fernPoolLaden` liefert bei Fehler eine leere Liste (Zeilen 304–308); auf `/tag/[datum]` hinter Tag 60 ist das die Hauptliste, kein Nebenblock. Guide-Stadtteilseiten lesen `hubOrteMitStatus`; `fehler: true` muss werfen, nicht als leere Stadtteilseite gelten.

Ohne diese Liste kann die Umsetzung den weichen Pfad von `eventPoolLaden` oder den leeren Programmhinweis in die gespeicherte Seite übernehmen.

Vorschlag: In E4 je Route der Gruppen 1–4 den Hauptdatensatz nennen. Hauptdatensatz und Hauptliste werfen bei `fehler`, fehlendem Client oder Beispieldaten (`quelle !== "supabase"`). Das Programm der Ortsseite gehört zum Hauptdatensatz: Lesefehler wirft, die Seite speichert weder den Hinweis noch `noindex`. `rahmenDaten()` behält den weichen Pfad und zeigt die Leiste ohne Zahlen.

### T3 · mittel · Plan E5 · `vorschlaege/[id]`, Art `ort_id`

Die korrigierte Tabelle trifft den Code an den Stellen aus S3: `events/[id]` Dublette ändert Pfad-ID und `body.behalten`; `meldungen` `freigeben` kennt die neue ID als Rückgabe von `freigeben`, `vorhanden` als `ziel.id`; `orte/[id]` leert den Cache nach Bearbeiten, Bild, `score`, freigegebenem Text, Instagram-Übernehmen, Club, WM und Spielplatz; `protokoll` kennt `ziel_id`; `empfehlungen` ändert nur die Pfad-ID; `sammel` nimmt höchstens 200 Vorschläge und heute nicht die Spalte `vorschlag`.

`ort_id` setzt `events.ort_id` auf den neuen Ort (`admin_vorschlaege_orte_2026-11-23.sql` Zeilen 108–116). Der Vorschlag speichert den bisherigen Ort als `bisher` (`pipeline/vorschlaege.py` Zeile 209, SQL Zeile 119). Die Ortsseite lädt ihr Programm über `events.ort_id` (`programmLaden`). Wechselt ein Event von Ort A nach Ort B, zeigt die Seite von A den Termin weiter, bis der Sammel-Tag `orte` die Seite über `'max'` erneuert. E5 verlangt, dass die geänderte Ortsseite beim nächsten Abruf stimmt. Die Tabelle nennt nur `event` und `ort_id`, nicht `bisher`.

`ortsname` ändert `events.ort` und die aufgeführten Reihen, keine Zeile in `orte` (SQL Zeilen 46–63). „und der Ort“ ist dort ohne ID. Die Reihen-Seite gilt über den Sammel-Tag `events` als andere Seite; das reicht, wenn die Seite diesen Tag trägt.

„Keine Obergrenze, Sammel-Tag `{ expire: 0 }` nur ohne ermittelbare IDs“ ist richtig. `revalidateTag` je ID ist ein Eintrag im Tag-Verzeichnis. Die Sammel-Route bleibt bei 200 Vorschlägen; ein Ortsname-Vorschlag kann mehr Event-IDs haben. Die alte Grenze 200 IDs hätte genau dann alle Seiten kalt gemacht.

Vorschlag: Bei `ort_id` zusätzlich `vorschlag.bisher` verwerfen, wenn dort eine Orts-ID steht. Beim Ortsnamen die Event-IDs aus `events` und die Reihen nur, soweit die Reihen-Seite einen eigenen Tag bekommt; „und der Ort“ streichen. `sammel` liest `vorschlag` vor der Änderung, wie der Plan schon sagt.

### T4 · mittel · Plan E13, Gruppe 4 · `/wochenende` und die Tagesseiten

E13 nennt „Kategorie-, Unterkategorie-, Stadtteil-, Guide-Stadtteil- und Tagesseiten“, ohne die Adressen. In der Sitemap stehen als Tagesseiten `/heute`, `/morgen`, `/wochenende`, `/kostenlos` und `/tag/[datum]` (`web/lib/sitemap-gruppen.ts` Zeilen 94–118).

`/heute`, `/morgen`, `/kostenlos` und `/tag/[datum]` lesen keine `searchParams` und kein `connection()`. `/wochenende` liest `searchParams` in `generateMetadata` (noindex bei Parametern) und in der Seite für `?tag=` (`wochenende/page.tsx` Zeilen 23–45). `'navigation'` verbietet Server-`searchParams` auch hinter Suspense und auch in `generateMetadata`. Dieselbe Gruppe enthält außerdem die Guide-Stadtteilseiten, deren Liste bei Fehler werfen muss (T2).

Ohne Routenliste kann Schritt 3 `/wochenende` wie die anderen Tagesseiten umbauen. Der Build bricht dann, oder die Seite bleibt dynamisch, während die Abnahme „je Gruppe“ den Kopf mit 14 Tagen verlangt.

Vorschlag: Gruppe 4 mit den Adressen festlegen. `/wochenende` entweder ausnehmen oder `?tag=` wie die Saal-Chips in den Browser legen und `generateMetadata` ohne `searchParams` bauen. Die Abnahme gilt nur für die genannten Routen.

### T5 · niedrig · Plan E4, Schritt 3 · `permanentRedirect` auf Restaurant und Kneipe

`notFound()` und `permanentRedirect()` werfen. Die Doku verbietet beides in einer Server-Komponente nicht; eine `"use cache"`-Komponente ist eine Server-Komponente. Restaurant- und Kneipen-Detail leiten einen sichtbaren Club dauerhaft um, bevor sie `notFound()` rufen (`restaurants-cafes/[slug]/page.tsx` Zeilen 97–98, `kneipen-bars/[slug]/page.tsx` Zeilen 114–115). Der Spike baut nur die Event-Seite und sieht diese Weiterleitung nicht.

Client-Komponenten innerhalb der gespeicherten Seite sind erlaubt (Doku `use cache`, Abschnitt zu Client Components). `cacheTag` nach dem Laden ist erlaubt (Doku `cacheTag`, „Creating tags from external data“). Einfache Props wie der Slug sind erlaubt. Die Event-Seite liest `kategorie` heute nicht; `generateStaticParams` muss den Abschnitt trotzdem liefern (E2).

Vorschlag: Schritt 3 prüft an einer umgetypten Restaurant- und Kneipen-Adresse, dass die gespeicherte Komponente weiter 308 liefert und ein unbekannter Slug weiter 404, nicht eine gespeicherte Fehlerseite.

### T6 · niedrig · Plan E5 · `bild_fokus` und `orteZwischenspeicherVerwerfen`

`orte/[id]` leert den Cache auch nach `bild_fokus` (`route.ts` Zeilen 180–188). Die Tabelle nennt „Bild“. Die Tests je Aktion sollen `bild_fokus` mitführen, sonst fehlt der Bildausschnitt.

Nach jeder Orts-Änderung ruft `cacheLeeren` zusätzlich `orteZwischenspeicherVerwerfen()` (Zeilen 52–56). Der Proxy merkt sich Orts- und Guide-Entscheidungen. E5 beschreibt nur die Cache-Tags. Fällt der Aufruf weg, bleibt eine geänderte Orts-Adresse bis zu 10 Minuten in der Proxy-Entscheidung.

`vorschlaege/[id]` leert den Cache nur bei `annehmen`, nicht bei `ablehnen`. Die Tabelle sagt „je art“ ohne diese Einschränkung.

Vorschlag: `bild_fokus` in der Ortszeile nennen, `orteZwischenspeicherVerwerfen` bei den sieben Routen belassen, wo der Code ihn heute ruft, und die Vorschlags-Zeile auf `annehmen` beschränken.

## Zu den Prüffragen

1. S1, S2, S4, S5 und S6 sind eingearbeitet. S3 ist in der Tabelle und bei der Obergrenze eingearbeitet; der bisherige Ort bei `ort_id` fehlt (T3). S1 löst die Speicherdauer, nicht die weitergegebenen Tags (T1).
2. Der Schnitt ist mit Next 16.4.6 umsetzbar: Slug als Prop, Client-Komponenten und Suspense innerhalb der Grenze, `cacheTag` nach dem Laden, `notFound()` als Wurf. Die Lebensdauer des Seiteneintrags melden dann die gespeicherte Seitenkomponente, `…MetaDaten` und `rahmenDaten()`, weil nur die äußerste Grenze ihre `cacheLife` nach außen gibt. Die Tags der inneren Lader melden sie mit. Deshalb trägt die Event-Seite `events`, `orte` und `magazin` (T1). `permanentRedirect` auf zwei Guide-Details prüft erst Schritt 3 (T5).
3. Die Begründung zu S2 stimmt. Ab Zeile 1741 gilt die Prüfung „kurzes `expire` → nicht in den statischen Teil“ für `case 'prerender'`. `case 'cache'` (Zeilen 1806–1810) bricht nur ab und liefert den inneren Eintrag. Innerhalb von `rahmenDaten()` ist der Speicher-Kontext `cache`, nicht der Prerender (Zeilen 460–465). `rahmenDaten()` setzt ausdrücklich `cacheLife("seite")`; `collectResult` speichert dann dieses `expire`, auch wenn ein innerer Lader 120 meldet. Spike-Punkt 3 bleibt die Messung am Kopf. `rahmenDaten()` muss das Profil auf dem Fehlerpfad ebenfalls setzen.
4. Die Entscheidung ist für Nebenblöcke vertretbar. Sie ist nicht vollständig: Hauptdatensätze fehlen je Route, das Ortsprogramm ist Hauptinhalt, und `eventPoolLaden` speichert bei Fehler Beispieldaten (T2).
5. Die Admin-Tabelle stimmt bis auf `bisher` bei `ort_id` (T3). „Keine Obergrenze, Sammel-Tag nur ohne ermittelbare IDs“ ist richtig.
6. Es fehlen die Umstellung des Magazin-Tags, die Hauptdatensätze je Route samt Verbot von Beispieldaten und leerem Ortsprogramm, der bisherige Ort bei `ort_id` und die feste Routenliste der Gruppe 4 einschließlich `/wochenende`. Spike-Punkt 3 sollte nach einer `'max'`-Verwerfung von `magazin` denselben Kopf und `HIT`/`STALE` verlangen.

## Gesamteinschätzung

Runde 5 schneidet die Seite richtig: Eine äußere Grenze mit ausdrücklichem Profil `seite` hält innere Laufzeiten vom Seiteneintrag fern, und der kurze Fehler-Takt von `guideZahlenLaden` bleibt innerhalb von `rahmenDaten()`. Die Admin-Tabelle und die Fehlerregel der Reihe sind weitgehend nachgezogen.

Freigeben lässt sich der Plan so nicht. Jede Event-Seite übernimmt den Tag `magazin`, und die Magazin-Routen verwerfen ihn mit `{ expire: 0 }`. Danach ist der nächste Abruf wieder kalt. Dazu fehlen die Hauptdatensätze der Listen- und Ortsseiten, der bisherige Ort bei einer Umhängung und die Routen der Gruppe 4.

umsetzungsreif: nein
