"""
bilder_nachwahl.py – DiesDasDüsseldorf
Lokale Auswahlseite für einzelne Orte: Titelbild und/oder zweites Bild (Essen & Getränke) neu wählen
(Wunsch des Auftraggebers 09.12.2026, z. B. für frisch freigeschaltete Kneipen).

Kandidaten je Ort:
- die 10 Fotos, die Google heute liefert (Places API, Vorschau über /bild, Adresse nur im Speicher),
- Bilder von der Startseite der Website des Betriebs (robots.txt beachtet, 1 s Pause, ab 600 px Breite),
- ein Feld für eine eigene Bildadresse von der Website des Betriebs. Google-Adressen (googleusercontent usw.) werden
  abgelehnt: Bilder aus Google Maps dürfen wir nur über die Places API und mit Urheber zeigen.

Speichern (ein Knopf für alle) schreibt sofort in die Datenbank – Titel wie restaurant_bilder_auswahl.py:
- Titel Google → extras.google_foto, bild_url leer, bild_attribution = Fotograf
- Titel Website → bild_url = Bildadresse (Website holt sie über den eigenen Bild-Proxy), bild_attribution = Domain,
  extras.bild_link = Seite
- jeweils foto_manuell, foto_version + 1, bild_fokus zurückgesetzt
- Zweites Bild → extras.bild_zweit = {art: google|eigen, …}
Vorher/Nachher in data/google_fotos/protokoll.jsonl. Gespeicherte Einträge verschwinden von der Seite.

Nutzung (im Repo-Stamm):
  python -X utf8 -m scraper.orte.bilder_nachwahl --env C:/Claude_DDD/.env \
      --titel otto-s-skybar-loerick zum-goldenen-fass-flingern \
      --zweit otto-s-skybar-loerick zum-goldenen-fass-flingern im-dom-neuss      → http://127.0.0.1:3652
"""
from __future__ import annotations

import argparse
import html
import io
import json
import logging
import re
import sys
import threading
import time
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
from dotenv import dotenv_values
from PIL import Image

from scraper.orte.foto_abdruck import AbdruckFehler, eintrag_laden, place_id_von
from scraper.orte.google_fotos_auswahl import HUB, art_label, info
from scraper.orte.google_fotos_pruefen import ORDNER, PAUSE, fotos_heute, protokoll

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
STATUS = ORDNER / "nachwahl_status.json"
GOOGLE_HOST = re.compile(r"(^|\.)(googleusercontent\.com|google\.[a-z.]+|gstatic\.com|ggpht\.com)$", re.I)
ROLLE_LABEL = {"titel": "Titelbild (Ambiente)", "zweit": "Essen & Getränke"}

ZUSTAND: dict = {"karten": [], "uri": {}, "erledigt": {}}
SPERRE = threading.Lock()
ENV: dict = {}


def sb_headers() -> dict:
    return {"apikey": ENV["sb_key"], "Authorization": f"Bearer {ENV['sb_key']}"}


def ort_lesen(c: httpx.Client, slug: str) -> dict | None:
    try:
        r = c.get(f"{ENV['sb_url']}/rest/v1/orte",
                  params={"select": "id,slug,name,typ,webseite,google_place_id,bild_url,extras", "slug": f"eq.{slug}"},
                  headers=sb_headers())
        r.raise_for_status()
        return (r.json() or [None])[0]
    except httpx.HTTPError as e:
        logger.warning("Ort %s nicht gelesen: %s", slug, e)
        return None


def website_bilder(c: httpx.Client, webseite: str | None) -> list[dict]:
    """Bilder der Startseite (nur wenn robots.txt es erlaubt), ab 600 px Breite, höchstens 20 geprüft."""
    if not webseite:
        return []
    try:
        start = c.get(webseite, headers={"User-Agent": UA}, follow_redirects=True)
        start.raise_for_status()
    except httpx.HTTPError as e:
        logger.warning("Website %s nicht geladen: %s", webseite, e)
        return []
    basis = str(start.url)
    robots = RobotFileParser()
    try:
        robots.parse(c.get(urljoin(basis, "/robots.txt"), headers={"User-Agent": UA}).text.splitlines())
    except httpx.HTTPError:
        robots.parse([])
    funde: list[str] = []
    for m in re.findall(r'(?:src|data-src|data-lazy-src|href|content)="([^"]+\.(?:jpe?g|png|webp)(?:\?[^"]*)?)"', start.text, re.I):
        funde.append(urljoin(basis, html.unescape(m)))
    for m in re.findall(r'url\(([^)]+\.(?:jpe?g|png|webp))\)', start.text, re.I):
        funde.append(urljoin(basis, m.strip("'\"")))
    ergebnis, gesehen = [], set()
    for url in funde:
        if url in gesehen or len(gesehen) >= 20 or not url.startswith("https://") or not robots.can_fetch(UA, url):
            continue
        gesehen.add(url)
        try:
            b = c.get(url, headers={"User-Agent": UA}, follow_redirects=True)
            b.raise_for_status()
            breite, hoehe = Image.open(io.BytesIO(b.content)).size
        except (httpx.HTTPError, OSError) as e:
            logger.info("Bild %s übersprungen: %s", url, e)
            continue
        finally:
            time.sleep(1)
        if breite >= 600:
            ergebnis.append({"url": url, "breite": breite, "hoehe": hoehe, "seite": basis, "host": urlparse(basis).hostname})
    return ergebnis


def laden(titel: list[str], zweit: list[str]) -> None:
    ZUSTAND["erledigt"] = json.loads(STATUS.read_text(encoding="utf-8")) if STATUS.exists() else {}
    cache: dict[str, tuple] = {}
    with httpx.Client(timeout=30) as c:
        for rolle, slugs in (("titel", titel), ("zweit", zweit)):
            for slug in slugs:
                if slug not in cache:
                    o = ort_lesen(c, slug)
                    if not o:
                        continue
                    pid = place_id_von(o)       # Spalte, sonst extras.spielplatz.google.place_id (K6)
                    g = fotos_heute(c, ENV["g_key"], pid) if pid else []
                    time.sleep(PAUSE)
                    cache[slug] = (o, [info(f) for f in (g or [])], website_bilder(c, o.get("webseite")))
                o, g, w = cache[slug]
                ZUSTAND["karten"].append({"key": f"{slug}|{rolle}", "slug": slug, "rolle": rolle, "ort": o,
                                          "google": g, "web": w})
    logger.info("%d Auswahlkarten geladen", len(ZUSTAND["karten"]))


def foto_adresse(name: str) -> str | None:
    if name in ZUSTAND["uri"]:
        return ZUSTAND["uri"][name]
    try:
        r = httpx.get(f"https://places.googleapis.com/v1/{name}/media",
                      params={"maxWidthPx": 480, "skipHttpRedirect": "true"}, headers={"X-Goog-Api-Key": ENV["g_key"]}, timeout=20)
        r.raise_for_status()
        ZUSTAND["uri"][name] = r.json().get("photoUri")
    except (httpx.HTTPError, ValueError) as e:
        logger.warning("Vorschau nicht geladen: %s", e)
        return None
    return ZUSTAND["uri"][name]


def seite(meldung: str = "") -> str:
    esc = html.escape
    teile = []
    offen = [k for k in ZUSTAND["karten"] if k["key"] not in ZUSTAND["erledigt"]]
    for k in offen:
        o, feld = k["ort"], esc(k["key"])
        karten = []
        for i, f in enumerate(k["google"]):
            karten.append(f'<label class="k"><input type="radio" name="n__{feld}" value="g{i}">'
                          f'<img loading="lazy" src="/bild?slug={quote(k["slug"])}&n={i}" alt="">'
                          f'<span>Google Nr. {i + 1} · {f["breite"]}×{f["hoehe"]} · {esc(f["autor"] or "–")}</span></label>')
        for j, b in enumerate(k["web"]):
            karten.append(f'<label class="k web"><input type="radio" name="n__{feld}" value="w{j}">'
                          f'<img loading="lazy" src="{esc(b["url"])}" alt="" referrerpolicy="no-referrer">'
                          f'<span>Website {esc(b["host"] or "")} · {b["breite"]}×{b["hoehe"]}</span></label>')
        teile.append(f"""
<section>
  <h2>{esc(o['name'])} <small>{esc(art_label(o))} · <b>{ROLLE_LABEL[k['rolle']]}</b></small></h2>
  <p class="m"><a href="https://diesdas.events/guides/{HUB.get(o['typ'], '')}/{quote(k['slug'])}" target="_blank">Seite</a>
     · Website: {esc(o.get('webseite') or '–')} ·
     <button type="button" class="leer" onclick="this.closest('section').querySelectorAll('input').forEach(i=>{{i.checked=false;if(i.type=='url')i.value=''}});zaehlen()">Auswahl aufheben</button></p>
  <div class="g">{''.join(karten) or '<p>Keine Kandidaten gefunden.</p>'}</div>
  <p class="m">Oder eigene Bildadresse von der Website des Betriebs (keine Google-Adresse):
     <input type="url" name="u__{feld}" placeholder="https://…" size="70" oninput="zaehlen()"></p>
</section>""")
    knopf = '<button>Ausgewählte speichern (<span class="anz">0</span>)</button>'
    return f"""<!doctype html><html lang="de"><meta charset="utf-8"><title>Bilder nachwählen</title><style>
body{{font:15px system-ui;margin:0 auto;max-width:1300px;padding:16px;background:#f6f4ef}}
section{{background:#fff;border-radius:10px;padding:12px 16px;margin:14px 0}}
section:has(input:checked){{outline:3px solid #1d7a3a55}}
h2{{margin:4px 0;font-size:18px}} small{{font-weight:400;color:#666;font-size:13px}} .m{{color:#444;margin:6px 0}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:8px}}
.k{{display:block;border:2px solid #ddd;border-radius:8px;padding:6px;cursor:pointer;font-size:12px}} .k.web{{border-style:dashed}}
.k img{{width:100%;height:170px;object-fit:cover;border-radius:5px;background:#eee;display:block;margin:4px 0}}
.k:has(input:checked){{border-color:#d4462a;background:#fff3ef}}
button{{font:inherit;padding:6px 16px;background:#d4462a;color:#fff;border:0;border-radius:6px;cursor:pointer}}
button.leer{{background:#eee;color:#333;padding:4px 10px;font-size:13px}}
.top{{position:sticky;top:0;background:#f6f4ef;padding:8px 0;z-index:2;display:flex;gap:16px;align-items:center}}
.meldung{{color:#1d7a3a;font-weight:600}}
</style><form method="post" action="/speichern" onchange="zaehlen()">
<div class="top"><b>Bilder nachwählen</b> <span>{len(offen)} offen · {len(ZUSTAND['erledigt'])} gespeichert</span>
{knopf}<span class="meldung">{esc(meldung)}</span></div>
{''.join(teile) or '<p>Alles erledigt.</p>'}
<p>{knopf}</p></form>
<script>function zaehlen(){{const n=[...document.querySelectorAll('section')].filter(s=>s.querySelector('input[type=radio]:checked')||[...s.querySelectorAll('input[type=url]')].some(i=>i.value.trim())).length;
document.querySelectorAll('.anz').forEach(s=>s.textContent=n)}};zaehlen();addEventListener('pageshow',zaehlen)</script></html>"""


def eigene_adresse(url: str, o: dict) -> dict | None:
    """Eigene Bildadresse prüfen: https, kein Google-Host, Bild lädt (ab 600 px)."""
    try:
        teile = urlparse(url)
        if teile.scheme != "https" or not teile.hostname or GOOGLE_HOST.search(teile.hostname):
            return None
        b = httpx.get(url, headers={"User-Agent": UA}, follow_redirects=True, timeout=30)
        b.raise_for_status()
        breite, hoehe = Image.open(io.BytesIO(b.content)).size
    except (httpx.HTTPError, OSError, ValueError) as e:
        logger.warning("Eigene Bildadresse nicht nutzbar: %s", e)
        return None
    seite_url = o.get("webseite") or f"https://{teile.hostname}/"
    return {"url": url, "breite": breite, "hoehe": hoehe, "seite": seite_url,
            "host": urlparse(seite_url).hostname or teile.hostname}


def speichern(c: httpx.Client, k: dict, wert: str | None, eigene: str | None) -> str | None:
    """Eine Auswahl schreiben. Rückgabe: Fehlertext oder None."""
    o = ort_lesen(c, k["slug"])
    if not o:
        return "Datenbank nicht erreichbar"
    ex = dict(o.get("extras") or {})
    neu: dict = {}
    if eigene:
        b = eigene_adresse(eigene, o)
        if not b:
            return "eigene Adresse ungültig (https, keine Google-Adresse, Bild ab 600 px)"
        quelle = ("web", b)
    elif wert and wert[0] in "gw" and wert[1:].isdigit():
        i = int(wert[1:])
        liste = k["google"] if wert[0] == "g" else k["web"]
        if i >= len(liste):
            return "Auswahl ungültig"
        quelle = ("google" if wert[0] == "g" else "web", liste[i])
    else:
        return "Auswahl ungültig"
    art, b = quelle
    link = b.get("seite") if (b.get("seite") or "").startswith("https://") else None
    eintrag = None
    if art == "google":
        try:
            eintrag = eintrag_laden(c, ENV["g_key"], b)     # mit Kennung, name_datum und Abdruck (Plan S2)
        except (AbdruckFehler, ValueError):
            return "Foto lädt gerade nicht, bitte ein anderes wählen"
    gesp_alt = (ex.get("google_foto") or {}).get("name") if k["rolle"] == "titel" else \
        ((ex.get("bild_zweit") or {}).get("google_foto") or {}).get("name")
    if k["rolle"] == "titel":
        ex.pop("bild_fokus", None)
        ex["foto_manuell"] = date.today().isoformat()
        ex["foto_version"] = int(ex.get("foto_version") or 0) + 1
        if art == "google":
            ex["google_foto"] = eintrag
            ex.pop("bild_link", None)
            neu.update(bild_url=None, bild_attribution=(b.get("autor") or "")[:200] or None)
        else:
            if link:
                ex["bild_link"] = link
            else:
                ex.pop("bild_link", None)
            neu.update(bild_url=b["url"], bild_attribution=b.get("host"))
    else:
        if art == "google":
            ex["bild_zweit"] = {"art": "google", "nachweis": (b.get("autor") or "")[:200], "google_foto": eintrag}
        else:
            ex["bild_zweit"] = {kk: v for kk, v in {"art": "eigen", "bild_url": b["url"], "nachweis": b.get("host"),
                                                    "link": link}.items() if v}
    neu["extras"] = ex
    # nur schreiben, wenn das Foto der Rolle noch das gelesene ist (parallele Admin-Wahl, Plan S2)
    pfad = "extras->google_foto->>name" if k["rolle"] == "titel" else "extras->bild_zweit->google_foto->>name"
    bedingung = {pfad: f"eq.{gesp_alt}" if gesp_alt else "is.null"}
    try:
        r = c.patch(f"{ENV['sb_url']}/rest/v1/orte", params={"id": f"eq.{o['id']}", "select": "id", **bedingung},
                    json=neu, headers={**sb_headers(), "Prefer": "return=representation"})
        r.raise_for_status()
    except httpx.HTTPError as e:
        return f"Schreiben fehlgeschlagen: {e}"
    if len(r.json() or []) != 1:
        return "Bild wurde inzwischen anderweitig geändert – bitte neu laden"
    protokoll({"aktion": f"nachwahl_{k['rolle']}", "id": o["id"], "slug": k["slug"], "rolle": k["rolle"],
               "alt": {"bild_url": o.get("bild_url"), "google_foto": (o.get("extras") or {}).get("google_foto"),
                       "bild_zweit": (o.get("extras") or {}).get("bild_zweit")},
               "neu": {x: v for x, v in neu.items() if x != "extras"} | {"quelle": art, "bild": b}})
    logger.info("Gespeichert: %s (%s) → %s", k["slug"], k["rolle"], art)
    return None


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
            k = next((x for x in ZUSTAND["karten"] if x["slug"] == q.get("slug")), None)
            try:
                f = k["google"][int(q.get("n", "-1"))] if k else None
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
        gespeichert, fehler = 0, []
        with SPERRE, httpx.Client(timeout=30) as c:
            for k in ZUSTAND["karten"]:
                if k["key"] in ZUSTAND["erledigt"]:
                    continue
                wert, eigene = q.get(f"n__{k['key']}"), (q.get(f"u__{k['key']}") or "").strip()
                if not wert and not eigene:
                    continue
                problem = speichern(c, k, wert, eigene or None)
                if problem:
                    fehler.append(f"{k['ort']['name']} ({ROLLE_LABEL[k['rolle']]}): {problem}")
                else:
                    gespeichert += 1
                    ZUSTAND["erledigt"][k["key"]] = eigene or wert
            ORDNER.mkdir(parents=True, exist_ok=True)
            STATUS.write_text(json.dumps(ZUSTAND["erledigt"], ensure_ascii=False, indent=1), encoding="utf-8")
        meldung = f"{gespeichert} gespeichert" + (" · " + " · ".join(fehler) if fehler else "")
        self.antwort(303, ort="/?meldung=" + quote(meldung))


def main() -> None:
    p = argparse.ArgumentParser(description="Titel- und Essensbilder einzelner Orte nachwählen (lokale Seite)")
    p.add_argument("--env", default=".env")
    p.add_argument("--titel", nargs="*", default=[], help="Slugs, deren Titelbild neu gewählt wird")
    p.add_argument("--zweit", nargs="*", default=[], help="Slugs, deren Essens-/Getränkebild gewählt wird")
    p.add_argument("--port", type=int, default=3652)
    a = p.parse_args()
    env = dotenv_values(a.env)
    ENV.update(sb_url=(env.get("SUPABASE_URL") or "").rstrip("/"), sb_key=env.get("SUPABASE_SERVICE_KEY") or "",
               g_key=env.get("GOOGLE_PLACES_API_KEY") or "")
    if not (ENV["sb_url"].startswith("https://") and len(ENV["sb_key"]) > 40 and len(ENV["g_key"]) > 30):
        sys.exit("Schlüssel fehlen in der .env (SUPABASE_URL, SUPABASE_SERVICE_KEY, GOOGLE_PLACES_API_KEY)")
    laden(a.titel, a.zweit)
    server = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    logger.info("Auswahlseite: http://127.0.0.1:%d", a.port)
    server.serve_forever()


if __name__ == "__main__":
    main()
