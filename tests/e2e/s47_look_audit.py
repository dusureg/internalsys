"""v4.9 Look & access: every theme on every screen it can change. The 16 themes (Classic, Corporate, Minimalist, Material, Glassmorphism, Neumorphism, Dark Enterprise, Scandinavian, Industrial, Swiss,
Bento, Data-Dense, Neo-Brutalism, Fluent, Apple, Command Center) in the dark and the light theme, with the same rules as s20_audit (names on every control, tap targets, contrast, no sideways scroll):
the admin site (dashboard, client editor, Settings with the theme editor) on a desktop and a phone, and the client site (search, found client, opened project) on a phone and a desktop, in English and Arabic.
It also checks the palettes themselves: for every theme and both modes, the main colour as text on its own surface and white text on the main button reach 4.5 : 1.
Needs the data of s01-s05 (a published client and projects)."""
from mockgh import BASE
from lib import *
from s20_audit import AUDIT_JS, HARD

SKINS = ['classic', 'corporate', 'minimal', 'material', 'glass', 'neumorph', 'darkent', 'scandi', 'industrial', 'swiss', 'bento', 'datadense', 'neobrutal', 'fluent', 'apple', 'command']
AR_SKINS = SKINS                                                                                        # Arabic has no letter spacing or capitals: it is checked in every theme too


def set_mode(pg, lang, theme):
    if pg.evaluate('document.documentElement.lang') != lang:
        pg.click('#btnLang'); pg.wait_for_function(f"() => document.documentElement.lang === '{lang}'")
    if pg.evaluate("document.documentElement.getAttribute('data-theme')") != theme:
        pg.click('#btnTheme'); pg.wait_for_function(f"() => document.documentElement.getAttribute('data-theme') === '{theme}'")


def run(S):
    r, pg, cid = S.r, S.admin, S.cid
    findings, looked = {}, []

    def record(key, res):
        for rule, items in res.items():
            findings.setdefault(rule, {}).setdefault(key, []).extend(items)

    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers

    # ================= the palettes: contrast of every theme, both modes =================
    pal = pg.evaluate("""async () => {
      await lookLoadSkins(); const out = [];
      for (const id of LOOK_SKIN_IDS) for (const m of ['dark', 'light']) {
        const sf = skinSurfaces(id, m), own = skinColours(id, m), tn = lookTones(own[0], m, sf), sec = lookSecond(own[1]);
        const c = (a, b) => lkContrast(lkRgb(a), lkRgb(b));
        out.push({ id, m, text: c(tn.text, sf.card || sf[0] || '#000000'), btn: c(tn.btn, tn.fg), btnDark: c(tn.btnDark, tn.fg), exact: tn.btn === own[0] && sec === own[1], sec: c(sec, lookSecondInk(sec)) });
      }
      return out; }""")
    low = [(x['id'], x['m'], round(min(x['text'], x['btn'], x['btnDark'], x['sec']), 2)) for x in pal if min(x['text'], x['btn'], x['btnDark'], x['sec']) < 4.5]
    r.check(f'every theme palette: the main and secondary colour are used exactly, the text on the button and on the secondary fill (black or white) and the main colour as text on its own surface reach 4.5 : 1 in both modes ({len(pal)} checked)', len(pal) == 32 and not low and all(x['exact'] for x in pal), str(low))

    # ================= the admin site =================
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    combos = [('desktop', (1280, 800), 'en', 'dark'), ('desktop', (1280, 800), 'en', 'light'), ('phone', (360, 740), 'en', 'dark'), ('phone', (360, 740), 'en', 'light'),
              ('desktop', (1280, 800), 'ar', 'dark'), ('desktop', (1280, 800), 'ar', 'light'), ('phone', (360, 740), 'ar', 'dark')]
    for vpn, vp, lang, theme in combos:
        pg.set_viewport_size({'width': vp[0], 'height': vp[1]}); set_mode(pg, lang, theme); phone = vp[0] < 700
        for sk in (SKINS if lang == 'en' else AR_SKINS):
            pg.evaluate("""async (sk) => { await lookLoadSkins(); session.settings.adminLook = { own: true, look: Object.assign(LOOK_DEFAULT(), { skin: sk }) }; applyBrand(); }""", sk)
            pg.wait_for_function("(sk) => document.documentElement.getAttribute('data-skin') === (sk === 'classic' ? null : sk)", arg=sk, timeout=15000)
            for name, h, sel in (('dashboard', '#dashboard', '#btnNewClient'), ('editor', f'#manage/{cid}', '#accCard'), ('settings', '#settings', '#lkSCard')):
                pg.evaluate(f'location.hash = "{h}"'); pg.wait_for_selector(sel, timeout=40000)
                pg.evaluate("document.querySelectorAll('.toast').forEach((e) => e.remove())"); pg.wait_for_timeout(250)
                key = f'admin|{vpn}|{lang}|{theme}|{sk}|{name}'; looked.append(key); record(key, pg.evaluate(AUDIT_JS, {'phone': phone}))
    pg.evaluate("session.settings.adminLook = null; applyBrand();")
    pg.set_viewport_size({'width': 1280, 'height': 900}); set_mode(pg, 'en', 'dark'); pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')

    # ================= the client site =================
    ccombos = [('phone', (360, 740), 'en', 'dark'), ('phone', (360, 740), 'en', 'light'), ('phone', (360, 740), 'ar', 'dark'), ('phone', (360, 740), 'ar', 'light'), ('desktop', (1280, 800), 'en', 'dark')]
    for vpn, vp, lang, theme in ccombos:
        ctx, cp = new_page(S, f'client-look-{vpn}-{lang}-{theme}'); cp.set_viewport_size({'width': vp[0], 'height': vp[1]}); phone = vp[0] < 700
        cp.goto(BASE); cp.wait_for_selector('#clQ'); set_mode(cp, lang, theme)

        def apply(sk):
            cp.evaluate("""async (sk) => { await lookLoadSkins(); brand = Object.assign({}, brand, { look: Object.assign(LOOK_DEFAULT(), { skin: sk }) }); applyBrand(); }""", sk)
            cp.wait_for_function("(sk) => document.documentElement.getAttribute('data-skin') === (sk === 'classic' ? null : sk)", arg=sk, timeout=15000); cp.wait_for_timeout(200)

        def audit(sk, name):
            key = f'client|{vpn}|{lang}|{theme}|{sk}|{name}'; looked.append(key); record(key, cp.evaluate(AUDIT_JS, {'phone': phone}))

        cp.fill('#clQ', cid); cp.wait_for_selector('.result.found #btnOpen', timeout=30000)
        for sk in SKINS:
            apply(sk); audit(sk, 'found')
        cp.fill('#clQ', ''); cp.wait_for_timeout(300)
        for sk in SKINS:
            apply(sk); audit(sk, 'search')
        cp.fill('#clQ', cid); cp.wait_for_selector('.result.found #btnOpen', timeout=30000); cp.fill('#clKey', S.secret); cp.click('#btnOpen'); cp.wait_for_selector('#tapeBig', timeout=40000); cp.wait_for_timeout(400)
        for sk in SKINS:
            apply(sk); audit(sk, 'portal')
        ctx.close()

    # ================= verdict =================
    n_admin, n_client = 16 * 3 * 4 + 16 * 3 * 3, 16 * 3 * 5
    r.check(f'every theme was looked at on every screen: {n_admin} admin and {n_client} client views', len([k for k in looked if k.startswith('admin')]) == n_admin and len([k for k in looked if k.startswith('client')]) == n_client and len(set(looked)) == len(looked), str(len(looked)))
    import json as _json, os as _os
    out = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '.out'); _os.makedirs(out, exist_ok=True)
    with open(_os.path.join(out, 's47-findings.json'), 'w') as fh: _json.dump(findings, fh, ensure_ascii=False, indent=1)
    for rule in HARD:
        places = findings.get(rule, {})
        r.check(f'all themes audit [{rule}]: none ({sum(len(v) for v in places.values())} found)', not places, '; '.join(f'{k}: {v[:2]}' for k, v in list(places.items())[:6]))
    pg.remove_listener('dialog', on_dialog)
