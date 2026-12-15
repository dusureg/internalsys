"""v4.10 Pictures from the internet. A search window for free pictures (Wikimedia Commons, Openverse; both mocked here, the real sites cannot be reached from the test machine):
several pictures chosen for a project's Photos tab, one for the picture of a product; the author and licence go into the caption; the chosen pictures are copied, made smaller and
sealed like a photo from the device; a page of results, a free limit (429), a blocked network, nothing found, a site that answers with something that is not a picture, and a link
that is not https are all handled; the client page never talks to those sites; the window fits a phone and shows Arabic.
Needs the data of s01-s05 (a client with a project) and s29 (an inventory that takes a picture)."""
import json, re
from urllib.parse import parse_qs, urlparse
from lib import *

HOSTS = ('commons.wikimedia.org', 'upload.wikimedia.org', 'api.openverse.org')


def asked(mock, host, part=''):
    return [x for x in mock.reqlog if host in x[2] and part in x[2]]


def search(pg, text, wait='.olt'):
    pg.fill('#olQuery', text); pg.click('#olGo'); pg.wait_for_selector(wait, timeout=15000)


def open_win(pg, btn):
    pg.click(btn); pg.wait_for_selector('#olDlg[open]', timeout=30000)


def run(S):
    r, mock, pg, cid = S.r, S.mock, S.admin, S.cid
    errs0 = len(S.errors)
    pg.set_viewport_size({'width': 1280, 'height': 900})
    pg.evaluate(f"location.hash = '#manage/{cid}'"); pg.wait_for_selector('#tab-photos', timeout=30000); pg.click('#tab-photos'); pg.wait_for_selector('#btnUpload')
    base_files = len(mock.paths(f'data/clients/{cid}/')); n_photos = pg.locator('.ph').count()

    # ---------- the window ----------
    r.check('the Photos tab has an "Add from the internet" button next to the upload button', pg.locator('#btnOnline').count() == 1 and pg.locator('#btnOnline').is_enabled() and 'internet' in pg.inner_text('#btnOnline'))
    n_code = pg.evaluate("() => [...document.scripts].filter((s) => /online-images/.test(s.src)).length")
    r.check('its code is not read until the button is used (the first visit stays small)', n_code == 0)
    open_win(pg, '#btnOnline')
    r.check('the window opens with a source choice (Commons, Openverse), a search box with the focus, and a note about licences',
            pg.locator('#olSource option').all_inner_texts() == ['Wikimedia Commons', 'Openverse (commercial use allowed)'] and pg.evaluate("() => document.activeElement.id") == 'olQuery' and 'licence' in pg.inner_text('#olDlg'))
    r.check('nothing is shown or asked before a search (no grid, no request to either site)', pg.locator('.olt').count() == 0 and not [x for h in HOSTS for x in asked(mock, h)])
    pg.click('#olGo'); pg.wait_for_timeout(300)
    r.check('searching with an empty box asks nothing', not asked(mock, 'commons.wikimedia.org'))

    # ---------- Commons ----------
    search(pg, 'oak kitchen')
    tiles = pg.locator('.olt').count(); txt = pg.inner_text('#olGrid')
    r.check('Commons: three pictures are listed (the SVG drawing is left out, it is not a photograph)', tiles == 3 and 'Plan' not in txt, f'{tiles}')
    r.check('each shows its title, the author without any markup, and the licence', 'Oak kitchen 1' in txt and 'by Jane Doe' in txt and 'CC BY-SA 4.0' in txt and '<' not in txt, txt[:200])
    link = pg.locator('.olt a').first
    r.check('the source page is a link that opens in a new tab without handing over the page address', (link.get_attribute('href') or '').startswith('https://commons.wikimedia.org/wiki/File:') and 'noopener' in (link.get_attribute('rel') or '') and link.get_attribute('target') == '_blank')
    q = parse_qs(urlparse(asked(mock, 'commons.wikimedia.org')[0][2]).query)
    r.check('the request asks for pictures only (namespace 6, bitmaps), 20 at a time, in the form a page may read from another site (origin=*)', q.get('gsrnamespace') == ['6'] and q.get('gsrsearch') == ['oak kitchen filetype:bitmap'] and q.get('gsrlimit') == ['20'] and q.get('origin') == ['*'], str(q))
    prev = pg.locator('.olt img').first.get_attribute('src')
    r.check('the preview is the small size (330 px) of the picture, and carries no referrer', '/330px-' in prev and pg.locator('.olt img').first.get_attribute('referrerpolicy') == 'no-referrer', prev)
    r.check('a "More results" button is shown; it adds the next page below and then goes away', pg.is_visible('#olMore'))
    pg.click('#olMore'); pg.wait_for_function("() => document.querySelectorAll('.olt').length === 5", timeout=15000)
    r.check('the next page was asked from where the first ended (offset 3)', 'gsroffset=3' in asked(mock, 'commons.wikimedia.org')[-1][2] and not pg.is_visible('#olMore'))
    r.check('a message says how many were found', '5 pictures found' in pg.inner_text('#olMsg'), pg.inner_text('#olMsg'))

    # ---------- several for a project ----------
    r.check('the "Add" button waits until a picture is chosen', pg.locator('#olUse').is_disabled() and '0' in pg.inner_text('#olUse'))
    pg.locator('.olt .olimg').nth(0).click(); pg.locator('.olt .olimg').nth(2).click()
    r.check('a chosen picture is marked (pressed, outlined) and the button counts them', pg.locator('.olt[data-on="1"]').count() == 2 and pg.get_attribute('.olt:nth-child(1) .olimg', 'aria-pressed') == 'true' and '2' in pg.inner_text('#olUse') and pg.locator('#olUse').is_enabled())
    pg.locator('.olt .olimg').nth(2).click()
    r.check('choosing it again takes it back', pg.locator('.olt[data-on="1"]').count() == 1 and '1' in pg.inner_text('#olUse'))
    pg.locator('.olt .olimg').nth(1).click()
    before = mock.files[f'data/clients/{cid}.json']['sha']
    pg.click('#olUse')
    pg.wait_for_selector('#olDlg', state='detached', timeout=30000)
    wait_until(pg, lambda: len(mock.paths(f'data/clients/{cid}/')) == base_files + 4, what='two pictures sealed (thumbnail + full each)')
    wait_until(pg, lambda: mock.files[f'data/clients/{cid}.json']['sha'] != before, what='the project saved after the pictures')
    r.check('the window closes and the two pictures are in the project, sealed like any photo (a thumbnail and a full file each, no picture header in them)',
            pg.locator('.ph').count() == n_photos + 2 and all(not mock.files[f]['b'].startswith((b'\xff\xd8', b'\x89PNG')) for f in mock.paths(f'data/clients/{cid}/')))
    caps = pg.evaluate("() => [...document.querySelectorAll('.ph .ctl input')].map((i) => i.value).slice(-2)")
    r.check('the author and licence are the captions', caps == ['Oak kitchen 1 — Jane Doe · CC BY-SA 4.0', 'Oak kitchen 2 — Jane Doe · CC BY-SA 4.0'], str(caps))
    r.check('the pictures were taken at 1280 px wide (the size asked for), not the original of several megabytes', len(asked(mock, 'upload.wikimedia.org', '/1280px-Oak_kitchen_1.jpg')) >= 1 and not [x for x in asked(mock, 'upload.wikimedia.org') if x[2].endswith('/commons/a/ab/Oak_kitchen_1.jpg')])
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#adminNav'); pg.evaluate(f"location.hash = '#manage/{cid}'"); pg.wait_for_selector('#tab-photos', timeout=30000); pg.click('#tab-photos'); pg.wait_for_selector('.ph', timeout=30000)
    r.check('the screen opened again shows them, with their captions (they are real photos of the project now)', pg.locator('.ph').count() == n_photos + 2 and 'Oak kitchen 1 — Jane Doe' in pg.evaluate("() => [...document.querySelectorAll('.ph .ctl input')].map((i) => i.value).join('|')"))

    # ---------- the free limit, a blocked network, nothing found ----------
    errs_net = len(S.errors)
    open_win(pg, '#btnOnline')
    mock.online = 'limit'; search(pg, 'oak', '.msg.bad')
    r.check('at the free limit of a site (429) the window says so, offers the other source, and says nothing is charged', 'free limit' in pg.inner_text('.msg.bad') and 'Nothing is charged' in pg.inner_text('.msg.bad') and pg.locator('.olt').count() == 0)
    mock.online = 'fail'; pg.click('#olGo'); pg.wait_for_function("() => /could not be reached/.test(document.querySelector('.msg.bad')?.textContent || '')", timeout=15000)
    r.check('with no connection the window says the site could not be reached, and stays usable', 'could not be reached' in pg.inner_text('.msg.bad') and pg.locator('#olGo').is_enabled())
    mock.online = 'ok'; pg.select_option('#olSource', 'openverse'); pg.wait_for_selector('.olt', timeout=15000)
    r.check('changing the source searches again at once with the same words', pg.locator('.olt').count() == 3 and 'Walnut cabinet 1' in pg.inner_text('#olGrid'))
    r.check('Openverse: only pictures that allow commercial use are asked for, and no adult content', 'license_type=commercial' in asked(mock, 'api.openverse.org', '/v1/images/?')[-1][2] and 'mature=false' in asked(mock, 'api.openverse.org', '/v1/images/?')[-1][2])
    r.check('its licence is shown the way people write it (CC BY 4.0, CC0), and a link that is not https is not made a link',
            'CC BY 4.0' in pg.inner_text('#olGrid') and 'CC0' in pg.inner_text('#olGrid') and pg.locator('.olt a').count() == 2 and pg.locator('.olt a[href^="javascript"]').count() == 0)
    pg.fill('#olQuery', 'nothingfound'); pg.click('#olGo'); pg.wait_for_selector('.msg.warn', timeout=15000)
    r.check('a search that finds nothing says so and clears the old results', 'Nothing found' in pg.inner_text('.msg.warn') and pg.locator('.olt').count() == 0)

    # ---------- a picture that cannot be copied ----------
    pg.fill('#olQuery', 'walnut'); pg.click('#olGo'); pg.wait_for_selector('.olt', timeout=15000)
    cnt = pg.locator('.ph').count() if pg.locator('.ph').count() else 0
    broken = pg.locator('.olt', has_text='Broken one').locator('.olimg'); broken.click(); pg.click('#olUse')
    pg.wait_for_selector('.msg.bad', timeout=20000)
    r.check('a site that answers with something that is not a picture is refused with the picture\'s name, and the window stays open', 'usable picture' in pg.inner_text('.msg.bad') and pg.locator('#olDlg[open]').count() == 1)
    broken.click()
    pg.locator('.olt', has_text='Walnut cabinet 1').locator('.olimg').click()
    n0 = len(mock.paths(f'data/clients/{cid}/'))
    pg.click('#olUse'); pg.wait_for_selector('#olDlg', state='detached', timeout=30000)
    wait_until(pg, lambda: len(mock.paths(f'data/clients/{cid}/')) == n0 + 2, what='the walnut picture sealed')
    r.check('an Openverse picture is taken from Openverse\'s own thumbnail address (the larger copy asked for), never from the site that holds the original', len(asked(mock, 'api.openverse.org', '/ov0001/thumb/?full_size=true')) == 1 and not asked(mock, 'blocked.example.org'))
    caps = pg.evaluate("() => [...document.querySelectorAll('.ph .ctl input')].map((i) => i.value)")
    r.check('its caption names the author and the licence (CC BY 4.0)', 'Walnut cabinet 1 — A. Maker · CC BY 4.0' in caps, str(caps[-2:]))
    S.errors[errs_net:] = [e for e in S.errors[errs_net:] if not ('Failed to load resource' in e[2] or 'ERR_' in e[2])]                # the refused and blocked addresses of this part are expected

    # ---------- the picture of a product ----------
    dialogs = lambda d: d.accept()
    pg.on('dialog', dialogs)
    pg.evaluate("location.hash = '#inventory'"); pg.wait_for_selector('#btnNewItem', timeout=60000)
    pg.click('#btnNewItem'); pg.wait_for_selector('#btnImgOnline')
    open_win(pg, '#btnImgOnline')
    r.check('for a product only one picture is chosen: there is no "Add selected" button', pg.locator('#olUse').count() == 0)
    search(pg, 'oak kitchen')
    pg.locator('.olt .olimg').first.click()
    pg.wait_for_selector('#olDlg', state='detached', timeout=30000); pg.wait_for_selector('img#invImagePreview', timeout=30000)
    thumb = pg.evaluate('() => opsEd.rec.thumb'); iid = pg.evaluate('() => opsEd.rec.image')
    r.check('choosing it closes the window and the product gets a small picture and a file id (the same as a file from the device)', thumb.startswith('data:image/jpeg;base64,') and len(thumb) <= 4500 and re.fullmatch(r'f[0-9a-f]{16}', iid), f'{len(thumb)} {iid}')
    r.check('the credit is shown for the product (it has no caption)', pg.locator('.toast:has-text("Credit for this picture: Oak kitchen 1 — Jane Doe")').count() >= 1)
    pg.evaluate("location.hash = '#inventory'"); pg.wait_for_selector('#invList', timeout=30000)
    pg.remove_listener('dialog', dialogs)

    # ---------- phone and Arabic ----------
    pg.evaluate(f"location.hash = '#manage/{cid}'"); pg.wait_for_selector('#tab-photos', timeout=30000); pg.click('#tab-photos'); pg.wait_for_selector('#btnOnline')
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(300)
    open_win(pg, '#btnOnline'); search(pg, 'oak kitchen')
    box = pg.evaluate("() => { const r = document.getElementById('olDlg').getBoundingClientRect(); return { l: r.left, r: r.right, sw: document.getElementById('olDlg').scrollWidth, cw: document.getElementById('olDlg').clientWidth }; }")
    r.check('on a phone the window fits the screen and does not scroll sideways', box['l'] >= 0 and box['r'] <= 391 and box['sw'] <= box['cw'] + 1, str(box))
    r.check('and the search bar is in two rows (source on top)', pg.evaluate("() => document.getElementById('olSource').getBoundingClientRect().bottom <= document.getElementById('olQuery').getBoundingClientRect().top + 2"))
    pg.keyboard.press('Escape'); pg.wait_for_selector('#olDlg', state='detached', timeout=5000)
    r.check('Escape closes the window', True)
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="rtl"]', timeout=10000)
    open_win(pg, '#btnOnline')
    r.check('in Arabic the window is right-to-left, with its own title, note and button', 'صور من الإنترنت' in pg.inner_text('#olDlg') and 'الترخيص' in pg.inner_text('#olDlg') and pg.evaluate("() => getComputedStyle(document.getElementById('olDlg')).direction") == 'rtl')
    pg.keyboard.press('Escape'); pg.wait_for_selector('#olDlg', state='detached', timeout=5000)
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="ltr"]', timeout=10000)
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---------- the client never talks to those sites ----------
    leaked = [x for x in mock.reqlog if x[0] == 'client' and any(h in x[2] for h in HOSTS)]
    r.check('the client page never asked any of the three picture addresses', not leaked, str(leaked[:2]))
    r.check('no browser security complaint (the admin page may ask exactly those addresses)', not [e for e in S.errors[errs0:] if 'Content Security' in e[2] or 'Refused' in e[2]], str([e for e in S.errors[errs0:]][:2]))
    S.errors[errs0:] = [e for e in S.errors[errs0:] if not ('Failed to load resource' in e[2] and ('429' in e[2] or 'ERR_' in e[2]))]

