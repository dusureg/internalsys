/**
 * <admin>/js/views/invoices.js  -  the Invoices register (4.10): an invoice for every cost
 * Every cost of the company (expenses, shipment costs, payroll, the cost lines of projects: views/cost-feed.js) is listed with its invoice state: no invoice, an invoice recorded (number, date, amount,
 * paid or not) and the invoice file (a picture or a PDF, sealed like the files of expenses and shipments). One record per cost, found by the code of the cost (V-EXP-0007...), so an invoice
 * can be added to a cost of any kind, also those whose own screen has no place for files. The list says what is still missing. Sealed in data/private/ops/invoices.json (INV-0001...), never published.
 * Loaded by: admin page (on demand, js/lazy.js 'invoices', after 'costfeed')
 */
'use strict';

/* =====================================================================
   Invoices: data
   ===================================================================== */
OPS_PREFIX.invoices = 'INV-'; OPS_PAD.invoices = 4; OPS_AREA.invoices = 'finance';
function normInvoice(x) {
  x = x || {};
  return { id: ostr(x.id, 20), ref: ostr(x.ref, 80), no: ostr(x.no, 60), date: oday(x.date), due: oday(x.due), amount: Math.round(Math.max(0, num(x.amount)) * 100) / 100, paid: !!x.paid, paidOn: oday(x.paidOn),
    party: ostr(x.party, 120), notes: ostr(x.notes, 1000), files: normFiles(x.files), createdAt: ostr(x.createdAt, 30), updatedAt: ostr(x.updatedAt, 30) };
}
OPS_NORM.invoices = normInvoice;

const IVC_SHOWN = 300;                                                              // rows drawn at once (the filters narrow the list down)
const ivcDefault = () => ({ from: monthShift(monthNow(), -2) + '-01', to: lastDayOf(monthNow()), src: LK_SOURCES.filter((s) => s !== 'payroll' || can('staff')), q: '', state: '', rows: [] });
let ivcS = null, ivcNewRef = '';
const ivcOf = (code) => opsList('invoices').find((x) => x.ref === code) || null;
// the state of a cost: 'none' (no invoice), 'noted' (an invoice is recorded, no file yet), 'filed' (the file is kept too)
const ivcState = (inv) => (!inv ? 'none' : inv.files.length ? 'filed' : 'noted');
const IVC_BADGE = { none: 'late', noted: 'pending', filed: 'done' };

async function ivcLoad() {
  await loadSettings();
  if (!store) await loadStore();
  await Promise.all([loadOps('expenses'), loadOps('logistics'), loadOps('suppliers'), loadOps('invoices')]);
  if (can('staff') && ivcS.src.includes('payroll')) await payEnsure(ivcS.from, ivcS.to);
  CUR = (session.settings && session.settings.currency) || CUR;
}

/* =====================================================================
   The register
   ===================================================================== */
async function renderInvoices(token, sub) {
  const fail = (e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); };
  if (!ivcS) ivcS = ivcDefault();
  mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' }));
  try { await ivcLoad(); ivcS.rows = lkReceiptRows(ivcS); } catch (e) { return fail(e); }
  if (token !== routeToken) return;
  if (sub) return opsOpen('invoices', sub, blankInvoice, '#invoices', 'sec.invoices', drawInvoiceForm);
  drawInvoices();
}
function blankInvoice() { const row = ivcNewRef ? lkFindReceipt(ivcNewRef, LK_SOURCES) : null; return normInvoice({ ref: row ? row.code : ivcNewRef, date: todayStr(), amount: row ? row.total : 0, party: row ? row.party : '' }); }

function ivcRow(c) {
  const inv = ivcOf(c.code), st = ivcState(inv);
  return h('div', { class: 'item ivc-item', 'data-code': c.code, 'data-state': st, 'data-src': c.src },
    h('div', { class: 'item-top' }, h('strong', { dir: 'auto' }, c.title), h('span', { class: 'mono muted small' }, c.code), h('span', { class: 'chip' }, t('ivc.src.' + c.src)),
      h('span', { class: 'badge ' + IVC_BADGE[st], 'data-state': st }, t('ivc.st.' + st))),
    h('span', { class: 'muted small', dir: 'auto' }, [fmtDay(c.date), c.party, c.cat, c.project].filter(Boolean).join(' · ')),
    h('div', { class: 'chips' }, h('span', { class: 'chip', 'data-kind': c.kind }, money(c.total)),
      inv ? h('span', { class: 'chip' }, [inv.no ? t('ivc.no') + ' ' + inv.no : '', inv.date ? fmtDay(inv.date) : ''].filter(Boolean).join(' · ') || inv.id) : null,
      inv ? h('span', { class: 'chip', 'data-paid': inv.paid ? '1' : '0' }, inv.paid ? t('ivc.paid') : t('ivc.unpaid')) : null,
      inv && inv.files.length ? h('span', { class: 'chip' }, t('ivc.files', { n: nf(inv.files.length) })) : null),
    h('div', { class: 'actions' }, inv ? h('a', { class: 'btn small primary', href: '#invoices/' + inv.id }, t('act.open'))
      : h('a', { class: 'btn small primary', href: '#invoices/new', 'data-edit': 'finance', 'data-add': c.code, onclick: () => { ivcNewRef = c.code; } }, t('ivc.add')),
      h('a', { class: 'btn small', href: c.href }, t('ivc.openCost'))));
}
function drawInvoices() {
  const s = ivcS, list = h('div', { class: 'list', id: 'ivcList' }), count = h('p', { class: 'hint', id: 'ivcCount', role: 'status' }), kp = h('div', { id: 'ivcKpis' });
  const draw = () => {
    const q = s.q.trim().toLowerCase(), rows = s.rows;
    const withInv = rows.filter((c) => ivcOf(c.code)), missing = rows.filter((c) => !ivcOf(c.code)), unpaid = withInv.filter((c) => !ivcOf(c.code).paid);
    kp.replaceChildren(kpis(kpi(t('ivc.k.costs'), nf(rows.length), '', money(sumBy(rows, (c) => c.total))), kpi(t('ivc.k.with'), nf(withInv.length), '', money(sumBy(withInv, (c) => c.total))),
      kpi(t('ivc.k.missing'), nf(missing.length), missing.length ? 'warn' : 'pos', money(sumBy(missing, (c) => c.total))), kpi(t('ivc.k.unpaid'), nf(unpaid.length), unpaid.length ? 'warn' : '', money(sumBy(unpaid, (c) => c.total)))));
    const shown = rows.filter((c) => { const inv = ivcOf(c.code), st = ivcState(inv);
      return (!s.state || (s.state === 'unpaid' ? inv && !inv.paid : st === s.state)) && (!q || [c.code, c.title, c.party, c.cat, c.project, inv ? inv.no + ' ' + inv.id + ' ' + inv.party : ''].join(' ').toLowerCase().includes(q)); });
    count.textContent = t('ivc.shown', { n: nf(Math.min(shown.length, IVC_SHOWN)), total: nf(shown.length) });
    list.replaceChildren(...(shown.length ? shown.slice(0, IVC_SHOWN).map(ivcRow) : [h('p', { class: 'empty' }, rows.length ? t('ivc.noMatch') : t('ivc.empty'))]));
  };
  const reload = async () => {
    const token = routeToken, b = $('#ivcReload'); if (b) b.disabled = true;
    try { await ivcLoad(); s.rows = lkReceiptRows(s); draw(); } catch (e) { toast(e.message, 'bad'); } finally { if (b) b.disabled = false; }
    return token;
  };
  const dateIn = (key, id, label) => { const el = h('input', { type: 'date', id, value: s[key], 'aria-label': label }); el.addEventListener('change', () => { s[key] = oday(el.value) || s[key]; reload(); }); return el; };
  const srcs = h('div', { class: 'checks', id: 'ivcSrcs' }, LK_SOURCES.filter((x) => x !== 'payroll' || can('staff')).map((x) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', id: 'ivcSrc-' + x, checked: s.src.includes(x), onchange: (ev) => { s.src = ev.target.checked ? s.src.concat([x]) : s.src.filter((y) => y !== x); reload(); } }), h('span', {}, t('ivc.src.' + x)))));
  const search = h('input', { id: 'ivcSearch', type: 'search', placeholder: t('ivc.search'), 'aria-label': t('ivc.search'), value: s.q, dir: 'auto' });
  search.addEventListener('input', () => { s.q = search.value; draw(); });
  const state = selectEl([['', t('ivc.allStates')], ['none', t('ivc.st.none')], ['noted', t('ivc.st.noted')], ['filed', t('ivc.st.filed')], ['unpaid', t('ivc.unpaid')]], s.state, (v) => { s.state = v; draw(); }, 'ivcStateFilter', t('ivc.stateLabel'));
  mount(h('section', { class: 'stack', id: 'ivcScreen' },
    h('div', { class: 'page-head' }, h('h1', {}, t('ivc.title')), h('div', { class: 'actions' }, encBadge(), h('a', { class: 'btn', href: '#reports/invoices', id: 'btnIvcReport' }, t('ops.printReport')),
      h('button', { class: 'btn', type: 'button', id: 'btnIvcRefresh', onclick: () => { delete ops.invoices; ['expenses', 'logistics', 'suppliers'].forEach((n) => { delete ops[n]; }); payCache = {}; route(); } }, t('act.refresh')))),
    sectionTabs('finance', 'invoices'),
    h('p', { class: 'hint' }, t('ivc.hint')),
    kp,
    h('div', { class: 'card stack-sm' }, h('div', { class: 'grid2' }, fld('ivc.from', dateIn('from', 'ivcFrom', t('ivc.from'))), fld('ivc.to', dateIn('to', 'ivcTo', t('ivc.to')))), h('fieldset', { class: 'lbl-fields' }, h('legend', {}, t('ivc.sources')), srcs),
      h('div', { class: 'filters3' }, search, state), count, list)));
  draw();
}

/* =====================================================================
   One invoice
   ===================================================================== */
function validateInvoice(r) {
  if (!r.ref) return t('ivc.val.ref');
  if (opsList('invoices').some((x) => x.ref === r.ref && x.id !== r.id)) return t('ivc.val.dup');
  if (!r.no.trim() && !r.files.length) return t('ivc.val.number');
  if (r.paid && !r.paidOn) return t('ivc.val.paidOn');
  return '';
}
function saveInvoice() {
  const r = opsEd.rec;
  for (const k of ['no', 'party', 'notes']) r[k] = String(r[k] || '').trim();
  r.amount = Math.round(Math.max(0, num(r.amount)) * 100) / 100; if (!r.paid) r.paidOn = '';
  const bad = validateInvoice(r); if (bad) { toast(bad, 'bad'); return; }
  return opsSaveOpen();
}
function drawInvoiceForm() {
  const e = opsEd, r = e.rec; e.save = saveInvoice;
  const ro = readOnly('finance'), cost = r.ref ? lkFindReceipt(r.ref, LK_SOURCES) : null;
  const free = ivcS.rows.length ? ivcS.rows : lkReceiptRows({ from: '', to: '', src: ivcS.src });
  const options = [['', t('ivc.pickCost')]].concat(free.filter((c) => !ivcOf(c.code) || c.code === r.ref).slice(0, 400).map((c) => [c.code, fmtDay(c.date) + ' · ' + c.title + ' · ' + money(c.total)]));
  if (r.ref && !options.some((o) => o[0] === r.ref)) options.push([r.ref, r.ref]);
  const sum = cost ? h('div', { class: 'card stack-sm', id: 'ivcCost' }, h('h3', {}, t('ivc.cost')),
    h('dl', { class: 'ivc-kv' }, h('div', {}, h('dt', {}, t('ivc.code')), h('dd', { class: 'mono' }, cost.code)), h('div', {}, h('dt', {}, t('ivc.date')), h('dd', {}, fmtDay(cost.date))), h('div', {}, h('dt', {}, t('ivc.party')), h('dd', { dir: 'auto' }, cost.party || '—')),
      h('div', {}, h('dt', {}, t('ivc.cat')), h('dd', { dir: 'auto' }, cost.cat || '—')), h('div', {}, h('dt', {}, t('ivc.costAmount')), h('dd', { id: 'ivcCostAmount' }, money(cost.total)))),
    h('div', { class: 'actions' }, h('a', { class: 'btn small', href: cost.href }, t('ivc.openCost')))) : h('div', { class: 'card' }, h('p', { class: 'msg info', id: 'ivcNoCost' }, r.ref ? t('ivc.costGone') : t('ivc.pickHint')));
  const diff = h('p', { class: 'small', id: 'ivcDiff', role: 'status' });
  const showDiff = () => { const d = cost ? Math.round((num(r.amount) - cost.total) * 100) / 100 : 0; diff.textContent = cost && Math.abs(d) >= 0.005 ? t('ivc.differs', { d: money(Math.abs(d)), w: d > 0 ? t('ivc.more') : t('ivc.less') }) : ''; diff.hidden = !diff.textContent; };
  const f = (k, prop, id, o) => fld(k, tin(r, prop, Object.assign({ id, max: 120 }, o || {})));
  const body = h('div', { class: 'card stack-sm', id: 'ivcFields' },
    e.isNew ? fld('ivc.cost', selectEl(options, r.ref, (v) => { r.ref = v; const c = v ? lkFindReceipt(v, LK_SOURCES) : null; if (c) { r.amount = c.total; if (!r.party) r.party = c.party; } touch(); e.redraw(); }, 'ivcRef')) : null,
    h('div', { class: 'grid2' }, f('ivc.no', 'no', 'ivcNo', { dir: 'ltr', max: 60 }), f('ivc.party', 'party', 'ivcParty')),
    h('div', { class: 'grid2' }, fld('ivc.docDate', dateOpt(r, 'date', 'ivcDate', t('ivc.docDate'))), fld('ivc.due', dateOpt(r, 'due', 'ivcDue', t('ivc.due')))),
    fld('ivc.amount', tin(r, 'amount', { id: 'ivcAmount', type: 'number', num: true, min: 0, step: 'any', mode: 'decimal', on: showDiff }), 'ivc.amountHint'), diff,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'ivcPaid', checked: r.paid, onchange: (ev) => { r.paid = ev.target.checked; if (r.paid && !r.paidOn) r.paidOn = todayStr(); touch(); e.redraw(); } }), h('span', {}, t('ivc.paid'))),
    r.paid ? fld('ivc.paidOn', dateOpt(r, 'paidOn', 'ivcPaidOn', t('ivc.paidOn'))) : null,
    fld('ivc.notes', tarea(r, 'notes', { id: 'ivcNotes', rows: 2, max: 1000 })));
  showDiff();
  const files = attCard(r, 'ivcFiles');
  const del = e.isNew || ro ? null : h('div', { class: 'actions' }, opsDeleteBtn(() => opsDeleteOpen(t('ivc.delConfirm', { n: r.no || r.id }), '#invoices')));
  mount(h('section', { class: 'stack opsform', id: 'ivcForm' },
    h('div', {}, h('a', { class: 'back', href: '#invoices' }, t('sec.invoices'))),
    h('div', { class: 'page-head' }, h('h1', { dir: 'auto' }, e.isNew ? t('ivc.new') : (r.no ? t('ivc.no') + ' ' + r.no : r.id)), h('div', { class: 'actions' }, encBadge(), e.isNew || !can('audit') ? null : h('a', { class: 'btn small', id: 'btnRecHistory', href: '#audit/' + encodeURIComponent(e.id), title: t('aud.historyOf') }, t('nav.audit')))),
    sectionTabs('finance', 'invoices'),
    ro ? h('p', { class: 'msg info', id: 'roNote' }, t('perm.readOnlyNote')) : null,
    h('fieldset', { class: 'stack rofield', disabled: ro }, sum, body, files),
    del, ro ? null : opsBar(saveInvoice)));
}

/* =====================================================================
   The report (Finance > Reports > Invoices register): the costs of the period, those without an invoice first
   ===================================================================== */
async function ivcPrepReport() {
  await Promise.all([loadOps('expenses'), loadOps('logistics'), loadOps('suppliers'), loadOps('invoices')]);
  const { from, to } = finRange(finSel); if (can('staff')) await payEnsure(from, to);
  CUR = (session.settings && session.settings.currency) || CUR;
}
function invoicesModel() {
  const { from, to } = finRange(finSel), rows = lkReceiptRows({ from, to, src: LK_SOURCES.filter((s) => s !== 'payroll' || can('staff')) });
  const base = { private: true, land: true, period: finPeriodText(finSel), scope: t('ivc.rpScope') };
  if (!rows.length) return Object.assign(base, { empty: true });
  const withInv = rows.filter((c) => ivcOf(c.code)), missing = rows.filter((c) => !ivcOf(c.code)), unpaid = withInv.filter((c) => !ivcOf(c.code).paid), all = sumBy(rows, (c) => c.total), miss = sumBy(missing, (c) => c.total);
  const kpis = [{ label: t('ivc.k.costs'), v: all, kind: 'money', sub: t('ivc.nCosts', { n: nf(rows.length) }) }, { label: t('ivc.k.with'), v: sumBy(withInv, (c) => c.total), kind: 'money', sub: t('ivc.nCosts', { n: nf(withInv.length) }) },
    { label: t('ivc.k.missing'), v: miss, kind: 'money', tone: missing.length ? 'neg' : 'pos', sub: t('ivc.nCosts', { n: nf(missing.length) }) }, { label: t('ivc.k.unpaid'), v: sumBy(unpaid, (c) => c.total), kind: 'money', tone: unpaid.length ? 'warn' : '', sub: t('ivc.nCosts', { n: nf(unpaid.length) }) }];
  const bySrc = LK_SOURCES.map((x, i) => [t('ivc.src.' + x), sumBy(missing.filter((c) => c.src === x), (c) => c.total), PALETTE[i]]);
  const charts = [donutOf(t('ivc.rp.split'), 'money', [[t('ivc.k.with'), all - miss, PALETTE[2]], [t('ivc.k.missing'), miss, PALETTE[7]]], true),
    bySrc.some((x) => x[1] > 0) ? { kind: 'hbar', title: t('ivc.rp.bySrc'), fmt: 'money', cats: bySrc.filter((x) => x[1] > 0).map((x) => x[0]), series: [{ name: t('ivc.k.missing'), color: PALETTE[7], values: bySrc.filter((x) => x[1] > 0).map((x) => x[1]) }] } : null].filter(Boolean);
  const tables = [];
  if (missing.length) tables.push({ title: t('ivc.rp.missingTitle'), cols: [{ h: t('ivc.code'), kind: 'text', nw: true }, { h: t('ivc.date'), kind: 'date' }, { h: t('ivc.srcLabel'), kind: 'text', nw: true }, { h: t('ivc.cost'), kind: 'text', wide: true },
    { h: t('ivc.party'), kind: 'text' }, { h: t('ivc.cat'), kind: 'text' }, { h: t('ivc.costAmount'), kind: 'money' }], rows: missing.map((c) => [c.code, c.date, t('ivc.src.' + c.src), c.title, c.party, c.cat, c.total]), foot: [t('fin.total'), '', '', '', '', '', miss] });
  if (withInv.length) tables.push({ title: t('ivc.rp.recordedTitle'), cols: [{ h: t('ivc.no'), kind: 'text', nw: true }, { h: t('ivc.code'), kind: 'text', nw: true }, { h: t('ivc.docDate'), kind: 'date' }, { h: t('ivc.party'), kind: 'text' },
    { h: t('ivc.costAmount'), kind: 'money' }, { h: t('ivc.amount'), kind: 'money' }, { h: t('rp.col.status'), kind: 'text', nw: true }, { h: t('ivc.filesLabel'), kind: 'text', nw: true }],
    rows: withInv.map((c) => { const v = ivcOf(c.code); return [v.no || v.id, c.code, v.date, v.party || c.party, c.total, v.amount, v.paid ? t('ivc.paid') : t('ivc.unpaid'), nf(v.files.length)]; }) });
  return Object.assign(base, { kpis, charts, tables });
}
