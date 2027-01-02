"""
fett.py – DiesDasDüsseldorf
Fettschrift „**Wort**“ in Event-Beschreibungen (Plan docs/plan-beschreibungen-2027-01-01.md, E8/E9).

Nur die eigenen Texte tragen `**`: pipeline/beschreibung_quellen.py und die Redaktion im Admin. Texte der Scraper
verlieren jedes `**` beim Speichern (database/client.py). Klartext-Stellen (KI-Eingaben, Social, Suche) nutzen
ohne_fett. Dieselbe Regel steht in web/lib/beschreibung.ts (ohneFett).
"""
import re

# Ein Paar „**…**“ ohne Sternchen und Zeilenumbruch dazwischen (Gender-Sternchen wie „Künstler*innen“ stehen nie darin)
FETT = re.compile(r"\*\*([^*\n]+?)\*\*")
MAX_FETT = 8  # Plan E8: höchstens so viele Hervorhebungen je Text


def ohne_fett(text: str | None) -> str:
    """Hervorhebungen entfernen, den Inhalt behalten; übrig gebliebene `**` fallen auch weg. Einzelne `*` bleiben."""
    return FETT.sub(r"\1", text or "").replace("**", "")


def fett_anzahl(text: str | None) -> int:
    """Anzahl der Paare „**…**“."""
    return len(FETT.findall(text or ""))


def fett_pruefen(text: str | None) -> tuple[str, int]:
    """
    Plan E8: Nach den Paaren darf kein `**` übrig sein, und es dürfen höchstens MAX_FETT Paare sein. Sonst werden alle
    `**` entfernt, der Text bleibt. Rückgabe: (Text, Anzahl der Hervorhebungen, die stehen bleiben).
    """
    text = text or ""
    anzahl = fett_anzahl(text)
    if "**" in FETT.sub(r"\1", text) or anzahl > MAX_FETT:
        return ohne_fett(text), 0
    return text, anzahl
