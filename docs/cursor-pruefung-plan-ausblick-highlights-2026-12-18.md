# Cursor-Prüfung: Bauplan Ausblick-Highlights (18.12.2026)

Grundlage: `docs/plan-ausblick-highlights-2026-12-18.md` (Bauplan, Anhang A0; Nachprüfung Anhang A1), `CLAUDE.md`.
Nichts geändert außer diesem Bericht. Nicht gepusht.

**Nachprüfung:** Abschnitt unten; Ergebnis **baubereit: nein** (Befund 14).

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

baubereit: **nein**

Befunde 1–13 sind inhaltlich eingearbeitet. Offen bleibt **Befund 14** (Spalten-UPDATE-Recht in
Schritt 0) – ohne ihn ist E15 gegen den bestehenden Rechte-Schnitt nicht baubar. Befunde 15–17
niedrig: mit demselben Plan-Nachzug oder im Bau. Danach reicht eine kurze Bestätigung zu Befund 14;
Umsetzung nach Anhang A.
)
