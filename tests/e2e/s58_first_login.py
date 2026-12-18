"""First sign-in of the administrator on a new device with the GitHub token (4.11 fix).
Before: on a device where a team member had signed in once, #config showed the member form again and the setup link did nothing,
so the administrator could not connect that device. Also: the password was asked twice even when the repository already had one,
and a wrong password or token gave a vague error after the device had already been written to."""
import json
from mockgh import TOKEN, ADMIN_URL
from lib import *

CFG = "localStorage.getItem('dsp.config.v1')"


def run(S):
    r, mock = S.r, S.mock
    n0 = len(S.errors)

    # ---- a fresh device (the repository already has its vault from s01)
    ctx, pg = new_page(S, 'newdev')
    pg.goto(ADMIN_URL + '#dashboard'); pg.wait_for_selector('#btnSaveCfg')
    r.check('fresh device: #dashboard opens the first-time page', pg.evaluate('location.hash') == '#config')
    r.check('repository is prefilled from the address this page was opened from', pg.input_value('#cfgUser') == 'abdo' and pg.input_value('#cfgRepo') == 'portal')
    r.check('the button says what it does (Connect this device)', 'Connect this device' in pg.inner_text('#btnSaveCfg'))
    r.check('a member can find their own sign-in from here', pg.is_visible('#lnkMember'))
    r.check('before the repository is checked both password boxes show', pg.is_visible('#cfgPw2'))

    pg.fill('#cfgRepo', 'https://github.com/abdo/portal.git'); pg.focus('#cfgPat')
    r.check('a pasted GitHub address fills the owner and the repository', pg.input_value('#cfgUser') == 'abdo' and pg.input_value('#cfgRepo') == 'portal', pg.input_value('#cfgRepo'))
    pg.fill('#cfgUser', 'abdo/portal'); pg.focus('#cfgPat')
    r.check('owner/name pasted into the first box fills both', pg.input_value('#cfgUser') == 'abdo' and pg.input_value('#cfgRepo') == 'portal')

    pg.click('#btnSaveCfg'); pg.wait_for_selector('form .msg:has-text("Paste your GitHub token")')
    r.check('no token: told to paste it, with where it comes from', 'Contents: Read and write' in pg.inner_text('form .msg'))
    pg.fill('#cfgPat', TOKEN); pg.click('#btnSaveCfg'); pg.wait_for_selector('form .msg:has-text("Type the admin password")')
    r.check('no password: told to type it', True)

    pg.click('#btnShowPat')
    r.check('the token can be shown while typing (phone) and hidden again', pg.get_attribute('#cfgPat', 'type') == 'text')
    pg.click('#btnShowPat'); r.check('hidden again', pg.get_attribute('#cfgPat', 'type') == 'password')

    # a token GitHub does not accept: said so, with what to do, nothing saved here
    pg.fill('#cfgPat', 'github_pat_WRONGWRONGWRONG1234'); pg.fill('#cfgPw', PW1); pg.click('#btnSaveCfg')
    pg.wait_for_selector('form .msg:has-text("rejected the token")')
    r.check('wrong token: GitHub\'s answer plus how to make a token', 'Contents: Read and write' in pg.inner_text('form .msg'))
    r.check('wrong token: nothing was saved on this device', pg.evaluate(CFG) is None)

    # a token that does not look like one: a hint, never a block
    pg.fill('#cfgPat', 'not a token'); pg.click('#btnSaveCfg'); pg.wait_for_selector('form .msg:has-text("does not look like a GitHub token")')
    r.check('odd text in the token box: the hint is shown', True)

    # the right token, a wrong password: the repository has its vault, so only one password is asked and a wrong one is explained
    pg.fill('#cfgPat', '  Bearer ' + TOKEN + '  '); pg.fill('#cfgPw', 'a wrong admin password'); pg.click('#btnSaveCfg')
    pg.wait_for_selector('form .msg:has-text("not the admin password of this repository")')
    r.check('wrong password: token accepted (Bearer and spaces ignored), the message names the repository', 'abdo/portal' in pg.inner_text('form .msg'))
    r.check('the repository already has a vault: the confirm box is gone, the hint asks for the existing password',
            not pg.is_visible('#cfgPw2') and 'already has an admin password' in pg.inner_text('#cfgPwHint'))
    r.check('wrong password: nothing was saved on this device', pg.evaluate(CFG) is None)
    r.check('wrong password noted for the Security report, but it never starts a wait', pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('dsp.sec.v1')); return s.list.length === 1 && s.run === 0 && !s.until; })()"))
    for _ in range(6):                                                              # even many wrong passwords in a row never lock the first-time page
        pg.fill('#cfgPw', 'still the wrong one'); pg.click('#btnSaveCfg'); pg.wait_for_function("() => !document.querySelector('#btnSaveCfg').disabled", timeout=15000)
    r.check('six more wrong passwords: still no wait, the button is usable', pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('dsp.sec.v1')); return s.run === 0 && !s.until; })()") and not pg.is_disabled('#btnSaveCfg'))
    pg.click('#btnTest'); pg.wait_for_selector('form .msg:has-text("A private vault already exists")')
    r.check('Test connection tells the same: vault found', 'Connected to abdo/portal' in pg.inner_text('form .msg'))

    # the right password: one box is enough
    pg.fill('#cfgPw', PW1); pg.click('#btnSaveCfg')
    pg.wait_for_selector('.toast:has-text("Connected to abdo/portal")', timeout=30000)
    pg.wait_for_function("() => location.hash === '#dashboard'", timeout=15000)
    r.check('first sign-in done: the dashboard is open', pg.is_visible('#adminNav'))
    cfg_raw = pg.evaluate(CFG)
    r.check('the sealed connection is saved; token and password are not in it', cfg_raw is not None and TOKEN not in cfg_raw and PW1 not in cfg_raw)
    r.check('the wrong tries were handed to the history and the list restarted', pg.evaluate("JSON.parse(localStorage.getItem('dsp.sec.v1')).list.length") == 0)
    # the next visit only needs the admin password
    pg.evaluate('lock()'); pg.wait_for_selector('#lockPw')
    unlock(pg, PW1); pg.wait_for_selector('#adminNav')
    r.check('after locking, the admin password alone opens it again', True)
    ctx.close()

    # ---- a device where a team member signed in before (this was the broken case)
    ctx, pg = new_page(S, 'teamdev')
    pg.goto(ADMIN_URL + '#signin'); pg.wait_for_selector('#tmUser')
    pg.evaluate("localStorage.setItem('dsp.team.v1', JSON.stringify({user: 'abdo', repo: 'portal', name: 'somebody'}))")
    pg.goto(ADMIN_URL + '#dashboard'); pg.wait_for_selector('#tmUser')
    r.check('member device: the member form opens (it knows a member)', pg.is_visible('#btnTmSignIn'))
    r.check('member device: the administrator tab and the setup button are both there', pg.is_visible('#gateTab-admin') and pg.is_visible('#lnkSetup'))
    pg.click('#lnkSetup'); pg.wait_for_selector('#cfgPat')
    r.check('the setup button opens the administrator\'s first-time page', pg.evaluate('location.hash') == '#config' and pg.is_visible('#btnSaveCfg'))
    pg.click('#lnkMember'); pg.wait_for_selector('#tmUser')
    pg.click('#gateTab-admin'); pg.wait_for_selector('#cfgPat')
    r.check('the administrator tab does the same', pg.evaluate('location.hash') == '#config')
    pg.goto(ADMIN_URL + '#config'); pg.wait_for_selector('#cfgPat')
    r.check('opening #config directly on a member device shows the setup form (was: the member form again)', pg.is_visible('#btnSaveCfg'))
    keys_before = {k: mock.text(k) for k in mock.paths('data/private/keys/')}      # a new token for an existing system (an expired one was replaced): the members' envelopes hold the token
    pg.fill('#cfgPat', TOKEN); pg.fill('#cfgPw', PW1); pg.click('#btnSaveCfg')
    pg.wait_for_selector('.toast:has-text("Connected to abdo/portal")', timeout=30000)
    pg.wait_for_selector('#adminNav')
    r.check('member device: the administrator connects with the token and password', pg.evaluate(CFG) is not None)
    wait_until(pg, lambda: any(mock.text(k) != v for k, v in keys_before.items()), 30, what='the members\' access files to be written again')
    r.check('a new token on the first-time page also writes every member\'s access file again (they would keep the expired token otherwise)', len(keys_before) >= 1 and all(mock.text(k) != v for k, v in keys_before.items() if json.loads(v).get('env')), str(len(keys_before)))
    ctx.close()

    # ---- Arabic, 360 px phone
    ctx, pg = new_page(S, 'phonedev')
    pg.set_viewport_size({'width': 360, 'height': 740})
    pg.goto(ADMIN_URL + '#config'); pg.wait_for_selector('#cfgPat')
    pg.click('#btnLang'); pg.wait_for_function("() => document.documentElement.lang === 'ar'", timeout=10000)
    r.check('Arabic: right to left, the button is in Arabic', pg.evaluate("document.documentElement.dir") == 'rtl' and 'ربط هذا الجهاز' in pg.inner_text('#btnSaveCfg'))
    r.check('phone: no sideways scroll', pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    small = pg.evaluate("() => ['#btnSaveCfg', '#btnTest', '#btnShowPat', '#cfgPat', '#cfgPw'].filter((s) => document.querySelector(s).getBoundingClientRect().height < 40)")
    r.check('phone: every control is at least 40 px high', not small, str(small))
    r.check('phone: fields are 16 px or bigger', pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#cfgPat')).fontSize) >= 16"))
    pg.fill('#cfgPat', 'github_pat_WRONGWRONGWRONG1234'); pg.fill('#cfgPw', PW1); pg.click('#btnSaveCfg')
    pg.wait_for_selector('form .msg:has-text("GitHub")', timeout=15000); pg.wait_for_timeout(300)
    r.check('Arabic: the message is in Arabic and still no sideways scroll', 'رمز' in pg.inner_text('form .msg') and pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), pg.inner_text('form .msg')[:120])
    ctx.close()

    # the shared admin page still holds the settings it loaded before other devices wrote them: start it again (as a person would after using another device)
    pg = S.admin; pg.reload(); pg.wait_for_selector('#lockPw'); unlock(pg, PW1); pg.wait_for_selector('#adminNav')
    S.errors[n0:] = [e for e in S.errors[n0:] if not (e[1] == 'error' and 'Failed to load resource' in e[2] and '401' in e[2])]       # the browser logs the refused wrong token (401): that is the case being tested
