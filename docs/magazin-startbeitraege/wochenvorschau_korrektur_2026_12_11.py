"""Korrektur der Wochenvorschauen 23.11., 30.11. und 7.12.2026 (Auftraggeber 11.12.2026):
- Tagesüberschriften „Mittwoch, 9. Dezember“ → „Mi, 9.12. in Düsseldorf: Schlagwort, Schlagwort, Schlagwort“
  (sonst ist das Inhaltsverzeichnis nutzlos),
- in jedem Abschnitt einige Schlagwörter fett.

Liest den aktuellen inhalt_md aus der Datenbank (nur lesen), wendet die Ersetzungen an, prüft (jede Ersetzung genau
einmal, Daten in Überschriften im Zeitraum, nichts außer Überschriften und ** geändert) und schreibt
database/magazin_wochenvorschau_korrektur_2026-12-11.sql. Das SQL führt der Auftraggeber aus (veröffentlichte Beiträge
darf nur er ändern). Es greift nur, wenn der Text seit dem Lesen unverändert ist (md5-Schutz).

Aufruf aus dem Repo-Stamm: .venv/Scripts/python.exe docs/magazin-startbeitraege/wochenvorschau_korrektur_2026_12_11.py
"""
import hashlib
import logging
import os
import re
import sys
from datetime import date
from pathlib import Path

STAMM = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(STAMM))
from pipeline.magazin import daten_im_text  # noqa: E402

KORREKTUREN = {
    "events-duesseldorf-23-november-bis-29-november-2026": {
        "zeitraum": (date(2026, 11, 23), date(2026, 11, 29)),
        "ueberschriften": {
            "Montag, 23. November": "Mo, 23.11. in Düsseldorf: Fritz & Hermann, take-off, KI-Vortrag",
            "Dienstag, 24. November": "Di, 24.11. in Düsseldorf: The Script",
            "Mittwoch, 25. November": "Mi, 25.11. in Düsseldorf: Theater „Verbrennung“",
            "Donnerstag, 26. November": "Do, 26.11. in Düsseldorf: Shkodra Elektronike, Gude Leude, Startup-Pitch",
            "Freitag, 27. November": "Fr, 27.11. in Düsseldorf: Moein, Anjas Singabend",
            "Samstag, 28. November": "Sa, 28.11. in Düsseldorf: Box-WM, Lichterkinder, veganer Weihnachtsmarkt",
            "Sonntag, 29. November": "So, 29.11. in Düsseldorf: DEG, Arab Legends, Poetry Slam",
        },
        "fett": [
            "Ikkimel", "bisher größte Tour", "Spursperrung", "lasst große Taschen zu Hause",
            "haben die Weihnachtsmärkte in der Innenstadt", "an den Adventswochenenden", "Advent im Viertel",
            "drei sehr unterschiedlichen Abenden", "Rheinisches Kabarett", "zwanzig Jahre Tanz",
            "Hymnen wie „Hall Of Fame“ und „Breakeven“", "James Morrison", "Podiumsdiskussion",
            "elektronischen, alternativen Sound", "fünf Startups", "Kultstatus", "Agit Kabayel",
            "Für viele Kinder ist es das erste Konzert", "Straßenbahnlinie 701", "Mazzika Orchestra",
            "Publikumsjury",
        ],
    },
    "events-duesseldorf-30-november-bis-6-dezember-2026": {
        "zeitraum": (date(2026, 11, 30), date(2026, 12, 6)),
        "ueberschriften": {
            "Montag, 30. November": "Mo, 30.11. in Düsseldorf: Resident Evil, Ulan & Bator, Güner Balcı",
            "Dienstag, 1. Dezember": "Di, 1.12. in Düsseldorf: Bonnie Garmus",
            "Mittwoch, 2. Dezember": "Mi, 2.12. in Düsseldorf: Open House, Kunst mit Baby, Andreas Rebers",
            "Donnerstag, 3. Dezember": "Do, 3.12. in Düsseldorf: Alexander Klaws",
            "Freitag, 4. Dezember": "Fr, 4.12. in Düsseldorf: Waacking-Festival",
            "Samstag, 5. Dezember": "Sa, 5.12. in Düsseldorf: Bücherweihnachtsmarkt, Kehlani, Nessi Tausendschön",
            "Sonntag, 6. Dezember": "So, 6.12. in Düsseldorf: Fortuna",
        },
        "fett": [
            "Ferdinand von Schirach", "nur live zu erleben", "zwischen Lesung, Nachdenken und literarischem Theaterabend",
            "großem Sinfonieorchester", "Das Konzert ist ab 18", "Spursperrung", "Vierteljahrhundert-Jubiläum",
            "Humanistischen Salon", "Bonnie Garmus", "Matthias Koeberlin", "auf Deutsch und Englisch",
            "K20 und K21 länger geöffnet", "Thomas Schütte", "ostasiatischen Popkultur", "Andreas Rebers",
            "Alexander Klaws", "Weihnachtslieder, festliche Klassiker", "The Waack Off", "Community Hangout",
            "Geschenkideen", "Straßenbahn 701", "Nessi Tausendschön", "U78 oder U80", "Taschen über A4 bleiben draußen",
        ],
    },
    "events-duesseldorf-7-dezember-bis-13-dezember-2026": {
        "zeitraum": (date(2026, 12, 7), date(2026, 12, 13)),
        "ueberschriften": {
            "Montag, 7. Dezember": "Mo, 7.12. in Düsseldorf: Domspatzen, Mitsingkonzert, Tiger & Dragon",
            "Dienstag, 8. Dezember": "Di, 8.12. in Düsseldorf: Phoebe Bridgers, Lesekreis",
            "Mittwoch, 9. Dezember": "Mi, 9.12. in Düsseldorf: Künstlergespräch, Rudelsingen, Rea Garvey",
            "Donnerstag, 10. Dezember": "Do, 10.12. in Düsseldorf: Tina Teubner & Ben Süverkrüp",
            "Freitag, 11. Dezember": "Fr, 11.12. in Düsseldorf: Caesuras, Pubertäts Docs, AI Friday",
            "Samstag, 12. Dezember": "Sa, 12.12. in Düsseldorf: Tanz, Promi-Tischtennis, Dieter Nuhr",
            "Sonntag, 13. Dezember": "So, 13.12. in Düsseldorf: Erkan Oğur",
        },
        "fett": [
            "Tina Teubner und Ben Süverkrüp", "Worst-Case-Szenario", "ehrliche Gegenprogramm",
            "Regensburger Domspatzen", "Christian Wolff", "Weihnachtslieder-Mitsingkonzert", "Ang Lees „Tiger & Dragon“",
            "das Konzert wurde verlegt", "Bereits gekaufte Tickets gelten weiter", "„The Lost Tour“",
            "„Streulicht“ von Deniz Ohde", "Gregor Schneider", "Helga Meister", "Rudelsingen",
            "Rea Garvey", "„Stille Nacht bis es kracht“", "Neo Musical Kollektiv",
            "„Die Pubertäts Docs“", "AI Friday", "„Triple Bill“", "ProSieben Promi Tischtennis WM", "Timo Boll",
            "Dieter Nuhr", "Erkan Oğur und İsmail Hakkı Demircioğlu",
        ],
    },
}


def korrigieren(md: str, k: dict) -> str:
    """Überschriften tauschen und Schlagwörter fetten; bricht ab, wenn etwas nicht genau einmal passt."""
    for alt, neu in k["ueberschriften"].items():
        # Die Texte aus dem Job haben teils CRLF-Zeilenenden – die bleiben erhalten
        muster = re.compile(r"^## " + re.escape(alt) + r"(?=\r?$)", re.M)
        if len(muster.findall(md)) != 1:
            raise ValueError(f"Überschrift „{alt}“ nicht genau einmal gefunden")
        md = muster.sub(lambda _m: f"## {neu}", md)
    for wort in k["fett"]:
        # Nur außerhalb von Links und vorhandenen Fettungen: erstes Vorkommen im Fließtext
        treffer = [m.start() for m in re.finditer(re.escape(wort), md)]
        frei = [i for i in treffer if md[max(0, i - 2):i] != "**" and not _in_link(md, i) and not _in_ueberschrift(md, i)]
        if not frei:
            raise ValueError(f"Schlagwort „{wort}“ nicht (frei) gefunden")
        i = frei[0]
        md = md[:i] + f"**{wort}**" + md[i + len(wort):]
    return md


def _in_ueberschrift(md: str, i: int) -> bool:
    """Steht die Stelle in einer Überschrift (## …)? Dort wird nie gefettet."""
    return md[md.rfind("\n", 0, i) + 1:].startswith("## ")


def _in_link(md: str, i: int) -> bool:
    """Steht die Stelle in einem Linktext [..] oder einer Linkadresse (..)?"""
    for m in re.finditer(r"\[[^\]]*\]\([^)]*\)", md):
        if m.start() <= i < m.end():
            return True
    return False


def pruefen(alt: str, neu: str, k: dict) -> list[str]:
    fehler = []
    # Ohne Fettungen und Überschriften muss der Text gleich bleiben
    def kern(t: str) -> str:
        return "\n".join(z for z in t.replace("**", "").splitlines() if not z.startswith("## "))
    if kern(alt) != kern(neu):
        fehler.append("Text hat sich außer Überschriften/Fettungen geändert")
    von, bis = k["zeitraum"]
    for z in neu.splitlines():
        if z.startswith("## "):
            for d in daten_im_text(z, von.year):
                if not von <= d <= bis:
                    fehler.append(f"Datum {d} in „{z}“ außerhalb {von}–{bis}")
    if any(z.startswith("## ") and "**" in z for z in neu.splitlines()):
        fehler.append("Fettung in einer Überschrift")
    if "\r\r" in neu:
        fehler.append("doppeltes \\r im Text")
    if neu.count("**") % 2:
        fehler.append("ungerade Zahl von **")
    return fehler


def sql_dollar(text: str) -> str:
    assert "$dda$" not in text
    return f"$dda${text}$dda$"


def main() -> int:
    logging.disable(logging.INFO)
    sys.stdout.reconfigure(encoding="utf-8")
    from dotenv import load_dotenv
    from supabase import create_client
    load_dotenv("C:/Claude_DDD/.env")
    db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    teile, slugs = [], []
    for slug, k in KORREKTUREN.items():
        b = db.table("magazin_beitraege").select("slug,status,inhalt_md").eq("slug", slug).single().execute().data
        # Nachprüfung 11.12., Befund 2: neuer Text nur mit LF (Parser normalisiert CRLF ohnehin); md5 unten bleibt der
        # des unveränderten DB-Textes
        neu = korrigieren(b["inhalt_md"].replace("\r\n", "\n"), k)
        fehler = pruefen(b["inhalt_md"].replace("\r\n", "\n"), neu, k)
        if fehler:
            print(slug, "FEHLER:", fehler)
            return 1
        print(f"{slug}: {len(k['ueberschriften'])} Überschriften, {neu.count('**') // 2} Fettungen (vorher "
              f"{b['inhalt_md'].count('**') // 2})")
        md5 = hashlib.md5(b["inhalt_md"].encode("utf-8")).hexdigest()
        teile.append(f"-- {slug}\nUPDATE public.magazin_beitraege\nSET inhalt_md = {sql_dollar(neu)},\n"
                     f"    aktualisiert_am = now()\n"
                     f"WHERE slug = '{slug}' AND status = 'veroeffentlicht' AND md5(inhalt_md) = '{md5}';\n")
        slugs.append(slug)
    liste = ", ".join(f"'{s}'" for s in slugs)
    ziel = STAMM / "database" / "magazin_wochenvorschau_korrektur_2026-12-11.sql"
    # Cursor-Prüfung 11.12., Befund 1: write_text übersetzt unter Windows jedes \n in \r\n – aus den CRLF der DB
    # würde \r\r\n (doppelte Leerzeilen). Deshalb ohne Übersetzung schreiben: Zeilenenden bleiben wie in der DB.
    ziel.write_text(
        "-- Magazin: Wochenvorschauen 23.11., 30.11. und 7.12.2026 – Tagesüberschriften mit Schlagwörtern\n"
        "-- („Mi, 9.12. in Düsseldorf: Künstlergespräch, Rudelsingen, Rea Garvey“) und fette Schlagwörter (Auftraggeber 11.12.2026).\n"
        "-- Erzeugt von docs/magazin-startbeitraege/wochenvorschau_korrektur_2026_12_11.py. Nur im SQL-Editor (postgres):\n"
        "-- veröffentlichte Beiträge ändert nur der Auftraggeber. Greift nur, wenn der Text seit dem Erzeugen unverändert ist\n"
        "-- (md5); ein zweiter Lauf ändert nichts mehr. Die Website zeigt die neue Fassung nach spätestens 10 Minuten.\n\n"
        "BEGIN;\n\n" + "\n".join(teile) + "\nCOMMIT;\n\n"
        "-- Kontrolle – erwartet je Beitrag eine Zeile mit „ok“ (7 Tagesüberschriften mit „in Düsseldorf:“)\n"
        "SELECT slug,\n"
        "       (length(inhalt_md) - length(replace(inhalt_md, ' in Düsseldorf: ', ''))) / length(' in Düsseldorf: ') AS tage,\n"
        "       CASE WHEN (length(inhalt_md) - length(replace(inhalt_md, ' in Düsseldorf: ', ''))) / length(' in Düsseldorf: ') >= 7\n"
        "                 AND inhalt_md NOT LIKE '%## Montag, %'\n"
        "                 AND strpos(inhalt_md, chr(13) || chr(13)) = 0 THEN 'ok' ELSE 'FEHLER' END AS kontrolle\n"
        f"FROM public.magazin_beitraege WHERE slug IN ({liste}) ORDER BY slug;\n", encoding="utf-8", newline="")
    if b"\r\r" in ziel.read_bytes():
        print("FEHLER: doppeltes \\r in der SQL-Datei")
        return 1
    print("SQL geschrieben: database/magazin_wochenvorschau_korrektur_2026-12-11.sql")
    return 0


if __name__ == "__main__":
    sys.exit(main())
