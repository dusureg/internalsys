"""v4.10 The Invoices register: an invoice for every cost. Every cost of the company (expenses, shipment costs, project cost lines, payroll) is listed with its invoice state (none / recorded /
recorded with its file), the counters say what is still missing, an invoice is added to a cost of any kind from the list (the cost is chosen for it), one invoice per cost, paid / unpaid with the
date of payment, the amount of the invoice may differ from the cost (and says by how much), the file is a picture or PDF sealed like the files of expenses, the record is sealed (INV-0001...),
the filters and the search, the report in Finance > Reports (the costs without an invoice first), Arabic and a phone.
Needs the data of s01-s05, s11-s13 and s17 (expenses, a shipment with a cost, projects with cost lines), and s29 (the files folder)."""
import json, subprocess
from lib import *
from s17_finance import add_expense

FILE = 'data/private/ops/invoices.json'
FILES = 'data/private/files/'


def pdf(n=2000):
    return b'%PDF-1.4\n' + (b'% invoice line of text\n' * (n // 24)) + b'\n%%EOF\n'


def goto(pg, h='#invoices', sel='#ivcScreen'):
    pg.evaluate("(h) => { location.hash = h; }", h); pg.wait_for_selector(sel, timeout=60000); pg.wait_for_timeout(300)


def kpis(pg):
    return pg.evaluate("() => [...document.querySelectorAll('#ivcKpis .kpi')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())")


def rows(pg):
    return pg.evaluate("() => ivcS.rows.map((r) => ({ code: r.code, src: r.src, total: r.total, title: r.title, party: r.party }))")


def num_in(text):
    import re
    m = re.search(r'\d[\d,]*', text); return int(m.group(0).replace(',', '')) if m else -1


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

    # two expenses inside the default window (the expenses of s17 are dated 2019, outside it)
    id_a = add_expense(pg, 'Invoice test: hinges', 'direct', 'materials', 640, day(-10))
    id_b = add_expense(pg, 'Invoice test: workshop rent', 'indirect', 'rent', 2500, day(-3))
    made = [id_a, id_b]

    # ---------- the register ----------
    n_scripts = pg.evaluate("() => [...document.scripts].filter((s) => /views\\/invoices\\.js/.test(s.src)).length")
    r.check('the code of the register is read at most once, however often the screen is opened (that the first visit does not read it at all is checked in s20_audit)', n_scripts <= 1, str(n_scripts))
    goto(pg)
    r.check('it is under Finance: the tab is lit and the menu entry Finance', pg.get_attribute('#secTab-finance-invoices', 'aria-selected') == 'true' and 'Invoices' in pg.inner_text('#secTab-finance-invoices'))
    allrows = rows(pg)
    srcs = sorted({x['src'] for x in allrows})
    r.check('the costs of the last three months from the expenses, the shipments and the projects are listed (payroll too when there are people)', len(allrows) >= 3 and {'expense'} <= set(srcs), f'{len(allrows)} {srcs}')
    r.check('every cost shows its code (V-...), its kind of source, and the state "No invoice" before any invoice exists', pg.locator('.ivc-item').count() == min(len(allrows), 300) and pg.locator('.ivc-item[data-state="none"]').count() == pg.locator('.ivc-item').count())
    k = kpis(pg)
    r.check('four counters: all costs, with an invoice, without, unpaid (nothing recorded yet: all are missing)', len(k) == 4 and str(len(allrows)) in k[0] and ' 0' in (' ' + k[1].split(' ', 1)[-1]) and str(len(allrows)) in k[2], str(k))
    code_e = next(x for x in allrows if x['src'] == 'expense')
    pg.fill('#ivcSearch', code_e['code'])
    r.check('the search finds a cost by its code', pg.locator('.ivc-item').count() >= 1 and pg.locator(f'.ivc-item[data-code="{code_e["code"]}"]').count() == 1)
    pg.fill('#ivcSearch', '')
    pg.uncheck('#ivcSrc-expense'); pg.wait_for_function("() => !document.querySelector('.ivc-item[data-src=\"expense\"]')", timeout=30000)
    r.check('switching a source off removes its costs from the list', pg.locator('.ivc-item[data-src="expense"]').count() == 0)
    pg.check('#ivcSrc-expense'); pg.wait_for_selector('.ivc-item[data-src="expense"]', timeout=30000)

    # ---------- an invoice for an expense ----------
    box = pg.locator(f'.ivc-item[data-code="{code_e["code"]}"] a[data-add]')
    r.check('a cost without an invoice has "Add invoice" (needs the right to edit finance) and a link to the cost itself', box.count() == 1 and box.get_attribute('data-edit') == 'finance' and pg.locator(f'.ivc-item[data-code="{code_e["code"]}"] a:has-text("Open")').count() >= 1)
    box.click(); pg.wait_for_selector('#ivcForm', timeout=30000)
    r.check('the form opens with that cost chosen, its details shown, and the amount and the supplier filled in from it', pg.input_value('#ivcRef') == code_e['code'] and pg.locator('#ivcCost').count() == 1 and num_in(pg.inner_text('#ivcCostAmount')) == int(code_e['total']) and float(pg.input_value('#ivcAmount')) == code_e['total'], f"{pg.input_value('#ivcRef')} {pg.input_value('#ivcAmount')}")
    pg.click('#btnSave'); pg.wait_for_timeout(400)
    r.check('saving with no invoice number and no file is refused', any('number' in m.lower() for m in said()) and 'INV-' not in pg.evaluate('() => location.hash'), str(said()))
    pg.fill('#ivcNo', 'A-1001'); pg.fill('#ivcAmount', str(code_e['total'] + 50)); pg.wait_for_timeout(200)
    r.check('an amount different from the cost says by how much (and which way), without stopping the save', pg.is_visible('#ivcDiff') and '50' in pg.inner_text('#ivcDiff'), pg.inner_text('#ivcDiff'))
    pg.check('#ivcPaid'); pg.wait_for_selector('#ivcPaidOn')
    r.check('"Paid" asks for the date of payment, today by default', pg.input_value('#ivcPaidOn') == day(0))
    save(pg)
    r.check('Save gives INV-0001, kept sealed in one file (no number, no supplier in the clear)', pg.evaluate('() => location.hash') == '#invoices/INV-0001' and set(json.loads(mock.text(FILE))) == {'v', 'iv', 'ct'} and 'A-1001' not in mock.text(FILE))
    n_files = len(mock.paths(FILES))
    pg.set_input_files('#ivcFiles input[type=file]', {'name': 'a1001.pdf', 'mimeType': 'application/pdf', 'buffer': pdf()})
    pg.wait_for_selector('#ivcFiles :text("a1001.pdf")', timeout=30000)
    r.check('the invoice file (a PDF) is added to the record before saving, nothing is uploaded yet', len(mock.paths(FILES)) == n_files)
    save(pg)
    r.check('after Save the file is sealed in the files folder (no PDF header inside)', len(mock.paths(FILES)) == n_files + 1 and not mock.files[mock.paths(FILES)[-1]]['b'].startswith(b'%PDF'))
    pg.evaluate("() => { opsEd.rec.ref = opsEd.rec.ref; }")

    # ---------- one invoice per cost ----------
    goto(pg, '#invoices/new', '#ivcForm')
    pg.select_option('#ivcRef', index=1); pg.fill('#ivcNo', 'DUP-1')
    first_code = pg.input_value('#ivcRef')
    pg.evaluate("(c) => { opsEd.rec.ref = c; }", code_e['code'])
    pg.click('#btnSave'); pg.wait_for_timeout(500)
    r.check('a second invoice for a cost that has one is refused', any('already' in m.lower() or 'has an invoice' in m.lower() or 'one invoice' in m.lower() for m in said()), str(said()[-2:]))
    pg.evaluate("(c) => { opsEd.rec.ref = c; }", first_code)
    r.check('the list of costs offered for a new invoice leaves out the costs that already have one', code_e['code'] not in pg.locator('#ivcRef option').evaluate_all('(o) => o.map((x) => x.value)'))
    pg.fill('#ivcNo', 'B-2002'); save(pg)
    r.check('the second invoice (for another cost) is INV-0002, not paid', pg.evaluate('() => location.hash') == '#invoices/INV-0002' and pg.evaluate("() => opsFind('invoices', 'INV-0002').paid") is False)

    # ---------- other kinds of cost ----------
    others = [x for x in allrows if x['src'] != 'expense' and x['code'] != first_code]
    seen = set()
    for x in others:
        if x['src'] in seen:
            continue
        seen.add(x['src'])
        goto(pg)
        pg.locator(f'.ivc-item[data-code="{x["code"]}"] a[data-add]').click(); pg.wait_for_selector('#ivcForm', timeout=30000)
        pg.fill('#ivcNo', 'C-' + x['src'][:3].upper()); save(pg)
    r.check('invoices can be added to a shipment cost and a project cost as well (each source that has costs)', len(seen) >= 1 and pg.evaluate("() => opsList('invoices').length") == 2 + len(seen), f'{seen} {pg.evaluate("() => opsList(\'invoices\').length")}')

    # ---------- the list again ----------
    goto(pg)
    n_inv = pg.evaluate("() => opsList('invoices').length")
    card = pg.locator(f'.ivc-item[data-code="{code_e["code"]}"]').inner_text()
    r.check('a cost with an invoice shows its number, that it is paid, and the number of files', 'A-1001' in card and 'Paid' in card and '1' in card, card)
    st = pg.evaluate("() => ({ filed: document.querySelectorAll('.ivc-item[data-state=filed]').length, noted: document.querySelectorAll('.ivc-item[data-state=noted]').length, none: document.querySelectorAll('.ivc-item[data-state=none]').length })")
    r.check('the three states are counted right: one filed, the others noted, the rest none', st['filed'] == 1 and st['noted'] == n_inv - 1 and st['none'] == len(allrows) - n_inv, str(st))
    k = kpis(pg)
    import re
    got = [int(re.search(r'(\d+)', x).group(1)) for x in k]
    r.check('the counters follow: costs with an invoice = ' + str(n_inv) + ', and the missing ones are fewer by that many', got[0] == len(allrows) and got[1] == n_inv and got[2] == len(allrows) - n_inv, str(k))
    pg.select_option('#ivcStateFilter', 'filed')
    r.check('the filter "invoice and file" shows the one cost', pg.locator('.ivc-item').count() == 1)
    pg.select_option('#ivcStateFilter', 'unpaid')
    r.check('the filter "unpaid" shows the invoices that are not paid', pg.locator('.ivc-item').count() == n_inv - 1 and all(c == '0' for c in pg.locator('.ivc-item .chip[data-paid]').evaluate_all('(o) => o.map((x) => x.dataset.paid)')))
    pg.select_option('#ivcStateFilter', 'none')
    r.check('the filter "no invoice" shows what is still missing', pg.locator('.ivc-item').count() == len(allrows) - n_inv)
    pg.select_option('#ivcStateFilter', '')

    # ---------- delete one ----------
    goto(pg, '#invoices/INV-0002', '#ivcForm')
    pg.click('#ivcForm .actions .danger'); pg.wait_for_selector('#ivcScreen', timeout=30000)
    r.check('deleting an invoice (after a question) puts its cost back to "No invoice" and the number is not reused', pg.evaluate("() => opsList('invoices').map((x) => x.id).sort().includes('INV-0002')") is False and pg.locator(f'.ivc-item[data-code="{first_code}"][data-state="none"]').count() == 1)

    # ---------- the report ----------
    pg.click('#btnIvcReport'); pg.wait_for_selector('#rpType', timeout=60000)
    open_report(pg, 'invoices')
    r.check('the report is under Finance > Reports and is a private report (a label says so)', 'Invoices' in pg.inner_text('#rpTitle') and pg.inner_text('#rpPaper').lower().count('confidential') >= 1)
    txt = pg.inner_text('#rpPaper')
    r.check('it lists the costs without an invoice and the recorded invoices (A-1001 among them)', 'A-1001' in txt and 'V-' in txt, txt[:300])
    p = f'{SP}/invoices-report.pdf'; pg.emulate_media(media='print'); pg.pdf(path=p, prefer_css_page_size=True, print_background=True); pg.emulate_media(media='screen')
    t = subprocess.run(['pdftotext', '-layout', p, '-'], capture_output=True, text=True).stdout
    r.check('printed, it carries the same numbers', 'A-1001' in t and len(t) > 300, t[:200])
    goto(pg)

    # ---------- Arabic, phone ----------
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="rtl"]', timeout=10000)
    ar = pg.evaluate("() => window.__I18N.ar['ivc.title']")
    r.check('in Arabic the screen has its Arabic title and the state names', ar in pg.inner_text('#ivcScreen') and pg.evaluate("() => document.documentElement.dir") == 'rtl')
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="ltr"]', timeout=10000)
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500)
    sw = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    r.check('on a phone the register and the form do not scroll sideways', sw[0] <= sw[1] + 1, str(sw))
    goto(pg, '#invoices/INV-0001', '#ivcForm'); sw = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    r.check('nor does one invoice', sw[0] <= sw[1] + 1, str(sw))
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # clean up: the invoices and the two expenses of this suite are removed again (later suites count the ledger)
    pg.evaluate("""async (ids) => { for (const x of opsList('invoices').slice()) { for (const id of attIdsOf(x)) await attDel(id); await opsRemove('invoices', x.id); } for (const id of ids) await opsRemove('expenses', id); }""", made)
    r.check('the invoices and the two expenses of this test were removed again', pg.evaluate("() => opsList('invoices').length") == 0 and not [x for x in pg.evaluate("() => opsList('expenses').map((e) => e.id)") if x in made])
    r.check('no browser errors from this part', not [e for e in S.errors[errs0:] if 'Content Security' in e[2] or e[1] == 'pageerror'], str(S.errors[errs0:][:2]))
    pg.remove_listener('dialog', on_dialog)
    goto(pg, '#dashboard', '#adminNav')
