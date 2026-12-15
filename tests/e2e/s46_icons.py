"""v4.9 Look & access: the system's icons. Icon style (line weight) and size for every icon of the admin site and of the client page, a different icon for each menu entry from a library of about 70,
the choice kept in the sealed settings (system) or published with the company profile (client page), bad values refused, English and Arabic icon names. Needs the data of s01-s05."""
import json
from mockgh import BASE
from lib import *


SAME_JS = "const same = (el, k) => { const s = document.createElement('span'); s.innerHTML = ICONS[k]; return !!el && el.innerHTML === s.innerHTML; };"    # an SVG read back from the page is written out again by the browser: compare like with like


def to_settings(pg):
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#lkSCard', timeout=30000)


def save_settings(pg):
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000); pg.wait_for_selector('#lkSCard')


def run(S):
    r, mock, pg = S.r, S.mock, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers
    to_settings(pg)

    # ================= the library =================
    lib = pg.evaluate("() => ({ n: ICON_PICK.length, ok: ICON_PICK.every((k) => typeof ICONS[k] === 'string' && ICONS[k].indexOf('<svg') === 0), en: ICON_PICK.every((k) => !!I18N.en['ico.' + k]), ar: ICON_PICK.every((k) => !!I18N.ar['ico.' + k]), dup: new Set(ICON_PICK).size !== ICON_PICK.length })")
    r.check('the icon library has about 70 icons, each drawn as an SVG, named in English and in Arabic, none listed twice', lib['n'] >= 60 and lib['ok'] and lib['en'] and lib['ar'] and not lib['dup'], str(lib))
    bad = pg.evaluate("() => normLook({ icons: { dashboard: '<script>', 'a b': 'bell', inventory: 'wrench', settings: 'bell;x', staff: 'UPPER', audit: 'history' }, icStyle: 'huge', icSize: 'xl' })")
    r.check('wrong icon names, wrong style and wrong size are dropped, good ones kept', bad['icons'] == {'inventory': 'wrench', 'audit': 'history'} and bad['icStyle'] == '' and bad['icSize'] == '', str(bad))

    # ================= the system's own icons =================
    n_menu = pg.evaluate("() => NAV.reduce((a, g) => a + g.items.length, 0)")
    pg.check('#lkSOwn')
    r.check('the system card lists every menu entry with its icon on show and a list of icons to take instead', pg.locator('#lkSIcons .lkic').count() == n_menu and pg.locator('#lkSIcons .lkic .ico svg').count() == n_menu and pg.locator('#lkSIc-dashboard option').count() == lib['n'] + 1)
    r.check('every icon list has a name for screen readers', pg.evaluate("() => [...document.querySelectorAll('#lkSIcons select')].every((s) => (s.getAttribute('aria-label') || '').length > 1)"))
    r.check('the client card has the icon style and size but not the per-entry list', pg.locator('#lkCIcStyle').count() == 1 and pg.locator('#lkCIcSize').count() == 1 and pg.locator('#lkCIcons').count() == 0)
    pg.select_option('#lkSIcStyle', 'bold'); pg.select_option('#lkSIcSize', 'lg'); pg.select_option('#lkSIc-dashboard', 'bell'); pg.select_option('#lkSIc-inventory', 'wrench')
    r.check('the preview takes the style and size, and the entry shows its new icon at once', pg.get_attribute('#lkSPrevD', 'data-ics') == 'bold' and pg.get_attribute('#lkSPrevD', 'data-icz') == 'lg'
            and pg.evaluate("() => { " + SAME_JS + " return same(document.querySelector('#lkSIc-dashboard').closest('label').querySelector('.lkic-pv .ico'), 'bell'); }"))
    r.check('in the preview, bold icons are drawn heavier than the default', pg.evaluate("() => parseFloat(getComputedStyle(document.querySelector('#lkSPrevD .ico svg')).strokeWidth)") > 2.5)
    save_settings(pg)
    al = pg.evaluate("() => JSON.parse(JSON.stringify(session.settings.adminLook.look))")
    r.check('saved in the sealed settings: style, size and the two chosen icons', al['icStyle'] == 'bold' and al['icSize'] == 'lg' and al['icons'] == {'dashboard': 'bell', 'inventory': 'wrench'}, str(al))
    r.check('not in the public profile', 'bell' not in mock.text('data/public/brand.json') and 'wrench' not in mock.text('data/public/brand.json') and 'bell' not in mock.text('data/private/settings.json'))
    r.check('the admin page carries the choice (icon style and size attributes)', pg.evaluate("document.documentElement.getAttribute('data-ics')") == 'bold' and pg.evaluate("document.documentElement.getAttribute('data-icz')") == 'lg')
    r.check('the menu was drawn again with the chosen icons, and the others stay', pg.evaluate("() => { " + SAME_JS + " const q = (r) => document.querySelector('.side a[data-route=' + r + '] .ico'); return same(q('dashboard'), 'bell') && same(q('inventory'), 'wrench') && same(q('settings'), 'sliders'); }"))
    sz = pg.evaluate("() => { const s = document.querySelector('.side a[data-route=dashboard] .ico svg'), c = getComputedStyle(s); return [parseFloat(c.width), parseFloat(c.strokeWidth)]; }")
    r.check('large and bold: the menu icons are 23 px wide with a heavy line', sz[0] == 23 and sz[1] >= 2.7, str(sz))
    r.check('every menu entry keeps its name (the icon never replaces the text)', pg.evaluate("() => [...document.querySelectorAll('.side a[data-route]')].every((a) => a.textContent.trim().length > 1 && a.getAttribute('title'))"))
    r.check('the tap target of a menu entry is still at least 44 px', pg.evaluate("() => [...document.querySelectorAll('.side a[data-route]')].every((a) => a.getBoundingClientRect().height >= 44)"))

    # ---- thin and small, in the icon rail
    to_settings(pg); pg.select_option('#lkSIcStyle', 'soft'); pg.select_option('#lkSIcSize', 'sm'); pg.select_option('#lkSNav', 'rail'); save_settings(pg)
    sz = pg.evaluate("() => { const s = document.querySelector('.side a[data-route=dashboard] .ico svg'), c = getComputedStyle(s); return [parseFloat(c.width), parseFloat(c.strokeWidth)]; }")
    r.check('thin and small: 15 px icons with a thin line', sz[0] == 15 and sz[1] <= 1.6, str(sz))
    r.check('in the icon rail the entries are still buttons with a name and nothing sticks out sideways', pg.evaluate("() => document.querySelector('.side').getBoundingClientRect().width < 100 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the dashboard icons follow the same style', pg.evaluate("() => parseFloat(getComputedStyle(document.querySelector('#app .ico svg')).strokeWidth)") <= 1.6)

    # ---- Arabic names
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'ar'"); to_settings(pg)
    r.check('in Arabic the icon lists are named in Arabic', 'جرس' in pg.inner_text('#lkSIc-dashboard') and 'خط' in pg.inner_text('#lkSIcStyle') and 'Bell' not in pg.inner_text('#lkSIc-dashboard'))
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'en'"); to_settings(pg)

    # ---- back to the default icons
    pg.click('#lkSIcReset')
    r.check('"Default icons" empties the style, size and every chosen icon', pg.input_value('#lkSIcStyle') == '' and pg.input_value('#lkSIcSize') == '' and pg.input_value('#lkSIc-dashboard') == '' and pg.evaluate("() => session.settings.adminLook.look.icons.dashboard") == 'bell')
    pg.select_option('#lkSNav', ''); save_settings(pg)
    r.check('saved: the menu has its own icons again and no icon attributes remain', pg.evaluate("() => { " + SAME_JS + " return same(document.querySelector('.side a[data-route=dashboard] .ico'), 'home'); }") and pg.evaluate("document.documentElement.getAttribute('data-ics')") is None
            and pg.evaluate("() => session.settings.adminLook.look.icons") == {})

    # ================= the client page =================
    to_settings(pg); pg.select_option('#lkCIcStyle', 'bold'); pg.select_option('#lkCIcSize', 'lg'); save_settings(pg)
    pub = json.loads(mock.text('data/public/brand.json'))
    r.check('the client page\'s icon style and size are published with the company profile', pub['look']['icStyle'] == 'bold' and pub['look']['icSize'] == 'lg' and pub['look']['icons'] == {})
    ctx, cp = new_page(S, 'client-icons')
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.wait_for_function("() => document.documentElement.getAttribute('data-ics') === 'bold'", timeout=20000)
    z = cp.evaluate("() => { const s = document.querySelector('.home .step-card .ico svg, .homehero .si .ico svg, .ico svg'), c = getComputedStyle(s); return [parseFloat(c.width), parseFloat(c.strokeWidth)]; }")
    r.check('the client page draws its icons larger and heavier', z[0] == 18 and z[1] >= 2.7, str(z))
    r.check('the client page loaded the icon files on demand and made no api.github.com call', cp.evaluate("!!document.querySelector('script[src*=\"icons-more\"]')") and not [x for x in mock.reqlog if x[0] == 'client-icons' and 'api.github.com' in x[2]])
    ctx.close()
    to_settings(pg); pg.select_option('#lkCIcStyle', ''); pg.select_option('#lkCIcSize', ''); save_settings(pg)
    r.check('and back to the default for the client page', json.loads(mock.text('data/public/brand.json'))['look']['icStyle'] == '')
    pg.remove_listener('dialog', on_dialog)
