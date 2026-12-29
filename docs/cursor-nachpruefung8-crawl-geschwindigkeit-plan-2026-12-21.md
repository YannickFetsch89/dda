# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 10)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 10, vollständig gelesen), `CLAUDE.md`, frühere Berichte `docs/cursor-*-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. Anhang H

| Runde | Befund | Stand | Was noch fehlt |
|---|---|---|---|
| 8 | V1 Pool auf der Event-Seite | erledigt | E4 macht den Pool zum Hauptdatensatz für alle daraus gespeisten Blöcke und für `eventMetaDaten`. |
| 8 | V2 `sammelTagNotfall` und Rahmen-Absatz | erledigt | E4 und E5 nennen `sammelTagNotfall(tag, grund)` und die Notfall-Ausnahme. |
| 8 | Ähnliche Events als Nebenblock | erledigt | Die Event-Zeile der Tabelle führt ähnliche Events über den Pool. |
| 8 | Magazin-Lader auf Gruppen 1–4 | erledigt | `ErwaehntImMagazin` ruft nur `beitraegeLaden()` (`web/components/magazin-verweise.tsx` Zeile 95). |
| 8 | Liste der `{ expire: 0 }`-Tags | erledigt | `revalidateTag` steht unter `web/app` nur in den genannten Admin-Routen und in `app/ort-foto/[slug]/route.ts`. `event-bild-<id>` setzt nur `app/bild/event/[id]/route.ts`. |
| 8 | Lokaler Build ohne Schlüssel | erledigt | E4 sagt: Build scheitert, nur `deploy.yml` baut (`npm run build` in `.github/workflows/deploy.yml` Zeile 416). |
| 8 | Abnahme Magazin-Korrektur und Testliste | erledigt | Abschnitt 7 und das Risiko in Abschnitt 8 stehen. |
| 9 | Fernpool-Fehler | erledigt | `fernPoolLaden` liefert leere Liste, `quelle: "supabase"`, `fehler` gesetzt (`web/lib/daten.ts` Zeilen 304–307). Die Pool-Regel prüft `quelle` und `fehler`. Die Event-Seite holt Nachbarn ferner Events aus dem Fernpool (`page.tsx` Zeilen 75–76). |
| 9 | Spike ohne ferne Event-Seite | erledigt | Spike Punkte 2 und 9 b nennen eine ferne Event-Seite. |
| 9 | Sitemap-Gruppen und `ausblick` | erledigt | E11 liest alle Teil-Sitemaps außer `magazin` und filtert auf E13. Die Gruppennamen stimmen mit `web/lib/sitemap.ts` Zeilen 13–15. |
| 9 | Guide-Übersichten und Magazin-Details | erledigt | E13 nennt sie als bewusst außerhalb. |
| 9 | Kurzer Fehler-Takt nur gefolgert | erledigt | Spike Punkt 10 misst ihn. |
| 10 | Vergleichstest Event-Einzel-Lader | erledigt | E5 und die Abnahme nennen die fünf Fälle. `eventLaden` sucht im Pool und fällt auf `abgelehnt = false` per Slug oder UUID zurück (`daten.ts` Zeilen 323–347). |
| 10 | Gespeicherte 404 nach `notFound()` | fehlt | Spike Punkt 11 misst. Die Slug-Tag-Regel sagt nicht, dass der Tag vor `notFound()` aus dem URL-Slug gesetzt wird, und E5 nennt die Routen nicht, die ihn beim Wiederherstellen verwerfen (W1). |
| 10 | Build-Dauer | erledigt | Spike Punkt 12, Wiederholung in Schritt 3 und im ersten Deploy-Log. Die 2-Minuten-Grenze ist eine Planentscheidung. |
| 10 | Abgelaufene Events und 14 Tage | erledigt | E3 schreibt den einen verspäteten Abruf aus. |
| 10 | Guide-Bremse | erledigt | `BREMSE_MAX` ist 120 (`web/lib/bremse.ts` Zeile 13). Ohne `X-Real-IP` zählt der Absender als `unbekannt` (Zeile 23). Die Bremse gilt für `/guides` und `/guides/…` (`web/proxy.ts` Zeilen 68–71). 40 Abrufe je Minute liegen darunter. `website.sh` ruft `http://127.0.0.1:3847` ohne diesen Kopf. |
| 10 | Proxy bei Datenbankfehler | erledigt | `abfrage` liefert bei Fehler `undefined` (`web/lib/pfad-pruefung.ts` Zeilen 140–154), `pfadPruefen` antwortet dann `WEITER` (Zeilen 459–466). Der Kopf derselben Datei sagt dasselbe (Zeilen 6–7). |
| 10 | Kleinigkeiten | erledigt | „nicht ladbar“, Spike Punkt 10, E7 auf Schritt 5, Risiken um 10 und 11. |

## 2. Gesamtbild

Die Entscheidungen E1–E13, die Hauptdatensatz-Tabelle, die Pool-Regel und die Spike-Punkte 1–12 tragen denselben Schnitt: ganze Seite in einer äußeren Grenze, Profil `seite`, Sammel-Tags nur mit `'max'`, Fehler des Hauptdatensatzes werfen.

Zwei Abschnitte sagen Verschiedenes, ohne den Bau in die falsche Richtung zu zwingen:

- F4 fragt noch nach etwa 80 Minuten. E11 rechnet jetzt ≈ 75 Minuten und ≈ 3.000 Detailseiten. E10 schätzt den Speicher weiter mit 3.300 Adressen.
- E11 verlangt einen Trockenlauf mit Beispieladressen je Muster und je Hub. Schritt 4 zählt Sperre, Tagesmarke, Notaus, Ordnerwechsel und Fehlerquote auf, den Muster-Test nicht.
- E5 und die Abnahme verlangen den Vergleichstest für Events. Schritt 3 nennt nur den Vergleichstest Liste gegen Einzel-Lader mit `auch_club`.
- Die Historie der Runde 4 sagt, Spike Punkt 3 bestätige den kurzen Fehler-Takt. E4 verweist dafür jetzt auf Punkt 10. Die Historie der Runde 4 ist der damalige Stand; der geltende Text ist E4.

F5 (b) steht in Abschnitt 5 zweimal: die Antwort vom 21.12. sagt „sofort aktuell“, die Präzisierung sagt „beim nächsten Abruf“. Ziele und Abnahme folgen der Präzisierung. Die Bestätigung bleibt an die Freigabe gebunden.

## 3. Next-Annahmen

Die Quelltext-Aussagen in E4 und E5 stimmen für 16.4.6.

- `use-cache-wrapper.js` Zeilen 798–802: Hat die Grenze ein ausdrückliches `cacheLife`, gilt dessen `revalidate` und `expire`, nicht das Minimum der inneren Lader. Ohne ausdrückliches `cacheLife` gilt das Minimum der inneren Werte.
- Dieselbe Datei, `propagateCacheLifeAndTagsToRevalidateStore` Zeilen 601–616: Tags werden vereinigt, `stale`/`revalidate`/`expire` werden zum Minimum. Innere Lader melden an die äußere Cache-Grenze (`case 'cache'`, Zeilen 646–665), nicht als eigene Seiten-Lebensdauer, sofern die äußere Grenze ihr `cacheLife` setzt.
- Die Prüfung „kurzes `expire` → nicht in den statischen Teil“ steht in Zeilen 1741–1758 unter `case 'prerender'` und wertet den Eintrag dieser Grenze aus. Spike Punkt 10 bleibt die Messung für den Fehler-Takt `expire` 120 innerhalb von `rahmenDaten()`.
- `tags-manifest.external.js` `areTagsExpired` Zeilen 28–42: Ein Tag mit `expiredAt <= now` und `expiredAt > timestamp` macht den Eintrag ungültig. `'max'` setzt die spätere Schranke; `{ expire: 0 }` macht den nächsten Abruf zum blockierenden Fehlschlag. `default.js` Zeilen 83–85 gibt einen Eintrag mit abgelaufenem Tag nicht zurück.
- `response-cache/index.js` `retainPreviousCacheEntry` Zeilen 328–338: Scheitert die Erneuerung, bleibt der vorige Eintrag, der nächste Versuch liegt zwischen 3 und 30 Sekunden.
- `cache-control.js` Zeilen 12–17: `s-maxage=<revalidate>, stale-while-revalidate=<expire − revalidate>`. Für das Profil `seite` ist das `s-maxage=600, stale-while-revalidate=1209000`.
- `ensureStatic = 'navigation'` verlangt `generateStaticParams` mit mindestens einem vollständigen Satz (Doku `ensureStatic.md`, Abschnitt Dynamic route parameters; `generate-static-params.md` Zeile 57).

`notFound()` und `permanentRedirect()` werfen (`not-found.md`; `app-render.js` Zeilen 2507–2514 setzt daraus Status 404 bzw. den Redirect-Status). Die Doku zu `"use cache"` und zu ISR mit Cache Components sagt nicht, ob dieser Wurf als Seiteneintrag liegen bleibt. Im Standard-Handler scheitert `set`, wenn der Strom fehlerhaft endet (`cache-handlers/default.js` Zeilen 124–136); ob der Flight-Strom bei `notFound()` fehlerhaft endet oder die 404-Nutzlast trägt, steht dort nicht. Spike Punkt 11 ist deshalb nötig. Schritt 3 prüft die 308 vom Restaurant auf den Club. Eine im Proxy beantwortete 404 erreicht die Seite nicht; der gefährliche Fall ist der Durchlass bei Datenbankfehler oder ein gemerkter Treffer, danach `notFound()` in der Seite.

`dynamicParams` exportiert keine Route. Der Standard bleibt an, wie E2 sagt.

## 4. Neue Punkte der Runde 10

**Event-Einzel-Lader.** `eventLaden` nimmt zuerst den Pool. Fehlt der Treffer und ist der Pool keine Beispieldaten, folgt die Einzelabfrage mit `abgelehnt = false` per Slug oder UUID und `mitSpalten` (`daten.ts` Zeilen 329–347). Bei Abfragefehler liefert sie heute `null`. `eventEinzelnLaden` soll dieselbe Abfrage sein und bei Lesefehler werfen. Der Vergleichstest in E5 deckt Pool-Treffer, vergangenes Event außerhalb des Pools, abgelehnt, unbekannten Slug und Lesefehler. Das passt zum Code. Vergangene Events stehen nicht zuverlässig im 60-Tage-Pool; die Einzelabfrage ist der richtige Weg.

**Slug-Tag.** Siehe W1. `abgelehnt` ist ein bearbeitbares Feld (`web/lib/admin/events.ts` Zeile 28). Die Event-Route leert danach den Sammel-Tag (`events/[id]/route.ts` Zeilen 40–42 und 112–113). Rückgängig gibt es für `event_bearbeiten` (`web/lib/admin/rueckgaengig.ts` Zeile 7, `protokoll/route.ts` Zeilen 53–68). Der Proxy merkt einen Fehltreffer 2 Minuten, einen Treffer 10 Minuten (`pfad-pruefung.ts` Zeilen 98–99). Die Event-Routen leeren diesen Merker nicht; `orteZwischenspeicherVerwerfen()` gilt nur für Orte. Nach dem Wiederherstellen kann der Proxy deshalb kurz weiter 404 liefern. Das ist höchstens 2 Minuten und nicht die 14-Tage-Frage. Die 14 Tage entstehen nur, wenn die Seite selbst eine 404 speichert.

**Build-Dauer.** Startmengen bis 50 je Route sind klein gegen den heutigen Build ohne `generateStaticParams`. Die Messung in Spike Punkt 12 reicht. Eine eigene Abnahmezeile fehlt; das Deploy-Log ist genannt.

**Guide-Bremse.** Die Aussage in E11 stimmt. Die Bremse zählt Guide-Detailseiten mit, weil der Pfad mit `/guides/` beginnt. Das Vorwärmen mit einer Anfrage und 1 s Pause bleibt unter 120 je Minute, auch wenn alle Abrufe als `unbekannt` zählen.

**Proxy.** Spike Punkt 9 b erreicht die Seite, wenn `SUPABASE_URL` ungültig ist: die Abfrage scheitert, der Proxy lässt durch, der Einzel-Lader wirft. Der Plan trifft den Code.

## 5. Vorwärmen und Sitemap

`SITEMAP_GRUPPEN` sind `seiten`, `tage`, `stadtteile`, `guides`, `weihnachtsmaerkte`, `orte`, `magazin`, `reihen`, `events`, `ausblick`. E11 liest alle außer `magazin`. Das ist richtig: Magazin-Details bleiben außerhalb, `/magazin` ist schon gespeichert.

Die Gruppen mischen umgestellte und nicht umgestellte Adressen:

- `seiten`: `/kategorie/…` gehört zu Gruppe 4; `/`, `/heute`, `/morgen`, `/entdecken`, `/wochenende`, `/ausblick`, `/event-melden`, `/ueber`, `/kostenlos` nicht.
- `tage`: alle 14 Adressen `/tag/…` gehören zu Gruppe 4.
- `stadtteile`: `/stadtteil/…` gehört dazu, `/stadtteile` nicht.
- `guides`: Detail- und Stadtteilseiten gehören dazu; `/guides` und die fünf Hub-Adressen nicht.
- `weihnachtsmaerkte`: Details gehören dazu, der Hub nicht.
- `orte`: `/orte/<slug>` gehört dazu, `/orte` nicht.
- `reihen`, `events`, `ausblick`: alle Adressen gehören zu Gruppe 3 bzw. 1.

Die Regel „nur Pfade umgestellter Routen aus E13“ passt zu dieser Mischung. Die Muster selbst stehen nicht im Plan. Ein Präfix `/guides/clubs` träfe den Hub, ein Muster ohne `/stadtteil/` verfehlte die Stadtteilseiten. Der Trockenlauf mit Beispiel je Muster und je Hub ist die Sicherung. Schritt 4 nennt ihn nicht (W2).

## 6. Lücken und 14 Tage

Was eine falsche Seite speichern könnte und im Plan schon begrenzt ist:

- Beispieldaten und Fernpool-Fehler: Hauptdatensatz wirft, Nebenblock bleibt leer. Die leere Nebenzeile gilt bis zur nächsten Erneuerung, nicht 14 Tage als frischer Eintrag; nach `revalidate` 600 stößt der nächste Abruf die Erneuerung an.
- Gescheiterte Erneuerung behält den alten Eintrag.
- Abgelaufenes Event: ein Abruf zeigt noch die alte Fassung (E3, F5 a).

Was 14 Tage falsch bleiben kann, wenn die Umsetzung die offene Regel zu weit liest: eine gespeicherte 404 nach `notFound()`, deren Eintrag weder `event-<id>` noch einen Slug-Tag trägt. Ablehnen und Wiederherstellen verwerfen dann den Eintrag nicht. Spike Punkt 11 misst den Eintrag; die Entscheidungsregel muss den Tag vor `notFound()` setzen und die Wiederherstellungs-Routen nennen (W1).

`permanentRedirect()` auf der Restaurant- und Kneipen-Seite läuft erst nach dem Laden des Orts. Dort ist die ID bekannt, der Seiten-Tag kann vor der Weiterleitung gesetzt werden. Schritt 3 prüft die 308.

## Befunde

### W1 · mittel · Plan Schritt 2 Punkt 11, E4, E5 · Slug-Tag vor `notFound()`

Spike Punkt 11 fragt, was Next speichert, wenn die gespeicherte Komponente `notFound()` wirft. Die Regel danach: Entsteht ein Eintrag ohne ID-Tag, bekommt die Seite einen Slug-Tag, den die Admin-Routen beim Wiederherstellen verwerfen.

Beim `notFound()` ist die ID unbekannt. Der Seiten-Tag `event-seite-<id>` bzw. `ort-seite-<id>` wird erst gesetzt, wenn der Einzel-Lader die ID kennt (E5). Ein 404-Eintrag trägt diese Tags dann nicht. Der Slug steht schon in `params`. Setzt die Umsetzung den Slug-Tag erst nach erfolgreichem Laden, fehlt er dem 404-Eintrag ebenfalls. Wiederherstellen über `events/[id]` (`abgelehnt`) oder über das Protokoll (`event_bearbeiten`) verwirft heute nur den Sammel-Tag. Ohne Slug-Tag am 404-Eintrag bleibt die Adresse bis zu 14 Tage 404, auch wenn Proxy und Datenbank das Event wieder kennen. Der Proxy-Merker für einen Fehltreffer läuft nach 2 Minuten ab (`FEHLT_MS`) und erklärt diese Dauer nicht.

Die Doku sagt nicht, ob Next den 404-Wurf speichert. Punkt 11 misst das. Die Regel für den Fall „Eintrag ohne ID-Tag“ ist unvollständig.

Vorschlag: In Punkt 11 festschreiben, dass der Slug-Tag aus dem URL-Slug gesetzt wird, bevor `notFound()` greift. In E5 die Routen nennen, die ihn beim Wiederherstellen mit `{ expire: 0 }` verwerfen: `events/[id]` und `protokoll` für Events, `orte/[id]` und `protokoll` für Orte. Die Allowlist in E4 erst nach der Messung ergänzen, wie der Plan es schon vorsieht.

### W2 · niedrig · Plan E11 und Schritt 4 · Muster-Test im Trockenlauf

E11 verlangt eine feste Musterliste und einen Trockenlauf mit Beispieladressen je Muster und je Hub. Schritt 4 beschreibt den Trockenlauf ohne diesen Fall. Die Muster selbst sind nicht ausgeschrieben. Die Gruppenregeln in Abschnitt 5 dieses Berichts reichen als Vorlage; ohne Test kann ein zu kurzes Präfix den Hub mitwärmen oder die Stadtteilseite auslassen.

Vorschlag: Schritt 4 um den Muster-Test ergänzen und die Muster einmal ausschreiben, mindestens Hub gegen Detail und `/stadtteile` gegen `/stadtteil/…`.

### W3 · niedrig · Plan F4, E10, E11 · drei Mengenangaben

F4 nennt etwa 80 Minuten. E11 nennt ≈ 3.000 Detailseiten und ≈ 75 Minuten. E10 rechnet den Speicher mit 3.300 Adressen. Die Größenordnung ist dieselbe, die Sätze sind nicht angeglichen.

Vorschlag: E10 und den Fragetext von F4 auf die Zahl in E11 ziehen oder die Abweichung als Rundung kennzeichnen. Die Antwort zu F4 bleibt gültig.

### W4 · niedrig · Plan Schritt 3 und Abschnitt 7 · Tests und Abnahme

Schritt 3 nennt den Vergleichstest für Orte, nicht den Event-Vergleich aus E5. Die Abnahme nennt ihn. Die Live-Abnahme verlangt keine ferne Event-Seite und kein Wiederherstellen nach einer Ablehnung. Spike Punkte 2, 9 b und 11 decken das lokal.

Vorschlag: Schritt 3 um den Event-Vergleich ergänzen. In der Abnahme eine ferne Event-Seite und, falls Punkt 11 einen Eintrag findet, einmal Wiederherstellen nach Ablehnung aufnehmen.

### W5 · niedrig · Plan Abschnitt 2 · `connection()` bei Weihnachtsmärkten

Abschnitt 2 nennt `connection()` für „heute geöffnet“ bei Guide-Details und Weihnachtsmärkten. Die Guide-Details rufen `Oeffnungszeiten` mit `connection()` (`web/components/ort-detail.tsx` Zeile 51). Die Weihnachtsmarkt-Detailseite rechnet den Zustand schon im Browser (`web/components/wm-zustand.tsx`). `connection()` steht auf der Übersicht (`web/app/guides/weihnachtsmaerkte/page.tsx` Zeile 328), und die bleibt außerhalb des Plans. E3 sagt für die Details bereits „keine Uhr“.

Vorschlag: Abschnitt 2 auf die Guide-Details beschränken und die Weihnachtsmarkt-Übersicht als Grund nennen, warum der Hub dynamisch bleibt.

### W6 · niedrig · Plan E5 · Reihen-Seite und Tag `events`

E5 sagt, die Reihen-Seite trage über die innere Grenze den Sammel-Tag `events`. `reiheLaden` setzt heute kein `cacheTag` (`web/lib/reihen.ts` Zeilen 27–30). Den Tag `events` trägt die Seite über `rahmenDaten()`, sobald der Rahmen den Pool lädt, und über jeden weiteren Lader mit diesem Tag. Die Folge „andere Seite, etwa 10 Minuten“ bleibt richtig, solange `rahmenDaten()` den Pool lädt.

Vorschlag: Den Satz auf `rahmenDaten()` beziehen oder `reiheLaden` ausdrücklich mit Tag `events` versehen.

## Zu den Prüffragen

1. Anhang H: Die Zeilen der Runden 8 und 9 und die übrigen Zeilen der Runde 10 sind eingearbeitet. Offen ist die Slug-Tag-Regel aus Spike Punkt 11 (W1).
2. Der Plan ist im Schnitt widerspruchsfrei. Verschiedene Zahlen und fehlende Verweise stehen in W2–W4 und in Abschnitt 2 dieses Berichts.
3. Die Quelltext-Aussagen zu äußerer Lebensdauer, Tag-Weitergabe, `{ expire: 0 }` und behaltenem Eintrag stimmen. Zu `notFound()` und `permanentRedirect()` innerhalb von `"use cache"` gibt die Doku keine Speicherregel; Punkt 11 und Schritt 3 messen das.
4. Event-Einzel-Lader, Bremse, Proxy und Build-Dauer treffen den Code. Die Slug-Tag-Regel ist unvollständig (W1).
5. Die Vorwärm-Regel passt zu den Sitemap-Gruppen. Die Musterliste fehlt als ausgeschriebener Text; der Trockenlauf in Schritt 4 nennt den Muster-Test nicht (W2).
6. Eine gespeicherte 404 ohne ID- und ohne Slug-Tag kann nach dem Wiederherstellen 14 Tage stehen bleiben. Die übrigen Fehlerpfade werfen oder begrenzen die alte Fassung auf die nächste Erneuerung.

## Gesamteinschätzung

Runde 10 schließt Fernpool, Vorwärm-Gruppen, Bremse und Proxy. Der Event-Einzel-Lader ist gegen `eventLaden` festgelegt. Offen bleibt, wie ein gespeicherter 404-Eintrag beim Wiederherstellen wieder verschwindet. Solange die Slug-Tag-Regel den Tag nicht vor `notFound()` setzt und die Admin-Routen nicht nennt, kann eine wiederhergestellte Event- oder Ortsseite 14 Tage 404 bleiben.

umsetzungsreif: nein
