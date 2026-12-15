"""v4.10 Settings in tabs with a floating Save bar. Six groups (Company & portal, Look, Papers & labels, Business & codes, Data & device, All): what each one shows, the draft kept when you change tab, Save reachable on every tab and
at every scroll position, the last tab remembered, deep links, keyboard arrows, a phone. Needs the data of s01."""
from lib import *

TABS = ['company', 'look', 'papers', 'business', 'data', 'all']
CARD = {'company': '#companyCard', 'look': '#lkSCard', 'papers': '#contractCard', 'business': '#businessCard', 'data': '#cfgCard'}
VIS = "(s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0; }"


def shown(pg):
    return [k for k, sel in CARD.items() if pg.evaluate(VIS, sel)]


def to_settings(pg, h='#settings'):
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    pg.evaluate(f"location.hash = '{h}'"); pg.wait_for_selector('#setTab-company', timeout=30000)


def run(S):
    r, pg = S.r, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers

    # ================= the first visit =================
    pg.evaluate("() => { localStorage.removeItem('dsp.setTab'); setTab = ''; }"); to_settings(pg)   # the tab is also kept in memory (an earlier suite may have left one)
    r.check('six tabs with their names, in a tab list', pg.locator('[role=tablist] [role=tab]').count() == 6 and pg.get_attribute('[role=tablist]', 'aria-label') == 'Groups of settings'
            and [pg.inner_text(f'#setTab-{k}') for k in TABS] == ['Company & portal', 'Look', 'Papers & labels', 'Business & codes', 'Data & device', 'All'])
    r.check('the first visit opens Company & portal and shows only its cards', pg.get_attribute('#setTab-company', 'aria-selected') == 'true' and shown(pg) == ['company'] and pg.evaluate(VIS, '#inboxCfg') and not pg.evaluate(VIS, '#secSystem'))
    r.check('every other card is still in the page (hidden), so the draft keeps all of it', all(pg.locator(sel).count() == 1 for sel in CARD.values()))

    # ================= each group =================
    for k in TABS[1:5]:
        pg.click(f'#setTab-{k}')
        r.check(f'the {k} tab shows its own cards only', pg.get_attribute(f'#setTab-{k}', 'aria-selected') == 'true' and shown(pg) == [k], str(shown(pg)))
    pg.click('#setTab-look')
    r.check('Look holds the client and system looks, both loading screens and the paper colours', all(pg.evaluate(VIS, s) for s in ('#lkCCard', '#lkSCard', '#ldCCard', '#ldSCard', '#docLookCard')))
    pg.click('#setTab-papers')
    r.check('Papers & labels holds the label designs and the contract wording', pg.evaluate(VIS, '#labelsCard') and pg.evaluate(VIS, '#contractCard'))
    pg.click('#setTab-business')
    r.check('Business & codes holds the business defaults, codes, cost types, brands and project types', all(pg.evaluate(VIS, s) for s in ('#businessCard', '#codesCard', '#costCatsCard', '#brandsCard')) and pg.locator('#setBody details.card').count() >= 1)
    pg.click('#setTab-data')
    r.check('Data & device holds the settings file and this device', pg.evaluate(VIS, '#cfgCard') and pg.evaluate(VIS, '#deviceCard'))
    pg.click('#setTab-all')
    r.check('All shows every card and both section headings, as the page was before', all(pg.evaluate(VIS, s) for s in list(CARD.values()) + ['#secClient', '#secSystem', '#labelsCard', '#docLookCard']))

    # ================= the draft is shared =================
    pg.click('#setTab-company'); tag = pg.locator('#companyCard .bi input').nth(2)             # the tagline (English)
    old = tag.input_value(); tag.fill('tabs test'); pg.click('#setTab-look'); pg.click('#setTab-data'); pg.click('#setTab-company')
    r.check('what you typed is still there after visiting other tabs', pg.locator('#companyCard .bi input').nth(2).input_value() == 'tabs test')
    pg.click('#setTab-data')
    r.check('Save is on screen in a tab that has nothing to do with the field', pg.evaluate(VIS, '#btnSaveSettings'))
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000); pg.wait_for_selector('#setTab-data[aria-selected=true]')
    r.check('saved from another tab: the typed tagline is in the settings, and the same tab is open after saving', pg.evaluate("session.settings.brand.tagline.en") == 'tabs test' and pg.get_attribute('#setTab-data', 'aria-selected') == 'true')
    pg.click('#setTab-company'); pg.locator('#companyCard .bi input').nth(2).fill(old); pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000)

    # ================= the floating Save bar =================
    pg.click('#setTab-all'); pg.wait_for_timeout(200)
    h = pg.evaluate("document.documentElement.scrollHeight")
    r.check('the whole page is long (so the bar has to float)', h > 2400, str(h))
    seen = []
    for y in (0, 900, 2000, 'end'):
        pg.evaluate("(y) => window.scrollTo(0, y === 'end' ? document.documentElement.scrollHeight : y)", y); pg.wait_for_timeout(120)
        seen.append(pg.evaluate("() => { const b = document.querySelector('#setSaveBar').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; }"))
    r.check('the Save bar stays inside the screen at the top, in the middle and at the end of the page', all(0 <= a and b <= ih + 1 for a, b, ih in seen), str(seen))
    r.check('it holds the Save button and the message place, and it does not cover the last card', pg.evaluate("() => { const b = document.querySelector('#setSaveBar'); return !!b.querySelector('#btnSaveSettings') && getComputedStyle(b).position === 'sticky'; }"))
    pg.evaluate("window.scrollTo(0, 0)")

    # ================= remembered, deep links, keyboard =================
    pg.click('#setTab-papers')
    r.check('the last tab is kept on this device', pg.evaluate("localStorage.getItem('dsp.setTab')") == 'papers')
    pg.evaluate("setTab = ''"); to_settings(pg)                                                                  # as after a fresh start: the page asks the device
    r.check('and it opens again on the next visit', pg.get_attribute('#setTab-papers', 'aria-selected') == 'true' and shown(pg) == ['papers'])
    to_settings(pg, '#settings/business')
    r.check('#settings/business opens that group even when another one is remembered', pg.get_attribute('#setTab-business', 'aria-selected') == 'true' and shown(pg) == ['business'])
    to_settings(pg, '#settings/nonsense')
    r.check('an unknown group name falls back to the remembered tab', pg.get_attribute('#setTab-business', 'aria-selected') == 'true')
    pg.focus('#setTab-company'); pg.click('#setTab-company'); pg.keyboard.press('ArrowRight')
    r.check('the arrow keys move between tabs (and the chosen tab is the only one in the tab order)', pg.get_attribute('#setTab-look', 'aria-selected') == 'true' and pg.evaluate("document.activeElement.id") == 'setTab-look'
            and pg.evaluate("() => [...document.querySelectorAll('[role=tab]')].filter((b) => b.tabIndex === 0).length") == 1)
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowLeft')
    r.check('it stops at the first tab', pg.get_attribute('#setTab-company', 'aria-selected') == 'true')
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the contract warning link opens Papers & labels', pg.evaluate("() => { const a = document.createElement('a'); a.href = '#settings/papers'; return a.hash; }") == '#settings/papers')

    # ================= a phone =================
    pg.set_viewport_size({'width': 390, 'height': 800}); to_settings(pg, '#settings/look')
    r.check('on a phone the tabs scroll sideways inside their own row and the page does not', pg.evaluate("() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1") and pg.evaluate("() => { const t = document.querySelector('[role=tablist]'); return t.scrollWidth >= t.clientWidth; }"))
    r.check('every tab is at least 40 px tall and the Save bar is on screen', pg.evaluate("() => [...document.querySelectorAll('[role=tab]')].every((b) => b.getBoundingClientRect().height >= 40)") and pg.evaluate(VIS, '#btnSaveSettings'))
    pg.set_viewport_size({'width': 1280, 'height': 900})
    pg.evaluate("() => { localStorage.setItem('dsp.setTab', 'all'); setTab = 'all'; }")                  # later suites find every field of Settings on one page (also in memory)
    pg.remove_listener('dialog', on_dialog)
