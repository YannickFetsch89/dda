"""
texte_floskeln.py – DiesDasDüsseldorf
Formuliert in den Guide-Texten (Restaurants, Cafés, Kneipen & Bars) NUR die Sätze um, die Bewertungen oder Gästen
etwas zuschreiben („wird als … beschrieben“, „gilt als“, „Gäste schwärmen“, „laut Gästen“ …) – Stilregel: zeitlos,
in eigener Stimme, nur belegbare Inhalte (Auftraggeber, 30.11.2026; ohne Vorschau freigegeben).

Absicherung im Code:
  - Nur markierte Sätze werden ersetzt; alle anderen Sätze, Absätze und Fett-Stellen bleiben Zeichen für Zeichen.
  - Der neue Satz darf keine Floskel mehr enthalten, muss alle **fett** gesetzten Stellen des alten Satzes wörtlich
    behalten, darf keine neuen Zahlen bringen und höchstens 50 % länger bzw. kürzer sein. Sonst bleibt der Text, wie er ist.

Schreibt nichts in die Datenbank. Ergebnis: data/restaurant_texte/floskeln.json, docs/texte-floskeln-<datum>.md und
database/orte_texte_floskeln_<datum>.sql (Sicherungstabelle, nur Zeilen mit unverändertem Text; Ausführung durch den Auftraggeber).

Nutzung (im Repo-Stamm, Python aus DD/.venv):
  python -m scraper.orte.texte_floskeln --max 5        → Test mit 5 Texten
  python -m scraper.orte.texte_floskeln                → alle sichtbaren Orte
  python -m scraper.orte.texte_floskeln --nur-ausgabe  → SQL/Vorschau aus vorhandenen Ergebnissen
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path("web/.env.local"))
load_dotenv()
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scraper.orte.restaurant_texte_format import MODELL, saetze, sql_wert  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

TYPEN = ("restaurant", "cafe", "kneipe", "imbiss")   # Imbisse seit 02.12.2026
ORDNER = Path("data/restaurant_texte")
ERGEBNIS = ORDNER / "floskeln.json"

FLOSKEL = re.compile(
    r"(wird|werden|wurde|wurden) (?:\S+ ){0,6}?(beschrieben|gelobt|empfohlen|hervorgehoben|geschätzt|bezeichnet|gefeiert)"
    r"|\bgelten? als\b|\blaut (Gästen|Bewertungen|Besuchern)"
    r"|\b(Gäste|Besucher|Stammgäste|Kunden|Viele|Mehrere|Einige)\b[^.]{0,30}\b(schwärmen|loben|berichten|beschreiben|empfehlen"
    r"|heben|betonen|erwähnen|bezeichnen|nennen|sprechen)"
    r"|\bschwärmen\b|\bin (den )?Bewertungen\b|\bmanche Gäste\b|\bviele Gäste\b"
    # Varianten, die die erste Runde übersehen hat (02.12.2026): „gelobt werden“, „die viele begeistern“ …
    r"|\b(gelobt|empfohlen|beschrieben|hervorgehoben) (werden|wird)\b|\b(die|der|das) viele begeistern\b|\bbegeistert viele\b"
    r"|\bvon vielen\b|\bviele (loben|mögen|schwärmen|empfehlen)\b",
    re.IGNORECASE)

SCHEMA = {
    "type": "object",
    "properties": {
        "ersatz": {"type": "array", "items": {
            "type": "object",
            "properties": {"nr": {"type": "integer"}, "satz": {"type": "string"}},
            "required": ["nr", "satz"], "additionalProperties": False}},
    },
    "required": ["ersatz"],
    "additionalProperties": False,
}

SYSTEM = """Du überarbeitest Texte für den Düsseldorfer Stadtguide dies.das.düsseldorf (Restaurants, Cafés, Bars).
Der Text ist in nummerierte Sätze geteilt. Einige Sätze sind mit [UMSCHREIBEN] markiert: Sie schreiben etwas Gästen,
Bewertungen oder einem Ruf zu („wird als … beschrieben“, „gilt als“, „Gäste schwärmen“, „laut Gästen“, „wird gelobt“,
„viele Gäste …“). Formuliere NUR diese Sätze neu – in eigener, sachlicher Stimme des Guides:

- Aussage direkt formulieren: „Der Service wird als freundlich beschrieben“ → „Der Service ist freundlich“.
  „Gäste schwärmen vom Tiramisu“ → „Ein Tipp ist das Tiramisu“. „gilt als Höhepunkt“ → „ist ein Höhepunkt“.
- Keine neuen Fakten, keine Zahlen, die nicht schon im Satz stehen, keine Übertreibung, keine Superlative dazu.
- Keine Erwähnung von Gästen, Bewertungen, Besuchern oder „vielen“ als Quelle.
- Stellen in **doppelten Sternchen** wörtlich und mit den Sternchen übernehmen.
- Zeitlos (keine Hinweise auf einzelne Besuche oder Daten), Deutsch, natürliche Satzlänge, passend zum Rest des Textes.
- Gib für jeden markierten Satz genau einen Ersatz zurück („nr“ = Nummer des Satzes). Unmarkierte Sätze nicht zurückgeben.
"""

FETT = re.compile(r"\*\*(.+?)\*\*")
ZAHL = re.compile(r"\d+")


def zerlegen(text: str) -> list[list[str]]:
    """Absätze → Sätze (Absatzgrenzen bleiben erhalten)."""
    return [saetze(a) for a in re.split(r"\n\s*\n", text.strip()) if a.strip()]


def pruefen(alt: str, neu: str) -> str | None:
    """Gibt einen Mangel zurück oder None."""
    neu = neu.strip()
    if not neu or FLOSKEL.search(neu):
        return "Floskel noch drin"
    if sorted(FETT.findall(alt)) != sorted(FETT.findall(neu)) or neu.count("**") != alt.count("**"):
        return "Fett-Stellen verändert"
    if not set(ZAHL.findall(neu)) <= set(ZAHL.findall(alt)):
        return "neue Zahl"
    laenge = len(neu) / max(1, len(alt))
    if not 0.5 <= laenge <= 1.5:
        return f"Länge {laenge:.2f}"
    if neu[-1] not in ".!?…“\"":
        return "kein Satzende"
    return None


def bearbeiten(client, text: str) -> dict:
    absaetze = zerlegen(text)
    flach = [s for a in absaetze for s in a]
    markiert = {i for i, s in enumerate(flach, start=1) if FLOSKEL.search(s)}
    if not markiert:
        return {"alt": text, "neu": None, "maengel": ["keine Floskel"]}
    nutzer = "\n".join(f"[{i}]{' [UMSCHREIBEN]' if i in markiert else ''} {s}" for i, s in enumerate(flach, start=1))
    antwort = client.messages.create(
        model=MODELL, max_tokens=4000, system=SYSTEM,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{"role": "user", "content": nutzer}],
    )
    if antwort.stop_reason in ("refusal", "max_tokens"):
        raise RuntimeError(f"Antwort unbrauchbar ({antwort.stop_reason})")
    roh = json.loads(next(b.text for b in antwort.content if b.type == "text"))
    ersatz = {e["nr"]: e["satz"] for e in roh.get("ersatz", []) if isinstance(e, dict) and e.get("nr") in markiert}
    maengel = []
    for nr in sorted(markiert):
        if nr not in ersatz:
            return {"alt": text, "neu": None, "maengel": [f"Satz {nr} fehlt"]}
        m = pruefen(flach[nr - 1], ersatz[nr])
        if m:
            return {"alt": text, "neu": None, "maengel": [f"Satz {nr}: {m}"], "ki": roh}
    nr, neue_absaetze = 0, []
    for a in absaetze:
        teile = []
        for s in a:
            nr += 1
            teile.append(ersatz[nr].strip() if nr in markiert else s)
        neue_absaetze.append(" ".join(teile))
    neu = "\n\n".join(neue_absaetze)
    v = {"ein": antwort.usage.input_tokens, "aus": antwort.usage.output_tokens}
    return {"alt": text, "neu": neu, "maengel": maengel, "saetze": len(markiert), "verbrauch": v}


def orte_laden() -> list[dict]:
    from supabase import create_client
    db = create_client(os.environ["SUPABASE_URL"], os.environ.get("SUPABASE_SERVICE_KEY") or os.environ["SUPABASE_KEY"])
    zeilen, seite = [], 0
    while True:
        teil = (db.table("orte").select("id, name, typ, beschreibung, wertung:extras->ddd_wertung, kc:extras->kindercafe").in_("typ", list(TYPEN)).eq("aktiv", True)
                .gte("qualitaets_score", 7).order("id").range(seite * 1000, seite * 1000 + 999).execute().data or [])
        zeilen += teil
        if len(teil) < 1000:
            break
        seite += 1
    # Orte unter 7,0 werden ausgeblendet – auslassen (Kindercafés ausgenommen)
    return [z for z in zeilen if FLOSKEL.search(z.get("beschreibung") or "")
            and (z.get("kc") is True or not isinstance(z.get("wertung"), (int, float)) or z["wertung"] >= 7)]


def ausgabe(ergebnisse: dict, orte: dict, heute: str) -> tuple[Path, Path, int]:
    ok = {i: e for i, e in ergebnisse.items() if e.get("neu") and i in orte}
    tabelle = f"orte_texte_floskeln_sicherung_{heute.replace('-', '_')}"
    sql = [
        f"-- Guide-Texte: Sätze mit Bewertungs-Floskeln in eigener Stimme ({heute}, ohne Vorschau freigegeben)",
        "-- Nur Zeilen, deren Text seit dem Lauf unverändert ist (md5). Zurück: siehe Ende der Datei.",
        "begin;",
        f"create table if not exists public.{tabelle} as",
        "  select id, beschreibung, now() as gesichert_am from orte where id in (",
        ",\n".join(f"    '{i}'" for i in ok) + ");",
        f"alter table public.{tabelle} enable row level security;",
    ]
    for i, e in ok.items():
        sql.append(f"update orte set beschreibung = {sql_wert(e['neu'])} where id = '{i}' "
                   f"and md5(beschreibung) = '{hashlib.md5(e['alt'].encode('utf-8')).hexdigest()}';")
    sql += ["commit;", "",
            f"-- Prüfung: neu gesetzte Texte (erwartet {len(ok)})",
            f"select count(*) as neu_gesetzt from orte o join public.{tabelle} s on s.id = o.id where o.beschreibung <> s.beschreibung;",
            "", "-- Zurück (nur bei Bedarf):",
            f"-- update orte o set beschreibung = s.beschreibung from public.{tabelle} s where o.id = s.id;"]
    sql_pfad = Path(f"database/orte_texte_floskeln_{heute}.sql")
    sql_pfad.write_text("\n".join(sql) + "\n", encoding="utf-8", newline="\n")
    raus = [(i, e) for i, e in ergebnisse.items() if not e.get("neu") and i in orte]
    md = [f"# Floskeln umformuliert ({heute})", "", f"{len(ok)} Texte geändert, {len(raus)} unverändert gelassen.", ""]
    if raus:
        md += ["## Unverändert", ""] + [f"- {orte[i]['name']}: {'; '.join(e.get('maengel') or [e.get('fehler', '?')])}" for i, e in raus] + [""]
    md += ["## Geänderte Sätze", ""]
    for i, e in sorted(ok.items(), key=lambda x: orte[x[0]]["name"]):
        alt = [s for a in zerlegen(e["alt"]) for s in a]
        neu = [s for a in zerlegen(e["neu"]) for s in a]
        md += [f"### {orte[i]['name']}", ""] + [f"- ~~{a}~~  \n  → {n}" for a, n in zip(alt, neu) if a != n] + [""]
    md_pfad = Path(f"docs/texte-floskeln-{heute}.md")
    md_pfad.write_text("\n".join(md), encoding="utf-8")
    return sql_pfad, md_pfad, len(ok)


def main() -> int:
    p = argparse.ArgumentParser(description="Bewertungs-Floskeln in Guide-Texten umformulieren")
    p.add_argument("--max", type=int, default=0)
    p.add_argument("--nur-ausgabe", action="store_true")
    p.add_argument("--parallel", type=int, default=6)
    args = p.parse_args()
    ORDNER.mkdir(parents=True, exist_ok=True)
    ergebnisse = json.loads(ERGEBNIS.read_text(encoding="utf-8")) if ERGEBNIS.exists() else {}
    liste = orte_laden()
    orte = {o["id"]: o for o in liste}
    logger.info("Texte mit Floskeln: %d", len(liste))
    if not args.nur_ausgabe:
        import anthropic
        client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        offen = [o for o in liste if ergebnisse.get(o["id"], {}).get("alt") != o["beschreibung"] or not ergebnisse[o["id"]].get("neu")]
        if args.max:
            offen = offen[: args.max]

        def arbeit(o: dict) -> tuple[str, dict]:
            try:
                return o["id"], bearbeiten(client, o["beschreibung"])
            except Exception as fehler:  # noqa: BLE001 – je Ort protokollieren, Lauf geht weiter
                logger.warning("%s: %s", o["name"], type(fehler).__name__)
                return o["id"], {"alt": o["beschreibung"], "neu": None, "fehler": type(fehler).__name__}

        with ThreadPoolExecutor(max_workers=args.parallel) as pool:
            for n, f in enumerate(as_completed([pool.submit(arbeit, o) for o in offen]), start=1):
                i, e = f.result()
                ergebnisse[i] = e
                if n % 20 == 0 or n == len(offen):
                    ERGEBNIS.write_text(json.dumps(ergebnisse, ensure_ascii=False, indent=1), encoding="utf-8")
                    logger.info("%d/%d bearbeitet", n, len(offen))
        ein = sum((e.get("verbrauch") or {}).get("ein", 0) for e in ergebnisse.values())
        aus = sum((e.get("verbrauch") or {}).get("aus", 0) for e in ergebnisse.values())
        logger.info("Token gesamt: %d ein, %d aus (≈ %.2f $)", ein, aus, ein / 1e6 * 4 + aus / 1e6 * 20)
    sql_pfad, md_pfad, anzahl = ausgabe(ergebnisse, orte, date.today().isoformat())
    logger.info("Fertig: %d Texte → %s, Übersicht %s", anzahl, sql_pfad, md_pfad)
    return 0


if __name__ == "__main__":
    sys.exit(main())
