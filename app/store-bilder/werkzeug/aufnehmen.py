"""Store-Bilder, Schritt 1: App-Bildschirme von der Live-Seite aufnehmen, je Plattform (ios | android).
App-Kennung im User-Agent, Statusleiste nachgestellt, Startanimation, Rundgang und Hinweise als gesehen markiert.
Merken nur im Gerätespeicher (kein Konto, nichts auf dem Server). Aufruf: aufnehmen.py <ordner> <ios|android>"""
import sys, time
from playwright.sync_api import sync_playwright
ORDNER, PLATTFORM = sys.argv[1], sys.argv[2]
URL = "https://diesdas.events"
if PLATTFORM == "ios":
    UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 DiesDasApp/1.0.0 (ios)"
    GROESSE, FAKTOR, OBEN = {"width": 393, "height": 852}, 3, 59          # iPhone 16: 1179 x 2556
else:
    UA = "Mozilla/5.0 (Linux; Android 16; Redmi) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 DiesDasApp/1.0.0 (android)"
    GROESSE, FAKTOR, OBEN = {"width": 432, "height": 768}, 2.5, 32        # 1080 x 1920 (Google-Empfehlung)
VORAB = """
try {
  sessionStorage.setItem('ddd-app-kaltstart', '1');
  localStorage.setItem('ddd_rundgang', '1');
  localStorage.setItem('ddd_konto_hinweis', String(Date.now()));
  localStorage.setItem('ddd-push-kasten-weg', '1');
  localStorage.setItem('ddd_theme', 'light');
  localStorage.setItem('ddd-merkliste', '["46515cb9-a18f-4dbc-9d01-4da850747076", "226c8c27-006f-47af-9e75-15a12f15e0ad", "348825d6-8ba3-4e38-ae2f-ad499b03ab71", "37e8f0df-ee9f-42f4-b670-a5bcb0bd45cf"]');
} catch (e) {}
"""
IOS_LEISTE = """<span>9:41</span><span class="r">
 <svg width="19" height="12" viewBox="0 0 19 12" fill="#fff"><rect x="0" y="8" width="3.2" height="4" rx="1"/><rect x="5" y="5.5" width="3.2" height="6.5" rx="1"/><rect x="10" y="3" width="3.2" height="9" rx="1"/><rect x="15" y="0" width="3.2" height="12" rx="1"/></svg>
 <svg width="17" height="12" viewBox="0 0 17 12" fill="#fff"><path d="M8.5 2.4c2.3 0 4.4.9 6 2.4l1.2-1.2A10.2 10.2 0 0 0 8.5.7 10.2 10.2 0 0 0 1.3 3.6l1.2 1.2a8.5 8.5 0 0 1 6-2.4zm0 3.4c1.4 0 2.6.5 3.6 1.4l1.2-1.2a6.8 6.8 0 0 0-9.6 0l1.2 1.2c1-.9 2.2-1.4 3.6-1.4zm0 3.4c.5 0 1 .2 1.3.5L8.5 11 7.2 9.7c.3-.3.8-.5 1.3-.5z"/></svg>
 <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="#fff" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2" fill="#fff"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="#fff" fill-opacity=".4"/></svg></span>"""
ANDROID_LEISTE = """<span>9:41</span><span class="r">
 <svg width="14" height="14" viewBox="0 0 14 14" fill="#fff"><path d="M7 12.5 0 3.6A11.4 11.4 0 0 1 7 1.2c2.7 0 5.1.9 7 2.4z"/></svg>
 <svg width="14" height="14" viewBox="0 0 14 14" fill="#fff"><path d="M13 13H1L13 1z"/></svg>
 <svg width="8" height="14" viewBox="0 0 8 14" fill="#fff"><rect x="2.5" y="0" width="3" height="1.5" rx=".5"/><rect x="0" y="1.5" width="8" height="12.5" rx="1.3"/></svg></span>"""
CSS_IOS = "#sb{height:54px;padding:6px 30px 0 46px;font:600 17px/1 -apple-system,'SF Pro Text',Inter,system-ui,sans-serif}"
CSS_ANDROID = "#sb{height:32px;padding:0 16px 0 20px;font:500 14px/1 Roboto,Inter,system-ui,sans-serif}"
STATUSLEISTE = """
((oben, css, inhalt) => {
  const st = document.createElement('style');
  st.textContent = `html[data-app][data-app]{--app-oben:${oben}px}
    #sb{position:fixed;top:0;left:0;right:0;z-index:99999;display:flex;align-items:center;justify-content:space-between;color:#fff;pointer-events:none}
    #sb svg{display:block} #sb .r{display:flex;gap:6px;align-items:center} ${css}
    .merk-hinweis,.rundgang,.rundgang-hinweis,.ladebalken,.toast{display:none!important}`;
  document.head.appendChild(st);
  const sb = document.createElement('div'); sb.id = 'sb'; sb.innerHTML = inhalt; document.body.appendChild(sb);
})
"""
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(user_agent=UA, viewport=GROESSE, device_scale_factor=FAKTOR, is_mobile=True, has_touch=True,
                        color_scheme="light", locale="de-DE", timezone_id="Europe/Berlin")
    ctx.add_init_script(VORAB)
    s = ctx.new_page()
    leiste = (OBEN, CSS_IOS if PLATTFORM == "ios" else CSS_ANDROID, IOS_LEISTE if PLATTFORM == "ios" else ANDROID_LEISTE)
    def zeigen(pfad, name, rollen=0, css=""):
        try:
            s.goto(URL + pfad, wait_until="networkidle", timeout=90000)
        except Exception as e:
            print("Laden unvollständig:", pfad, e)
        time.sleep(1.5)
        s.evaluate(f"{STATUSLEISTE}({leiste[0]}, {leiste[1]!r}, {leiste[2]!r})")
        if css:
            s.add_style_tag(content=css)
        if rollen:
            s.evaluate(f"window.scrollTo(0, {rollen})")
        time.sleep(1.5)
        s.wait_for_load_state("networkidle")
        s.evaluate("Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 8000) })))")
        time.sleep(0.8)
        s.screenshot(path=f"{ORDNER}/{name}.png")
        print(name, s.evaluate("location.pathname"))
    # Merkliste füllen: auf der Wochenend-Seite die ersten vier Herzen (nur Gerätespeicher)
    s.goto(URL + "/wochenende", wait_until="networkidle", timeout=90000); time.sleep(1)
    n = s.evaluate("""() => { const h = [...document.querySelectorAll('main button.herz[aria-pressed="false"]')].slice(0, 4);
                       h.forEach(x => x.click()); return h.length }""")
    time.sleep(1)
    print("gemerkt:", n, s.evaluate("localStorage.getItem('ddd-merkliste')"))
    zeigen("/", "1-start")
    zeigen("/wochenende", "2-wochenende")
    zeigen(sys.argv[3] if len(sys.argv) > 3 else "/event/musik/lisi-laedt-ein-weihnachtskonzert-schloss-benrath-2026-12-17", "3-event")
    zeigen("/guides", "4-guides")
    zeigen("/merkliste", "5-merkliste", css=".konto-hinweis{display:none!important}")
    zeigen("/konto", "6-profil")
    b.close()
