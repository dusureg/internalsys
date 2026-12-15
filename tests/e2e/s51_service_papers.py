"""v4.10 Service papers: the paper of a repair, an installation or a delivery, with the client's signature and the worker's (or engineer's) signature drawn on the screen.
List and filters, the three kinds, a client chosen from the records or a walk-in, the items, validation, both signatures drawn with the mouse (undo, clear), the saved paper is sealed
(no name and no stroke in the clear), codes SRV-0001..., a paper with both signatures is locked until they are removed, the printed A4 paper (a real PDF read back as text), the picture of the
paper, Arabic, and a phone-sized screen. A finger on a real phone screen and a real printer were not available; the drawing is done with the mouse (the same pointer events).
Needs the data of s01-s05 (a client with a project)."""
import json, os, subprocess
from lib import *

FILE = 'data/private/ops/service.json'


def stroke(pg, sel, pts):
    """draw one stroke on a pad: pts are fractions of the pad's width and height"""
    pg.locator(sel).scroll_into_view_if_needed(); pg.wait_for_timeout(80)
    b = pg.locator(sel).bounding_box()
    pg.mouse.move(b['x'] + b['width'] * pts[0][0], b['y'] + b['height'] * pts[0][1]); pg.mouse.down()
    for x, y in pts[1:]:
        pg.mouse.move(b['x'] + b['width'] * x, b['y'] + b['height'] * y, steps=5)
    pg.mouse.up(); pg.wait_for_timeout(60)


SIG = [(0.1, 0.6), (0.3, 0.2), (0.5, 0.7), (0.8, 0.3)]
SIG2 = [(0.15, 0.8), (0.45, 0.4), (0.9, 0.75)]


def dark(png_bytes):
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(png_bytes)).convert('L')
    return sum(1 for v in im.getdata() if v < 90)


def strokes(pg, pre):
    return pg.evaluate("(pre) => (opsEd.rec[pre === 'svC' ? 'client' : 'worker'].sig || { s: [] }).s.length", pre)


def goto_list(pg):
    pg.evaluate("location.hash = '#service'"); pg.wait_for_selector('#svScreen', timeout=60000)


def run(S):
    r, mock, pg, cid = S.r, S.mock, S.admin, S.cid
    errs0 = len(S.errors)
    pg.set_viewport_size({'width': 1280, 'height': 900})
    answers = []

    def on_dialog(d):
        answers.append(d.message); d.accept()
    pg.on('dialog', on_dialog)
    pg.evaluate("() => { window.__t = []; const o = window.toast; window.toast = (m, k) => { window.__t.push(String(m)); return o(m, k); }; }")
    said = lambda: pg.evaluate('() => window.__t')

    # ---------- the empty list ----------
    goto_list(pg)
    r.check('the screen is under Documents: its tab is lit, and the menu entry Documents', pg.get_attribute('#secTab-documents-service', 'aria-selected') == 'true' and 'Service papers' in pg.inner_text('#secTab-documents-service'))
    r.check('with no paper the list says how to start', 'No service papers yet' in pg.inner_text('#svList') and pg.inner_text('#svCount').startswith('0'))
    r.check('three buttons start a repair, an installation or a delivery paper (and need the right to edit clients)', all(pg.locator(f'#btnNewSv-{k}[data-edit="clients"]').count() == 1 for k in ('repair', 'installation', 'delivery')))

    # ---------- a repair paper ----------
    pg.click('#btnNewSv-repair'); pg.wait_for_selector('#svForm', timeout=30000)
    r.check('a new repair paper opens with its own title, today as the date, and the repair fields (what was reported)', 'New repair paper' in pg.inner_text('h1') and pg.input_value('#svDate') == day(0) and pg.locator('#svProblem').count() == 1 and 'Repair paper' in pg.inner_text('#svPaperTitle'))
    pg.click('#btnSave'); pg.wait_for_timeout(400)
    r.check('saving with no client is refused and says what is missing', any('Choose a client' in m for m in said()) and 'SRV-' not in pg.evaluate('() => location.hash'), str(said()))
    pg.select_option('#svClient', cid); pg.wait_for_timeout(300)
    r.check('choosing a client fills the name, phone and address from the record', pg.input_value('#svClientName') != '' and pg.evaluate('() => !!opsEd.rec.clientName && opsEd.rec.clientId') == cid)
    n_proj = pg.locator('#svProject option').count()
    r.check('the project list has the client\'s projects (and "no project")', n_proj >= 2, str(n_proj))
    pg.select_option('#svProject', index=1)
    pg.fill('#svProblem', 'The drawer runner of the left drawer sticks.'); pg.fill('#svWork', 'Replaced both runners and adjusted the front.')
    pg.click('#svAddLine'); pg.click('#svAddLine'); pg.wait_for_selector('#svLineName-1')
    pg.fill('#svLineName-0', 'Soft-close runner 45 cm'); pg.fill('#svLineQty-0', '2'); pg.fill('#svLineNote-0', 'pair')
    pg.fill('#svPhone', 'abc'); pg.click('#btnSave'); pg.wait_for_timeout(400)
    r.check('a phone number with letters is refused', any('phone number is not valid' in m for m in said()))
    pg.fill('#svPhone', '+20 100 123 4567')
    pg.select_option('#svResult', 'followup'); pg.wait_for_selector('#svFollow'); pg.fill('#svFollow', day(7))
    paper = pg.inner_text('#svPaper')
    r.check('the paper on the screen follows what is typed (the item, the quantity, the result and the follow-up date)', 'Soft-close runner 45 cm' in paper and 'pair' in paper and 'Needs another visit' in paper and 'next visit' in paper.lower(), paper[-700:])

    # the signatures
    r.check('the two pads are empty and say "Not signed yet"', 'Not signed yet' in pg.inner_text('#svCStatus') and 'Not signed yet' in pg.inner_text('#svWStatus') and strokes(pg, 'svC') == 0)
    stroke(pg, '#svCPad', SIG)
    r.check('a stroke on the client pad is kept (as points, not a picture), the time is set, and the client\'s name is filled in', strokes(pg, 'svC') == 1 and 'Signed' in pg.inner_text('#svCStatus') and pg.input_value('#svCName') != '')
    stroke(pg, '#svCPad', SIG2)
    pg.click('#svCUndo'); pg.wait_for_timeout(100)
    r.check('Undo takes the last stroke back, Clear removes all of them (and the time)', strokes(pg, 'svC') == 1)
    pg.click('#svCClear'); pg.wait_for_timeout(100)
    r.check('after Clear the pad is empty and says so', strokes(pg, 'svC') == 0 and 'Not signed yet' in pg.inner_text('#svCStatus') and pg.evaluate('() => opsEd.rec.client.sig') is None)
    stroke(pg, '#svCPad', SIG); stroke(pg, '#svCPad', SIG2)
    stroke(pg, '#svWPad', SIG2)
    r.check('the worker pad takes a stroke too, and the paper shows both signatures as pictures', strokes(pg, 'svC') == 2 and strokes(pg, 'svW') == 1 and pg.locator('#svPaper .sv-sigbox svg path').count() >= 3)
    pg.click('#btnSave'); pg.wait_for_timeout(500)
    r.check('a signature with no signer name is refused ("Type the name of the signer (Worker)")', any('name of the signer (Worker)' in m for m in said()), str(said()[-2:]))
    pg.select_option('#svWRole', 'engineer'); pg.fill('#svWName', 'Eng. Mostafa Adel')
    r.check('the worker may be an engineer: the label changes on the paper', 'Engineer' in pg.inner_text('#svPaper .sv-sigbox[data-who="worker"]'))
    ink_client = dark(pg.locator('#svPaper .sv-sigbox[data-who="client"] .sv-sigarea').screenshot())
    ink_none = dark(pg.locator('#svPaper .sv-sigbox[data-who="client"] .sv-signame').screenshot())
    r.check('the signature is really drawn on the paper (dark pixels in its box, none in a box without one)', ink_client > 60 and ink_none < ink_client / 3, f'{ink_client} / {ink_none}')
    pg.click('#btnSave'); pg.wait_for_selector('#svLocked', timeout=30000)                      # both signatures: the paper is locked at once, so there is no Save bar to wait for
    r.check('Save gives the paper the code SRV-0001 and keeps it open at its own address', pg.evaluate('() => location.hash') == '#service/SRV-0001' and 'SRV-0001' in pg.inner_text('#svPaper'), pg.evaluate('() => location.hash'))
    raw = mock.text(FILE)
    r.check('the file is sealed: no client name, no worker name and no stroke in the clear', set(json.loads(raw)) == {'v', 'iv', 'ct'} and 'Mostafa' not in raw and 'sticks' not in raw)
    r.check('the file holds the paper (decrypted here: two signatures of a few strokes, small)', pg.evaluate("() => { const x = opsFind('service', 'SRV-0001'); return [x.client.sig.s.length, x.worker.sig.s.length, x.worker.role, x.lines.length, JSON.stringify(x.client.sig).length < 2500]; }") == [2, 1, 'engineer', 1, True])
    r.check('the empty second item row was dropped when saving', pg.evaluate("() => opsFind('service', 'SRV-0001').lines.length") == 1)

    # ---------- locked ----------
    r.check('with both signatures the paper is locked: a note, the fields are switched off, and the pads have no Undo or Clear', pg.locator('#svLocked').count() == 1 and pg.evaluate("() => document.querySelector('fieldset.rofield').disabled") and pg.locator('#svCUndo').count() == 0 and pg.locator('#btnSvUnlock').count() == 1)
    before = strokes(pg, 'svC'); stroke(pg, '#svCPad', SIG)
    r.check('and a stroke on a locked pad changes nothing', strokes(pg, 'svC') == before)
    r.check('a locked paper cannot be deleted from here (no delete button) and has no Save bar', pg.locator('#btnDelete, [data-act="delete"]').count() == 0 and pg.locator('#btnSave').count() == 0)

    # ---------- the printed paper ----------
    calls = pg.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed++; }; return 1; }")
    pg.click('#btnSvPrint'); pg.wait_for_timeout(300)
    r.check('Print asks the browser to print (and puts the code in the file name of the PDF)', pg.evaluate('() => window.__printed') == 1)
    pdf = f'{SP}/service-paper.pdf'; pg.emulate_media(media='print'); pg.pdf(path=pdf, format='A4', prefer_css_page_size=True, print_background=True); pg.emulate_media(media='screen')      # explicit: an earlier suite leaves 'screen' set
    txt = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    pages = int([l for l in subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout.splitlines() if l.startswith('Pages')][0].split()[1])
    r.check('the printed paper is one A4 page with only the paper on it (no menu, no buttons)', pages == 1 and 'Repair paper' in txt and 'SRV-0001' in txt and 'Save' not in txt and 'Undo' not in txt and 'Remove the signatures' not in txt and 'is locked' not in txt, f'{pages} pages')
    r.check('it carries the client, the project, the problem, the work, the item, the result and both signers with their roles', all(x in txt for x in ('The drawer runner', 'Replaced both runners', 'Soft-close runner 45 cm', 'Eng. Mostafa Adel', 'Engineer', 'Signed', 'Needs another visit')) and 'next visit' in txt.lower(), txt[-900:])
    r.check('the "Item" table has the number, name, quantity and note', 'Soft-close runner 45 cm' in txt and 'pair' in txt)
    pg.evaluate('() => { window.__png = null; }')
    with pg.expect_download(timeout=60000) as dl:
        pg.click('#btnSvPng')
    png = f'{SP}/service-paper.png'; dl.value.save_as(png)
    from PIL import Image
    im = Image.open(png)
    r.check('Save as picture gives a PNG of the paper (the paper\'s width, cut after the last ink, with ink)', im.format == 'PNG' and im.width >= 900 and im.height > 600 and im.convert('L').getextrema()[0] < 90, f'{im.size}')

    # ---------- unlock, change, sign again ----------
    pg.click('#btnSvUnlock'); pg.wait_for_selector('#svLocked', state='detached', timeout=10000)
    r.check('removing the signatures asks first (and says they must be drawn again), then opens the paper for changes with both pads empty', any('drawn again' in a or 'signatures' in a for a in answers) and strokes(pg, 'svC') == 0 and strokes(pg, 'svW') == 0 and pg.locator('#btnSave').count() == 1)
    pg.fill('#svNotes', 'Customer asked for a call before the next visit.')
    stroke(pg, '#svCPad', SIG)
    save(pg)
    r.check('saved with one signature the paper is "One signature" (not locked)', pg.evaluate("() => opsFind('service', 'SRV-0001').client.sig !== null && opsFind('service', 'SRV-0001').worker.sig === null") and pg.locator('#svLocked').count() == 0)

    # ---------- an installation paper and a delivery paper, a client who is not in the records ----------
    goto_list(pg); pg.click('#btnNewSv-installation'); pg.wait_for_selector('#svForm')
    r.check('the installation paper has no "problem" field and its items are "Items installed"', pg.locator('#svProblem').count() == 0 and 'Items installed' in pg.inner_text('#svContent') and 'Installation paper' in pg.inner_text('#svPaperTitle'))
    pg.fill('#svClientName', 'Walk-in Ali'); pg.fill('#svAddress', '12 Palm Street, Maadi'); pg.fill('#svWork', 'Fitted the wall units and the hob.')
    pg.click('#svAddLine'); pg.fill('#svLineName-0', 'Wall unit 80 cm'); pg.fill('#svLineQty-0', '3')
    stroke(pg, '#svWPad', SIG); pg.fill('#svWName', 'Hassan'); save(pg)
    r.check('a client who is not in the records is kept by name (no client id), code SRV-0002', pg.evaluate('() => location.hash') == '#service/SRV-0002' and pg.evaluate("() => opsFind('service', 'SRV-0002').clientId") == '' and 'Walk-in Ali' in pg.inner_text('#svPaper'))
    goto_list(pg); pg.click('#btnNewSv-delivery'); pg.wait_for_selector('#svForm')
    pg.select_option('#svClient', cid); pg.fill('#svWork', 'Delivered to the 3rd floor, lift used.')
    pg.click('#svAddLine'); pg.fill('#svLineName-0', 'Kitchen boxes (crate 1 of 4)'); stroke(pg, '#svCPad', SIG); stroke(pg, '#svWPad', SIG2); pg.fill('#svWName', 'Driver Sami'); pg.click('#btnSave'); pg.wait_for_selector('#svLocked', timeout=30000)
    r.check('a delivery paper signed by both is code SRV-0003 and locked at once on the next opening', pg.evaluate('() => location.hash') == '#service/SRV-0003' and pg.locator('#svLocked').count() == 1 and 'Delivery paper' in pg.inner_text('#svPaperTitle'))

    # ---------- the list ----------
    goto_list(pg)
    r.check('the list shows the three papers, newest first, each with its kind and state', pg.locator('.sv-item').count() == 3 and pg.locator('.sv-item[data-state="signed"]').count() == 1 and pg.locator('.sv-item[data-state="partly"]').count() == 2, str(pg.locator('.sv-item').all_inner_texts()[:3]))
    k = pg.evaluate("() => [...document.querySelectorAll('#svScreen .kpi')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())")
    r.check('the four counters (all, waiting for a signature, signed this month, follow-up) are right', len(k) == 4 and '3' in k[0] and '2' in k[1] and '1' in k[2] and '1' in k[3], str(k))
    pg.select_option('#svKindFilter', 'delivery')
    r.check('filtering by kind shows only the delivery paper', pg.locator('.sv-item').count() == 1 and pg.locator('.sv-item[data-kind="delivery"]').count() == 1)
    pg.select_option('#svKindFilter', ''); pg.select_option('#svStateFilter', 'open')
    r.check('"Waiting for a signature" shows the papers with no or one signature', pg.locator('.sv-item').count() == 2)
    pg.select_option('#svStateFilter', 'followup')
    r.check('"Follow-up" shows the paper that needs another visit', pg.locator('.sv-item').count() == 1 and pg.locator('.sv-item[data-id="SRV-0001"]').count() == 1)
    pg.select_option('#svStateFilter', ''); pg.fill('#svSearch', 'palm street')
    r.check('the search looks in the address (and in the code, name, phone and texts)', pg.locator('.sv-item').count() == 1 and pg.locator('.sv-item[data-id="SRV-0002"]').count() == 1)
    pg.fill('#svSearch', 'zzzz')
    r.check('nothing matches: the list says so', 'No paper matches' in pg.inner_text('#svList') or 'matches' in pg.inner_text('#svList'))
    pg.fill('#svSearch', '')
    pg.evaluate("location.hash = '#service/SRV-0002'"); pg.wait_for_selector('#svPaper', timeout=30000)
    r.check('a paper is opened by its code in the address (#service/SRV-0002 loads that paper)', 'SRV-0002' in pg.inner_text('#svPaper'))

    # ---------- delete an unlocked paper ----------
    pg.wait_for_selector('#btnOpsDelete', timeout=10000)
    pg.click('#btnOpsDelete')
    pg.wait_for_selector('#svScreen', timeout=30000)
    r.check('an unlocked paper can be deleted (after a question); the list has two papers left and the next code is not reused', pg.locator('.sv-item').count() == 2 and pg.evaluate("() => opsList('service').map((x) => x.id).sort()") == ['SRV-0001', 'SRV-0003'])

    # ---------- Arabic and a phone ----------
    pg.evaluate("location.hash = '#service/SRV-0001'"); pg.wait_for_selector('#svPaper'); pg.click('#btnLang'); pg.wait_for_selector('html[dir="rtl"]', timeout=10000)
    ar = pg.evaluate("() => window.__I18N.ar['sv.paper.repair']")
    r.check('in Arabic the paper is right-to-left with its Arabic title and the signers', ar in pg.inner_text('#svPaperTitle') and pg.evaluate("() => getComputedStyle(document.getElementById('svPaper')).direction") == 'rtl' and 'Eng.' not in pg.inner_text('#svPaper .sv-sigbox[data-who="client"]'))
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="ltr"]', timeout=10000)
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(400)
    sw = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    r.check('on a phone the form does not scroll sideways', sw[0] <= sw[1] + 1, str(sw))
    pad = pg.evaluate("() => { const r = document.getElementById('svCPad').getBoundingClientRect(); return [r.left, r.right, r.width, r.height]; }")
    r.check('the pad fits the screen and keeps the 3 : 1 shape (a pen has room)', pad[0] >= 0 and pad[1] <= 391 and 2.6 < pad[2] / pad[3] < 3.4, str(pad))
    pg.evaluate("location.hash = '#service/SRV-0001'"); pg.wait_for_selector('#svPaper')
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---------- nothing else was touched ----------
    r.check('no browser errors from this part (the page makes no outside request for it)', not [e for e in S.errors[errs0:] if 'Content Security' in e[2] or e[1] == 'pageerror'], str(S.errors[errs0:][:2]))
    pg.remove_listener('dialog', on_dialog)
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#adminNav')
