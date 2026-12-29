# Cursor-Prüfung: Plan Etappe A3, zweiter Versuch bei Zeitüberschreitung (29.12.2026)

Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (E16, Abschnitt 10, Historie ab „29.12.2026 – Diagnose-Lauf 14:01“, Anhang Z), `web/lib/daten.ts`, `web/lib/supabase-server.ts`, `web/lib/seiten-speicher.ts`, `web/lib/sitemap-gruppen.ts`, `web/tests/pool-fehler-takt.test.ts`, `web/app/event/[kategorie]/[slug]/page.tsx`, `web/app/api/magazin/auswahl/route.ts`, `web/app/api/intern/social-auswahl/route.ts`, `pipeline/magazin.py` (`AUSWAHL_TIMEOUT`), `pipeline/social.py`, `.github/workflows/diagnose.yml`, `web/deploy/website.sh`, Next 16.4.6 (`use-cache-wrapper.js`, `staticPageGenerationTimeout` 60 s, `useCacheTimeout` 54 s). Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `1c63491`. Code und Plan unverändert. Nicht committet.

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offene Befunde hoch oder mittel.

## Was an den Annahmen stimmt

Die Pool-Abfrage liegt in `ausSupabaseLaden` und läuft für Event-Pool, Fernpool und Magazin-Pool. Die Seiten folgen nacheinander, je 1.000 Zeilen, höchstens 20 Seiten. `eventPoolLaden` und `fernPoolLaden` tragen `"use cache"`; Next 16.4.6 führt gleichzeitige Füllungen desselben Schlüssels in einem Prozess zusammen. `magazinPoolLaden` hat keinen Cache und läuft in der laufenden Website neben dem Seiten-Pool. Der Build hat keinen gemeinsamen Speicher über die Worker. Der Deploy 14:39 mit 19 Zeitüberschreitungen und dem Abbruch an `/ausstellungen` passt zu E16: `POOL_FEHLER_TAKT.expire` ist 120 s, und `ensureStatic` wertet ein `expire` unter fünf Minuten beim Vorrendern als Laufzeitdaten.

Die Erkennung über `code === "57014"` trifft den PostgREST-Fehler: `PostgrestError.code` ist eine Zeichenkette. Die Meldung von Postgres lautet „canceling statement due to statement timeout“. `spaltenFehlt` prüft Spaltennamen und greift bei dieser Meldung nicht. Die Rückfallregel steht heute vor dem Werfen und setzt `seite -= 1`, ohne schon gelesene Zeilen anzuhängen; ein zweiter Versuch derselben Seite, der erst nach dieser Prüfung kommt und erst bei Erfolg `events.push` ausführt, legt keine Seite doppelt ab.

`generateStaticParams` der Event-Seiten ruft `eventStartmenge()` und damit `eventPoolLaden()`. Ein `setTimeout` von 1 s in dieser `"use cache"`-Funktion ist keine Laufzeitquelle. Die Füllgrenze liegt bei 54 s. Ein einzelner zweiter Versuch bleibt darunter. Die Magazin-Route hat kein `"use cache"`; dort ist der Zeitgeber unkritisch. `website.sh` schreibt die Startzeile mit `date "+%F %T"` und dem Text „Website wird gestartet“. Die Diagnose liest nur `logs/website.log`.

## Prüffragen

### 1. Diagnose

Die Messung trägt den Kern: erste Seite nach einer Pause ≈ 2,08 s, danach 0,18–0,45 s, kleine Abfrage auch kalt 0,04–0,11 s, Rolle `anon` 3 s, Live-Fehler mit „statement timeout“. Die Marge ist klein. Dass fremde Last die Grenze reißt, ist als Folgerung plausibel und durch den Build 14:39 gestützt. Die eigene Messung mit 8 bzw. 15 gleichzeitigen Pools blieb ohne Fehler; sie hat die Zeitüberschreitung nicht selbst ausgelöst.

Im Code liegt keine nähere Ursache, die der Plan ganz übersieht. Die Lader haben keine zweite, ungebremste Abfrage derselben Seite. Was der Plan als „viele gleichzeitige Lader“ beim Neustart nennt, trifft für `eventPoolLaden` in einem `next start`-Prozess nur begrenzt zu, weil `"use cache"` die Füllung zusammenführt. Übrig bleiben getrennte Prozesse: Build-Worker, laufende Website, und der ungecachte Magazin- bzw. Social-Pool. Das steht im Anlass. Die Zahl „drei Seiten“ stimmt nicht (AZ3).

### 2. E22

Die Erkennung ist richtig und eng genug, wenn sie am Fehlerobjekt der Antwort hängt und nicht erst an der geworfenen Meldung: die geworfene Meldung enthält den Code heute nicht (`Supabase-Fehler: ${error.message}`). 57014 ist in Postgres `query_canceled` und kann selten auch einen anderen Abbruch meinen; ein einmaliger zweiter Versuch bleibt dafür vertretbar. Andere Fehler und die Spalten-Rückfallregel sind richtig ausgenommen, sofern die Rückfallregel Vorrang behält.

Je Seite wiederholen, schon geladene Seiten behalten: der Entwurf sagt das. Die Schleife legt Zeilen erst nach einer fehlerfreien Antwort ab. Der Test „Seite 2, Seite 1 nicht neu“ sichert das ab.

Build und `"use cache"`: `generateStaticParams` und die Event-Seite lesen denselben Pool. Der zweite Versuch wirkt dort. Ein Zeitgeber von 1 s bricht die Vorab-Erzeugung nicht. Next bricht eine Cache-Füllung nach 54 s ab; ein Versuch je Seite bleibt bei der heutigen Poolgröße darunter. Nach einem Abbruch der Füllung kann die schon laufende Abfrage weiterlaufen; das ist dasselbe wie heute beim ersten Versuch.

### 3. E23

7 s für eine Seite sind für einen Seitenabruf und für den Build vertretbar: länger als heute, aber unter der Füllgrenze, und besser als Beispieldaten oder 500. Für den Magazin-Lauf reicht die Angabe je Seite nicht (AZ1). `pipeline/magazin.py` wartet 30 s auf `/api/magazin/auswahl`. Die Social-Route hat 90 s und prüft danach Bilder; dort ist der zweite Versuch unkritischer.

Der zweite Versuch erhöht die Last um eine Abfrage je Zeitüberschreitung. Eine Schleife gibt es nicht. Bei mehreren Build-Workern und der laufenden Website können die zweiten Versuche nach derselben Sekunde zusammenfallen. Das kann eine knappe Lage verlängern, bleibt aber begrenzt, weil `"use cache"` die Füllung im Prozess zusammenführt und der Entwurf nur einmal wiederholt. E23 sagt die zusätzliche Abfrage, nicht das Zusammenfallen. Das allein trägt keinen eigenen Befund über AZ1 hinaus.

### 4. E24 und E25

`JJJJ-MM-TT HH:MM:SS` in Europe/Berlin passt zur Startzeile von `website.sh` und zum Abgleich mit Deploy- und Jobzeiten. Die Uhrzeit entsteht beim Schreiben der Warnung, nicht als Cache-Schlüssel. Die Next-Zeile „Event-Pool nicht ladbar“ darf ohne Uhrzeit bleiben, wenn sie direkt auf die Warnzeile folgt.

Die Zählung je Start-Abschnitt ab „Website wird gestartet“ ist brauchbar und nur lesend, wenn das Skript weiter nur `grep`, `awk` oder `tail` nutzt. Nach der Log-Drehung kann ein Abschnitt am Dateianfang ohne Startzeile beginnen; das gilt schon für die heutige Diagnose. Die neue Zeile in E24 nennt nur den Event-Pool, der zweite Versuch gilt aber für drei Lader (AZ2).

### 5. E26, Rückweg, Tests

`POOL_ZWEITER_VERSUCH` als Konstante mit Rückweg „aus + Deploy“ oder Commit zurücknehmen entspricht `AUFRAEUMEN_AKTIV`. Dass die Uhrzeit bei ausgeschaltetem Schalter bleibt, ist richtig.

Schritt 1 nennt die nötigen Fälle: Erfolg im zweiten Versuch, zweimal Fehler, Seite 2 ohne neues Laden von Seite 1, anderer Fehler, fehlende Spalte, Fernpool, Magazin-Pool, Schalter aus, Uhrzeit. Es fehlen die Erkennung allein über den Code `57014` und die Prüfung, dass nach dem zweiten Versuch keine doppelten Events im Pool stehen (AZ4). Der Schalter als Konstante lässt sich im Test von `eventPoolLaden` nicht umlegen; der Plan muss sagen, dass der Fall an der Hilfsfunktion hängt (AZ5).

### 6. Bewusst nicht

Die Zeitgrenze von `anon` anzuheben ist zu Recht verworfen: der Schlüssel ist öffentlich. Seitengröße und Spaltenumfang sind ein eigener Eingriff; die erste Seite ist mit ≈ 2 MB und ≈ 2 s der teure Teil, der zweite Versuch behandelt nur den Fehlschlag. Indizes ohne Abfrageplan zurückzustellen ist richtig; Q-A3-2 bleibt offen. `vergangeneWochenendEvents` hat dieselbe Seitenschleife und fehlt in der Liste (AZ6).

## Befunde

### AZ1 · mittel · Plan E23 Z. 979–981, Anlass Z. 949 · `daten.ts` Z. 53 und Z. 159–178 · `pipeline/magazin.py` Z. 63 und Z. 205

E23 nennt den schlechtesten Fall nur je Seite: 7 s statt 3 s. `ausSupabaseLaden` lädt die Seiten nacheinander. 3.019 Zeilen sind bei 1.000 Zeilen je Seite vier Abrufe, nicht drei. Scheitert schon die erste Seite zweimal, endet der Lauf nach ≈ 7 s. Gelingt der zweite Versuch, kann aber jede weitere Seite ebenfalls einmal in die Zeitgrenze laufen. Dann addieren sich Wartezeit und zweiter Versuch über alle Seiten.

`magazinPoolLaden` nutzt dieselbe Schleife. Der Magazin-Job bricht `/api/magazin/auswahl` nach 30 s ab. Vier Seiten, die jeweils knapp unter 3 s bleiben, dazu 1 s Pause und ein langsamer zweiter Versuch, können diese 30 s erreichen, obwohl die Website am Ende Daten hätte. Der Build liegt mit derselben Summe noch unter der Füllgrenze von 54 s. Die Kostenangabe im Plan deckt den Magazin-Lauf so nicht.

Vorschlag: In E23 den schlechtesten Fall für den ganzen Pool nennen (Seiten mal 7 s, Abbruch beim ersten doppelten Fehlschlag) und ihn mit `AUSWAHL_TIMEOUT = 30` und der Füllgrenze 54 s vergleichen. Die Seitenzahl auf vier berichtigen. Bleibt die Summe über 30 s, entweder die Magazin-Wartezeit nennen oder den zweiten Versuch für den ungecachten Magazin-Pool gesondert begrenzen.

### AZ2 · mittel · Plan E22 Z. 973–978, E24 Z. 982–986, E25 Z. 987–989 · `daten.ts` Z. 293 und Z. 330, `web/app/api/magazin/auswahl/route.ts` Z. 33–35

E22 legt den zweiten Versuch in `ausSupabaseLaden` und damit in alle drei Lader. E24 gibt der neuen Zeile den festen Text `Event-Pool: Zeitüberschreitung bei Seite N, zweiter Versuch`. Fernpool und Magazin-Pool liefen dann unter dem Namen des Event-Pools. E25 zählt „zweiter Versuch“ und „Events konnten nicht geladen“. Der Magazin-Pool schreibt diese Warnung nicht; die Route meldet nur `Magazin-Auswahl …`. Ein zweiter Versuch im Magazin-Lauf wäre in der Abnahme unsichtbar oder falsch zugeordnet. Die Uhrzeit fehlt in E24 außerdem für die Fehlerzeile der Magazin-Route, obwohl der Anlass den Magazin-Lauf ausdrücklich nennt.

Vorschlag: Die Zeile des zweiten Versuchs je Lader benennen (Event-Pool, Fernpool, Magazin-Pool) und die Seite nennen. E25 zählt diese Zeilen getrennt oder gemeinsam mit erkennbarem Namen. Die Magazin-Fehlerzeile bekommt dieselbe Uhrzeit, oder der Plan sagt, dass der Magazin-Lauf über die Zeile des zweiten Versuchs und die bestehende Routen-Zeile zugeordnet wird.

### AZ3 · niedrig · Plan Anlass Z. 949, Historie Z. 2382 und Z. 2375 · `daten.ts` Z. 53

Anlass und Untersuchung schreiben „3.019 Events in drei Seiten à 1.000 Zeilen“. 3.019 Zeilen brauchen vier Abrufe: 1.000 + 1.000 + 1.000 + 19. Die Gegenmessung um 14:07 in derselben Historie spricht von vier Seiten. Die Diagnose der ersten Seite bleibt davon unberührt; die Kostenrechnung in AZ1 nicht.

Vorschlag: „vier Seiten“ schreiben und die 14:07-Messung daneben stehen lassen.

### AZ4 · niedrig · Plan Schritt 1 Z. 998–1002

Schritt 1 prüft den zweiten Versuch über die Zeitüberschreitung, aber nicht den Fall, dass nur `code === "57014"` gesetzt ist und die Meldung den Text „statement timeout“ nicht trägt. Ebenso fehlt die Zusicherung, dass der Pool nach einem zweiten Versuch auf Seite 2 dieselben Events enthält wie ohne Fehler, ohne doppelte IDs. Die vorhandene Liste verlangt, dass Seite 1 nicht neu geladen wird; die Länge der Event-Liste steht nicht dabei.

Vorschlag: Beide Fälle in Schritt 1 aufnehmen. Der bestehende Test nutzt bisher nur die Meldung ohne Code.

### AZ5 · niedrig · Plan E26 Z. 990–991, Schritt 1 Z. 1002

Schritt 1 verlangt „Schalter aus → kein zweiter Versuch“. E26 legt `POOL_ZWEITER_VERSUCH` als Konstante fest, wie `AUFRAEUMEN_AKTIV`. Eine Konstante im selben Modul lässt sich in `eventPoolLaden` nicht für einen Test umstellen. Ohne Festlegung bleibt offen, ob der Test die Hilfsfunktion mit ausgeschaltetem Schalter ruft oder der Schalter anders gelesen wird.

Vorschlag: In Schritt 1 schreiben, dass der Fall an der Hilfsfunktion mit übergebenem Schalter geprüft wird. Die Konstante bleibt der Schalter für den Betrieb.

### AZ6 · niedrig · Plan „Bewusst nicht“ Z. 992–995 · `daten.ts` Z. 191–227

`vergangeneWochenendEvents` lädt mit derselben Seitenschleife, denselben Spalten und derselben Rückfallregel, nur für die vergangenen Wochenendtage. Ein Fehler liefert dort eine leere Liste. Der Plan nimmt Einzel-Lader aus, weil dort keine Zeitüberschreitungen gesehen wurden. Diese Schleife ist kein Einzel-Lader und steht weder in E22 noch unter „bewusst nicht“.

Vorschlag: Entweder denselben zweiten Versuch dort vorsehen oder in „bewusst nicht“ aufnehmen, mit dem Grund, dass die Abfrage kleiner ist und ein Fehler nur die Wochenend-Box leert.

## Nicht als Befund

- Q-A3-1 bis Q-A3-3 sind offen. Der Entwurf schlägt einen zweiten Versuch vor. Die Fragen zur Datenbank-Einsicht und zum Zeitpunkt neben dem neuen Seitentitel blockieren den Bau von Schritt 1 nicht.
- Innerhalb eines Website-Prozesses führt `"use cache"` gleichzeitige Aufrufe von `eventPoolLaden` zusammen. Die Lastspitze beim Deploy kommt von den Build-Workern, der laufenden Website und dem ungecachten Magazin-Pool, nicht von jedem Seitenaufruf mit einer eigenen Pool-Abfrage.
- Ein Abbruch der Cache-Füllung nach 54 s betrifft den Entwurf bei der heutigen Poolgröße nicht. 4 × 7 s bleiben darunter.
- Die Messung mit 8 und 15 gleichzeitigen Pools hat keine Zeitüberschreitung erzeugt. Das schwächt die Formulierung „Last reißt die Grenze“, widerlegt sie aber nicht: der Build 14:39 und die Live-Fehler mit „statement timeout“ bleiben.

## Urteil

AZ1 und AZ2 sind vor dem Bau zu klären: die Kosten für den ganzen Pool gegenüber der Magazin-Wartezeit von 30 s, und die Protokollzeile für alle drei Lader. Die übrigen Punkte sind im Plantext nachziehbar.

Plan baubar: nein
