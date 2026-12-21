# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 7)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 7), Bericht `docs/cursor-nachpruefung6-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. U1–U5

| Befund | Stand | Was noch fehlt |
|---|---|---|
| U1 Beispieldaten in Guide-Nebenblöcken | erledigt | E4 hat die Pool-Regel: Beispieldaten nie im gespeicherten HTML; Nebenblock leer bei `quelle !== "supabase"`; gemeinsamer Helfer und Test je Block; `rahmenDaten()` einzige Ausnahme. Die Tabelle nennt den Pool bei „Events in der Nähe“ und „Familien-Events“. Schritt 3 prüft Restaurant, Kneipe, Spielplatz und die Event-Seite. Clubs filtern schon in `naechsteEvents` (`clubs-daten.ts` Zeilen 19–20). Eine Restunschärfe auf der Event-Seite steht in V1. |
| U2 Notfall-Rückfall und Tag-Test | erledigt | Der Rückfall liegt in `sammelTagNotfall()`. Der Test erlaubt `{ expire: 0 }` auf `events`/`orte` nur dort; ein zweiter Test verlangt im Normalweg `'max'`. Der Satz „nur mit `'max'`“ zwei Absätze später nennt die Ausnahme nicht (V2). |
| U3 `nicht_empfehlen` | erledigt | Die Zeile `empfehlungen` nennt alle vier Flaggen. Die ID kommt aus `body.event`, wie in `empfehlungen/route.ts` Zeile 21. |
| U4 Tabelle gegen den Code | erledigt | Kategorie ohne Nebenblöcke, Stadtteil mit Guide-Links, Guide-Stadtteil ohne Events, `/orte/[slug]` mit `ortZeileAbfragen`. Das trifft den Code. |
| U5 `/stadtteile` | erledigt | E13 nennt `/stadtteile` neben `/wochenende`: `searchParams` in `generateMetadata`, bleibt dynamisch. |

## Befunde

### V1 · niedrig · Plan E4 · Pool-Regel und Event-Seite

Die Tabelle macht den Pool auf der Event-Seite zum Hauptdatensatz: „Pool für heute/abgelaufen (Beispieldaten → werfen)“. Die Pool-Regel sagt dasselbe für den Hauptdatensatz und nennt die Nachbarn der Event-Seite als Nebenblock, der bei Beispieldaten leer bleibt.

Die Event-Seite lädt den Pool einmal und nutzt ihn für mehr als die Nachbarn: `heute` und den Hinweis „abgelaufen“, weitere Uhrzeiten (`termineAmTag`), „Kommende Events“ bei abgelaufenen Terminen (`kommendeEmpfehlungen`), den Link „Weitere Events an diesem Ort“ und „Ähnliche Events“ (`page.tsx` Zeilen 73–91). `generateMetadata` liest `heute` ebenfalls aus dem Pool (Zeile 51). `unterkategorieIndexierbar` lässt Beispieldaten schon weg (`landing-listen.ts` Zeile 33).

Wirft die Seite bei `quelle !== "supabase"`, wie die Tabelle verlangt, entstehen keine Beispieldaten im HTML. Leert die Umsetzung nur die namentlich genannten Nachbarn, bleiben „Ähnliche Events“ und „Kommende Events“ ungeprüft. Die Regel „jeder Aufruf prüft `quelle`“ und „Beispieldaten nie im gespeicherten HTML“ deckt das, die Beispiel-Liste nicht.

Vorschlag: Auf der Event-Seite beim Pool als Hauptdatensatz werfen, auch in `eventMetaDaten`. Die Nebenblock-Liste um ähnliche Events, kommende Events und weitere Uhrzeiten ergänzen, oder festhalten, dass diese Blöcke denselben Wurf nutzen.

### V2 · niedrig · Plan E4 · Sammel-Tags und `sammelTagNotfall`

Die Tag-Regel nennt den Notfall-Rückfall als einzige Ausnahme und kapselt ihn in `sammelTagNotfall(tag, grund)`. Zwei Stellen sind danach nicht nachgezogen:

- Der Absatz zu `rahmenDaten()` sagt, `events` und `orte` würden „künftig nur mit `'max'` verworfen“ (Zeilen 182–183). Der Notfall verwirft sie mit `{ expire: 0 }`.
- E5 ruft `sammelTagNotfall()` ohne Tag und ohne Grund (Zeile 284). Die Signatur in E4 verlangt beides. Eine Route, die Events und Orte ändert, muss wissen, welchen Sammel-Tag sie übergibt.

Jede gespeicherte Seite trägt über `rahmenDaten()` beide Sammel-Tags. Ein Notfall auf einem der beiden Tags macht die Seiten kalt. Die Lücke ist die fehlende Angabe, nicht das Verhalten.

Vorschlag: Im Rahmen-Absatz die Notfall-Ausnahme nennen. In E5 `sammelTagNotfall(tag, grund)` mit dem Sammel-Tag der Route schreiben; ändert die Route Events und Orte, beide Tags.

## Zu den Prüffragen

1. U1–U5 sind eingearbeitet. U1 und U2 hinterlassen die niedrigen Punkte V1 und V2.
2. Die Runde 7 erzeugt keinen Widerspruch, der eine falsche gespeicherte Seite oder einen kalten Normalweg erzwingt. Offen sind die zwei Lesarten auf der Event-Seite (V1) und die nicht nachgezogenen Sätze zu `'max'` und zum Aufruf von `sammelTagNotfall` (V2). Pool-Regel, `rahmenDaten()` als Ausnahme, Allowlist und Notfall-Funktion lassen sich zusammen umsetzen.
3. Aus den Runden 1–6 bleibt kein Befund hoch oder mittel offen. P1–P2, N1–N2, R1–R2, S1 und T1 sind in E2, E4 und E5 eingearbeitet. Die mittleren Befunde N3–N7, R3–R5, S2–S4, T2–T4 und U1–U2 stehen im Plan. T2 ist mit der Hauptdatensatz-Tabelle und der Pool-Regel geschlossen.

## Gesamteinschätzung

Runde 7 schließt die beiden mittleren Befunde der Runde 6. Beispieldaten dürfen nicht mehr in gespeicherte Guide-Blöcke, und der Notfall auf den Sammel-Tag widerspricht dem Tag-Test nicht mehr. Tabellen, Flaggen und `/stadtteile` stimmen mit dem Code.

Die verbleibenden Punkte sind Formulierungen. Die strengere Regel steht schon im Plan: Auf der Event-Seite wirft der Pool bei Beispieldaten, und `{ expire: 0 }` auf `events`/`orte` gibt es nur in `sammelTagNotfall`.

umsetzungsreif: ja
