/**
 * assets/js/client/data.js  -  what the client site reads from the repository
 * The public brand file, the SKU search index and each client's encrypted file. Every file can be read from two places: the fast raw address
 * (raw.githubusercontent.com) and this site's own GitHub Pages copy (same address as the page, so it works wherever the page itself loaded).
 * The raw address goes first; when it is slow or blocked the Pages copy takes over within two seconds. Every request has a time limit, one more round is tried
 * before giving up, and the last good copy is kept on this device so a weak connection still shows something (marked as saved, never as live).
 * A client's own file is kept only after the right key opened it, and "Lock & close" removes it again.
 * The repository is worked out from the page address, so no repository detail is stored in the code.
 * Loaded by: client page
 */
'use strict';

// Client portal state (the opened project) and the search page state.
let cstate = null;
let home = { q: '', st: 'idle', id: '', sku: '', cipher: null, fails: 0, err: false, busy: false };
let pending = null;            // a project already opened from the search page, handed to the portal route
let brandP = null, indexP = null;
let onBrand = null;           // the search page re-draws its contact card when the company profile arrives

function pagesRepo() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
  if (!m) return null;
  const seg = location.pathname.split('/').filter(Boolean)[0];
  return { user: m[1], repo: seg && !/\.html?$/i.test(seg) ? seg : m[1] + '.github.io' };
}

/* =====================================================================
   Reading a file: two routes, time limits, one more round, a saved copy
   ===================================================================== */
// timeout = one request; second = how long the fast route has to itself before the Pages copy is asked too; again = pause before the second round
const NET = Object.assign({ timeout: 9000, second: 2000, again: 700, keep: 5 }, window.__dspNet || {});
const loadLog = {};            // path -> what happened the last time that file was asked for: { src: 'raw' | 'pages' | 'saved', stale, at, tries: [ { src, ok, status, err, ms } ] }
let rawBadAt = 0;              // when the raw address last failed: for a few minutes the Pages copy is asked first

const pagesBase = (where) => (where.repo.toLowerCase() === where.user.toLowerCase() + '.github.io' ? '/' : '/' + encodeURIComponent(where.repo) + '/');
const SRC_HOST = { raw: 'raw.githubusercontent.com', pages: location.host || 'github.io' };
const SRC_URL = {
  raw: (where, path) => rawUrl(where, path) + '?t=' + Date.now(),                                       // the query string sidesteps the ~5 minute raw CDN cache
  pages: (where, path) => location.origin + pagesBase(where) + path.split('/').map(encodeURIComponent).join('/') + '?t=' + Date.now(),
};

// one request with a time limit: never throws, says what happened
async function tryOne(src, where, path) {
  const ac = new AbortController(), t0 = Date.now(), rec = { src, ok: false, status: 0, err: '', ms: 0, json: undefined };
  const tm = setTimeout(() => ac.abort(), NET.timeout);
  try {
    const res = await fetch(SRC_URL[src](where, path), { cache: 'no-store', signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    rec.status = res.status;
    if (res.status === 404) rec.err = 'not found';
    else if (!res.ok) rec.err = 'HTTP ' + res.status;
    else { rec.json = await res.json(); rec.ok = true; }
  } catch (e) { rec.err = ac.signal.aborted ? 'timeout' : e && e.name === 'SyntaxError' ? 'not a data file' : 'no connection'; } finally { clearTimeout(tm); rec.ms = Date.now() - t0; }
  return rec;
}
// the first good answer wins. The raw address is a fresh read (its "not found" is final); the Pages copy can lag a minute behind a new publish, so its "not found" is not
function raceSources(where, path) {
  return new Promise((resolve) => {
    const order = Date.now() - rawBadAt < 300000 ? ['pages', 'raw'] : ['raw', 'pages'], tries = [], started = {}; let open = 0, settled = false, timer = 0;
    const finish = (v) => { if (settled) return; settled = true; clearTimeout(timer); resolve(Object.assign(v, { tries })); };
    const launch = (i) => {
      if (settled || started[i] || i >= order.length) return; started[i] = true; open++;
      tryOne(order[i], where, path).then((rec) => {
        open--; tries.push(rec);
        if (rec.src === 'raw' && !rec.ok && rec.status !== 404) rawBadAt = Date.now(); else if (rec.src === 'raw' && rec.ok) rawBadAt = 0;
        if (rec.ok) return finish({ json: rec.json, src: rec.src });
        if (rec.src === 'raw' && rec.status === 404) return finish({ missing: true });
        const next = order.findIndex((_, k) => !started[k]);
        if (next >= 0) launch(next); else if (!open) finish({ failed: true });
      });
    };
    launch(0); timer = setTimeout(() => launch(1), NET.second);
  });
}
function connReport(path) {
  const log = loadLog[path]; if (!log) return '';
  const lines = log.tries.map((x) => SRC_HOST[x.src] + ' - ' + (x.ok ? 'ok' : x.err || 'failed') + (x.status ? ' (' + x.status + ')' : '') + ', ' + (x.ms / 1000).toFixed(1) + ' s');
  lines.push((navigator.onLine === false ? 'device: offline' : 'device: online') + ', ' + (log.stale ? 'saved copy used (' + new Date(log.at).toISOString() + ')' : 'no saved copy used'));
  return lines.join('\n');
}

/* ---- the saved copy: the last good answer for each public file, on this device only (these are the same encrypted files anyone can download; no key is kept) ---- */
const SAVE_KEY = 'dsp.c.';
function cacheLoad(path) {
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY + path)); return o && typeof o.t === 'number' && o.v !== undefined ? o : null; } catch (_) { return null; }
}
function cacheSave(path, v) {
  const put = () => localStorage.setItem(SAVE_KEY + path, JSON.stringify({ t: Date.now(), v }));
  try {
    put();
    const mine = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(SAVE_KEY + 'data/clients/') === 0) mine.push(k); }
    if (mine.length > NET.keep) {                                                              // keep only the latest few client files
      mine.map((k) => { let t = 0; try { t = JSON.parse(localStorage.getItem(k)).t; } catch (_) { /* unreadable: oldest */ } return [k, t]; }).sort((a, b) => a[1] - b[1]).slice(0, mine.length - NET.keep).forEach((x) => localStorage.removeItem(x[0]));
    }
  } catch (_) { try { Object.keys(localStorage).filter((k) => k.indexOf(SAVE_KEY + 'data/clients/') === 0 && k !== SAVE_KEY + path).forEach((k) => localStorage.removeItem(k)); put(); } catch (__) { /* no room: go on without a saved copy */ } }
}

async function rawJson(where, path, o) {
  o = o || {};
  const early = window.__dsp && window.__dsp.early && window.__dsp.early[path];                   // started by guard.js while the scripts were downloading
  let r = null;
  if (early) {
    delete window.__dsp.early[path];
    try { const res = await Promise.race([early, sleep(NET.timeout)]); if (res && res.ok) r = { json: await res.json(), src: 'raw', tries: [{ src: 'raw', ok: true, status: 200, err: '', ms: 0 }] }; } catch (_) { r = null; }
  }
  if (!r) r = await raceSources(where, path);
  // the fast route could not answer but this site's own copy says the file is not there: that is a wrong number, not a bad connection
  if (r.failed && r.tries.some((x) => x.src === 'pages' && x.status === 404)) r = { missing: true, tries: r.tries };
  if (r.failed && !o.once) { await sleep(NET.again); r = await raceSources(where, path); }      // a weak connection often works on the second round
  if (r.json !== undefined) { loadLog[path] = { src: r.src, stale: false, at: Date.now(), tries: r.tries }; if (o.keep !== false) cacheSave(path, r.json); return r.json; }
  const old = r.failed ? cacheLoad(path) : null;
  loadLog[path] = { src: old ? 'saved' : '', stale: !!old, at: old ? old.t : 0, tries: r.tries };
  if (old) return old.v;
  if (r.missing) { const e = new Error(t('cl.notFound')); e.status = 404; throw e; }
  const http = r.tries.length && r.tries.every((x) => x.status >= 500) ? r.tries[0].status : 0;
  const e = new Error(http ? t('cl.serverErr', { s: http }) : navigator.onLine === false ? t('cl.offline') : t('cl.network'));
  e.details = connReport(path); throw e;
}

/* ---- what a client's published file says about access: paused or stopped by the company (the file then carries a short note, readable without the key), or the whole portal paused ---- */
const clientAccess = (j) => accessLive(accessClean(j && j.access, true));
// a client's file is kept on this device only after the right key opened it (see saveClientCopy), never just because someone looked a number up
async function fetchPayload(where, id, o) {
  const blocked = (acc) => Object.assign(new Error(t('acc.pausedTitle')), { access: acc });
  if (brandP) await Promise.race([brandP, sleep(1500)]);                                                // the company profile says whether the whole portal is paused: wait a moment for it, not longer
  let pp = portalPause(); if (pp) throw blocked(pp);
  const j = await rawJson(where, 'data/clients/' + id + '.json', Object.assign({}, o, { keep: false }));
  pp = portalPause(); if (pp) throw blocked(pp);                                                        // the profile may have arrived while the file was loading
  const acc = clientAccess(j);
  if (acc) throw Object.assign(new Error(acc.state === 'paused' ? t('acc.pausedTitle') : t('acc.stoppedTitle')), { access: acc });
  if (!j || typeof j.payload !== 'string') throw new Error(t('cl.badFormat'));
  return j.payload;
}
const saveClientCopy = (id, cipher) => cacheSave('data/clients/' + id + '.json', { payload: cipher });
function dropClientCopy(id) { try { localStorage.removeItem(SAVE_KEY + 'data/clients/' + id + '.json'); } catch (_) { /* nothing was kept */ } }
// was the last read of this client's file a saved copy (the server could not be reached)?
const payloadSaved = (id) => { const l = loadLog['data/clients/' + id + '.json']; return l && l.stale ? l.at : 0; };
function loadBrand(where) {
  const saved = cacheLoad('data/public/brand.json');                                       // the saved profile shows at once; the fresh one replaces it when it arrives
  if (saved) { brand = sanitizeBrand(saved.v); applyBrand(); }
  return rawJson(where, 'data/public/brand.json').then((j) => { brand = sanitizeBrand(j); applyBrand(); document.title = brandName() + ' — ' + t('cl.docTitle'); if (onBrand) onBrand(); }, () => {});
}
const loadIndex = (where) => indexP || (indexP = rawJson(where, 'data/public/index.json').then((j) => (j && j.skus) || {}, (e) => { indexP = null; if (e.status === 404) return {}; throw e; }));
