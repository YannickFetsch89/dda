# Cursor-Prüfung: Kategorie-Leiste, Restaurant-Pin-Farben, Konto-Titel (17.12.2026)

Grundlage: lokale Commits `a64cac6`, `5fb5da1`, `6f8aeb1` (Diff
`origin/claude/setup-project-structure-5QNOf..HEAD -- web`), `CLAUDE.md`. Nichts geändert außer
diesem Bericht. Nicht gepusht.

Tests: `cd web; npx vitest run` → **1177 passed** · `npx tsc --noEmit` → **Exit 0**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

---

## 1. a64cac6 – Kategorie-Leiste ausdünnen

| Frage | Ergebnis |
|---|---|
| 0 Events → weg, ≥1 → wieder da | `leisteKategorien` filtert `(zaehler[slug] ?? 0) > 0`; Test deckt Reihenfolge und „wieder da“ |
| Reihenfolge | `KATEGORIEN.filter` – unverändert |
| Kostenlos bei 0 | `rahmen.tsx` Z. 159–167: `{gratis > 0 && (…)}` |
| Kategorie-Seiten | nur Leisten-Links ausgeblendet; Routen `/kategorie/…` unberührt |
| Guides / Klappen / Scroll / Rundgang | Guide-Blöcke, `LEISTE_GUIDES_SKRIPT`, `LeisteVerhalten`, `#katleiste` / `.katleiste__inner`, Rundgang-Ziel unverändert |
| Desktop Guide-Seiten (G3) | CSS Z. 2888–2891 unverändert; Guides unabhängig von Event-Filter |
| Leere Leiste denkbar? | Ja, theoretisch: Woche mit 0 Events und 0 Kostenlos → keine Event-Chips. Mobil bleiben Senkrecht-Labels + Guides. **Desktop außerhalb Guides:** G3 blendet Guides aus → Chip-Reihe leer (Befund 1). In Düsseldorf praktisch unwahrscheinlich. |

---

## 2. 5fb5da1 – Restaurant-Pin-Farben

| Farbe | Pin | Symbol | Kontrast Symbol/Grund (berechnet) |
|---|---|---|---|
| Imbiss `#b84a6f` | `--pin-bg` / `--pin-fg: #fff` | weiß | **4,94 : 1** (≥ 3) |
| Kindercafé `#4a9475` | ebenso | weiß | **3,63 : 1** (≥ 3) |
| Restaurant | Navy / Gold | – | 6,63 : 1 (Gold auf Navy) |

Ausgewählter Pin: gemeinsamer Ring `--pin-schatten` für `.gd-pin--art.gd-pin--an` (hell/dunkel). Legende:
Restaurant getrennt; Imbiss/Kindercafé nur wenn im Typ-Filter (`page.tsx` Z. 281–282) – passt zu optionalen
Tabs. API setzt `art` inkl. `imbiss` / `kindercafe` (`guide-karte/route.ts`); Klasse
`gd-pin--art-${art}` in `guide-karte.tsx` Z. 75.

Rot-Grün-Schwäche: Beerenrot (magenta-nah) vs. Salbeigrün + unterschiedliche Icons + Legendentext – Farbe
trägt nicht allein. Keine Reste von „Restaurant & Imbiss“ oder altem Kindercafé-`#b84a6f` außer beim Imbiss
(gewollt). Social-Folien / Ortsseiten ohne diese Pin-CSS.

---

## 3. 6f8aeb1 – „mein düsseldorf“

| Prüfung | Ergebnis |
|---|---|
| Farben hell | `mein` → `--ddd-navy`; `düsseldorf` → `#a8862e` auf `--ddd-bg` **3,23 : 1** (große Schrift ≥ 3) |
| Farben dunkel | `mein` → `--ddd-text`; Ort → `--ddd-gold` auf Dark-BG **≥ 8 : 1** |
| Größe/Gewicht | `.seitentitel h1 .mein-titel__*` mit `inherit`; Spezifität schlägt `.seitentitel span` (14 px) |
| Vorlesen | ein `<h1>` mit zwei Spans und Leerzeichen dazwischen → „mein düsseldorf“ |
| Andere Konto-Seiten | weiter `titel="…"` (string); `ReactNode` abwärtskompatibel |
| metadata | `title: "Mein dies.das"` unverändert |

---

## Befunde

### 1. Desktop-Leiste kann ohne Event-Chips leer wirken

- **Schwere:** niedrig
- **Beleg:** `web/components/rahmen.tsx` Z. 150–167 + G3 in `globals.css` Z. 2888–2890. Wenn
  `leisteKategorien` und `gratis` nichts liefern, bleiben auf Desktop-Nicht-Guide-Seiten keine `.katitem`
  sichtbar (Guides `display: none`).
- **Lage:** Mobil und Guide-Desktop OK; Live-Woche in Düsseldorf praktisch nie leer.
- **Ersatztext** (optional, nur wenn Auftraggeber eine Mindestanzeige will), z. B. nach den Kategorie-Links:

```tsx
        {leisteKategorien(zaehler).length === 0 && gratis === 0 && (
          <span className="katitem katitem--leer nur-desktop" aria-hidden />
        )}
```

Besser: nichts bauen, Beobachtung beim Abnahme-Lauf reicht.

---

## Abgehakt ohne Befund

- vitest/tsc grün; Diff nur die neun erwarteten `web/`-Dateien
- Leisten-Logik + Tests; Pin-Kontraste; Legende/Filter; Titel-Kontrast und Spezifität

---

## pushfähig: ja

Kein Befund **hoch** oder **mittel**. Push nur mit OK des Auftraggebers (Push = Live-Deploy).
