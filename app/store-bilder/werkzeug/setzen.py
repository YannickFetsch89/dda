"""Store-Bilder, Schritt 2: Aufnahmen in den Store-Rahmen setzen (Navy, Überschrift in DM Serif kursiv, Gerät mit runden
Ecken), dazu Google-Grafik 1024 x 500 und Symbol 512 x 512. Ergebnis als PNG ohne Alpha (Google-Vorgabe).
Aufruf: setzen.py <scratch-ordner> <ziel-ordner> <app-symbol-1024.png>"""
import base64, sys, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
QUELLE, ZIEL, SYMBOL = map(pathlib.Path, sys.argv[1:4])
ZIEL.mkdir(parents=True, exist_ok=True)
MOTIVE = [
    ("1-start", "Jeden Tag aktuell", "Was geht heute in <em>Düsseldorf?</em>"),
    ("2-wochenende", "Jeden Donnerstag neu", "Die besten Tipps fürs <em>Wochenende</em>"),
    ("3-event", "Zeit, Ort, Tickets", "Alles zum Event auf <em>einen Blick</em>"),
    ("4-guides", "Guides", "Die besten Orte der <em>Stadt</em>"),
    ("5-merkliste", "Merkliste", "Merken mit <em>einem Tipp</em>"),
    ("6-profil", "Mein dies.das", "Alles Wichtige an <em>einem Ort</em>"),
]
SCHRIFT = '<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@500;600;700&display=block" rel="stylesheet">'
def daten_url(pfad):
    return "data:image/png;base64," + base64.b64encode(pathlib.Path(pfad).read_bytes()).decode()
def seite(breite, hoehe, oben, kicker, titel, bild, geraet_breite, schrift):
    return f"""<!doctype html><html><head><meta charset="utf-8">{SCHRIFT}<style>
    *{{margin:0;padding:0;box-sizing:border-box}}
    body{{width:{breite}px;height:{hoehe}px;overflow:hidden;background:radial-gradient(120% 70% at 50% 0%,#26325a 0%,#1b2540 60%,#141c33 100%);
      font-family:Inter,system-ui,sans-serif;color:#fff;position:relative}}
    .text{{position:absolute;top:{oben}px;left:0;right:0;text-align:center;padding:0 28px}}
    .kicker{{font-weight:700;font-size:{schrift*0.36:.1f}px;letter-spacing:.16em;text-transform:uppercase;color:#c9a84c}}
    .kicker:after{{content:"";display:block;width:28px;height:2px;background:#c9a84c;margin:{schrift*0.3:.0f}px auto 0}}
    h1{{font-family:'DM Serif Display',serif;font-style:italic;font-weight:400;font-size:{schrift}px;line-height:1.08;margin-top:{schrift*0.35:.0f}px;letter-spacing:-.01em}}
    h1 em{{color:#c9a84c}}
    .geraet{{position:absolute;left:50%;transform:translateX(-50%);width:{geraet_breite}px;padding:7px;border-radius:44px;
      background:#0c1222;box-shadow:0 30px 60px rgba(0,0,0,.45),0 0 0 1.5px rgba(255,255,255,.14)}}
    .geraet img{{display:block;width:100%;border-radius:37px}}
    </style></head><body><div class="text"><div class="kicker">{kicker}</div><h1>{titel}</h1></div>
    <div class="geraet" style="top:{oben + schrift*2.9:.0f}px"><img src="{bild}"></div></body></html>"""
def ohne_alpha(pfad):
    Image.open(pfad).convert("RGB").save(pfad, optimize=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for plattform, (br, ho, faktor, oben, gb, schrift) in {
        "ios": (393, 852, 3, 52, 318, 36),          # 1179 x 2556 (Apple Pflichtgröße 6,1")
        "android": (432, 768, 2.5, 40, 336, 33),    # 1080 x 1920 (Google)
    }.items():
        s = b.new_page(viewport={"width": br, "height": ho}, device_scale_factor=faktor)
        for i, (name, kicker, titel) in enumerate(MOTIVE, 1):
            s.set_content(seite(br, ho, oben, kicker, titel, daten_url(QUELLE / plattform / f"{name}.png"), gb, schrift),
                          wait_until="networkidle")
            s.evaluate("document.fonts.ready")
            s.evaluate("() => { const t = document.querySelector('.text').getBoundingClientRect(); document.querySelector('.geraet').style.top = (t.bottom + 26) + 'px' }")
            ziel = ZIEL / plattform / f"{i:02d}-{name.split('-', 1)[1]}.png"
            ziel.parent.mkdir(exist_ok=True)
            s.screenshot(path=str(ziel)); ohne_alpha(ziel)
            print(ziel.relative_to(ZIEL), Image.open(ziel).size)
        s.close()
    # Google-Grafik 1024 x 500: Wortmarke links, Startseite im Gerät rechts angeschnitten
    s = b.new_page(viewport={"width": 1024, "height": 500})
    s.set_content(f"""<!doctype html><html><head><meta charset="utf-8">{SCHRIFT}<style>
      *{{margin:0;padding:0;box-sizing:border-box}}
      body{{width:1024px;height:500px;overflow:hidden;position:relative;color:#fff;font-family:Inter,sans-serif;
        background:radial-gradient(90% 120% at 20% 30%,#26325a 0%,#1b2540 55%,#141c33 100%)}}
      .wm{{position:absolute;left:72px;top:150px;font-family:'DM Serif Display',serif;font-style:italic;font-size:64px;letter-spacing:-.01em}}
      .wm b{{color:#c9a84c;font-weight:400}}
      .unter{{position:absolute;left:76px;top:250px;font-size:26px;font-weight:600;color:#e4e7ef}}
      .strich{{position:absolute;left:76px;top:304px;width:56px;height:3px;background:#c9a84c}}
      .geraet{{position:absolute;right:70px;top:46px;width:260px;padding:6px;border-radius:38px;background:#0c1222;
        box-shadow:0 30px 60px rgba(0,0,0,.5),0 0 0 1.5px rgba(255,255,255,.14);transform:rotate(-4deg)}}
      .geraet img{{display:block;width:100%;border-radius:32px}}
    </style></head><body><div class="wm">dies<b>.</b>das<b>.</b>düsseldorf</div>
    <div class="unter">Was geht heute in Düsseldorf?</div><div class="strich"></div>
    <div class="geraet"><img src="{daten_url(QUELLE / 'ios' / '1-start.png')}"></div></body></html>""", wait_until="networkidle")
    s.evaluate("document.fonts.ready")
    ziel = ZIEL / "google-grafik-1024x500.png"; s.screenshot(path=str(ziel)); ohne_alpha(ziel)
    print(ziel.name, Image.open(ziel).size)
    b.close()
# Symbol 512 x 512 für Google aus dem iOS-Symbol (1024)
ziel = ZIEL / "google-symbol-512.png"
Image.open(SYMBOL).convert("RGB").resize((512, 512), Image.LANCZOS).save(ziel, optimize=True)
print(ziel.name, Image.open(ziel).size)
