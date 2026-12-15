"""v4.10 The loading experience: a logo screen (splash), a spinner and grey placeholders, each switched on or off in Settings > Look, for the client portal (public choice) and for this system (sealed choice).
The choice of the last visit is kept on the device (localStorage 'dsp.ld.a' / 'dsp.ld.c') so the next visit paints it before anything else is read. What is checked: the defaults, the switches, where each choice is
saved (public file for the client portal, sealed settings for the system), the first paint of the next visit (a recorder on the page notes every state of <html> from the first millisecond), the preview button, that the
screen never takes a click, and that what is kept on the device cannot inject anything. A real slow connection was not available; the 10-second limit and the Arabic name are read from the code, not run. Needs s01-s05."""
import json
from mockgh import BASE, ADMIN_URL
from lib import *
from s44_look_themes import to_settings, save_settings, attr

REC = """(() => { const log = []; window.__fx = log; let last = '';
  const snap = () => { const d = document.documentElement; if (!d) return; const s = [d.getAttribute('data-splash'), d.getAttribute('data-sname'), d.getAttribute('data-slogo'), d.getAttribute('data-fx-spin'), d.getAttribute('data-fx-skel')].join('|'); if (s !== last) { last = s; log.push(s); } };
  snap(); setInterval(snap, 15); })();"""


def states(pg):
    return [x.split('|') for x in pg.evaluate("() => window.__fx || []")]


def ld_key(pg, k):
    return pg.evaluate("(k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'bad'; } }", k)


def probe(pg):
    """what a loading notice looks like now: spinner and placeholders drawn or hidden (a detached copy, the screen is not touched)"""
    return pg.evaluate("""() => { const w = document.createElement('div'); w.id = 'ldProbe'; document.body.append(w); w.append(notice('Loading…', '', 'info', { spinner: true }));
      const vis = (s) => { const e = w.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; };
      const r = { spin: vis('.spin'), skel: vis('.skel'), wrap: !!w.querySelector('.loadwrap'), busy: w.querySelector('[aria-busy=true]') !== null, shapes: w.querySelectorAll('.skel .skel-line, .skel .skel-card, .skel > *').length };
      w.remove(); return r; }""")


def run(S):
    r, mock, pg = S.r, S.mock, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers

    # ================= the defaults =================
    to_settings(pg)
    r.check('Settings > Look has two loading-screen cards (client portal: public, system: private), three switches each, all on', all(pg.locator(f'#{p}{k}').count() == 1 and pg.is_checked(f'#{p}{k}') for p in ('ldC', 'ldS') for k in ('Splash', 'Spinner', 'Skel')))
    r.check('each card has "Show the loading screen" and "Everything on"', all(pg.locator(f'#{p}{b}').count() == 1 for p in ('ldC', 'ldS') for b in ('Show', 'All')))
    r.check('by default nothing is switched off: no marker on the page, nothing extra in the public file', attr(pg, 'data-fx-spin') is None and attr(pg, 'data-fx-skel') is None and 'loading' not in json.loads(mock.text('data/public/brand.json')))
    ls = ld_key(pg, 'dsp.ld.a')
    r.check('this device keeps the choice of this visit for the next one (system site key), with the company name', isinstance(ls, dict) and ls['s'] == 1 and ls['p'] == 1 and ls['k'] == 1 and ls['n']['en'], str(ls)[:200])
    p = probe(pg)
    r.check('a loading notice shows a spinner, tells screen readers it is busy, and draws the grey placeholders under it', p['spin'] and p['skel'] and p['wrap'] and p['busy'], str(p))

    # ================= the preview, and that it never takes a click =================
    pg.click('#ldSShow')
    r.check('"Show the loading screen" puts the logo screen up with the company name', attr(pg, 'data-splash') == 'on' and (attr(pg, 'data-sname') or '') != '', str(attr(pg, 'data-sname')))
    pe = pg.evaluate("() => [getComputedStyle(document.documentElement, '::before').pointerEvents, getComputedStyle(document.documentElement, '::after').pointerEvents, getComputedStyle(document.documentElement, '::before').position]")
    r.check('it is a cover that lets every click through (pointer-events none), fixed over the whole window', pe == ['none', 'none', 'fixed'], str(pe))
    has_logo = pg.evaluate("() => !!brand.logo")
    r.check('with a logo the screen shows the logo, without one the name', (attr(pg, 'data-slogo') == '1') == has_logo, str(has_logo))
    pg.wait_for_function("() => !document.documentElement.hasAttribute('data-splash')", timeout=8000)
    r.check('and it goes away by itself after about two seconds, leaving nothing on the page', attr(pg, 'data-sname') is None and attr(pg, 'data-slogo') is None and pg.evaluate("document.documentElement.style.getPropertyValue('--splash-logo')") == '')

    # ================= the system's own choice: spinner and placeholders off =================
    pg.uncheck('#ldSSpinner'); pg.uncheck('#ldSSkel'); save_settings(pg)
    fx = pg.evaluate("() => JSON.parse(JSON.stringify(session.settings.loadFx))")
    r.check('saved in the sealed settings: splash on, spinner off, placeholders off', fx == {'splash': True, 'spinner': False, 'skeleton': False}, str(fx))
    r.check('the page follows at once: both markers set, the spinner and the placeholders are hidden', attr(pg, 'data-fx-spin') == 'off' and attr(pg, 'data-fx-skel') == 'off' and (lambda q: not q['spin'] and not q['skel'])(probe(pg)))
    ls = ld_key(pg, 'dsp.ld.a')
    r.check('the device keeps it for the next visit', ls['s'] == 1 and ls['p'] == 0 and ls['k'] == 0, str(ls))
    r.check('the client portal is not touched (its choice is separate)', pg.evaluate("() => JSON.stringify(normLoadFx(brand.loading))") == '{"splash":true,"spinner":true,"skeleton":true}' and 'loading' not in json.loads(mock.text('data/public/brand.json')))
    sealed = mock.text('data/private/settings.json')
    r.check('the system choice is private: not readable in the settings file and not in the public profile', 'loadFx' not in sealed and 'loadFx' not in mock.text('data/public/brand.json'))

    # ---- the next visit of the system: the recorder sees the first paint (a second tab of the same browser keeps the same device storage)
    p2 = pg.context.new_page(); p2.add_init_script(REC)
    p2.goto(ADMIN_URL); p2.wait_for_selector('#lockPw', timeout=30000)
    st = states(p2)
    r.check('next visit: from the very first state the spinner and placeholders are off and the logo screen is on (it was painted before the app was read)', st and st[0][0] == 'on' and st[0][3] == 'off' and st[0][4] == 'off', str(st[:3]))
    p2.wait_for_function("() => !document.documentElement.hasAttribute('data-splash')", timeout=20000)
    r.check('the logo screen goes away once the first screen (the lock screen) is drawn', not p2.evaluate("() => document.documentElement.hasAttribute('data-splash')"))
    p2.close()

    # ---- the logo screen off
    pg.uncheck('#ldSSplash'); save_settings(pg)
    r.check('with the logo screen off, the device keeps s=0', ld_key(pg, 'dsp.ld.a')['s'] == 0)
    p2 = pg.context.new_page(); p2.add_init_script(REC)
    p2.goto(ADMIN_URL); p2.wait_for_selector('#lockPw', timeout=30000); p2.wait_for_timeout(600)
    st = states(p2)
    r.check('next visit: the logo screen is never shown (not one state of the page has it)', st and all(x[0] == 'null' or x[0] == '' or x[0] == 'None' for x in st) and not p2.evaluate("() => document.documentElement.hasAttribute('data-splash')"), str(st[:4]))
    p2.close()

    # ---- everything on again
    pg.click('#ldSAll')
    r.check('"Everything on" ticks the three switches', all(pg.is_checked(f'#ldS{k}') for k in ('Splash', 'Spinner', 'Skel')))
    save_settings(pg)
    fx = pg.evaluate("() => JSON.parse(JSON.stringify(session.settings.loadFx))")
    r.check('saved: all on, markers removed, spinner and placeholders back', fx == {'splash': True, 'spinner': True, 'skeleton': True} and attr(pg, 'data-fx-spin') is None and attr(pg, 'data-fx-skel') is None and probe(pg)['spin'])

    # ================= the client portal: public choice =================
    to_settings(pg)
    pg.uncheck('#ldCSplash'); pg.uncheck('#ldCSkel'); save_settings(pg)
    pub = json.loads(mock.text('data/public/brand.json'))
    r.check('saved in the public profile (the client site reads it before anyone signs in): splash off, spinner on, placeholders off', pub.get('loading') == {'splash': False, 'spinner': True, 'skeleton': False}, str(pub.get('loading')))
    r.check('and nothing of the system choice is there', 'loadFx' not in json.dumps(pub))
    r.check('the admin page itself is not changed by the client choice', attr(pg, 'data-fx-skel') is None)

    ctx, cp = new_page(S, 'client-ld'); cp.add_init_script(REC)
    cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey', timeout=30000)
    st = states(cp)
    r.check('a first visit on a new device shows the logo screen (the default, the choice is not known yet) with the name', st and st[0][0] == 'on' and st[0][1] not in ('', 'null'), str(st[:2]))
    cp.wait_for_function("() => { try { const o = JSON.parse(localStorage.getItem('dsp.ld.c')); return o && o.s === 0; } catch (e) { return false; } }", timeout=20000)
    ls = ld_key(cp, 'dsp.ld.c')
    r.check('then it keeps the published choice on the device (client key): splash off, spinner on, placeholders off', ls['s'] == 0 and ls['p'] == 1 and ls['k'] == 0, str(ls))
    r.check('the client page hides the placeholders and keeps the spinner', attr(cp, 'data-fx-skel') == 'off' and attr(cp, 'data-fx-spin') is None and (lambda q: q['spin'] and not q['skel'])(probe(cp)))
    cp.add_init_script("window.__fx = null"); cp.reload(); cp.wait_for_selector('#clKey', timeout=30000)
    r.check('and the system key is separate: the client device has no system choice', ld_key(cp, 'dsp.ld.a') is None)
    ctx.close()

    # a second new device: second visit sees the choice at once
    ctx, cp = new_page(S, 'client-ld2'); cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey', timeout=30000)
    cp.wait_for_function("() => { try { return JSON.parse(localStorage.getItem('dsp.ld.c')).s === 0; } catch (e) { return false; } }", timeout=20000)
    cp2 = cp.context.new_page(); cp2.add_init_script(REC); cp2.goto(f'{BASE}#client/{S.cid}'); cp2.wait_for_selector('#clKey', timeout=30000); cp2.wait_for_timeout(500)
    st = states(cp2)
    r.check('second visit on a device: no logo screen at all, placeholders off from the first state', st and all(x[0] in ('null', '', 'None') for x in st) and st[0][4] == 'off', str(st[:3]))
    ctx.close()

    # ================= what is kept on the device cannot inject anything =================
    bad = {'s': 1, 'p': 1, 'k': 1, 'n': {'en': '<img src=x onerror=alert(1)>', 'ar': ''}, 'l': 'https://evil.example/x.png'}
    ctx, cp = new_page(S, 'client-ld3')
    cp.add_init_script("try{localStorage.setItem('dsp.ld.c', " + json.dumps(json.dumps(bad)) + ")}catch(e){}"); cp.add_init_script(REC)
    cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey', timeout=30000)
    st = states(cp)
    r.check('a stored logo that is not a small png/jpeg/webp picture (a web address here) is ignored; the name is shown as plain text', st and st[0][0] == 'on' and st[0][2] in ('null', '', 'None') and cp.evaluate("() => document.querySelectorAll('img[src=x]').length") == 0, str(st[:2]))
    r.check('nothing in the stored name was run (no alert, no extra elements)', cp.evaluate("() => !document.querySelector('html > img') && !document.querySelector('[onerror]')"))
    ctx.close()
    ctx, cp = new_page(S, 'client-ld4')
    cp.add_init_script("try{localStorage.setItem('dsp.ld.c', 'this is not json {')}catch(e){}")
    cp.goto(f'{BASE}#client/{S.cid}'); cp.wait_for_selector('#clKey', timeout=30000)
    r.check('a damaged stored choice is ignored: the page starts normally with the defaults', cp.is_visible('#clKey'))
    ctx.close()

    # ================= put the client choice back =================
    to_settings(pg); pg.click('#ldCAll'); save_settings(pg)
    r.check('"Everything on" for the client portal removes the choice from the public profile again', 'loading' not in json.loads(mock.text('data/public/brand.json')))
    pg.remove_listener('dialog', on_dialog)
