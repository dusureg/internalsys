/**
 * assets/js/client/search.js  -  home page: live search
 * Type a Client ID or a project number; the SKU goes through data/public/index.json (hashed), then the key form appears.
 * Loaded by: client page
 */
'use strict';

/* ---- home: live search ---- */
const QID = /^[A-Z0-9]{1,6}-CL-\d{3,8}$/, QSKU = /^[A-Z0-9]{1,6}-[A-Z0-9]{2,5}-\d{4}-\d{3,6}$/;
// what may still become a Client ID or a project number if the person keeps typing
const QID_PART = /^[A-Z0-9]{1,6}(?:-(?:C(?:L(?:-\d{0,8})?)?)?)?$/, QSKU_PART = /^[A-Z0-9]{1,6}(?:-[A-Z0-9]{0,5}(?:-\d{0,4}(?:-\d{0,6})?)?)?$/;
// the typed text made regular: Arabic / Persian / full-width digits, any space, dot, slash, underscore or dash kind as one dash, capitals; a link to a client file keeps its id
function cleanQuery(q) {
  let s = String(q || '').trim();
  const m = s.match(/#client\/([A-Za-z0-9_-]+)/); if (m) s = m[1];
  s = s.replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0).replace(/[０-９]/g, (c) => c.charCodeAt(0) - 0xff10)
    .toUpperCase().replace(/[\s_./\\‐-―−­-]+/g, '-').replace(/^-+/, '');
  const c = /^([A-Z0-9]{1,6})-?CL-?(\d{3,8})$/.exec(s.replace(/-+$/, ''));      // "DSCL1001" and "DS CL 1001" both mean DS-CL-1001
  return c ? c[1] + '-CL-' + c[2] : s;
}
function parseQuery(q) {
  const s = cleanQuery(q), done = s.replace(/-+$/, '');
  if (QID.test(done)) return { kind: 'id', v: done };
  if (QSKU.test(done)) return { kind: 'sku', v: done };
  if (s.length < 2) return { kind: 'none', v: s };
  return { kind: QID_PART.test(s) || QSKU_PART.test(s) ? 'partial' : s.length >= 4 ? 'bad' : 'none', v: s };
}
/* ---- the last numbers found on this device (a tap on one fills the box); kept only in this browser and cleared with one button ---- */
const RECENT_KEY = 'dsp.recent';
function recentGet() { try { const a = JSON.parse(localStorage.getItem(RECENT_KEY)); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && (QID.test(x) || QSKU.test(x))).slice(0, 5) : []; } catch (_) { return []; } }
function recentAdd(v) { try { localStorage.setItem(RECENT_KEY, JSON.stringify([v].concat(recentGet().filter((x) => x !== v)).slice(0, 5))); } catch (_) { /* private mode: nothing is kept */ } }
function recentClear() { try { localStorage.removeItem(RECENT_KEY); } catch (_) { /* nothing to clear */ } }
const fillSearch = (to) => { const q = $('#clQ'); if (!q) return; q.value = to; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus(); };

async function liveFind(q, draw) {
  const where = pagesRepo(), seq = (home.seq = (home.seq || 0) + 1), p = parseQuery(q);
  Object.assign(home, { id: '', sku: '', cipher: null, err: false, fails: 0, busy: false, slow: false, details: '', via: '', saved: 0, access: null });
  if (!q.trim()) { home.st = 'idle'; return draw(); }
  if (p.kind === 'none') { home.st = 'typing'; return draw(); }
  if (p.kind === 'partial') { home.st = 'partial'; home.part = p.v; return draw(); }
  if (p.kind === 'bad') { home.st = 'format'; return draw(); }
  if (!where) { home.st = 'error'; return draw(); }
  if (portalPause()) return draw();                                                                   // paused: nothing is looked up
  home.st = 'searching'; draw();
  const slowT = setTimeout(() => { if (seq === home.seq && home.st === 'searching') { home.slow = true; draw(); } }, 4000);          // a slow connection says so instead of spinning silently
  try {
    let id = p.v;
    if (p.kind === 'sku') {
      const idx = await loadIndex(where); id = idx[await skuKey(p.v)] || ''; home.sku = p.v;
      const li = loadLog['data/public/index.json'];
      if (!id && li && li.stale) throw Object.assign(new Error(t('cl.network')), { details: connReport('data/public/index.json') });            // only a saved list was available: "not found" would not be a fair answer
    }
    if (seq !== home.seq) return;
    if (!id) { home.st = 'none'; return draw(); }
    const cipher = await fetchPayload(where, id);
    if (seq !== home.seq) return;
    const lp = loadLog['data/clients/' + id + '.json'] || {};
    Object.assign(home, { st: 'found', id, cipher, via: lp.src === 'pages' ? 'pages' : '', saved: payloadSaved(id) }); draw();
  } catch (e) {
    if (seq !== home.seq) return;
    if (e.access) { home.st = 'access'; home.access = e.access; return draw(); }
    home.st = e.status === 404 ? 'none' : 'error'; home.msg = e.message; home.details = e.details || ''; draw();
  } finally { clearTimeout(slowT); }
}

// while the text can still become a number: say what a number looks like and offer the start of each kind (a tap puts it in the box)
function partialHint(part, draw) {
  const pre = (part.split('-')[0] || '').slice(0, 6), mk = (txt, to) => h('button', { class: 'chip sugg', type: 'button', 'data-fill': to, onclick: () => fillSearch(to) }, txt);
  const opts = (/^[A-Z0-9]{1,6}-?$/.test(part) ? [mk(t('home.sugId', { x: pre + '-CL-' }), pre + '-CL-'), mk(t('home.sugSku', { x: pre + '-…' }), pre + '-')] : [])
    .concat(recentGet().filter((x) => x.indexOf(part) === 0 && x !== part).map((x) => mk(x, x)));
  return h('div', { class: 'result partial', id: 'clPartial' }, h('p', { class: 'muted small' }, t('home.partial')), opts.length ? h('div', { class: 'chips' }, opts) : null);
}
// the numbers found before on this device, as chips under the empty search box
function recentBlock() {
  const list = recentGet(); if (!list.length) return null;
  return h('div', { class: 'recent', id: 'clRecent' }, h('span', { class: 'muted small' }, t('home.recent')),
    h('div', { class: 'chips' }, list.map((x) => h('button', { class: 'chip sugg', type: 'button', 'data-fill': x, onclick: () => fillSearch(x) }, x)),
      h('button', { class: 'chip', type: 'button', id: 'btnRecentClear', onclick: () => { recentClear(); const q = $('#clQ'); if (q) q.dispatchEvent(new Event('input', { bubbles: true })); } }, t('home.recentClear'))));
}
// shown instead of a project when the company has paused or stopped it (the note is the company's own words, readable without the key)
function accessCard(acc, contacts) {
  const paused = acc.state === 'paused', note = L(acc.note), when = acc.until && paused ? fmtDay(acc.until) : '';
  return h('div', { class: 'result access ' + acc.state, id: 'clAccess', 'data-state': acc.state },
    h('div', { class: 'found-head' }, h('span', { class: 'okdot warn' }, icon(paused ? 'clock' : 'lock')), h('div', {}, h('strong', {}, paused ? t('acc.pausedTitle') : t('acc.stoppedTitle')),
      h('div', { class: 'muted small' }, paused ? t('acc.pausedText') : t('acc.stoppedText')))),
    note ? h('p', { class: 'acc-note', dir: 'auto' }, note) : null,
    when ? h('p', { class: 'muted small' }, t('acc.until', { d: when })) : null,
    contacts && contacts.length ? h('div', { class: 'actions' }, contacts) : null);
}
function contactButtons(cls) {
  const b = brand, out = [];
  if (b.whatsapp) out.push(h('a', { class: 'btn ' + (cls || ''), href: waLink(b.whatsapp), target: '_blank', rel: 'noopener noreferrer' }, icon('chat'), t('cl.whatsapp')));
  if (b.phone) out.push(h('a', { class: 'btn ' + (cls || ''), href: telLink(b.phone) }, icon('phone'), t('cl.call')));
  if (b.email) out.push(h('a', { class: 'btn ' + (cls || ''), href: mailLink(b.email, brandName(), '') }, icon('mail'), t('cl.email')));
  return out;
}

function homeResult(draw) {
  const st = home.st, pp = portalPause();
  if (pp) return accessCard(pp, contactButtons('small'));                                                    // the whole portal is paused: say so instead of searching
  if (st === 'idle') return h('div', { class: 'result idle' }, h('p', { class: 'muted small center' }, t('home.hint')), recentBlock());
  if (st === 'typing') return h('p', { class: 'muted small center' }, t('home.hint'));
  if (st === 'partial') return partialHint(home.part || '', draw);
  if (st === 'format') return h('p', { class: 'muted small center' }, t('home.format'));
  if (st === 'searching') return h('div', { class: 'result center' }, h('div', { class: 'spin', role: 'progressbar', 'aria-label': t('home.searching') }), h('span', { class: 'muted' }, t('home.searching')), skelNode('result'),
    home.slow ? h('p', { class: 'muted small', id: 'clSlow' }, t('home.slow')) : null);
  if (st === 'access') return accessCard(home.access, contactButtons('small'));
  if (st === 'none') return h('div', { class: 'result bad-soft' }, h('strong', {}, t('home.none')), h('p', { class: 'muted small' }, t('home.noneText', { q: home.q.trim() })), contactButtons('small').length ? h('div', { class: 'actions' }, contactButtons('small')) : null);
  if (st === 'error') return h('div', { class: 'result bad-soft', id: 'clError' }, h('strong', {}, t('home.error')), home.msg ? h('p', { class: 'muted small' }, home.msg) : null,
    home.details ? h('details', { class: 'conn', id: 'connDetails' }, h('summary', { class: 'small' }, t('cl.connDetails')), h('pre', { class: 'mono small' }, home.details)) : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', id: 'btnRetrySearch', onclick: () => liveFind(home.q, draw) }, t('act.retry'))));
  // found
  const open = async (key) => {
    const rec = await decryptRecord(home.cipher, key, home.id);
    if (!rec) return false;
    pending = { id: home.id, cipher: home.cipher, rec, secret: normSecret(key), saved: home.saved };
    recentAdd(home.sku || home.id);                                                       // remembered on this device only after the right key opened the project
    location.hash = '#client/' + home.id; return true;
  };
  return h('div', { class: 'result found' },
    h('div', { class: 'found-head' }, h('span', { class: 'okdot' }, icon('check')), h('div', {}, h('strong', {}, t('home.found')), h('div', { class: 'muted small' }, home.sku ? t('home.foundSku', { sku: home.sku, id: home.id }) : t('home.foundId', { id: home.id })),
      home.saved ? h('div', { class: 'muted small', id: 'clSavedNote' }, t('cl.savedCopy', { t: fmtDateTime(new Date(home.saved).toISOString()) })) : home.via === 'pages' ? h('div', { class: 'muted small', id: 'clViaNote' }, t('cl.viaPages')) : null)),
    keyForm(home, open, draw));
}

function renderHome(token) {
  const q = h('input', { id: 'clQ', type: 'search', class: 'bigsearch', placeholder: t('home.ph'), 'aria-label': t('home.label'), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', inputmode: 'text', enterkeyhint: 'search', dir: 'ltr', value: home.q });
  const out = h('div', { class: 'live-out', 'aria-live': 'polite' });
  const draw = () => { if (token === routeToken) out.replaceChildren(homeResult(draw)); };
  let timer = 0;
  q.addEventListener('input', () => { home.q = q.value; clearTimeout(timer); home.st = q.value.trim() ? 'typing' : 'idle'; draw(); timer = setTimeout(() => liveFind(q.value, draw), 320); });
  const steps = [['search', 'home.s1', 'home.s1d'], ['key', 'home.s2', 'home.s2d'], ['refresh', 'home.s3', 'home.s3d']];
  const slot = h('div', { class: 'contact-slot' });
  const fillContact = () => {
    const contacts = contactButtons();
    slot.replaceChildren(...(contacts.length ? [h('section', { class: 'card contact' }, h('div', {}, h('strong', {}, t('cl.help')), h('div', { class: 'muted small' }, brand.address || brandName())), h('div', { class: 'actions' }, contacts))] : []));
  };
  fillContact();
  onBrand = () => { if (token !== routeToken) return; fillContact(); if (home.st === 'none' || portalPause()) draw(); };
  mount(h('div', { class: 'stack home' },
    h('section', { class: 'card homehero' },
      h('p', { class: 'eyebrow' }, t('home.eyebrow')),
      h('h1', {}, t('home.title')),
      h('p', { class: 'muted lead' }, t('home.sub')),
      h('div', { class: 'searchbox' }, h('span', { class: 'si' }, icon('search')), q),
      out),
    h('section', { class: 'stack-sm' }, h('h2', {}, t('home.how')),
      h('div', { class: 'steps' }, steps.map((s, i) => h('div', { class: 'step-card' }, h('span', { class: 'sn' }, nf(i + 1)), h('strong', {}, t(s[1])), h('span', { class: 'muted small' }, t(s[2])))))),
    slot,
    h('p', { class: 'muted small center secure-note' }, icon('shield'), t('home.secure'))));
  if (home.st !== 'idle') { out.replaceChildren(homeResult(draw)); if ((home.st === 'typing' || home.st === 'partial') && home.q.trim()) liveFind(home.q, draw); }
  else draw();
  q.focus({ preventScroll: true });
}
