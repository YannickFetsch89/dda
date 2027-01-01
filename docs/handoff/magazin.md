# Handoff: Magazin (Redaktion + Aufmacherbilder)

**Stand:** 10.12.2026 · Bereichs-Sitzung „Magazin“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Online-Magazin auf diesdas.events (Discover, Suche, KI-Suchen) mit Pseudonym-Autoren, KI-Entwürfen und Freigabe durch den
Auftraggeber. Dazu eigene KI-Aufmacherbilder (xAI Grok Imagine, zwei Varianten je Beitrag, Deckel 10 $/Monat; eigenes Foto
geht vor).

## Wichtige Dateien
- `docs/plan-redaktion-2026-11-19.md` – Hauptplan (Status Z. 13–22, Schritte §8, Messung §9, offene Punkte §12)
- `docs/plan-magazin-aufmacher-2026-12-02.md` – Aufmacher-Plan (Schritte §10, Probe §11, Kosten §7)
- `docs/cursor-pruefung-magazin-aufmacher-2026-12-07.md`, `docs/cursor-nachpruefung-magazin-aufmacher-2026-12-07.md` – „Livegang möglich: ja“
- `pipeline/magazin.py` – Entwürfe, IndexNow, Prüflauf, Textdeckel
- `pipeline/magazin_bild.py` – Bild-Job (Grok, Schriftprüfung, Sicherheitsnetz, Bucket, Bilddeckel)
- `.github/workflows/magazin.yml` – Crons, Aufgaben `aufmacher` und `aufmacher-ohne-schrift`
- `web/app/magazin/…`, `web/lib/magazin-bild-speicher.ts`, `web/lib/magazin-aufmacher-schrift.tsx`
- `web/app/admin/magazin/[id]/aufmacher.tsx` + API `/api/admin/magazin/[id]/aufmacher`
- `database/magazin_aufmacher_2026-12-07.sql`, `database/magazin_aufmacher_admin_2026-12-07.sql` (laut Prüfbericht ausgeführt)

## Aktueller Stand
- Redaktion Stufe 1: Schritte 1–7 live, `MAGAZIN_VERLINKT = true`, `MAGAZIN_AKTIV=1`; Job läuft fehlerfrei.
- Redaktion nach Deploy erledigt (10.12.): Sitemap + Feed in der Search Console „Erfolgreich“; Anwaltsfragen A1–A3 geklärt
  und genehmigt (§ 20 MStV trifft laut Auftraggeber nicht zu); Feed und JSON-LD per Abruf geprüft.
- Aufmacher: Schritte 0–4 gebaut, Cursor-Befunde behoben. Secret heißt **`X_API_KEY_MAGAZIN`** (nur Grok Imagine 2.0),
  `magazin.yml` reicht es als `XAI_API_KEY` weiter; live seit 10.12. (ffb5d7a). Daneben gibt es noch ein Secret
  `XAI_API_KEY` (vermutlich der Voll-Schlüssel) – vom Magazin nicht mehr benutzt. Der Job loggt jetzt auch die Hinweise.
- `MAGAZIN_BILD_AKTIV=1` seit 10.12. (vom Auftraggeber gesetzt) → auch automatische Entwürfe bekommen Bilder.
- 10.12.: echter Lauf `aufmacher` (2 Varianten) für die Wochenvorschauen 23.–29.11. (`82e1e392-…`) und 30.11.–6.12.
  (`fac17d1b-…`): je 2 Varianten, Schrift beim ersten Versuch richtig, je 0,11 $/Bild. Beide hatten schon 2 Varianten vom
  07.12. → je 4 zur Auswahl. Bildkosten Dezember 1,70 $ von 10 $. Veröffentlichte Beiträge: Job setzt kein Hero, Auswahl im Admin.

- 10.12.: **Schrift genau mittig** (Plan Aufmacher Abschnitt 12, Commit 71e8b6a; Cursor-Prüfung „Livegang
  möglich: ja“; **live seit 10.12.**, Merge 92dd59a): Job misst den Schriftblock (nur Pillow), schneidet ab 0,5 % Versatz
  gerade (bleibt 3:2), verwirft über 5 %; Admin zeigt „Mitte … (korrigiert)“. Test vom Branch aus: je 2 neue Varianten
  für 23.11. (`…6ba4`, `…6e80`) und 30.11. (`…e5ca`, `…fa7b`), vorher +0,9 bis +3,0 %, danach ≤ 0,1 %. Bildkosten
  Dezember jetzt ≈ 2,14 $. Der Auftraggeber hatte vorher `…d0a5` (23.11.) und `…6f4b` (30.11.) gewählt (noch nicht im Admin gesetzt).

- 11.12.: **Regeln des Auftraggebers** – im Fließtext in jedem Abschnitt einige Schlagwörter **fett**; nummerierte
  Überschriften im Inhaltsverzeichnis nicht noch einmal nummerieren. Umgesetzt: `REGELN` + `PROMPT_VERSION 2026-12-11.1`
  (pipeline/magazin.py), Inhaltsverzeichnis als Liste ohne Nummern, wenn die Überschriften schon Zahlen tragen
  (`eigeneNummern`, web/lib/magazin-markdown.ts) – behebt „1. 1. …“ im Familien-Beitrag ohne SQL. Erst nach Push live.
- 11.12.: **Tagesüberschriften** der Wochenvorschau jetzt „Mi, 9.12. in Düsseldorf: Künstlergespräch, Rudelsingen,
  Rea Garvey“ (je Event ein Schlagwort, nie volle Titel) – `VORLAGEN["wochenvorschau"]`, `PROMPT_VERSION 2026-12-11.2`.
  Die drei veröffentlichten Wochenvorschauen (23.11., 30.11., 7.12.) bekommen neue Überschriften und Fettungen per
  `database/magazin_wochenvorschau_korrektur_2026-12-11.sql` (erzeugt von
  `docs/magazin-startbeitraege/wochenvorschau_korrektur_2026_12_11.py`, md5-Schutz).
- 11.12.: **Google-Fotos in Ortskarten** (Plan Redaktion Anhang G, Entscheidung des Auftraggebers): Bild wie im Guide
  (`magazinOrtFoto`), immer mit „Foto: …“-Nachweis, nur bei Orten mit sichtbarer Ortsseite; keine Bewertungen, kein
  Google-Foto als Aufmacher. Cursor-Prüfung und Nachprüfung 11.12. eingearbeitet (Anhang G.1): SQL neu erzeugt (nur LF), Silvester-Text ohne „Einlass ab 18“, Prüfung (b) schärfer. **Live seit 11.12.** (Merge 22c7a8c, Deploy 48773358450): Inhaltsverzeichnis ohne Doppelnummern, Google-Fotos mit Nachweis in den Ortskarten (Darts-Vorschau geprüft), neue Prompt-Regeln.

- 11.12.: **Zwischenbilder im Text** live (`{{bild:<variante> | Alt | Nachweis}}`, Variante mit `im_text: true`, Plan
  Aufmacher Nachtrag 11.12.). Darts: KI-Wurfbild `…bd70` vor „Selbst werfen“ (0,11 $). Silvester: Pexels-Aufmacher
  `foto-…0974` und Zwischenbild `foto-…242c` (Karolina Grabowska), 77 Fettungen.
- 11.12.: **Layout (live seit 11.12., vom Auftraggeber freigegeben):** Beitrag am Desktop breiter (1120 px), Abschnitte je
  ##-Überschrift abwechselnd weiß/grau, Text + 1–2 Event-Karten am Desktop nebeneinander (Karte links); ab 3 Karten
  Raster wie bisher. Gilt nach dem Push für alle Beiträge (`kartenNebenText`, `abschnitteBilden` in components/magazin.tsx).
  Lokal ansehen: `.claude/launch.json` „web-magazin“ (Port 3123, `web/.env.local` aus der Python-.env).

- 11.12. (2): Weiß bis an den Rand, Ort-Karten als Kachel neben ihrem Absatz, Selbst-Nachweis entfällt; Regel „jede
  Karte mit eigenem Absatz“ (Plan Redaktion Anhang H, Pipeline `events: [{event_id, text_md}]`). Darts-Korrektur-SQL
  `database/magazin_darts_korrektur_2026-12-11.sql` ausgeführt (kam mit CRLF an → `magazin_darts_zeilenenden_2026-12-11.sql`; Generatoren künftig mit `replace(…, chr(13), '')`); Silvester neu angelegt (in Prüfung).

- 29.12.: **Regel saisonale Adresse ohne Jahr** (Plan Redaktion Anhang I). Offen: Silvester von
  `silvester-in-duesseldorf-2026` auf `silvester-in-duesseldorf` umstellen, mit Weiterleitung – **entschieden: Anfang
  Januar 2027** (Auftraggeber 29.12.); Jahreszahl hochzählen verworfen.

- 01.01.2027: **Titelgeschichte** = neuester gültiger Beitrag außer Wochenvorschau (Monats-Tipps zählen, abgelaufenes
  `gueltig_bis` schließt jede Rubrik aus; Plan Redaktion Anhang J). Damit sind die Januar-Tipps statt Silvester oben.

## Offen
1. Mitte-Korrektur beobachten: bei einzeiligen, stark korrigierten Überschriften Stichprobe im Admin (Cursor-Befund 2).
2. **Auftraggeber:** `database/magazin_aufmacher_wochenvorschau_2026-12-10.sql` im SQL-Editor ausführen (setzt `…6ba4`
   für 23.11. und `…e5ca` für 30.11. als Aufmacher; der Job darf hero_* veröffentlichter Beiträge nicht schreiben).
   Hinweis: Die Admin-Übersicht zeigt standardmäßig nur „offen“ – veröffentlichte Beiträge über den Filter „veröffentlicht“/„alle“.
3. Aufmacher Schritt 5 abschließen: Cafés-Beitrag (`in_pruefung`, `/fallback/sprachcafe-1.webp`) prüfen, Schritt 5 im Plan abhaken.
4. Erste automatische Wochenvorschau mit Bild (Fr. 11.12., 18 Uhr) im Admin ansehen.
5. nginx-Logs: Zugriff auf dem Timme-Server klären (für Weiterklicks und KI-Suchen-Referrer, Plan §9).
6. Schritt 8 (Messung nach 4/8 Wochen) ab etwa Ende Dezember; Ziele Plan §9.
7. **Auftraggeber:** Silvester-Beitrag „Das geht an Silvester“ (Dan Suttner, `silvester-in-duesseldorf-2026`, 23 Events,
   Prüfung grün) liegt seit 10.12. als `in_pruefung` vor – durchsehen, ggf. KI-Aufmacher (≈ 0,11 $/Bild, Job `aufmacher`),
   dann freigeben (Admin oder `database/magazin_silvester_2026-12-10_freigabe.sql`). Text: `docs/magazin-startbeitraege/beitraege_2026_12_10.py`.
8. **Auftraggeber:** Darts-Beitrag „Darts-WM in Düsseldorf“ (Dan Suttner, `darts-wm-schauen-in-duesseldorf`, 9 Orte,
   kein Event – es gibt kein Public Viewing) liegt seit 11.12. als `in_pruefung` vor; freigeben im Admin oder mit
   `database/magazin_darts_2026-12-11_freigabe.sql`. Gültig bis 3.1.; taucht ein Public Viewing auf, ergänzen.
   Aufmacher 11.12. per Job (`ki_erzwingen`, sonst nimmt E4 das Sutton's-Foto): `…6e49` (Siebdruck, Mitte +3,7 → 0,0 %)
   gesetzt, `…e3c6` als Alternative; 0,55 $ (drei Versuche verworfen – vermutlich Zahlen der Dartscheibe als „fremde
   Schrift“). Bildkosten Dezember ≈ 2,69 $. Ortskarten zeigen nach dem Push die Google-Fotos mit Nachweis (Anhang G).
9. Lokaler `ANTHROPIC_API_KEY` in `C:\Claude_DDD\.env` ist ungültig (401) – nur für lokale Tests nötig.
10. **Auftraggeber:** `database/magazin_wochenvorschau_korrektur_2026-12-11.sql` ausführen (Kontrolle: drei Zeilen „ok“); danach in den drei Beiträgen die Links im Inhaltsverzeichnis anklicken (Anker heißen jetzt `#mo-23-11-in-duesseldorf-…`).

## Nächste Schritte
Punkt 2 und 4 mit dem Auftraggeber. Nichts auf den Hauptbranch pushen ohne sein OK.
