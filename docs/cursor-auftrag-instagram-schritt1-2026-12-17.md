# Prüfauftrag für Cursor: Instagram-Handles, Schritt 1 (Umsetzung vor dem Push)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst eine **Umsetzung vor dem Push** im Projekt DiesDasDüsseldorf, Branch `claude/fork-orte-guide-935048`:
> Schritt 1 des Plans `docs/plan-orte-instagram-2026-12-16.md` (Sammeln + Abgleich als Probe, **nichts schreiben**;
> Vorgaben in 4.1–4.3, F1–F6, Abschnitt 10 mit den eingearbeiteten Befunden A–D). Jeder Push auf den Hauptbranch ist
> ein Live-Deploy. Schreibe den Bericht nach `docs/cursor-pruefung-instagram-schritt1-2026-12-17.md` (Deutsch;
> „Befunde“ mit Schwere kritisch/mittel/gering, Stelle, Fehlerfall, „Vorschlag:“; danach „Geprüft, ohne Befund“;
> Gesamturteil „pushfähig: ja/nein“). Regeln: `CLAUDE.md` (Scraping-Regeln!).
>
> Geänderte/neue Dateien (Diff gegen `origin/claude/setup-project-structure-5QNOf`):
> - `scraper/orte/instagram_handles.py` (neu): Orte mit kommenden Events laden, Website wählen (`orte.webseite` oder
>   Ableitung über `ALLOWLIST`), Websites durchsuchen (`Abrufer`), Extraktor (`handle_aus_link`, `handles_aus_html`,
>   `unterseiten`), Abgleich über `instagram_abgleich.abfragen`, Bewertung (`bewerten`, `kandidaten_bewerten`,
>   `name_passt`), Gruppen (`gruppen`, F6), Bericht (`markdown`, `bericht.json`).
> - `.github/workflows/instagram-handles.yml`: Aufgabe `test` (Schritt 0) oder `probe` (Schritt 1), Eingaben nur über
>   die Umgebung, `grenze` als Zahl geprüft, zusätzlich `SUPABASE_URL`/`SUPABASE_SERVICE_KEY`, Bericht als Artefakt.
> - `tests/test_instagram_handles.py` (neu, 31 Tests); kleine Testkorrektur in `tests/test_instagram_abgleich.py`.
>
> Bitte besonders prüfen:
> 1. **Nichts geschrieben:** Supabase nur GET (`Datenbank.alle`), Meta nur GET, kein Abruf von instagram.com
>    (auch nicht über Weiterleitungen: `follow_redirects=True` im `Abrufer` – kann eine Haus-Website auf instagram.com
>    umleiten, und wäre das ein Problem?). Keine Secrets in Log, Bericht, Artefakt, Job-Zusammenfassung.
> 2. **Scraping-Regeln:** robots.txt je Host (Cache, nicht lesbar = erlaubt wie `scraper/orte/ortsbilder.py`), Pause
>    ≥ 2 s zwischen allen Abrufen, Browser-User-Agent, Backoff bei 429, Seiten-Cache für geteilte Websites, höchstens
>    2 Unterseiten. Zählen auch die 429-Wiederholungen und robots.txt-Abrufe sauber in die Pause?
> 3. **Allowlist/Sperrliste (Nachprüfung B):** `ALLOWLIST` (aus Tier-2/3-Quellen erhoben), `SPERRE` = Tier-1-Hosts ∪
>    `ticket_link.ANBIETER` ∪ Dach-Hosts; `host_normal` (www/m/Shop-Vorsilben), `gesperrt` mit Subdomains. Fehlt ein
>    Tier-1-Host aus `main.py` `QUELLEN`? Ist es richtig, eine gesperrte `orte.webseite` zu ersetzen?
> 4. **Extraktor (Nachprüfung C):** `_u/`, `l.instagram.com`, `m.`, Query/Fragment, Kleinschreibung, reservierte
>    Pfade, eigenes Konto, Fremd-Hosts wie `instagram.com.evil.de`; JSON-LD `sameAs`. Kann ein eingebettetes fremdes
>    Profil (z. B. Feed-Widget eines Künstlers) als Haus-Handle durchrutschen, und fängt die Bewertung das ab?
> 5. **Bewertung (4.2):** „sicher“ nur bei gleicher Domain; Link-Dienste (Schritt 0: Schauspielhaus → linktr.ee) →
>    „wahrscheinlich“; mehrere Konten → „prüfen“, außer genau eines ist sicher; mehrere sichere (Oper/Ballett/Junge Oper)
>    → Reihenfolge Name, dann Follower; `name_passt` mit Füllwörtern. Zu großzügig oder zu streng?
> 6. **Gruppen (F6):** „eigenes Konto“ = Kandidat nur dieses Orts; Empfehlung nach Mehrheit. Passt das zur Entscheidung
>    des Auftraggebers (viele eigene → eigene, sonst übergeordnetes)?
> 7. **Workflow:** Schutztest `web/tests/social-bildquellen.test.ts` (Auflagen der E13-Ausnahme) weiter erfüllt? Ist
>    die zusätzliche Übergabe der Supabase-Secrets vertretbar (Job hat nur Leserechte am Repo, Skript liest nur)?
>    Laufzeit (≈ 135 Orte, Timeout 60 min), Artefakt-Aufbewahrung 30 Tage.
> 8. **Tests:** fehlen wichtige Fälle?
