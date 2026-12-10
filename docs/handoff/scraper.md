# Handoff: Scraper (Event-Quellen, täglicher Lauf) und Partnerlinks

**Stand:** 10.12.2026 · Bereichs-Sitzung „Scraper“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Ein Lauf alle 3 Tage holt Events aus 82 Quellen (Häuser, Ticketing, Portale, Aggregatoren; Rausgegangen als letzte Quelle),
mit eigenem Zeitfenster je Quelle (60/120/365 Tage), Ticket- und Partnerlinks. Plan: möglichst viele Häuser direkt.

## Wichtige Dateien
- `main.py` – `QUELLEN` (Reihenfolge, Tier), Pipeline-Schritte, `KATEGORIEN_LIMIT` (600, seit 08.12.)
- `docs/plan-quellen-ausbau-2026-11-23.md` – Plan (Umsetzungsnotizen Anhang C ab etwa Z. 694, Warnungen der Läufe ab etwa Z. 1148)
- `scraper/tier1/`, `scraper/tier2/`, `scraper/tier3/`, `scraper/utils/`
- `pipeline/lauf_report.py` (zweiter Versuch bei leerer Quelle), `pipeline/lauf_warnungen.py` (W1–W7, Warn-Mail)
- `.github/workflows/scrape.yml` (täglich 05:00 UTC, nur jeder 3. Tag, Timeout 240 min), `quelle-testen.yml`
- `web/lib/tickets.ts` – Partnerlinks; `docs/partner-anmeldung-anleitung-2026-11-25.md`, `docs/partner-links-texte-2026-11-24.md`

## Aktueller Stand
- Plan-Schritte R1, R2, Z1, T1, V0, V1, P1, N1, W1, W2, P2 (Schalter aus), V2 (Welle B) und Welle C live.
- Laufzeit zuletzt 171–179 min, am 09.12. 185 min (Grenze 240) – beobachten. Alle Läufe der letzten 14 Tage erfolgreich.
- Warnungen der Läufe 30.11. und 06.12. bearbeitet (`06414cc`, `2b7c195`); Lauf 09.12.: Sport im Park (Winterpause,
  Timeout) und StartupDorf (keine kommenden Termine) lösen keinen Fehlalarm mehr aus (Plan Anhang C, 09.12.).
- Admin-Meldungen: eigenes Bild hochladen/ersetzen (`162f9e5`, live 09.12.; kein Scraper-Thema, in dieser Sitzung gebaut).
- Kategorisierung: Rückstand abgebaut (Läufe 03./06.12.: 370/404 Events); seit 08.12. dauerhaft 600 je Lauf (`3e03613`).

## Befund aus der Bestandsaufnahme (Auftraggeber beantwortet das in dieser Sitzung)
- **Kunstpalast (403 von Cloudflare) und Meetup (403 auf der internen Schnittstelle) im Admin abschalten** – laut Plan
  „steht beim Auftraggeber aus“; beide stehen noch in `QUELLEN` (`main.py`). Für Kunstpalast ggf. um Freigabe/Feed bitten.
- **Partnerlinks:** Auf GitHub gesetzt (geprüft 08.12.): `AWIN_PUBLISHER_ID` und `PARTNERLINKS_AKTIV=1` (07.12.),
  `TIQETS_PARTNER_ID` (07.12.), `GYG_PARTNER_ID` (25.11.), Secret `TIQETS_API_TOKEN`; es fehlen `TICKETMASTER_PARTNER_OK`
  und `GYG_API_TOKEN`. Laut `a3ecc97` hat Awin eventim und Reservix zugesagt, ADticket nicht. Offen beim Auftraggeber:
  Ist Tiqets zugesagt? Ist GetYourGuide bestätigt? Hat der Anwalt Kennzeichnung und Datenschutz freigegeben (Bedingung
  für P2)? **T2/T3 (Reservix-API, Eventim-Feed, Tiqets- und GetYourGuide-API, Tabelle
  `partner_angebote`) sind noch nicht gebaut** – warten auf Zugänge. Secret `TIQETS_API_TOKEN` existiert auf GitHub (07.12.),
  wird aber noch von keinem Code genutzt.
- Kleinere Punkte: W7-Ausnahme für Ausstellungen (K21) entscheiden; Monatsseiten `/ausblick/…` (Q18, später);
  Rausgegangen-Abschaltung (Q5, eigener späterer Plan).

## Nächste Schritte
1. Mit dem Auftraggeber Kunstpalast/Meetup klären (Admin-Schalter oder aus `QUELLEN` nehmen).
2. Stand der Partner-Zusagen abfragen; erst dann T2/T3 planen.
3. Nach dem nächsten Lauf (alle 3 Tage) Warnungen prüfen.
