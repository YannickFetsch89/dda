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

## Offen
1. **Auftraggeber:** Varianten der zwei Wochenvorschauen im Admin wählen (Magazin → Beitrag → Kasten „Aufmacher“).
2. Aufmacher Schritt 5 abschließen: übrigen Bestand prüfen (Cafés-Beitrag `in_pruefung` hat `/fallback/sprachcafe-1.webp`;
   andere haben eigene Fotos oder KI-Aufmacher), dann Schritt 5 im Plan abhaken.
3. Erste automatische Wochenvorschau mit Bild (Fr. 11.12., 18 Uhr) im Admin ansehen.
4. nginx-Logs: Zugriff auf dem Timme-Server klären (für Weiterklicks und KI-Suchen-Referrer, Plan §9).
5. Schritt 8 (Messung nach 4/8 Wochen) ab etwa Ende Dezember; Ziele Plan §9.

## Nächste Schritte
Punkt 1–3 mit dem Auftraggeber. Nichts pushen ohne sein OK.
