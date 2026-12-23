# Cursor-Prüfung: Ausblick Feinschliff U9/U10 (22.12.2026)

Grundlage: `docs/plan-ausblick-highlights-2026-12-18.md` Abschnitt 7b (U9, U10) und Anhang A11. Geprüft: lokaler Branch `claude/highlights`, Commit `02865f1`, `git diff 47f0fa1..claude/highlights`. Nichts geändert außer diesem Bericht. Nicht gepusht.

Der Diff umfasst den Plan, `web/app/ausblick/page.tsx`, `web/app/globals.css`, `web/components/ausblick-filter.tsx`, `web/lib/ausblick-filter.ts` und `web/tests/ausblick-filter.test.tsx`. `HIGHLIGHTS_AKTIV` ist im Code an. Die Seite mit Highlights wurde am Produktionsbau (`next start`, lokaler Datenstand, 410 Karten) auf Desktop und Handy 390 px, hell und dunkel, bedient. Schalter aus und „Highlights nicht ladbar“ sind am Code und an den Tests geprüft; der laufende Server ließ sich dafür nicht umschalten.

## Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npx vitest run` | 104 Dateien, 1333 Tests, grün. Zwei frühere Vollläufe waren an `tests/social-jetzt-posten.test.ts` rot (Zeitüberschreitung und doppelter RPC-Aufruf); dieselbe Datei war danach allein grün, der Diff berührt Social nicht. |
| `npx tsc --noEmit` | grün |
| `npm run build` | grün. Der erste Lauf traf einen Supabase-Timeout und zeigte im Ausblick nur den Fernpool (Liste ab Februar 2027). Der zweite Lauf war sauber, `/ausblick` vorgerendert. |
| Seitengröße `/ausblick` | HTTP mit gzip **129.244 Byte** (129,2 kB), roh 1.351.593 Byte, 410 Karten, Monate Dezember 2026 bis Dezember 2027. Ziel ≤ 150 kB und 1,5 MB roh eingehalten. |

`web/tests/ausblick-filter.test.tsx`: alte Adresse `?kategorie=musik`, unbekannte Werte, Chip-Adressen mit Komma, Monatsnamen, An- und Abwahl, Zahlen, `bereinigen`, `sichtbar` (oder innerhalb, und zwischen den Zeilen), einfacher Linksklick, `replaceState`. Server-HTML: jede Karte einmal, `data-monat`, Monats-Chips als Links, „Alle“ und „Alle Monate“ mit `aria-current`, kein `display:none`. Mit Highlights Kopf `wk-hero ab-hero`. Ohne Highlights Kopf `wk-hero`. Die Tests rendern nur das Server-HTML; das Ausblenden im Browser ist hier am laufenden Bau geprüft.

## Geprüft ohne Befund

- **Mehrfachauswahl:** Im Browser blendete Musik 150 Karten ein, Musik und Kultur 296, dazu Januar 68 (27 Musik, 41 Kultur), dazu Februar 103. Sichtbar blieben nur die gewählten Monate. Die Monatszahlen folgten den Kategorien (Dezember bei Musik 5 statt 37), die Kategoriezahlen dem Monat (Januar: Alle 92). Food fehlte in der Kategoriezeile, sobald Januar gewählt war. Innerhalb einer Zeile oder, zwischen den Zeilen und.
- **Adresse:** Klicks schrieben `?kategorie=musik,kultur&monat=2027-01,2027-02` per `replaceState`. `?kategorie=quatsch,musik&monat=1999-01,2027-01` zeigte 27 Musik-Karten im Januar; unbekannte Werte fielen weg. Alte Links mit einer Kategorie gelten weiter (`auswahlAusSuche`, Test und Klick auf Musik).
- **Chips:** Zahlen stehen an den Chips. Monate ohne Treffer in den gewählten Kategorien und Kategorien ohne Treffer in den gewählten Monaten sind ausgeblendet, solange sie nicht gewählt sind. „Alle“ und „Alle Monate“ heben die Zeile auf.
- **Ausblenden per Skript:** Die Komponente setzt `display: none` an `[data-kategorie]` und an leeren `[data-monat]` nur innerhalb von `.ausblick-liste`. Alte CSS-Regeln, `filterRegeln`, `data-filter` und `data-kategorien` sind aus Seite und Filter entfernt. Die 12 Highlight-Spalten blieben bei jedem Filter sichtbar.
- **Hydration und ohne JavaScript:** `useSyncExternalStore` liefert auf dem Server und beim ersten Rendern eine leere Suche, danach `location.search`. Das Server-HTML und die HTTP-Antwort enthalten die volle Liste, echte Chip-Links und kein `display:none`. Der Server liest die Filterparameter nicht (wie bisher, Cursor F-S8).
- **Seite:** `zaehlen` liefert die Monatsdaten an den Filter. Monatsköpfe tragen `data-monat`. Der Kopf ist `wk-hero ab-hero` nur mit Highlights. Ohne Highlights bleibt `wk-hero`, alter Titel, Monate `h2`, keine Sprungleiste (Test). Die Liste nennt „nach Kategorie und Monat filterbar“ nur im Highlights-Aufbau.
- **Tastatur und Gruppen:** Beide Zeilen sind `role="group"` mit „Kategorien“ und „Monate“, die Navigation heißt „Filter“. Gewählte Chips tragen `aria-current="true"`. Fokus auf Kultur und Enter ergänzte die Auswahl; der Fokusrahmen war sichtbar. Modifier-Klicks bleiben Links.
- **Dunkel und Handy:** Dunkler Kopf `#1f2533`, Text `#f7f8fa` 14,42:1, Absatz `#a0aec0` 6,79:1, Link `#7fb0cf` 6,58:1, Zeile „Zum Vormerken“ `#c9a84c` 6,70:1. Die dunkle Bühne bleibt die dunklere Fläche (`#141c31`). Am Handy 390 px brachen beide Filterzeilen um (Kategorien 139 px, Monate 250 px hoch), ohne waagerechten Überlauf.

## Befunde

### 1. mittel · `web/app/globals.css` Z. 3211–3213 · Plan 7b U9

Der helle Kopf setzt `--ddd-disabled-bg` (`#edf0f4`). Darauf liegen der Einleitungstext in `--ddd-text-muted` (`#718096`, 15 px) mit **3,51:1**, der Link „Entdecken“ in `--ddd-link` (`#457b9d`, 15 px, fett) mit **4,02:1** und die Zeile „Zum Vormerken“ in `#8a6d1f` (12 px, fett) mit **4,28:1**. Für diese Schriftgrößen verlangt WCAG AA 4,5:1. Am Produktionsbau waren die berechneten Farben genau diese Werte; Einleitung und Link wirkten auf dem hellgrauen Grund blass. Die Überschrift `#1b2540` erreicht 13,26:1. Der vorherige Navy-Kopf lag mit `#a0aec0` bei 6,72:1 und mit Gold bei 6,63:1. Der Link ist nicht unterstrichen und hebt sich vom Absatztext nur mit 1,14:1 ab. Im Dunkelmodus reichen dieselben Regeln.

Ersatz in `web/app/globals.css` Z. 3211–3213:

```css
.ab-hero p { color: var(--ddd-text-body); }
.ab-hero p a { color: var(--ddd-filter-fg); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
.ab-hero .overline--gold { color: #6f5718; }
```

`--ddd-text-body` (`#2d3748`) auf `#edf0f4` ergibt 10,49:1, `--ddd-filter-fg` (`#2d5670`) 6,86:1, `#6f5718` 6,02:1. Im Dunkelmodus sind `--ddd-text-body` `#f7f8fa` und `--ddd-filter-fg` `#a9cbe0` (8,98:1); die vorhandene Regel Z. 3214 setzt die Goldzeile dort weiter auf `--ddd-gold`.

### 2. niedrig · `web/components/ausblick-filter.tsx` Z. 46 und `web/lib/ausblick-filter.ts` Z. 80–83 · Plan 7b U10

`bereinigen` streicht gewählte Monate ohne Karte in den gewählten Kategorien. Bleibt danach kein Monat übrig, gilt die leere Monatsliste als „alle Monate“. Unter `?kategorie=food&monat=2027-01` liegt der einzige Food-Termin im März 2027. Die Seite zeigte diesen März-Termin, markierte „Alle Monate“ und ließ die Adresse bei `monat=2027-01`. Unbekannte Werte (`quatsch`, `1999-01`) fielen in der Anzeige weg und blieben ebenfalls in der Adresse, bis der nächste Chip-Klick sie überschrieb. Ein Klick schreibt die bereinigte Auswahl bereits in die Adresse; das Laden einer Adresse tut das nicht.

Ersatz in `web/components/ausblick-filter.tsx` nach Z. 46, sobald `suche` nicht leer ist und die bereinigte Adresse abweicht:

```tsx
const soll = auswahlHref(pfad, auswahl);
if (suche && `${pfad}${suche}` !== soll) window.history.replaceState(window.history.state, "", soll);
```

Damit folgt die Adresse der bereinigten Auswahl. Soll ein Monat ohne Treffer die Liste leer lassen statt die Monatszeile zu öffnen, muss `bereinigen` den letzten unverträglichen Monat behalten und die Komponente die leere Liste zeigen.

## Hinweise ohne neuen Befund

- Das Ausblenden läuft in `useEffect` (`web/components/ausblick-filter.tsx` Z. 52–67). Nach der Hydration kann die volle Liste einen Moment sichtbar sein, bevor die Karten verschwinden. Der frühere CSS-Filter setzte `data-filter` schon beim Rendern.
- `.chip small` bleibt `--ddd-text-muted` auf dem gewählten Chip-Grund `#e3edf3` (3,38:1). Die Regel ist älter als U10 und gilt für alle Chips der Website.
- Ohne Highlights zeigt die Liste weiter den neuen Monatsfilter. U10 gilt für die Liste; U8 verlangt den alten Kopf, Titel und Aufbau, und der Test prüft genau das.

## Gesamturteil

Mehrfachauswahl, Adresse, Chip-Zahlen, Ausblenden, Hydration, ungefilterte Highlights, U8-Kopf, Dunkelmodus, Handy-Zeilen, Tests und Seitengröße entsprechen 7b. Offen ist der Kontrast von Einleitung, Link und Goldzeile auf dem hellen Kopf.

pushfähig: nein

## Nachprüfung

Grundlage: lokaler Branch `claude/highlights`, Commit `cd40f59`, `git diff 02865f1..claude/highlights`. Geprüft nur, ob die Befunde 1 und 2 eingearbeitet sind und nichts Neues kaputt geht. Nichts geändert außer diesem Abschnitt. Nicht gepusht.

Der Diff enthält die Kontrastregeln in `web/app/globals.css`, das Angleichen der Adresse und den Layout-Effekt in `web/components/ausblick-filter.tsx`, die Plan-Historie, Anhang A12 und diesen Bericht.

### Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npx vitest run` | 104 Dateien, 1333 Tests, grün |
| `npx tsc --noEmit` | grün |
| `npm run build` | grün, `/ausblick` vorgerendert, 410 Karten, Monat Dezember 2026 im HTML |

### Befund 1 · eingearbeitet

`web/app/globals.css` Z. 3212–3214 setzt den Absatz auf `--ddd-text-body`, den Link auf `--ddd-filter-fg` mit Unterstreichung und die Goldzeile auf `#6f5718`. Die Dunkelregel Z. 3215 bleibt `--ddd-gold`. Das gebaute CSS enthält dieselben Regeln.

Am Produktionsbau, heller Kopf `#edf0f4`: Absatz `rgb(45, 55, 72)` 10,49:1, Link `rgb(45, 86, 112)` 6,86:1 und unterstrichen, „Zum Vormerken“ `rgb(111, 87, 24)` 6,02:1, Überschrift 13,26:1. Dunkler Kopf `#1f2533`: Absatz und Überschrift `rgb(247, 248, 250)` 14,42:1, Link `rgb(169, 203, 224)` 8,98:1, Goldzeile `rgb(201, 168, 76)` 6,70:1. Einleitung und Link waren hell und dunkel lesbar.

### Befund 2 · eingearbeitet

`web/components/ausblick-filter.tsx` Z. 53–56 gleicht die Adresse per `replaceState` an `auswahlHref` an, sobald `suche` nicht leer ist und die Adresse abweicht. Der Aufruf hängt `location.hash` an und löst kein Filter-Ereignis aus. Ohne Suchteil bleibt die Bedingung falsch.

Am Produktionsbau blieb `/ausblick` unverändert, ebenso `/ausblick#alle-events` mit allen 410 Karten. `?kategorie=musik#alle-events` blieb stehen, zeigte 150 Musik-Karten und ließ den Anker. `?kategorie=food&monat=2027-01#alle-events` wurde zu `?kategorie=food#alle-events`: eine Food-Karte im März, „Alle Monate“ markiert, Anker erhalten. `?kategorie=quatsch,musik&monat=1999-01,2027-01#highlights` wurde zu `?kategorie=musik&monat=2027-01#highlights`, 28 Karten, 12 Listenmonate ausgeblendet, 12 Highlight-Spalten sichtbar. In den folgenden 800 ms kam kein weiteres `replaceState`. Ein Klick auf Kultur ergänzte die Auswahl auf 69 Karten und schrieb `?kategorie=musik,kultur&monat=2027-01`.

Das Ausblenden steht in `useLayoutEffect` (Z. 60–75). Nach dem Laden einer Filteradresse waren die nicht passenden Karten bereits ausgeblendet.

### Urteil

Beide Befunde sind eingearbeitet. Kontrast hell und dunkel, Adressangleich, Anker, der Fall ohne Parameter und der Filter danach entsprechen der Prüfung. Kein neuer Befund.

pushfähig: ja
