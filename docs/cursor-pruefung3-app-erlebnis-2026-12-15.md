# Cursor-Prüfung 3: Website-Wünsche W1, W2, W4 (15.12.2026)

Grundlage: `docs/plan-app-erlebnis-2026-12-14.md` Abschnitt 2c, `CLAUDE.md`.  
Branch `claude/fork-app-885097`, Stand **d44062c**, Diff `252108f..d44062c -- web`.  
W3 (Safari-Rotation) zurückgestellt, nicht geprüft. Kein Code geändert.

Selbst nachvollzogen: Diff der sechs Web-Dateien, Vergleich Spielplätze ↔ Restaurants/Kneipen (`GuideSticky`),
`filterHref`/`umschalten` in `lib/spielplaetze.ts`, `claimZeitraum`/`zeitraumAuflösen` in `lib/datum.ts`,
`ClaimWort`, Startseiten-Metadaten, `HUBS.einheit`-Nutzung, manueller Grenzfall Sonntag/Wochenende.

## Antworten zu den Prüffragen

### 1. W1 Spielplätze

`GuideSticky` in `Ansicht` mit Alter-Tabs, Chips (Art/Ausstattung/Extras/Stadtteile) und Sortierung – analog
Restaurants/Kneipen (`zielId="gd-filter"`). `guide-sticky.tsx` selbst unverändert im Diff.

| Thema | Ergebnis |
|---|---|
| Alter-Tabs | „Alle Alter“ → `alter: null`; Gruppen inkl. verkürzt „Für alle“ für `alter=alle` – Labels passen zur großen Leiste. |
| Chips × | `umschalten` + `filterHref(BASIS, f, …)`: ein Wert weg, übrige Filter und Sortierung bleiben. Alter steckt in den Tabs, nicht in den Chips (wie Art bei Restaurants). |
| Sortierung | `SORTIERUNGEN` → Empfohlen / Beste Ausstattung; aktiv über `f.sort`. |
| Ohne Empfehlungsleiste | Root `gd-seite sp-seite` ohne `gd-seite--leiste` → Sticky-`top: var(--kleben-oben)` (kein `+ fb-leiste-h`). App über `--app-oben` in `--kleben-oben`. |
| Server-HTML / Suspense / Canonical / robots | `generateMetadata`, Suspense-Grenze, Fallback `STANDARD`, JSON-LD, Hero unverändert außer dem Sticky innerhalb von `Ansicht`. |
| 0 Spielplätze | Hero „Bald verfügbar“; Sticky + Filter trotzdem; Leerzustand der Liste wie bisher. |

### 2. W2 Einheit „Clubs“

Nur `HUBS`-Eintrag `einheit: "Clubs"` geändert. Genutzt auf `/guides` als Badge (`${zahl} ${hub.einheit}` → „33 Clubs“).
`StartGuides` zeigt keine Einheit. Club-Seiten-Metadaten, JSON-LD und `OrtLinkListe einheit="Clubs"` waren schon
„Clubs“ und hängen nicht an `guide-hubs.ts`. Einzahl: wie bei „Tipps“/„Plätze“ kein Singular-Zweig („1 Clubs“);
bei realen Club-Zahlen praktisch unerheblich.

### 3. W4 Claim

`claimZeitraum` im Server-`StartInhalt`; `ClaimWort` bekommt `fest` und `key={claimFest ?? "rotation"}`.

| Regel | Umsetzung |
|---|---|
| heute → null / Rotation | ja (`n <= 0` bzw. heute) |
| morgen | „morgen“ |
| 2–6 Tage | `WT_LANG` |
| ab 7 Tagen | `am TT.MM.` |
| wochenende / woche | „am Wochenende“ / „diese Woche“ (wenn `von !== bis`) |
| eigener Zeitraum | `vom … bis …` |
| Server-HTML ohne JS | `fest` landet im SSR von `ClaimWort` (`fest \|\| WOERTER[0]`) |
| Hydration | bei `fest` Server = Client; bei Rotation Start „heute“ = Index 0 |
| key zurück auf heute | Remount `rotation` → `i = 0`, Interval neu |
| `<title>` / Metadaten | `generateMetadata` / `seitenMetadaten` unverändert; gefilterte URLs weiter `noindex` |
| Umbruch Handy | `claim-umbruch nur-mobil` um das goldene Wort; lange Wendungen bleiben in einer Zeile dazwischen, Zeilenumbruch davor/danach |

Grenzfälle: siehe Befund 1 (Sonntag) und geprüfte Fälle unten.

### 4. Tests

`web/tests/claim-zeitraum.test.ts`: heute/morgen/Wochentage/ab 7 Tagen/wochenende/woche/eigener Zeitraum.
Fehlt u. a. Sonntag-Wochenende, Vergangenheit, Jahreswechsel, ungültige `datum`, Freitag/Samstag explizit.

## Befunde

### 1. mittel · `web/lib/datum.ts` (`claimZeitraum`, ~Z. 172–176) · Wochenende am Sonntag → Rotation statt „am Wochenende“

Ursache: `zeitraumAuflösen("wochenende")` setzt am Sonntag `von === bis === heute`, `key` bleibt `"wochenende"`.
`claimZeitraum` prüft zuerst `von === bis` und liefert bei `n <= 0` `null`, bevor `z.key === "wochenende"` greift.
Freitag/Samstag und Wochentage davor: korrekt „am Wochenende“. Reproduziert mit derselben Logik für
`2026-12-20` (So) → `null`.

Vorschlag: bei `z.key === "wochenende"` (und ggf. `"woche"`) zuerst den Key auswerten, oder Sonntag nicht auf
Einen-Tag-Zeitraum kollabieren lassen, ohne den Key zu verlieren. Test für Sonntag (und Samstag) ergänzen.

### 2. niedrig · `web/tests/claim-zeitraum.test.ts` · Lücken bei den genannten Grenzfällen

Ursache: Suite deckt den Happy Path ab, nicht Sonntag-Wochenende, Vergangenheit (`n < 0` → null), Jahreswechsel
(`vom 30.12. bis 02.01.`), ungültige Keys (Fallback heute → null), Keys `monat`/`alle`.

Vorschlag: nach Fix von Befund 1 die fehlenden Fälle nachziehen.

### 3. niedrig · Sticky-Alter-Tab vs. große Leiste · erneuter Klick auf aktives Alter

Ursache: Große Chips toggeln (`alter === wert ? null : wert`); Sticky-Tabs setzen nur `alter: wert` (Abwahl nur über
„Alle Alter“). Cosmetisch, Filter-Links sonst korrekt.

Vorschlag: optional gleiches Toggle wie in der großen Leiste; kein Blocker.

## Geprüft, ohne Befund

1. **W1 Links/Sortierung/filterHref.** Chips und Tabs erhalten Sortierung und restliche Filter; keine Empfehlungsleiste → korrektes Sticky-`top`.
2. **W1 Struktur.** Metadata, Suspense, Canonical/robots, JSON-LD unverändert im Diff-Sinn.
3. **W2.** Einheit nur an Hub-Badge; Metadaten/JSON-LD der Club-Seite unberührt und schon „Clubs“.
4. **W4 Heute/Morgen/2–6/≥7/Woche/eigener Zeitraum/Jahreswechsel-Format.** Entspricht dem Plan; Vergangenheit → null (Rotation); ungültige `datum` → heute/null.
5. **W4 Hydration, key, Metadaten, claim-umbruch.** Keine Abweichung Server/Client beim festen Wort; Startseiten-Titel unverändert.
6. **Diff-Umfang.** Nur die sechs genannten Web-Dateien; `guide-sticky.tsx` wiederverwendet.

## Gesamturteil

deploybereit: **ja** (mit Nacharbeit Befund 1)

W1 und W2 sind deployfertig. W4 erfüllt den Normalfall; der Sonntag-Fall bei „Dieses Wochenende“ ist der einzige
mittlere Punkt und sollte zeitnah nachgezogen werden (selten, aber planwidrig). Empfohlener Kurzcheck nach Livegang:
Spielplätze scrollen + Chip entfernen; `/guides` Badge „… Clubs“; Claim mit morgen / Wochentag / Zeitraum und am
Sonntag einmal „Dieses Wochenende“.

## Einarbeitung (Claude, 15.12.2026)

| Befund | Entscheidung |
|---|---|
| 1 | Behoben: `claimZeitraum` wertet benannte Zeiträume zuerst aus; „Dieses Wochenende“ zeigt auch am Sonntag „am Wochenende“. Dabei ergänzt: „Nächste 30 Tage“ → „in den nächsten 30 Tagen“, „60 Tage“ → „in den nächsten 60 Tagen“ (vorher „vom … bis …“). |
| 2 | Behoben: Tests für Samstag/Sonntag, Vergangenheit, ungültige Eingabe, 30/60 Tage, Jahreswechsel. |
| 3 | Behoben: Alter-Tab in der kompakten Leiste hebt beim erneuten Tipp die Auswahl auf, wie in der großen Leiste. |

Geprüft: `npm test` 1103/1103, Lint und Typprüfung ohne neue Meldung.
