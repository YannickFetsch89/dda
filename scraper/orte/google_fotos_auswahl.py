"""
google_fotos_auswahl.py – DiesDasDüsseldorf
Lokale Auswahlseite für Titelbilder, deren Google-Foto-Name abgelaufen ist und sich nicht eindeutig wiederfinden ließ
(Probelauf 08.12.2026, docs/google-fotos-probelauf-2026-12-08.md; Wunsch des Auftraggebers 09.12.2026):

- **mehrdeutig:** Es werden die infrage kommenden Fotos gezeigt (derselbe Fotograf, gleiche Maße zuerst). „Weitere Fotos
  zeigen“ lädt die übrigen der heutigen Liste nach.
- **nicht gefunden:** Es werden die ersten 10 Fotos gezeigt, die Google heute liefert.

Die Vorschaubilder lädt die Seite erst beim Anzeigen über /bild (je Foto ein /media-Abruf, Adresse nur im Speicher,
nichts auf der Platte). Je Ort ein Foto anklicken; „Ausgewählte speichern“ schreibt alle gewählten Orte auf einmal sofort in die Datenbank (live nach dem Website-Cache, etwa 10 Minuten):
extras.google_foto = gewähltes Foto (Name, Maße, Fotograf), foto_manuell = true, foto_version + 1. Geschrieben wird nur,
wenn der gespeicherte Name noch der alte ist. Vorher/Nachher in data/google_fotos/protokoll.jsonl.

Nutzung (im Repo-Stamm):
  python -X utf8 -m scraper.orte.google_fotos_auswahl --env C:/Claude_DDD/.env   → http://127.0.0.1:3651
"""
from __future__ import annotations

import argparse
import html
import json
import logging
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import httpx
from dotenv import dotenv_values

from scraper.orte.foto_abdruck import AbdruckFehler, eintrag_laden, place_id_von
from scraper.orte.foto_kennung import foto_kennung
from scraper.orte.google_fotos_pruefen import ORDNER, PAUSE, foto_schreiben, fotos_heute, orte_laden, protokoll

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

HUB = {"restaurant": "restaurants-cafes", "cafe": "restaurants-cafes", "imbiss": "restaurants-cafes",
       "kindercafe": "restaurants-cafes", "baeckerei": "restaurants-cafes", "kneipe": "kneipen-bars", "club": "clubs"}
STATUS = ORDNER / "auswahl_status.json"

ZUSTAND: dict = {"orte": [], "uri": {}, "erledigt": {}}
SPERRE = threading.Lock()
ENV: dict = {}


def info(f: dict) -> dict:
    a = (f.get("authorAttributions") or [{}])[0]
    return {"name": f.get("name"), "kennung": foto_kennung(f), "breite": f.get("widthPx"), "hoehe": f.get("heightPx"),
            "autor": a.get("displayName"), "autor_url": a.get("uri")}


def kandidaten(gespeichert: dict, heute: list[dict]) -> list[int]:
    """Indizes der infrage kommenden Fotos: gleicher Fotograf, gleiche Maße zuerst."""
    fotos = [info(f) for f in heute]
    url, autor = gespeichert.get("autor_url"), gespeichert.get("autor")
    vom = [i for i, k in enumerate(fotos) if (url and k["autor_url"] == url) or (autor and k["autor"] == autor)]
    b, h = gespeichert.get("breite"), gespeichert.get("hoehe")
    return sorted(vom, key=lambda i: not (fotos[i]["breite"] == b and fotos[i]["hoehe"] == h))


def laden(probelauf: Path, zusatz: list[str] | None = None) -> None:
    """Betroffene Orte, heutige Fotolisten und Sichtbarkeit auf der Website laden."""
    daten = json.loads(probelauf.read_text(encoding="utf-8"))
    ziele = [e for e in daten["ergebnisse"] if e["klasse"] in ("mehrdeutig", "nicht_gefunden") and e["rolle"] == "titel"]
    alle = {o["id"]: o for o in orte_laden(ENV["sb_url"], ENV["sb_key"])}
    # --zusatz: Orte, deren Foto-Name zwar gilt, deren Bildadresse aber nicht mehr lädt (z. B. 403 bei lh3, 09.12.2026)
    nach_slug = {o["slug"]: o for o in alle.values()}
    ziele += [{"id": nach_slug[s]["id"], "klasse": "bild_defekt"} for s in (zusatz or []) if s in nach_slug]
    erledigt = json.loads(STATUS.read_text(encoding="utf-8")) if STATUS.exists() else {}
    with httpx.Client(timeout=30, follow_redirects=False) as c:
        for e in ziele:
            o = alle.get(e["id"])
            if not o:
                continue
            ex = o.get("extras") or {}
            gesp = ex.get("google_foto") or {}
            heute = (fotos_heute(c, ENV["g_key"], place_id_von(o)) or []) if place_id_von(o) else []
            time.sleep(PAUSE)
            sichtbar = None
            if HUB.get(o["typ"]):
                try:
                    sichtbar = c.get(f"https://diesdas.events/guides/{HUB[o['typ']]}/{quote(o['slug'])}").status_code == 200
                except httpx.HTTPError:
                    pass
            ZUSTAND["orte"].append({
                "id": o["id"], "slug": o["slug"], "name": o["name"], "typ": o["typ"], "klasse": e["klasse"],
                "place_id": place_id_von(o), "gespeichert": gesp, "heute": [info(f) for f in heute],
                "kandidaten": kandidaten(gesp, heute) if e["klasse"] in ("mehrdeutig", "bild_defekt") else list(range(min(10, len(heute)))),
                "sichtbar": sichtbar, "extras": ex})
    ZUSTAND["erledigt"] = erledigt
    ZUSTAND["orte"].sort(key=lambda x: (x["sichtbar"] is not True, x["klasse"] != "mehrdeutig", x["name"].lower()))
    logger.info("%d Orte geladen (%d sichtbar)", len(ZUSTAND["orte"]), sum(1 for x in ZUSTAND["orte"] if x["sichtbar"]))


def foto_adresse(name: str) -> str | None:
    """Vorschau-Adresse bei Google holen (nur im Speicher)."""
    if name in ZUSTAND["uri"]:
        return ZUSTAND["uri"][name]
    try:
        r = httpx.get(f"https://places.googleapis.com/v1/{name}/media",
                      params={"maxWidthPx": 480, "skipHttpRedirect": "true"}, headers={"X-Goog-Api-Key": ENV["g_key"]},
                      timeout=20)
        r.raise_for_status()
        uri = r.json().get("photoUri")
    except (httpx.HTTPError, ValueError) as e:
        logger.warning("Vorschau nicht geladen: %s", e)
        return None
    ZUSTAND["uri"][name] = uri
    return uri


ART_LABEL = {"restaurant": "Restaurant", "cafe": "Café", "imbiss": "Imbiss", "kindercafe": "Kindercafé",
             "baeckerei": "Bäckerei", "club": "Club", "weihnachtsmarkt": "Weihnachtsmarkt"}
KLASSE_LABEL = {"mehrdeutig": "mehrdeutig", "nicht_gefunden": "nicht gefunden", "bild_defekt": "Bild lädt nicht mehr"}
UNTERART_LABEL = {"bar": "Bar", "brauhaus": "Brauhaus"}


def art_label(x: dict) -> str:
    """Art wie auf der Website (Kneipen & Bars: Unterart aus extras.unterart, wie web/lib/kneipen.ts)."""
    if x["typ"] == "kneipe":
        return UNTERART_LABEL.get((x.get("extras") or {}).get("unterart"), "Kneipe")
    return ART_LABEL.get(x["typ"], x["typ"])


def seite(meldung: str = "") -> str:
    """Alle offenen Orte in einem Formular: je Ort ein Foto anklicken, unten/oben einmal speichern.
    Gespeicherte Orte erscheinen nicht mehr."""
    esc = html.escape
    teile = []
    offen = [x for x in ZUSTAND["orte"] if x["slug"] not in ZUSTAND["erledigt"]]
    for x in offen:
        g = x["gespeichert"]
        sicht = {True: '<span class="ok">auf der Website sichtbar</span>',
                 False: '<span class="aus">nicht sichtbar (Score/Wertung)</span>'}.get(x["sichtbar"], "Sichtbarkeit unbekannt")
        reihenfolge = x["kandidaten"] + [i for i in range(len(x["heute"])) if i not in x["kandidaten"]]
        karten, weitere = [], []
        for i in reihenfolge:
            f = x["heute"][i]
            gleich = f["breite"] == g.get("breite") and f["hoehe"] == g.get("hoehe")
            gleicher_autor = (g.get("autor_url") and f["autor_url"] == g.get("autor_url")) or f["autor"] == g.get("autor")
            hinweis = " · <b>gleicher Fotograf</b>" if gleicher_autor else ""
            hinweis += " · <b>gleiche Maße</b>" if gleich and gleicher_autor else ""
            karte = (f'<label class="k"><input type="radio" name="n__{esc(x["slug"])}" value="{i}">'
                     f'<img loading="lazy" src="/bild?slug={quote(x["slug"])}&n={i}" alt="">'
                     f'<span>Nr. {i + 1} · {f["breite"]}×{f["hoehe"]} · {esc(f["autor"] or "–")}{hinweis}</span></label>')
            (karten if i in x["kandidaten"] else weitere).append(karte)
        mehr = (f'<button type="button" class="mehr" onclick="this.nextElementSibling.hidden=false;this.remove()">'
                f'Weitere {len(weitere)} Fotos zeigen</button><div class="g" hidden>{"".join(weitere)}</div>') if weitere else ""
        maps = f'https://www.google.com/maps/place/?q=place_id:{quote(x["place_id"] or "")}'
        teile.append(f"""
<section id="{esc(x['slug'])}">
  <h2>{esc(x['name'])} <small>{esc(art_label(x))} · {KLASSE_LABEL.get(x['klasse'], x['klasse'])} · {sicht}</small></h2>
  <p class="m">Bisher: {esc(g.get('autor') or '–')}, {g.get('breite')}×{g.get('hoehe')} ·
     <a href="https://diesdas.events/guides/{HUB.get(x['typ'], '')}/{quote(x['slug'])}" target="_blank">Seite</a> ·
     <a href="{esc(maps)}" target="_blank" rel="noreferrer">Google Maps</a> ·
     <button type="button" class="leer" onclick="this.closest('section').querySelectorAll('input').forEach(i=>i.checked=false);zaehlen()">Auswahl aufheben</button></p>
  <div class="g">{''.join(karten) or '<p>Google liefert heute keine Fotos.</p>'}</div>{mehr}
</section>""")
    knopf = '<button>Ausgewählte speichern (<span class="anz">0</span>)</button>'
    return f"""<!doctype html><html lang="de"><meta charset="utf-8"><title>Google-Fotos neu wählen</title><style>
body{{font:15px system-ui;margin:0 auto;max-width:1300px;padding:16px;background:#f6f4ef}}
section{{background:#fff;border-radius:10px;padding:12px 16px;margin:14px 0}} section:has(input:checked){{outline:3px solid #1d7a3a55}}
h2{{margin:4px 0;font-size:18px}} small{{font-weight:400;color:#666;font-size:13px}} .m{{color:#444;margin:4px 0 8px}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:8px}}
.k{{display:block;border:2px solid #ddd;border-radius:8px;padding:6px;cursor:pointer;font-size:12px}}
.k img{{width:100%;height:170px;object-fit:cover;border-radius:5px;background:#eee;display:block;margin:4px 0}}
.k:has(input:checked){{border-color:#d4462a;background:#fff3ef}} .ok{{color:#1d7a3a}} .aus{{color:#a33}}
button{{font:inherit;padding:6px 16px;background:#d4462a;color:#fff;border:0;border-radius:6px;cursor:pointer}}
button.mehr,button.leer{{background:#eee;color:#333;padding:4px 10px;font-size:13px;margin-top:8px}}
.top{{position:sticky;top:0;background:#f6f4ef;padding:8px 0;z-index:2;display:flex;gap:16px;align-items:center}}
.meldung{{color:#1d7a3a;font-weight:600}} [hidden]{{display:none!important}}
</style><form method="post" action="/speichern" onchange="zaehlen()">
<div class="top"><b>Google-Fotos neu wählen</b> <span>{len(offen)} offen · {len(ZUSTAND['erledigt'])} gespeichert</span>
{knopf}<span class="meldung">{esc(meldung)}</span></div>
{''.join(teile) or '<p>Alles erledigt.</p>'}
<p>{knopf}</p></form>
<script>function zaehlen(){{const n=document.querySelectorAll('input[type=radio]:checked').length;
document.querySelectorAll('.anz').forEach(s=>s.textContent=n)}};zaehlen();addEventListener('pageshow',zaehlen)</script></html>"""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # noqa: D102
        pass

    def antwort(self, code: int, text: str = "", typ: str = "text/html; charset=utf-8", ort: str | None = None):
        self.send_response(code)
        if ort:
            self.send_header("Location", ort)
        body = text.encode("utf-8")
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):  # noqa: N802
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == "/":
            return self.antwort(200, seite(q.get("meldung", "")))
        if u.path == "/bild":
            x = next((o for o in ZUSTAND["orte"] if o["slug"] == q.get("slug")), None)
            try:
                f = x["heute"][int(q.get("n", "-1"))] if x else None
            except (ValueError, IndexError):
                f = None
            uri = foto_adresse(f["name"]) if f else None
            return self.antwort(302, ort=uri) if uri else self.antwort(404, "kein Bild", "text/plain; charset=utf-8")
        self.antwort(404, "nicht gefunden", "text/plain; charset=utf-8")

    def do_POST(self):  # noqa: N802
        if self.path != "/speichern":
            return self.antwort(404, "nicht gefunden", "text/plain; charset=utf-8")
        laenge = int(self.headers.get("Content-Length") or 0)
        q = {k: v[0] for k, v in parse_qs(self.rfile.read(laenge).decode("utf-8")).items()}
        auswahl = {k[3:]: v for k, v in q.items() if k.startswith("n__")}
        if not auswahl:
            return self.antwort(303, ort="/?meldung=" + quote("Kein Foto ausgewählt"))
        ergebnis = {"gespeichert": 0, "fehler": []}
        with SPERRE, httpx.Client(timeout=30) as c:
            for slug, wert in auswahl.items():
                x = next((o for o in ZUSTAND["orte"] if o["slug"] == slug), None)
                if not x or slug in ZUSTAND["erledigt"]:
                    continue
                if ort_speichern(c, x, wert):
                    ergebnis["gespeichert"] += 1
                else:
                    ergebnis["fehler"].append(x["name"])
            ORDNER.mkdir(parents=True, exist_ok=True)
            STATUS.write_text(json.dumps(ZUSTAND["erledigt"], ensure_ascii=False, indent=1), encoding="utf-8")
        meldung = f"{ergebnis['gespeichert']} gespeichert"
        if ergebnis["fehler"]:
            meldung += " · nicht gespeichert: " + ", ".join(ergebnis["fehler"])
        self.antwort(303, ort="/?meldung=" + quote(meldung))


def ort_speichern(c: httpx.Client, x: dict, wert: str) -> bool:
    """Gewähltes Foto eines Ortes schreiben (frisch gelesen; nur wenn der Name noch der alte ist)."""
    try:
        n = int(wert)
        neu = x["heute"][n] if n >= 0 else None
    except (ValueError, IndexError):
        neu = None
    if not neu:
        return False
    try:
        r = c.get(f"{ENV['sb_url']}/rest/v1/orte", params={"id": f"eq.{x['id']}", "select": "extras"},
                  headers={"apikey": ENV["sb_key"], "Authorization": f"Bearer {ENV['sb_key']}"})
        r.raise_for_status()
        ex = r.json()[0]["extras"] or {}
    except (httpx.HTTPError, IndexError, KeyError) as e:
        logger.warning("Lesen fehlgeschlagen (%s): %s", x["slug"], e)
        return False
    alt = (ex.get("google_foto") or {}).get("name") or ""
    if alt != x["gespeichert"].get("name"):
        logger.warning("%s: Foto wurde inzwischen anderweitig geändert – nicht überschrieben", x["slug"])
        return False
    try:
        neu = eintrag_laden(c, ENV["g_key"], neu)
    except (AbdruckFehler, ValueError):
        logger.warning("%s: gewähltes Foto lädt gerade nicht – bitte ein anderes wählen", x["slug"])
        return False
    if not foto_schreiben(c, ENV["sb_url"], ENV["sb_key"], x["id"], "titel", alt, neu, ex, manuell=True):
        return False
    protokoll({"aktion": "neu_gewaehlt", "id": x["id"], "slug": x["slug"], "rolle": "titel",
               "alt": ex.get("google_foto"), "neu": neu})
    x["gespeichert"] = {**(x["gespeichert"] or {}), **neu}
    ZUSTAND["erledigt"][x["slug"]] = n
    logger.info("Gespeichert: %s → Foto Nr. %d", x["slug"], n + 1)
    return True


def main() -> None:
    p = argparse.ArgumentParser(description="Google-Fotos neu wählen (lokale Auswahlseite)")
    p.add_argument("--env", default=".env")
    p.add_argument("--probelauf", default="data/google_fotos/probelauf_2026-12-08.json")
    p.add_argument("--port", type=int, default=3651)
    p.add_argument("--zusatz", nargs="*", default=[], help="weitere Orte (Slugs), z. B. Bild lädt trotz gültigem Namen nicht")
    a = p.parse_args()
    env = dotenv_values(a.env)
    ENV.update(sb_url=(env.get("SUPABASE_URL") or "").rstrip("/"), sb_key=env.get("SUPABASE_SERVICE_KEY") or "",
               g_key=env.get("GOOGLE_PLACES_API_KEY") or "")
    if not (ENV["sb_url"].startswith("https://") and len(ENV["sb_key"]) > 40 and len(ENV["g_key"]) > 30):
        sys.exit("Schlüssel fehlen in der .env (SUPABASE_URL, SUPABASE_SERVICE_KEY, GOOGLE_PLACES_API_KEY)")
    laden(Path(a.probelauf), a.zusatz)
    server = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    logger.info("Auswahlseite: http://127.0.0.1:%d", a.port)
    server.serve_forever()


if __name__ == "__main__":
    main()
