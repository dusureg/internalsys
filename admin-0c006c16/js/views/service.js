/**
 * <admin>/js/views/service.js  -  Service papers (4.10): the paper of a repair, an installation or a delivery, with the client's signature and the worker's (or engineer's) signature drawn on the screen
 * A paper keeps the client, the project, the address, what was reported and what was done, a list of items (parts, pieces installed, pieces delivered) and the result. Each signature is drawn with a
 * finger, a pen or a mouse and is kept as a few strokes (about 2 KB), not as a picture; a paper with both signatures is locked until the signatures are removed. The printable A4 paper (logo,
 * colours of Settings > Look > Documents, both signatures with the date) can be printed, saved as PDF, saved as a picture or shared. Sealed in data/private/ops/service.json (codes SRV-0001...), never published.
 * Loaded by: admin page (on demand, js/lazy.js 'service')
 */
'use strict';

/* =====================================================================
   Service papers: data
   ===================================================================== */
const SV_KINDS = ['repair', 'installation', 'delivery'], SV_RESULTS = ['done', 'followup', 'cancelled'], SV_ROLES = ['worker', 'engineer'];
const SV_W = 600, SV_H = 200, SV_STROKES = 40, SV_POINTS = 360, SV_LINES = 40;           // the drawing area of a signature (in its own units) and the most it may hold
OPS_PREFIX.service = 'SRV-'; OPS_PAD.service = 4; OPS_AREA.service = 'clients';

function normSig(x) {
  if (!x || typeof x !== 'object') return null;
  const out = [];
  for (const st of oarr(x.s).slice(0, SV_STROKES)) {
    const a = oarr(st).slice(0, SV_POINTS * 2).map((v) => Math.round(Number(v))).filter((v) => isFinite(v)), pts = [];
    for (let i = 0; i + 1 < a.length; i += 2) pts.push(Math.min(SV_W, Math.max(0, a[i])), Math.min(SV_H, Math.max(0, a[i + 1])));
    if (pts.length >= 2) out.push(pts);
  }
  return out.length ? { s: out } : null;
}
const normSvParty = (x) => { x = x || {}; return { name: ostr(x.name, 100), sig: normSig(x.sig), at: ostr(x.at, 30) }; };
const normSvLine = (l) => { l = l || {}; return { id: ostr(l.id, 12) || uid(), name: ostr(l.name, 120), qty: Math.round(Math.max(0, num(l.qty)) * 1000) / 1000, note: ostr(l.note, 200) }; };
function normService(x) {
  x = x || {}; const w = normSvParty(x.worker);
  w.role = SV_ROLES.includes(x.worker && x.worker.role) ? x.worker.role : 'worker';
  return { id: ostr(x.id, 20), kind: SV_KINDS.includes(x.kind) ? x.kind : 'repair', date: oday(x.date), clientId: ostr(x.clientId, 40), clientName: ostr(x.clientName, 120), project: ostr(x.project, 40),
    phone: ostr(x.phone, 40), address: ostr(x.address, 300), title: ostr(x.title, 120), problem: ostr(x.problem, 1500), work: ostr(x.work, 2000), lines: oarr(x.lines).slice(0, SV_LINES).map(normSvLine),
    result: SV_RESULTS.includes(x.result) ? x.result : 'done', followUp: oday(x.followUp), good: x.good !== false, notes: ostr(x.notes, 1000), client: normSvParty(x.client), worker: w,
    createdAt: ostr(x.createdAt, 30), updatedAt: ostr(x.updatedAt, 30) };
}
OPS_NORM.service = normService;

const svSigned = (r) => !!(r.client.sig && r.worker.sig);
const svState = (r) => (r.result === 'cancelled' ? 'cancelled' : svSigned(r) ? 'signed' : r.client.sig || r.worker.sig ? 'partly' : 'unsigned');
const SV_BADGE = { unsigned: 'pending', partly: 'progress', signed: 'done', cancelled: 'late' };
const svTitle = (r) => r.title || t('sv.kind.' + r.kind) + (r.clientName ? ' · ' + r.clientName : '');
let svNewKind = 'repair';
const svSel = { q: '', kind: '', state: '' };
const blankService = () => normService({ kind: svNewKind, date: todayStr(), lines: [] });

/* =====================================================================
   The signature: drawing it, and showing it
   ===================================================================== */
const svPath = (st) => { let d = 'M' + st[0] + ' ' + st[1]; if (st.length === 2) return d + 'l.1 .1'; for (let i = 2; i < st.length; i += 2) d += 'L' + st[i] + ' ' + st[i + 1]; return d; };      // one stroke as an SVG path (a single touch is a dot)
// the strokes as an SVG picture (the paper and the saved view); the viewBox is the drawing area, so it scales to any size
function sigSvg(sig, cls) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + SV_W + ' ' + SV_H); svg.setAttribute('class', 'sv-sigsvg ' + (cls || '')); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('sv.sigPicture'));
  for (const st of (sig && sig.s) || []) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', svPath(st));
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#111'); p.setAttribute('stroke-width', '3.4'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    svg.append(p);
  }
  return svg;
}
// the drawing pad: a canvas that takes a finger, a pen or a mouse. strokes is edited in place; onChange(hasInk) is called when a stroke ends or the pad is cleared.
function svPad(strokes, id, onChange, disabled) {
  const cv = h('canvas', { class: 'sv-pad', id, width: SV_W * 2, height: SV_H * 2, role: 'img', 'aria-label': t('sv.padLabel') });
  const ctx = cv.getContext('2d');
  const paint = () => {
    ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'; ctx.fillStyle = '#111';
    for (const st of strokes) {
      if (st.length === 2) { ctx.beginPath(); ctx.arc(st[0] * 2, st[1] * 2, 3.5, 0, 7); ctx.fill(); continue; }
      ctx.beginPath(); ctx.moveTo(st[0] * 2, st[1] * 2); for (let i = 2; i < st.length; i += 2) ctx.lineTo(st[i] * 2, st[i + 1] * 2); ctx.stroke();
    }
  };
  let cur = null;
  const pt = (e) => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(SV_W, Math.round((e.clientX - b.left) / b.width * SV_W))), Math.max(0, Math.min(SV_H, Math.round((e.clientY - b.top) / b.height * SV_H)))]; };
  if (!disabled) {
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); if (strokes.length >= SV_STROKES) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* a pointer that cannot be captured still draws while it is over the pad */ }
      cur = pt(e); strokes.push(cur); paint();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!cur) return; e.preventDefault();
      const p = pt(e), n = cur.length;
      if (n / 2 >= SV_POINTS || (Math.abs(p[0] - cur[n - 2]) < 2 && Math.abs(p[1] - cur[n - 1]) < 2)) return;
      cur.push(p[0], p[1]); paint();
    });
    const end = () => { if (!cur) return; cur = null; onChange(strokes.length > 0); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { if (cur && !(cv.hasPointerCapture && cur)) end(); });
  }
  paint();
  cv.api = { undo: () => { strokes.pop(); paint(); onChange(strokes.length > 0); }, clear: () => { strokes.length = 0; paint(); onChange(false); } };
  return cv;
}

/* =====================================================================
   The printable paper
   ===================================================================== */
function svPaper(r) {
  const contact = [brand.phone, brand.email, brand.website && brand.website.replace(/^https:\/\//, ''), brand.address].filter(Boolean), footer = L(session.settings.reportFooter);
  const row = (k, v) => (v ? h('div', {}, h('dt', {}, t(k)), h('dd', { dir: 'auto' }, v)) : null);
  const text = (k, v) => (v ? h('section', { class: 'sv-sec' }, h('h3', {}, t(k)), h('p', { class: 'sv-text', dir: 'auto' }, v)) : null);
  const items = r.lines.filter((l) => l.name);
  const itemsKey = 'sv.items.' + r.kind;
  const party = (who, label, p, name) => h('div', { class: 'sv-sigbox', 'data-who': who },
    h('strong', {}, label), h('div', { class: 'sv-sigarea' }, p.sig ? sigSvg(p.sig) : null),
    h('div', { class: 'sv-signame', dir: 'auto' }, name || '\u00a0'), h('div', { class: 'small' }, p.at ? t('sv.signedAt', { d: fmtDateTime(p.at) }) : t('sv.unsigned')));
  return h('article', { class: 'paper sv-paper', id: 'svPaper' },
    h('header', { class: 'rp-head' }, reportLogo(), h('div', { class: 'rp-meta' }, h('span', {}, t('sv.number')), h('strong', { class: 'mono' }, r.id || t('sv.newNumber')))),
    h('div', { class: 'rp-band' }),
    h('div', { class: 'rp-titleblock' }, h('h2', { id: 'svPaperTitle' }, t('sv.paper.' + r.kind)), r.title ? h('p', { class: 'sv-sub', dir: 'auto' }, r.title) : null,
      h('dl', {}, row('sv.date', r.date ? fmtDay(r.date) : ''), row('sv.client', r.clientName), row('sv.phone', r.phone), row('sv.project', r.project), row('sv.address', r.address))),
    r.kind === 'repair' ? text('sv.problem', r.problem) : null,
    text(r.kind === 'repair' ? 'sv.workDone' : r.kind === 'installation' ? 'sv.workInst' : 'sv.workDel', r.work),
    items.length ? h('section', { class: 'sv-sec' }, h('h3', {}, t(itemsKey)), h('table', { class: 'rp-tbl sv-tbl' },
      h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, t('sv.item')), h('th', { class: 'n' }, t('sv.qty')), h('th', {}, t('sv.note')))),
      h('tbody', {}, items.map((l, i) => h('tr', {}, h('td', { class: 'n' }, nf(i + 1)), h('td', { dir: 'auto' }, l.name), h('td', { class: 'n' }, l.qty ? nf(l.qty, { maximumFractionDigits: 3 }) : ''), h('td', { dir: 'auto' }, l.note)))))) : null,
    h('section', { class: 'sv-sec' }, h('p', { class: 'sv-result' }, h('strong', {}, t('sv.result') + ': '), t('sv.res.' + r.result), r.result === 'followup' && r.followUp ? ' · ' + t('sv.followOn', { d: fmtDay(r.followUp) }) : '')),
    text('sv.notes', r.notes),
    h('section', { class: 'sv-sec sv-accept' }, h('p', {}, r.good ? t('sv.acc.good.' + r.kind) : t('sv.acc.remarks'))),
    h('div', { class: 'sv-sign' }, party('client', t('sv.sigClient'), r.client, r.client.name || r.clientName), party('worker', t('sv.sigWorker.' + r.worker.role), r.worker, r.worker.name)),
    h('footer', { class: 'rp-foot' },
      contact.length ? h('p', {}, dotJoin(contact.map((x, i) => h('bdi', { dir: i === contact.length - 1 && brand.address ? 'auto' : 'ltr' }, x)))) : null,
      footer ? h('p', { dir: 'auto' }, footer) : null,
      h('p', { class: 'rp-conf' }, dotJoin([h('bdi', {}, t('rp.confidential')), h('bdi', { dir: 'auto' }, brandName()), h('bdi', {}, fmtDay(todayStr()))]))));
}
const svFileName = (r) => (t('sv.fileName') + '-' + (r.id || 'new')).replace(/[^\w؀-ۿ-]+/g, '-');
function svPrint(r) {
  paperNow(); audit({ area: 'service', act: 'print', ref: r.id || '', title: svTitle(r) });
  const old = document.title; document.title = svFileName(r);
  const back = () => { document.title = old; removeEventListener('afterprint', back); };
  addEventListener('afterprint', back); window.print();
}
async function svPng() {
  const paper = $('#svPaper'); if (!paper) throw new Error(t('img.fail'));
  const p = $('#svPaper'), sz = PAPERS[normPaper(session.settings && session.settings.paper)], width = paperPx(p && p.classList.contains('land') ? sz[1] : sz[0]);
  return domToPng(paper, { width, scale: Math.min(2, 1700 / width) });
}

/* =====================================================================
   The list
   ===================================================================== */
async function renderService(token, sub) {
  if (!(await ensureOps(token, ['service']))) return;
  if (!(await ensureStore(token))) return;
  CUR = (session.settings && session.settings.currency) || CUR; paperNow();
  if (sub) return opsOpen('service', sub, blankService, '#service', 'sec.service', drawServiceForm);
  drawServiceList();
}
function svCard(r) {
  const st = svState(r), who = [r.clientName, r.project].filter(Boolean).join(' · ');
  return h('div', { class: 'item sv-item', 'data-id': r.id, 'data-kind': r.kind, 'data-state': st },
    h('div', { class: 'item-top' }, h('strong', { dir: 'auto' }, svTitle(r)), h('span', { class: 'mono muted small' }, r.id), h('span', { class: 'chip', 'data-kind': r.kind }, t('sv.kind.' + r.kind)),
      h('span', { class: 'badge ' + SV_BADGE[st], 'data-state': st }, t('sv.st.' + st))),
    h('span', { class: 'muted small', dir: 'auto' }, [r.date ? fmtDay(r.date) : '', who, r.address].filter(Boolean).join(' · ')),
    h('div', { class: 'chips' }, h('span', { class: 'chip' }, (r.client.sig ? '✓ ' : '○ ') + t('sv.sigClient')), h('span', { class: 'chip' }, (r.worker.sig ? '✓ ' : '○ ') + t('sv.sigWorker.' + r.worker.role)),
      r.result === 'followup' ? h('span', { class: 'chip' }, t('sv.res.followup')) : null),
    h('div', { class: 'actions' }, h('a', { class: 'btn small primary', href: '#service/' + r.id }, t('act.open'))));
}
function drawServiceList() {
  const all = opsList('service'), list = h('div', { class: 'list', id: 'svList' }), count = h('p', { class: 'hint', id: 'svCount', role: 'status' });
  const draw = () => {
    const q = svSel.q.trim().toLowerCase();
    const rows = all.filter((r) => (!svSel.kind || r.kind === svSel.kind) && (!svSel.state || (svSel.state === 'open' ? ['unsigned', 'partly'].includes(svState(r)) : svSel.state === 'followup' ? r.result === 'followup' : svState(r) === svSel.state))
      && (!q || [r.id, r.title, r.clientName, r.clientId, r.project, r.address, r.phone, r.work, r.problem].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
    count.textContent = t('sv.shown', { n: nf(rows.length), total: nf(all.length) });
    list.replaceChildren(...(rows.length ? rows.map(svCard) : [h('p', { class: 'empty' }, all.length ? t('sv.noMatch') : t('sv.empty'))]));
  };
  const search = h('input', { id: 'svSearch', type: 'search', placeholder: t('sv.search'), 'aria-label': t('sv.search'), value: svSel.q, dir: 'auto' });
  search.addEventListener('input', () => { svSel.q = search.value; draw(); });
  const kind = selectEl([['', t('sv.allKinds')]].concat(SV_KINDS.map((k) => [k, t('sv.kind.' + k)])), svSel.kind, (v) => { svSel.kind = v; draw(); }, 'svKindFilter', t('sv.kindLabel'));
  const state = selectEl([['', t('sv.allStates')], ['open', t('sv.st.open')], ['signed', t('sv.st.signed')], ['followup', t('sv.res.followup')], ['cancelled', t('sv.st.cancelled')]], svSel.state, (v) => { svSel.state = v; draw(); }, 'svStateFilter', t('sv.stateLabel'));
  const month = todayStr().slice(0, 7);
  const news = SV_KINDS.map((k) => h('a', { class: 'btn' + (k === 'repair' ? ' primary' : ''), href: '#service/new', id: 'btnNewSv-' + k, 'data-edit': 'clients', onclick: () => { svNewKind = k; } }, t('sv.new.' + k)));
  mount(h('section', { class: 'stack', id: 'svScreen' },
    h('div', { class: 'page-head' }, h('h1', {}, t('sv.title')), h('div', { class: 'actions' }, encBadge(), h('button', { class: 'btn', type: 'button', id: 'btnSvRefresh', onclick: () => { delete ops.service; route(); } }, t('act.refresh')))),
    sectionTabs('documents', 'service'),
    h('p', { class: 'hint' }, t('sv.hint')),
    kpis(kpi(t('sv.k.total'), nf(all.length)), kpi(t('sv.k.open'), nf(all.filter((r) => ['unsigned', 'partly'].includes(svState(r))).length), all.some((r) => ['unsigned', 'partly'].includes(svState(r))) ? 'warn' : ''),
      kpi(t('sv.k.signed'), nf(all.filter((r) => svState(r) === 'signed' && (r.date || '').slice(0, 7) === month).length)), kpi(t('sv.k.follow'), nf(all.filter((r) => r.result === 'followup').length))),
    h('div', { class: 'actions' }, news),
    h('div', { class: 'card stack-sm' }, h('div', { class: 'filters3' }, search, kind, state), count, list)));
  draw();
}

/* =====================================================================
   One paper
   ===================================================================== */
function validateService(r) {
  if (!r.date) return t('sv.val.date');
  if (!r.clientId && !r.clientName.trim()) return t('sv.val.client');
  if (!phoneOk(r.phone)) return t('sv.val.phone');
  if (r.client.sig && !r.client.name.trim()) return t('sv.val.signer', { w: t('sv.sigClient') });
  if (r.worker.sig && !r.worker.name.trim()) return t('sv.val.signer', { w: t('sv.sigWorker.' + r.worker.role) });
  return '';
}
function saveService() {
  const r = opsEd.rec;
  for (const k of ['title', 'clientName', 'phone', 'address', 'problem', 'work', 'notes']) r[k] = String(r[k] || '').trim();
  r.client.name = String(r.client.name || '').trim(); r.worker.name = String(r.worker.name || '').trim();
  r.lines = r.lines.filter((l) => String(l.name || '').trim()).map((l) => Object.assign(l, { name: l.name.trim(), qty: num(l.qty) }));
  if (r.result !== 'followup') r.followUp = '';
  if (!r.client.name && r.client.sig) r.client.name = r.clientName;
  const bad = validateService(r); if (bad) { toast(bad, 'bad'); return; }
  return opsSaveOpen((saved, old) => { if ((!old || !svSigned(old)) && svSigned(saved)) audit({ area: 'service', act: 'sign', ref: saved.id, title: svTitle(saved) }); });
}
function drawServiceForm() {
  const e = opsEd, r = e.rec; e.save = saveService;
  const locked = !e.isNew && !e.unlocked && svSigned(e.orig), ro = readOnly('clients'), frozen = locked || ro;
  const f = (k, prop, id, o) => fld(k, tin(r, prop, Object.assign({ id, max: 120 }, o || {})));
  const clients = store.items.map((x) => x.rec), cl = clients.find((c) => c.id === r.clientId);
  const clientOpts = [['', t('sv.walkIn')]].concat(clients.map((c) => [c.id, c.client.name + ' · ' + c.id]));
  if (r.clientId && !cl) clientOpts.push([r.clientId, r.clientName || r.clientId]);
  const projOpts = [['', t('lg.noProject')]].concat(cl ? cl.projects.map((p) => [p.sku, projLabel(p)]) : r.project ? [[r.project, r.project]] : []);
  const area = h('div', { class: 'rp-area sv-area' }, svPaper(r)); e.live = () => { area.replaceChildren(svPaper(r)); };
  const onClient = (v) => {
    const c = clients.find((x) => x.id === v); r.clientId = v; r.project = '';
    if (c) { r.clientName = c.client.name; if (!r.phone) r.phone = c.client.phone || ''; if (!r.address) r.address = c.client.address || ''; if (!r.client.name) r.client.name = c.client.name; }
    touch(); e.redraw();
  };
  const lineRows = h('div', { class: 'stack-sm', id: 'svLines' }, r.lines.map((l, i) => h('div', { class: 'sv-line', 'data-i': String(i) },
    tin(l, 'name', { id: 'svLineName-' + i, max: 120, label: t('sv.item'), ph: t('sv.item') }), tin(l, 'qty', { id: 'svLineQty-' + i, type: 'number', num: true, min: 0, step: 'any', mode: 'decimal', label: t('sv.qty'), ph: t('sv.qty') }),
    tin(l, 'note', { id: 'svLineNote-' + i, max: 200, label: t('sv.note'), ph: t('sv.note') }),
    h('button', { class: 'btn small danger', type: 'button', id: 'svLineDel-' + i, 'aria-label': t('act.remove'), onclick: () => { r.lines.splice(i, 1); touch(); e.redraw(); } }, '×'))));
  const details = h('div', { class: 'card stack-sm', id: 'svDetails' },
    h('div', { class: 'grid2' }, fld('sv.kindLabel', selectEl(SV_KINDS.map((k) => [k, t('sv.kind.' + k)]), r.kind, (v) => { r.kind = v; touch(); e.redraw(); }, 'svKind')), fld('sv.date', dateOpt(r, 'date', 'svDate', t('sv.date')))),
    h('div', { class: 'grid2' }, fld('sv.client', selectEl(clientOpts, r.clientId, onClient, 'svClient')), fld('sv.project', selectEl(projOpts, r.project, (v) => { r.project = v; touch(); }, 'svProject'))),
    h('div', { class: 'grid2' }, f('sv.clientName', 'clientName', 'svClientName'), f('sv.phone', 'phone', 'svPhone', { type: 'tel', dir: 'ltr', mode: 'tel', max: 40 })),
    fld('sv.address', tarea(r, 'address', { id: 'svAddress', rows: 2, max: 300 })),
    f('sv.titleLabel', 'title', 'svTitle', { ph: t('sv.titlePh') }));
  const content = h('div', { class: 'card stack-sm', id: 'svContent' },
    r.kind === 'repair' ? fld('sv.problem', tarea(r, 'problem', { id: 'svProblem', rows: 3, max: 1500 })) : null,
    fld(r.kind === 'repair' ? 'sv.workDone' : r.kind === 'installation' ? 'sv.workInst' : 'sv.workDel', tarea(r, 'work', { id: 'svWork', rows: 3, max: 2000 })),
    h('h3', {}, t('sv.items.' + r.kind)), lineRows,
    r.lines.length >= SV_LINES ? h('p', { class: 'hint' }, t('sv.maxLines', { n: nf(SV_LINES) })) : h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', id: 'svAddLine', onclick: () => { r.lines.push(normSvLine({})); touch(); e.redraw(); setTimeout(() => { const el = $('#svLineName-' + (r.lines.length - 1)); if (el) el.focus(); }); } }, t('sv.addLine'))),
    h('div', { class: 'grid2' }, fld('sv.result', selectEl(SV_RESULTS.map((k) => [k, t('sv.res.' + k)]), r.result, (v) => { r.result = v; touch(); e.redraw(); }, 'svResult')),
      r.result === 'followup' ? fld('sv.followUp', dateOpt(r, 'followUp', 'svFollow', t('sv.followUp'))) : null),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'svGood', checked: r.good, onchange: (ev) => { r.good = ev.target.checked; touch(); } }), h('span', {}, t('sv.good.' + r.kind))),
    fld('sv.notes', tarea(r, 'notes', { id: 'svNotes', rows: 2, max: 1000 })));
  // the two signatures
  const sigBlock = (who, party, pre, labelKey) => {
    const strokes = party.sig ? party.sig.s.map((s) => s.slice()) : [], status = h('p', { class: 'small muted', id: pre + 'Status', role: 'status' });
    const show = () => { status.textContent = party.sig ? t('sv.signedAt', { d: fmtDateTime(party.at) }) : t('sv.unsigned'); };
    let pad;
    const changed = (ink) => { party.sig = ink ? { s: strokes.map((s) => s.slice()) } : null; party.at = ink ? (party.at || oiso()) : ''; if (ink && !party.name) { party.name = who === 'client' ? r.clientName : ''; const nm = $('#' + pre + 'Name'); if (nm) nm.value = party.name; } show(); touch(); };
    pad = svPad(strokes, pre + 'Pad', changed, frozen); show();
    return h('div', { class: 'card stack-sm sv-sigcard', id: pre + 'Card', 'data-who': who },
      h('h3', {}, t(labelKey)),
      who === 'worker' ? h('div', { class: 'grid2' }, fld('sv.workerRole', selectEl(SV_ROLES.map((k) => [k, t('sv.role.' + k)]), party.role, (v) => { party.role = v; touch(); e.redraw(); }, pre + 'Role')), fld('sv.signerName', tin(party, 'name', { id: pre + 'Name', max: 100 })))
        : fld('sv.signerName', tin(party, 'name', { id: pre + 'Name', max: 100 })),
      h('p', { class: 'hint' }, t('sv.padHint')), pad, status,
      frozen ? null : h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', id: pre + 'Undo', onclick: () => pad.api.undo() }, t('sv.undo')), h('button', { class: 'btn small danger', type: 'button', id: pre + 'Clear', onclick: () => pad.api.clear() }, t('sv.clear'))));
  };
  const lockNote = locked ? h('div', { class: 'card stack-sm rp-noprint', id: 'svLocked' }, h('p', { class: 'msg info' }, t('sv.locked')),
    ro ? null : h('div', { class: 'actions' }, h('button', { class: 'btn danger', type: 'button', id: 'btnSvUnlock', onclick: () => {
      if (!confirm(t('sv.unlockConfirm'))) return;
      r.client.sig = null; r.client.at = ''; r.worker.sig = null; r.worker.at = ''; audit({ area: 'service', act: 'unsign', ref: e.id, title: svTitle(r) }); e.unlocked = true; touch(); e.redraw();
    } }, t('sv.unlock')))) : null;
  const sigs = h('div', { class: 'grid2 sv-sigs' }, sigBlock('client', r.client, 'svC', 'sv.sigClient'), sigBlock('worker', r.worker, 'svW', 'sv.sigWorkerSet'));
  const bPrint = h('button', { class: 'btn primary', type: 'button', id: 'btnSvPrint', onclick: () => svPrint(r) }, t('rp.print'));
  const bPng = h('button', { class: 'btn', type: 'button', id: 'btnSvPng', onclick: async () => {
    const label = bPng.textContent; bPng.disabled = true; bPng.textContent = t('rp.building');
    try { saveBlob(await svPng(), svFileName(r) + '.png'); toast(t('rp.pngDone'), 'ok'); } catch (er) { toast(t('rp.pngFail', { m: er.message }), 'bad'); } finally { bPng.disabled = false; bPng.textContent = label; }
  } }, t('rp.png'));
  const share = shareButton(() => ({ title: svTitle(r), text: [svTitle(r), r.id, r.date ? fmtDay(r.date) : '', '— ' + brandName()].filter(Boolean).join('\n'), file: async () => new File([await svPng()], svFileName(r) + '.png', { type: 'image/png' }) }), 'btnSvShare');
  const del = e.isNew || ro || locked ? null : h('div', { class: 'actions rp-noprint' }, opsDeleteBtn(() => opsDeleteOpen(t('sv.delConfirm', { n: svTitle(r) }), '#service')), h('span', { class: 'hint' }, t('sv.delHint')));
  mount(h('section', { class: 'stack opsform rp-page' + (frozen ? ' readonly' : ''), id: 'svForm' },
    h('div', { class: 'rp-noprint' }, h('a', { class: 'back', href: '#service' }, t('sec.service'))),
    h('div', { class: 'page-head rp-noprint' }, h('h1', { dir: 'auto' }, e.isNew ? t('sv.new.' + r.kind) : svTitle(r)), h('div', { class: 'actions' }, encBadge(), e.isNew || !can('audit') ? null : h('a', { class: 'btn small', id: 'btnRecHistory', href: '#audit/' + encodeURIComponent(e.id), title: t('aud.historyOf') }, t('nav.audit')))),
    h('div', { class: 'rp-noprint' }, sectionTabs('documents', 'service')),
    lockNote,
    h('fieldset', { class: 'stack rofield rp-noprint', disabled: frozen }, details, content),
    h('div', { class: 'rp-noprint stack' }, sigs),
    h('div', { class: 'actions rp-noprint' }, bPrint, bPng, share), h('p', { class: 'hint rp-noprint' }, t('sv.printHint')),
    area, del, ro || locked ? null : h('div', { class: 'rp-noprint' }, opsBar(saveService))));
}
