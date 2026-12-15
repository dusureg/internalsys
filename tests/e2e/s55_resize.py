"""v4.10 Switching between a phone-sized and a desktop-sized window on the same page (a phone turned, the browser's device mode switched, a window dragged). Nothing is reloaded:
an open menu drawer is closed when the window gets wide (and is not found open again when it narrows), the inventory chooses cards or table for the new width even after a manual choice,
the receipt preview follows the width, nothing is redrawn when only the HEIGHT changes (a phone's address bar), and no screen scrolls sideways after a switch.
Needs the data of s01-s12 (a client, a project, suppliers and inventory)."""
from lib import *
from s41_labels_hub import hub

PHONE, DESK = {'width': 390, 'height': 844}, {'width': 1280, 'height': 900}
EDGE = """() => { const iw = innerWidth; const bad = [...document.body.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.right > iw + 1 && !e.closest('.tablewrap, .tabs, nav, [hidden]') && !/auto|scroll/.test(getComputedStyle(e.parentElement || e).overflowX); }).slice(0, 3).map((e) => e.tagName + '#' + e.id + '.' + e.className);
  return { sw: document.documentElement.scrollWidth, iw, bad }; }"""
STATE = """() => { const sh = document.querySelector('.shell'), nav = document.getElementById('adminNav'), sc = document.getElementById('navScrim'), b = document.getElementById('btnMenu'); const vis = (e) => !!e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none' && !e.hidden;
  return { open: !!sh && sh.classList.contains('navopen'), nav: vis(nav) && nav.getBoundingClientRect().right > 0 && nav.getBoundingClientRect().left >= 0, scrim: vis(sc), aria: b ? b.getAttribute('aria-expanded') : null, btn: vis(b) }; }"""


def size(pg, vp, ms=450):
    pg.set_viewport_size(vp); pg.wait_for_timeout(ms)


def go(pg, h, sel):
    pg.evaluate("(h) => { location.hash = h; }", h); pg.wait_for_selector(sel, timeout=30000); pg.wait_for_timeout(300)


def run(S):
    r, pg = S.r, S.admin
    size(pg, DESK, 200)

    # ---------- the menu drawer ----------
    go(pg, '#dashboard', '#adminNav'); size(pg, PHONE)
    st = pg.evaluate(STATE)
    r.check('on a phone the menu is a drawer: closed, with its button shown', not st['open'] and st['btn'] and not st['nav'], str(st))
    pg.click('#btnMenu'); pg.wait_for_timeout(350); st = pg.evaluate(STATE)
    r.check('the button opens it (drawer visible, scrim shown, button says expanded)', st['open'] and st['nav'] and st['scrim'] and st['aria'] == 'true', str(st))
    size(pg, DESK); st = pg.evaluate(STATE)
    r.check('the window gets wide while it is open: the drawer state is cleared (sidebar shown for good, no scrim, button not expanded)', not st['open'] and st['nav'] and not st['scrim'] and st['aria'] in (None, 'false') and not st['btn'], str(st))
    size(pg, PHONE); st = pg.evaluate(STATE)
    r.check('and when the window narrows again the drawer is found closed (it does not spring open)', not st['open'] and not st['nav'] and not st['scrim'] and st['btn'], str(st))
    pg.click('#btnMenu'); pg.wait_for_timeout(300); size(pg, {'width': 600, 'height': 844}, 300); st = pg.evaluate(STATE)
    r.check('a change inside the phone range (390 -> 600) leaves an open drawer open, as the user left it', st['open'], str(st))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    r.check('Escape still closes it', not pg.evaluate(STATE)['open'])

    # ---------- the inventory: cards or table ----------
    size(pg, DESK, 200); go(pg, '#inventory', '#invView-table')
    r.check('desktop: the table view is chosen by itself', pg.get_attribute('#invView-table', 'aria-pressed') == 'true')
    size(pg, PHONE)
    r.check('the window becomes a phone, nothing reloaded: the list is drawn again as cards', pg.get_attribute('#invView-cards', 'aria-pressed') == 'true' and pg.locator('#invView-cards.primary').count() == 1)
    pg.evaluate("() => { document.getElementById('invView-cards').closest('div').__mark = 'phone-drawn'; }")
    size(pg, {'width': 390, 'height': 844}, 500)
    r.check('a height-only change leaves the drawn list alone (its marker is still there)', pg.evaluate("() => document.getElementById('invView-cards').closest('div').__mark") == 'phone-drawn')
    pg.click('#invView-table'); pg.wait_for_timeout(300)
    r.check('on the phone the user may still choose the table', pg.get_attribute('#invView-table', 'aria-pressed') == 'true')
    size(pg, DESK)
    r.check('back to desktop: the table (suits it)', pg.get_attribute('#invView-table', 'aria-pressed') == 'true')
    pg.click('#invView-cards'); pg.wait_for_timeout(300)
    size(pg, PHONE)
    r.check('a choice made on desktop (cards) does not follow the user to the phone as a leftover: the phone default applies after the switch', pg.get_attribute('#invView-cards', 'aria-pressed') == 'true')
    size(pg, DESK); pg.click('#invView-table'); pg.wait_for_timeout(250); size(pg, PHONE)
    r.check('a choice of the table on desktop does not stay on the phone: cards again after the switch', pg.get_attribute('#invView-cards', 'aria-pressed') == 'true' and pg.get_attribute('#invView-table', 'aria-pressed') == 'false')
    size(pg, DESK)

    # ---------- the receipt preview ----------
    hub(pg, 'receipt'); pg.wait_for_selector('#lkSheet .lk-rc', timeout=30000)
    w_desk = pg.evaluate("() => document.querySelector('#lkSheet .lk-rc').getBoundingClientRect().width")
    size(pg, PHONE, 700)
    w_phone = pg.evaluate("() => document.querySelector('#lkSheet .lk-rc').getBoundingClientRect().width")
    pg.evaluate("() => { route(); }"); pg.wait_for_selector('#lkSheet .lk-rc', timeout=30000); pg.wait_for_timeout(300)
    w_fresh = pg.evaluate("() => document.querySelector('#lkSheet .lk-rc').getBoundingClientRect().width")
    r.check('the receipt preview is smaller on the phone than on desktop, and the same as when the screen is drawn fresh at that width (it followed the switch)', w_phone < w_desk - 5 and abs(w_phone - w_fresh) < 1.5, f'{w_desk:.0f} / {w_phone:.0f} / {w_fresh:.0f}')
    size(pg, DESK, 700)
    w_back = pg.evaluate("() => document.querySelector('#lkSheet .lk-rc').getBoundingClientRect().width")
    r.check('and back on desktop it is the desktop size again', abs(w_back - w_desk) < 1.5, f'{w_back:.0f} vs {w_desk:.0f}')

    # ---------- nothing scrolls sideways after a switch ----------
    for h in ('#dashboard', '#progress', '#finance', '#collections', '#inventory', '#settings', '#labels', '#reports/finance', '#staff', '#audit'):
        for a, b, nm in ((DESK, PHONE, 'desktop -> phone'), (PHONE, DESK, 'phone -> desktop')):
            size(pg, a, 150); pg.evaluate("(h) => { location.hash = h; }", h); pg.wait_for_timeout(1100)
            size(pg, b, 500); e = pg.evaluate(EDGE)
            r.check(f'{h} {nm}: no sideways scroll right after the switch', e['sw'] <= e['iw'] + 1, str(e))                  # the page itself must not scroll sideways (a wide table inside a report scrolls in its own box)
    size(pg, DESK, 200); go(pg, '#dashboard', '#adminNav')
