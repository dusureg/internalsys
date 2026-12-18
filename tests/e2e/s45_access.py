"""v4.9 Look & access: pausing and stopping client access. One client paused (with a note in both languages and a day it ends), stopped (the project is taken out of the published file),
resumed; the whole portal paused from Settings; what the client page shows each time (the note, no key box, nothing looked up); what is and is not in the published files; the history.
Needs the data of s01-s05 (a published client with projects)."""
import json
from mockgh import BASE
from lib import *

NOTE_EN = 'Access is paused until the final payment is settled. <img src=x onerror="window.__xss=1">'
NOTE_AR = 'تم إيقاف الوصول مؤقتًا حتى سداد الدفعة الأخيرة.'


def pub(mock, cid):
    return json.loads(mock.text(f'data/clients/{cid}.json'))


def open_editor(pg, cid):
    pg.evaluate(f"location.hash = '#manage/{cid}'"); pg.wait_for_selector('#accCard', timeout=30000)


def save(pg):
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSave'); toast_text(pg, 'Saved and published', 30000); pg.wait_for_selector('#accCard')


def run(S):
    r, mock, pg, cid = S.r, S.mock, S.admin, S.cid
    sku = S.skus[0]
    pg.set_viewport_size({'width': 1280, 'height': 900})
    on_dialog = lambda d: d.accept()
    pg.on('dialog', on_dialog)                                                       # removed at the end: later suites bring their own dialog handlers
    base = pub(mock, cid)
    r.check('before anything: the published file is just the encrypted project', set(base) == {'payload'}, str(list(base)))

    # ================= pause one client =================
    open_editor(pg, cid)
    r.check('the client editor has a Client access card, Active at first, with no note boxes', pg.is_checked('#accState-active') and pg.locator('#accDetail:visible').count() == 0 and 'Active' in pg.inner_text('#accBadge'))
    lay = pg.evaluate("""() => ['active', 'paused', 'stopped'].map((v) => { const i = document.querySelector('#accState-' + v), l = i.closest('label'), s = l.querySelector('span'); return [Math.round(i.getBoundingClientRect().width), Math.round(s.getBoundingClientRect().width), Math.round(l.getBoundingClientRect().height)]; })""")
    r.check('the access choices are laid out as radio + words in one row each (was: the words squeezed into one letter per line)', all(w <= 24 and sw >= 40 and hh <= 60 for w, sw, hh in lay), str(lay))
    pg.check('#accState-paused')
    r.check('choosing Paused shows the notes (English and Arabic) and the day the page opens again, and says plainly that a pause is not a lock',
            all(pg.locator(x).count() == 1 for x in ('#accNoteEn', '#accNoteAr', '#accUntil')) and 'not a lock' in pg.inner_text('#accHint') and 'Paused' in pg.inner_text('#accBadge'))
    pg.fill('#accNoteEn', NOTE_EN); pg.fill('#accNoteAr', NOTE_AR); pg.fill('#accUntil', '2099-01-01')
    save(pg)
    f = pub(mock, cid)
    r.check('published: the encrypted project stays in the file and a public notice is added (state, both notes, the day)', isinstance(f.get('payload'), str) and f['access']['state'] == 'paused' and f['access']['until'] == '2099-01-01' and f['access']['note']['ar'] == NOTE_AR, str(f.get('access')))
    r.check('the notice holds nothing but state, note and day', set(f['access']) == {'state', 'note', 'until'} and set(f['access']['note']) == {'en', 'ar'})
    rec = pg.evaluate("() => JSON.parse(JSON.stringify(store.items.find((x) => x.rec.id === '%s').rec.access))" % cid)
    r.check('the private record keeps it too (so the next save publishes the same state)', rec['state'] == 'paused')
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the client list shows a badge on the paused client', pg.locator(f'.item:has-text("{cid}") [data-access=paused]').count() == 1)

    # ---- what the client sees
    ctx, cp = new_page(S, 'client-access')
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('#clAccess', timeout=30000)
    txt = cp.inner_text('#clAccess')
    r.check('searching the project number shows "Access is paused" and the company\'s note, with no key box', cp.get_attribute('#clAccess', 'data-state') == 'paused' and 'Access is paused' in txt and 'final payment' in txt and cp.locator('#clKey').count() == 0, txt[:200])
    r.check('the note is shown as plain text: no element from it, no script run', cp.locator('#clAccess img').count() == 0 and cp.evaluate("window.__xss") is None and '<img' in txt)
    r.check('"Expected back on" shows the day', 'Expected back' in txt)
    r.check('contact buttons of the company are offered', cp.locator('#clAccess .actions a').count() >= 1)
    cp.goto(f'{BASE}#client/{cid}'); cp.wait_for_selector('#clAccess', timeout=30000)
    r.check('a direct link to the client shows the same notice (no key box, no project)', cp.locator('#clKey').count() == 0 and cp.locator('#tapeBig').count() == 0)
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.click('#btnLang'); cp.wait_for_function("() => document.documentElement.lang === 'ar'")
    cp.fill('#clQ', sku); cp.wait_for_selector('#clAccess', timeout=30000)
    r.check('in Arabic the note is the Arabic one and the page title is Arabic', NOTE_AR in cp.inner_text('#clAccess') and 'final payment' not in cp.inner_text('#clAccess'))
    cp.click('#btnLang'); cp.wait_for_function("() => document.documentElement.lang === 'en'")
    r.check('the client page made no api.github.com calls while showing it', not [x for x in mock.reqlog if x[0] == 'client-access' and 'api.github.com' in x[2]])

    # ---- the day passes: the page opens again by itself
    open_editor(pg, cid); pg.fill('#accUntil', '2020-01-01'); save(pg)
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('a pause with a day that has passed no longer stops the page (it opens again from that day)', cp.locator('#clAccess').count() == 0 and cp.locator('#clKey').count() == 1)

    # ================= stop =================
    open_editor(pg, cid); pg.check('#accState-stopped')
    r.check('Stopped shows the notes but no day, and says what stays in the history', pg.locator('#accUntil').count() == 0 and 'history' in pg.inner_text('#accHint'))
    pg.fill('#accNoteEn', 'This project has been handed over and is closed.'); save(pg)
    f = pub(mock, cid)
    r.check('published: the project is taken out of the file, only the notice is left', 'payload' not in f and f['access']['state'] == 'stopped' and f['access']['until'] == '', str(list(f)))
    r.check('nothing of the encrypted project remains in the current file', 'payload' not in mock.text(f'data/clients/{cid}.json') and len(mock.text(f'data/clients/{cid}.json')) < 800)
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('#clAccess', timeout=30000)
    r.check('the client sees "Access has ended" and the note', cp.get_attribute('#clAccess', 'data-state') == 'stopped' and 'Access has ended' in cp.inner_text('#clAccess') and 'handed over' in cp.inner_text('#clAccess'))
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the client list badge says stopped', pg.locator(f'.item:has-text("{cid}") [data-access=stopped]').count() == 1)
    open_editor(pg, cid); pg.fill('#edNotes', 'internal note while stopped'); save(pg)
    r.check('a stopped client stays stopped after an ordinary save', 'payload' not in pub(mock, cid) and pub(mock, cid)['access']['state'] == 'stopped')

    # ---- the history says who stopped whom
    pg.wait_for_function('() => auditQ.length === 0', timeout=30000, polling=250)
    pg.evaluate(f"location.hash = '#audit/{cid}'"); pg.wait_for_selector('#audScreen', timeout=30000); pg.wait_for_selector('#audList li.audit-item', timeout=30000)
    aud = pg.evaluate("document.getElementById('audList').textContent")
    r.check('the history of the client records the change of access (the field and the new state)', 'access' in aud.lower() and 'stopped' in aud and 'paused' in aud, aud[:300])

    # ================= resume =================
    open_editor(pg, cid); pg.check('#accState-active'); pg.fill('#edNotes', 'INTERNAL: prefers WhatsApp'); save(pg)            # the note of the first suites is put back, later suites rely on it
    f = pub(mock, cid)
    r.check('resumed: the file is the encrypted project again, no notice', set(f) == {'payload'} and isinstance(f['payload'], str) and len(f['payload']) > 200, str(list(f)))
    r.check('and the project is complete again (it was re-published from the private record)', pg.evaluate("() => store.items.find((x) => x.rec.id === '%s').rec.projects.length" % cid) >= 1)
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('.result.found #btnOpen', timeout=30000)
    cp.fill('#clKey', S.secret); cp.click('#btnOpen'); cp.wait_for_selector('#tapeBig', timeout=30000)
    r.check('the client opens the project with the key again, with all of it', cp.locator('#tapeBig').count() == 1 and cp.locator('#clAccess').count() == 0)
    cp.click('#btnClientLock'); cp.wait_for_selector('#clQ')

    # ================= the whole portal =================
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#pacCard', timeout=30000)
    r.check('Settings > Client portal has a switch to pause the whole portal (public, saved with the company profile)', pg.locator('#pacPause').count() == 1 and not pg.is_checked('#pacPause') and pg.locator('#pacDetail:visible').count() == 0)
    pg.check('#pacPause'); pg.fill('#pacNoteEn', 'The portal is being updated. Back tomorrow.'); pg.fill('#pacNoteAr', 'البوابة قيد التحديث. نعود غدًا.')
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000)
    b = json.loads(mock.text('data/public/brand.json'))
    r.check('published in brand.json: state paused and the two notes', b['portal']['state'] == 'paused' and 'updated' in b['portal']['note']['en'] and set(b['portal']) == {'state', 'note', 'until'}, str(b.get('portal')))
    pg.evaluate("location.hash = '#dashboard'"); pg.wait_for_selector('#btnNewClient')
    r.check('the admin dashboard reminds that the portal is paused', pg.locator('#dashPortalPaused').count() == 1)
    n0 = len([x for x in mock.reqlog if x[0] == 'client-access' and '/data/clients/' in x[2]])
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.wait_for_selector('#clAccess', timeout=30000)
    r.check('the search page itself says the portal is paused before anything is typed', 'updated' in cp.inner_text('#clAccess') and cp.get_attribute('#clAccess', 'data-state') == 'paused')
    cp.fill('#clQ', sku); cp.wait_for_timeout(1500)
    r.check('typing a number looks nothing up while the portal is paused', len([x for x in mock.reqlog if x[0] == 'client-access' and '/data/clients/' in x[2]]) == n0 and cp.locator('.result.found').count() == 0)
    cp.goto(f'{BASE}#client/{cid}'); cp.wait_for_selector('#clAccess', timeout=30000)
    r.check('a direct link to a client shows the same notice and no key box', cp.locator('#clKey').count() == 0)
    # resume the portal
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#pacCard'); pg.uncheck('#pacPause')
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000)
    r.check('resumed: brand.json no longer has a portal notice', 'portal' not in json.loads(mock.text('data/public/brand.json')))
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('and the client page works again', cp.locator('#clAccess').count() == 0)
    # the day of the portal pause: a past day does not stop anything
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#pacCard'); pg.check('#pacPause'); pg.fill('#pacUntil', '2020-02-02')
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000)
    cp.goto(BASE); cp.wait_for_selector('#clQ'); cp.fill('#clQ', sku); cp.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('a portal pause whose day has passed does not stop the page', cp.locator('#clAccess').count() == 0)
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_selector('#pacCard'); pg.uncheck('#pacPause')
    try: pg.wait_for_selector('.toast', state='detached', timeout=8000)
    except Exception: pass
    pg.click('#btnSaveSettings'); toast_text(pg, 'Settings saved', 30000)
    ctx.close()
    r.check('the portal switch is off again at the end', 'portal' not in json.loads(mock.text('data/public/brand.json')))
    pg.remove_listener('dialog', on_dialog)
