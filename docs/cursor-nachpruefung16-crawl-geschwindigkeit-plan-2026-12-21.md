# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runden 18 und 19)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 19; Anhang O und P, E2, E4 „Fehler beim Laden“ mit der Metadaten-Tabelle, E5 „V1“ und K3, E10, E13, E14, Schritte 2/3/6, Abschnitte 3 und 7, dazu der übrige Plan auf Widersprüche), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung15-crawl-geschwindigkeit-plan-2026-12-21.md`. Code im Worktree und, für H1, der Hauptbranch `origin/claude/setup-project-structure-5QNOf` nach `git fetch` (Merge-Basis `8f62ed9`, Hauptbranch `cc7bd6f`, 20 Commits voraus). Geprüft unter anderem `web/lib/pfad-pruefung.ts`, `web/proxy.ts`, `web/lib/seo-entscheidungen.ts`, die `generateMetadata` der Gruppen 1–4, die Admin-Routen und `database/admin_events_2026-11-23.sql`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. H1–H4, V1 und AD1–AD7

| Befund | Stand | Was noch fehlt |
|---|---|---|
| H1 Branch hinter dem Hauptbranch | erledigt | Schritt 2 beginnt mit dem Merge, danach Zeilenangaben neu bestätigen. E14 verlangt den Merge vor jeder Etappe. E13 nimmt `/ausstellungen` aus den Gruppen 1–4 und lässt Schritt 0 sie mitmessen. Der Event-Vergleichstest nennt das laufende mehrtägige Event und `ganztaegig`. Der Schritt-0-Text selbst nennt `/ausstellungen` noch nicht (AE1). |
| H2 Livegang-Reihenfolge | erledigt | E14: Etappe A Gruppe 1 mit allen gemeinsamen Bausteinen, Etappe B Gruppen 2–4, Etappe C Vorwärmen. Schritte 2, 3 und 6 folgen dem. |
| H3 Startmenge | erledigt | E2 nimmt die Sätze aus denselben Funktionen wie die Sitemap, Pfade über `eventPfad`/`kategorieAusDb`. `normalisieren` setzt die Website-Kategorie (`daten.ts` Zeile 82), die Sitemap schreibt `e.kategorie` (`sitemap.ts` Zeile 224). Test: jede Startmengen-Adresse steht in der Teil-Sitemap. |
| H4 Speicher vergangener Events | erledigt | E10: ≈ 50–70 MB je Woche, Größe ins Vorwärmen-Log, Warnung über 3 GB. |
| V1 Proxy-Merker für Events | erledigt | E5 beschreibt `eventsZwischenspeicherVerwerfen()` nach dem Muster der Orte, Präfix `event:`, Aufruf in jeder Route, die `event-<id>` verwirft. Ziel und Abnahme (Kategorie-Wechsel, Wiederherstellen ohne Wartezeit) sind angepasst. Die SEO-Tabelle bleibt der benannte 10-Minuten-Fall. |
| AD1 Metadaten ohne Wurf-Regel | erledigt | E4 hat die Metadaten-Tabelle und den Test. Jedes `…MetaDaten` wirft bei nicht ladbarem Hauptdatensatz. |
| AD2 Slug-Tag-Test | erledigt | E4 Test begrenzt den Slug-Tag auf die Gruppen 1–3. |
| AD3 Club in der Pool-Prüfung | erledigt | Pool-Regel nennt Club, `AehnlicheClubs` und `naechsteEvents` über `poolLadbar`. Schritt 3 prüft den Club mit. |
| AD4 K3 ohne Guide-Details | erledigt | K3 nennt Club-, Restaurant- und Kneipen-Details mit `OrtProgramm`. |
| AD5 Spike-Bestätigung | erledigt | Punkt 1 ist Voraussetzung, Punkt 4 steht in der Bestätigung, Punkt 12 entscheidet nur die Startmenge. |
| AD6 Wurf im `Tagesplaner` | erledigt | E4 setzt den Wurf in die Route `/tag/[datum]`. `/heute`, `/morgen` und die Startseite behalten den weichen Pfad. |
| AD7 Kategorie-Wechsel | erledigt | Durch V1 gelöst. Ziel nennt den Kategorie-Wechsel, die Abnahme prüft neue und alte Adresse. |

### Hauptbranch

Der Abstand ist weiter 20 Commits. Der Plan Ausstellungen ändert die von H1 genannten Dateien: Event-Seite (`ganztaegigAnzeigen`), `daten.ts` (Spalte `ganztaegig`), `events/[id]` und `protokoll` (dieselbe Spalte), `rahmen.tsx` (Link `/ausstellungen` im Kopf), `proxy.ts` (Bremse und Matcher nur für `/ausstellungen`), `sitemap-gruppen.ts` (Adresse `/ausstellungen`). Dazu kommen Hilfsdateien derselben Änderung: `datum.ts`, `typen.ts`, `landing-listen.ts`, `landing-texte.ts`, `termine.ts`, `ableitungen.ts`, `admin/events.ts`, `rueckgaengig.ts`, Admin-Oberfläche, `/wochenende`.

`ganztaegigAnzeigen` liest keine Uhr. `/ausstellungen` liest den Event-Pool, keine `searchParams` und kein `connection()`. Der Proxy entscheidet Event-Adressen weiter nur über `event:slug:` und `event:id:`. Keine dieser Änderungen kippt eine Annahme zu Cache-Grenze, Tags, Proxy-Merker oder Startmenge. Nach dem Merge gelten die Zeilenangaben des Plans neu; das steht in Schritt 2.

## 2. Metadaten-Tabelle (AD1)

Jedes `generateMetadata` der Gruppen 1–4 ist erfasst:

| Route | heutige Metadaten | in der Tabelle |
|---|---|---|
| `/event/[kategorie]/[slug]` | `eventLaden`, Pool für `heute` und noindex nach 30 Tagen | `eventMetaDaten` |
| `/orte/[slug]` | Einzelzeile, Programm; `programm.fehler`/`listeFehler` → `noindex` (Zeilen 90–91) | Orts-/Guide-Details, Programm genannt |
| Restaurant, Kneipe | `ortLaden`; bei `null` „Nicht gefunden“ | Orts-/Guide-Details, Wurf beim Einzel-Lader |
| Club | `clubLaden`; `noindex` aus Stufe und Hauptseite des geladenen Orts, nicht aus dem Pool | dieselbe Zeile |
| Spielplatz | `spielplatzLaden`; `noindex` aus `ortIndexierbar(ort)` | dieselbe Zeile |
| Weihnachtsmarkt | `weihnachtsmarktLaden`, `saisonTag` nur für das Jahr im Titel; `noindex` aus `istIndexierbar(ort)` | dieselbe Zeile |
| `/reihe/[slug]` | `reiheLaden`; `null` → „Reihe nicht gefunden“ | eigene Zeile |
| Kategorie, Unterkategorie, Stadtteil, Tag, Guide-Stadtteil | Pool bzw. Fernpool bzw. `hubOrte` | eigene Zeilen |

Kein `generateMetadata` der Gruppen 1–4 bildet `noindex` oder eine Trefferzahl aus einem Nebenblock. Der Pool auf Club-, Restaurant-, Kneipen- und Spielplatz-Details speist nur Seitenblöcke (`AehnlicheClubs`, „Events in der Nähe“, „Familien-Events“). Die Orts-Metadaten lesen das Programm; das ist Hauptinhalt, und die Tabelle verlangt dort den Wurf. Die Sammelzeile „Orts-/Guide-Details“ reicht, weil keine dieser Guide-Metadaten einen zweiten Datensatz lädt.

Die Regel gilt für jedes `…MetaDaten`. Der Test „je `…MetaDaten`“ deckt die Guide-Details mit ab, auch wo der Ausfall heute nur den Titel „Nicht gefunden“ setzt.

## 3. V1 Proxy-Merker

`orteZwischenspeicherVerwerfen()` setzt einen Stand in `globalThis` (`pfad-pruefung.ts` Zeilen 103–116). `gemerkt` verwirft einen Eintrag, dessen Schlüssel mit `ort` beginnt und der vor diesem Stand entstand (Zeile 122). Dasselbe Muster für Events ist machbar: eigener Stand, ungültig für Schlüssel mit Präfix `event:`.

Eine Event-Adresse entscheiden genau diese gemerkten Schlüssel:

- `event:slug:<slug>` (`eventLaden("slug", …)`, Zeile 180): 404, wenn das Event fehlt oder abgelehnt ist; 308, wenn die Kategorie im Pfad nicht passt.
- `event:id:<uuid>` (`eventLaden("id", …)`): Altlink `/event/<uuid>`, 308 auf `eventPfad`.

Der Präfix `event:` trifft beide. `event:id:` muss mit verworfen werden, sonst zeigt der Altlink nach einem Kategorie-Wechsel bis zu 10 Minuten auf die alte Adresse.

Reihen nutzen `reihe:<slug>` (`reiheVorhanden`, Zeile 190). Der Wert ist nur, ob die Reihe in `reihen` steht. Eine Admin-Änderung an einem Event legt keine Reihe an und löscht keine. Die Reihen-Seite bleibt auch ohne kommenden Termin erreichbar. `reihe:` entscheidet keine Event-Adresse und muss für V1 nicht fallen. Eine neue Reihe entsteht in der Pipeline; der Fehltreffer von 2 Minuten bleibt wie heute.

Die SEO-Weiterleitung einer Dublette liegt nicht in diesem Merker. `admin_dublette_zusammenlegen` schreibt `event_seo_entscheidungen` (`admin_events_2026-11-23.sql` Zeilen 92–97). Der Proxy liest diese Tabelle zuerst (`proxy.ts` Zeile 124), Zwischenspeicher 10 Minuten (`seo-entscheidungen.ts` Zeile 72). Bis dahin liefert die Dublette 404 statt 301. Der Plan lässt das unverändert und schreibt es in V1. Das ist vollständig gegenüber dem heutigen Verhalten.

`orteZwischenspeicherVerwerfen()` bleibt in `orte/[id]` und `protokoll`, wo es heute steht. V1 kommt in jede Route dazu, die `event-<id>` verwirft, auch in die Orts-Fälle `zuordnung_loesen`, `schliessen` und `zusammenlegen`.

## 4. E14 Etappe A

Gruppe 1 kann mit Etappe A allein live gehen.

Ohne die gemeinsamen Bausteine würde `revalidateTag("events", { expire: 0 })` jede gespeicherte Event-Seite kalt machen, weil der Seiteneintrag `events` und `orte` trägt. Etappe A stellt alle sieben Admin-Routen um: Sammel-Tags mit `'max'`, Einzel-Tags der geänderten ID mit `{ expire: 0 }`, Orts-Fälle eingeschlossen, weil Event-Seiten über K3 `ort-<id>` tragen. `sammelTagNotfall` bleibt der einzige Weg, `events`/`orte` mit `{ expire: 0 }` zu verwerfen. Die Magazin-Routen verwerfen `magazin-verweise` mit `'max'`; die Event-Seite lädt `magazinVerweiseLaden` und trägt `magazin` nicht mehr. `rahmenDaten()` hängt am selben Deploy, sonst bliebe der Rahmen auf der Event-Seite außerhalb der äußeren Grenze.

Die geänderte Event-Seite bleibt damit beim nächsten Abruf aktuell: `event-<id>`, `event-seite-<id>` und der Slug-Tag fallen, die Einzel-Lader in `web/lib` tragen dieselben Tags, V1 leert den Proxy-Merker. Eine andere Event-Seite bleibt nach `'max'` schnell. Die Live-Abnahme der Etappe A prüft Gruppe 1; die Orts-, Guide- und Listenfälle in Abschnitt 7 gehören zu Etappe B. Das Vorwärmen ist Etappe C; bis dahin ist der erste Abruf einer Adresse der langsame, wie E11 es für Tage nach einem Deploy schon sagt.

Noch nicht umgestellte Seiten lesen weiter ihre Daten-Lader. `'max'` auf `events`/`orte` lässt den nächsten Abruf die bisherige Lader-Fassung sehen und stößt die Erneuerung an, statt wie heute mit `{ expire: 0 }` sofort neu zu laden. Die gespeicherte Event-Seite ist davon nicht betroffen. Gruppe 1 bleibt der Gegenstand der Frage.

## 5. Widersprüche und ältere Befunde

H1–H4, V1 und AD1–AD7 sind eingearbeitet. Aus den Runden 1–17 bleibt kein Befund hoch oder mittel offen. E9 („jede Routen-Gruppe ein eigener Commit“) und E14 (Etappe A nimmt die gemeinsamen Bausteine zu Gruppe 1) widersprechen sich nicht: Etappe B verlangt weiter einen Commit je Gruppe.

## Befunde

### AE1 · niedrig · Schritt 0, Zeilen 614–615 · `/ausstellungen` fehlt im Messtext

E13 und die Tabelle zu H1 sagen, Schritt 0 misst `/ausstellungen` mit. Der Schritt selbst nennt nur „je Routen-Typ nach E1“. E1 wurde vor der Seite geschrieben und zählt `/heute`, `/ausblick` und die Detailrouten, nicht `/ausstellungen`.

Die Messung kann die Seite trotzdem aufnehmen, weil E13 sie nennt. Der Schritttext allein führt sie nicht.

Vorschlag: In Schritt 0 `/ausstellungen` als mitzumessende Seite nennen, mit dem Vermerk, dass sie nicht umgestellt wird.

## Zu den Prüffragen

1. H1–H4, V1 und AD1–AD7 sind richtig eingearbeitet. Der Hauptbranch ist weiter 20 Commits voraus. Die zusätzlichen Dateien des Plans Ausstellungen ändern keine Annahme zu Cache, Tags, Proxy oder Startmenge, die H1 nicht schon über den Merge abfängt. `/ausstellungen` steht in E13; der Schritt-0-Text nennt sie nicht (AE1, niedrig).
2. Die Metadaten-Tabelle deckt jedes `generateMetadata` der Gruppen 1–4 ab, einschließlich Restaurant, Kneipe, Club, Spielplatz, Weihnachtsmarkt und Reihe. Keine dieser Metadaten bildet `noindex` oder eine Zahl aus einem Nebenblock.
3. `eventsZwischenspeicherVerwerfen()` ist nach dem Muster der Orte machbar. Für Event-Adressen reichen die Schlüssel `event:slug:` und `event:id:`; der Präfix `event:` trifft beide. `reihe:` entscheidet keine Event-Adresse. Die SEO-Tabelle bleibt der bewusst unveränderte 10-Minuten-Fall der Dublette.
4. Ja. Etappe A enthält die Admin-Umstellung, die Einzel-Tags, `rahmenDaten()`, die Magazin-Verweise und V1. Eine Admin-Änderung macht die gespeicherten Event-Seiten dann nicht gemeinsam kalt, und die geänderte Event-Seite bleibt beim nächsten Abruf aktuell.
5. Kein neuer Widerspruch hoch oder mittel. AE1 ist niedrig. Aus allen Runden bleibt kein Befund hoch oder mittel offen.

## Gesamteinschätzung

Runde 19 schließt die Metadaten-Lücke, und Runde 18 schließt Merge, Livegang-Etappen und den Proxy-Merker. Gruppe 1 kann mit Etappe A allein live gehen. Offen bleibt nur, `/ausstellungen` im Text von Schritt 0 zu nennen.

umsetzungsreif: ja
