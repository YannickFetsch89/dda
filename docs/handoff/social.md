# Handoff: Social (Instagram/Facebook)

**Stand:** 08.12.2026 · Bereichs-Sitzung „Social“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Automatische Posts auf Instagram (@dies.das.duesseldorf) und Facebook – Karussell, Story, Einzeltipp, Reel. Folien rendert
die Website (Satori + sharp), gepostet wird über die Graph API; Feed-Posts erst nach Freigabe im Admin. Stufe 2a: Serien
R1–R6, Layouts L1–L6, mehr Posts ohne neue Dienste. Stufen 2b–2h sind Konzept.

## Wichtige Dateien
- `docs/plan-social-2026-11-25.md` (Stufe 1, Schritte §11), `docs/plan-social-stufe2a-2026-12-02.md` (Schritte §8, F1–F39,
  Nachtrag 08.12. im Kopf), `docs/konzept-social-stufe2-2026-12-02.md`, `docs/social-schritt8-anleitung-2026-11-30.md`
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

## Offen
1. Neuaufbau-Lauf: `social.yml` mit `aktion=vorschlaege` und `neu_aufbauen=true` (vor der ersten Freigabe, F17/F24),
   Kosten vorher nennen (≈ 6 Modellaufrufe). Danach eine Woche Abnahme der Serien im Admin, Ergebnis im Plan vermerken.
2. Stufe 1, Schritt 9 (nach der Abnahme-Woche): neuer Datenschutztext (Anhang B) live, `modus = an`, Facebook, danach
   `sameAs` und Footer-Links. Klären, ob `ads_read` zum Veröffentlichen nötig ist (Plan Z. 454).
3. Kleinere Punkte: Cockpit-Anzeige „letzter Takt“ fehlt (Abweichung 2); O9 „Folienstil zu langweilig“ nach 2a neu bewerten.
4. Danach laut Konzept E11: 2c (KI-Probe, 20 $, zusammen mit Magazin-Aufmacher) → 2b + 2f → 2g → 2h → 2d.

## Nächste Schritte
Mit dem Auftraggeber den Neuaufbau-Lauf abstimmen (Punkt 1), dann Abnahme begleiten. Nichts pushen ohne sein OK.
