"""Korrektur des veröffentlichten Darts-Beitrags (Auftraggeber 11.12.2026): jede Ort-Karte mit eigenem Absatz
(Desktop: Karte links, Text rechts), Zwischenbild ohne Selbst-Nachweis.

Baut den neuen Text aus beitraege_2026_12_11.py (wie beim Anlegen) und schreibt
database/magazin_darts_korrektur_2026-12-11.sql. Veröffentlichte Beiträge ändert nur der Auftraggeber im SQL-Editor.
Das UPDATE greift nur, wenn der Text in der DB seit dem Erzeugen unverändert ist (md5), und nur einmal.

Aufruf aus dem Repo-Stamm: .venv/Scripts/python.exe docs/magazin-startbeitraege/darts_korrektur_2026_12_11.py
"""
import hashlib
import logging
import os
import re
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
STAMM = HIER.parents[1]
sys.path.insert(0, str(STAMM))
sys.path.insert(0, str(HIER))

from beitraege_2026_12_11 import BEITRAEGE  # noqa: E402
from pipeline.magazin import Entwurf, pruefen  # noqa: E402
from sql_erzeugen import inhalt  # noqa: E402


def main() -> int:
    logging.disable(logging.INFO)
    sys.stdout.reconfigure(encoding="utf-8")
    from dotenv import load_dotenv
    from supabase import create_client
    load_dotenv("C:/Claude_DDD/.env")
    db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    b = BEITRAEGE[0]
    neu = inhalt(b).replace("\r\n", "\n")
    e = Entwurf(titel=b["titel"], teaser=b["teaser"], kurzfassung=b["kurzfassung"], abschnitte=b["abschnitte"], faq=b["faq"])
    p = pruefen(e, b["rubrik"], b["gueltig_von"], b["gueltig_bis"], [], b["hero_bild"])
    if p["ergebnis"] != "gruen":
        print("Prüfung rot:", p["punkte"])
        return 1
    alt = db.table("magazin_beitraege").select("status,inhalt_md,event_ids,ort_slugs").eq("slug", b["slug"]).single().execute().data
    if alt["status"] != "veroeffentlicht":
        print("Beitrag ist nicht veröffentlicht:", alt["status"])
        return 1
    # Gleiche Einbettungen wie live (nur Text und Reihenfolge der Absätze ändern sich)
    einb = lambda t: sorted(re.findall(r"\{\{(?:ort|event|bild):[^|}\s]+", t))  # noqa: E731
    if einb(alt["inhalt_md"]) != einb(neu):
        print("Einbettungen weichen ab:", einb(alt["inhalt_md"]), einb(neu))
        return 1
    assert "$dda$" not in neu and "\r" not in neu
    md5 = hashlib.md5(alt["inhalt_md"].encode("utf-8")).hexdigest()
    ziel = STAMM / "database" / "magazin_darts_korrektur_2026-12-11.sql"
    ziel.write_text(
        "-- Magazin: Darts-Beitrag – jede Ort-Karte mit eigenem Absatz (Desktop: Karte links, Text rechts), Zwischenbild\n"
        "-- ohne Selbst-Nachweis (Auftraggeber 11.12.2026). Erzeugt von docs/magazin-startbeitraege/darts_korrektur_2026_12_11.py.\n"
        "-- Nur im SQL-Editor (postgres). Greift nur, wenn der Text seit dem Erzeugen unverändert ist (md5); ein zweiter Lauf\n"
        "-- ändert nichts. Die Website zeigt die neue Fassung nach spätestens 10 Minuten.\n\n"
        "BEGIN;\n\n"
        # replace(…, chr(13)): kopiert jemand die Datei mit Windows-Zeilenenden, landet trotzdem nur LF in der DB
        f"UPDATE public.magazin_beitraege\nSET inhalt_md = replace($dda${neu}$dda$, chr(13), ''),\n    aktualisiert_am = now()\n"
        f"WHERE slug = '{b['slug']}' AND status = 'veroeffentlicht' AND md5(inhalt_md) = '{md5}';\n\n"
        "COMMIT;\n\n"
        "-- Kontrolle – erwartet eine Zeile mit „ok“\n"
        "SELECT slug,\n"
        "       CASE WHEN inhalt_md LIKE '%Den zweiten **Sutton''s**%' AND inhalt_md NOT LIKE '%Illustration: dies.das%'\n"
        "                 AND strpos(inhalt_md, chr(13)) = 0 THEN 'ok' ELSE 'FEHLER' END AS kontrolle\n"
        f"FROM public.magazin_beitraege WHERE slug = '{b['slug']}';\n",
        encoding="utf-8", newline="")
    print(f"SQL geschrieben: {ziel.relative_to(STAMM)} (Prüfung grün, {neu.count('**') // 2} Fettungen)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
