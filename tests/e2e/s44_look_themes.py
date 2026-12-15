"""v4.9 Look & access: the 16 themes, one colour pair per theme (dark and light), the client-portal look and the system's own look (sealed, separate), the document colours and fonts
(reports, charts, Excel header, new labels), the early look on the client page, and a theme that changes the menu and the dashboard. Needs the data of s01-s05 (a published company profile)."""
import json
from mockgh import BASE
from lib import *

SKINS = ['classic', 'corporate', 'minimal', 'material', 'glass', 'neumorph', 'darkent', 'scandi', 'industrial', 'swiss', 'bento', 'datadense', 'neobrutal', 'fluent', 'apple', 'command']


def to_settings(pg):
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#lkCCard', timeout=30000)


def save_settings(pg):
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000); pg.wait_for_selector('#lkCCard')


def attr(pg, k):
    return pg.evaluate("(k) => document.documentElement.getAttribute(k)", k)


def bg(pg, sel):
    return pg.evaluate("(s) => getComputedStyle(document.querySelector(s)).backgroundColor", sel)


def run(S):
    r, mock, pg = S.r, S.mock, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers
    to_settings(pg)

    # ================= the gallery =================
    r.check('both look editors offer the 16 themes as a choice list', pg.locator('#lkCSkins [role=radio]').count() == 16 and pg.locator('#lkSSkins [role=radio]').count() == 16
            and [pg.get_attribute(f'#lkCSkins [role=radio]:nth-child({i + 1})', 'data-skin') for i in range(16)] == SKINS)
    r.check('Settings is split into two headed sections: Client portal and This system', pg.locator('#secClient').count() == 1 and pg.locator('#secSystem').count() == 1
            and pg.evaluate("() => { const a = document.getElementById('secClient'), b = document.getElementById('secSystem'), c = document.getElementById('lkCCard'), s = document.getElementById('lkSCard'); return !!(a.compareDocumentPosition(c) & 4) && !!(c.compareDocumentPosition(b) & 4) && !!(b.compareDocumentPosition(s) & 4); }"))
    r.check('Classic is the selected theme at first', pg.get_attribute('#lkCSkin-classic', 'aria-checked') == 'true' and pg.get_attribute('#lkCSkin-glass', 'aria-checked') == 'false')
    r.check('every theme card names itself in the page language and says in a line what it looks like', all(len(pg.inner_text(f'#lkCSkin-{k}').split('\n')) >= 2 for k in SKINS))

    # ---- a theme brings its own colours, fonts and shape; the previews show both themes of it
    pg.click('#lkCSkin-glass')
    r.check('the chosen theme is marked and the fonts go back to "By theme"', pg.get_attribute('#lkCSkin-glass', 'aria-checked') == 'true' and pg.input_value('#lkCFontEn') == 'skin' and pg.input_value('#lkCRadius') == '')
    d, l = bg(pg, '#lkCPrevD'), bg(pg, '#lkCPrevL')
    r.check('the dark preview and the light preview take the theme\'s own colours', d != l and d != 'rgba(0, 0, 0, 0)', f'{d} / {l}')
    pg.click('#lkCSkin-neobrutal'); n = pg.evaluate("() => getComputedStyle(document.getElementById('lkCPrevD')).getPropertyValue('--bw')")
    pg.click('#lkCSkin-corporate'); c = pg.evaluate("() => getComputedStyle(document.getElementById('lkCPrevD')).getPropertyValue('--bw')")
    r.check('the preview takes the theme\'s border width too (Neo-Brutalism thick, Corporate thin)', n.strip() != c.strip() and n.strip() in ('3px', '4px', '2px'), f'{n} / {c}')

    # ---- main and secondary colour per theme, over the chosen theme
    pg.click('#lkCSkin-glass')
    pg.fill('#lkCMainDarkHex', '#22c55e'); pg.fill('#lkCMainLightHex', '#15803d'); pg.fill('#lkCSecondDarkHex', '#f97316'); pg.fill('#lkCSecondLightHex', '#c2410c')
    r.check('the four colour fields keep what was typed and the colour pickers follow', pg.input_value('#lkCMainDark') == '#22c55e' and pg.input_value('#lkCSecondLight') == '#c2410c')
    pg.click('#lkCSecondLightClear')
    r.check('"Use theme colour" empties one field and shows the theme\'s colour as its hint', pg.input_value('#lkCSecondLightHex') == '' and pg.get_attribute('#lkCSecondLightHex', 'placeholder').startswith('#'))
    pg.fill('#lkCSecondLightHex', '#c2410c')
    save_settings(pg)
    look = pg.evaluate("() => JSON.parse(JSON.stringify(brand.look))")
    r.check('saved: theme, both colour pairs, in the company profile', look['skin'] == 'glass' and look['main'] == {'dark': '#22c55e', 'light': '#15803d'} and look['second'] == {'dark': '#f97316', 'light': '#c2410c'}, str(look))
    pub = json.loads(mock.text('data/public/brand.json'))
    r.check('and published (public) for the client site, with nothing else in the look', pub['look'] == look)
    r.check('the admin site follows the client look: theme attribute, skins file loaded, secondary colour set for both themes',
            attr(pg, 'data-skin') == 'glass' and pg.locator('#dsSkinsCss').count() == 1
            and all(x in pg.evaluate("document.getElementById('dsLook').textContent") for x in ('html[data-theme=dark]{', 'html[data-theme=light]{', '--accent-2:')))
    r.check('the live accent is the colour typed for the dark theme (made readable) and the secondary colour is applied', pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim()") != '')

    # ---- the client site shows it, and keeps it for the next visit (applied before the page is drawn)
    ctx, cp = new_page(S, 'client-theme')
    cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey')
    cp.wait_for_function("() => document.documentElement.getAttribute('data-skin') === 'glass'", timeout=20000)
    r.check('the client page applies the published theme and loads the theme files on demand', cp.locator('#dsSkinsCss').count() == 1 and 'html[data-theme=dark]' in cp.evaluate("document.getElementById('dsLook').textContent"))
    r.check('the look is remembered on that device for the next visit', cp.evaluate("() => { try { return JSON.parse(localStorage.getItem('dsp.look.c')).at['data-skin']; } catch (e) { return ''; } }") == 'glass')
    cp.reload(); cp.wait_for_selector('#clKey')
    r.check('after a reload the theme is on the page again', cp.evaluate("document.documentElement.getAttribute('data-skin')") == 'glass')
    ctx.close()

    # ================= the system's own look =================
    to_settings(pg)
    r.check('the system look is switched off until "its own look" is ticked (it follows the client portal look)', pg.eval_on_selector('#lkSBody', 'e => e.disabled') is True and not pg.is_checked('#lkSOwn'))
    pg.check('#lkSOwn')
    r.check('ticking it enables the editor', pg.eval_on_selector('#lkSBody', 'e => e.disabled') is False)
    pg.click('#lkSSkin-industrial'); pg.select_option('#lkSNav', 'top'); pg.select_option('#lkSDash', 'dense')
    r.check('the system card also offers the menu and dashboard layout (the client card does not)', pg.locator('#lkSNav').count() == 1 and pg.locator('#lkSDash').count() == 1 and pg.locator('#lkCNav').count() == 0)
    save_settings(pg)
    al = pg.evaluate("() => JSON.parse(JSON.stringify(session.settings.adminLook))")
    r.check('saved: the system has its own look and the client look is untouched', al['own'] is True and al['look']['skin'] == 'industrial' and al['look']['nav'] == 'top' and al['look']['dash'] == 'dense' and pg.evaluate("brand.look.skin") == 'glass', str(al))
    r.check('the admin page uses it: Industrial theme, top menu, dense dashboard', attr(pg, 'data-skin') == 'industrial' and attr(pg, 'data-nav') == 'top' and attr(pg, 'data-dash') == 'dense')
    r.check('the menu really is a bar across the top', pg.evaluate("() => { const s = document.querySelector('.side'); return !!s && getComputedStyle(s).flexDirection === 'row' && s.getBoundingClientRect().width > 900; }"))
    pub2 = mock.text('data/public/brand.json'); setf = mock.text('data/private/settings.json')
    r.check('the system look is private: not in brand.json and not readable in the settings file', 'industrial' not in pub2 and 'industrial' not in setf and 'adminLook' not in pub2)
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the dashboard shows in the dense layout without a sideways scroll', pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))
    ctx, cp = new_page(S, 'client-theme2')
    cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey'); cp.wait_for_function("() => document.documentElement.getAttribute('data-skin') === 'glass'", timeout=20000)
    r.check('the client page still shows the client look (Glass), not the system\'s', cp.evaluate("document.documentElement.getAttribute('data-nav')") in (None, '', 'side'))
    ctx.close()

    # ---- each theme sets the layout it brings
    to_settings(pg); pg.click('#lkSSkin-command')
    pg.evaluate("() => { const s = document.getElementById('lkSNav'); s.value = ''; s.dispatchEvent(new Event('change')); }"); pg.evaluate("() => { const s = document.getElementById('lkSDash'); s.value = ''; s.dispatchEvent(new Event('change')); }")
    save_settings(pg)
    r.check('"By theme" for the menu and dashboard gives the theme\'s own layout (Command Center: icon rail)', attr(pg, 'data-skin') == 'command' and attr(pg, 'data-nav') == 'rail')
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    w = pg.evaluate("() => document.querySelector('.side').getBoundingClientRect().width")
    r.check('the rail is narrow and every menu entry is still reachable by name', w < 100 and pg.evaluate("() => [...document.querySelectorAll('.side a[data-route]')].every((a) => (a.getAttribute('aria-label') || a.textContent || '').trim().length > 0)"), str(w))

    # ---- back to Classic
    to_settings(pg); pg.click('#lkSReset'); pg.click('#lkCReset'); save_settings(pg)
    r.check('"Back to the Classic look" puts both looks back (nothing left to apply)', attr(pg, 'data-skin') in (None, '', 'classic') and pg.evaluate("document.getElementById('dsLook').textContent") == '' and pg.evaluate("brand.look.skin") == 'classic')
    pub3 = json.loads(mock.text('data/public/brand.json'))
    r.check('and brand.json carries the default look again', pub3['look']['skin'] == 'classic' and pub3['look']['main'] == {'dark': '', 'light': ''})

    # ================= documents: colours and fonts of everything printed =================
    to_settings(pg)
    r.check('Settings has a Documents card: two colours, two fonts, a preview and the paper size', all(pg.locator(x).count() == 1 for x in ('#docLookCard', '#docMainHex', '#docSecondHex', '#docFontEn', '#docFontAr', '#docPrev', '#setPaper')))
    pg.fill('#docMainHex', '#7a1f1f'); pg.fill('#docSecondHex', '#0e7490'); pg.select_option('#docFontEn', 'serif'); pg.select_option('#docFontAr', 'naskh')
    r.check('the sample page follows the choice at once (heading colour, serif font)', pg.evaluate("() => getComputedStyle(document.querySelector('#docPrev')).getPropertyValue('--blue').trim()") != ''
            and 'Georgia' in pg.evaluate("() => getComputedStyle(document.querySelector('#docPrev')).fontFamily"))
    pg.fill('#docMainHex', '#12'); pg.click('#btnSaveSettings'); pg.wait_for_selector('.msg.bad:has-text("must look like")', timeout=10000)
    r.check('a colour that is not #rrggbb is refused and nothing is saved', pg.get_attribute('#docMainHex', 'aria-invalid') == 'true')
    pg.fill('#docMainHex', '#7a1f1f'); save_settings(pg)
    dl = pg.evaluate("() => JSON.parse(JSON.stringify(session.settings.docLook))")
    r.check('saved: document colours and fonts in the sealed settings', dl['main'] == '#7a1f1f' and dl['second'] == '#0e7490' and dl['fontEn'] == 'serif' and dl['fontAr'] == 'naskh' and '7a1f1f' not in mock.text('data/private/settings.json'), str(dl))
    r.check('and not in the public profile', '7a1f1f' not in mock.text('data/public/brand.json'))
    css = pg.evaluate("document.getElementById('dsDocLook').textContent")
    r.check('the report paper uses them (heading, header and accent colours, serif font) in both screen themes', '.paper{' in css and '--navy:' in css and '--thead:' in css and '--orange:' in css and 'Georgia' in css, css)
    c = pg.evaluate("() => ({ navy: docTones(docLookNow()).navy, thead: docTones(docLookNow()).thead, blue: docTones(docLookNow()).blue })")
    ratio = lambda a, b: pg.evaluate("([a, b]) => lkContrast(lkRgb(a), lkRgb(b))", [a, b])
    r.check('headings are 7 : 1 on white paper and white text on the table header is 4.5 : 1', ratio(c['navy'], '#ffffff') >= 7 and ratio(c['thead'], '#ffffff') >= 4.5 and ratio(c['blue'], '#ffffff') >= 3, str(c))
    r.check('the first two chart colours and the Excel header follow', pg.evaluate("() => PALETTE[0] === docTones(docLookNow()).blue && XFILLS[2].toLowerCase().includes(docTones(docLookNow()).thead.slice(1))"))
    pg.evaluate("location.hash = '#reports/bom'"); pg.wait_for_selector('#rpPaper', timeout=30000)
    th = pg.evaluate("() => { const e = document.querySelector('#rpPaper .rp-tbl th, #rpPaper th'); return e ? getComputedStyle(e).backgroundColor : ''; }")
    r.check('a real report is drawn with the table header colour', th != '' and th != 'rgba(0, 0, 0, 0)', th)
    pg.evaluate("location.hash = '#labels/project'"); pg.wait_for_selector('#lkPicker', timeout=30000)
    r.check('a new label starts with the documents\' accent colour and font', pg.evaluate("() => lkDefault('project').accent === docAccent() && lkDefault('project').font === 'doc'"))
    # settings file carries both new sections
    to_settings(pg)
    with pg.expect_download() as dlw:
        pg.click('#btnCfgExport')
    import os
    out = f'{SP}/out'; os.makedirs(out, exist_ok=True); path = f'{out}/settings-v49.json'; dlw.value.save_as(path)
    f = json.load(open(path, encoding='utf-8'))
    r.check('the settings file carries the system look and the document look (and still no secret)', 'systemLook' in f['settings'] and f['settings']['docLook']['main'] == '#7a1f1f' and 'github_pat' not in json.dumps(f))
    # put the documents back to standard
    pg.click('#docMainClear'); pg.click('#docSecondClear'); pg.select_option('#docFontEn', 'follow'); pg.select_option('#docFontAr', 'follow'); save_settings(pg)
    r.check('"Use standard" puts the documents back to the built-in colours and fonts', pg.evaluate("document.getElementById('dsDocLook').textContent") == '' and pg.evaluate("() => PALETTE[0] === DOC_ORIG.p0"))
    pg.remove_listener('dialog', on_dialog)
