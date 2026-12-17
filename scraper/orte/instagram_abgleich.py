"""
instagram_abgleich.py – DiesDasDüsseldorf
Abgleich von Instagram-Handles über die offizielle Meta-API „Business Discovery“
(Plan docs/plan-orte-instagram-2026-12-16.md, Abschnitt 3 und 4.2).

Schritt 0 des Plans (`--test`): liest die Rechte des vorhandenen Tokens aus und fragt ein paar bekannte Handles ab.
Schreibt nichts – weder in die Datenbank noch zu Meta. Instagram selbst wird nicht abgerufen, nur graph.facebook.com.

Umgebung (im GitHub-Job aus Secrets/Variablen, lokal aus secrets/meta.env):
  META_TOKEN   Systembenutzer-Token (wird nie ausgegeben, nur im Kopf „Authorization: Bearer …“)
  META_IG_ID   unser Instagram-Konto (@dies.das.duesseldorf) – Business Discovery fragt „über“ dieses Konto
  META_PAGE_ID optional, für den Rückfall über den Seiten-Token

Aufruf:
  python -X utf8 -m scraper.orte.instagram_abgleich --test [handle …]
  (oder Handles in INSTAGRAM_TEST_HANDLES, getrennt durch Leerzeichen/Komma; höchstens 10)
"""
import argparse
import os
import re
import sys
import time
from pathlib import Path

import httpx

WURZEL = Path(__file__).resolve().parents[2]
ENV_DATEI = WURZEL / "secrets" / "meta.env"

# Gleiche Version wie tools/meta_pruefen.py
GRAPH = "https://graph.facebook.com/v27.0"

# Rechte für Business Discovery laut Meta-Doku (Abruf 16.12.2026; Cursor-Prüfung Befund 1).
# ads_read braucht es zusätzlich, wenn die Rolle am Konto über den Business Manager kommt (unser Fall).
RECHTE_BUSINESS_DISCOVERY = ["instagram_basic", "pages_read_engagement", "instagram_manage_insights", "ads_read"]

# Gleiches Muster wie Social (web/lib/social/konfig.ts HANDLE, pipeline/social.py)
HANDLE = re.compile(r"^[A-Za-z0-9._]{1,30}$")

# Bekannte Handles aus der Stichprobe vom 16.12.2026 (Websites der Häuser) plus ein sicher nicht vorhandenes
TEST_HANDLES = [
    "tanzhausnrw", "duesseldorfer.schauspielhaus", "kommoedchen_duesseldorf", "apollovariete",
    "aquazooduesseldorf", "ddd_gibt_es_nicht_7319",
]

FELDER = "username,name,website,followers_count,media_count"

# Meta-Fehlercodes → Art (https://developers.facebook.com/docs/graph-api/guides/error-handling)
LIMIT_CODES = {4, 17, 32, 613, 80002}
RECHT_CODES = {3, 10, 200, 299}
TOKEN_CODES = {102, 190}
NICHT_GEFUNDEN_SUBCODES = {2207013}


def token_laden() -> dict:
    """META_* aus der Umgebung, sonst aus secrets/meta.env. Gibt nie Werte aus."""
    werte = {k: os.environ.get(k) for k in ("META_TOKEN", "META_IG_ID", "META_PAGE_ID")}
    if not werte["META_TOKEN"] and ENV_DATEI.exists():
        try:
            from dotenv import dotenv_values
            datei = dotenv_values(ENV_DATEI)
            werte = {k: werte[k] or datei.get(k) for k in werte}
        except Exception as fehler:
            print(f"Warnung: {ENV_DATEI.name} nicht lesbar ({type(fehler).__name__})")
    return {k: (v or "").strip() or None for k, v in werte.items()}


def handle_normal(roh: str | None) -> str | None:
    """Handle ohne @, kleingeschrieben; None, wenn es nicht dem Social-Muster entspricht."""
    h = (roh or "").strip().lstrip("@").lower()
    return h if HANDLE.match(h) else None


def fehler_art(fehler: dict | None) -> str | None:
    """Ordnet einen Meta-Fehler ein: nicht_gefunden, recht, advanced_access, limit, token oder sonstig."""
    if not fehler:
        return None
    code = fehler.get("code")
    sub = fehler.get("error_subcode")
    text = str(fehler.get("message") or "").lower()
    if sub in NICHT_GEFUNDEN_SUBCODES or "cannot be found" in text or "cannot find user" in text:
        return "nicht_gefunden"
    if code in TOKEN_CODES:
        return "token"
    if code in LIMIT_CODES:
        return "limit"
    if "advanced access" in text or "app review" in text:
        return "advanced_access"
    if code in RECHT_CODES or "permission" in text:
        return "recht"
    return "sonstig"


def fehlertext(fehler: dict | None) -> str:
    if not fehler:
        return ""
    return f"{fehler.get('message', '?')} (Code {fehler.get('code', '?')}, Untercode {fehler.get('error_subcode', '-')})"


class Meta:
    """Dünner Graph-API-Zugang; der Token steht nur im Kopf, nie in der URL (taucht so in Fehlern nicht auf)."""

    def __init__(self, token: str):
        self.client = httpx.Client(timeout=30, headers={"Authorization": f"Bearer {token}"})

    def get(self, pfad: str, **params) -> dict:
        try:
            antwort = self.client.get(f"{GRAPH}/{pfad}", params=params)
        except httpx.HTTPError as fehler:
            # Nur der Typ – str(fehler) enthielte die URL, bei debug_token samt Token
            return {"error": {"message": f"Verbindungsfehler {type(fehler).__name__}", "code": -1}}
        try:
            return antwort.json()
        except ValueError:
            return {"error": {"message": f"keine JSON-Antwort (HTTP {antwort.status_code})", "code": -1}}


def rechte_lesen(meta: Meta, token: str) -> tuple[bool, set[str], str]:
    """(gültig, Rechte, Typ) des Tokens über debug_token.

    Meta verlangt den zu prüfenden Token hier als Query-Parameter `input_token` (wie tools/meta_pruefen.py). Deshalb gibt
    Meta.get bei Verbindungsfehlern nur den Fehlertyp aus, nie str(fehler) – die URL mit dem Token erscheint so nicht in
    der Ausgabe (Cursor-Prüfung Schritt 0, Befund 1). httpx-Protokollierung bleibt aus.
    """
    info = meta.get("debug_token", input_token=token)
    if "error" in info:
        return False, set(), fehlertext(info["error"])
    daten = info.get("data", {})
    return bool(daten.get("is_valid")), set(daten.get("scopes", [])), str(daten.get("type", "?"))


def abfragen(meta: Meta, ig_id: str, handle: str) -> dict:
    """Business Discovery für ein Handle. Ergebnis: {ok, art, handle, name, website, follower, beitraege, fehler}."""
    antwort = meta.get(ig_id, fields=f"business_discovery.username({handle}){{{FELDER}}}")
    if "error" in antwort:
        return {"ok": False, "art": fehler_art(antwort["error"]), "handle": handle, "fehler": fehlertext(antwort["error"])}
    bd = antwort.get("business_discovery") or {}
    return {
        "ok": True, "art": None, "handle": str(bd.get("username") or handle).lower(),
        "name": bd.get("name"), "website": bd.get("website"),
        "follower": bd.get("followers_count"), "beitraege": bd.get("media_count"),
    }


def seiten_token(meta: Meta, page_id: str | None) -> str | None:
    """Seiten-Token als Rückfall (wie tools/meta_pruefen.py); wird nie ausgegeben."""
    if not page_id:
        return None
    seite = meta.get(page_id, fields="access_token")
    return seite.get("access_token") if "error" not in seite else None


def zusammenfassung(zeilen: list[str]) -> None:
    """Schreibt in die Job-Zusammenfassung von GitHub, wenn vorhanden (nur öffentliche Kontodaten)."""
    ziel = os.environ.get("GITHUB_STEP_SUMMARY")
    if not ziel:
        return
    try:
        with open(ziel, "a", encoding="utf-8") as f:
            f.write("\n".join(zeilen) + "\n")
    except OSError as fehler:
        print(f"Warnung: Job-Zusammenfassung nicht schreibbar ({type(fehler).__name__})")


def test(handles: list[str]) -> int:
    """Schritt 0: Rechte lesen, Business Discovery testen. Rückgabe: Exit-Code (0 = mindestens ein Konto gelesen)."""
    werte = token_laden()
    token, ig_id = werte["META_TOKEN"], werte["META_IG_ID"]
    bericht = ["## Instagram-Abgleich – Test (Schritt 0)", ""]
    if not token or not ig_id:
        print("✗ META_TOKEN oder META_IG_ID fehlt – Test nicht möglich.")
        zusammenfassung(bericht + ["✗ META_TOKEN oder META_IG_ID fehlt."])
        return 1

    meta = Meta(token)
    print("1. Token und Rechte")
    gueltig, rechte, typ = rechte_lesen(meta, token)
    print(f"  {'✓' if gueltig else '✗'} Token gültig ({typ})")
    bericht += [f"- Token gültig: {'ja' if gueltig else 'nein'} ({typ})"]
    if not gueltig:
        zusammenfassung(bericht)
        return 1
    fehlende = [r for r in RECHTE_BUSINESS_DISCOVERY if r not in rechte]
    for r in RECHTE_BUSINESS_DISCOVERY:
        print(f"  {'✓' if r in rechte else '✗'} Recht {r}")
    bericht += [f"- Recht `{r}`: {'ja' if r in rechte else '**fehlt**'}" for r in RECHTE_BUSINESS_DISCOVERY]

    print("\n2. Business Discovery")
    ergebnisse = []
    for i, h in enumerate(handles):
        if i:
            time.sleep(2)
        e = abfragen(meta, ig_id, h)
        ergebnisse.append(e)
        if e["ok"]:
            print(f"  ✓ @{e['handle']}: {e.get('name') or '–'} · Website {e.get('website') or '–'} · "
                  f"{e.get('follower') if e.get('follower') is not None else '?'} Follower")
        else:
            print(f"  ✗ @{h}: {e['art']} – {e['fehler']}")
        if e.get("art") in ("token", "limit"):
            print("  Abbruch (Token oder Abruf-Limit).")
            break

    # Rückfall über den Seiten-Token, wenn der Systembenutzer-Token an Rechten scheitert
    weg = "Systembenutzer-Token"
    if not any(e["ok"] for e in ergebnisse) and any(e.get("art") in ("recht", "advanced_access") for e in ergebnisse):
        st = seiten_token(meta, werte["META_PAGE_ID"])
        if st:
            print("\n   Zweiter Versuch mit dem Seiten-Token (wird nicht angezeigt)")
            e = abfragen(Meta(st), ig_id, handles[0])
            if e["ok"]:
                weg = "Seiten-Token"
                print(f"  ✓ @{e['handle']} über den Seiten-Token lesbar")
                ergebnisse = [e]
            else:
                print(f"  ✗ auch über den Seiten-Token nicht: {e['art']} – {e['fehler']}")

    gelesen = [e for e in ergebnisse if e["ok"]]
    arten = sorted({e["art"] for e in ergebnisse if not e["ok"] and e["art"] != "nicht_gefunden"})
    print("\n3. Ergebnis")
    if gelesen:
        urteil = f"✓ Business Discovery funktioniert ({len(gelesen)} Konten gelesen, über {weg})."
    elif "advanced_access" in arten:
        urteil = "✗ Meta verlangt „Advanced Access“ (App-Prüfung) – ein neuer Token allein hilft nicht."
    elif "recht" in arten and fehlende:
        urteil = f"✗ Recht fehlt: {', '.join(fehlende)} – am Systembenutzer-Token ergänzen, Secret META_TOKEN neu setzen."
    elif "recht" in arten:
        urteil = "✗ Rechtefehler, obwohl alle Rechte am Token stehen – Rolle am Instagram-Konto/App prüfen."
    else:
        urteil = f"✗ Kein Konto gelesen ({', '.join(arten) or 'unbekannt'})."
    print("  " + urteil)

    bericht += ["", "| Handle | Ergebnis | Name | Website | Follower |", "|---|---|---|---|---|"]
    for e in ergebnisse:
        if e["ok"]:
            bericht.append(f"| @{e['handle']} | ok | {e.get('name') or '–'} | {e.get('website') or '–'} | "
                           f"{e.get('follower') if e.get('follower') is not None else '?'} |")
        else:
            bericht.append(f"| @{e['handle']} | {e['art']} | – | – | – |")
    bericht += ["", f"**{urteil}**"]
    zusammenfassung(bericht)
    return 0 if gelesen else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Instagram-Handles über Meta Business Discovery abgleichen")
    parser.add_argument("--test", action="store_true", help="Schritt 0: Rechte lesen und Abgleich testen (schreibt nichts)")
    parser.add_argument("handles", nargs="*", help="Handles für den Test (Standard: bekannte Häuser)")
    args = parser.parse_args(argv)
    if not args.test:
        parser.error("Bisher gibt es nur --test (Schritt 0). Sammeln und Schreiben folgen in Schritt 1 ff.")
    # Im GitHub-Job kommen die Handles über die Umgebung (nie in die Shell-Zeile, siehe Workflow)
    aus_umgebung = re.split(r"[\s,;]+", os.environ.get("INSTAGRAM_TEST_HANDLES", "").strip())
    roh = args.handles or [x for x in aus_umgebung if x] or TEST_HANDLES
    handles = [h for h in (handle_normal(x) for x in roh) if h]
    verworfen = len(roh) - len(handles)
    if verworfen:
        print(f"Hinweis: {verworfen} Eingabe(n) ohne gültiges Handle-Muster verworfen.")
    if not handles:
        print("✗ Keine gültigen Handles.")
        return 1
    return test(handles[:10])


if __name__ == "__main__":
    sys.exit(main())
