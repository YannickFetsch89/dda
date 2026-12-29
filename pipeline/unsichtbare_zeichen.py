"""
unsichtbare_zeichen.py – DiesDasDüsseldorf
Unsichtbare Zeichen aus Titeln, Beschreibungen und Vergleichsschlüsseln entfernen (Plan Search-Console-Befunde
2026-12-29, Schritt 1, Befund 3): weicher Trennstrich U+00AD („Das NEIN\u00adhorn“ beim Schauspielhaus, 57 Titel),
Nullbreite-Leerzeichen U+200B und U+FEFF (Byte-Order-Mark). Sie landeten in Seitentiteln, und der Dublettenvergleich
zerlegte „nein\u00adhorn“ in „nein horn“, das nicht zu „NEINhorn“ von Rausgegangen passte.

U+200C/U+200D bleiben bewusst stehen: Der Nullbreite-Verbinder baut Emoji-Folgen in Beschreibungen zusammen.
"""
from __future__ import annotations

from typing import Optional

UNSICHTBARE_ZEICHEN = "\u00ad\u200b\ufeff"
_TABELLE = str.maketrans("", "", UNSICHTBARE_ZEICHEN)


def ohne_unsichtbare(text: Optional[str]) -> Optional[str]:
    """Text ohne U+00AD, U+200B und U+FEFF; None und Nicht-Texte bleiben, wie sie sind."""
    return text.translate(_TABELLE) if isinstance(text, str) else text
