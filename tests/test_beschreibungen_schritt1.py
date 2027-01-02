"""
Tests zu Schritt 1 des Plans docs/plan-beschreibungen-2027-01-01.md (python -m unittest tests.test_beschreibungen_schritt1):
E1 robots.txt mit *-Regeln (echte robots.txt von duesseldorf.de), E7 Datum im Seitenpfad, E2 Namenslisten
(Beispielsätze aus allen drei Cursor-Prüfungen), F2 Vorjahrestexte, zwei Nachbesserungen.
"""
import json
import unittest
from types import SimpleNamespace
from unittest import mock

import pipeline.beschreibung_quellen as bq

# Stand 01.01.2027, https://www.duesseldorf.de/robots.txt
ROBOTS_DUESSELDORF = """User-agent: *

# Ausschluss URLs mit Parametern
Disallow:/*?tx_*
Disallow:/*?cHash*

Disallow: /typo3/
Disallow: /typo3conf/
Allow: /typo3conf/ext/site_duesseldorf/Resources/Public/

Sitemap: https://www.duesseldorf.de/sitemap.xml
"""


class RobotsTest(unittest.TestCase):
    def setUp(self):
        self.regeln = bq.robots_regeln(ROBOTS_DUESSELDORF.splitlines())

    def erlaubt(self, pfad):
        return bq.robots_regeln_erlaubt(self.regeln, "https://www.duesseldorf.de" + pfad)

    def test_duesseldorf_sperrt_parameter(self):
        self.assertFalse(self.erlaubt("/veranstaltungen?tx_foo=1"))
        self.assertFalse(self.erlaubt("/veranstaltungen?cHash=abc"))
        self.assertFalse(self.erlaubt("/typo3/index.php"))

    def test_duesseldorf_erlaubt_seiten(self):
        self.assertTrue(self.erlaubt("/newsdetail/bastelnachmittag-in-flingern"))
        self.assertTrue(self.erlaubt("/stadtbuechereien/veranstaltungen"))
        self.assertTrue(self.erlaubt("/veranstaltungen?seite=2"))  # andere Parameter sind frei
        # Allow ist länger als Disallow /typo3conf/ → erlaubt
        self.assertTrue(self.erlaubt("/typo3conf/ext/site_duesseldorf/Resources/Public/bild.jpg"))
        self.assertFalse(self.erlaubt("/typo3conf/anderes"))

    def test_dollar_und_gleichstand(self):
        regeln = [(False, "/*.pdf$"), (True, "/frei"), (False, "/frei")]
        self.assertFalse(bq.robots_regeln_erlaubt(regeln, "https://x.de/a/b.pdf"))
        self.assertTrue(bq.robots_regeln_erlaubt(regeln, "https://x.de/a/b.pdf?x=1"))
        self.assertTrue(bq.robots_regeln_erlaubt(regeln, "https://x.de/frei/seite"))  # gleich lang: Allow gewinnt

    def test_nur_gruppe_fuer_alle(self):
        zeilen = ["User-agent: Googlebot", "Disallow: /", "", "User-agent: *", "Disallow: /intern/"]
        regeln = bq.robots_regeln(zeilen)
        self.assertEqual(regeln, [(False, "/intern/")])

    def test_robots_erlaubt_verbindet_beide_pruefungen(self):
        """urllib.robotparser allein ließe ?tx_ durch; die eigene Prüfung sperrt."""
        antwort = SimpleNamespace(status_code=200, text=ROBOTS_DUESSELDORF)
        with mock.patch.object(bq, "_robots_cache", {}), mock.patch.object(bq.httpx, "get", return_value=antwort):
            self.assertFalse(bq.robots_erlaubt("https://www.duesseldorf.de/veranstaltungen?tx_news=5"))
            self.assertTrue(bq.robots_erlaubt("https://www.duesseldorf.de/newsdetail/x"))
            self.assertFalse(bq.robots_erlaubt("https://www.duesseldorf.de/typo3/"))
            # Allow-Ausnahme unter /typo3conf/ bleibt frei (Cursor Schritt 1, Befund 2)
            self.assertTrue(bq.robots_erlaubt(
                "https://www.duesseldorf.de/typo3conf/ext/site_duesseldorf/Resources/Public/bild.jpg"))
            self.assertFalse(bq.robots_erlaubt("https://www.duesseldorf.de/typo3conf/anderes"))

    def test_duesseldorf_nicht_mehr_gesperrt(self):
        self.assertFalse(bq._gesperrt("https://www.duesseldorf.de/stadtbuechereien"))
        self.assertTrue(bq._gesperrt("https://rausgegangen.de/events/x"))


class SeitenPfadTest(unittest.TestCase):
    def test_theater_an_der_koe_ein_stueck(self):
        a = bq._seiten_pfad("https://www.theateranderkoe.de/spielplan/elternabend/13-05-2027_20-00")
        b = bq._seiten_pfad("https://www.theateranderkoe.de/spielplan/elternabend/14-05-2027_19-30")
        self.assertEqual(a, b)
        self.assertEqual(a, "theateranderkoe.de/spielplan/elternabend")

    def test_koe_mit_chash_ein_stueck(self):
        """Probelauf 01.01.: jeder Termin trägt eine eigene TYPO3-Prüfsumme cHash."""
        a = bq._seiten_pfad("https://theateranderkoe.de/spielplan/theaterstuecke/erbe-gut---alles-gut/02-01-2027_16-00?cHash=a73c")
        b = bq._seiten_pfad("https://theateranderkoe.de/spielplan/theaterstuecke/erbe-gut---alles-gut/03-01-2027_17-00?cHash=4d63")
        self.assertEqual(a, b)

    def test_nur_datum_ohne_uhrzeit_und_altes_format(self):
        self.assertEqual(bq._seiten_pfad("https://x.de/stueck/13-05-2027"), "x.de/stueck")
        self.assertEqual(bq._seiten_pfad("https://www.dhaus.de/programm/spielplan/2026-11/blutbuch/3072/"),
                         "dhaus.de/programm/spielplan/blutbuch/3072")

    def test_andere_zahlen_bleiben(self):
        self.assertEqual(bq._seiten_pfad("https://x.de/event/13-05-27"), "x.de/event/13-05-27")
        self.assertEqual(bq._seiten_pfad("https://x.de/event/12345"), "x.de/event/12345")


BESETZUNG_QUELLE = ("Eine Komödie über die Liebe. Mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke "
                    "und anderen. Regie führt Rene Heinersdorff.")
NAMEN = ["Bernhard Bettermann", "Nina Petri", "Andreas Petri", "Friederike Linke"]
# Eigener Einstieg, damit der Namensanteil wie in echten Texten (400–1200 Zeichen) unter 40 % liegt
EINSTIEG = ("Zwei Paare, ein Wochenende und jede Menge Missverständnisse: Diese Komödie nimmt das Liebesleben "
            "ordentlich auf die Schippe und sorgt für viele Lacher im Saal. ")


class NamenslisteTest(unittest.TestCase):
    def test_besetzungsliste_besteht(self):
        text = EINSTIEG + "Auf der Bühne: mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke auf der Bühne."
        self.assertGreater(bq.laengste_uebernahme(text, BESETZUNG_QUELLE), bq.MAX_UEBERNAHME)
        self.assertLessEqual(bq.laengste_uebernahme(text, BESETZUNG_QUELLE, NAMEN), bq.MAX_UEBERNAHME)
        self.assertEqual(bq.zu_lange_uebernahmen(text, BESETZUNG_QUELLE, NAMEN), [])

    def test_besetzungsliste_mit_fett(self):
        text = EINSTIEG + "Auf der Bühne: mit **Bernhard Bettermann**, **Nina Petri**, Andreas Petri, Friederike Linke auf der Bühne."
        self.assertLessEqual(bq.laengste_uebernahme(text, BESETZUNG_QUELLE, NAMEN), bq.MAX_UEBERNAHME)

    def test_ein_name_fehlt_in_namen(self):
        text = EINSTIEG + "Auf der Bühne: mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke auf der Bühne."
        self.assertGreater(bq.laengste_uebernahme(text, BESETZUNG_QUELLE, NAMEN[:3]), bq.MAX_UEBERNAHME)

    def test_satz_aus_erster_pruefung(self):
        quelle = "Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof des Museums."
        text = "Die Ausstellung zeigt Werke internationaler Künstler im Ehrenhof – schau vorbei."
        self.assertGreater(bq.laengste_uebernahme(text, quelle, ["Ehrenhof"]), bq.MAX_UEBERNAHME)

    def test_satz_malerei_skulptur(self):
        quelle = "Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss."
        text = "Die Schau zeigt Malerei, Skulptur und Fotografie im Erdgeschoss."
        self.assertEqual(bq.laengste_uebernahme(text, quelle, ["Malerei", "Skulptur", "Fotografie"]), 9)

    def test_satz_oeffentliche_fuehrung(self):
        quelle = "Bald beginnt die Öffentliche Führung durch das Atelier."
        text = "Bald beginnt die Öffentliche Führung durch das Atelier."
        self.assertEqual(bq.laengste_uebernahme(text, quelle, ["Öffentliche Führung"]), 8)

    def test_allgemeine_woerter_sind_keine_namen(self):
        quelle = "Heute gibt es Große Ausstellung, Öffentliche Führung und Kaffee im Foyer des Hauses."
        text = "Heute gibt es Große Ausstellung, Öffentliche Führung und Kaffee im Foyer des Hauses."
        self.assertEqual(bq.gueltige_namen(["Große Ausstellung", "Öffentliche Führung"], quelle), [])
        self.assertGreater(bq.laengste_uebernahme(text, quelle, ["Große Ausstellung", "Öffentliche Führung"]), bq.MAX_UEBERNAHME)

    def test_satz_mit_namensliste_zweite_nachpruefung(self):
        quelle = "Heute Abend spielen Anna Schmidt, Peter Wolf im Hof."
        text = "Heute Abend spielen Anna Schmidt, Peter Wolf im Hof."
        self.assertEqual(bq.laengste_uebernahme(text, quelle, ["Anna Schmidt", "Peter Wolf"]), 9)  # 5 andere Wörter
        quelle2 = "Mit Bernhard Bettermann und Nina Petri beginnt der Abend im Foyer."
        self.assertEqual(bq.laengste_uebernahme(quelle2, quelle2, ["Bernhard Bettermann", "Nina Petri"]), 11)

    def test_restrisiko_dritte_nachpruefung(self):
        """Befund 18, bewusst in Kauf genommen: höchstens 3 andere Wörter neben der Liste."""
        quelle = "Es spielen Anna Schmidt und Peter Wolf."
        text = EINSTIEG + quelle
        self.assertEqual(bq.laengste_uebernahme(text, quelle, ["Anna Schmidt", "Peter Wolf"]), 2)
        # Zum Vergleich: in einem sehr kurzen Text greift die 40-%-Grenze, die Ausnahme entfällt
        self.assertEqual(bq.laengste_uebernahme(quelle, quelle, ["Anna Schmidt", "Peter Wolf"]), 7)

    def test_namen_in_grossbuchstaben_in_der_quelle(self):
        """Theater an der Kö (Probelauf 01.01.): Quelle „mit HUGO EGON BALDER, GABRIELLA GASSER, …“."""
        quelle = "ERBE GUT - ALLES GUT\nmit HUGO EGON BALDER,\nGABRIELLA GASSER,\nRENÉ HEINERSDORFF,\nJANINA SACHAU\nKomödie"
        namen = ["Hugo Egon Balder", "Gabriella Gasser", "René Heinersdorff", "Janina Sachau"]
        self.assertEqual(bq.gueltige_namen(namen, quelle), namen)
        text = EINSTIEG + "Mit dabei sind Hugo Egon Balder, Gabriella Gasser, René Heinersdorff und Janina Sachau."
        self.assertLessEqual(bq.laengste_uebernahme(text, quelle, namen), bq.MAX_UEBERNAHME)
        # ß in der Quelle stört die Suche nicht
        self.assertEqual(bq.gueltige_namen(["Nina Petri"], "Große Straße: mit NINA PETRI"), ["Nina Petri"])
        # kleingeschrieben in der Quelle zählt nicht als Name
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "wir treffen anna schmidt im hof"), [])

    def test_name_muss_in_der_quelle_stehen(self):
        self.assertEqual(bq.gueltige_namen(["Nina Petri", "Hans Albers"], BESETZUNG_QUELLE), ["Nina Petri"])

    def test_namensform(self):
        quelle = "Mit Ludwig van Beethoven, Anne-Sophie Mutter und Madonna sowie Ensemble Modern."
        self.assertEqual(bq.gueltige_namen(["Ludwig van Beethoven", "Anne-Sophie Mutter", "Madonna", "Ensemble Modern"], quelle),
                         ["Ludwig van Beethoven", "Anne-Sophie Mutter", "Ensemble Modern"])

    def test_vorangestelltes_wort_gehoert_nicht_zur_liste(self):
        quelle = "Am Flügel: Regisseurin Anna Schmidt, Peter Wolf und Lisa Klein."
        text = "Regisseurin Anna Schmidt, Peter Wolf und Lisa Klein"
        stellen = bq.namens_stellen(text, ["Anna Schmidt", "Peter Wolf", "Lisa Klein"])
        self.assertNotIn(0, stellen)  # „regisseurin“
        self.assertEqual(stellen, {1, 2, 3, 4, 5, 6, 7})
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt", "Peter Wolf", "Lisa Klein"], quelle),
                         ["Anna Schmidt", "Peter Wolf", "Lisa Klein"])

    def test_zu_hoher_namensanteil(self):
        quelle = "Mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke."
        text = "Mit Bernhard Bettermann, Nina Petri, Andreas Petri, Friederike Linke."
        self.assertEqual(bq.laengste_uebernahme(text, quelle, NAMEN), 9)  # 8 von 9 Wörtern sind Namen → keine Ausnahme

    def test_ohne_namen_wie_bisher(self):
        quelle = "Erlebe einen Abend mit Jazz und Wein im Hof der alten Villa am Rhein."
        text = "Ein toller Abend mit Jazz und Wein im Hof der alten Villa am Rhein heute."
        self.assertEqual(bq.zu_lange_uebernahmen(text, quelle, []), ["abend mit jazz und wein im hof der alten villa am rhein"])


class NamenWortgrenzeTest(unittest.TestCase):
    """Cursor Schritt 1, Befund 3: ein Name gilt nur als ganzes Wort in der Quelle."""

    def test_nicht_in_laengerem_wort(self):
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "Mit SUSANNA SCHMIDT spielt heute"), [])
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "Mit ANNA SCHMIDTKE spielt heute"), [])

    def test_ganzes_wort_gilt(self):
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "Mit ANNA SCHMIDT, Peter Wolf"), ["Anna Schmidt"])
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "Anna Schmidt"), ["Anna Schmidt"])
        self.assertEqual(bq.gueltige_namen(["Anna Schmidt"], "(Anna Schmidt)"), ["Anna Schmidt"])


class VorjahrTest(unittest.TestCase):
    def test_zeitangaben_werden_gefunden(self):
        for text in ("Die Messe 2026 war groß.", "Los geht es am 12.03. im Saal.", "Am 5. April öffnen die Türen.",
                     "Im März gibt es Steine.", "Jeden Samstag offen.", "Wie im Vorjahr mit vielen Ständen.",
                     "Diesmal mit neuer Halle.", "Erstmals dabei: ein Café.", "Nächstes Jahr wieder.",
                     # Cursor Schritt 1, Befund 1
                     "Im Sommer dreht sich alles um Steine, täglich von 10 bis 18 Uhr.", "Kommendes Jahr wieder Steine.",
                     "Einlass um 19:30.", "Am Wochenende ist viel los.", "Die neue Spielzeit beginnt.",
                     "Zum Saisonstart gibt es Musik.", "In den Herbstferien für Kinder.", "Geöffnet ab 10.",
                     "Im Winter auf dem Eis.", "Die Öffnungszeiten stehen online.",
                     # Restrisiko der Nachprüfung
                     "Geöffnet von 10 bis 18.", "Die Halle ist von 10–18 offen.", "Einlass ab 19.", "Start um 20.",
                     "Der Markt ist jeden Tag offen.", "Jeden Abend Musik.", "Abends wird getanzt.",
                     "Zu Ostern gibt es Eier.", "An Weihnachten bleibt es ruhig.", "In der Adventszeit leuchtet alles.",
                     "Rund um Rosenmontag wird gefeiert.", "Über die Osterferien für Kinder.",
                     # Restpunkt 6 der dritten Nachprüfung
                     "Geöffnet 10–18.", "Offen 10-18, danach Musik.", "Einlass ab 19, Beginn 20."):
            self.assertTrue(bq.vorjahr_verstoesse(text), text)

    def test_keine_falschen_treffer(self):
        """Typische zeitlose Sätze bleiben frei (Alter, Preis, Anzahl, Weihnachtsmarkt als Name, Werktitel)."""
        for text in ("Für Kinder ab 6 Jahren.", "Tickets gibt es ab 12 Euro.", "Bis 20 Personen je Gruppe.",
                     "Der Weihnachtsmarkt am Schadowplatz bietet Glühwein und Kunsthandwerk.",
                     "Schuberts Winterreise mit Klavier.", "Die Osterausstellung zeigt bemalte Eier.",
                     "Ab 18 J. erlaubt.", "Um 50 % reduziert.", "Die Karnevalssitzung mit Büttenreden.",
                     # Cursor 2. Nachprüfung: Spannen mit Jahren, Euro, Personen
                     "Für Kinder von 6 bis 12 Jahren.", "Tickets von 10 bis 20 Euro.", "Gruppen von 5 bis 15 Personen.",
                     "Touren von 60 bis 90 Minuten.", "Für Kinder von 6–12 J.",
                     # Restpunkt 7 der dritten Nachprüfung
                     "FSK ab 12.", "Kinder ab 3.", "Für Kinder von 6 bis 12.", "Um 3 Säle erweitert.",
                     "Jeden Monat ein Konzert.", "Für Jugendliche 12–16.", "Die Halle 3 bietet 2 Bühnen.",
                     "Vier Künstler*innen zeigen 30-40 Werke."):
            self.assertEqual(bq.vorjahr_verstoesse(text), [], text)

    def test_zeitlose_beschreibung(self):
        text = ("Die Mineralientage sind eine Messe für **Mineralien, Fossilien und Schmuck**. Sammlerinnen und "
                "Sammler finden hier Steine aus aller Welt, dazu gibt es Beratung für Einsteiger.")
        self.assertEqual(bq.vorjahr_verstoesse(text), [])


def _antwort(daten: dict):
    return SimpleNamespace(content=[SimpleNamespace(type="text", text=json.dumps(daten, ensure_ascii=False))])


QUELLE_MESSE = ("Mineralientage Düsseldorf 2026: Die Messe für Mineralien, Fossilien und Schmuck mit 120 Ausstellern "
                "am 14. und 15. März 2026. Sammler finden Steine aus aller Welt und Beratung für Einsteiger.")


class UmschreibenTest(unittest.TestCase):
    EVENT = {"titel": "Mineralientage", "datum": "2027-03-13", "ort": "Messe"}

    def lauf(self, antworten, vorjahr_erlaubt):
        client = SimpleNamespace(messages=SimpleNamespace(create=mock.Mock(side_effect=[_antwort(a) for a in antworten])))
        with mock.patch.object(bq, "belegt", return_value=True):
            return bq.umschreiben(client, self.EVENT, "https://x.de/m", QUELLE_MESSE, vorjahr_erlaubt=vorjahr_erlaubt), client

    def basis(self, **k):
        d = {"passt": True, "grund": "", "beschreibung": "Eine Messe rund um **Steine** und Fossilien, auch für Einsteiger.",
             "belege": ["Steine aus aller Welt", "Beratung für Einsteiger"], "namen": [], "vorjahr": False}
        d.update(k)
        return d

    def test_vorjahr_auf_eigener_seite_ohne_zeitangaben(self):
        daten, _ = self.lauf([self.basis(vorjahr=True)], vorjahr_erlaubt=True)
        self.assertTrue(daten["freigegeben"])
        self.assertTrue(daten["vorjahr"])

    def test_vorjahr_aus_websuche_wird_verworfen(self):
        daten, _ = self.lauf([self.basis(vorjahr=True)], vorjahr_erlaubt=False)
        self.assertFalse(daten["freigegeben"])

    def test_vorjahr_mit_zeitangabe_wird_nachgebessert_und_sonst_verworfen(self):
        mit_monat = self.basis(vorjahr=True, beschreibung="Im März dreht sich alles um Steine und Fossilien.")
        daten, client = self.lauf([mit_monat, mit_monat, mit_monat], vorjahr_erlaubt=True)
        self.assertEqual(client.messages.create.call_count, 3)  # zwei Nachbesserungen
        self.assertFalse(daten["freigegeben"])
        self.assertEqual(daten["nachgebessert"], 2)
        daten, client = self.lauf([mit_monat, self.basis(vorjahr=True)], vorjahr_erlaubt=True)
        self.assertTrue(daten["freigegeben"])
        self.assertEqual(daten["nachgebessert"], 1)

    def test_ohne_beanstandung_ein_aufruf(self):
        daten, client = self.lauf([self.basis()], vorjahr_erlaubt=False)
        self.assertEqual(client.messages.create.call_count, 1)
        self.assertTrue(daten["freigegeben"])
        self.assertNotIn("nachgebessert", daten)


if __name__ == "__main__":
    unittest.main()
