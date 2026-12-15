"""Client portal: the connection to the data. Every public file can be read from the fast raw address or from the site's own GitHub Pages copy; a blocked, hanging or failing
raw address must not stop the key box, the live search or the portal. Also: the saved copy on the device (kept only after the right key, removed by Lock & close), the
"connection details" for the person who has to explain what is wrong, the slow-connection hint, recent numbers under the empty search box, an older Pages copy never
replacing newer data on the screen, and the isolation rule (the client site never calls the GitHub API). Needs the client and projects of the earlier suites."""
import json, re, time
from mockgh import BASE, CORS
from lib import *

ENCRYPT_JS = """async ({plain, secret, id}) => {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dscl-v1:' + id), iterations: 310000}, base, 256));
  const pass = Array.from(bits, b => b.toString(16).padStart(2, '0')).join('');
  return CryptoJS.AES.encrypt(plain, pass).toString();
}"""


class Faults:
    """What the two routes of one browser do: 'ok' (the mock answers), 'abort' (no connection), 'hang' (never answered), '503' (server error)."""
    def __init__(self, ctx):
        self.raw, self.pages, self.n, self.held = 'ok', 'ok', {'raw': 0, 'pages': 0, 'api': 0}, []
        ctx.route(re.compile(r'^https://raw\.githubusercontent\.com/.*'), lambda rt: self.h('raw', rt))
        ctx.route(re.compile(r'^https://abdo\.github\.io/portal/data/.*'), lambda rt: self.h('pages', rt))
        ctx.route(re.compile(r'^https://api\.github\.com/.*'), lambda rt: self.h('api', rt))

    def h(self, k, rt):
        self.n[k] += 1
        mode = getattr(self, k, 'ok')
        if mode == 'ok' or k == 'api':
            return rt.fallback()
        if mode == 'abort':
            return rt.abort()
        if mode == 'hang':
            self.held.append(rt); return
        return rt.fulfill(status=503, content_type='text/plain', body='unavailable', headers=CORS)


def fpage(S, label, net=None, **kw):
    ctx = S.browser.new_context(viewport={'width': 1280, 'height': 900}, **kw)
    ctx.route('**/*', S.mock.handler(label))
    F = Faults(ctx); S.__dict__.setdefault('conn_faults', []).append(F)
    if net:
        ctx.add_init_script('window.__dspNet = ' + json.dumps(net))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: S.errors.append((label, 'pageerror', str(e))))
    return ctx, pg, F


def run(S):
    r, mock, cid, secret = S.r, S.mock, S.cid, S.secret
    link = f'{BASE}#client/{cid}'
    ckey = f'dsp.c.data/clients/{cid}.json'
    fast = {'timeout': 3000, 'second': 500, 'again': 150}

    # ============================================================ the raw address is blocked: the site's own copy carries everything
    ctx, pg, F = fpage(S, 'conn1', fast); F.raw = 'abort'
    t0 = time.time(); pg.goto(link); pg.wait_for_selector('#clKey', timeout=15000)
    r.check('raw address blocked: the key box still appears at once (no waiting for the blocked address)', time.time() - t0 < 6, f'{time.time() - t0:.1f}s')
    r.check('raw address blocked: the project file came from the site\'s own copy', F.n['pages'] >= 1)
    pg.fill('#clKey', secret); pg.click('#btnOpen'); pg.wait_for_selector('#tapeBig', timeout=30000)
    r.check('raw address blocked: the portal opens with the right key and shows no "saved copy" notice (the data are live)', pg.locator('#staleNote').count() == 0)
    store = pg.evaluate('Object.fromEntries(Object.entries(localStorage))')
    r.check('after the right key: this client\'s encrypted file is saved on the device, with no key and no readable text', ckey in store and secret not in json.dumps(store) and 'Kitchen' not in store[ckey] and 'payload' in store[ckey])
    r.check('the public profile is saved too (shown at once next time)', 'dsp.c.data/public/brand.json' in store)

    # ---- every route is down: the saved copy takes over, marked as saved, and heals when the connection is back
    F.raw = F.pages = 'abort'
    pg.reload(); pg.wait_for_selector('#clKey', timeout=20000)
    r.check('no connection at all: the gate says it is the copy saved on this device', pg.locator('#clSavedNote').count() == 1)
    r.check('no connection at all: the saved company profile still shows (logo and name)', pg.locator('#brandMark img.brandimg').count() == 1 or 'DUSUR' in pg.inner_text('#brandName'))
    pg.fill('#clKey', secret); pg.click('#btnOpen'); pg.wait_for_selector('#tapeBig', timeout=30000)
    r.check('no connection at all: the project opens from the saved copy with a "Saved copy" notice', pg.locator('#staleNote').count() == 1 and 'saved' in pg.inner_text('#staleNote').lower())
    F.raw = 'ok'
    pg.click('#btnLiveRefresh'); pg.wait_for_selector('#staleNote', state='detached', timeout=30000)
    r.check('connection back: Refresh replaces the saved copy and the notice goes away', pg.locator('#staleNote').count() == 0 and pg.locator('#tapeBig').count() == 1)
    pg.click('#btnClientLock'); pg.wait_for_selector('#clQ')
    store = pg.evaluate('Object.keys(localStorage)')
    r.check('Lock & close removes this client\'s saved file from the device (the public profile stays)', ckey not in store and 'dsp.c.data/public/brand.json' in store, str(store))

    # ---- nothing saved and nothing reachable: an honest message with the details of every route
    F.raw = F.pages = 'abort'
    pg.goto(link); pg.wait_for_selector('#btnRetryLoad', timeout=30000)
    pg.click('#connDetails summary'); det = pg.inner_text('#connDetails pre')
    r.check('nothing reachable: the message says so and offers Retry plus "Search again"', pg.locator('#btnRetryLoad').count() == 1 and 'Could not reach' in pg.inner_text('#app'))
    r.check('connection details name both routes and what happened (and no repository detail)', 'raw.githubusercontent.com' in det and 'abdo.github.io' in det and 'no connection' in det and '/portal' not in det, det)
    F.raw = 'ok'; pg.click('#btnRetryLoad'); pg.wait_for_selector('#clKey', timeout=20000)
    r.check('Retry works as soon as the connection is back', pg.locator('#clKey').count() == 1)
    ctx.close()

    # ============================================================ the raw address hangs (never answers): time limits, the profile never blocks the key box
    ctx, pg, F = fpage(S, 'conn2', fast); F.raw = 'hang'
    t0 = time.time(); pg.goto(link); pg.wait_for_selector('#clKey', timeout=20000)
    r.check('raw address hangs: the key box appears after the short time limit, not never', time.time() - t0 < 12, f'{time.time() - t0:.1f}s')
    pg.fill('#clKey', secret); pg.click('#btnOpen'); pg.wait_for_selector('#tapeBig', timeout=30000)
    r.check('raw address hangs: the portal opens through the site\'s own copy', F.n['pages'] >= 1 and pg.locator('#tapeBig').count() == 1)
    ctx.close()

    # ============================================================ live search with the raw address blocked
    ctx, pg, F = fpage(S, 'conn3', fast); F.raw = 'abort'
    pg.goto(BASE); pg.wait_for_selector('#clQ')
    pg.fill('#clQ', S.skus[0]); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('search by project number works through the site\'s own copy (index and client file)', cid in pg.inner_text('.found-head') and F.n['pages'] >= 2)
    r.check('the found card says the backup route was used', pg.locator('#clViaNote').count() == 1)
    pg.fill('#clQ', 'DS-CL-9999'); pg.wait_for_selector('.result:has-text("No project found")', timeout=30000)
    r.check('a wrong number with the raw address blocked is "not found", not a connection error', pg.locator('#clError').count() == 0)

    # ---- both routes down: an error with details and a Retry that works
    F.pages = 'abort'
    pg.fill('#clQ', ''); pg.fill('#clQ', cid); pg.wait_for_selector('#clError', timeout=40000)
    pg.click('#clError summary'); det = pg.inner_text('#connDetails pre')
    r.check('search error: "could not search" plus the details of both routes', 'raw.githubusercontent.com' in det and 'abdo.github.io' in det and pg.locator('#btnRetrySearch').count() == 1, det)
    F.pages = 'ok'; pg.click('#btnRetrySearch'); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('search error: Retry finds the project once a route is back', cid in pg.inner_text('.found-head'))

    # ---- server errors
    F.raw = F.pages = '503'
    pg.fill('#clQ', ''); pg.fill('#clQ', S.skus[1]); pg.wait_for_selector('#clError', timeout=40000)
    r.check('server error on both routes: the message names the error', '503' in pg.inner_text('#clError'), pg.inner_text('#clError'))
    F.raw = '503'; F.pages = 'ok'; pg.click('#btnRetrySearch'); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('server error on the fast route only: the site\'s own copy answers', cid in pg.inner_text('.found-head'))
    ctx.close()

    # ============================================================ slow connection: the person is told, not left with a silent spinner
    ctx, pg, F = fpage(S, 'conn4', {'timeout': 12000, 'second': 800, 'again': 100}); F.raw = F.pages = 'hang'
    pg.goto(BASE); pg.wait_for_selector('#clQ'); pg.fill('#clQ', cid)
    pg.wait_for_selector('#clSlow', timeout=9000)
    r.check('slow connection: after a few seconds the search says it is still trying', 'Still trying' in pg.inner_text('#clSlow') and pg.locator('.spin').count() >= 1)
    ctx.close()

    # ============================================================ offline device
    ctx, pg, F = fpage(S, 'conn5', fast)
    pg.goto(BASE); pg.wait_for_selector('#clQ'); F.raw = F.pages = 'abort'
    pg.evaluate("Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true })")           # what a browser reports when the device is offline
    pg.fill('#clQ', cid); pg.wait_for_selector('#clError', timeout=40000)
    r.check('offline device: the message says the device is offline', 'offline' in pg.inner_text('#clError').lower(), pg.inner_text('#clError'))
    pg.evaluate('delete navigator.onLine'); F.raw = F.pages = 'ok'; pg.click('#btnRetrySearch'); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('back online: Retry finds the project', cid in pg.inner_text('.found-head'))
    ctx.close()

    # ============================================================ recent numbers: remembered only after the right key
    ctx, pg, F = fpage(S, 'conn6')
    pg.goto(BASE); pg.wait_for_selector('#clQ')
    pg.fill('#clQ', S.skus[0]); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('looking a number up alone leaves nothing on the device (no recent list, no saved client file)', pg.evaluate("localStorage.getItem('dsp.recent')") is None and pg.evaluate(f"localStorage.getItem('{ckey}')") is None)
    pg.fill('#clKey', secret); pg.click('#btnOpen'); pg.wait_for_selector('#tapeBig', timeout=30000)
    pg.click('#btnClientLock'); pg.wait_for_selector('#clQ'); pg.reload(); pg.wait_for_selector('#clQ')
    pg.wait_for_selector('#clRecent', timeout=5000)
    r.check('after the right key the number is offered under the empty search box', S.skus[0] in pg.inner_text('#clRecent'))
    pg.click(f'#clRecent .chip.sugg:has-text("{S.skus[0]}")'); pg.wait_for_selector('.result.found #btnOpen', timeout=30000)
    r.check('a tap on a recent number fills the box and finds the project', pg.input_value('#clQ').upper() == S.skus[0].upper() and cid in pg.inner_text('.found-head'))
    pg.fill('#clQ', S.skus[0][:6]); pg.wait_for_selector('#clPartial')
    r.check('while typing the start of a number the matching recent number is suggested (a tap on it completes the box)', pg.locator('#clPartial .chip.sugg', has_text=S.skus[0]).count() == 1, pg.inner_text('#clPartial'))
    pg.fill('#clQ', ''); pg.wait_for_selector('#btnRecentClear'); pg.click('#btnRecentClear')
    pg.wait_for_selector('#clRecent', state='detached', timeout=5000)
    r.check('Clear forgets the recent numbers', pg.evaluate("localStorage.getItem('dsp.recent')") is None)
    ctx.close()

    # ============================================================ an older copy from the site never replaces newer data that is already on the screen
    ctx, pg, F = fpage(S, 'conn7', fast)
    pg.goto(link); pg.wait_for_selector('#clKey'); pg.fill('#clKey', secret); pg.click('#btnOpen'); pg.wait_for_selector('#tapeBig', timeout=30000)
    shown = pg.evaluate('cstate.pub.updatedAt')
    cur = json.loads(mock.text(f'data/clients/{cid}.json'))['payload']
    plain = json.loads(pg.evaluate(DECRYPT_JS, {'payload': cur, 'secret': secret, 'id': cid}))
    plain['updatedAt'] = '2001-01-01T00:00:00.000Z'; plain['name'] = 'OLDER COPY'
    older = pg.evaluate(ENCRYPT_JS, {'plain': json.dumps(plain), 'secret': secret, 'id': cid})
    mock.pages_stale[f'data/clients/{cid}.json'] = json.dumps({'payload': older}).encode()
    F.raw = 'abort'; before = F.n['pages']
    pg.click('#btnLiveRefresh'); wait_until(pg, lambda: F.n['pages'] > before, what='the site copy was asked')
    pg.wait_for_timeout(1200)
    r.check('an older record from the site\'s own copy is ignored: the screen keeps the newer data', pg.evaluate('cstate.pub.updatedAt') == shown and 'OLDER COPY' not in pg.inner_text('#app'))
    mock.pages_stale.pop(f'data/clients/{cid}.json', None)
    ctx.close()

    # ============================================================ isolation
    calls = sum(f.n['api'] for f in S.conn_faults) + len([x for x in mock.reqlog if x[0].startswith('conn') and 'api.github.com' in x[2]])
    r.check('the client site never called the GitHub API on any route, failing or not', calls == 0, str(calls))
