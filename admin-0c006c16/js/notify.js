/**
 * <admin>/js/notify.js  -  internal notifications: a bell in the top bar with a panel, and toasts for what matters
 * What is announced: a team member signed in or somebody uploaded a file (read from the history, only for people who may open the History), a new message in the team inbox,
 * "your connection is poor" and "your connection is back" (from the browser's online/offline events and from how long the page's own requests to GitHub take), and "a new version is
 * ready, refresh the page" (the stamp of this page's own file is compared every few minutes). Each kind has a switch on this device. Everything here works only while this page is open:
 * there is no server that could reach a closed page. Nothing is sent anywhere; the list lives in memory and is gone when the page is closed or locked.
 * Loaded by: admin page
 */
'use strict';

const NT_KINDS = ['upload', 'signin', 'msg', 'slow', 'back', 'update', 'token'];
const NT_ICON = { upload: 'image', signin: 'users', msg: 'doc', slow: 'alert', back: 'check', update: 'pulse', token: 'lock' };
const LS_NT = 'dsp.nt.v1', LS_NT_TOKEN = 'dsp.nt.token.v1', NT_MAX = 40;
const NT_SLOW_MS = 6000, NT_FAST_MS = 2500;                                   // a request to GitHub that takes longer than the first is slow; one shorter than the second is fast
const NT_EVERY = { ver: 300000, act: 60000 };                                  // how often this page checks for a new version and for what other people did (milliseconds)
let ntList = [], ntOpen = false, ntWas = false, ntUpdated = false;
let ntNet = { state: 'good', bad: [] };
let ntVer = '', ntSig = '', ntIds = null, ntAt = { ver: 0, act: 0, tok: 0 }, ntBusy = false, ntErr = 0;

function ntPrefs() {
  let p = null; try { p = JSON.parse(ls.get(LS_NT) || 'null'); } catch (_) { p = null; }
  return { off: Array.isArray(p && p.off) ? p.off.filter((k) => NT_KINDS.includes(k)) : [] };
}
const ntOn = (k) => !ntPrefs().off.includes(k);
function ntSetPref(kind, on) {
  const off = ntPrefs().off.filter((k) => k !== kind); if (!on) off.push(kind);
  ls.set(LS_NT, JSON.stringify({ off }));
}
const ntKey = (it) => 'nt.' + (it.kind === 'slow' && it.vars.off ? 'off' : it.kind === 'token' ? (it.vars.n <= 0 ? 'tokenOut' : it.vars.n === 1 ? 'tokenTomorrow' : 'token') : it.kind);
const ntText = (it) => t(ntKey(it), it.vars);

// the one call everything else makes: notify('signin', { who: 'Mona' })
function notify(kind, vars, opts) {
  if (!session || !NT_KINDS.includes(kind) || !ntOn(kind)) return;
  vars = vars || {}; const now = Date.now(), key = kind + '|' + JSON.stringify(vars);
  if (ntList.some((x) => x.key === key && now - x.at < ((opts && opts.gap) || 20000))) return;       // the same thing twice within a short time is shown once
  const it = { id: hex(rand(3)), key, kind, vars, at: now, read: false };
  ntList.unshift(it); ntList.length = Math.min(ntList.length, NT_MAX);
  if (kind === 'back') document.querySelectorAll('.nt-toast[data-kind=slow]').forEach((x) => x.remove());
  ntPaint(); ntToast(it);
}
function ntToast(it) {
  const box = document.getElementById('toasts'); if (!box) return;
  const el = h('div', { class: 'toast nt-toast ' + (it.kind === 'slow' || (it.kind === 'token' && it.vars.n <= 1) ? 'bad' : it.kind === 'back' ? 'ok' : ''), role: 'status', 'data-kind': it.kind },
    icon(NT_ICON[it.kind]), h('div', { class: 'nt-body' }, h('strong', {}, t('nt.k.' + it.kind)), h('span', {}, ntText(it))),
    it.kind === 'update' ? h('button', { class: 'small primary', type: 'button', id: 'btnNtRefresh', onclick: () => location.reload() }, t('nt.refresh')) : null,
    h('button', { class: 'small ghost', type: 'button', 'aria-label': t('act.close'), onclick: () => el.remove() }, '×'));
  box.append(el);
  setTimeout(() => el.remove(), it.kind === 'update' || it.kind === 'slow' ? 20000 : 6000);
}

/* ---------------- the bell and its panel ---------------- */
function ntPaint() {
  const b = document.getElementById('btnBell'); if (!b) return;
  b.hidden = !session;
  const n = ntList.filter((x) => !x.read).length;
  b.replaceChildren(...[icon('bell')].concat(n ? [h('span', { class: 'nt-badge', id: 'ntCount' }, n > 9 ? '9+' : String(n))] : []));        // (replaceChildren turns a null into the word "null")
  b.setAttribute('aria-label', n ? t('nt.bellN', { n: nf(n) }) : t('nt.bell')); b.setAttribute('aria-expanded', String(ntOpen));
  if (ntOpen) ntDrawPanel();
}
function ntDrawPanel() {
  let p = document.getElementById('ntPanel');
  if (!ntOpen || !session) { if (p) p.remove(); return; }
  if (!p) { p = h('section', { class: 'card nt-panel', id: 'ntPanel', role: 'dialog', 'aria-label': t('nt.title') }); document.body.append(p); }
  const row = (it) => h('li', { class: 'nt-item' + (it.read ? '' : ' new'), 'data-kind': it.kind }, icon(NT_ICON[it.kind]),
    h('div', { class: 'nt-body' }, h('span', {}, ntText(it)), h('time', { class: 'small muted', datetime: new Date(it.at).toISOString() }, fmtDateTime(new Date(it.at).toISOString()))));
  p.replaceChildren(
    h('div', { class: 'card-head' }, h('h2', {}, t('nt.title')), h('div', { class: 'actions' },
      h('button', { class: 'small', type: 'button', id: 'btnNtRead', onclick: () => { ntList.forEach((x) => { x.read = true; }); ntPaint(); } }, t('nt.markRead')),
      h('button', { class: 'small ghost', type: 'button', id: 'btnNtClear', onclick: () => { ntList = []; ntPaint(); } }, t('nt.clear')))),
    ntList.length ? h('ul', { class: 'nt-list', id: 'ntList' }, ntList.map(row)) : h('p', { class: 'hint', id: 'ntEmpty' }, t('nt.empty')),
    h('details', { class: 'nt-prefs', id: 'ntPrefs' }, h('summary', {}, t('nt.prefs')),
      NT_KINDS.map((k) => h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'ntSw-' + k, checked: ntOn(k), onchange: (e) => ntSetPref(k, e.target.checked) }), t('nt.k.' + k))),
      h('p', { class: 'hint' }, t('nt.prefsNote'))));
}
function ntToggle(open) {
  ntOpen = open == null ? !ntOpen : open;
  if (!ntOpen) ntList.forEach((x) => { x.read = true; });                      // what was on the list while the panel was open has been seen
  ntPaint(); ntDrawPanel();
}

/* ---------------- the connection ---------------- */
// one request to GitHub (or to this page's own host) took ms milliseconds, or failed (ok = false). Two slow or failed ones within a minute: "poor"; the next quick one: "back"
function netNote(ms, ok) {
  const n = ntNet, now = Date.now();
  if (!session) return;
  if (!ok || ms > NT_SLOW_MS) {
    n.bad = n.bad.filter((x) => now - x < 60000).concat(now);
    if (n.state === 'good' && n.bad.length >= 2) { n.state = 'poor'; notify('slow', {}); }
  } else if (ms < NT_FAST_MS) {
    n.bad = [];
    if (n.state === 'poor') { n.state = 'good'; notify('back', {}); }
  }
}
addEventListener('offline', () => { if (ntNet.state === 'good') { ntNet.state = 'poor'; notify('slow', { off: true }); } });
addEventListener('online', () => { if (ntNet.state === 'poor') { ntNet.state = 'good'; ntNet.bad = []; notify('back', {}); } });

/* ---------------- a new version of this page ---------------- */
async function ntCheckVersion() {
  const t0 = performance.now(); let r;
  try { r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }); } catch (_) { netNote(0, false); return; }
  netNote(performance.now() - t0, r.ok);
  if (!r.ok) return;
  const stamp = (r.headers.get('etag') || '') + '|' + (r.headers.get('last-modified') || '');
  if (stamp === '|') return;                                                   // the host gives no stamp: nothing to compare
  if (!ntVer) ntVer = stamp; else if (stamp !== ntVer && !ntUpdated) { ntUpdated = true; notify('update', {}); }
}

/* ---------------- what other people did (read from the history) ---------------- */
async function ntPollActivity() {
  if (!can('audit')) return;                                                   // only people who may open the History see what others did
  const list = (await listDir(AUDIT_DIR)).filter((f) => /^\d{4}-\d{2}(-\d+)?\.json$/.test(f.name));
  const sig = list.map((f) => f.name + ':' + f.sha).join('|');
  if (sig === ntSig) return;
  const month = list.map((f) => f.name.slice(0, 7)).sort().pop(); if (!month) { ntSig = sig; return; }
  const data = await loadAuditMonth(month), first = ntIds === null; ntSig = sig;
  if (first) ntIds = new Set();
  const me = session && session.user ? session.user.id : '';
  for (const e of data.items.slice().reverse()) {
    if (ntIds.has(e.id) || e.pending) continue;
    ntIds.add(e.id);
    if (first || !e.uid || e.uid === me) continue;                            // the first look only learns what is already there
    if (e.area === 'session' && e.act === 'signin') notify('signin', { who: atx(e.who) || '—' });
    else if (e.act === 'upload') notify('upload', { who: atx(e.who) || '—', what: atx(e.title) || '' });
  }
}

/* ---------------- the GitHub token runs out (the date the administrator typed in Configuration) ---------------- */
// An organization can limit a token to 90 days. GitHub gives the page no way to read the date, so it is typed once; the bell tells 14, 7 and 1 days before, and when it has ended. Each stage once per device.
function ntCheckToken() {
  const st = session && session.settings, u = session && session.user;
  if (!st || !u || !u.owner) return false;                                    // only the administrator's own session holds the date
  const exp = st.tokenExpires; if (!exp) return true;
  const n = Math.ceil((Date.parse(exp + 'T00:00:00') - Date.now()) / 864e5);
  const stage = n <= 0 ? 0 : n <= 1 ? 1 : n <= 7 ? 7 : n <= 14 ? 14 : null; if (stage === null) return true;
  const mark = exp + '|' + stage; if (ls.get(LS_NT_TOKEN) === mark) return true;
  ls.set(LS_NT_TOKEN, mark); notify('token', { n: Math.max(n, 0) }, { gap: 0 });
  return true;
}

/* ---------------- the clock ---------------- */
async function ntTick() {
  const on = !!session;
  if (on !== ntWas) {
    ntWas = on;
    if (!on) { ntList = []; ntOpen = false; ntIds = null; ntSig = ''; ntVer = ''; ntUpdated = false; ntNet = { state: 'good', bad: [] }; ntAt = { ver: 0, act: 0, tok: 0 }; ntErr = 0; }
    ntPaint(); ntDrawPanel();
  }
  if (!on || ntBusy || document.visibilityState === 'hidden') return;
  const now = Date.now();
  if (now - ntAt.tok >= 3600000 && ntCheckToken()) ntAt.tok = now;               // once an hour (and at once when the page is opened)
  if (now - ntAt.ver >= NT_EVERY.ver) { ntAt.ver = now; ntBusy = true; try { await ntCheckVersion(); } finally { ntBusy = false; } }
  if (!session || now - ntAt.act < NT_EVERY.act * (1 + ntErr)) return;
  ntAt.act = now; ntBusy = true;
  try { await ntPollActivity(); ntErr = 0; } catch (_) { ntErr = Math.min(ntErr + 1, 8); } finally { ntBusy = false; }       // a failed look is tried again later, a little less often each time
}
function ntStart() {
  const b = document.getElementById('btnBell'); if (b) b.onclick = () => ntToggle();
  document.addEventListener('click', (e) => { if (ntOpen && !e.composedPath().some((n) => n.id === 'ntPanel' || n.id === 'btnBell')) ntToggle(false); });   // the path as it was when the click happened: the bell repaints its own children
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ntOpen) { ntToggle(false); if (b) b.focus(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ntAt.ver = Math.min(ntAt.ver, Date.now() - NT_EVERY.ver + 5000); ntAt.act = 0; } });
  setInterval(ntTick, 2000); ntTick();
}
