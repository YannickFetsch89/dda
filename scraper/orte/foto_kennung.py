"""
foto_kennung.py – DiesDasDüsseldorf

Feste Kennung eines Google-Fotos (Befund 15.12.2026).

Der Foto-Name („places/…/photos/…“) ändert sich bei jedem Place-Details-Abruf und läuft ab. Der Link
`googleMapsUri`, den Google zu jedem Foto mitliefert, enthält dagegen eine feste Kennung des Fotos:

  https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s<KENNUNG>!2e10!4m2!3m1!1s<Ort>

Stichprobe 15.12.2026: 295 Fotos aus 30 Orten, alle mit Kennung, keine doppelt; zwei Abrufe nacheinander → gleiche
Kennung, anderer Name. Gespeichert als extras.google_foto.kennung (bzw. bild_zweit.google_foto.kennung); damit findet
google_fotos_erneuern.py das gewählte Foto ohne Bildabruf wieder.

Wichtig für alle, die ein Google-Foto speichern: Die Kennung gehört zu genau diesem Foto. Wer ein anderes Foto einträgt,
muss die Kennung mitschreiben oder entfernen (nie eine alte stehen lassen) – sonst „findet“ der Job das alte Foto wieder.
"""
import re

KENNUNG_IN_LINK = re.compile(r"!1e2!3m2!1s([A-Za-z0-9_-]{8,200})!2e10")
KENNUNG = re.compile(r"^[A-Za-z0-9_-]{8,200}$")


def foto_kennung(foto: dict) -> str | None:
    """Kennung aus dem googleMapsUri eines Fotos der Places API (photos[i]) – None, wenn keine erkennbar ist."""
    m = KENNUNG_IN_LINK.search((foto or {}).get("googleMapsUri") or "")
    return m.group(1) if m else None
