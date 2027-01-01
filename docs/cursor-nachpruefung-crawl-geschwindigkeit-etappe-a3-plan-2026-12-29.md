# Cursor-Nachprüfung: Plan Etappe A3 nach AZ1–AZ6 (29.12.2026)

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` E16, Abschnitt 10 (überarbeitet nach AZ1–AZ6) und Historie „29.12.2026 – Cursor-Prüfung Plan A3“, Anhang AA. Quelltext: `web/lib/daten.ts` (`ausSupabaseLaden`, `poolGrenzen`, `eventPoolLaden`, `fernPoolLaden`, `magazinPoolLaden`, `vergangeneWochenendEvents`, `spaltenFehlt`), `web/app/api/magazin/auswahl/route.ts`, `web/app/api/intern/social-auswahl/route.ts`, `pipeline/magazin.py` (`AUSWAHL_TIMEOUT`), `pipeline/social.py` (`AUSWAHL_TIMEOUT`), `.github/workflows/diagnose.yml`, `web/deploy/website.sh`, Next 16.4.6 (`staticPageGenerationTimeout` 60 s, `useCacheTimeout` = 60 × 0,9 = 54 s), `@supabase/postgrest-js` `PostgrestError.code`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `9d6cba2`. Code und Plan unverändert. Nicht committet.

Nur gelesen, Zählung der Pool-Fenster mit dem Lese-Schlüssel, Stand 29.12.2026: Event-Pool ab heute 3.019 Zeilen (vier Abrufe), Fernpool 2.207 Zeilen (drei Abrufe), Magazin-Pool ab 1.1.2027 2.864 Zeilen (drei Abrufe), Wochenvorschau ab 4.1.2027 2.817 Zeilen (drei Abrufe), Magazin-Pool ab 1.12.2026 5.273 Zeilen (sechs Abrufe), ab 1.11.2026 7.475 Zeilen (acht Abrufe), vergangene Wochenendtage 394 Zeilen (ein Abruf).

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Stand der Befunde

### AZ1 · erledigt · E22, E23, Q-A3-1

E22 begrenzt den zweiten Versuch auf höchstens einen je Aufruf von `ausSupabaseLaden`. E23 rechnet den ganzen Pool: heute vier Abrufe knapp unter 3 s ≈ 12 s, dazu höchstens ein abgebrochener Abruf (3 s) und die Pause (1 s), schlechtester Fall ≈ 16 s. Die Summe stimmt für vier Seiten: die vier erfolgreichen Abrufe bleiben in den 12 s, der abgebrochene Versuch und die Sekunde Wartezeit kommen dazu. Scheitert der zweite Versuch, endet der Lauf nach den schon geladenen Seiten plus ≈ 7 s, ebenfalls höchstens ≈ 16 s.

Die Grenzen liegen darüber: Magazin-Job 30 s (`pipeline/magazin.py` Z. 63 und Z. 205), Social-Job 90 s (`pipeline/social.py` Z. 69 und Z. 304), Cache-Füllung 54 s, Vorrendern 60 s. Für den heutigen Event-Pool, den Fernpool und die nächsten Magazin- und Social-Fenster (drei bis vier Abrufe) hält 16 s gegen alle vier Grenzen. Q-A3-1 nennt dieselbe Wahl: einer je Pool-Abfrage mit ≈ 16 s, oder einer je Seite mit ≈ 28 s.

Eine Lücke bleibt bei der Seitenzahl des Magazin-Pools (BA1). Sie ändert die Rechnung für die kommenden Läufe nicht.

### AZ2 · erledigt · E24, E25, Schritt 1

`ausSupabaseLaden` bekommt den Namen des Laders. Die neuen Zeilen lauten `<Zeit> <Name>: Zeitüberschreitung bei Seite N, zweiter Versuch` und `<Zeit> <Name>: zweiter Versuch erfolgreich (Seite N)`, mit den Namen Event-Pool, Fernpool und Magazin-Pool. Die bestehenden Warnungen `Events konnten nicht geladen werden …` und `Fernpool konnte nicht geladen werden …` sowie die Fehlerzeile `Magazin-Auswahl …` der Magazin-Route beginnen mit derselben Uhrzeit, Europe/Berlin `JJJJ-MM-TT HH:MM:SS`, wie die Startzeile in `website.sh`. Die Uhrzeit entsteht beim Schreiben.

E25 zählt je Start-Abschnitt getrennt „zweiter Versuch erfolgreich“, „Zeitüberschreitung bei Seite“ je Name, „Events konnten nicht geladen“, „Fernpool konnte nicht geladen“ und „Magazin-Auswahl“. Die beiden neuen Texte überschneiden sich nicht: die Erfolgszeile enthält „Zeitüberschreitung bei Seite“ nicht, die Versuchszeile enthält „erfolgreich“ nicht. Ein Magazin-Lauf ist damit über den Namen Magazin-Pool und über die Routen-Zeile sichtbar.

### AZ3 · erledigt · Anlass, Historie

Der Anlass schreibt 3.019 Events in vier Abrufen: 1.000 + 1.000 + 1.000 + 19. Die Zählung vom 29.12. bestätigt 3.019 Zeilen. Die Historie „Cursor-Prüfung Plan A3“ sagt, dass die ältere Angabe „drei Seiten“ in der Untersuchung so zu lesen ist. Die Kostenrechnung in E23 verwendet vier Abrufe.

### AZ4 · erledigt · Schritt 1

Schritt 1 verlangt die Erkennung allein über `code: "57014"` ohne „statement timeout“ in der Meldung. `PostgrestError.code` ist eine Zeichenkette; die geworfene Meldung `Supabase-Fehler: ${error.message}` trägt den Code weiterhin nicht, deshalb bleibt die Prüfung am Fehlerobjekt richtig. Dazu kommt der Fall: Zeitüberschreitung auf Seite 2, zweiter Versuch erfolgreich, Pool mit gleicher Länge und ohne doppelte IDs. Der Fall „Seite 2, Seite 1 wird nicht neu geladen“ bleibt.

### AZ5 · erledigt · E26, Schritt 1

Die Hilfsfunktion für die Seite bekommt den Schalter als Argument. Schritt 1 prüft „Schalter aus“ an dieser Funktion. Die Konstante `POOL_ZWEITER_VERSUCH` bleibt der Schalter für den Betrieb. Ausgeschaltet bleibt das Verhalten wie heute; die Uhrzeit in den Warnzeilen bleibt.

### AZ6 · erledigt · Bewusst nicht

`vergangeneWochenendEvents` steht unter „bewusst nicht“, mit dem Grund: eigene Seitenschleife, nur die vergangenen Wochenendtage, an Mo–Fr keine Abfrage, ein Fehler leert nur die Wochenend-Box. Die Zählung vom 29.12. ergibt 394 Zeilen, also einen Abruf. Die Schleife endet nach höchstens fünf Seiten und liefert bei einem Fehler eine leere Liste.

## Prüffragen

### 1. Kostenrechnung

Für den heutigen Event-Pool stimmt ≈ 16 s, und 16 s liegt unter 30 s, 90 s, 54 s und 60 s. Der Fernpool hat drei Abrufe. Die nächsten automatischen Magazin-Fenster (Monats-Tipps ab 1.1.2027, Wochenvorschau ab 4.1.2027) haben drei Abrufe. Der Social-Job wartet 90 s; sein Pool beginnt am Slot-Tag, für die nächsten Tage also beim heutigen oder einem späteren Fenster.

Der Magazin-Pool beginnt bei `von` und reicht bis `von` + 60 Tage (`poolGrenzen`). Ein Fenster, das am Monatsersten beginnt, kann mehr als vier Abrufe haben (BA1). Für die Läufe, die Website, Build und die nächsten Jobs jetzt laden, bleibt die Folgerung von E23 richtig: der zweite Versuch bleibt unter der Magazin-Wartezeit.

### 2. Ein zweiter Versuch je Pool-Abfrage

Die Begründung trifft die gemessene Lage: nach der ersten Seite lagen die weiteren Abrufe bei 0,2–0,45 s. Ein zweiter Versuch je Seite würde die Kosten wieder an die Magazin-Wartezeit schieben; Q-A3-1 nennt dafür ≈ 28 s. Höchstens einer je Aufruf hält den schlechtesten Fall bei ≈ 16 s für vier Seiten.

Die Regel „nach einem zweiten Versuch eine weitere Seite in der Zeitgrenze → werfen“ führt in denselben Pfad wie heute: `eventPoolLaden` schreibt die Warnung, speichert mit `POOL_FEHLER_TAKT` und liefert Beispieldaten; `fernPoolLaden` liefert den leeren Fernpool; `magazinPoolLaden` wirft, die Magazin-Route antwortet 503. E16 bleibt damit unverändert. Der Build scheitert weiter, wenn der Pool in diesem kurzen Takt liegt.

Die Spalten-Rückfallregel hat Vorrang. `spaltenFehlt` prüft Spaltennamen; die Meldung der Zeitüberschreitung enthält diese Namen nicht. Ein fehlende-Spalte-Fehler setzt `variante` hoch und `seite -= 1`, ohne Zeilen anzuhängen, und verbraucht den einen zweiten Versuch nicht. Ein Zeitfehler nach dem Rückfall bleibt ein Zeitfehler und darf den noch freien Versuch nutzen. Zeilen kommen erst nach einer fehlerfreien Antwort in die Liste, auch nach dem zweiten Versuch.

Unter anhaltender Last kann eine spätere Seite die Grenze reißen, obwohl die Messung sie warm sah. Dann wirft der Lauf nach dem einen Versuch. Das Ziel von E22 bleibt die einzelne Zeitüberschreitung; der zweite Treffer endet wie ein heutiger Pool-Fehler.

### 3. Zeilen und Zählung

Die neuen Zeilen nennen Zeit, Lader und Seite. Die drei Namen entsprechen den drei Ladern. Die Diagnose-Muster sind Teilzeichenketten, die in diesen Zeilen stehen, und sie trennen Versuch, Erfolg und die drei Fehlerarten. Die Startzeile enthält „Website wird gestartet“; ein Abschnitt vor der ersten Startzeile zählt als „vor dem ersten Start“. Das reicht, damit die Abnahme Versuch und übrig gebliebenen Fehler je Start auseinanderhält und die Uhrzeit mit Deploy, Job oder SQL-Lauf abgleicht.

Die Abnahme sagt „‚zweiter Versuch‘-Zeilen dürfen auftreten“. Gemeint sind die Versuchs- und die Erfolgszeile; E25 zählt beide getrennt. Das Ziel bleibt qualitativ: „Events konnten nicht geladen werden“ seltener als die drei Warnungen in der Stunde nach dem Deploy 13:09. Die Zahl der Starts und der übrigen Fehler steht in der Diagnose.

### 4. Neue Widersprüche

Die Überarbeitung schließt AZ1–AZ6. Neu ist die feste Seitenzahl vier in E23, während `magazinPoolLaden` ab `von` lädt (BA1). Weitere Widersprüche zwischen E22, E16, der Rückfallregel, den Tests und der Zählung sind nicht entstanden. Q-A3-1 bis Q-A3-3 bleiben Fragen an den Auftraggeber; der Vorschlag in E22 ist eindeutig genug für den Bau von Schritt 1.

## Befunde

### BA1 · niedrig · Plan E23 Z. 983–990, Anlass Z. 949 · `daten.ts` Z. 147–149 und Z. 342–343 · `web/lib/magazin-auswahl.ts` Z. 16–25

E23 setzt den schlechtesten Fall ≈ 16 s auf vier Abrufe und folgert, der Magazin-Pool brauche keine eigene Grenze. Vier Abrufe gelten für den Event-Pool ab heute (3.019 Zeilen). `magazinPoolLaden(von, bis)` lädt ab `von` bis `von` + 60 Tage. Die Route prüft nur, ob der Zeitraum zur Rubrik passt, nicht ob `von` heute oder später ist. `pipeline/magazin.py` nimmt `--von` an.

Am 29.12. hat das Fenster ab 1.12.2026 5.273 Zeilen, sechs Abrufe. Dieselbe Rechnung wie in E23 ergibt ohne Fehler knapp unter 18 s und mit einem zweiten Versuch ≈ 22 s, noch unter 30 s. Das Fenster ab 1.11.2026 hat 7.475 Zeilen, acht Abrufe, ≈ 28 s, knapp unter der Magazin-Wartezeit, sobald Netz und Auswertung der Route dazukommen. Die kommenden automatischen Fenster ab 1.1.2027 und ab 4.1.2027 haben drei Abrufe. Der Fernpool hat drei Abrufe. Website und Build laden den Pool ab heute.

Vorschlag: In E23 die vier Abrufe als Stand des heutigen Event-Pools belassen und dazuschreiben, dass der Magazin-Pool ab `von` zählt. Für die nächsten Läufe die gemessene Seitenzahl nennen. Ein nachgeholter Lauf mit früherem `von` kann mehr Seiten haben; bleibt ein solches Fenster nahe an 30 s, die Magazin-Wartezeit oder den Verzicht auf den zweiten Versuch in diesem Lauf entscheiden. Die Regel „höchstens einer je Pool-Abfrage“ bleibt.

## Nicht als Befund

- Q-A3-1 bis Q-A3-3 sind offen. E22 legt den Vorschlag fest: ein zweiter Versuch je Pool-Abfrage. Die Fragen zur Datenbank-Einsicht und zum Zeitpunkt neben dem neuen Seitentitel blockieren Schritt 1 nicht.
- Die Social-Route schreibt bei einem Fehler `Social-Auswahl fehlgeschlagen` ohne die neue Uhrzeit. E22 gilt auch dort, weil die Route `magazinPoolLaden` ruft. Die Versuchszeile trägt dann den Namen Magazin-Pool und die Uhrzeit. Der Social-Job wartet 90 s. Die Abnahme von A3 zielt auf die Website-Warnungen und die Magazin-Route.
- `Seite N` ist im Plan nicht als 1-basiert festgeschrieben. Schritt 1 spricht von Seite 1, Seite 2 und Seite 3. Die Umsetzung kann dieselbe Zählung nehmen.
- Scheitert auch der zweite Versuch, schreibt E24 keine eigene Zeile. Danach folgt die bestehende Warnung des Laders oder die Magazin-Zeile, beide mit Uhrzeit.
- E25 zählt „zweiter Versuch erfolgreich“ gemeinsam und „Zeitüberschreitung bei Seite“ je Name. Der Name steht in jeder neuen Zeile; die letzten drei Zeilen mit Uhrzeit zeigen den Lader.
- Die Historie der Untersuchung behält den Satz „3 Seiten“. Der Eintrag zur Cursor-Prüfung sagt, dass er als vier Abrufe zu lesen ist. Abschnitt 10 und E23 verwenden vier.
- `diagnose.yml` zählt heute die Pool-Fehler über das ganze Log. Die Planänderung auf Start-Abschnitte ist Schritt 3 und noch nicht gebaut.

## Urteil

AZ1 bis AZ6 sind im überarbeiteten Abschnitt 10 eingearbeitet. Die Kostenrechnung ≈ 16 s stimmt für den heutigen Pool mit vier Abrufen und liegt unter Magazin 30 s, Social 90 s, Füllgrenze 54 s und Vorrendern 60 s. BA1 ergänzt die Seitenzahl des Magazin-Pools und ändert die Regel des zweiten Versuchs nicht.

Plan baubar: ja
