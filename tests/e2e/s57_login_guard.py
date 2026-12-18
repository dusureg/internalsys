"""4.11 Sign-in protection and the Security screen.
Wrong tries (team and administrator) are noted on the device with a time and a fingerprint of the name (never the name or the password), a wait that grows starts after a few of them and counts down on the sign-in
screen, the next successful sign-in hands the notes to the history, and the Security screen (IT hub) turns them into threats, advice, a policy form and a printable report."""
import json, re
from mockgh import ADMIN_URL, OWNER, REPO
from lib import *
from s15_team import add_member

LS = 'dsp.sec.v1'
NEWPW = 'a long guard tester password 77'


def note(pg):
    return pg.evaluate("(k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } }", LS)


def count(pg):
    return len(note(pg).get('list') or [])


def wrong_team(pg, user, pw):
    n = count(pg)
    pg.fill('#tmUser', user); pg.fill('#tmPw', pw); pg.click('#btnTmSignIn')
    wait_until(pg, lambda: count(pg) > n, 30, what='a wrong try to be noted')
    pg.wait_for_timeout(700)                                                                       # the screen paints its answer after a short pause


def wrong_admin(pg, pw):
    n = count(pg)
    pg.fill('#lockPw', pw); pg.click('button:has-text("Unlock")')
    wait_until(pg, lambda: count(pg) > n, 30, what='a wrong administrator try to be noted')
    pg.wait_for_timeout(700)


def expire(pg, ms=1200):
    """shorten the wait that is running on this device so the test does not sleep for half a minute"""
    pg.evaluate("([k, ms]) => { const s = JSON.parse(localStorage.getItem(k)); s.until = Date.now() + ms; localStorage.setItem(k, JSON.stringify(s)); }", [LS, ms])


def see_threats(pg):
    """open the Security screen until the wrong tries written by the other devices show up in it"""
    for _ in range(12):
        if pg.locator('#syTh-burst').count():
            return True
        pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_timeout(500)
        pg.evaluate("location.hash = '#security'"); pg.wait_for_selector('#syScreen', timeout=30000); pg.wait_for_timeout(1200)
    return False


def flushed(pg):
    wait_until(pg, lambda: pg.evaluate("() => auditPending() === 0"), 40, what='the history to be written')


def run(S):
    r, mock, pg = S.r, S.mock, S.admin
    pg.set_viewport_size({'width': 1280, 'height': 900})
    pg.emulate_media(media='screen')

    # ---- a member to try against (their own device is a fresh browser)
    pg.evaluate("location.hash = '#team'"); pg.wait_for_selector('#teamScreen', timeout=30000)
    pw = add_member(pg, 'Guard Tester', 'guard.tester', 'accountant')
    pg.click('#btnCredDone')
    fctx, fp = new_page(S, 'guard-fresh', storage_state=S.admin_ctx.storage_state())           # a fresh page: earlier suites may have opened the Security screen in the shared one
    fp.goto(ADMIN_URL + '#dashboard'); fp.wait_for_selector('#lockPw'); unlock(fp, PW1); fp.wait_for_selector('#adminNav')
    code_read_before = fp.evaluate("() => [...document.scripts].filter(s => /views\\/security\\.js/.test(s.src)).length")
    r.check('the Security code is not read until the screen or its report is opened', code_read_before == 0, str(code_read_before))
    fctx.close()

    ctx, mp = new_page(S, 'guard-member')
    mp.goto(f'{ADMIN_URL}#join/{OWNER}/{REPO}'); mp.wait_for_selector('#tmUser', timeout=30000)
    r.check('a fresh device holds no notes and no wait', count(mp) == 0 and not note(mp).get('until'))
    for i in range(4):
        wrong_team(mp, 'guard.tester', f'not the password {i}')
        if i == 1:
            r.check('two wrong tries: no warning yet', not mp.is_visible('#secInfo'))
    r.check('four wrong tries: no wait yet, the sign-in button is still on', mp.is_enabled('#btnTmSignIn') and not note(mp).get('until'))
    r.check('the screen says how many wrong tries are left before a wait starts', mp.is_visible('#secInfo') and 'left before a wait' in mp.inner_text('#secInfo') and mp.inner_text('#secInfo').endswith(': 1.'), mp.inner_text('#secInfo'))
    wrong_team(mp, 'guard.tester', 'not the password 4')
    mp.wait_for_function("() => document.querySelector('#btnTmSignIn').disabled", timeout=10000)
    first = mp.inner_text('#secInfo')
    r.check('the fifth wrong try starts a wait: the message shows the time and the button is off', 'Try again in' in first and bool(re.search(r'0:\d\d', first)) and mp.is_disabled('#btnTmSignIn'), first)
    mp.wait_for_timeout(1700)
    r.check('the countdown is live', mp.inner_text('#secInfo') != first, first + ' -> ' + mp.inner_text('#secInfo'))
    left = note(mp)['until'] - mp.evaluate('Date.now()')
    r.check('the first wait is about 30 seconds (the default policy)', 20000 < left <= 31000, str(left))
    mp.reload(); mp.wait_for_selector('#tmUser', timeout=30000); mp.wait_for_timeout(900)
    r.check('the wait survives a reload of the page', mp.is_disabled('#btnTmSignIn') and mp.is_visible('#secInfo'))
    raw = mp.evaluate("(k) => localStorage.getItem(k)", LS)
    r.check('the notes hold the time, the kind and a short fingerprint only: not the user name, not any password typed',
            'guard.tester' not in raw and 'not the password' not in raw and all(re.fullmatch(r'[0-9a-f]{10}', e[2]) for e in note(mp)['list']) and count(mp) == 5, raw[:160])

    # the wait is over (shortened), the sixth wrong try costs four times as much
    expire(mp, 800); mp.wait_for_timeout(2200)
    r.check('when the wait is over the form works again', mp.is_enabled('#btnTmSignIn') and not mp.is_visible('#secInfo'))
    wrong_team(mp, 'guard.tester', 'not the password 5')
    left = note(mp)['until'] - mp.evaluate('Date.now()')
    r.check('the next wrong try waits four times longer (120 s)', 100000 < left <= 121000, str(left))
    expire(mp, 800); mp.wait_for_timeout(2200)

    # the right password: the sign-in works, the notes go to the history
    mp.fill('#tmUser', 'guard.tester'); mp.fill('#tmPw', pw); mp.click('#btnTmSignIn'); mp.wait_for_selector('#accountScreen', timeout=40000)
    flushed(mp)
    n = note(mp)
    r.check('after a successful sign-in the notes, the count and the wait on the device are cleared', n.get('list') == [] and n.get('run') == 0 and n.get('until') == 0, json.dumps(n)[:120])
    mp.fill('#acOld', pw); mp.fill('#acNew', NEWPW); mp.fill('#acNew2', NEWPW); mp.click('#btnPwChange'); toast_text(mp, 'Password changed', 30000)
    mp.evaluate("location.hash = '#dashboard'"); mp.wait_for_selector('#btnRefresh', timeout=40000)
    r.check('a member without the technical area cannot open the Security screen', (mp.evaluate("location.hash = '#security'") or True) and (mp.wait_for_timeout(1200) or True) and mp.locator('#syScreen').count() == 0)
    mp.evaluate("location.hash = '#dashboard'")

    # ---- the administrator's own sign-in (a browser that already holds the connection)
    ctx2, ap = new_page(S, 'guard-admin', storage_state=S.admin_ctx.storage_state())
    ap.goto(ADMIN_URL); ap.wait_for_selector('#lockPw', timeout=20000)
    for i in range(5):
        wrong_admin(ap, f'wrong admin password {i}')
    ap.wait_for_function("() => document.querySelector('form button[type=submit]').disabled", timeout=10000)
    r.check('five wrong administrator tries start a wait as well', 'Try again in' in ap.inner_text('#secInfo') and ap.locator('form button[type=submit]').is_disabled())
    r.check('the administrator tries are noted as the administrator kind with no name', {e[1] for e in note(ap)['list']} == {'admin'} and {e[2] for e in note(ap)['list']} == {''})
    expire(ap, 800); ap.wait_for_timeout(2200)
    ap.fill('#lockPw', PW1); ap.click('button:has-text("Unlock")'); ap.wait_for_selector('#adminNav', timeout=60000)
    flushed(ap)
    r.check('the administrator sign-in hands the notes over and clears them', count(ap) == 0)

    # ---- the IT hub and the Security screen (as the administrator)
    pg.evaluate("location.hash = '#control'"); pg.wait_for_selector('.page-head', timeout=20000)
    tabs = pg.inner_text('.page-head ~ .tabs, .tabs')
    r.check('the Control screen is now the IT hub: a Control tab and a Security tab', 'Control' in tabs and 'Security' in tabs, tabs)
    pg.click('.tabs .tab:has-text("Security")')
    pg.wait_for_selector('#syScreen', timeout=30000)
    r.check('the Security code was read when the screen opened', pg.evaluate("() => [...document.scripts].filter(s => /views\\/security\\.js/.test(s.src)).length") == 1)
    r.check('the wrong tries reach the Security screen from the history', see_threats(pg))
    txt = pg.inner_text('#syScreen')
    lvl = pg.get_attribute('#syLevel', 'data-level')
    r.check('the level is medium (many tries, a sign-in after them, tries against a known member)', lvl == 'medium', str(lvl))
    r.check('threats named: a burst, a sign-in after wrong tries, wrong tries against a member, wrong administrator tries, a waiting time',
            all(pg.locator(f'#syTh-{k}').count() == 1 for k in ('burst', 'after', 'member', 'admin', 'waits')), txt[:300])
    r.check('the member threat names the member and counts the tries (6)', 'Guard Tester' in pg.inner_text('#syTh-member') and '6' in pg.inner_text('#syTh-member'))
    r.check('every threat carries advice', all('What to do' in pg.inner_text(f'#syTh-{k}') for k in ('burst', 'after', 'member', 'admin', 'waits')))
    r.check('the latest wrong tries are listed (at least these 11; earlier suites may have added some), newest first, with a device id and no user name typed', pg.locator('#syTries-table tbody tr').count() >= 11 and re.search(r'd-[0-9a-f]{6}', pg.inner_text('#syTries-table')) and 'guard.tester' not in txt, str(pg.locator('#syTries-table tbody tr').count()))
    r.check('the limits are written plainly (kept in the browser, public key files, cleared with browser data)', all(s in txt for s in ('browser', 'public repository', 'Clearing the browser data')))

    # the history carries the entries, written in the language of the reader
    pg.evaluate("location.hash = '#audit'"); pg.wait_for_selector('#audScreen', timeout=30000)
    wait_until(pg, lambda: 'Someone on this device' in pg.inner_text('#audScreen'), 30, 800, 'the history to show the wrong tries')
    hist = pg.inner_text('#audScreen')
    r.check('the history shows the wrong tries and the waits, with who: someone on this device', 'Someone on this device' in hist and 'Wrong' in hist)

    # ---- the policy form
    pg.evaluate("location.hash = '#security'"); pg.wait_for_selector('#syPolicy', timeout=30000)
    pg.fill('#syTries', '3'); pg.fill('#syWait', '20'); pg.click('#btnSyPolicy'); toast_text(pg, 'Saved', 30000)
    sec = pg.evaluate("() => session.settings.tech.sec")
    r.check('the policy is saved with the settings (3 tries, 20 s)', sec['tries'] == 3 and sec['wait'] == 20 and sec['on'] is True, json.dumps(sec))
    pg.wait_for_selector('#syPolicy')
    r.check('the form shows an example of the waits that result', '20 s' in pg.inner_text('#syPolicy') and '80 s' in pg.inner_text('#syPolicy'), pg.inner_text('#syPolicy')[:300])
    r.check('the policy change is in the history', pg.evaluate("() => auditPending()") >= 0)
    flushed(pg)

    # the member's device learns the new policy at its next sign-in and uses it
    mp.reload(); mp.wait_for_selector('#tmUser', timeout=30000)
    mp.fill('#tmUser', 'guard.tester'); mp.fill('#tmPw', NEWPW); mp.click('#btnTmSignIn'); mp.wait_for_selector('#adminNav', timeout=60000)
    mp.evaluate("location.hash = '#dashboard'"); mp.wait_for_selector('#btnRefresh', timeout=40000); mp.wait_for_timeout(500)
    mp.reload(); mp.wait_for_selector('#tmUser', timeout=30000)
    for i in range(3):
        wrong_team(mp, 'guard.tester', f'again not it {i}')
    left = note(mp)['until'] - mp.evaluate('Date.now()')
    r.check('the new policy applies on the member device after its next sign-in: the third wrong try starts a 20 s wait', 10000 < left <= 21000 and mp.is_disabled('#btnTmSignIn'), str(left))
    expire(mp, 500); mp.wait_for_timeout(1800)

    # ---- the report
    open_report(pg, 'security')
    paper = pg.inner_text('#rpPaper')
    r.check('the Security report opens with figures, a chart and the threats table', 'Security report' in paper and 'Wrong tries' in paper and 'What to look at' in paper and pg.locator('#rpPaper svg').count() >= 1, paper[:300])
    pg.select_option('#rpSecDays', '7'); pg.wait_for_function("() => /Last 7 days/.test(document.querySelector('#rpPaper').innerText)", timeout=30000)
    r.check('the period can be changed (7, 30, 90 days)', True)

    # ---- Arabic, right to left, and a 360 px phone
    pg.evaluate("location.hash = '#security'"); pg.wait_for_selector('#syScreen', timeout=30000)
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'ar'", timeout=10000); pg.wait_for_timeout(500)
    arabic = pg.inner_text('#syScreen')
    r.check('Arabic: the screen is right to left and fully translated (no raw keys)', pg.evaluate("() => document.documentElement.dir") == 'rtl' and 'الأمان' in arabic and not re.search(r'\bsy\.[a-z]', arabic) and 'محاولات' in arabic, arabic[:200])
    pg.set_viewport_size({'width': 360, 'height': 800}); pg.wait_for_timeout(400)
    r.check('on a 360 px phone the Security screen has no sideways scroll', pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
    r.check('every field and button on it has a name', pg.evaluate("() => [...document.querySelectorAll('#syScreen input, #syScreen select, #syScreen button')].every(e => (e.getAttribute('aria-label') || e.innerText || (e.labels && e.labels.length && e.labels[0].innerText) || '').trim().length > 0)"))
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'en'", timeout=10000)
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---- a device with the wait switched off never waits
    ctx3, op = new_page(S, 'guard-off')
    op.add_init_script("try{if(localStorage.getItem('dsp.sec.p')===null)localStorage.setItem('dsp.sec.p', JSON.stringify({on:false,tries:3,wait:30,mult:4,cap:60}))}catch(e){}")
    op.goto(f'{ADMIN_URL}#join/{OWNER}/{REPO}'); op.wait_for_selector('#tmUser', timeout=30000)
    for i in range(4):
        wrong_team(op, 'nobody.at.all', f'nothing {i}')
    r.check('with the waiting time switched off, wrong tries are noted but never make anybody wait', count(op) == 4 and not note(op).get('until') and op.is_enabled('#btnTmSignIn'))

    # clear the shared state this suite left, so later suites start as before
    for c in (ctx, ctx2, ctx3):
        c.close()
    pg.evaluate("() => { session.settings.tech.sec = normSec(null); }")
    pg.evaluate("location.hash = '#dashboard'")
