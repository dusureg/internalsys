"""4.11 Internal notifications: a bell in the top bar with a panel, and toasts for what matters.
A member signed in / somebody uploaded something (read from the History, for people who may open it), "your connection is poor" and "is back" (the browser's offline and online events and slow or failed
requests), "a new version is ready: refresh the page" (the stamp of the page's own file), a switch per kind kept on this device, the list cleared when the page is locked, English and Arabic, a 360 px phone.
Needs the data of s01-s15 (the team) and s16 (History)."""
import re
from mockgh import ADMIN_URL, OWNER, REPO
from lib import *
from mockgh import TOKEN
from s15_team import add_member, member_login

PAGE_PATH = '/' + ADMIN_URL.split('/', 3)[3]                                        # the page's own address, as the browser asks for it
NT = "JSON.parse(localStorage.getItem('dsp.nt.v1') || 'null')"


def reset(pg):                                                                      # start each part with an empty list and a healthy connection
    pg.evaluate("() => { ntList = []; ntNet = { state: 'good', bad: [] }; ntOpen = false; ntPaint(); ntDrawPanel(); document.querySelectorAll('.nt-toast').forEach((e) => e.remove()); }")


def count(pg):
    return pg.evaluate("() => ntList.filter((x) => !x.read).length")


def run(S):
    r, pg = S.r, S.admin
    n0 = len(S.errors)
    pg.set_viewport_size({'width': 1280, 'height': 900})
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    pg.evaluate("localStorage.removeItem('dsp.nt.v1')"); reset(pg)

    # ---------- the bell
    r.check('the bell is in the top bar once signed in, with a name and no badge', pg.is_visible('#btnBell') and pg.get_attribute('#btnBell', 'aria-label') == 'Notifications' and pg.locator('#ntCount').count() == 0 and 'null' not in pg.inner_text('#btnBell'))
    pg.click('#btnBell'); pg.wait_for_selector('#ntPanel')
    r.check('the panel opens: empty, with the explanation that it works while the page is open', pg.is_visible('#ntEmpty') and pg.get_attribute('#btnBell', 'aria-expanded') == 'true')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    r.check('Escape closes it and the focus is back on the bell', pg.locator('#ntPanel').count() == 0 and pg.evaluate("document.activeElement.id") == 'btnBell')

    # ---------- the connection: offline, back
    S.admin_ctx.set_offline(True)
    pg.wait_for_selector('.nt-toast:has-text("You are offline")', timeout=10000)
    r.check('offline: a toast says so, and that changes cannot be saved yet', 'cannot be saved' in pg.inner_text('.nt-toast'))
    r.check('the bell shows one new notice', pg.inner_text('#ntCount') == '1' and 'new' in pg.get_attribute('#btnBell', 'aria-label'))
    S.admin_ctx.set_offline(False)
    pg.wait_for_selector('.nt-toast:has-text("Your connection is back")', timeout=10000)
    r.check('back online: "your connection is back" and the offline toast is removed', pg.locator('.nt-toast[data-kind=slow]').count() == 0 and pg.inner_text('#ntCount') == '2')
    pg.click('#ntCount'); pg.wait_for_selector('#ntList')                              # a click on the badge (a part of the bell that is painted again) opens the panel and keeps it open
    r.check('the panel lists both, newest first', pg.locator('#ntList .nt-item').count() == 2 and 'back' in pg.locator('#ntList .nt-item').first.inner_text())
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    r.check('closing the panel marks them read (no badge)', pg.locator('#ntCount').count() == 0)

    # ---------- slow requests: two bad ones within a minute, then a quick one
    reset(pg)
    pg.evaluate("() => { window.__ntReal = window.netNote; window.netNote = () => {}; }")        # the page's own GitHub calls report their timing too; here only the test reports
    # both notes in one call: the page's own requests (a background look at the History, say) call netNote too and a quick one would clear the list in between
    first = pg.evaluate("() => { __ntReal(7000, true); const n = ntList.length; __ntReal(0, false); return [n, ntNet.state]; }")
    r.check('one slow request alone says nothing', first[0] == 0, str(first))
    pg.wait_for_selector('.nt-toast:has-text("connection looks poor")', timeout=5000)
    r.check('a second one within a minute: "your connection looks poor", it stays on screen for a while', pg.locator('.nt-toast[data-kind=slow]').count() == 1 and first[1] == 'poor')
    n_bad = pg.evaluate("() => { __ntReal(7000, true); __ntReal(8000, true); return ntList.length; }")
    r.check('more bad ones do not repeat the notice', n_bad == 1, str(n_bad))
    pg.evaluate("() => { __ntReal(300, true); }"); pg.wait_for_selector('.nt-toast:has-text("connection is back")', timeout=5000)
    r.check('the next quick request: "your connection is back"', count(pg) == 2)
    mid = pg.evaluate("() => { __ntReal(4000, true); __ntReal(4000, true); return [ntList.length, ntNet.state]; }")
    r.check('a middling request (between fast and slow) changes nothing', mid == [2, 'good'], str(mid))
    pg.evaluate("() => { window.netNote = window.__ntReal; }")

    # ---------- a new version of the page: the stamp of its own file changes
    reset(pg)
    stamp = {'v': '"v1"'}

    def head(route):
        if route.request.method == 'HEAD': route.fulfill(status=200, headers={'etag': stamp['v'], 'content-type': 'text/html'})
        else: route.continue_()
    pg.route(re.compile(re.escape(PAGE_PATH) + r'$'), head)
    pg.evaluate("() => { ntVer = ''; ntUpdated = false; return ntCheckVersion(); }")
    r.check('the first look only learns the stamp', count(pg) == 0)
    pg.evaluate("() => ntCheckVersion()"); r.check('the same stamp: nothing to say', count(pg) == 0)
    stamp['v'] = '"v2"'; pg.evaluate("() => ntCheckVersion()")
    pg.wait_for_selector('.nt-toast:has-text("new version")', timeout=5000)
    r.check('a changed stamp: "a new version is ready", with a Refresh button', pg.is_visible('#btnNtRefresh') and 'Save your work' in pg.inner_text('.nt-toast[data-kind=update]'))
    stamp['v'] = '"v3"'; pg.evaluate("() => ntCheckVersion()"); pg.wait_for_timeout(300)
    r.check('and it is said once (the page has to be refreshed anyway)', pg.locator('.nt-toast[data-kind=update]').count() == 1 and count(pg) == 1)
    pg.unroute(re.compile(re.escape(PAGE_PATH) + r'$'))

    # ---------- what other people did: read from the History
    reset(pg)
    pg.evaluate("location.hash = '#team'"); pg.wait_for_selector('#btnAddMember')
    pw = add_member(pg, 'Notice Tester', 'notice.tester', 'viewer'); pg.click('#btnCredDone')
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    pg.evaluate("() => { ntSig = ''; ntIds = null; return ntPollActivity(); }")
    r.check('the first look learns what is already in the History and announces none of it', count(pg) == 0)
    mctx, mp = member_login(S, 'notice.tester', pw)
    mp.wait_for_selector('#accountScreen', timeout=40000)
    wait_until(mp, lambda: mp.evaluate("auditPending() === 0"), 20, what="the history to be written")
    pg.evaluate("() => ntPollActivity()")
    pg.wait_for_selector('.nt-toast:has-text("signed in")', timeout=15000)
    r.check('a member signs in on another device: "Notice Tester signed in."', 'Notice Tester signed in' in pg.inner_text('.nt-toast[data-kind=signin]'))
    r.check('the same entry is not announced again on the next look', (pg.evaluate("() => ntPollActivity()") or True) and pg.locator('.nt-toast[data-kind=signin]').count() == 1)
    # an upload by somebody else (the member's page writes the history entry the upload code writes)
    mp.evaluate("""() => { audit({ area: 'client', act: 'upload', ref: 'x', title: 'Villa kitchen', note: ak('nt.aud.photos', { n: 2 }) }); }""")
    wait_until(mp, lambda: mp.evaluate("auditPending() === 0"), 20, what="the history to be written")
    pg.evaluate("() => ntPollActivity()")
    pg.wait_for_selector('.nt-toast:has-text("uploaded a file")', timeout=15000)
    r.check('an upload by somebody else: who and what', 'Notice Tester uploaded a file: Villa kitchen' in pg.inner_text('.nt-toast[data-kind=upload]'))
    mp.evaluate("() => { ntList = []; }")
    r.check('a member (who may not open the History) is not polled and is told nothing about others', mp.evaluate("() => !can('audit')") and mp.locator('.nt-toast').count() == 0)
    mctx.close()
    # my own uploads are not announced to me
    pg.evaluate("() => { audit({ area: 'client', act: 'upload', ref: 'y', title: 'Mine', note: ak('nt.aud.file') }); }")
    wait_until(pg, lambda: pg.evaluate("auditPending() === 0"), 20, what="the history to be written")
    n = count(pg); pg.evaluate("() => ntPollActivity()"); pg.wait_for_timeout(500)
    r.check('what I did myself is not announced to me', count(pg) == n)
    pg.evaluate("location.hash = '#audit'"); pg.wait_for_selector('#audList')
    r.check('the upload shows in the History with its own word and a plain note', 'Uploaded' in pg.inner_text('#audList') and 'picture' in pg.inner_text('#audList'))
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')

    # ---------- switches
    reset(pg)
    pg.click('#btnBell'); pg.click('#ntPrefs summary')
    r.check('one switch per kind, all on at first', pg.locator('#ntPrefs input[type=checkbox]').count() == 7 and pg.locator('#ntPrefs input:checked').count() == 7)
    pg.uncheck('#ntSw-slow'); pg.uncheck('#ntSw-back')
    r.check('the choice is kept on this device', pg.evaluate(NT)['off'] == ['slow', 'back'] or sorted(pg.evaluate(NT)['off']) == ['back', 'slow'])
    pg.keyboard.press('Escape')
    pg.evaluate("() => { netNote(0, false); netNote(0, false); }"); pg.wait_for_timeout(400)
    r.check('a kind that is switched off says nothing (no toast, no badge)', pg.locator('.nt-toast').count() == 0 and count(pg) == 0)
    pg.evaluate("localStorage.removeItem('dsp.nt.v1'); ntNet = { state: 'good', bad: [] }")

    # ---------- the GitHub token runs out (an organization can limit it to 90 days)
    reset(pg)
    pg.evaluate("() => { window.__day = (k) => { const d = new Date(Date.now() + k * 864e5), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }; }")       # (the page has a strict policy: no eval, so the helper is a function, not a string)
    def set_exp(k): pg.evaluate("(k) => { localStorage.removeItem('dsp.nt.token.v1'); session.settings.tokenExpires = k === null ? '' : __day(k); }", k)
    def stage(): pg.evaluate("() => ntCheckToken()"); pg.wait_for_timeout(150)
    set_exp(None); stage()
    r.check('no date typed: nothing is said', count(pg) == 0)
    set_exp(30); stage()
    r.check('30 days left: nothing yet', count(pg) == 0)
    set_exp(10); stage()
    r.check('10 days left: the bell says "ends in 10 days"', count(pg) == 1 and 'ends in 10 days' in pg.inner_text('.nt-toast[data-kind=token]'), pg.inner_text('#toasts')[:100])
    stage(); r.check('the same stage is said once', count(pg) == 1)
    pg.evaluate("() => { ntList = []; ntPaint(); document.querySelectorAll('.nt-toast').forEach((e) => e.remove()); }")
    pg.evaluate("() => { session.settings.tokenExpires = __day(5); }"); stage()
    r.check('5 days left: the next stage is said', count(pg) == 1 and 'ends in 5 days' in pg.inner_text('.nt-toast[data-kind=token]'))
    pg.evaluate("() => { ntList = []; ntPaint(); document.querySelectorAll('.nt-toast').forEach((e) => e.remove()); }")
    pg.evaluate("() => { session.settings.tokenExpires = __day(1); }"); stage()
    r.check('1 day left: "ends tomorrow", shown as a warning', 'ends tomorrow' in pg.inner_text('.nt-toast[data-kind=token]') and 'bad' in pg.get_attribute('.nt-toast[data-kind=token]', 'class'))
    pg.evaluate("() => { ntList = []; ntPaint(); document.querySelectorAll('.nt-toast').forEach((e) => e.remove()); }")
    pg.evaluate("() => { session.settings.tokenExpires = __day(-2); }"); stage()
    r.check('ended: says nothing can be saved and the client page keeps working', 'has ended' in pg.inner_text('.nt-toast[data-kind=token]') and 'client page' in pg.inner_text('.nt-toast[data-kind=token]'))
    reset(pg); set_exp(3); pg.evaluate("() => ntCheckToken()"); pg.wait_for_timeout(150)
    pg.evaluate("() => { ntList = []; ntPaint(); localStorage.removeItem('dsp.nt.token.v1'); }"); pg.evaluate("() => { const o = session.user.owner; session.user.owner = false; ntCheckToken(); session.user.owner = o; }")
    r.check('a signed-in member (not the owner) is told nothing about the token', count(pg) == 0)
    pg.evaluate("localStorage.removeItem('dsp.nt.token.v1')")
    # the date is typed in Configuration and kept in the sealed settings
    pg.evaluate("location.hash = '#config'"); pg.wait_for_selector('#cfgExp')
    r.check('Configuration has the end-date field, with a name and a hint', pg.is_visible('#cfgExp') and pg.evaluate("() => !!document.querySelector('label[for=cfgExp], #cfgExp[aria-label], #cfgExp[aria-labelledby]') || !!document.getElementById('cfgExp').closest('label')"))
    pg.evaluate("() => { document.getElementById('cfgExp').value = ''; }")
    pg.fill('#cfgExp', pg.evaluate("() => __day(20)")); pg.click('#btnSaveCfg')
    pg.wait_for_function("() => location.hash === '#dashboard'", timeout=30000)
    r.check('saved: the date is in the settings of this session', pg.evaluate("() => session.settings.tokenExpires") == pg.evaluate("() => __day(20)"))
    pg.evaluate("location.hash = '#config'"); pg.wait_for_selector('#cfgExp')
    r.check('opening Configuration again shows the saved date', pg.input_value('#cfgExp') == pg.evaluate("() => __day(20)"))
    pg.fill('#cfgPat', TOKEN); pg.click('#btnSaveCfg'); pg.wait_for_selector('form .msg.bad')
    r.check('a new token with the old token\'s date is not accepted (the reminder would be wrong)', 'old token' in pg.inner_text('form .msg') and pg.evaluate("location.hash") == '#config', pg.inner_text('form .msg')[:100])
    pg.fill('#cfgExp', ''); pg.click('#btnSaveCfg'); pg.wait_for_function("() => location.hash === '#dashboard'", timeout=30000)
    r.check('the new token with an empty date clears the reminder', pg.evaluate("() => session.settings.tokenExpires") == '')
    pg.wait_for_selector('#btnNewClient')

    # ---------- Arabic, 360 px phone
    reset(pg)
    pg.set_viewport_size({'width': 360, 'height': 740})
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'ar'")
    pg.evaluate("() => { notify('slow', {}); notify('back', {}); notify('update', {}); notify('signin', { who: 'منى' }); }")
    pg.wait_for_selector('.nt-toast', timeout=5000)
    r.check('Arabic: the toasts are in Arabic', 'اتصال' in pg.inner_text('#toasts') or 'الاتصال' in pg.inner_text('#toasts'), pg.inner_text('#toasts')[:80])
    pg.click('#btnBell'); pg.wait_for_selector('#ntPanel'); pg.wait_for_timeout(300)
    box = pg.evaluate("() => { const b = document.getElementById('ntPanel').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), innerWidth, document.documentElement.scrollWidth]; }")
    r.check('phone, right to left: the panel is inside the screen and the page does not scroll sideways', box[0] >= 0 and box[1] <= box[2] and box[3] <= box[2] + 1, str(box))
    small = pg.evaluate("() => ['#btnBell', '#btnNtRead', '#btnNtClear', '#ntPrefs summary', '#ntSw-slow'].filter((s) => { const e = document.querySelector(s); const r = (e.closest('label') || e).getBoundingClientRect(); return r.height < 40; })")
    r.check('every control of the bell is at least 40 px high', not small, str(small))
    r.check('the panel has a name for screen readers and the words are not squeezed', pg.get_attribute('#ntPanel', 'aria-label') == 'الإشعارات' and pg.evaluate("() => [...document.querySelectorAll('#ntPanel .nt-body span')].every((e) => e.getBoundingClientRect().width > 60)"))
    pg.click('#btnNtRead'); pg.wait_for_timeout(200)
    r.check('"mark all read" clears the badge', pg.locator('#ntCount').count() == 0)
    pg.click('#btnNtClear'); pg.wait_for_selector('#ntEmpty')
    r.check('"clear" empties the list', pg.locator('#ntList').count() == 0)
    pg.keyboard.press('Escape')
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'en'")
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---------- locking clears the list and hides the bell
    reset(pg)
    pg.evaluate("() => { notify('back', {}); }"); r.check('a notice is on the list', count(pg) == 1)
    pg.evaluate("lock()"); pg.wait_for_selector('#lockPw')
    pg.wait_for_function("() => ntList.length === 0 && document.getElementById('btnBell').hidden", timeout=8000)
    r.check('locked: the list is gone and the bell is hidden (nothing is kept for the next person)', True)
    unlock(pg, PW1); pg.wait_for_selector('#adminNav')
    pg.wait_for_function("() => !document.getElementById('btnBell').hidden", timeout=8000)             # the bell is drawn again by the next tick (every two seconds)
    r.check('unlocked again: an empty bell', pg.is_visible('#btnBell') and pg.locator('#ntCount').count() == 0, pg.evaluate("() => JSON.stringify(ntList.map((x) => x.kind + ':' + JSON.stringify(x.vars || {})))"))

    S.errors[n0:] = [e for e in S.errors[n0:] if not (e[1] == 'error' and ('Failed to load resource' in e[2] or 'ERR_INTERNET_DISCONNECTED' in e[2]))]       # the browser logs the requests that failed while it was offline: that is the case being tested
