"""v4.10 Sections made of several screens, and the Versions screen.
Documents = Labels & receipts, Reports (the reports about things, not money), Service papers; Finance = Finance, Collections, Invoices, Financial reports. Every screen of a section draws the
same strip of tabs under its heading, the menu has one entry for the section and it stays lit on every screen of it, a report type belongs to the section it is about (the money ones in
Finance, the rest in Documents), the report list of each section is only its own, the tab "Reports" goes back to the report that was open last, and the old addresses still work.
The Versions screen (#versions): the version in use, the next versions with goals, limits and "no paid plan", the delivered ones folded, in both languages, no sideways scroll.
Needs the data of s01-s05, s11-s13, s17 (reports with data), and s51/s52 (service papers and invoices) for the tabs of those two screens."""
from lib import *

DOC_TYPES_MONEY = ('finance', 'collections', 'costs', 'overview', 'payroll', 'invoices')


def goto(pg, h, sel):
    pg.evaluate("(h) => { location.hash = h; }", h); pg.wait_for_selector(sel, timeout=60000); pg.wait_for_timeout(250)


def strip(pg, group):
    return pg.evaluate("(g) => [...document.querySelectorAll('#secTabs-' + g + ' a')].map((a) => [a.id.replace('secTab-' + g + '-', ''), a.getAttribute('aria-selected') === 'true', a.getAttribute('href'), a.textContent.trim()])", group)


def lit(pg):
    return pg.evaluate("() => [...document.querySelectorAll('#navLinks a[aria-current=page]')].map((a) => a.dataset.route)")


def run(S):
    r, pg = S.r, S.admin
    errs0 = len(S.errors)
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---------- the menu ----------
    goto(pg, '#dashboard', '#navLinks')
    routes = pg.evaluate("() => [...document.querySelectorAll('#navLinks a')].map((a) => a.dataset.route)")
    r.check('every menu entry shows a drawn icon (never a missing icon name as text)', pg.evaluate("() => { const a = [...document.querySelectorAll('#navLinks a')]; return a.length > 10 && a.every((x) => x.querySelector('.ico svg')); }"))
    r.check('the menu has one entry for Documents and one for Finance, and none for labels, reports or the service papers', 'documents' in routes and 'finance' in routes and not [x for x in routes if x in ('labels', 'reports', 'service', 'invoices')], str(routes))

    # ---------- Documents ----------
    goto(pg, '#documents', '#secTabs-documents')
    s = strip(pg, 'documents')
    r.check('the address #documents opens the first screen of the section, with a strip of three tabs (Labels & receipts, Reports, Service papers)', [x[0] for x in s] == ['labels', 'reports', 'service'] and s[0][1] and s[0][2] == '#labels', str(s))
    r.check('the menu entry Documents is lit', lit(pg) == ['documents'], str(lit(pg)))
    pg.click('#secTab-documents-service'); pg.wait_for_selector('#svScreen', timeout=60000)
    r.check('the Service papers tab opens that screen with the same strip (its own tab marked) and Documents still lit', strip(pg, 'documents')[2][1] and lit(pg) == ['documents'])
    pg.click('#secTab-documents-reports'); pg.wait_for_selector('#rpPaper', timeout=60000)
    first_doc = pg.input_value('#rpType')
    opts = pg.locator('#rpType option').evaluate_all('(o) => o.map((x) => x.value)')
    r.check('the Reports tab of Documents lists only reports that are not about money (no finance, collections, costs, overview, payroll, invoices)', first_doc not in DOC_TYPES_MONEY and opts and not [x for x in opts if x in DOC_TYPES_MONEY], str(opts))
    r.check('on a report of Documents the Documents entry is lit, and the strip is the Documents strip with Reports marked', lit(pg) == ['documents'] and strip(pg, 'documents')[1][1])
    others = [x for x in opts if x != first_doc]
    if others:
        pg.select_option('#rpType', others[0]); pg.wait_for_selector('#rpPaper', timeout=30000); pg.wait_for_timeout(800)
        goto(pg, '#service', '#svScreen'); pg.click('#secTab-documents-reports'); pg.wait_for_selector('#rpPaper', timeout=60000)
        r.check('the tab Reports goes back to the report that was open last in that section', pg.input_value('#rpType') == others[0], pg.input_value('#rpType'))

    # ---------- Finance ----------
    goto(pg, '#finance', '#secTabs-finance')
    s = strip(pg, 'finance')
    r.check('Finance has four tabs: Finance, Collections, Invoices, Financial reports', [x[0] for x in s] == ['finance', 'collections', 'invoices', 'reports'] and s[0][1], str(s))
    r.check('Finance lit in the menu; Collections has its own entry and is not lit here', 'finance' in lit(pg) and 'collections' not in lit(pg), str(lit(pg)))
    pg.click('#secTab-finance-collections'); pg.wait_for_selector('#secTabs-finance', timeout=60000); pg.wait_for_timeout(500)
    r.check('Collections opens with the Finance strip (its tab marked)', strip(pg, 'finance')[1][1] and pg.evaluate("() => location.hash") == '#collections', pg.evaluate("() => location.hash"))
    pg.click('#secTab-finance-invoices'); pg.wait_for_selector('#ivcScreen', timeout=60000)
    r.check('Invoices opens with the Finance strip', strip(pg, 'finance')[2][1])
    pg.click('#secTab-finance-reports'); pg.wait_for_selector('#rpPaper', timeout=60000)
    fopts = pg.locator('#rpType option').evaluate_all('(o) => o.map((x) => x.value)')
    r.check('Financial reports lists only the money reports (finance, collections, costs, overview, payroll, invoices where allowed)', fopts and all(x in DOC_TYPES_MONEY for x in fopts) and 'finance' in fopts and 'invoices' in fopts, str(fopts))
    r.check('on a financial report the Finance entry is lit and the Finance strip has Financial reports marked', 'finance' in lit(pg) and strip(pg, 'finance')[3][1], str((lit(pg), strip(pg, 'finance'))))
    goto(pg, '#reports/invoices', '#rpPaper')
    r.check('the Invoices register report belongs to Finance (strip, menu and list of reports)', strip(pg, 'finance')[3][1] and 'finance' in lit(pg) and not pg.locator('#secTabs-documents').count())
    goto(pg, '#reports/reorder', '#rpPaper')
    r.check('a report about stock belongs to Documents', pg.locator('#secTabs-documents').count() == 1 and 'documents' in lit(pg) and not pg.locator('#secTabs-finance').count())

    # ---------- the old addresses ----------
    for h, sel in (('#labels', '#lkSheet, #lkScreen, .lk-tabs, h1'), ('#collections', 'h1'), ('#finance', 'h1')):
        goto(pg, h, sel)
    r.check('the old addresses (#labels, #collections, #finance) still open their screens', pg.evaluate("() => location.hash") == '#finance')

    # ---------- phone ----------
    pg.set_viewport_size({'width': 390, 'height': 800}); goto(pg, '#finance', '#secTabs-finance')
    sw = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    r.check('on a phone the strip of tabs scrolls inside itself, the page does not scroll sideways', sw[0] <= sw[1] + 1 and pg.evaluate("() => { const n = document.getElementById('secTabs-finance'); return getComputedStyle(n).overflowX; }") in ('auto', 'scroll'), str(sw))
    pg.set_viewport_size({'width': 1280, 'height': 900})

    # ---------- the Versions screen ----------
    goto(pg, '#dashboard', '#navLinks')
    r.check('the menu has an entry Versions (for the owner) that is not lit on other screens', 'versions' in pg.evaluate("() => [...document.querySelectorAll('#navLinks a')].map((a) => a.dataset.route)") and 'versions' not in lit(pg))
    n_js = pg.evaluate("() => [...document.scripts].filter((s) => /views\\/versions\\.js/.test(s.src)).length")
    r.check('the code of the screen is read at most once (that the first visit does not read it at all is checked in s20_audit)', n_js <= 1, str(n_js))
    pg.click('#navLinks a[data-route="versions"]'); pg.wait_for_selector('#verScreen', timeout=60000)
    r.check('opening the screen read its code exactly once', pg.evaluate("() => [...document.scripts].filter((s) => /views\\/versions\\.js/.test(s.src)).length") == 1)
    r.check('the screen says which version is in use (4.10) and the menu entry is lit', 'You are on 4.10' in pg.inner_text('#verNow') and lit(pg) == ['versions'], pg.inner_text('#verNow'))
    cards = pg.evaluate("() => [...document.querySelectorAll('#verScreen .ver')].map((e) => [e.id, e.dataset.state, e.tagName])")
    ids = [c[0] for c in cards]
    r.check('it lists this version, the next ones in the planned order, the one that waits for approval, and the delivered ones', ids[:1] == ['ver-v410'] and ids.index('ver-v411') < ids.index('ver-v412') < ids.index('ver-v413') < ids.index('ver-v50') < ids.index('ver-v56') < ids.index('ver-v57') < ids.index('ver-vai') < ids.index('ver-v49'), str(ids))
    r.check('the delivered versions are folded away (details), the others are open', all(c[2] == 'DETAILS' for c in cards if c[1] == 'done') and all(c[2] == 'SECTION' for c in cards if c[1] != 'done'))
    r.check('each coming version has a goal, its limits and the note that nothing needs a paid plan', pg.locator('#ver-v411 .hint').count() >= 1 and 'limit' in pg.inner_text('#ver-v411').lower() and 'paid' in pg.inner_text('#ver-v411').lower(), pg.inner_text('#ver-v411')[:200])
    r.check('version 4.11 is the platform upgrade (TypeScript, Vite, React, Tailwind: the next one) and the Intelligence Center waits for management approval', 'TypeScript' in pg.inner_text('#ver-v411') and 'Tailwind' in pg.inner_text('#ver-v411') and pg.get_attribute('#ver-vai', 'data-state') == 'approval' and 'approval' in pg.inner_text('#ver-vai').lower())
    r.check('no text is missing (no key such as ver.v411.i3 shown on the page)', 'ver.' not in pg.inner_text('#verScreen').replace('ver. ', ''), '')
    pg.click('#ver-v49 summary'); pg.wait_for_timeout(150)
    r.check('a delivered version opens on a click and shows what it brought', pg.evaluate("() => document.getElementById('ver-v49').open") and pg.locator('#ver-v49 li').count() >= 5)
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="rtl"]', timeout=10000); pg.wait_for_timeout(300)
    ar = pg.evaluate("() => window.__I18N.ar['ver.title']")
    import re
    body = pg.inner_text('body')
    r.check('in Arabic the screen has its Arabic title, and every coming version is written in Arabic (no English sentence left)', ar in body and all(re.search(r'[\u0600-\u06FF]', pg.inner_text('#' + c)) for c in ('ver-v410', 'ver-v411', 'ver-v412', 'ver-v413', 'ver-vai')), ar)
    pg.click('#btnLang'); pg.wait_for_selector('html[dir="ltr"]', timeout=10000)
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(300)
    sw = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
    r.check('on a phone the screen does not scroll sideways', sw[0] <= sw[1] + 1, str(sw))
    pg.set_viewport_size({'width': 1280, 'height': 900})
    r.check('no browser errors from this part', not [e for e in S.errors[errs0:] if 'Content Security' in e[2] or e[1] == 'pageerror'], str(S.errors[errs0:][:2]))
    goto(pg, '#dashboard', '#adminNav')
