"""Tests für den Gebietsfilter (python -m unittest tests.test_gebiet). Plan Locations E3, 18.11.2026."""
import unittest

from pipeline.gebiet import gebiet_filtern, grund_ausserhalb
from scraper.tier1.meetup import adresse_bauen


def ev(ort, adresse=None, quelle="Test"):
    return {"titel": "x", "ort": ort, "adresse": adresse, "quelle_name": quelle}


class GebietTest(unittest.TestCase):
    def test_draussen(self):
        for e in [
            ev("Galerie für Zeitgenössische Kunst", "Galerie für Zeitgenössische Kunst, Leipzig"),
            ev("Theater Duisburg", "Heinrich-Heine-Allee 16a, 40213 Düsseldorf"),  # Ort nennt Duisburg
            ev("Opernplatz, Duisburg"),
            ev("Szene 10", "Szene 10, Essen"),
            ev("Herbrand's", "Herbrand's, Köln"),
            ev("Kölner Straße 11", "Kölner Str. 11, 47805 Krefeld, Germany"),
            ev("Waldmeister", "Holbeinstr.6, 42719 Solingen"),
            ev("Planetarium Erkrath"),
            ev("Neanderthal Museum"),
            ev("Café Aroma", "Dorfstraße 34, Meerbusch"),
            # Nachtrag 18.11.2026 (Kandidatenliste)
            ev("Grugahalle Essen"),
            ev("Theater Essen-Süd"),
            ev("LUTZ, theaterhagen"),
            ev("Wuppertaler Miniaturland"),
            ev("Stadthalle Kleve"),
            ev("Theater Gütersloh - Haupteingang"),
        ]:
            with self.subTest(ort=e["ort"]):
                self.assertIsNotNone(grund_ausserhalb(e))

    def test_drin(self):
        for e in [
            ev("Kunstpalast Düsseldorf", "Ehrenhof 4-5, 40479 Düsseldorf"),
            ev("Zeughaus Neuss", "Markt 42, 41460 Neuss"),
            ev("Stadthalle Ratingen", "Schützenstraße 1, 40878 Ratingen"),
            ev("Bar an der Kölner Straße", "Kölner Str. 200, 40227 Düsseldorf"),
            ev("Duisburger Straße 10", "Duisburger Str. 10, 40477 Düsseldorf"),
            ev("KD Köln-Düsseldorfer Anleger Burgplatz", "Rheinwerft, 40213 Düsseldorf"),
            ev("Gemeinsam Essen im Viertel"),
            ev("zakk – Halle", "Fichtenstraße 40, 40233 Düsseldorf"),
            ev("Mitsubishi Electric Halle", "Siegburger Straße 15, 40591 Düsseldorf"),
            ev("Neusser Tor"),
            ev("Meetup Düsseldorf (Online)"),
            ev("Düsseldorf"),
            ev("Theater an der Luegallee"),
            ev("Gare Du Neuss"),
            ev("Das Rheinische Landestheater"),
        ]:
            with self.subTest(ort=e["ort"]):
                self.assertIsNone(grund_ausserhalb(e))

    def test_filtern(self):
        bleiben = gebiet_filtern([ev("Kunsthalle Düsseldorf"), ev("FZW", "FZW, Dortmund")])
        self.assertEqual([e["ort"] for e in bleiben], ["Kunsthalle Düsseldorf"])


class GebietNachtragTest(unittest.TestCase):
    """Nachtrag 19.11.2026, Plan docs/plan-locations-2026-11-18.md, 3.16."""

    def test_draussen(self):
        for ort, adresse in [("Stadthalle Mülheim", ""), ("Theater Mülheim", ""), ("Kirche", "Hochdahl"),
                             ("Kirche", "Büderich"), ("Bar", "Osterath"), ("Mayersche Essen", "Mayersche Essen"),
                             ("Lufre Event & Gastronomie", "Lufre Event & Gastronomie, Kamp-Lintfort"),
                             ("Bürgerhaus Telgte", "Bürgerhaus Telgte"),
                             ("Grefrather EisSport & EventPark", "Grefrather EisSport & EventPark"),
                             ("Erlebnisbauernhof Gertrudenhof", "")]:
            with self.subTest(ort=ort, adresse=adresse):
                self.assertIsNotNone(grund_ausserhalb({"ort": ort, "adresse": adresse}))

    def test_drin(self):
        for ort, adresse in [("Bar", "Mülheimer Straße 5, 40221 Düsseldorf"), ("Unterbacher See", "Unterbach"),
                             ("Kirche", "Hamm"), ("Bar", "Berliner Allee 52, 40212 Düsseldorf"),
                             ("Bar", "Erkrather Straße 1, 40233 Düsseldorf"), ("Bar", "Kölner Straße 1, 40227 Düsseldorf"),
                             ("Bar", "Duisburger Straße 1, 40477 Düsseldorf"), ("Bar", "Neusser Straße 1, 40219 Düsseldorf")]:
            with self.subTest(ort=ort, adresse=adresse):
                self.assertIsNone(grund_ausserhalb({"ort": ort, "adresse": adresse}))


class GebietTitelTest(unittest.TestCase):
    """Nachtrag 20.11.2026: Stadt im Titel und „… Köln“ am Ende des Orts (Befund Rausgegangen/PRINZ.de/AllEvents)."""

    def t(self, titel, ort, adresse=None):
        return grund_ausserhalb({"titel": titel, "ort": ort, "adresse": adresse})

    def test_draussen(self):
        for titel, ort, adresse in [
            ("Westlife European tour at 25", "Lanxess Arena Köln", None),
            ("Leipziger Weihnachtsmarkt 2026", "Leipziger Marktplatz", "Leipziger Marktplatz"),
            ("House of Banksy Hanau | Zeitfensterticket", "Stadthof Hanau", "Stadthof Hanau"),
            ("Duisburg im Winterzauber – Deine Weihnachtsschatzsuche", "Königstraße", None),
            ("AI Coding Hackathon November 2026 Köln", "STARTPLATZ", None),
            ("Lesung in Wuppertal", "Buchhandlung", None),
        ]:
            with self.subTest(titel=titel):
                self.assertIsNotNone(self.t(titel, ort, adresse))

    def test_drin(self):
        for titel, ort, adresse in [
            ("Fortuna Düsseldorf – 1. FC Köln", "Merkur Spiel-Arena", None),
            ("Fortuna Düsseldorf – Eintracht Frankfurt", "Merkur Spiel-Arena", None),
            ("DEG – Kölner Haie", "PSD Bank Dome", "Theodorstraße 281, 40472 Düsseldorf"),
            ("Düsseldorf im Winterzauber – Deine Weihnachtsschatzsuche", "Altstadt Düsseldorf", None),
            ("Gemeinsam Essen", "Café", None),
            ("Kölsch-Tasting", "Brauerei", None),
            ("Berliner Abend mit Currywurst", "Bar", "Berliner Allee 52, 40212 Düsseldorf"),
            ("Konzert: Berlin Calling", "zakk", "Fichtenstraße 40, 40233 Düsseldorf"),
            ("Tour 2026 – Köln", "Mitsubishi Electric Halle", "Siegburger Straße 15, 40591 Düsseldorf"),
            ("Rundfahrt", "KD Köln-Düsseldorfer", None),
        ]:
            with self.subTest(titel=titel):
                self.assertIsNone(self.t(titel, ort, adresse))


class GebietOnlineKoelnTest(unittest.TestCase):
    """Nachtrag 20.11.2026: Köln-Meetups (auch online), Kölner Adresse ohne Komma."""

    def test_draussen(self):
        for ort, adresse in [
            ("✅ Köln Meetup | Daily Events! (Online)", None),
            ("Cologne Men's Circle (Online)", None),
            ("Kölner Tattoo Community (Online)", None),
            ("Glühgarten ehrenfeld", "Widdersdorfer Str. 198 Köln"),
            ("Essener Spieleabend (Online)", None),
        ]:
            with self.subTest(ort=ort):
                self.assertIsNotNone(grund_ausserhalb({"titel": "x", "ort": ort, "adresse": adresse}))

    def test_drin(self):
        for ort, adresse in [
            ("KD Köln-Düsseldorfer", None),
            ("KöX", "Kölner Str. 164, 40227 Düsseldorf"),
            ("Simple Miles", "Kölner Tor 24, 40625 Düsseldorf"),
            ("Meetup Düsseldorf (Online)", None),
            ("Düsseldorfer Englisch-Stammtisch (Online)", None),
            ("Kölner Straße Bar", "Kölner Str. 200, 40227 Düsseldorf"),
        ]:
            with self.subTest(ort=ort):
                self.assertIsNone(grund_ausserhalb({"titel": "x", "ort": ort, "adresse": adresse}))


class MeetupAdresseTest(unittest.TestCase):
    def test_platzhalter_plz(self):
        self.assertEqual(adresse_bauen("Franklinstraße 5, 40479", "meetup9", "Düsseldorf"), "Franklinstraße 5, 40479 Düsseldorf")
        self.assertEqual(adresse_bauen("Steinstr. 1", "meetup9", "Düsseldorf"), "Steinstr. 1, Düsseldorf")
        self.assertEqual(adresse_bauen("Hansaallee 190", "40547", "Düsseldorf"), "Hansaallee 190, 40547 Düsseldorf")
        self.assertNotIn("meetup", adresse_bauen("düsseldorferstr.81-85", "meetup162", "meerbusch"))
        self.assertIsNone(adresse_bauen(None, None, None))


if __name__ == "__main__":
    unittest.main()


class ReiseangebotTest(unittest.TestCase):
    """Regel 6 (Plan docs/plan-reise-filter-2026-12-15.md): Reiseangebote mit Düsseldorfer Firmenadresse als Ort."""

    ROCHUS = "Rochusstraße 44, 40479 Düsseldorf"

    def t(self, titel, ort=ROCHUS, quelle="AllEvents.in Düsseldorf", adresse=None):
        return grund_ausserhalb({"titel": titel, "ort": ort, "adresse": adresse, "quelle_name": quelle})

    def test_draussen(self):
        # echte Titel aus dem Bestand (15.12.2026)
        for titel in [
            "Christmas Special: Interlaken, Lauterbrunnen, Grindelwald, Chamonix & Geneva 🇨🇭🇫🇷",
            "Christmas Special: Norway, Sweden & Denmark Adventure 24-28 December 2026 by Uniflucht\"",
            "First Adventure of 2027: Zurich, Lucerne & Rhine Falls 🏔️",
            "New Year Special: Paris Escape (1 Night Stay) by Uniflucht\"",
            "Light Festival Getaway: Amsterdam & Zaanse Schans ✨",
            "Carnival Special: Como, Milan, Florence, Pisa & Venice ✨🎭",
            "Dream Town Escape: Hallstatt & Salzburg – An Austrian Fairytale 🏔️🇦🇹",
            "Christmas Special: Prague Christmas Escape 28 November 2026 by Uniflucht\" 🎁🇨🇿",
            "Christmas Special: Colmar & Strasbourg 05 December 2026 by Uniflucht\" 🎄🇫🇷",
            # ein Reiseziel + Merkmal, ohne Anbieter
            "Paris Escape (1 Night Stay)",
            "Day Trip to Cologne Christmas Markets",
            "Wochenendtrip nach Prag",
            "Tagesfahrt zum Weihnachtsmarkt in Straßburg",
        ]:
            with self.subTest(titel=titel):
                grund = self.t(titel)
                self.assertIsNotNone(grund)
                self.assertTrue(grund.startswith("Reiseangebot"), grund)
        grund = self.t("Christmas Under the Northern Lights: Finland to Norway Arctic Roadtrip",
                       "Düsseldorf International Airport", "Meetup.com")
        self.assertTrue(grund and grund.startswith("Reiseangebot"), grund)
        # Anbieter auch ohne Ziel im Titel, auch über den Ort
        self.assertIsNotNone(self.t("Silvester Special by Uniflucht"))
        self.assertIsNotNone(self.t("Winter Special", "Uniflucht GmbH, Rochusstraße 44"))

    def test_drin(self):
        for titel, ort, quelle in [
            # hier stattfindend, nur ein Ziel ohne Reisemerkmal
            ("Musikalische Reise nach Italien", "Tonhalle Düsseldorf", "Rausgegangen"),
            ("Eine Reise nach Paris – Chansonabend", "Savoy Theater", "Rausgegangen"),
            ("London Symphony Orchestra in Düsseldorf", "Tonhalle Düsseldorf", "AllEvents.in Düsseldorf"),
            ("London Grammar – Tour 2027", "Mitsubishi Electric HALLE", "Ticketmaster"),
            ("Escape Room: Mission Paris", "Escape Game Düsseldorf", "AllEvents.in Düsseldorf"),
            ("Wiener Kaffeehaus-Abend", "Café", "Rausgegangen"),
            ("Italienischer Abend mit Pasta", "Trattoria", "PRINZ.de Düsseldorf"),
            # Titel nennt Düsseldorf → keine Ziel-Regel
            ("Christmas Market Day Trip to Düsseldorf from Amsterdam", "Düsseldorf", "AllEvents.in Düsseldorf"),
            ("Düsseldorf – Paris – London: Fotoausstellung", "NRW-Forum", "Kulturportal Düsseldorf"),
            # Häuser (keine Sammelquelle): auch zwei Ziele bleiben
            ("Von Paris nach London – ein Chansonabend", "Savoy Theater", "Savoy Theater"),
            ("GRENZGANG Live-Show – Nordwegs – Die etwas andere Reise nach Skandinavien", "Savoy Theater", "Savoy Theater"),
            # zwei Städte ohne Reisemerkmal (Cursor-Prüfung Reisefilter, Befund 2) – Events hier
            ("Berlin meets Hamburg: Indie Night", "zakk", "Rausgegangen"),
            ("Paris / London Double Feature", "Bambi Filmstudio", "AllEvents.in Düsseldorf"),
            # Tourneen mit Datumsspanne, aber ohne Reiseziel
            ("Weihnachtscircus 20-30 Dezember", "Roncalli", "AllEvents.in Düsseldorf"),
        ]:
            with self.subTest(titel=titel):
                self.assertIsNone(self.t(titel, ort, quelle))

    def test_ohne_quelle_nicht(self):
        """Andere Aufrufer von grund_ausserhalb (ohne quelle_name) sind nicht betroffen."""
        self.assertIsNone(grund_ausserhalb({"titel": "Paris Escape (1 Night Stay)", "ort": self.ROCHUS}))

    def test_notaus(self):
        from unittest import mock
        with mock.patch.dict("os.environ", {"REISE_FILTER_AUS": "1"}):
            self.assertIsNone(self.t("Light Festival Getaway: Amsterdam & Zaanse Schans ✨"))
        self.assertIsNotNone(self.t("Light Festival Getaway: Amsterdam & Zaanse Schans ✨"))

    def test_filtern_zaehlt(self):
        events = [
            {"titel": "Light Festival Getaway: Amsterdam & Zaanse Schans", "ort": self.ROCHUS,
             "adresse": None, "quelle_name": "AllEvents.in Düsseldorf"},
            {"titel": "Konzert", "ort": "zakk", "adresse": None, "quelle_name": "zakk"},
        ]
        self.assertEqual([e["titel"] for e in gebiet_filtern(events)], ["Konzert"])
