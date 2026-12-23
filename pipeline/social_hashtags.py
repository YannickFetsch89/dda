"""
social_hashtags.py – DiesDasDüsseldorf
Feste Hashtag-Liste für Instagram-Captions (Plan docs/plan-social-2026-11-25.md, 5.2).

Die KI erfindet keine Hashtags: Der Job hängt immer die drei festen Hashtags an und dazu bis zu 5 passende aus der
Liste je Kategorie (Kategorien wie web/lib/typen.ts KategorieSlug). Zusammen höchstens 8 (Ziel aus 5.3).
Seit dem Plan docs/plan-social-erwaehnungen-2026-12-18.md (M9) ist der erste Zusatz immer #visitduesseldorf:
Visit Düsseldorf teilt Beiträge mit diesem Tag.
"""
from __future__ import annotations

from collections import Counter

FEST = ("#düsseldorf", "#duesseldorf", "#diesdasduesseldorf")
ZUSATZ_MAX = 5
GESAMT_MAX = len(FEST) + ZUSATZ_MAX  # 8

JE_KATEGORIE: dict[str, tuple[str, ...]] = {
    "kultur": ("#kulturduesseldorf", "#theaterduesseldorf", "#ausstellung", "#kunstduesseldorf"),
    "musik": ("#konzertduesseldorf", "#livemusik", "#musikduesseldorf", "#konzert"),
    "food": ("#foodduesseldorf", "#duesseldorfisst", "#streetfood", "#foodie"),
    "sport": ("#sportduesseldorf", "#duesseldorfaktiv", "#laufen"),
    "outdoor": ("#rheinufer", "#draussen", "#duesseldorfentdecken"),
    "stadtfuehrung": ("#stadtfuehrung", "#duesseldorfentdecken", "#altstadtduesseldorf"),
    "community": ("#workshop", "#duesseldorfcommunity", "#meetup"),
    "nightlife": ("#nightlifeduesseldorf", "#partyduesseldorf", "#ausgehen", "#clubbing"),
    "familie": ("#familieduesseldorf", "#kinderduesseldorf", "#ausflugmitkindern"),
    "dating": ("#singlesduesseldorf", "#neueleutekennenlernen"),
    "sonstiges": ("#duesseldorfentdecken",),
}
# Partner-Hashtag (M9): immer als erster Zusatz
PARTNER = ("#visitduesseldorf",)
# Allgemeine Ergänzungen, wenn die Kategorien nicht genug liefern
ALLGEMEIN = ("#wasistlos", "#duesseldorftipps", "#nrw", "#rheinland")
SLOT_EXTRA = {"wochenende": ("#wochenende",), "mitte-woche": ("#wochenende",), "reel-wochenende": ("#wochenende",), "monats-tipps": ("#eventtipps",)}

ALLE = frozenset(FEST) | frozenset(PARTNER) | frozenset(h for t in JE_KATEGORIE.values() for h in t) | frozenset(ALLGEMEIN) \
    | frozenset(h for t in SLOT_EXTRA.values() for h in t)


def hashtags(kategorien: list[str], slot: str | None = None) -> list[str]:
    """Feste Hashtags plus bis zu 5 aus der Liste: Partner-Hashtag, Slot-Hashtag, dann je häufigster Kategorie einer,
    dann reihum, dann allgemein."""
    zusatz: list[str] = []

    def nimm(h: str) -> None:
        if h not in zusatz and h not in FEST and len(zusatz) < ZUSATZ_MAX:
            zusatz.append(h)

    for h in PARTNER:
        nimm(h)
    for h in SLOT_EXTRA.get(slot or "", ()):
        nimm(h)
    reihenfolge = [k for k, _ in Counter(kategorien).most_common() if k in JE_KATEGORIE]
    tiefe = 0
    while len(zusatz) < ZUSATZ_MAX and reihenfolge and tiefe < 4:
        for k in reihenfolge:
            liste = JE_KATEGORIE[k]
            if tiefe < len(liste):
                nimm(liste[tiefe])
        tiefe += 1
    for h in ALLGEMEIN:
        nimm(h)
    return [*FEST, *zusatz]
