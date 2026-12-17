# Prüfauftrag für Cursor: Instagram-Handles, Verbesserungen nach der Probe (vor dem Push)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **kleine Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch
> `claude/fork-orte-guide-935048`. Grundlage: Plan `docs/plan-orte-instagram-2026-12-16.md` (Historie 17.12.: Probe
> Welle 1 und drei Erkenntnisse), Bericht der Probe `docs/instagram-handles-probe-2026-12-17.md`, deine Prüfung von
> Schritt 1 `docs/cursor-pruefung-instagram-schritt1-2026-12-17.md` (mit Einarbeitung). Schreibe den Bericht nach
> `docs/cursor-pruefung-instagram-verbesserungen-2026-12-17.md` (Deutsch; Befunde mit Schwere, Stelle, Fehlerfall,
> „Vorschlag:“; „Geprüft, ohne Befund“; Gesamturteil „pushfähig: ja/nein“). Regeln: `CLAUDE.md`.
>
> Geändert: `scraper/orte/instagram_handles.py`, `tests/test_instagram_handles.py` (41 Tests). Diff gegen
> `origin/claude/setup-project-structure-5QNOf`. Die Probe schreibt weiterhin nichts.
>
> 1. **Dach-Hosts nur für die Ableitung:** `DACH_HOSTS` (duesseldorf.de, ihk.de, stadt-ratingen.de, concertteam.de …)
>    sperren nur noch die Ableitung aus `events.quelle_url` (`gesperrt(…, dach=True)`), nicht mehr eine eigene
>    Unterseite in `orte.webseite` und nicht mehr Weiterleitungen innerhalb dieser Hosts. Neue Menge `SOZIAL_HOSTS`
>    (Facebook, Instagram, Threads, Linktree, Google …) bleibt immer gesperrt, auch als Weiterleitungsziel. Ist
>    Befund 1 der Schritt-1-Prüfung (kein Abruf von instagram.com) weiter vollständig erfüllt?
> 2. **Elternseiten statt Impressum auf Dach-Hosts:** Liegt die Seite auf einem Dach-Host, sucht `website_durchsuchen`
>    ohne Treffer nicht auf Kontakt/Impressum (die gehören der Stadt), sondern auf bis zu zwei übergeordneten Pfaden
>    (`elternseiten`: /stadtbuechereien/standorte/bilk → /stadtbuechereien/standorte, /stadtbuechereien; nie die
>    Startseite der Domain). Kann so ein Konto der Stadt oder eines fremden Amts als Kandidat durchrutschen?
> 3. **Bewertung auf Dach-Hosts:** „sicher“ nur, wenn zusätzlich der erste Pfadteil der Instagram-Website zur Seite
>    des Hauses passt (sonst wäre jedes Konto der Stadt „sicher“). Belastbar?
> 4. **Wiederholung bei Verbindungsfehlern:** genau eine Wiederholung bei ConnectError/RemoteProtocolError/Timeouts,
>    nicht bei HTTP-Fehlern; Pause gilt weiter (über `_get`).
> 5. **Plattform-Konten:** `PLATTFORM_KONTEN` (wix, squarespace, eventim, rausgegangen, youtube …) nie Kandidat
>    (Probe: `@wix` im Footer von KLUB KULB). Fehlt Wichtiges, ist etwas zu viel (echtes Haus-Konto ausgeschlossen)?
> 6. **Tests:** reichen die neuen Tests (Dach-Host-Sperre, Elternseiten statt Impressum, Dach-Bewertung, Wiederholung,
>    Weiterleitung im Dach-Host, Plattform-Konten)?
>
> Lokaler Nachlauf (nur Sammeln) für die 38 Orte ohne Kandidat bzw. mit `@wix`: 17 jetzt mit Kandidat (Savoy,
> 12 Stadtbüchereien als Gruppe `stadtbuechereien_duesseldorf`, Kulturhaus Süd, Bürgerhaus Reisholz, Boston Club, IHK).
