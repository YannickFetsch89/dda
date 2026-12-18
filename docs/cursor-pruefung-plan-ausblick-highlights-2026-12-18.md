# Cursor-Prüfung: Bauplan Ausblick-Highlights (18.12.2026)

Grundlage: `docs/plan-ausblick-highlights-2026-12-18.md` (Bauplan, Anhang A0; Nachprüfung Anhang A1), `CLAUDE.md`.
Nichts geändert außer diesem Bericht. Nicht gepusht.

**Nachprüfung:** Befunde 14–17 · **Vollprüfung:** 18–24 · **Zweite:** 25–28 ·
**Dritte Vollprüfung:** **baubereit: ja** · **Nachprüfung A5:** **baubereit: nein** (31–35) ·
**Kurzprüfung A6:** **baubereit: nein** (36–38) · **Letzte Kurzprüfung A7:** **baubereit: ja**.

Gelesen und gegen den Code gehalten: Design-Referenz
`docs/mockups/ausblick-highlights-2026-12-18.html` (als Datei; Browser `file://` war gesperrt,
Umschalter und Kalender-Ablauf im Markup/CSS/JS nachvollzogen), abhängiger Plan
`docs/plan-kalender-export-2026-12-18.md` (Status: Entwurf), Recherche
`docs/highlights/*.csv`, sowie `web/lib/ausblick.ts`, `daten.ts`, `sitemap-gruppen.ts`,
`symbolbild.ts`, `bilder.ts`, `fuer-dich.ts`, `konto/vorlieben.ts`, `konto/route.ts`,
`konto/merk-*.ts`, `rahmen.tsx` / `globals.css`, `pipeline/deduplication.py`,
`docs/plan-sitemap-indexierung-2026-12-11.md` (E4, 6a).

Maßstab: **baubereit: ja** nur ohne offene Befunde **hoch** oder **mittel**.

---

## Kurzprüfung (Punkte 1–8)

### 1. Ausblick ab heute (E2) und eigenes Bild (E18)

- Heute: `ausblickLaden` lädt nur `fernPoolLaden` (Tag ≥ `FERN_AB_TAG` = 61). `istAusblickEvent`
  filtert Rang ≤ 2, `ort_id` in Spielstätten, `grundstufe === 3`, nicht Stamm, nicht abgesagt – **kein**
  Bildfilter. Schritt 2/2b sind nötig.
- Sitemap E4 (`plan-sitemap-indexierung`, E4): **jedes** `istAusblickEvent` (Tag 0–365) gehört in die
  Gruppe `ausblick`, nicht in `events`. Die Seite `/ausblick` war bisher nur Fernpool; die Sitemap
  schon breiter. Schritt 2b behauptet das Gegenteil → Befund 1.
- Seitengröße: `/ausblick` rendert die Liste einmal (Sitemap-Plan 6a). Nah+Fern vergrößert die
  HTML-Last erneut; Plan ohne Größen-/Fallback-Strategie → Befund 3.
- Eigenes Bild: Anzeige nutzt `eventBildUrl` bei gesetztem `bild_url`, sonst Client-`symbolbild()`
  → `/fallback/…`. In `bild_url` landen Fallback-Pfade praktisch nicht (Symbolbild ist Anzeige-Fallback).
  Sichere Erkennung für E18: nicht-leeres `bild_url` und Pfad nicht unter `/fallback/`. Kaputte
  Proxy-Bilder: kein Bestand „bekannt kaputt“; „soweit bekannt“ ist heute leer → Befund 9.

### 2. Highlight-Wert (E7–E11)

- Signale belegbar über geplante Spalten (`kapazitaet_klasse`, `bekanntheit`, `highlight`) bzw.
  vorhandene Felder (`datum_bis`, Bündelung, `grundstufe()`).
- Keine Tabelle `event_quellen`. Anzahl = Länge von `events.quellen` (JSONB, gesetzt in
  `pipeline/deduplication.py`). Website-Select (`daten.ts` `SPALTEN_VARIANTEN`) lädt `quellen`
  **nicht** → Schritt 3 muss das nachziehen (Plan erwähnt „prüfen“).
- E8 (4/Haus, 6/Kategorie, 1 Heimspiel/`istHeimspiel`) widerspricht E3 nicht: bei &lt; 12 Kandidaten
  weniger zeigen. Caps nur bei Auswahl, nicht Auffüllzwang.
- `grundstufe` 2→5 Punkte ist wirkungslos, solange Kandidaten = `istAusblickEvent` (nur Stufe 3)
  → Befund 4.

### 3. Personalisierung (E3, E13, E14)

- Passt zum Muster „Für dich“: Einwilligung `profiles.personalisierung`, `event_sensibel` weder
  Eingabe noch Vorschlag, Merkliste inkl. Vergangenheit („Erlebt“) als Signal – im Plan klar.
- Route analog `kontoRoute` + `kontoAntwort` → Anmeldung, `Cache-Control: private, no-store`.
  Seite bleibt serverseitig allgemein → Canonical/Sitemap/Indexierung unberührt. OK.

### 4. Ansicht merken (E15)

- `localStorage` `ddd-highlights-ansicht`: OK; Datenschutz §7 listet den Schlüssel noch nicht → Befund 10.
- `profiles.praeferenzen.highlights_ansicht`: `vorliebenPruefen` kennt nur Interessen-Listen
  (`version: 1`) und verwirft Unbekanntes → Befund 2.

### 5. Kalender (E19) und Merken (E21)

- Abhängiger Kalender-Plan ist **Entwurf** (offene Q1/Q2); Highlights brauchen `web/lib/kalender.ts`
  und `GET /api/kalender?ids=` (K5) plus App-Launcher (K6) → Befund 5.
- Merk-Weg: `MERKLISTE_MAX = 500`, sensible Events / Mindestalter über bestehende API – Plan E21
  deckt das ab. Overlay-Texte und Dialog mit Fokus: in Schritt 6 genannt, Mockup ohne Fokusfalle –
  in Umsetzung absichern (Befund 11).

### 6. Klebende Leiste (E20)

- Live: Kopf `sticky` bei `--app-oben`, `--kleben-oben` = Kopf-Unterkante; Kategorie-Leiste mobil
  ebenfalls `sticky` (`rahmen.tsx` / `LeisteVerhalten`). Guide-Leisten nutzen
  `top: calc(var(--kleben-oben) + …)`. Mockup: `.leiste { top: 0 }` → Befund 6.

### 7. SQL, Stadtereignisse, Orte, KI, Admin, Schalter

- Schritt 0 SQL + RLS + Kontrollblock: Rahmen OK.
- E12 Termine nur mit Beleg / „Termin folgt“: im Plan und Schritt 1 verankert.
- E10 Clubs nachholen: im Plan ausdrücklich Schritt 1 – OK.
- E11 in `categorizer.py` + `HIGHLIGHT_KI_AUS`: vorgesehen; Kosten erst in Schritt 4 → Befund 12.
- Admin Schritt 7 und `HIGHLIGHTS_AKTIV` (E16): OK. Abnahme nennt `HIGHLIGHT_KI_AUS` nicht → Befund 13.

### 8. Lücken / Widersprüche / Reihenfolge

- Schritt 2b + Abnahme 1 widersprechen Sitemap E4 und E18 (Befunde 1, 7).
- Kalender-Abhängigkeit vor/mit Schritt 6 klären (Befund 5).
- Reihenfolge 0→1→2/2b→3→4→5→6 sonst schlüssig; 6b Startseite nach Stadt-Highlights OK.
- Abnahme sonst prüfbar (Texte, 12er-Deckel, Bildregel, Stichprobe Gewichte).

---

## Befunde

### 1. hoch · Plan Schritt 2b und Abnahme 1 · Sitemap E4 falsch wiedergegeben

Schritt 2b: „Die Teil-Sitemap `ausblick` bleibt bei Tag 61–365, weil Tag 0–60 schon in der Sitemap
der Events steht (Plan Sitemap-Indexierung E4).“ Abnahme 1: „Die Teil-Sitemap `ausblick` ist
unverändert.“

Tatsächlich (Sitemap-Plan E4, `istAusblickEvent` in `sitemap-gruppen.ts`): Ausblick-Events stehen
**unabhängig vom Datum** in `ausblick` und **nicht** in `events`. Die Seite nutzt bisher nur den
Fernpool; die Sitemap schon Tag 0–365. Ein wörtliches „Sitemap auf 61–365 begrenzen“ würde nahende
Ausblick-Events falsch zuordnen oder doppelten.

Vorschlag: Schritt 2b streichen bzw. ersetzen: nur `ausblickLaden` um Nahpool erweitern;
Sitemap-Zuordnung unverändert über `istAusblickEvent`. Abnahme 1: Sitemap-Logik E4 bleibt;
Mitgliedschaft ändert sich durch E18 (weniger URLs in `ausblick`).

### 2. mittel · Plan E15 · `praeferenzen.highlights_ansicht` kollidiert mit `vorliebenPruefen`

`web/lib/konto/vorlieben.ts`: Speichern über Interessen-Routen baut ein Objekt nur aus Whitelist-
Listen (`version: 1`). Ein Feld `highlights_ansicht` geht verloren oder Interests-PATCH löscht es.

Vorschlag: UI-Präferenz getrennt speichern (eigenes Profil-Feld, Nested-Key mit eigener Lese-/Schreib-
Route, oder `praeferenzen`-Version 2 mit explizitem Merge, der Interessen und Ansicht erhält). Im Plan
einen Satz zur API.

### 3. mittel · Plan Schritt 2b / Risiken · Seitengröße nach Nah+Fern

Früher 2,6 MB HTML bei doppelter Liste (behoben durch 6a). Nahpool (~Tag 0–60) + Fernpool +
Highlight-Karten erhöht die Last wieder; Plan nennt keine Obergrenze, kein Messziel, kein
Notaus (z. B. Listenzeilen ab Monat n).

Vorschlag: Risiko + Abnahme-Punkt (Payload nach Bau messen; Schwelle und ggf. Nachzug). Filter
„nur mit Bild“ (E18) mindert, ersetzt aber keine Zahl.

### 4. mittel · Plan Abschnitt 4 · Signal Grundstufe 2 vs. Kandidatenkreis

`istAusblickEvent` verlangt `grundstufe(e) === 3`. Punkte „2 → 5“ differenzieren nie, wenn
Highlights ⊆ Ausblick-Liste. Unklar, ob Highlights einen weiteren Pool (Stufe ≥ 2) meinen – dann
widerspräche das der Liste und E18 „nirgends im Ausblick“.

Vorschlag: Kandidaten = dieselben wie `istAusblickEvent` (+ E18); Grundstufe-Zeile nur „3 → 15“
oder streichen. Oder bewusst weiteren Pool nur für KI-Bekanntheit (E11), nicht für die 12 Karten.

### 5. mittel · Abhängigkeit · Kalender-Plan noch Entwurf

E19/E21 und Schritt 6 brauchen Bausteine/Route/App aus
`docs/plan-kalender-export-2026-12-18.md` (Status Entwurf, Q1/Q2 offen). Ohne Freigabe/Bau keine
abnehmbare Export-Datei.

Vorschlag: Kalender-Plan freigeben (oder Mindestumfang K4–K6/K8 als Teilschritt vor Highlights-Schritt 6
verbindlich machen). Reihenfolge im Highlights-Plan vermerken.

### 6. mittel · Plan E20 / Mockup · Sticky-Offset unter Kopf und Kategorie-Leiste

Mockup: `.leiste { position: sticky; top: 0 }`. Live: `--kleben-oben` unter dem klebenden Kopf;
mobil zusätzlich klebende `katleiste` (`globals.css`, `rahmen.tsx`). Ohne Offset Überdeckung oder
Springen; App: `--app-oben`.

Vorschlag: Im Plan/Schritt 6: `top: var(--kleben-oben)` (ggf. + Höhe der Kategorie-Leiste solange
sichtbar/kompakt, Muster Guide-`--fb-leiste-h`); Abnahme Handy mit offener und eingeklappter
Katleiste und in der App-Hülle.

### 7. mittel · Plan Abnahme 1 vs. E18 · „Sitemap unverändert“

E18 ändert `istAusblickEvent` → Teil-Sitemap `ausblick` verliert Events ohne Bild (gewollt). Abnahme 1
fordert Unverändertheit.

Vorschlag: Abnahme 1: Zeitraum der Seite ab heute; Sitemap weiter nach E4 über `istAusblickEvent`
(nach E18 mit Bildregel); keine Doppelung in `events`.

### 8. niedrig · Plan Abschnitt 4 / Schritt 3 · Quellenanzahl

Keine `event_quellen`-Tabelle; nutzen `events.quellen` (Array-Länge − 1 für „weitere“, Cap 15).
Select in `daten.ts` ergänzen oder Wert serverseitig nur für Highlight-Berechnung laden.

Vorschlag: Im Plan „JSONB `events.quellen`, kein `event_quellen`“ festschreiben.

### 9. niedrig · Plan E18 · Kaputte Bilder

Kein gespeicherter Zustand „Proxy 404“. Start: `bild_url` gesetzt und nicht `/fallback/…`.
Später optional Sperrliste/HEAD – nicht blockierend.

Vorschlag: Satz „Start ohne bekannte kaputte URLs; Nachzug wenn Proxy-Fehler persistiert werden.“

### 10. niedrig · Plan E15 · Datenschutzerklärung

`web/app/datenschutz/page.tsx` §7 listet localStorage-Zwecke; `ddd-highlights-ansicht` fehlt.
Konto-`praeferenzen`-Erweiterung: kurzer Hinweis in Konto-Abschnitt, falls Ansicht im Profil landet.

Vorschlag: Schritt „Datenschutz-Text“ in 6 oder 8; Kalender-Plan K7 (keine DS-Änderung für .ics) bleibt.

### 11. niedrig · Plan Schritt 6 / E19–E21 · Barrierefreiheit

Mockup-Overlays sind sichtbarer Text (gut). Dialog „auch merken?“: Fokus auf „Ja“, Esc = Nein –
Fokusfalle/`role="dialog"`/`aria-modal` im Plan kurz fordern. Auswahlmodus: Kachel nicht mehr als
Link, sondern Toggle (`aria-pressed`).

Vorschlag: 2–3 Sätze unter Schritt 6 oder Abnahme 5.

### 12. niedrig · Plan Schritt 4 · KI-Kosten

„Kosten schätzen und im Plan nachtragen“ steht, Zahl fehlt noch (Haiku, Kandidaten Stufe ≥ 2,
Tag 0–365, Nachlauf).

Vorschlag: Vor Livegang von `HIGHLIGHT_KI_AUS`=aus Schätzung + Deckel wie Magazin-Bild.

### 13. niedrig · Plan Abnahme · Schalter `HIGHLIGHT_KI_AUS`

E11/Schritt 4 und Anhang A nennen den Notaus; Abschnitt 6 Abnahme nicht.

Vorschlag: Abnahme-Punkt: bei `HIGHLIGHT_KI_AUS` keine neuen `bekanntheit`-Writes; Highlights ohne
dieses Signal weiter lauffähig.

---

## Geprüft, ohne Befund (Kern)

1. **E8 Vielfalt** mit E3 (&lt; 12 OK) und `istHeimspiel` in `ableitungen.ts` – konsistent.
2. **E9/E10/E12** Spalten/Tabelle und Clubs-Nachzug im Plan verankert; Kinos/Museen ohne Klasse OK.
3. **E14 API-Sicherheit** über bestehendes `kontoRoute`-Muster abbildbar; Seite bleibt öffentlich
   indexierbar.
4. **E13** Einwilligung, Sensibel, Merkliste inkl. Vergangenheit – anschlussfähig an `fuer-dich` /
   `mein-bereich`.
5. **E16/E17** Schalter und Startseiten-Box aus Stadt-Highlights – klar; `ausblickBox` bleibt
   wiederverwendbar.
6. **E21** Grenzen 500 / sensibel / Gerät ohne Konto – bestehende Merk-Wege.
7. **Mockup-Abläufe** Login-Texte, Ansicht A/B, Kalender-Auswahl inkl. Graufilter und
   Merkliste-Dialog – decken E1, E4–E6, E19–E21 funktional ab (Sticky-Offset ausgenommen).

---

## Gesamturteil (erste Prüfung)

baubereit: **nein**

Vor dem Bau Plan-Text nachziehen: Sitemap E4 korrekt (Befund 1 + 7), Ansicht-Speicher ohne
Vorlieben-Whitelist-Konflikt (2), Seitengröße (3), Kandidaten/Grundstufe (4), Kalender-Abhängigkeit
(5), Sticky-Offset (6). Niedrige Befunde 8–13 können mit in denselben Plan-Commit oder in die
ersten Bauschritte.

Danach erneut kurz gegen Anhang A0 prüfen; Umsetzung später nach Anhang A.

---

## Nachprüfung (18.12.2026, Anhang A1)

Grundlage: Plan-Stand „Cursor-Befunde 1–13 eingearbeitet“, Historie Z. 164–169. Nichts geändert außer
diesem Bericht. Nicht gepusht. Abgleich Plan ↔ Code mit Datei:Zeile.

### Befunde 1–13 – Umsetzung

| Nr. | Thema | Ergebnis | Beleg im Plan |
|---|---|---|---|
| 1 | Sitemap E4 / Schritt 2b | erledigt | Schritt 2b Z. 106; Abnahme 1 Z. 118 |
| 2 | Ansicht nicht in `praeferenzen` | erledigt (Rest: Spaltenrecht, Befund 14) | E15 Z. 56; Schritt 0 Z. 103 |
| 3 | Seitengröße Ziel + Ausweg | erledigt | Schritt 2b Z. 106; Risiken Z. 144 |
| 4 | Grundstufe kein Signal | erledigt | Abschnitt 4 Z. 88–89 |
| 5 | Kalender-Abhängigkeit | erledigt | Schritt 5b Z. 110; Risiken Z. 145–146 |
| 6 | Sticky `--kleben-oben` | erledigt (Feinschliff Befund 16) | E20 Z. 61; Abnahme 5 Z. 125–126 |
| 7 | Abnahme vs. E18 Sitemap | erledigt | Abnahme 1 Z. 118; E18 Z. 59 |
| 8 | `events.quellen` | erledigt | Abschnitt 4 Z. 84 |
| 9 | Kaputte Bilder | erledigt | E18 Z. 59 |
| 10 | Datenschutz | erledigt | E15 Z. 56; Schritt 6 Z. 111 |
| 11 | Barrierefreiheit | erledigt | Schritt 6 Z. 111 |
| 12 | KI-Kosten | erledigt in E11; Schritt 4-Text veraltet (Befund 15) | E11 Z. 52; Schritt 4 Z. 108 |
| 13 | `HIGHLIGHT_KI_AUS` Abnahme | erledigt | Abnahme 9 Z. 132–133 |

### Gezielte Code-Prüfung

**E15 / Route / RLS**

- Eigene Spalte statt `praeferenzen`: richtig gegen `vorliebenPruefen`
  (`web/lib/konto/vorlieben.ts` Z. 37–47) – Interessen-PUT überschreibt die Ansicht nicht mehr.
- `kontoRoute` (`web/lib/konto/route.ts`): GET/PATCH auf `/api/konto/highlights` passt (Anmeldung,
  `Cache-Control: private, no-store` Z. 76–83/200; PATCH mit `json: true` und `aendernd: true` wie
  andere Konto-Routen, Origin-Check Z. 140). Profil kommt über `nutzerClient` + `profilLaden`
  (Z. 177–183) – nur die eigene Zeile.
- RLS: `Eigenes Profil ändern` erlaubt UPDATE nur `id = auth.uid()`
  (`database/admin_rest_2026-11-23.sql` Z. 167–171; zuvor `auth_rollen.sql` Z. 123–127). OK.
- **Lücke:** `GRANT UPDATE (anzeigename, praeferenzen, onboarding_fertig_am, letzte_aktivitaet_am)`
  (`database/konten_2026-11-16.sql` Z. 90). Neue Spalten bekommen **kein** UPDATE-Recht von allein
  (vgl. Stammdaten: bewusst kein Grant, `konten_stammdaten_2026-11-17.sql` Z. 53–54). Schritt 0
  („bestehende Profil-Regeln“) nennt RLS, nicht das Spaltenrecht → Befund 14.
- `PROFIL_SPALTEN` / `KontoProfil` (`route.ts` Z. 14–39) enthalten `highlights_ansicht` noch nicht;
  ohne Erweiterung liefert GET/`/api/konto/ich` die Ansicht nicht → Befund 17.

**E18 / Sitemap**

- Erkennung (`bild_url` gesetzt, nicht `/fallback/`): stimmig zu `symbolbild.ts` (Anzeige-Fallback)
  und `bilder.ts` `eventBildUrl`.
- `eventsZuordnen` (`web/lib/sitemap.ts` Z. 205–219): zuerst `istAusblick` → Gruppe `ausblick`;
  Rest nur mit `nahIds` und Serienregel → `events`. Fern ohne Ausblick (z. B. ohne Bild nach E18) →
  nirgends. Entspricht E18 Z. 59. Aufruf in `sitemap-gruppen.ts` Z. 69–75 übergibt
  `istAusblickEvent`.

**E11**

- Kandidatenkreis = `istAusblickEvent` inkl. E18: Abschnitt 4 Z. 88 und E11 Z. 52 deckungsgleich.
- Kosten in E11 geschätzt; Notaus beschrieben. Schritt 4 Z. 108 sagt noch „Kosten schätzen und im
  Plan nachtragen“ → Befund 15.

**E20**

- `top: var(--kleben-oben)` inkl. `--app-oben`: `globals.css` Z. 131–132. Richtig.
- Verweis auf `--fb-leiste-h` / `LeisteVerhalten`: `--fb-leiste-h` gilt der **Guide**-Filterleiste
  (`globals.css` Z. 1583–1590), nicht der Kategorie-Leiste. `LeisteVerhalten` steckt in
  `web/components/client.tsx` Z. 604ff (nur eingebunden in `rahmen.tsx`). Katleiste klebt mobil mit
  `top: var(--app-oben)` und `z-index: 30` unter dem Kopf (`globals.css` Z. 235–238) → Befund 16.

**Abschnitt 4, Schritte 0/2b/5b/6, Abnahme, Risiken**

- Grundstufe entfernt, `events.quellen` benannt: OK.
- 2b Sitemap + Seitengröße mit Ziel/Ausweg: OK.
- 5b Kalender (Plan weiter Entwurf): OK, Risiko Z. 145–146.
- Abnahme 1, 5, 9–11: OK.
- Risiken Seitengröße + Kalender: OK.

### Neue Befunde

### 14. mittel · Plan Schritt 0 / E15 · `GRANT UPDATE` für `profiles.highlights_ansicht` fehlt

Authenticated darf nur vier Spalten updaten (`database/konten_2026-11-16.sql` Z. 90). Schreibende
Konto-Routen nutzen `ctx.db` (Nutzer-JWT), z. B. `vorlieben/route.ts` Z. 35. Ohne
`GRANT UPDATE (highlights_ansicht) …` schlägt PATCH fehl, obwohl RLS die eigene Zeile erlaubt.
Schritt 0 Z. 103 spricht nur von „bestehenden Profil-Regeln“.

Vorschlag: In Schritt 0 und Kontrollblock: Spalte + CHECK (`NULL`/`'uebersicht'`/`'galerie'`) +
`GRANT UPDATE (highlights_ansicht) ON public.profiles TO authenticated` + Prüfung
`has_column_privilege(..., 'UPDATE')`.

### 15. niedrig · Plan Schritt 4 · Kosten-Text veraltet

E11 Z. 52 enthält die Schätzung; Schritt 4 Z. 108 fordert sie noch nachzutragen.

Vorschlag: Schritt 4 auf „Kosten laut E11; Notaus und Nachlauf testen“ kürzen.

### 16. niedrig · Plan E20 · `--fb-leiste-h` ist Guide-Muster, nicht Katleiste

Blind `--fb-leiste-h` zu setzen wäre falsch. Katleiste hat keine solche Variable; sticky-Verhalten
weichen ab (gleiche `top` wie Kopf, niedriger z-index).

Vorschlag: „eigene CSS-Variable nach Messung (Handy, kompakt/offen, App); Muster analog Guide,
nicht dieselbe Variable.“ `LeisteVerhalten` korrekt als `client.tsx` nennen.

### 17. niedrig · Plan E15 / Schritt 5 · `PROFIL_SPALTEN` und GET-Inhalt

Ohne Erweiterung von `PROFIL_SPALTEN` (`route.ts` Z. 14–18) liest keine Konto-Route die Spalte.
Unklar, ob GET `/api/konto/highlights` die Ansicht auch **ohne** Personalisierung zurückgibt
(E14-GET sonst leer wie `fuer-dich`).

Vorschlag: Schritt 5: Spalte in `PROFIL_SPALTEN`/`KontoProfil`; GET liefert `highlights_ansicht`
immer (eingeloggt), persönliche Karten nur mit Einwilligung – oder Ansicht über `/api/konto/ich`.

### Keine neuen Widersprüche (Kern)

- E14 GET (persönlich) und E15 PATCH (Ansicht) auf derselben Route sind mit zwei Exporten in einer
  `route.ts` üblich und mit `kontoRoute` vereinbar.
- E18-Sitemap-Folge und `eventsZuordnen` widersprechen sich nicht.
- E3/E8 und dünne Monate bleiben konsistent.
- Kalender weiter Entwurf: durch 5b + Risiko abgefangen, kein neuer Widerspruch.

### Gesamturteil Nachprüfung

baubereit: **nein** *(Stand A1; Befunde 14–17 danach im Plan nachgezogen – siehe Vollprüfung)*

Befunde 1–13 waren inhaltlich eingearbeitet. Offen war **Befund 14** (Spalten-UPDATE-Recht). Befunde
15–17 niedrig. Danach Vollprüfung Anhang A2.

---

## Vollprüfung (18.12.2026, Anhang A2)

Grundlage: Plan-Stand „Cursor-Befunde 1–17 eingearbeitet“, Historie Z. 164–173. Gelesen: gesamter Plan
E1–E21, Abschnitt 4, Schritte 0–8, Abnahme, Risiken; Mockup (Markup/CSS/JS); Kalender-Plan (Entwurf);
`docs/highlights/*.csv` (241 Orte / 43 belegt; 45 Jahreskalender-Zeilen); bisheriger Bericht. Code wie
in A2 gefordert. Nichts geändert außer diesem Bericht. Nicht gepusht.

Maßstab unverändert: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Befunde 14–17

| Nr. | Im Plan? | Stelle |
|---|---|---|
| 14 GRANT + Kontrollblock | ja | Schritt 0 Z. 103 |
| 15 Kosten-Text Schritt 4 | ja | Schritt 4 Z. 108 |
| 16 eigene Katleiste-Variable | ja | E20 Z. 61 |
| 17 PROFIL_SPALTEN + GET-Inhalt | ja | Schritt 5 Z. 109 |

### Antworten auf die sechs Pflichtfragen

**1. Schritte baubar?** Größtenteils ja gegen bestehenden Code (`ausblick.ts`, Pools, `eventsZuordnen`,
`kontoRoute`, Merk-Weg, Admin-Muster). Offen: Kalender weiter Entwurf (5b/Risiko OK);
**E11** ohne Python-Pendant zu `istAusblickEvent` (Befund 19); **Persönliche Punkte „Haus aus den
Interessen“** ohne Datenfeld (Befund 18); neue Spalten in Orte-/Event-Selects und Admin-Whitelist
müssen mitgebaut werden (in Schritten angelegt, Details Befund 22/23).

**2. Widersprüche?** Mockup `details open` vs. E1 eingeklappt (Befund 20); Spaltenname
`events.highlight` vs. bestehendes Empfelungs-`highlight_der_woche` / Admin-„Highlight“ (Befund 21);
E13 „gleiche Regeln wie Für dich“ vs. erweiterte Merk-/Haus-Signale (teilweise Absicht, aber Haus-
Signal unklar → 18). Sonst E2/E18/Sitemap, 8+4/E8, E15/GRANT, E20 konsistent.

**3. Fehlende Schritte?** Kein eigener Schritt „Orte-Select / SPALTEN um Kapazität“ und
„BEARBEITBAR + Admin-Feld“ – gehört in 3/7, sollte explizit werden (22, 23). Datenschutz in Schritt 6.
Tests in 2–5 und Abnahme 11. App/Kalender in 5b. Dunkelmodus in Schritt 6, nicht in Abnahme (24).
Rückweg vorhanden.

**4. Zahlen?** 12 / 8+4 / 4/6/1 widerspruchsfrei mit E3 (&lt;12 OK). Schwelle 25: L allein reicht, S/ohne
Klasse (0/5) praktisch nie ohne Bekanntheit/Quellen – gewollt, aber Abnahme sollte Stichprobe
kleiner Häuser nennen (24). Seitengröße 1,5 MB / 130 kB + Ausweg OK. Kosten E11 OK. CSV 241/43
stimmt mit E10.

**5. Sicherheit / Datenschutz?** Konto-Route-Muster (Auth, Origin bei PATCH, `no-store`, eigene Zeile,
GRANT) OK. Einwilligung und `event_sensibel` wie Für-dich. Merkliste inkl. Vergangenheit über
`eventsFuerIds` ohne Datumsfilter (`merkliste-events.ts` Z. 19–20) – E13 belegbar. Seite bleibt
öffentlich. Datenschutz-Texte in E15/Schritt 6 vorgesehen.

**6. Abnahme vollständig?** Kernpfade ja. Lücken: Vielfalt 4/6/1 und Redaktion ja/nein nicht
explizit; Dunkelmodus; `HIGHLIGHTS_AKTIV` aus (nur E2); Namenskollision Admin (21); Mockup-Default
(20). Anhang A (nach Bau) deckt mehr ab.

### Durchgang E1–E21 (kurz)

| E | Urteil |
|---|---|
| E1 | Chip + Abschnitt eine Sache; Default eingeklappt – Mockup widerspricht (20) |
| E2 | `ausblickLaden` + Nahpool baubar; 12 Monate wie Mockup |
| E3 | 8+4 + Auffüllen + weniger als 12 – OK mit E8 |
| E4 | Übersicht/Galerie + Material Symbols – Mockup deckt ab |
| E5 | Texte = Mockup; keine Vorschaubilder im summary – OK |
| E6 | `KONTEN_AKTIV` via `kontenAktiv()` (`konto/konfig.ts`); Mockup ohne Zustand „eingeloggt ohne Einwilligung“ (24) |
| E7–E8 | Signale/Caps OK; Redaktion vs. Caps unklar (24) |
| E9 | Feld nötig; Name kollidiert mental/Admin mit Wochen-Highlight (21) |
| E10 | CSV 241/43; Clubs nachholen Schritt 1; Orte-Select muss Spalten laden (22) |
| E11 | Kosten/Notaus OK; Filter in Python unklar (19) |
| E12 | Band + Beleg; Admin Schritt 7 |
| E13–E14 | Anschluss Für-dich/API OK; Haus-Signal nicht (18) |
| E15 | Spalte + GRANT + PATCH – baubar nach Schritt 0/5 |
| E16 | `schalter.ts`-Muster wie andere Website-Schalter |
| E17 | `ausblickBox` / `AusblickStartBox` – aus Stadt-Highlights umbauen (6b) |
| E18 | Erkennung + `eventsZuordnen` bestätigt |
| E19–E21 | Mockup-Ablauf deckt ab; 5b Abhängigkeit |
| E20 | `--kleben-oben` + eigene Variable – OK |

### Neue Befunde (ab 18)

### 18. mittel · Plan Abschnitt 4 / E13 · „Haus aus den Interessen“ nicht belegbar

Persönliche Punkte: „Haus aus den Interessen 15“. In `praeferenzen` gibt es keine Lieblingshäuser.
`vorlieben.ts` Z. 17: `orte` = Guide-Hubs (`restaurants-cafes`, `kneipen-bars`, `clubs`,
`spielplaetze`). `fuer-dich.ts` `bewerten` (Z. 165–204) gewichtet Kategorie, Unterkategorie,
Stadtteil, Merkmale und Merk-Bezug (Reihe/Ort) – **kein** Interessen-Haus.

Vorschlag: Streichen oder umdeuten (z. B. Guide-`orte` → grobe Typ-Treffer). Echtes Haus-Signal nur
über Merkliste („gleiches Haus 15“, schon in Abschnitt 4). E13-Satz „gleiche Regeln wie Für dich“
anpassen: gleiche Datenquellen, Highlights-eigene Gewichte/Titelkern.

### 19. mittel · Plan E11 / Schritt 4 · `istAusblickEvent` existiert nur in TypeScript

Kandidatenfilter = `istAusblickEvent` + E18 (`ausblick.ts` Z. 35–37, `ableitungen.ts` `grundstufe`/
`istStamm`/`ZUGPFERD_*`). `pipeline/categorizer.py` kennt das nicht und arbeitet an `status='neu'`.
Nachlauf „nur Ausblick-Kandidaten“ ohne portierte Regel oder Website-Export wird zu weit oder zu eng.

Vorschlag: In Schritt 4 festlegen: (a) Python-Hilfsmodul mit denselben Regeln/Fixtures wie die
Website, oder (b) Kandidaten-IDs serverseitig (einmalig) exportieren und Nachlauf nur diese IDs, oder
(c) grobe SQL-Näherung (Rang, `ort_id`, `bild_url`, nicht abgesagt) **und** Abweichung dokumentieren.
Notaus und „je Event einmal“ bleiben.

### 20. mittel · Mockup vs. E1 · Abschnitt standardmäßig offen

E1 / Ziel 2: Abschnitt **eingeklappt**. Mockup Z. 198: `<details class="hl" open>`; Chip „★ Highlights“
mit `chip--an`. Plan-Kopf: Mockup verbindlich für Aufbau und Abläufe.

Vorschlag: Mockup `open` und Chip-Aktivzustand entfernen (Demo per URL-Hash ok) **oder** im Plan:
„Mockup zeigt geöffneten Zustand zur Ansicht; Produkt-Default ohne `open`.“ Abnahme 2 bleibt
verbindlich.

### 21. mittel · Plan E9 · Spaltenname `events.highlight` kollidiert mit Empfelungs-Sprache

Bestehend: `highlight_der_woche` / Admin-Empfehlungen-Flag „Highlight“
(`admin/empfehlungen.ts` Z. 70, 128–129). Neu: `events.highlight` leer/ja/nein. `orte.highlight` ist
bereits Freitext (`orte.ts` Z. 11). Verwechslungsgefahr in Admin, Selects und Gesprächen.

Vorschlag: Spalte z. B. `ausblick_highlight` (`NULL`/`'ja'`/`'nein'`); Admin-Label „Ausblick-
Highlight“. In BEARBEITBAR aufnehmen (Schritt 7) – heute nicht in der Whitelist
(`admin/events.ts` Z. 9–29).

### 22. niedrig · Plan Schritt 3 / E10 · Kapazität in Orte-Ladepfaden

`web/lib/orte.ts` `SPALTEN` (Z. 10–21) und Spielstätten-Select ohne `kapazitaet*`. Ohne Erweiterung
ist das Größen-Signal immer „unbekannt → 5“.

Vorschlag: Schritt 3 oder 0: Spalten in `SPALTEN` / Typen / Admin-Orte; Fallback wenn Migration fehlt
(wie andere neuen Spalten).

### 23. niedrig · Plan Schritt 7 · Admin-Events-Whitelist und Orte-Kapazität

`BEARBEITBAR` enthält weder das neue Event-Feld noch Kapazität an Orten. Schritt 7 nennt die UI, nicht
die Whitelist/Validierung (nur `ja`/`nein`/leer; Klasse S–XL).

Vorschlag: Schritt 7 um Whitelist, Prüfregeln und Tests ergänzen.

### 24. niedrig · Plan Abnahme / E6 / E8 · Lücken

- Vielfalt 4/6/1 und Redaktion ja/nein: kein eigener Abnahme-Punkt (Anhang A nach Bau teilweise).
- Dunkelmodus: Schritt 6 ja, Abnahme nein.
- `HIGHLIGHTS_AKTIV` aus: nur E2, kein Highlight-UI – nicht geprüft.
- E6 eingeloggt ohne Einwilligung: Mockup nur login an/aus.
- Doppelte Event-IDs in 8+4 (persönlich ∩ Stadt): nicht gesagt – Deduplizieren festschreiben.
- Schwelle 25: Stichprobe mit Haus ohne/kleiner Klasse.

### Geprüft ohne neuen Befund (Auswahl)

- E18 ↔ `eventsZuordnen` (`sitemap.ts` Z. 205–219) und Sitemap-Gruppen-Aufruf.
- E15 GRANT/CHECK/PROFIL_SPALTEN nach 14/17 im Plan.
- E20 `--kleben-oben` + eigene Variable (nicht `--fb-leiste-h`).
- Schritt 2b Sitemap-Text und Seitengröße mit Ausweg.
- Schritt 5b + Kalender-Risiko.
- E21 Merk-Weg, 500, sensibel, Gerät.
- Abnahme 9 `HIGHLIGHT_KI_AUS`.
- Recherche-Zahlen E10 (241/43).

### Gesamturteil Vollprüfung

baubereit: **nein** *(Stand A2; 18–24 danach eingearbeitet – siehe Zweite Vollprüfung)*

Blocker damals: Befunde **18–21**. 22–24 niedrig.

---

## Zweite Vollprüfung (18.12.2026, Anhang A3)

Grundlage: Plan-Stand „Cursor-Befunde 1–24 eingearbeitet“, Historie Z. 182–186. Erneut der ganze Plan
E1–E21, Abschnitt 4, Schritte 0–8, Abnahme 1–16, Risiken; Mockup (jetzt ohne `open`, Chip
`aria-expanded="false"`, JS Z. 315–319); Kalender-Plan (Entwurf); `docs/highlights/*.csv`;
bisheriger Bericht. Code wie A2 plus `orte.ts`, `admin/events.ts`, `admin/empfehlungen.ts`,
`admin/orte.ts` (`STAMMDATEN_FELDER`). Nichts geändert außer diesem Bericht. Nicht gepusht.

Maßstab: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Korrekturen 18–24

| Nr. | Erledigt? | Beleg |
|---|---|---|
| 18 kein Haus-Interesse | ja | E13 Z. 54; Abschnitt 4 Z. 91–94 nur Merkliste-Haus |
| 19 Python-Näherung | ja | E11 Z. 52; Schritt 4 Z. 108 |
| 20 Mockup eingeklappt | ja | Mockup Z. 198 ohne `open`; Plan-Kopf Z. 3; Chip Z. 193 |
| 21 `ausblick_highlight` | ja | E9, Abs. 4, Schritte 0/3/7 durchgängig |
| 22 Ladepfade Kapazität/Quellen | ja | Schritt 3 Z. 107 |
| 23 Admin-Whitelists | ja | Schritt 7 Z. 113 |
| 24 Abnahme 11–15 | ja | Abnahme Z. 135–142 |

### Sechs Pflichtfragen

**1. Baubar?** Ja, gegen den bestehenden Schnitt: `istAusblickEvent`/`ausblickLaden`, Pools,
`eventsZuordnen`, `kontoRoute`+GRANT, Merk-Weg, `schalter.ts`, Admin-Whitelists
(`BEARBEITBAR` / `STAMMDATEN_FELDER`). Kalender weiter Entwurf → Schritt 5b/Risiko. Python-Näherung
E11 ist baubar und bewusst weiter als TS (siehe unten). Ein offener Regelkonflikt E8↔E9 (Befund 25)
muss vor dem Bau im Plan geklärt sein, sonst sind Tests/Abnahme 11 nicht eindeutig.

**2. Widersprüche?** E8 Caps vs. E9 „ja immer dabei“ unklar bei &gt;4 „ja“ je Haus (25). Sonst:
Mockup↔E1 OK; `ausblick_highlight` konsistent und klar von `highlight_der_woche`/
`orte.highlight`/`empfehlungen` getrennt; persönliche Gründe im Mockup (Konzerte/Klassik/Comedy/
Fortuna gemerkt) passen zu Kategorie/Unterkategorie/Merkliste ohne Haus-Interesse; E11-Näherung
widerspricht `istAusblickEvent` nicht (nur weiter, Nutzung nur bei echten Kandidaten).

**3. Fehlende Schritte?** Keine strukturelle Lücke. Feinschliff: Orte-Whitelist explizit
`STAMMDATEN_FELDER` nennen (26); Merkmale in E13 vs. Abschnitt 4 (27). Datenschutz, Tests, App,
Dunkelmodus, Leistung, Rückweg sind abgedeckt.

**4. Zahlen?** 12 / 8+4 / Dedup / 4/6/1 / Schwelle 25 / Seitengröße / Kosten E11 (inkl. ~2.200
Näherung) stimmig. CSV 241/43. Caps vs. Redaktion: siehe 25.

**5. Sicherheit / Datenschutz?** Unverändert in Ordnung (Auth, Origin, `no-store`, eigene Zeile,
Einwilligung, sensibel, Vergangenheit über `eventsFuerIds`). Datenschutz in Schritt 6/E15.

**6. Abnahme?** 1–16 prüfbar und deutlich vollständiger als vor 24. Nach Klärung 25 ist Abnahme 11
eindeutig testbar.

### Korrekturen 18–24 – gezielte Widerspruchsprüfung

**E11-Näherung vs. `istAusblickEvent`:** Echte Kandidaten brauchen u. a. `ortIds` aus
`spielstaettenLaden` (`typ = "spielstaette"` only, `spielstaetten-daten.ts` Z. 47) und Rang ≤ 2,
Grundstufe 3, kein Stamm (`ausblick.ts` Z. 35–37). Die Näherung (Spielstätte **oder** Club, Bild,
nicht abgesagt/abgelehnt) ist echt weiter; Clubs liegen heute gar nicht in `ortIds`, sind also nur
Mehrkosten, kein Verpassen. „Verpasst keinen“ hält für den aktuellen Ausblick-Kreis. Scoring nutzt
`bekanntheit` nur bei echten Kandidaten – kein Widerspruch, höchstens Kostenrisiko (28).

**`ausblick_highlight` überall:** E9, Abs. 4, SQL-Schritt 0, Select-Schritt 3, Admin-Schritt 7 –
kein Rest `events.highlight` als Redaktionsfeld. Passt zu `empfehlungen.ts` (weiter
`highlight_der_woche`) und `orte.highlight` (Freitext).

**Persönliche Punkte / Mockup-Gründe:** Kein „Haus aus Interessen“. Mockup-Gründe sind
Unterkategorie/Kategorie („Konzerte“, „Klassik“, „Comedy“) und Merkliste („Fortuna gemerkt“) –
deckungsgleich mit Abschnitt 4. Merkmale: in E13 genannt, in Abschnitt 4 ohne Punkte (27).

### Neue Befunde (ab 25)

### 25. mittel · Plan E8 / E9 / Abnahme 11 · Caps vs. Redaktion „ja“

E8: höchstens 4 je Haus / 6 je Kategorie. E9: „ja“ ist **immer** dabei und zählt in die 12.
Abnahme 11 verlangt beides. Unklar, ob fünf redaktionelle „ja“ derselben Oper alle erscheinen
(E8 gebrochen) oder ob Caps auch „ja“ begrenzen (E9 „immer“ relativ).

Vorschlag: Festschreiben z. B. „Caps gelten auch für `ausblick_highlight = ja` (höchstens 4 ja je
Haus); überschüssige ja nach Beliebtheit / Datum weglassen“ **oder** „ja bricht Caps, Caps nur für
die restliche Auswahl“. In Schritt 3 und Abnahme 11 denselben Satz.

### 26. niedrig · Plan Schritt 7 · Orte-Whitelist heißt `STAMMDATEN_FELDER`

Schritt 7 sagt „Orte-Bearbeitung“; Code: `STAMMDATEN_FELDER` in `web/lib/admin/orte.ts` Z. 33–49
(nicht `BEARBEITBAR`). Kapazität gehört dorthin (oder eigene Pflege), nicht in Events-Whitelist.

Vorschlag: Schritt 7 um `STAMMDATEN_FELDER` (+ ggf. separates Kapazitäts-UI) ergänzen.

### 27. niedrig · Plan E13 vs. Abschnitt 4 · Merkmale ohne Punkte

E13 listet Merkmale als Interessendaten; Abschnitt 4 vergibt keine Merkmal-Punkte (`fuer-dich.ts`
tut das, Z. 183–192). Nutzer nur mit Merkmalen (z. B. „abends“) bekommen keine persönlichen
Punkte.

Vorschlag: Merkmal-Punkte (z. B. 5) in Abschnitt 4 **oder** Merkmale aus dem E13-Satz streichen.

### 28. niedrig · Plan E11 · Kostenformulierung Nachlauf

„Zusätzliches Feld in einer ohnehin laufenden Anfrage“ gilt für neue `status=neu`-Läufe; der
Nachlauf ~2.200 Events sind eigene Haiku-Aufrufe. Die Größenschätzung bleibt plausibel, die
Formulierung vermischt beides.

Vorschlag: Zwei Sätze (täglich vs. Nachlauf). Optional Risiko: Näherung inkl. Clubs ohne
Ausblick-Nutzen.

### Geprüft ohne neuen Befund (Kern)

- E1–E7, E10, E12, E14–E21 inkl. Sticky, Kalender-Abhängigkeit, Sitemap/E18, GRANT/E15, Dedup 8+4.
- Mockup eingeklappt + Chip/`#highlights`.
- Abnahme 1–16 (bis auf E8/E9-Klärung in 11).
- Risiken/Rückweg; Historie A3.

### Gesamturteil Zweite Vollprüfung

baubereit: **nein** *(Stand A3; 25–28 danach eingearbeitet – siehe Dritte Vollprüfung)*

Ein **mittel**-Punkt war **Befund 25** (E8 Caps vs. E9 Redaktion „ja“).

---

## Dritte Vollprüfung (18.12.2026, Anhang A4)

Grundlage: Plan-Stand „Cursor-Befunde 1–28 eingearbeitet“, Historie Z. 189–191. Erneut der ganze
Plan E1–E21, Abschnitt 4, Schritte 0–8, Abnahme 1–16, Risiken; Mockup; Kalender-Plan (Entwurf);
`docs/highlights/*.csv`; bisheriger Bericht. Code wie A2/A3 inkl. `fuer-dich.ts`,
`admin/orte.ts` (`STAMMDATEN_FELDER`, `stammdatenPruefen`). Nichts geändert außer diesem Bericht.
Nicht gepusht.

Maßstab: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Korrekturen 25–28

| Nr. | Erledigt? | Beleg |
|---|---|---|
| 25 Caps auch für „ja“ | ja | E8 Z. 49, E9 Z. 50, Schritt 3 Z. 108, Abnahme 11 Z. 136–138 – gleiche Regel |
| 26 `STAMMDATEN_FELDER` | ja | Schritt 7 Z. 114 |
| 27 Merkmal-Punkte 5 | ja | Abschnitt 4 Z. 91–93; Trefferregeln wie `fuer-dich.ts` Z. 183–192 |
| 28 Kosten laufend/Nachlauf | ja | E11 Z. 52 |

### Sechs Pflichtfragen

**1. Baubar?** Ja. Alle Schritte hängen an vorhandenen Mustern (Ausblick/Pools/Sitemap, `kontoRoute`,
Merk-Weg, Admin-Whitelists, `schalter.ts`). Kalender weiter Entwurf → 5b/Risiko, kein Plan-Blocker.
Kapazitätsfelder in `STAMMDATEN_FELDER` brauchen in `stammdatenPruefen` eigene Zweige (Zahl/Klasse/
Quelle) – im Bau laut Schritt 7, kein Konflikt mit CSV-Sperren oder Spielstätten-Text-Sperre
(Befund 30 nur Feinschliff).

**2. Widersprüche?** Keine hoch/mittel. E8/E9/Schritt 3/Abnahme 11 zur Vielfalt bei „ja“ deckungsgleich.
Abs. 4-Tabelle sagt noch knapp „ja → immer dabei“ ohne „innerhalb E8“ (29, niedrig). Merkmal:
Treffer wie Für-dich, Punkte bewusst einmal 5 (nicht stapelnd wie `gewicht: 1` je Merkmal) – klar
genug. Mockup-Gründe weiter passend. E11-Näherung unverändert ok.

**3. Fehlende Schritte?** Nein. SQL, Daten, Tests, Datenschutz, Admin, App (5b), Dunkelmodus,
Leistung (2b), Rückweg vorhanden.

**4. Zahlen?** 12 / 8+4 / Dedup / 4/6/1 inkl. „ja“ / Schwelle 25 / Seitengröße / Kosten – stimmig.
Heimspiel-Cap gilt über „Die Grenzen“ in E8 auch für „ja“ (Abnahme 11).

**5. Sicherheit / Datenschutz?** Unverändert in Ordnung.

**6. Abnahme?** 1–16 vollständig und prüfbar; Abnahme 11 jetzt eindeutig.

### Korrekturen 25–28 im Detail

**Vielfalt / Redaktion:** E8 legt Caps inkl. „ja“ fest (Auswahl nach Wert, dann Beliebtheit). E9
relativiert „immer dabei“ ausdrücklich auf diese Caps. Schritt 3 fordert Test mit fünf „ja“ eines
Hauses. Abnahme 11 wiederholt denselben Satz. Kein neuer Widerspruch.

**Merkmale:** Plan Z. 92–93: einmal 5 Punkte, Match-Regeln wie `merkmalTrifft` in `fuer-dich.ts`
(kostenlos / mit-kindern→familie / abends≥17 / tagsüber&lt;17 / Wochenende). Abweichung zum
Für-dich-Stapeln mehrerer `gewicht: 1` ist mit „höchstens einmal 5“ beabsichtigt und baubar.

**STAMMDATEN_FELDER:** Schritt 7 nennt die drei Kapazitätsfelder. `stammdatenPruefen` behandelt
heute unbekannte Keys als Text mit `LAENGEN[k]` (`orte.ts` Z. 120–124) – ohne neue Zweige würden
Zahlen/Enums falsch laufen. Das ist Bauaufgabe aus Schritt 7, kein Widerspruch zur bestehenden
Prüfung (CSV_FELDER enthält Kapazität nicht; Spielstätten-Beschreibung bleibt gesperrt). E10:
Kinos/Museen ohne Klasse → leer muss erlaubt sein (30).

### Neue Befunde (ab 29)

### 29. niedrig · Plan Abschnitt 4 · Redaktionszeile ohne Caps-Hinweis

Tabelle Z. 86: „ja → immer dabei · nein → nie“. E9/E8 schränken „immer“ ein.

Vorschlag: „ja → dabei (innerhalb E8) · nein → nie“.

### 30. niedrig · Plan Schritt 7 / E10 · Klasse leer für Kinos/Museen

Prüfregel „Klasse nur S/M/L/XL“ muss **leer/NULL** erlauben (E10). `kapazitaet`/`kapazitaet_quelle`
in `stammdatenPruefen` als Zahl bzw. Text+URL, nicht über den generischen String-Zweig.

Vorschlag: In Schritt 7 „Klasse S/M/L/XL oder leer“ und explizite Prüfzweige nennen.

### Geprüft ohne neuen Befund (Kern)

- E1–E7, E10–E21; Mockup eingeklappt; Sitemap/E18; GRANT/E15; Sticky/E20; Dedup; 5b; Abnahme 1–16;
  Risiken; Historie A4. Kein hoch/mittel offen.

### Gesamturteil Dritte Vollprüfung

baubereit: **ja**

Befunde 1–28 sind eingearbeitet; 25–28 erzeugen keine neuen Blocker. Nur niedrige Feinschliffe 29–30
(Formulierung Abs. 4, leere Kapazitätsklasse im Admin) – mit Freigabe oder im Bau. Der Bauplan ist
entscheidungsfest und gegen den bestehenden Code anschlussfähig. Umsetzung danach Anhang A.

---

## Nachprüfung vor dem Bau (Anhang A5)

Datum: 18.12.2026 · Grundlage: Plan nach Befunden 29–30, Castello/zakk entschieden, **E22** neu.
Nichts geändert außer diesem Bericht. Nicht gepusht.
Maßstab: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Änderungen 1–3

| Nr. | Erledigt? | Beleg |
|---|---|---|
| 29 Redaktionszeile Abs. 4 | ja | Plan Z. 86: „ja → dabei, innerhalb der Vielfaltsgrenzen aus E8 · nein → nie (Cursor 29)“ |
| 30 Klasse leer + Prüfzweige | ja | Schritt 7 Z. 115: `kapazitaet_klasse` S/M/L/XL **oder leer**; eigene Zweige für `kapazitaet` / `kapazitaet_quelle` |
| Castello / zakk – Halle | ja | `docs/highlights/kapazitaet-pruefung-2026-12-18.csv`: Castello 3300 XL `entschieden`; zakk – Halle 800 L `entschieden`. Passt zu E10 (Klasse am Ort, Import Schritt 1) |

Keine Widersprüche zu E8/E9/E10 oder Abnahme 11.

### E22 gegen Code und Daten

**`ZUGPFERD_TITEL` wirkt global** (`web/lib/ableitungen.ts` Z. 447, 534, 637): `grundstufe` / `breite` steuern Startseiten-Plätze und Empfehlungen (`ableitungen.ts` ≈ Z. 354–410), Für-dich-Filter `breite >= 1` (`fuer-dich.ts` Z. 132), Ausblick/`istAusblickEvent` nur bei Stufe 3 (`ausblick.ts` Z. 35–37) und damit die Sitemap-Gruppe `ausblick`. Social nutzt die Listen nicht. Eine eigene Highlights-only-Liste ist **nicht** nötig – gleiche Stadtereignisse sollen auch auf der Startseite Zugpferd sein; Nebenwirkung ist beabsichtigt, Fehltreffer aber teurer (Homepage + Ausblick).

**(b) allein ≠ Ausblick-Karte:** Freiflächen ohne `ort_id` bleiben durch `istAusblickEvent` draußen; Weg (c) Band ist der vorgesehene Weg. Titel-Treffer heben nur `grundstufe`/`breite` (Startseite/Für-dich), solange kein Ort.

**(a) Ort allein ≠ Ausblick:** `grundstufe === 3` braucht Zugpferd-Ort, Zugpferd-Titel oder Heimspiel. E22 nennt für `ZUGPFERD_ORTE` nur den Open Air Park – **nicht** Rheinterrasse und Paul-Janes-Stadion. Ohne Eintrag bleiben typische Rheinterrasse-Konzerte bei Stufe 2 und kommen nie in Ausblick/Highlights (XL-Klasse hilft nur im Highlight-Wert *nach* der Kandidatenfilterung).

**Ortszuordnung:** Bei `typ = spielstaette` indexiert `OrteIndex` den **Namen nicht**, nur `extras.spielstaette.event_orte` (`pipeline/ort_zuordnung.py` Z. 134–138). Bestand: `python -m pipeline.ort_zuordnung --sql` → SQL-Nachtrag. Schritt 1 („über die Ortszuordnung“) nennt weder `event_orte`-Schreibweisen noch den Nachtrag-Befehl. Zusätzlich prüft `istZugpferdOrt` den Event-String `e.ort`, nicht den Orte-Namen – `ZUGPFERD_ORTE` muss die realen Schreibweisen abdecken (z. B. „Open Air Park …“ und ggf. „Messeparkplatz P1“).

**Fehltreffer Titel:** Plan schließt nacktes „Marathon“ aus; „Rosenmontagszug“ ist enger als „Rosenmontag“. „Düsseldorf Festival“ / „Open Source Festival“ brauchen **zusammenhängende** Phrasen (nicht `Festival` allein). Schritt 1 fordert Bestandstests, spezifiziert aber keine Negativfälle (Lauftreffs, Karnevalssitzungen, generische Festival-Titel).

**E18 / E11 / E8 / E10:** Kein Widerspruch. Neue Spielstätten brauchen weiter eigenes Bild (E18); Bekanntheit-Näherung greift nach `ort_id`. Caps E8 gelten unverändert. XL für die drei Häuser passt zu E10. Band-Einträge (c) folgen E12 („Termin nur mit Quelle“ / „Termin folgt“) – Schritt 1 nennt unsichere Termine, Abnahme 7 deckt die **neuen** Band-Namen und die drei Orte aber nicht ab.

### Neue Befunde (ab 31)

### 31. hoch · Plan E22(a) / `ableitungen.ts` · Rheinterrasse & Paul-Janes nicht in `ZUGPFERD_ORTE`

Nur Open Air Park soll Zugpferd-Haus werden. `istAusblickEvent` verlangt `grundstufe(e) === 3` (`ausblick.ts` Z. 35–37); ohne Listeneintrag (und ohne passenden Titel/Heimspiel) bleiben Events trotz neuer Spielstätte und XL-Klasse draußen – die 11 Rheinterrasse-Termine erreichen den Ausblick nicht.

Vorschlag: In E22 und Schritt 1 explizit: Rheinterrasse, Paul-Janes-Stadion und Open Air Park (alle gängigen `e.ort`-Schreibweisen, mind. „open air park“ und „messeparkplatz p1“) in `ZUGPFERD_ORTE`; Test: Event mit `ort` „Rheinterrasse“ → `grundstufe === 3` und `istAusblickEvent` true (mit `ort_id`, Rang, Bild).

### 32. mittel · Plan Schritt 1 / `ort_zuordnung.py` · Spielstätten brauchen `event_orte` + Bestands-Nachtrag

Anlegen der Zeile reicht nicht: Zuordnung nur über `extras.spielstaette.event_orte` (Name der Spielstätte zählt nicht). Bestand nur über `ort_zuordnung --sql` (Auftraggeber führt SQL aus).

Vorschlag: Schritt 1: Schreibweisen in `event_orte` (mind. „Rheinterrasse“, „Paul-Janes-Stadion“, Open-Air-/Messeparkplatz-Varianten); danach Nachtrag-SQL erzeugen und ausführen; Abnahme: Stichprobe der 11 d-live- und PRINZ-Termine hat `ort_id`.

### 33. mittel · Plan Abnahme · E22 fehlt

Abnahme 7 nennt Japan-Tag, Rheinkirmes, Karneval, Weihnachtsmärkte – nicht Band-Ergänzungen (c), nicht die drei Orte, nicht Titel-Negativtests (b).

Vorschlag: Abnahme 17 (oder Erweiterung von 7): Rheinterrasse/Paul-Janes/Open-Air (mit Bild) im Ausblick; Band-Einträge Kinderfest, Bücherbummel, Schützenfest Neuss, Marathon, Henkel-Renntag, Lichterfest; Negativstichprobe ohne Fehltreffer auf Lauftreffs/„Rosenmontag“-Sitzungen/generische Festivals.

### 34. mittel · Plan E22(b) / Schritt 1 · Regex und Negativtests zu dünn

Namen sind als Wörter gelistet, nicht als verankerte Muster. Besonders „Düsseldorf Festival“ und „Open Source Festival“ drohen Teiltreffer; „Lichterfest Benrath“ muss enger sein als „Lichterfest“ allein.

Vorschlag: In E22/Schritt 1 Phrasen wie bestehende Liste verankern (Wortgrenzen, `benrath` beim Lichterfest, `neuss` beim Schützenfest, `düsseldorf[-\s]?marathon`); Vitest-Negativfälle gegen typische Bestandstitel.

### 35. niedrig · Plan E22 · Nebenwirkungen `ZUGPFERD_TITEL` und E18

Globale Wirkung auf Startseite/Für-dich/Ausblick/Sitemap ist gewollt; Social unberührt; eigene Highlights-Liste unnötig. E18 schließt weiterhin Events ohne eigenes Bild aus – auch an den neuen Orten. (b) füllt keine Ausblick-Karten ohne Ort – Band (c) bleibt der Freiflächen-Weg (Plan sagt das, Abnahme sollte es mitprüfen).

Vorschlag: Ein Satz in E22 oder Risiken: „Titel-Erweiterung wirkt über `grundstufe`/`breite` global; Ausblick-Karten weiter nur mit `ort_id` + E18.“

### Geprüft ohne neuen Befund

- Änderungen 1–3 (29, 30, Castello/zakk) widerspruchsfrei.
- E22 widerspricht E8/E10/E11/E18 nicht inhaltlich; Konflikt ist die fehlende Zugpferd-Ort-Anbindung (31).
- E12-Pflege/Regel „Termin nur mit Quelle“ für Band-Erweiterungen in Schritt 1 angelegt.
- Keine Social-Nebenwirkung von `ZUGPFERD_*`.

### Gesamturteil Nachprüfung vor dem Bau

baubereit: **nein**

Blocker: **31** (hoch) – neue Spielstätten Rheinterrasse/Paul-Janes erreichen `istAusblickEvent` ohne `ZUGPFERD_ORTE` nicht; **32–34** (mittel) – Zuordnung/`event_orte`/Nachtrag, Abnahme E22, Regex-Negativtests. Nach Einarbeitung dieser Punkte erneute Kurzprüfung; 35 im Bau oder als Formulierung.

---

## Kurzprüfung vor dem Bau (Anhang A6)

Datum: 18.12.2026 · Grundlage: Plan nach Einarbeitung 31–35 und **E23**.
Nichts geändert außer diesem Bericht. Nicht gepusht.
Maßstab: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Korrekturen 31–35

| Nr. | Erledigt? | Beleg |
|---|---|---|
| 31 Rheinterrasse/Paul-Janes nicht über `ZUGPFERD_ORTE` | ja | E22 (a): Kandidaten über E23; Open Air Park zusätzlich in `ZUGPFERD_ORTE` mit `open air park` und `messeparkplatz p1` |
| 32 `event_orte` + Nachtrag | ja | E22 + Schritt 1: Schreibweisen, `python -m pipeline.ort_zuordnung --sql`, Stichprobe Rheinterrasse/Paul-Janes |
| 33 Abnahme E22 | ja | Abnahme 17 (Sonderflächen) und 18 (große Häuser) |
| 34 verankerte Titel + Negativtests | ja | E22 (b) mit Regex/Wortgrenzen und Vitest-Negativfällen; Schritt 1 |
| 35 globale Wirkung | ja | E22 Schlussatz Cursor 35 |

Keine neuen Widersprüche zwischen E22 und E8/E10/E11/E18. E23 ersetzt den Blocker aus 31 sauber.

### E23 gegen den Code

**Aufrufer von `istAusblickEvent` heute:** `ausblickAuswahl` (`ausblick.ts` Z. 40–41), darüber `ausblickLaden` (Z. 107–110); `sitemap-gruppen.ts` Z. 73 (`eventsZuordnen`). Weitere direkte Aufrufer im Produktcode: keine. Plan Schritt 2 nennt diese drei – vollständig. Indirekt: `AusblickStartBox` → `ausblickLaden` → Auswahl (`ausblick-box.tsx` Z. 9–11); `ausblickBox` filtert nicht selbst nach Stufe.

**Signatur:** Heute `(e, ortIds)` und `grundstufe === 3` (`ausblick.ts` Z. 35–37). E23 braucht zusätzlich die ID-Menge L/XL; `spielstaettenLaden` liefert heute **kein** `kapazitaet_klasse` (`spielstaetten-daten.ts` Z. 22, Select `SPALTEN` ohne Kapazität) und nur `typ = spielstaette` (Z. 47) – passend zu den in E23/Abnahme 18 genannten Häusern (Clubs bleiben außen, wie bisher bei `ortIds`).

**Rückfall ohne Spalte:** `spielstaettenLaden` nutzt **kein** `mitSpalten` (anders als Events in `daten.ts` Z. 115–122). Eine harte Select-Erweiterung ohne optionalen Rückfall setzt bei fehlender Spalte `fehler: true` → leerer/unvollständiger Ausblick und Sitemap-503 (`sitemap-gruppen.ts` `pruefen(stand.fehler)`). Schritt 2 sagt „leere Menge“, nicht ausdrücklich „Liste trotzdem laden“.

**Startseite / Für dich / Social:** `grundstufe` / `ZUGPFERD_*` unverändert → Plätze und Für-dich (`breite`) unverändert; Social unberührt. **Aber:** Die Ausblick-Box der Startseite speist aus `ausblickLaden`/`istAusblickEvent`; mit E23 ändert sich ihr Inhalt. E17 speist sie später aus Stadt-Highlights derselben Kandidaten (XL 40 Punkte) – ebenfalls E23-Events. E23/Abnahme 18 („Startseite unverändert“, „Vergleich der Plätze“) meinen die Plätze, sagen die Box aber nicht klar aus.

**Sitemap E4:** Mehr Events in Gruppe `ausblick`, dafür weniger in `events` (Nahbereich) – Serienregel unverändert; Plan 2b nennt das. Kein Konflikt.

**E11:** Python-Näherung (alle `spielstaette`/`club` mit Bild, Tag 0–365) ist weiter als E23; L/XL-Häuser sind Teilmenge – kein Verpassen. Mehr KI-Kosten schon eingepreist.

**Kleinformat:** `KLEINFORMAT` = `workshop|atelier|foyer` plus Kategorie `community` (`ableitungen.ts` Z. 472, 535); dazu `istStamm`. An L/XL ohne Zugpferd (Castello, Areal Böhler, Messe, Henkel-Saal, zakk – Halle, Wetthalle Neuss) rutschen typischerweise durch: Kindertheater/`family`, Lesungen, Führungen ohne Stamm-Treffer, Messe-Nebentermine, Firmen- und Partyformate ohne „workshop“. Risiko im Plan (Redaktion „nein“) ist ehrlich; Abnahme 18 prüft das Kleinkram-Risiko nicht.

**Seitengröße / Abnahme 18:** ~100 zusätzliche Termine vor Bildfilter; Ziel 1,5 MB / 130 kB gzip mit Ausweg „Weitere Monate“ (2b) ist realistisch. Abnahme 18 (Häuser im Ausblick + Sitemap, Plätze gleich, Größe im Ziel) ist prüfbar, sobald „Plätze“ vs. Box geklärt ist.

### Neue Befunde (ab 36)

### 36. mittel · Plan E23 / Abnahme 18 / `ausblick-box.tsx` · „Startseite unverändert“ vs. Ausblick-Box

E23 und Abnahme 18 stellen Plätze/`grundstufe` frei, nicht die Ausblick-Box. Die Box kommt heute aus `ausblickLaden` und nach E17 aus Stadt-Highlights – beides folgt `istAusblickEvent` inkl. E23.

Vorschlag: In E23 und Abnahme 18 einen Satz: „Plätze und Für-dich unverändert; die Ausblick-Box (und nach E17 die Stadt-Highlights darin) darf E23-Events zeigen.“ Oder bewusst Box weiter auf `grundstufe === 3` beschränken (dann in Schritt 2b/6b und Test).

### 37. mittel · Plan Schritt 2 / `spielstaetten-daten.ts` · Rückfall `kapazitaet_klasse` ohne `fehler`

Fehlende Spalte darf die Spielstätten-Liste nicht als Fehler abbrechen (sonst Sitemap 503 / leerer Ausblick). Nur die L/XL-Menge leer lassen.

Vorschlag: In Schritt 2: optionales Nachladen/`mitSpalten`-ähnlich; bei Spaltenfehler `kapazitaet_klasse` → `lxIds = ∅`, `fehler` unverändert false wenn die Basis-Liste ok ist; Test „Select ohne Spalte verhält sich wie heute“.

### 38. niedrig · Plan E23 / `KLEINFORMAT` · Kleinkram an L/XL

`workshop|atelier|foyer` + `community` deckt Kindertheater, Lesungen, viele Führungen und Messe-Begleittermine nicht ab. Plan-Risiko + Redaktion „nein“ reichen für den Start; Abnahme 18 um eine Stichprobe „kein offensichtlicher Kleinkram in den ersten Monaten“ ergänzen.

### Geprüft ohne neuen Befund

- 31–35 erledigt, E22-Muster und Nachtrag stimmig.
- Aufrufer von `istAusblickEvent` vollständig genannt; Social/Für-dich/`grundstufe` ohne E23-Nebenwirkung.
- Sitemap E4 und E11-Näherung kompatibel; Seitengröße mit 2b-Ausweg tragfähig.
- Castello XL / zakk – Halle L in der Prüf-CSV entschieden; passen zu E23/Abnahme 18.

### Gesamturteil Kurzprüfung vor dem Bau

baubereit: **nein**

Offen **mittel:** 36 (Startseiten-Box vs. „unverändert“), 37 (Spalten-Rückfall ohne `fehler`). Nach kurzer Plan-Schärfung erneut prüfbar; 38 im Bau/Abnahme.

---

## Letzte Kurzprüfung vor dem Bau (Anhang A7)

Datum: 18.12.2026 · Grundlage: Plan nach Einarbeitung 36–38.
Nichts geändert außer diesem Bericht. Nicht gepusht.
Maßstab: **baubereit: ja** nur ohne offene **hoch**/**mittel**.

### Bestätigung Korrekturen 36–38

| Nr. | Erledigt? | Beleg |
|---|---|---|
| 36 Ausblick-Box darf sich ändern | ja | E23 Z. 64: Tipp/Plätze/Empfehlungen unverändert, Box folgt `istAusblickEvent` (Auftraggeber); Abnahme 18 Z. 152–154 |
| 37 eigene `grosseOrtIdsLaden()` | ja | Schritt 2 Z. 108: eigene Funktion, `spielstaettenLaden` unverändert, Fehler → leere Menge / Log, nie `fehler: true`, Test |
| 38 Kleinkram Stichprobe | ja | Risiko Z. 167–170 (Lesungen, Führungen, Kindertheater); Abnahme 18 Z. 154–156 |

### Widersprüche E2 / E17 / E18 / E23 / Schritte / Abnahme?

Keine mit Schwere hoch/mittel.

- **E2** (Ausblick ab heute): unberührt; 2b bleibt die Seitenänderung inkl. E23-Mehrvolumen.
- **E17** (Box aus Stadt-Highlights): passt zu E23 – Stadt-Highlights sind Auswahl aus `istAusblickEvent`-Kandidaten; Box „folgt“ demselben Pool (roh über `ausblickLaden`, später gerankt über Highlights in 6b).
- **E18:** weiter Teil von `istAusblickEvent` (Schritt 2); Abnahme 1/4/18 verlangen Bild.
- **E23 vs. Abnahme 18 / Schritt 3:** Kandidaten = Ausblick-Events inkl. L/XL; Highlight-Wert nutzt die Klasse – stimmig.
- Abnahme 18 prüft Plätze unverändert, Box mit großen Häusern, Kleinkram-Stichprobe, Seitengröße – deckungsgleich mit E23 und Risiko.

### `grosseOrtIdsLaden()` baubar?

Ja. Muster wie `spielstaettenLaden` (`"use cache"`, `cacheTag(ORTE_CACHE_TAG)`, `cacheLife`, `leseClient`): Select nur `id` (+ Filter `aktiv`, `kapazitaet_klasse` in `('L','XL')`); bei jedem Fehler `Set` leer und loggen, **kein** `fehler`-Flag. Aufruf parallel zu `spielstaettenLaden` in `ausblickLaden` und `sitemap-gruppen.ts` `eventDaten`; dritte Argument-/Parameter-Menge an `istAusblickEvent` / `ausblickAuswahl`. Admin leert `ORTE_CACHE_TAG` bereits bei Ortsänderungen (`web/app/api/admin/orte/[id]/route.ts`) – Kapazitätspflege invalidiert die ID-Menge mit. Fehlende Spalte vor SQL → leere Menge → Verhalten wie heute, kein Sitemap-503 (`pruefen` hängt weiter nur an `spielstaettenLaden().fehler`).

### Neue Befunde (ab 39)

### 39. niedrig · Plan Abnahme 18 · „Empfehlungen“

E23 nennt Tipp, Plätze **und Empfehlungen** unverändert; Abnahme 18 prüft ausdrücklich nur Tipp und Plätze.

Vorschlag: In Abnahme 18 „Empfehlungen“ mitnennen (oder im Bau mitprüfen) – rein der Vollständigkeit.

### Geprüft ohne neuen Befund (hoch/mittel)

- 36–38 erledigt; Cache-Tag und Fehlervertrag der neuen Ladefunktion anschlussfähig.
- Kein Konflikt E2/E17/E18/E23/2/2b/3/Abnahme.
- Kein neuer Aufrufer von `istAusblickEvent` vergessen.

### Gesamturteil Letzte Kurzprüfung vor dem Bau

baubereit: **ja**

Keine offenen hoch/mittel. Befund 39 nur Feinschliff an der Abnahme-Formulierung. Bau nach Anhang A freigabefähig.
)
