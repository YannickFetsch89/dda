"""
google_fotos_pruefen.py – DiesDasDüsseldorf
Probelauf (nur lesen, schreibt nichts in die Datenbank): Sind die gespeicherten Google-Foto-Namen noch gültig, und
lässt sich das gewählte Foto in der heutigen Fotoliste des Ortes wiederfinden? (Auftrag 08.12.2026)

Hintergrund: Google vergibt bei jeder Place-Details-Abfrage neue Foto-Namen; alte laufen nach einiger Zeit ab
(HTTP 400 INVALID_ARGUMENT bei /media). Die Route /ort-foto/<slug> liefert dann 404.

Je Ort mit extras.google_foto.name (Titelbild) bzw. extras.bild_zweit.google_foto.name (zweites Bild), ohne
Spielplätze und Spielstätten:
1. gespeicherten Namen bei /media prüfen (skipHttpRedirect, kleines Format),
2. nur bei ungültigem Namen: heutige Fotos holen (Place Details, FieldMask photos, je Ort höchstens einmal),
3. das gespeicherte Foto über Fotograf (autor_url, sonst autor) und Maße (breite × hoehe) wiederfinden,
4. einordnen: gueltig · eindeutig (Fotograf + Maße) · eindeutig_autor (Fotograf hat heute genau 1 Foto, Maße weichen
   ab oder fehlen) · mehrdeutig · nicht_gefunden · ohne_place_id · fehler.

Geprüft (mit Google-Abruf) werden nur Bilder, die die Website gerade nutzt: aktive Orte; Titelbild nur ohne eigenes
bild_url (sonst greift das eigene Bild). Die übrigen werden nur gezählt.

Ergebnis: data/google_fotos/probelauf_<datum>.json (gitignored, enthält die neuen Foto-Namen für einen späteren,
freigegebenen Schreiblauf) und eine Zusammenfassung auf der Konsole – ohne Foto-Namen.

Nutzung (im Repo-Stamm, Python 3.11, Schlüssel aus .env bzw. --env):
  python -X utf8 -m scraper.orte.google_fotos_pruefen --nur-zaehlen     → nur Supabase lesen, Abrufe zählen
  python -X utf8 -m scraper.orte.google_fotos_pruefen                   → Probelauf mit Google-Abrufen
"""
from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import httpx
from dotenv import dotenv_values

from scraper.orte.foto_abdruck import AbdruckFehler, abdruck_gueltig, eintrag_laden, place_id_von

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

AUSGESCHLOSSEN = {"spielplatz", "spielstaette"}
GUIDE = {
    "restaurant": "Restaurants & Cafés", "cafe": "Restaurants & Cafés", "imbiss": "Restaurants & Cafés",
    "kindercafe": "Restaurants & Cafés", "baeckerei": "Restaurants & Cafés",
    "kneipe": "Kneipen & Bars", "club": "Clubs", "weihnachtsmarkt": "Weihnachtsmärkte",
}
ORDNER = Path("data/google_fotos")
PAUSE = 0.3   # Sekunden zwischen Google-Abrufen


def guide_von(typ: str) -> str:
    return GUIDE.get(typ, f"Sonstige ({typ})")


def orte_laden(sb_url: str, sb_key: str) -> list[dict]:
    """Alle Orte mit Feldern für die Prüfung (seitenweise, nur lesen)."""
    h = {"apikey": sb_key, "Authorization": f"Bearer {sb_key}"}
    out, start = [], 0
    with httpx.Client(timeout=60) as c:
        while True:
            try:
                r = c.get(f"{sb_url}/rest/v1/orte",
                          params={"select": "id,slug,name,typ,aktiv,bild_url,google_place_id,extras", "order": "id"},
                          headers={**h, "Range": f"{start}-{start + 999}"})
                r.raise_for_status()
            except httpx.HTTPError as e:
                sys.exit(f"Supabase-Abfrage fehlgeschlagen: {e}")
            teil = r.json()
            out += teil
            if len(teil) < 1000:
                return out
            start += 1000


def bilder_sammeln(orte: list[dict]) -> tuple[list[dict], Counter]:
    """Liste der zu prüfenden Google-Bilder (Titel/zweit) und Zähler der nur gezählten."""
    pruefen, nur_gezaehlt = [], Counter()
    for o in orte:
        if o.get("typ") in AUSGESCHLOSSEN:
            continue
        ex = o.get("extras") or {}
        gf = ex.get("google_foto") or {}
        z = ex.get("bild_zweit") or {}
        zgf = (z.get("google_foto") or {}) if z.get("art") == "google" else {}
        for rolle, foto in (("titel", gf), ("zweit", zgf)):
            if not isinstance(foto, dict) or not foto.get("name"):
                continue
            grund = None
            if not o.get("aktiv"):
                grund = "inaktiv"
            elif rolle == "titel" and o.get("bild_url") and "key=" not in o["bild_url"]:
                grund = "eigenes Bild hat Vorrang"
            if grund:
                nur_gezaehlt[(guide_von(o["typ"]), rolle, grund)] += 1
                continue
            pruefen.append({"id": o["id"], "slug": o["slug"], "name": o["name"], "typ": o["typ"],
                            "guide": guide_von(o["typ"]), "rolle": rolle, "place_id": place_id_von(o),
                            "foto_manuell": bool(ex.get("foto_manuell")), "foto": foto})
    return pruefen, nur_gezaehlt


def name_gueltig(c: httpx.Client, key: str, name: str) -> tuple[bool | None, int | None]:
    """(gültig?, HTTP-Status) – None bei vorübergehendem Fehler."""
    try:
        r = c.get(f"https://places.googleapis.com/v1/{name}/media",
                  params={"maxWidthPx": 200, "skipHttpRedirect": "true"}, headers={"X-Goog-Api-Key": key})
    except httpx.HTTPError as e:
        logger.warning("Foto-Prüfung fehlgeschlagen: %s", e)
        return None, None
    if r.status_code == 200:
        return True, 200
    if r.status_code in (400, 403, 404, 410):
        return False, r.status_code
    return None, r.status_code


def fotos_heute(c: httpx.Client, key: str, place_id: str) -> list[dict] | None:
    """Heutige Fotoliste des Ortes (Place Details, nur Feld photos); None bei Fehler."""
    for versuch in range(3):
        try:
            r = c.get(f"https://places.googleapis.com/v1/places/{place_id}",
                      headers={"X-Goog-Api-Key": key, "X-Goog-FieldMask": "photos"})
            if r.status_code == 429:
                time.sleep(2 ** (versuch + 1))
                continue
            r.raise_for_status()
            return r.json().get("photos") or []
        except httpx.HTTPError as e:
            logger.warning("Place Details für %s fehlgeschlagen: %s", place_id, e)
            return None
    return None


def zuordnen(foto: dict, heute: list[dict]) -> tuple[str, dict | None, str]:
    """Gespeichertes Foto in der heutigen Liste wiederfinden → (Klasse, neues Foto-Info, Erläuterung)."""
    autor_url, autor = foto.get("autor_url"), foto.get("autor")
    b, h = foto.get("breite"), foto.get("hoehe")

    def info(f: dict) -> dict:
        a = (f.get("authorAttributions") or [{}])[0]
        return {"name": f.get("name"), "breite": f.get("widthPx"), "hoehe": f.get("heightPx"),
                "autor": a.get("displayName"), "autor_url": a.get("uri")}

    kand = [info(f) for f in heute]
    if autor_url:
        vom_autor = [k for k in kand if k["autor_url"] == autor_url]
    else:
        vom_autor = [k for k in kand if autor and k["autor"] == autor]
    if not vom_autor and autor_url and autor:   # URL-Form kann sich ändern → Rückfall auf Anzeigename
        vom_autor = [k for k in kand if k["autor"] == autor]
    if not vom_autor:
        return "nicht_gefunden", None, f"Fotograf nicht unter den {len(kand)} heutigen Fotos"
    gleich = [k for k in vom_autor if b and h and k["breite"] == b and k["hoehe"] == h]
    if len(gleich) == 1:
        return "eindeutig", gleich[0], "Fotograf und Maße gleich"
    if len(gleich) > 1:
        return "mehrdeutig", None, f"{len(gleich)} Fotos mit gleichem Fotografen und gleichen Maßen"
    if len(vom_autor) == 1:
        k = vom_autor[0]
        return "eindeutig_autor", k, (f"Fotograf hat genau 1 Foto, Maße {k['breite']}×{k['hoehe']} statt {b}×{h}"
                                      if b and h else "Fotograf hat genau 1 Foto, Maße nicht gespeichert")
    return "mehrdeutig", None, f"Fotograf hat {len(vom_autor)} Fotos, keins mit {b}×{h}"


def foto_schreiben(c: httpx.Client, sb_url: str, sb_key: str, ort_id: str, rolle: str, alt_name: str, neu: dict,
                   extras: dict, manuell: bool = False) -> bool:
    """Neues Google-Foto in extras eintragen – nur wenn der gespeicherte Name noch der alte ist (sonst hat inzwischen
    jemand anders gewählt). Übrige extras bleiben unverändert. True = geschrieben.

    `neu` ist ein fertiger Eintrag aus foto_abdruck.google_foto_eintrag/eintrag_laden (mit Abdruck, Plan
    Fingerabdruck S2); er ersetzt den alten Eintrag ganz (keine alte Kennung bleibt neben einem anderen Foto stehen).
    """
    if not abdruck_gueltig((neu or {}).get("abdruck")):
        raise ValueError("Google-Foto ohne gültigen Abdruck – über foto_abdruck.eintrag_laden bauen")
    extras = json.loads(json.dumps(extras))
    foto = json.loads(json.dumps(neu))
    if rolle == "titel":
        extras["google_foto"] = foto
        if manuell:
            extras["foto_manuell"] = True
            extras["foto_version"] = max(1, int(extras.get("foto_version") or 0) + 1)
        pfad = "extras->google_foto->>name"
    else:
        zweit = dict(extras.get("bild_zweit") or {})
        zweit["google_foto"] = foto
        zweit["nachweis"] = (foto.get("autor") or "")[:200]
        extras["bild_zweit"] = zweit
        pfad = "extras->bild_zweit->google_foto->>name"
    try:
        r = c.patch(f"{sb_url}/rest/v1/orte", params={"id": f"eq.{ort_id}", pfad: f"eq.{alt_name}", "select": "id"},
                    json={"extras": extras},
                    headers={"apikey": sb_key, "Authorization": f"Bearer {sb_key}", "Prefer": "return=representation"})
        r.raise_for_status()
        return len(r.json()) == 1
    except httpx.HTTPError as e:
        logger.warning("Schreiben für %s fehlgeschlagen: %s", ort_id, e)
        return False


def protokoll(eintrag: dict) -> None:
    """Vorher/Nachher je Schreibvorgang (lokal, gitignored)."""
    ORDNER.mkdir(parents=True, exist_ok=True)
    with (ORDNER / "protokoll.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps({"zeit": date.today().isoformat(), **eintrag}, ensure_ascii=False) + "\n")


def eindeutige_eintragen(datei: Path, sb_url: str, sb_key: str, g_key: str) -> None:
    """Schritt 1 (freigegeben 09.12.2026): eindeutige Treffer aus dem Probelauf eintragen. Je Ort frische Fotoliste
    holen (Namen von heute), erneut abgleichen und nur bei weiterhin eindeutigem Treffer schreiben."""
    daten = json.loads(datei.read_text(encoding="utf-8"))
    ziele = [e for e in daten["ergebnisse"] if e["klasse"] == "eindeutig"]
    orte = {o["id"]: o for o in orte_laden(sb_url, sb_key)}
    zaehler, details = Counter(), {}
    with httpx.Client(timeout=30) as c:
        for i, e in enumerate(ziele, 1):
            o = orte.get(e["id"])
            ex = (o or {}).get("extras") or {}
            gespeichert = ex.get("google_foto") if e["rolle"] == "titel" else (ex.get("bild_zweit") or {}).get("google_foto")
            if not o or not gespeichert or gespeichert.get("name") != e["foto_alt"]["name"]:
                zaehler["inzwischen geändert"] += 1
                continue
            pid = place_id_von(o)
            if pid not in details:
                details[pid] = fotos_heute(c, g_key, pid)
                time.sleep(PAUSE)
            heute = details[pid]
            if heute is None:
                zaehler["Place Details fehlgeschlagen"] += 1
                continue
            klasse, neu, _ = zuordnen(gespeichert, heute)
            if klasse != "eindeutig":
                zaehler[f"heute {klasse}"] += 1
                continue
            roh = next((f for f in heute if f.get("name") == neu["name"]), None)
            try:
                neu = eintrag_laden(c, g_key, roh)
            except (AbdruckFehler, ValueError):
                zaehler["Foto lädt nicht"] += 1
                continue
            if foto_schreiben(c, sb_url, sb_key, e["id"], e["rolle"], gespeichert["name"], neu, ex):
                zaehler["geschrieben"] += 1
                protokoll({"aktion": "eindeutig", "id": e["id"], "slug": e["slug"], "rolle": e["rolle"],
                           "alt": gespeichert, "neu": neu})
            else:
                zaehler["nicht geschrieben"] += 1
            if i % 50 == 0:
                logger.info("%d/%d (%s)", i, len(ziele), dict(zaehler))
    print(f"Eindeutige Treffer: {len(ziele)} · {dict(zaehler)} · Place-Details-Abrufe: {len(details)}")


def main() -> None:
    p = argparse.ArgumentParser(description="Google-Foto-Namen prüfen (Probelauf, nur lesen)")
    p.add_argument("--nur-zaehlen", action="store_true", help="nur Supabase lesen und Abrufe zählen, kein Google-Abruf")
    p.add_argument("--eindeutige-eintragen", metavar="JSON",
                   help="SCHREIBT: eindeutige Treffer aus dieser Probelauf-Datei eintragen (nur nach Freigabe)")
    p.add_argument("--env", default=".env", help="Pfad zur .env mit SUPABASE_URL, SUPABASE_SERVICE_KEY, GOOGLE_PLACES_API_KEY")
    p.add_argument("--grenze", type=int, default=0, help="höchstens so viele Bilder prüfen (0 = alle)")
    a = p.parse_args()

    env = dotenv_values(a.env)
    sb_url, sb_key, g_key = (env.get("SUPABASE_URL") or "").rstrip("/"), env.get("SUPABASE_SERVICE_KEY") or "", env.get("GOOGLE_PLACES_API_KEY") or ""
    if not (sb_url.startswith("https://") and len(sb_key) > 40):
        sys.exit("SUPABASE_URL/SUPABASE_SERVICE_KEY fehlen in der .env")
    if a.eindeutige_eintragen:
        if len(g_key) < 30:
            sys.exit("GOOGLE_PLACES_API_KEY fehlt in der .env")
        eindeutige_eintragen(Path(a.eindeutige_eintragen), sb_url, sb_key, g_key)
        return

    orte = orte_laden(sb_url, sb_key)
    pruefen, nur_gezaehlt = bilder_sammeln(orte)
    if a.grenze:
        pruefen = pruefen[:a.grenze]
    je = Counter((x["guide"], x["rolle"]) for x in pruefen)
    orte_mit_pid = {x["place_id"] for x in pruefen if x["place_id"]}
    print(f"\nOrte gesamt: {len(orte)} · zu prüfende Google-Bilder: {len(pruefen)} "
          f"(Orte mit Place-ID: {len(orte_mit_pid)})")
    for (g, r), n in sorted(je.items()):
        print(f"  {g:28} {r:6} {n}")
    print("Nur gezählt (kein Abruf):")
    for (g, r, grund), n in sorted(nur_gezaehlt.items()):
        print(f"  {g:28} {r:6} {grund:26} {n}")
    print(f"Abrufe höchstens: {len(pruefen)} × /media + {len(orte_mit_pid)} × Place Details (nur für ungültige)")
    if a.nur_zaehlen:
        return
    if len(g_key) < 30:
        sys.exit("GOOGLE_PLACES_API_KEY fehlt in der .env")

    details_cache: dict[str, list[dict] | None] = {}
    abrufe = Counter()
    ergebnisse = []
    with httpx.Client(timeout=30) as c:
        for i, x in enumerate(pruefen, 1):
            ok, status = name_gueltig(c, g_key, x["foto"]["name"])
            abrufe["media"] += 1
            time.sleep(PAUSE)
            e = {k: x[k] for k in ("id", "slug", "name", "typ", "guide", "rolle", "foto_manuell")}
            e["status_alt"] = status
            e["foto_alt"] = {k: x["foto"].get(k) for k in ("name", "breite", "hoehe", "autor", "autor_url")}
            if ok:
                e["klasse"], e["neu"], e["erlaeuterung"] = "gueltig", None, "gespeicherter Name gilt noch"
            elif ok is None:
                e["klasse"], e["neu"], e["erlaeuterung"] = "fehler", None, f"Prüfung nicht möglich (HTTP {status})"
            elif not x["place_id"]:
                e["klasse"], e["neu"], e["erlaeuterung"] = "ohne_place_id", None, "keine google_place_id"
            else:
                if x["place_id"] not in details_cache:
                    details_cache[x["place_id"]] = fotos_heute(c, g_key, x["place_id"])
                    abrufe["details"] += 1
                    time.sleep(PAUSE)
                heute = details_cache[x["place_id"]]
                if heute is None:
                    e["klasse"], e["neu"], e["erlaeuterung"] = "fehler", None, "Place Details fehlgeschlagen"
                else:
                    e["klasse"], e["neu"], e["erlaeuterung"] = zuordnen(x["foto"], heute)
                    e["anzahl_heute"] = len(heute)
            ergebnisse.append(e)
            if i % 50 == 0:
                logger.info("%d/%d geprüft (%s)", i, len(pruefen), dict(Counter(r["klasse"] for r in ergebnisse)))

    ORDNER.mkdir(parents=True, exist_ok=True)
    datei = ORDNER / f"probelauf_{date.today().isoformat()}.json"
    datei.write_text(json.dumps({"abrufe": abrufe, "nur_gezaehlt": {" | ".join(k): v for k, v in nur_gezaehlt.items()},
                                 "ergebnisse": ergebnisse}, ensure_ascii=False, indent=1), encoding="utf-8")

    tab = defaultdict(Counter)
    for r in ergebnisse:
        tab[(r["guide"], r["rolle"])][r["klasse"]] += 1
    klassen = ["gueltig", "eindeutig", "eindeutig_autor", "mehrdeutig", "nicht_gefunden", "ohne_place_id", "fehler"]
    print(f"\nAbrufe: {abrufe['media']} × /media, {abrufe['details']} × Place Details · Ergebnis: {datei}")
    print(f"{'Guide':28} {'Rolle':6} " + " ".join(f"{k:>15}" for k in klassen))
    for (g, r), cnt in sorted(tab.items()):
        print(f"{g:28} {r:6} " + " ".join(f"{cnt.get(k, 0):>15}" for k in klassen))
    gesamt = Counter(r["klasse"] for r in ergebnisse)
    print(f"{'Summe':35} " + " ".join(f"{gesamt.get(k, 0):>15}" for k in klassen))
    for k in ("mehrdeutig", "nicht_gefunden", "eindeutig_autor", "fehler", "ohne_place_id"):
        bsp = [r for r in ergebnisse if r["klasse"] == k][:8]
        if bsp:
            print(f"\nBeispiele {k}:")
            for r in bsp:
                print(f"  {r['guide']} · {r['rolle']} · {r['name']} ({r['slug']}) – {r['erlaeuterung']}")


if __name__ == "__main__":
    main()
