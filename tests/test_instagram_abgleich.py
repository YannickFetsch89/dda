"""Tests für scraper/orte/instagram_abgleich.py (Plan Instagram-Handles, Schritt 0) – ohne Netz."""
import os
import unittest
from unittest import mock

from scraper.orte import instagram_abgleich as ia


class FalscheMeta:
    """Ersetzt die Graph-API: Antworten je Pfad/Handle."""

    def __init__(self, rechte=None, gueltig=True, konten=None, fehler=None, seiten_token=None):
        self.rechte = rechte if rechte is not None else list(ia.RECHTE_BUSINESS_DISCOVERY)
        self.gueltig = gueltig
        self.konten = konten or {}
        self.fehler = fehler or {}
        self.seiten_token = seiten_token
        self.aufrufe = []

    def get(self, pfad, **params):
        self.aufrufe.append((pfad, params))
        if pfad == "debug_token":
            return {"data": {"is_valid": self.gueltig, "scopes": self.rechte, "type": "SYSTEM_USER"}}
        feld = params.get("fields", "")
        if feld == "access_token":
            return {"access_token": self.seiten_token} if self.seiten_token else {"error": {"message": "x", "code": 10}}
        handle = feld.split("username(")[1].split(")")[0] if "username(" in feld else None
        if handle in self.konten:
            return {"business_discovery": self.konten[handle], "id": "1"}
        return {"error": self.fehler.get(handle, {"message": "Invalid user id", "code": 110, "error_subcode": 2207013})}


class Handle(unittest.TestCase):
    def test_normalisiert(self):
        self.assertEqual(ia.handle_normal("@TanzhausNRW"), "tanzhausnrw")
        self.assertEqual(ia.handle_normal(" a.b_c "), "a.b_c")

    def test_verwirft_ungueltiges(self):
        for roh in ("", None, "a b", "x" * 31, "https://instagram.com/x", "a;rm -rf", "ä"):
            self.assertIsNone(ia.handle_normal(roh), roh)


class FehlerArt(unittest.TestCase):
    def test_arten(self):
        self.assertEqual(ia.fehler_art({"code": 110, "error_subcode": 2207013}), "nicht_gefunden")
        self.assertEqual(ia.fehler_art({"code": 100, "message": "The user with username x cannot be found."}), "nicht_gefunden")
        self.assertEqual(ia.fehler_art({"code": 190, "message": "Invalid OAuth access token"}), "token")
        self.assertEqual(ia.fehler_art({"code": 4}), "limit")
        self.assertEqual(ia.fehler_art({"code": 32}), "limit")
        self.assertEqual(ia.fehler_art({"code": 10, "message": "requires advanced access"}), "advanced_access")
        self.assertEqual(ia.fehler_art({"code": 10, "message": "(#10) Application does not have permission"}), "recht")
        self.assertEqual(ia.fehler_art({"code": 200}), "recht")
        self.assertEqual(ia.fehler_art({"code": 1, "message": "unbekannt"}), "sonstig")
        self.assertIsNone(ia.fehler_art(None))


class Abfragen(unittest.TestCase):
    def test_ok_kleingeschrieben(self):
        meta = FalscheMeta(konten={"tanzhausnrw": {"username": "TanzhausNRW", "name": "tanzhaus nrw",
                                                    "website": "https://tanzhaus-nrw.de", "followers_count": 12000}})
        e = ia.abfragen(meta, "IG", "tanzhausnrw")
        self.assertTrue(e["ok"])
        self.assertEqual(e["handle"], "tanzhausnrw")
        self.assertEqual(e["follower"], 12000)
        pfad, params = meta.aufrufe[0]
        self.assertEqual(pfad, "IG")
        self.assertIn("business_discovery.username(tanzhausnrw)", params["fields"])

    def test_fehler(self):
        e = ia.abfragen(FalscheMeta(), "IG", "gibtsnicht")
        self.assertFalse(e["ok"])
        self.assertEqual(e["art"], "nicht_gefunden")


class Test(unittest.TestCase):
    """Schritt-0-Ablauf mit falscher Meta-API."""

    def lauf(self, meta, handles=("a", "b"), seiten_meta=None, page_id=None, summary=None):
        """Führt test() aus; Meta(token) liefert meta, Meta(seiten_token) liefert seiten_meta."""
        werte = {"META_TOKEN": "geheim", "META_IG_ID": "IG", "META_PAGE_ID": page_id}
        umgebung = {"GITHUB_STEP_SUMMARY": summary} if summary else {}
        with mock.patch.object(ia, "token_laden", return_value=werte), \
                mock.patch.object(ia, "Meta", side_effect=lambda tok: meta if tok == "geheim" else seiten_meta), \
                mock.patch.object(ia.time, "sleep"), \
                mock.patch.dict(os.environ, umgebung), \
                mock.patch("builtins.print") as ausgabe:
            code = ia.test(list(handles))
        text = "\n".join(" ".join(str(a) for a in c.args) for c in ausgabe.call_args_list)
        self.assertNotIn("geheim", text)
        self.assertNotIn("seitengeheim", text)
        return code, text

    def test_erfolg(self):
        code, text = self.lauf(FalscheMeta(konten={"a": {"username": "a", "followers_count": 5}}))
        self.assertEqual(code, 0)
        self.assertIn("funktioniert", text)

    def test_recht_fehlt(self):
        meta = FalscheMeta(rechte=["instagram_basic", "pages_read_engagement", "ads_read"],
                           fehler={h: {"code": 10, "message": "(#10) Application does not have permission"} for h in "ab"})
        code, text = self.lauf(meta)
        self.assertEqual(code, 1)
        self.assertIn("✗ Recht instagram_manage_insights", text)
        self.assertIn("Recht fehlt: instagram_manage_insights", text)

    def test_advanced_access_getrennt(self):
        meta = FalscheMeta(fehler={h: {"code": 10, "message": "This endpoint requires Advanced Access"} for h in "ab"})
        code, text = self.lauf(meta)
        self.assertEqual(code, 1)
        self.assertIn("Advanced Access", text)
        self.assertNotIn("Recht fehlt", text)

    def test_abbruch_bei_limit(self):
        meta = FalscheMeta(fehler={"a": {"code": 4, "message": "Application request limit reached"}})
        code, _ = self.lauf(meta, handles=("a", "b", "c"))
        self.assertEqual(code, 1)
        self.assertEqual(sum(1 for p, _ in meta.aufrufe if p == "IG"), 1)

    def test_ungueltiger_token(self):
        code, text = self.lauf(FalscheMeta(gueltig=False))
        self.assertEqual(code, 1)
        self.assertIn("Token gültig", text)

    def test_abbruch_bei_token_fehler(self):
        meta = FalscheMeta(fehler={"a": {"code": 190, "message": "Error validating access token"}})
        code, text = self.lauf(meta, handles=("a", "b", "c"))
        self.assertEqual(code, 1)
        self.assertIn("Abbruch", text)
        self.assertEqual(sum(1 for p, _ in meta.aufrufe if p == "IG"), 1)

    def test_seiten_token_rueckfall_erfolg(self):
        recht = {"code": 10, "message": "(#10) Application does not have permission"}
        meta = FalscheMeta(fehler={"a": recht, "b": recht}, seiten_token="seitengeheim")
        seite = FalscheMeta(konten={"a": {"username": "a", "followers_count": 3}})
        code, text = self.lauf(meta, seiten_meta=seite, page_id="SEITE")
        self.assertEqual(code, 0)
        self.assertIn("über den Seiten-Token lesbar", text)
        self.assertIn("über Seiten-Token", text)

    def test_seiten_token_rueckfall_misserfolg(self):
        recht = {"code": 10, "message": "(#10) Application does not have permission"}
        meta = FalscheMeta(fehler={"a": recht, "b": recht}, seiten_token="seitengeheim")
        seite = FalscheMeta(fehler={"a": recht})
        code, text = self.lauf(meta, seiten_meta=seite, page_id="SEITE")
        self.assertEqual(code, 1)
        self.assertIn("auch über den Seiten-Token nicht", text)

    def test_ohne_seiten_id_kein_rueckfall(self):
        recht = {"code": 10, "message": "(#10) Application does not have permission"}
        meta = FalscheMeta(fehler={"a": recht, "b": recht}, seiten_token="seitengeheim")
        code, text = self.lauf(meta)
        self.assertEqual(code, 1)
        self.assertNotIn("Seiten-Token", text)

    def test_job_zusammenfassung_ohne_token(self):
        import tempfile
        with tempfile.TemporaryDirectory() as ordner:
            pfad = os.path.join(ordner, "summary.md")
            meta = FalscheMeta(konten={"a": {"username": "a", "name": "Haus A", "website": "https://a.de", "followers_count": 7}})
            code, _ = self.lauf(meta, summary=pfad)
            with open(pfad, encoding="utf-8") as f:
                inhalt = f.read()
        self.assertEqual(code, 0)
        self.assertIn("| @a | ok | Haus A | https://a.de | 7 |", inhalt)
        self.assertIn("Recht `instagram_manage_insights`: ja", inhalt)
        self.assertNotIn("geheim", inhalt)

    def test_verbindungsfehler_ohne_url(self):
        meta = ia.Meta("geheim")
        fehler = ia.httpx.ConnectError("Verbindung zu https://graph.facebook.com/v27.0/debug_token?input_token=geheim")
        with mock.patch.object(meta.client, "get", side_effect=fehler):
            antwort = meta.get("debug_token", input_token="geheim")
        self.assertNotIn("geheim", str(antwort))
        self.assertIn("ConnectError", antwort["error"]["message"])

    def test_ohne_token(self):
        with mock.patch.object(ia, "token_laden", return_value={"META_TOKEN": None, "META_IG_ID": "IG", "META_PAGE_ID": None}), \
                mock.patch("builtins.print"):
            self.assertEqual(ia.test(["a"]), 1)


class Main(unittest.TestCase):
    def test_nur_test_modus(self):
        with self.assertRaises(SystemExit), mock.patch("sys.stderr"):
            ia.main([])

    def test_handles_aus_umgebung_gefiltert(self):
        with mock.patch.dict(os.environ, {"INSTAGRAM_TEST_HANDLES": "Tanzhausnrw, $(id);x y"}), \
                mock.patch.object(ia, "test", return_value=0) as t, mock.patch("builtins.print"):
            ia.main(["--test"])
        self.assertEqual(t.call_args.args[0], ["tanzhausnrw", "x", "y"])

    def test_hoechstens_zehn(self):
        with mock.patch.dict(os.environ, {"INSTAGRAM_TEST_HANDLES": ""}), \
                mock.patch.object(ia, "test", return_value=0) as t:
            ia.main(["--test"] + [f"h{i}" for i in range(15)])
        self.assertEqual(len(t.call_args.args[0]), 10)

    def test_standard_liste(self):
        with mock.patch.dict(os.environ, {"INSTAGRAM_TEST_HANDLES": ""}), \
                mock.patch.object(ia, "test", return_value=0) as t:
            ia.main(["--test"])
        self.assertEqual(t.call_args.args[0], ia.TEST_HANDLES)


if __name__ == "__main__":
    unittest.main()
