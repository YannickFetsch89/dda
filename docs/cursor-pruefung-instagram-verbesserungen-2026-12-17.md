# Cursor-Prüfung: Instagram-Handles Verbesserungen nach der Probe (17.12.2026)

Grundlage: Branch `claude/fork-orte-guide-935048`, Commit `05c9389` (Diff u. a. gegen
`origin/claude/setup-project-structure-5QNOf` für `scraper/orte/instagram_handles.py` und
`tests/test_instagram_handles.py`). Plan `docs/plan-orte-instagram-2026-12-16.md` (Historie 17.12.),
Probe `docs/instagram-handles-probe-2026-12-17.md`, Schritt-1-Prüfung mit Einarbeitung
`docs/cursor-pruefung-instagram-schritt1-2026-12-17.md`. Kein Code geändert. Probe schreibt weiter nichts.

41 Tests lokal grün.

## Befunde

### 1. gering · Kommentar über `SPERRE` (Z. 115–116) · veraltet

Der Blockkommentar spricht noch von „dazu Dach-Hosts“ und „Gilt für die Ableitung **UND** für
`orte.webseite`“. Im Code stehen Dach-Hosts nur noch in `DACH_HOSTS` und greifen über
`gesperrt(..., dach=True)` allein bei der Ableitung; `SPERRE` = Tier-1 ∪ `ANBIETER` ∪ `SOZIAL_HOSTS`.

Fehlerfall: Lesende halten `duesseldorf.de` fälschlich für hart gesperrt (wie vor der Probe).

Vorschlag: Kommentar an den Ist-Zustand anpassen (Dach nur Ableitung; Sozial immer).

### 2. gering · `bewerten` auf Dach-Hosts · nur erster Pfadteil

„sicher“ verlangt gleiche Domain **und** gleichen ersten Pfadteil (`stadtbuechereien` bei Bilk und
Übergeordnetem). Domain-Root der Stadt (`duesseldorf.de/` → leerer Pfad) wird nicht „sicher“ – gut.
Schwäche: Zwei Ämter unter demselben ersten Segment oder ein Instagram-Eintrag auf
`/stadtbuechereien/...` vs. Haus unter `/stadtbuechereien/standorte/...` gelten beide als „sicher“.
Für Stadtbüchereien/F6 (übergeordnetes Konto) ist das beabsichtigt; fremde Amtskonten unter demselben
Prefix wären theoretisch möglich.

Fehlerfall: Seltenes „sicher“ für ein verwandtes Amtskonto – Admin bestätigt weiterhin alles (F3).

Vorschlag: so belassen; optional später prüfen, ob der IG-Pfad Präfix der Haus-URL ist. Kein
Push-Blocker.

### 3. gering · `PLATTFORM_KONTEN` · optionale Nachzüge

Probe-Fall `@wix` und Baukästen/Ticket/Social-Marken sind abgedeckt; zu streng wirkt nichts
Belastbares (Handles wie `x`/`meta`/`youtube` sind keine Haus-Konten). Fehlen können später z. B.
`framer`, `webnode`, `typo3`, `bandcamp`, `pinterest`, `linkedin` – nur wenn sie in Footern
auftauchen.

Fehlerfall: Neues Baukasten-Konto rutscht als Kandidat durch, bis die Liste wächst.

Vorschlag: bei Bedarf aus dem nächsten Probe-Lauf nachziehen.

### 4. gering · Tests · `website_waehlen` ohne expliziten Dach-Fall

Neue Tests decken Dach-Sperre nur für Ableitung, Elternseiten statt Impressum, Dach-„sicher“ mit
Pfad, Wiederholung nur bei Verbindungsfehlern, Weiterleitung im Dach-Host, Plattform-Konten im
Extraktor, Instagram-Redirect-Verbot. Es fehlt ein direkter Assert, dass
`website_waehlen({"webseite": "https://www.duesseldorf.de/stadtbuechereien/…"})` die URL behält
(nicht „webseite gesperrt“).

Fehlerfall: Regression nur indirekt über `gesperrt`/`dach_host` sichtbar.

Vorschlag: eine Zeile in `test_reihenfolge` ergänzen – optional.

## Geprüft, ohne Befund

1. **Befund 1 Schritt 1 (kein Instagram-Abruf) weiter erfüllt.** `follow_redirects=False`; manuelles
   Folgen höchstens 5 Schritte; `weiterleitung_verboten` = `SOZIAL_HOSTS` (inkl. Oberdomain →
   `l.instagram.com`) ∪ `SPERRE` (Tier-1/Ticketshops). Dach-Hosts sind **kein** Redirect-Verbot –
   Weiterleitungen `duesseldorf.de/a` → `duesseldorf.de/b` werden gefolgt (getestet). Instagram/
   Facebook/Linktree/Gesperrtes werden nicht abgerufen.
2. **Dach-Hosts nur Ableitung.** `gesperrt(host)` ohne `dach` erlaubt `orte.webseite` auf
   duesseldorf.de usw.; `website_ableiten` nutzt `gesperrt(h, dach=True)`. Erkenntnis (1) der Probe
   korrekt umgesetzt.
3. **Elternseiten.** Nie Domain-Startseite (`range` bis Segmentlänge 1 ausgeschlossen); max. 2
   Ebenen; Impressum/Kontakt der Stadt werden auf Dach-Hosts nicht angesteuert. Stadt-/Amtskonten
   können auf der Elternseite als Link vorkommen, werden aber durch Pfad-„sicher“ und `name_passt`
   abgewertet; F3 bleibt die Sicherung. Passt zu F6 (übergeordnetes Bücherei-Konto).
4. **Wiederholung.** Genau ein Retry bei `ConnectError`/`RemoteProtocolError`/Timeouts u. a. aus
   `WIEDERHOLBAR`; HTTP-Status (z. B. 404) nicht; Pause weiter über `_get` (auch nach 429).
5. **Schreiben.** Unverändert nur Bericht/Artefakt; keine DB-/Meta-Schreibzugriffe.
6. **Lokaler Nachlauf.** +17 Kandidaten bei den 38 Nachzüglern (Savoy, Stadtbüchereien-Gruppe,
   Bürgerhäuser, Boston Club, IHK) passt zur Änderung und widerspricht den Regeln nicht.

## Gesamturteil

pushfähig: **ja**

Die drei Probe-Erkenntnisse sind sauber umgesetzt, Befund 1 der Schritt-1-Prüfung bleibt gewahrt.
Die vier geringen Punkte (Kommentar, Pfad-Heuristik, optionale Plattform-Liste, ein Test) können
nebenbei oder später; sie blockieren den Push nicht.

---

## Einarbeitung (Claude, 17.12.2026)

- **Befund 1:** Kommentar über `SPERRE` an den Ist-Zustand angepasst (SPERRE = Tier 1 ∪ ANBIETER ∪ SOZIAL_HOSTS;
  Dach-Hosts nur für die Ableitung).
- **Befund 2:** „sicher“ auf Dach-Hosts jetzt nur, wenn der Pfad der Instagram-Website ein nicht leerer **Anfang** des
  Haus-Pfads ist (`/stadtbuechereien` passt zu `/stadtbuechereien/standorte/bilk`, `/stadtbuechereien/foo` nicht);
  Test ergänzt.
- **Befund 3:** `framer`, `webnode`, `typo3`, `bandcamp`, `pinterest`, `linkedin`, `soundcloud`, `vimeo` in
  `PLATTFORM_KONTEN`.
- **Befund 4:** Assert in `test_reihenfolge`: eigene Unterseite auf duesseldorf.de bleibt als `webseite`.
