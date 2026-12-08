# Handoff: Magazin (Redaktion + Aufmacherbilder)

**Stand:** 08.12.2026 · Bereichs-Sitzung „Magazin“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Online-Magazin auf diesdas.events (Discover, Suche, KI-Suchen) mit Pseudonym-Autoren, KI-Entwürfen und Freigabe durch den
Auftraggeber. Dazu eigene KI-Aufmacherbilder (xAI Grok Imagine, zwei Varianten je Beitrag, Deckel 10 $/Monat; eigenes Foto
geht vor).

## Wichtige Dateien
- `docs/plan-redaktion-2026-11-19.md` – Hauptplan (Status Z. 13–17, Schritte §8, offene Punkte §12)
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
- Aufmacher: Plan freigegeben 07.12.; Schritte 0–4 gebaut (`ba40221` … `4f85478`), Cursor-Befunde behoben (`89389bb`, `4aac9ac`).
  Schritt 5 nur teilweise (CLAUDE.md und Briefing angepasst, `a37987c`).

## Offen
1. **Auftraggeber:** GitHub-Secret `XAI_API_KEY` anlegen (Anleitung bekam er am 08.12.; nur Endpunkt Image generation und
   Modell `grok-imagine-image-2.0` erlauben). Variable `MAGAZIN_BILD_AKTIV=1` erst nach erfolgreichem Probelauf.
2. Aufmacher Schritt 5: Bestand nachziehen – Job `aufmacher` für veröffentlichte Beiträge erst mit `dry_run`, Kosten vorher
   nennen (Probe: ≈ 0,08 $ je Bild), dann echt; Varianten im Admin wählen; Schritt 5 im Plan abhaken.
3. Redaktion nach Deploy: Search Console (Sitemap, URL-Prüfung), Rich Results, Feed-Validator.
4. Redaktion §12: Anwaltsfragen A1–A3 (Pseudonyme/KI-Kennzeichnung, Veranstalterbilder, Impressum) – beim Auftraggeber
   nachfragen, ob beantwortet; nginx-Log-Zugriff ungeklärt; Schritt 8 (Messung nach 4/8 Wochen) ab etwa Ende Dezember.

## Nächste Schritte
Erst mit dem Auftraggeber klären, ob `XAI_API_KEY` angelegt ist; dann Punkt 2. Nichts pushen ohne sein OK.
