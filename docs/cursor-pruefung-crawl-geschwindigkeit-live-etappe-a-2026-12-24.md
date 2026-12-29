# Cursor-Prüfung: Live-Stand Crawl-Geschwindigkeit Etappe A

Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Abschnitt 3, E2, E4, E5, E11, E15, E16, Abschnitt 7, Historie ab „23.12.2026 – Etappe A live“ einschließlich L1 und L2, Anhang U), `docs/handoff/crawl-geschwindigkeit.md`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`. Live ist `https://diesdas.events`, Stand `b1ea15e` auf `origin/claude/setup-project-structure-5QNOf`. Etappe A kam mit `43de76d`; `git log 43de76d..origin/claude/setup-project-structure-5QNOf` zeigt nur spätere Orte- und Clubs-Commits. `web/cache-speicher.cjs`, `web/deploy/`, `.github/workflows/deploy.yml`, die Event-Seite, `web/lib/daten.ts`, `web/next.config.ts` und `web/lib/sitemap-gruppen.ts` sind zwischen `43de76d` und dem Live-Stand unverändert. Der Karten-Worker trägt `Last-Modified: Wed, 23 Dec 2026 14:21:32 GMT` (Deploy `b1ea15e`, 15:21 Uhr deutscher Zeit).

Die Live-Abrufe dieser Prüfung liefen am 29.12.2026 von außen, nur lesend, mit mindestens 1,2 s Abstand, Kennung `DDD-Cursor-Livepruefung`. Der Dateiname trägt das im Auftrag genannte Datum. Kein Code, kein Plan, kein Commit, keine schreibende Aktion auf der Website oder in der Datenbank.

## Stichprobe am 29.12.2026

Sechs Tage nach dem letzten Deploy. Die geprüften Event-Seiten waren bereits gespeichert: erster Abruf `STALE`, zweiter `HIT`. Einen kalten `MISS` hat diese Stichprobe nicht erneut ausgelöst.

| Prüfung | Ergebnis |
|---|---|
| Startmenge, erste Adresse der heutigen Sitemap `events`: `/event/kultur/raus-ins-museum-rein-in-deine-sammlung-k20-kunstsammlung-nordrhe-2025-08-12` | `STALE`, danach `HIT` in 70 ms. Kopf genau `s-maxage=600, stale-while-revalidate=1209000`. H1 „Raus ins Museum! Rein in Deine Sammlung“, JSON-LD `Event`, Canonical gleich der Adresse, `index, follow`. Rahmen mit Kategorie-Zahlen und Fußzeile. |
| Außerhalb der ersten 50: `/event/outdoor/weihnachtspromenade-treffpunkt-rheinwerft-2026-12-30` und `/event/kultur/der-deutsche-fotobuchpreis-26-27-ausstellung-stadtbuechereien-duesseld-2026-12-08` | Beide `STALE`, danach `HIT` (Weihnachtspromenade 78 ms, Fotobuchpreis 77 ms). Gleicher Kopf, H1, JSON-LD. Weihnachtspromenade mit `superEvent` (`@type` `EventSeries`, `@id` `https://diesdas.events/reihe/weihnachtspromenade-treffpunkt-rheinwerft`) und Block „Ähnliche Events“. |
| Ferne Seite aus `ausblick`: `/event/sonstiges/one-vision-of-queen-feat-marc-martel-mitsubishi-electric-halle-2027-03-04` und `/event/musik/heilung-mitsubishi-electric-halle-2027-12-14` | Queen: `STALE`, danach `HIT` in 78 ms. H1, Datum, 19:30 Uhr, Halle, JSON-LD `startDate` 2027-03-04T19:30:00+01:00, `BreadcrumbList`. „Ähnliche Events“ fehlt; in der Sitemap `ausblick` steht im Fenster ±7 Tage kein zweites Event der Kategorie `sonstiges`. Heilung: `STALE` in 130 ms, danach `HIT` in 107 ms, H1, JSON-LD, „Ähnliche Events“. |
| Datenpaket | `RSC: 1` auf die Startmengen-Seite: Weiterleitung 307 auf `?_rsc=`, danach `HIT` in 91 ms, `Content-Type: text/x-component`, gleicher Kopf, Titel und JSON-LD im Paket. |
| Proxy | Unbekannter Slug `/event/musik/gibt-es-nicht-cursor-live-2026-12-29`: HTTP 404, `no-store`. Falsche Kategorie `/event/musik/weihnachtspromenade-treffpunkt-rheinwerft-2026-12-30`: HTTP 308 auf `/event/outdoor/…`. |
| Vergangenes Event | 10.11.2026 „DIE MÖWE“: Hinweis „Dieses Event hat bereits stattgefunden.“, `noindex, follow`, kein Canonical. 25.12.2026: derselbe Hinweis, noch `index, follow` (unter 30 Tagen). |
| robots.txt und Karte | HTTP 200, `Disallow: /karte/`. `/karte/region.pmtiles` HTTP 200, `Cache-Control: public, max-age=86400`. Worker HTTP 200, `public, max-age=0`. |
| Beispieldaten | Auf Startseite und den geprüften Event-Seiten kein Hinweistext. Startseite weiter `private, no-store`. |
| Sitemaps | Index und alle zehn Teile HTTP 200. Heute `events` 1.490 und `ausblick` 669 Adressen (Historie vom 23.12.: 1.320 und 610). |

Die Angaben der Historie zu Kopf, H1, JSON-LD, `superEvent`, Proxy, noindex, robots.txt, Kartendatei, fehlendem Beispieldaten-Hinweis und Sitemap-Status halten in dieser Stichprobe. Die Zeiten 410–599 ms (`MISS`) und 18–90 ms (`HIT`) vom 23.12. lassen sich sechs Tage später nicht nachmessen, weil die Seiten schon liegen. Die heutigen `HIT`-Zeiten von außen liegen bei 70–107 ms, `robots.txt` bei 57–59 ms.

## Zu den sechs Fragen

1. Die Live-Ergebnisse der Historie stimmen, soweit sie sich am 29.12. wiederholen lassen. Abweichung nur bei den Adresszahlen der Sitemaps, weil das 60-Tage-Fenster weitergelaufen ist.
2. Die Deutung der zwei `MISS` ist als Mechanismus schlüssig. Sie deckt den Abnahmepunkt „nach einem weiteren Deploy“ nicht vollständig (LV2).
3. 144 ms liegt im Ziel, 300 ms liegt darüber. Der Abzug von `robots.txt` 67–107 ms macht daraus keine belastbare Serverzeit (LV1).
4. L1 und L2 sind richtig eingeschätzt. Beide Vorschläge sind nur unter den Bedingungen in LV4 und LV5 sicher.
5. Die Historie nennt Tag-Datei je Build-Ordner, veraltete Rahmenzahlen in der `STALE`-Antwort, den ungemessenen Wächter-Neustart und die 50-MB-Grenze nicht als eigene Live-Risiken (LV6–LV8).
6. Die Liste „Admin-Teil, Neustart“ ist gegen Abschnitt 7 unvollständig (LV3).

## Befunde

### LV1 · mittel · Historie 24.12., Plan Z. 1891–1894 · Abschnitt 3 Z. 50–51 · Abschnitt 7 Z. 761–764

Der seltene Abruf am 24.12. lieferte zwei `STALE`-Werte, 144 ms und 300 ms. Das Ziel ist TTFB ≤ 150 ms. Eine der zwei Seiten erreicht es. Die Historie stellt `robots.txt` mit 67–107 ms daneben, zerlegt die 144 ms und 300 ms aber nicht. `robots.txt` ist 225 Byte und selbst `HIT`; eine Event-Seite ist rund 80 KB und kann zusätzlich den kalten Proxy-Merker (`TREFFER_MS` 10 Minuten) und das Lesen von der Platte enthalten. Ein Abzug der robots-Zeit von der Event-Zeit ist deshalb keine Serverzeit. Am 29.12. lagen `robots.txt` bei 57–59 ms, ein `STALE`-Abruf bei 130 ms und ein anderer bei 193 ms, die folgenden `HIT`-Abrufe bei 70–107 ms. Auch diese `STALE`-Werte sind von außen gemessen und nicht je Anteil zerlegt. Die Historie nennt die vier Adressen nicht.

Vorschlag: Auf dem Server gegen `127.0.0.1:3847` messen, Adressen nennen, dieselbe Verbindung für `robots.txt` und die Event-Seite verwenden, und den seltenen Abruf nach mehr als einer Stunde ohne weiteren Abruf wiederholen. DNS, TLS und die Übertragung getrennt ausweisen. Die Werte dem Auftraggeber mit dieser Zerlegung vorlegen. Das Ziel ≤ 150 ms bleibt offen, bis diese Messung vorliegt.

### LV2 · mittel · Historie 24.12., Plan Z. 1885–1890 · Abschnitt 7 Z. 765–766 · `.github/workflows/deploy.yml` Z. 397–416 · `web/node_modules/next/dist/build/index.js` Z. 625–632

Die zwei `MISS` (619 ms und 1.057 ms) passen zum Deploy-Ablauf. Nach `43de76d` liefen `6b9715f` und `b1ea15e`. Der Deploy baut in den gerade inaktiven Ordner. `next build` leert diesen Ordner bis auf `cache`, `dev`, `diagnostics`, `lock` und `trace`. Die zur Laufzeit erzeugten Seiten des vorherigen Lebens dieses Ordners sind danach weg. Eine Adresse, die seit `b1ea15e` niemand abgerufen hat, kommt beim nächsten Abruf als `MISS`. Am 29.12. waren die hier geprüften Seiten `STALE` oder `HIT`; das passt dazu, dass seit `b1ea15e` kein weiterer Deploy lief und die Seiten innerhalb der 14 Tage liegen.

Der Absatz schließt daraus „Erfüllt“ für den Abnahmepunkt „nach einem weiteren Deploy“. Dieser Punkt verlangt drei Dinge: eine Adresse der Startmenge ist sofort `HIT`; eine nur zur Laufzeit erzeugte Adresse liefert beim ersten Abruf die volle Seite; ab dem zweiten Abruf ist sie `HIT`. Der Absatz nennt weder die vier Adressen noch den zweiten Abruf der zwei `MISS`-Seiten noch einen Startmengen-Abruf am 24.12. Die Live-Prüfung vom 23.12. lag vor den beiden späteren Deploys.

Vorschlag: Den Punkt „nach einem weiteren Deploy“ erst als erfüllt führen, wenn nach einem Deploy die Startmenge sofort `HIT` ist und eine benannte Laufzeit-Adresse beim ersten Abruf die volle Seite und beim zweiten `HIT` liefert. Die zwei `MISS` vom 24.12. als Beleg für den kalten ersten Abruf stehen lassen.

### LV3 · mittel · Historie Plan Z. 1900–1901 · `docs/handoff/crawl-geschwindigkeit.md` Z. 20–21 · Abschnitt 7 Z. 754–806

Die Historie nennt als noch offen für Gruppe 1: Admin-Änderung an einem Event, Kategorie-Wechsel, Ablehnen und Wiederherstellen, `zuordnung_loesen`, Magazin-Korrektur, Neustart ohne Deploy. Das Handoff fasst dasselbe als „Admin-Teil“ und führt den seltenen Abruf in einer eigenen Zeile. Gegen Abschnitt 7 fehlen in dieser Offen-Liste:

- Seltener Abruf: Ziel ≤ 150 ms am 24.12. nur bei einer von zwei Seiten erreicht (LV1).
- Vorwärmen: Abschnitt 7 verlangt den Lauf, das Log, den Abbruch bei Deploy und den Morgen nach dem ersten geplanten Lauf. E11 und Etappe C sind nicht gebaut; im Worktree gibt es kein `vorwaermen`.
- Karte: `Disallow: /karte/` und `max-age=86400` sind geprüft. Die URL-Prüfung „Live-Test“ einer Guide-Seite in der Search Console steht in der Historie nicht.

Bereits in der Historie vom 23.12. als geprüft geführt und in dieser Stichprobe erneut gesehen: erster und zweiter Abruf, Datenpaket, Rahmen, unbekannter Slug, vergangenes Event, Inhalt der Stichprobe, Magazin-Block soweit die Historie ihn nennt, ferne Event-Seite, Karten-Datei. Guide-Details und Orts-Seite gehören zu Gruppe 2, nicht zu dieser Offen-Liste von Gruppe 1. `npm test`, `tsc` und ESLint sind keine Live-Abrufe; die Historie vom 23.12. nennt den Deploy-Lauf grün.

Vorschlag: Die Offen-Liste um den seltenen Abruf, das Vorwärmen und den Search-Console-Live-Test der Karte ergänzen. Die Admin-Punkte und den Neustart dort lassen.

### LV4 · mittel · Historie L2, Plan Z. 1904–1912 · `deploy.yml` Z. 76–77, Z. 397–416 und Z. 437–472 · `website.sh` Z. 71–111 · `cache-speicher.cjs` Z. 105–107

L2 ist richtig eingeschätzt. Beide Ordner `.next-a` und `.next-b` bleiben liegen. Der inaktive Ordner behält seine Laufzeit-Seiten, bis der nächste Build ihn leert. `next build` lässt `cache` stehen und räumt abgelaufene Seiteneinträge nicht gesondert ab. Das Deploy-Log schreibt `df -h` und `du` der Build-Ordner; der freie Platz war bei der Historie von außen nicht abgelesen. Die Rechnung ≈ 236 KB je Seite stammt aus dem Spike; diese Prüfung hat den Serverplatz nicht neu gemessen. Seit dem 23.12. sind die Sitemaps `events` und `ausblick` zusammen 2.159 statt rund 1.930 Adressen.

Der Vorschlag, `server/route-cache` des nicht aktiven Ordners beim Deploy zu leeren, ist nur unter diesen Bedingungen sicher:

- Erst leeren, nachdem `next-ordner` auf den neuen Ordner zeigt und die neue Website geantwortet hat. Vor dem Umschalten ist der bisher aktive Ordner der Rückfall. `website.sh` weicht aus, wenn der gewünschte Ordner keine `BUILD_ID` hat, und der Deploy setzt bei fehlender Antwort `next-ordner` auf den vorherigen Ordner zurück. Ein vorher geleerter Rückfall-Ordner liefert dann nur noch die Startmenge.
- Nur `server/route-cache` des Ordners leeren, der nach dem erfolgreichen Umschalten inaktiv ist. Den aktiven Ordner und dessen laufenden Prozess nicht anfassen.
- `<distDir>/cache` stehen lassen. Dort liegt `ddd-verworfene-tags.json`. `next build` erhält `cache` ausdrücklich.
- `BUILD_ID`, `server/app` und die übrigen Build-Dateien stehen lassen, sonst ist der Ordner kein Rückfall mehr.
- Das Leeren in `deploy.yml` nach der Antwortprüfung eintragen, nicht in `website.sh`: der Wächter startet denselben Ordner neu und soll die gespeicherten Seiten behalten.

Auch danach wächst der aktive Ordner im Betrieb weiter. Das Leeren begrenzt den inaktiven Ordner, nicht den laufenden. Vor Etappe B den freien Platz aus dem vorhandenen `df -h` im Deploy-Log ablesen.

### LV5 · niedrig · Historie L1, Plan Z. 1895–1899 · E11 Z. 493–507 · F4

L1 ist richtig. Jeder Deploy startet den neu gebauten Ordner. Darin liegen nur die 50 Seiten der Startmenge. Jede andere Event-Seite ist beim ersten Abruf wieder kalt. Das nächtliche Vorwärmen aus E11 hilft bis zum nächsten Deploy am Tag. Den alten Seitenordner in den neuen Build zu übernehmen, bleibt ausgeschlossen: die gespeicherten Seiten verweisen auf die Dateien ihres Builds.

Der Vorschlag, nach jedem Deploy vorzuwärmen, ist in F4 und E11 bereits verworfen, weil ein Lauf an Tagen mit vielen Deploys vom nächsten Deploy abgebrochen würde. Etappe C und der Workflow fehlen noch. Soll der Vorschlag trotzdem gelten, braucht er eine neue Entscheidung gegen F4, dieselbe `concurrency`-Gruppe `website-server` wie der Deploy, Start erst nach erfolgreichem Umschalten, Abbruch wenn ein neuer Deploy beginnt, Abruf nur der Live-Website, eine Anfrage gleichzeitig und die heutige Menge der Event-Adressen. Ein Vorwärmen während des Builds oder gegen den noch aktiven alten Ordner wärmt den falschen Stand.

### LV6 · niedrig · `web/cache-speicher.cjs` Z. 27–29, Z. 59–63, Z. 86–107 · E15 · Deploy A/B

Jeder Build-Ordner hat seine eigene Tag-Datei unter `<distDir>/cache/ddd-verworfene-tags.json`. Nach einem Deploy startet der Prozess den anderen Ordner und lädt dessen Tag-Datei aus dem vorherigen Leben dieses Ordners. Einträge bleiben 15 Tage. Frisch gebaute Seiten sind jünger als diese alten Zeitstempel; die frühere Code-Prüfung hat festgehalten, dass solche Tags die neuen Seiten nicht treffen. Die Historie vom 23./24.12. nennt diesen Ordnerwechsel nicht. Die Aufbewahrung von 15 Tagen begrenzt das Wachstum; eine unbegrenzte Tag-Datei folgt aus dem Code nicht. Von außen ist die Dateigröße nicht sichtbar.

Vorschlag: Beim nächsten Deploy im Website-Log die Zeile „Seiten-Speicher: … verworfene Tags … übernommen“ prüfen und die Größe beider Tag-Dateien notieren. Die Tag-Datei beim Aufräumen aus LV4 nicht löschen.

### LV7 · niedrig · Abschnitt 3 Z. 54 · E4 · `web/app/event/[kategorie]/[slug]/page.tsx` Z. 80–81 und Z. 109 · Stichprobe 29.12.

Die gespeicherte Seite nimmt `heute` aus dem Pool und die Rahmenzahlen aus `rahmenDaten()`. Nach `revalidate` 600 liefert der nächste Abruf die alte Fassung (`STALE`) und stößt die Erneuerung an. Am 29.12. zeigte der erste Abruf der fernen Queen-Seite die Kategorie-Zahlen 116, 20, 19, 21, 5. Nach der Erneuerung zeigten dieselbe Seite und die übrigen Stichproben 118, 20, 14, 26, 4. Ein seltener Abruf kann damit Rahmenzahlen und Texte ausliefern, die vom Abrufzeitpunkt abweichen. Die Historie hat die seltenen Abrufe nur auf Kopf und Zeit geprüft.

Vorschlag: Beim seltenen Abruf zusätzlich eine Zahl im Rahmen und einen vom Datum abhängigen Text mit dem Abruf taggleich vergleichen. Die Abweichung der ersten `STALE`-Antwort gehört zur Entscheidung über E4, nicht in die Zeitmessung allein.

### LV8 · niedrig · Abschnitt 7 Z. 772 · E15 Z. 585–596 · `config-shared.js` Z. 102 · Historie Z. 1900–1901

Nach mehr als 10 Minuten und nach sechs Tagen kamen die Stichproben als `STALE` oder `HIT` von der Platte. Das spricht dafür, dass die gespeicherten Seiten den Arbeitsspeicher-Takt überstehen. Ob ein Neustart durch den Wächter dieselben Seiten als `HIT`/`STALE` lässt und ob die Verdrängung an der Grenze von 50 MB weiter von der Platte liest, ist live nicht gemessen. Die Historie führt den Neustart zu Recht als offen. E15 schreibt die fehlende `.rsc` genau dafür; ein Schreibfehler lässt den Eintrag laut Code wieder neu rendern.

Vorschlag: Den offenen Neustart ohne Deploy ausführen: vorher eine gespeicherte Seite `HIT`, nach der Logzeile „Website wird gestartet“ dieselbe Seite erneut abrufen. Dabei im Log auf „`.rsc` … nicht geschrieben“ achten.

## Geprüft ohne eigenen Befund

- Kopf der gespeicherten Event-Seiten genau `s-maxage=600, stale-while-revalidate=1209000`, dazu `x-nextjs-stale-time: 300`, passend zu `cacheLife("seite")` mit `stale` 300, `revalidate` 600, `expire` 1209600.
- Startmenge weiter die ersten 50 Einträge derselben Zuordnung wie die Sitemap `events` (`STARTMENGE_MAX`, `eventStartmenge`). Die erste heutige Sitemap-Adresse ist eine lange Ausstellung und in dieser Stichprobe gespeichert. Die Startmenge des Builds vom 23.12. ist aus der heutigen Sitemap nicht mehr Zeile für Zeile ablesbar.
- Proxy 404 und 308, Hinweis und `noindex` 30 Tage nach dem letzten Event-Tag, `robots.txt` mit `Disallow: /karte/`, Kartendatei mit `max-age=86400`.
- Kein Beispieldaten-Hinweis auf den geprüften Seiten. E16 selbst ist in dieser Live-Prüfung nicht erneut ausgelöst worden.
- Crawl-Code seit `43de76d` unverändert. Die späteren Commits betreffen Orte und Clubs.

Live-Betrieb verlässlich: ja
