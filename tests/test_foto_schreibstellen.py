"""
test_foto_schreibstellen.py – DiesDasDüsseldorf

Schreibstellen-Test (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Schritt S2): Jede Stelle, die
extras.google_foto, extras.bild_zweit oder extras.bilder_weitere schreibt, baut den Google-Eintrag über den Baustein
scraper/orte/foto_abdruck.py (eintrag_laden / google_foto_eintrag) bzw. web/lib/foto-abdruck.ts (abdruckVonGoogle) –
oder steht mit Grund in einer der Ausnahmelisten unten. Eine neue Schreibstelle lässt den Test scheitern, bis sie
eingeordnet ist.

Geprüft wird je Datei (nicht je Funktion): Python unter scraper/, pipeline/, tools/ und main.py; TypeScript unter
web/app und web/lib; SQL unter database/ (ab dem 29.12.2026 datierte Dateien müssen den Abdruck kennen).
"""

import re
import unittest
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent

# Schreibmuster in Python: Zuweisung, Dict-Schlüssel, SQL-Text mit 'google_foto', setdefault
PY_SCHREIBT = re.compile(
    r"""\[["'](google_foto|bild_zweit|bilder_weitere)["']\]\s*=[^=]"""
    r"""|["'](google_foto|bild_zweit|bilder_weitere)["']\s*:"""
    r"""|'google_foto',\s*'"""
    r"""|setdefault\(["'](google_foto|bild_zweit|bilder_weitere)"""
)
# Roh gebaute Einträge (das alte Muster vor S2) – nirgends mehr erlaubt
PY_ROH = re.compile(
    r"""["']google_foto["']\s*:\s*\{"""
    r"""|\{k:\s*f\[k\]\s+for\s+k\s+in\s+\(["']name["']"""
)

# Datei → Baustein-Aufruf, der darin vorkommen muss
PY_SCHREIBER = {
    "scraper/orte/bilder_nachwahl.py": "eintrag_laden(",
    "scraper/orte/google_fotos_pruefen.py": "eintrag_laden(",
    # Erstbefüllung S3: neuer Eintrag über google_foto_eintrag, markierte Bilder über google_foto_abdruck_nachtrag
    "scraper/orte/google_fotos_abdruck_nachtrag.py": "google_foto_eintrag(",
    "scraper/orte/google_places.py": "eintrag_laden(",
    "scraper/orte/restaurant_bilder_auswahl.py": "eintrag_laden(",
    "scraper/spielplaetze/google_abgleich.py": "eintrag_laden(",
    "scraper/spielplaetze/pflege.py": "eintrag_laden(",
    "scraper/weihnachtsmaerkte/google_lauf.py": "eintrag_laden(",
}
# Datei → Grund. Der tägliche Job (google_fotos_erneuern.py) schreibt seit S4 über schreiben_ort der Erstbefüllung
# (Einträge aus google_foto_eintrag / google_foto_namenswechsel) und steht deshalb in keiner Liste.
PY_AUSNAHMEN = {
    "scraper/orte/restaurant_bilder.py": "nur Kandidatenliste für die lokale Auswahlseite, schreibt nicht in die Datenbank",
}
# Schreibt per Mutation (g["name"] = neu), vom Muster nicht erfasst – seit S4 keine mehr (namen_erneuern_ort entfallen)
PY_NAMEN_MUTATION: dict[str, str] = {}

# TypeScript: Dateien, die die Schlüssel nennen UND in die Datenbank schreiben
TS_SCHREIBT = re.compile(r"\.(update|insert|upsert)\(|\.rpc\(")
TS_SCHLUESSEL = re.compile(r"google_foto|bild_zweit|bilder_weitere")
TS_SCHREIBER = {"web/app/api/admin/orte/[id]/route.ts": "abdruckVonGoogle("}
TS_NUR_LESEN = {
    # .rpc( kommt dort für andere Zwecke vor; Fotos liest es nur als Namen (->>name)
    "web/lib/admin/cockpit.ts": "liest nur Namen für die Markierungs-Übersicht",
}

# SQL, die google_foto schreibt (jsonb_build_object mit dem Schlüssel und einem Wert); reines Lesen/Vergleichen zählt nicht
# Wert ist ein Objekt oder ein JSON-Text ('{…}'::jsonb); eine bloße Schlüsselliste ('google_foto', 'google_maps_url') zählt
# nicht (Cursor S7-1)
SQL_SCHREIBT = re.compile(r"jsonb_build_object\(\s*'google_foto'\s*,|'google_foto'\s*,\s*(jsonb_build_object\(|'\{)")
SQL_DATUM = re.compile(r"_(\d{4}-\d{2}-\d{2})(?:_[a-z])?\.sql$")
SQL_STICHTAG = "2026-12-29"


def _py_dateien():
    for teil in ("scraper", "pipeline", "tools"):
        yield from (WURZEL / teil).rglob("*.py")
    yield WURZEL / "main.py"


def _rel(p: Path) -> str:
    return p.relative_to(WURZEL).as_posix()


class PythonSchreibstellenTest(unittest.TestCase):
    def test_jede_schreibstelle_ist_eingeordnet(self):
        gefunden = set()
        for p in _py_dateien():
            if "node_modules" in p.parts or p.name == "foto_abdruck.py":
                continue
            if PY_SCHREIBT.search(p.read_text(encoding="utf-8")):
                gefunden.add(_rel(p))
        offen = gefunden - set(PY_SCHREIBER) - set(PY_AUSNAHMEN)
        self.assertFalse(offen, f"Neue Schreibstelle ohne Baustein-Einordnung: {sorted(offen)}")
        veraltet = (set(PY_SCHREIBER) | set(PY_AUSNAHMEN)) - gefunden
        self.assertFalse(veraltet, f"Liste veraltet (schreibt nicht mehr): {sorted(veraltet)}")

    def test_schreiber_nutzen_den_baustein(self):
        for datei, aufruf in PY_SCHREIBER.items():
            with self.subTest(datei=datei):
                self.assertIn(aufruf, (WURZEL / datei).read_text(encoding="utf-8"))

    def test_kein_roh_gebauter_eintrag(self):
        for p in _py_dateien():
            if "node_modules" in p.parts or _rel(p) in PY_AUSNAHMEN:
                continue
            treffer = PY_ROH.search(p.read_text(encoding="utf-8"))
            with self.subTest(datei=_rel(p)):
                self.assertIsNone(treffer, f"roh gebauter google_foto-Eintrag: {treffer and treffer.group(0)}")

    def test_namen_mutation_bis_s4_dokumentiert(self):
        for datei, stelle in PY_NAMEN_MUTATION.items():
            with self.subTest(datei=datei):
                self.assertIn(stelle, (WURZEL / datei).read_text(encoding="utf-8"))

    def test_job_nutzt_die_bausteine(self):
        """S4: Der tägliche Job baut Einträge nur über die Bausteine und schreibt über schreiben_ort der Erstbefüllung."""
        job = (WURZEL / "scraper/orte/google_fotos_erneuern.py").read_text(encoding="utf-8")
        for aufruf in ("google_foto_namenswechsel(", "google_foto_eintrag(", "self.schreiben_versuchen("):
            self.assertIn(aufruf, job)
        self.assertNotIn(".patch(", job)
        self.assertNotIn("namen_erneuern_ort", (WURZEL / "scraper/spielplaetze/pflege.py").read_text(encoding="utf-8"))


class TypeScriptSchreibstellenTest(unittest.TestCase):
    def test_jede_schreibstelle_ist_eingeordnet(self):
        gefunden = set()
        for teil in ("web/app", "web/lib"):
            for p in (WURZEL / teil).rglob("*.ts*"):
                if p.suffix not in (".ts", ".tsx"):
                    continue
                text = p.read_text(encoding="utf-8")
                if TS_SCHLUESSEL.search(text) and TS_SCHREIBT.search(text):
                    gefunden.add(_rel(p))
        offen = gefunden - set(TS_SCHREIBER) - set(TS_NUR_LESEN)
        self.assertFalse(offen, f"Neue TS-Schreibstelle ohne Einordnung: {sorted(offen)}")
        veraltet = (set(TS_SCHREIBER) | set(TS_NUR_LESEN)) - gefunden
        self.assertFalse(veraltet, f"TS-Liste veraltet: {sorted(veraltet)}")
        for datei, aufruf in TS_SCHREIBER.items():
            with self.subTest(datei=datei):
                self.assertIn(aufruf, (WURZEL / datei).read_text(encoding="utf-8"))


class SqlSchreibstellenTest(unittest.TestCase):
    def test_neue_sql_kennt_den_abdruck(self):
        """Ab dem Stichtag datierte SQL-Dateien, die google_foto schreiben, müssen den Abdruck verlangen/speichern.
        Ältere Dateien sind Geschichte (schon ausgeführt) und bleiben, wie sie sind."""
        for p in sorted((WURZEL / "database").glob("*.sql")):
            text = p.read_text(encoding="utf-8")
            if not SQL_SCHREIBT.search(text):
                continue
            m = SQL_DATUM.search(p.name)
            with self.subTest(datei=p.name):
                self.assertIsNotNone(m, "SQL-Datei mit google_foto ohne Datum im Namen")
                if m.group(1) >= SQL_STICHTAG:
                    self.assertIn("'abdruck'", text)

    def test_admin_funktion_verlangt_abdruck(self):
        text = (WURZEL / "database" / "orte_foto_abdruck_2026-12-29.sql").read_text(encoding="utf-8")
        self.assertIn("Fingerabdruck fehlt", text)
        self.assertIn("'^[0-9a-f]{64}$'", text)
        self.assertIn("'name_datum', public.admin_heute()", text)


class SitemapTriggerTest(unittest.TestCase):
    """S7: Der neue Trigger unterscheidet sich vom 12.12. nur beim Foto-Vergleich."""

    @staticmethod
    def _liste(text: str, name: str) -> list[str]:
        m = re.search(name + r" TEXT\[\] := ARRAY\[(.*?)\];", text, re.S)
        return re.findall(r"'([a-z_]+)'", m.group(1))

    def test_nur_fotos_anders(self):
        alt = (WURZEL / "database" / "sitemap_lastmod_2026-12-12.sql").read_text(encoding="utf-8")
        neu = (WURZEL / "database" / "sitemap_lastmod_fotos_2027-01-01.sql").read_text(encoding="utf-8")
        alt_fn = alt[alt.index("CREATE OR REPLACE FUNCTION public.orte_inhalt_geaendert()"):alt.index("DROP TRIGGER IF EXISTS trg_orte")]
        neu_fn = neu[neu.index("CREATE OR REPLACE FUNCTION public.orte_inhalt_geaendert()"):neu.index("COMMIT;")]
        self.assertEqual(self._liste(alt_fn, "spalten"), self._liste(neu_fn, "spalten"))
        alt_extras, neu_extras = self._liste(alt_fn, "extras_felder"), self._liste(neu_fn, "extras_felder")
        self.assertEqual([f for f in alt_extras if f not in ("google_foto", "bild_zweit")], neu_extras)
        self.assertIn("google_foto_gleich(n -> 'extras' -> 'google_foto', o -> 'extras' -> 'google_foto')", neu_fn)
        self.assertIn("bild_zweit_gleich(n -> 'extras' -> 'bild_zweit', o -> 'extras' -> 'bild_zweit')", neu_fn)
        self.assertIn("ohne_score(n -> 'extras' -> 'spielplatz')", neu_fn)
        self.assertNotIn("CREATE TRIGGER", neu)   # Trigger selbst bleibt, nur die Funktion wird ersetzt
        self.assertEqual(neu.count("' – "), 16)   # 16 Kontrollzeilen
        self.assertIn("(erwartet: 16 Zeilen", neu)

    def test_sql_schreibmuster(self):
        self.assertIsNone(SQL_SCHREIBT.search("ARRAY['google_foto', 'google_maps_url']"))
        self.assertIsNotNone(SQL_SCHREIBT.search("jsonb_build_object('google_foto', jsonb_build_object('name', g->>'name'))"))
        self.assertIsNotNone(SQL_SCHREIBT.search("'google_foto', '{\"name\": \"places/a/photos/b\"}'::jsonb"))
        self.assertIsNotNone(SQL_SCHREIBT.search("jsonb_build_object('google_foto', g)"))
        self.assertIsNone(SQL_SCHREIBT.search("google_foto_gleich(n -> 'extras' -> 'google_foto', o -> 'extras' -> 'google_foto')"))


if __name__ == "__main__":
    unittest.main()
