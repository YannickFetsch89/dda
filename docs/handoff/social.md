# Handoff: Social (Instagram/Facebook)

**Stand:** 18.12.2026 · Bereichs-Sitzung „Social“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Automatische Posts auf Instagram (@dies.das.duesseldorf) und Facebook – Karussell, Story, Einzeltipp, Reel. Folien rendert
die Website (Satori + sharp), gepostet wird über die Graph API; Feed-Posts erst nach Freigabe im Admin. Stufe 2a: Serien
R1–R6, Layouts L1–L6, mehr Posts ohne neue Dienste. Stufen 2b–2h sind Konzept.

## Wichtige Dateien
- `docs/plan-social-2026-11-25.md` (Stufe 1, Schritte §11), `docs/plan-social-stufe2a-2026-12-02.md` (Schritte §8, F1–F39,
  Nachtrag 08.12. im Kopf), `docs/konzept-social-stufe2-2026-12-02.md`, `docs/social-schritt8-anleitung-2026-11-30.md`
- `docs/plan-social-folienkorrektur-2026-12-10.md` (live 10.12.: Folien einzeln korrigieren, A Bildausschnitt und
  Collage-Tausch, B KI-Befehlsfeld mit Deckel 15 $), Prüfbericht `docs/cursor-pruefung-social-folienkorrektur-2026-12-10.md`
- `docs/cursor-pruefung-social-stufe2a-2026-12-07.md` – „abnahmefähig für Deploy im Modus vorschau: ja“
- `pipeline/social.py`, `pipeline/social_hashtags.py`; `.github/workflows/social.yml` (täglich 04:00 UTC, Eingabe `neu_aufbauen`)
- `web/lib/social/` (`auswahl.ts`, `folien.tsx`, `meta.ts`, `takt.ts`, …), `web/app/api/intern/social-*`, `web/app/admin/social/`
- `database/social_*.sql`

## Aktueller Stand
- Stufe 1 live seit 30.11. im Modus `vorschau`; Takt über pg_cron läuft; Vorschläge 7 Tage vorher im Admin.
- Stufe 2a freigegeben und gebaut (07.12.), Cursor-Befunde eingearbeitet, deployt.
- **08.12.:** Aufräum-SQL `social_stufe2a_aufraeumen_2026-12-07.sql` ausgeführt; **alle offenen Test-Posts gelöscht**
  (Status vorschlag/freigegeben/bereit); **`story_auto` bleibt aus** (Stories einzeln freigeben).
- **Anwalt hat keine Bedenken** zum Vorhaben geäußert (Auftraggeber 08.12.) → Stufe 1, Schritt 9 nicht mehr blockiert.

- **Neuaufbau-Lauf (F17) ist erledigt:** lief schon am 07.12. um 17:00 (Lauf 47860736664, `vorschlaege --neu-aufbauen`,
  4 angelegt, 10 aufgefrischt, 5 Modellaufrufe ≈ 0,05 $). Die gelöschten Test-Posts hat der tägliche Lauf neu angelegt.
- **10.12. (live mit 6afd5fb):** Admin Social mit Filter oben (Art: Story/Einzelpost/
  Karussell/Reel; Status: zu prüfen/freigegeben/gepostet/Fehler-unklar/verworfen/verfallen – verworfen und verfallen
  beim Öffnen aus) und Bildergalerie (Klick auf Folie → groß, Pfeile und ←/→, Esc schließt).
- **10.12.:** Folienkorrektur vom Auftraggeber getestet („grundsätzlich gut, erstmal so lassen“). Titelfolie der Story
  „Last Minute“ (R3) neu formuliert: „HEUTE / ABEND / NOCH / NICHTS / VOR?“ (fünf Zeilen, damit die Schrift groß
  bleibt), darunter „X Tipps, falls du heute noch raus willst.“ – `pipeline/social.py` und Muster; gilt für neu
  erzeugte Posts; „HEUTE ABEND“ dunkel, „NOCH NICHTS VOR?“ hell (Plakat-Feld `hell_ab`). Unbearbeitete Vorschläge
  frischt der tägliche Lauf auf (Plakat-Zeilen zählen als Bildänderung), bearbeitete behalten den alten Text.

- **10.12.:** „Jetzt posten“ im Admin auch für Vorschläge (freigeben und sofort posten, nicht beim Reel ohne Video)
  und für bereite Posts; nur im Modus „an“ (Server prüft mit), immer mit eigenem Fenster „Wirklich jetzt posten?“
  Ja/Nein (nennt Instagram bzw. Instagram und Facebook). Alle Rückfragen der Karte nutzen jetzt dieses Fenster.
  **Wichtig für `modus = an`:** Was vorher freigegeben wurde („bereit“), geht beim Umschalten zur geplanten Zeit raus,
  wenn diese noch kommt oder höchstens 6 Stunden zurückliegt (älter → verfallen) – vorher prüfen.

- **10.12., erster echter Post (Karussell „Wochenende“):** Instagram raus, Facebook fehlte – ein Deploy der
  Scraper-Sitzung (0a82f0a, 13:45–13:46) hat die Website mitten im Takt neu gestartet; Status blieb „wird gepostet“
  (nach 15 min „unklar“, „Erneut posten“ holt nur Facebook nach). Abgesichert: Der Takt legt `logs/social-takt.lauf`
  an (`web/lib/social/takt-marke.ts`), `website.sh neustart` wartet bis zu 120 s darauf (ältere Marke = liegengeblieben).
  Upload-Fehler beim Freigeben zeigt der Admin jetzt mit der Meldung des Speichers (Ursache des Story-Fehlers vom
  10.12. mittags noch offen – trat beim nächsten Versuch nicht mehr auf?).

- **11.12., Darts-WM-Reel (von Hand):** Clips mit Grok Imagine Video (`grok-imagine-video-1.5`, 9:16, 1080p, ohne Ton,
  je 6 s ≈ 0,48 $, Schlüssel `XAI_API_KEY` aus der lokalen `.env`), Folien als transparente Ebenen über `next/og`,
  Schnitt lokal mit ffmpeg (per winget installiert). Auftraggeber postet in der App (Instagram-Musik, Schalter „KI-Info“,
  keine KI-Hinweise im Bild). Fotos der Häuser mit deren Okay; Google-Fotos weiter nie. Ein Ausbau ins System
  (Einstiegsclip am Reel, animierte Folien) bräuchte einen eigenen Plan (Konzept Stufe 2c/2g).
- **16.12.:** Beim Entfernen einer Event-Folie passt sich „N Tipps“ in Titel-, Collage- und Plakat-Unterzeile an
  (`tippZahlAnpassen` in `web/lib/admin/social.ts`, live mit 4dcb3f5). Offen, nicht gebaut: Preis-Prüfung meldet das
  „10 €“ aus dem Serientitel „Unter 10 €“ als fremden Preis (Workaround: Text einmal speichern).
- **18.12.:** Recherche Düsseldorf-Instagram-Konten (Mitbewerber und Partner, gut 60 Konten):
  `docs/social-instagram-duesseldorf-accounts-2026-12-18.md`. Instagram-Handles der Häuser sammelt die Orte-Sitzung
  (Briefing 16.12., eigener Plan).
- **18.12.: Erwähnungen, Markierungen, Collabs** – Plan `docs/plan-social-erwaehnungen-2026-12-18.md`, M1–M9 vom
  Auftraggeber freigegeben, gebaut und **live** (SQL ausgeführt, Cursor „pushfähig: ja“, Befunde 1 und 4 behoben): Markierungen der Häuser im Bild (auch Stories),
  Collabs von Hand im Admin (höchstens 3, ein Profil höchstens zweimal in 7 Tagen), Erwähnungen Einzeltipp 3 /
  Karussell und Reel 5, `#visitduesseldorf` fest in der Liste. Lehnt Meta Markierungen ab, geht der Post ohne raus.
  Facebook-Texte ohne @-Erwähnungen. Wirkt erst, wenn `orte.instagram` Handles hat (Orte-Sitzung). Beobachten:
  Story-Markierungen (Cursor-Befund 5).
- **18.12.: Story „Heute“ nimmt zuerst alle Tipp-Markierungen des Tages** (`rangliste` in `web/lib/social/auswahl.ts`,
  Plan-Ergänzung in Abschnitt 4, Tabelle der Slots). Anlass 19.12.: sechs markierte Tipps, der Startseiten-Tipp
  (100blumen) hatte ein zu kleines Bild (957 × 671, Mindestmaß 800), danach rückten die Picks nach (Whale Songs).
  Weiterhin gilt die Bildprüfung: Tipps mit zu kleinem, fehlendem oder gesperrtem Bild fallen raus.
- **18.12.: Story „Heute“ mit 5 Events Mo–Fr und 8 am Sa/So** (vorher 4); zu viele löscht der Auftraggeber im
  Admin. Posten dauert dann bis gut 3 Minuten (6 Folien bisher 60–100 s); „unklar“ erst nach 15 Minuten. Erste
  Wochenend-Story mit 10 Folien beobachten.

## Offen
1. Eine Woche Abnahme der Serien im Admin (seit 09./10.12.), Ergebnis im Plan Stufe 2a vermerken.
   Befund 10.12.: Collage-Titel (R2, Reel 11.12.) schneidet das erste Foto ab (Zuschnitt `attention` trifft Bild mit
   Schrift). Auftraggeber wünscht Einzelkorrektur ohne „Neu erzeugen“ → Plan
   `docs/plan-social-folienkorrektur-2026-12-10.md` (Stufe A Bildausschnitt + Collage-Tausch, Stufe B KI-Befehlsfeld),
   **freigegeben 10.12.** (Q1–Q6 wie vorgeschlagen, Monatsdeckel 15 $). **A und B live seit 10.12.2026**
   (Push 6afd5fb, Deploy-Lauf 48527222782 erfolgreich). Cursor-Prüfung: abnahmefähig, Befunde 1–3, 5, 6
   eingearbeitet (4 bewusst belassen). SQL `social_befehle` inkl. `social_befehl_beginnen` vom Auftraggeber
   ausgeführt (alle Zeilen „ok“), GitHub-Variable `SOCIAL_BEFEHL_AKTIV = 1`, Schlüssel auf dem Server (Log: Länge 106).
   Offen: am echten Fall ausprobieren (Collage „AI Friday“: Kachel „ganz zeigen“ bzw. per Befehl), Kosten in
   `social_befehle` im Blick behalten.
2. Stufe 1, Schritt 9 (nach der Abnahme-Woche): neuer Datenschutztext (Anhang B) live, `modus = an`, Facebook, danach
   `sameAs` und Footer-Links. **Datenschutztext live seit 10.12.** (7318d50, Abschnitt 8 nach Anhang B, Stand
   Dezember 2026). Schalter `SOCIAL_PROFILE_VERLINKT` in `web/lib/schalter.ts` (Footer-Links und `sameAs`)
   **an seit 10.12.** auf Wunsch des Auftraggebers (schon vor `modus = an`). Offen: `modus = an` (danach prüfen, ob Meta `ads_read` verlangt), `facebook` an. Klären, ob `ads_read` zum Veröffentlichen nötig ist (Plan Z. 454).
3. Kleinere Punkte: Cockpit-Anzeige „letzter Takt“ fehlt (Abweichung 2); O9 „Folienstil zu langweilig“ nach 2a neu bewerten.
4. Danach laut Konzept E11: 2c (KI-Probe, 20 $, zusammen mit Magazin-Aufmacher) → 2b + 2f → 2g → 2h → 2d.

## Nächste Schritte
Erwähnungen/Collabs: ersten Post mit Markierung und Collab in der App prüfen (Plan Schritt 8). Abnahme-Woche 2a zu Ende begleiten
(Punkt 1), dann Stufe 1 Schritt 9 vorbereiten (Punkt 2). Nichts pushen ohne sein OK.
