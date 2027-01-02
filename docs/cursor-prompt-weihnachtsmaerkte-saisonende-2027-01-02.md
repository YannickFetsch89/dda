# Cursor-Prüfung: Weihnachtsmärkte Saisonende (Schalter aus) – Prompt

Branch `claude/fork-orte-guide-935048`, Commit 763cc9d1 (gegenüber dem Hauptstand
`origin/claude/setup-project-structure-5QNOf`). Bitte Bericht als
`docs/cursor-pruefung-weihnachtsmaerkte-saisonende-2027-01-02.md` mit Befunden WM-1 … (Schwere hoch/mittel/niedrig) und
Urteil „pushfähig: ja/nein“. Push = Deploy.

## Kontext
Plan `docs/plan-weihnachtsmaerkte-2026-11-17.md`: Zeitplan-Zeile „Sa 02.01.2027: Schalter aus“, Abschnitt 5.6
(Einbaustellen) und E10. E10 lautet: kein 410 und kein noindex zum Saisonende, Hub und Detailseiten bleiben erreichbar
und in der Sitemap.

Der Auftraggeber möchte die Weihnachtsmärkte jetzt von der Website nehmen.

## Änderung
- `web/lib/schalter.ts`: `WEIHNACHTSMAERKTE_VERLINKT = false`.
- `web/public/llms.txt`: Die Zeile „Weihnachtsmärkte“ unter „## Guides“ ist entfernt. Im Magazin-Absatz bleibt
  „Saisonthemen wie Weihnachtsmärkte“ stehen.
- Nur Doku: `CLAUDE.md` (Termine) und `docs/handoff/orte-guide.md`.

## Zu prüfen
1. **Sichtbare Stellen:** Verschwinden nach dem Schalter alle Stellen aus 5.6?
   - Menü, Mobilmenü und Footer: `components/client.tsx` GUIDE_LINKS, `components/rahmen.tsx` mit Footer-Spalte und
     Markenabsatz.
   - `/guides`-Kachel (`lib/guide-hubs.ts`, `app/guides/page.tsx`).
   - Magazin-Übersicht (`components/magazin-uebersicht.tsx`).
   - Kategorie food/familie (`app/kategorie/[slug]/page.tsx`) und `food/maerkte` (`app/kategorie/[slug]/[unter]/page.tsx`).
   - Markt-Kasten und Hub-Link auf Eventseiten (`app/event/[kategorie]/[slug]/page.tsx`).
   - Startseiten-Box (`components/wm-startbox.tsx`).
   - FAQ (`lib/guide-texte.ts`).
   - Links aus den Stadtereignissen (`lib/stadtereignisse.ts`).
2. **Übersehene Stellen:** Verlinkt noch etwas ohne Schalter auf `/guides/weihnachtsmaerkte` oder
   `/weihnachtsmaerkte…`? Zum Beispiel Startseite, Stadtteil- oder Ortsseiten, Magazin-Beiträge, App-Texte, Social,
   Newsletter, JSON-LD, Breadcrumbs.
   Bitte je Fundstelle angeben: gewollt (E10) oder zu entfernen.
3. **Erreichbarkeit (E10):** Hub `/guides/weihnachtsmaerkte` und die Detailseiten antworten weiter mit 200. Sie bleiben
   indexierbar und stehen in der Sitemap. Der Schalter greift weder in `app/sitemap*`/`lib/sitemap*` noch in die
   Robots-Angaben ein.
4. **Cache:** Werden gespeicherte Seiten (Seiten-Speicher `web/cache-speicher.cjs`, „use cache“) nach dem Deploy neu
   gebaut? Oder zeigen Menü und Footer einzelner Seiten noch tagelang den alten Link? Wenn ja: Wie lange, und reicht
   der Deploy mit Leeren des inaktiven Ordners?
5. **Tests:** `cd web; npx vitest run` (1.695 grün) und `npx tsc --noEmit`. Hängen Tests still vom Wert `true` ab
   (z. B. `tests/weihnachtsmaerkte.test.ts`, `tests/stadtereignisse.test.ts` mit Mock)?
6. **App:** Nutzt die Capacitor-App (`app/`) eigene Menü- oder Startseiten-Links auf die Weihnachtsmärkte?
