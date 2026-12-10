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
  `magazin.yml` reicht es als `XAI_API_KEY` weiter – **diese Änderung ist nur auf dem Branch `claude/fork-magazin-90fed4`,
  noch nicht live**. Ebenfalls nur dort: Der Job loggt jetzt die Hinweise (Stil, Bildaufrufe, Prompt) auch im Dry-Run.
- 10.12.: Dry-Run `aufmacher` für die Wochenvorschauen 23.–29.11. (`82e1e392-6afd-4ef8-8584-343ca716dc9c`) und
  30.11.–6.12. (`fac17d1b-6417-44d6-a4f2-a59a08ec894f`) auf GitHub fehlerfrei; beide haben schon ein Briefing, Stil
  Papierschnitt, kein eigenes Foto. Bildkosten Dezember bisher 1,26 $ (Probe). Erwartet je Beitrag ≈ 0,20 $, höchstens ≈ 0,55 $.

## Offen
1. **Auftraggeber:** OK zum Push/Merge des Branches (Secret-Name), danach Variable `MAGAZIN_BILD_AKTIV=1` setzen (ohne sie
   bricht der echte Lauf ab). Achtung: Mit dem Schalter bekommen auch die automatischen Entwürfe (Fr. Wochenvorschau,
   28. Monats-Tipps) Bilder.
2. Aufmacher Schritt 5: echter Lauf für die zwei Beiträge oben (Varianten 2), Varianten im Admin wählen; dann übrigen Bestand
   prüfen; Schritt 5 im Plan abhaken.
3. nginx-Logs: Zugriff auf dem Timme-Server klären (für Weiterklicks und KI-Suchen-Referrer, Plan §9).
4. Schritt 8 (Messung nach 4/8 Wochen) ab etwa Ende Dezember; Ziele Plan §9.

## Nächste Schritte
Push-OK einholen, dann Punkt 1 und 2. Nichts pushen ohne sein OK.
