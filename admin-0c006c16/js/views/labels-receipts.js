/**
 * <admin>/js/views/labels-receipts.js  -  a printable receipt for every cost in the system
 * The costs come from views/cost-feed.js. Nothing is stored for a receipt: its number is made from the number of the record, so the same cost always gives the same number and a scan of its QR code or barcode finds it again. A receipt is printed on A4, A5 or an 80 mm roll, or saved as a picture.
 * Loaded by: admin page (on demand)
 */
'use strict';

/* ---- one receipt ---- */
function lkReceiptEl(r, d, k) {
  const [w, hh] = lkDims('receipt', d), has = (f) => d.fields.includes(f), code = r.code;
  const row = (key, val) => (val ? h('div', { class: 'lk-rc-row' }, h('span', { class: 'lk-rc-k' }, t(key)), h('span', { class: 'lk-rc-v', dir: 'auto' }, String(val))) : null);
  const kindText = r.kind === 'none' ? t('lk.kind.none') : t('fin.kind.' + r.kind);
  const head = h('div', { class: 'lk-rc-head' }, has('logo') ? h('div', { class: 'lk-rc-logo' }, lblLogo()) : null,
    h('div', { class: 'lk-rc-title' }, h('b', {}, t('lk.rc.title')), h('span', { class: 'mono', dir: 'ltr' }, code), h('span', { dir: 'ltr' }, fmtDay(r.date))));
  const meta = h('div', { class: 'lk-rc-meta' }, row('lk.rc.src', t('lk.src.' + r.src)), row('lk.rc.for', r.title), has('party') ? row('lk.rc.party', r.party) : null, has('category') ? row('lk.rc.cat', r.cat) : null, row('lk.rc.kind', kindText),
    has('project') ? row('lk.rc.project', r.project) : null);
  const table = h('div', { class: 'lk-rc-lines' }, r.lines.map((l) => h('div', { class: 'lk-rc-line' + (l.sub ? ' sub' : '') + (l.bold ? ' b' : '') }, h('span', { dir: 'auto' }, l.text), h('span', { class: 'mono', dir: 'ltr' }, money(l.amount)))),
    h('div', { class: 'lk-rc-line total' }, h('span', {}, t('lk.rc.total')), h('span', { class: 'mono', dir: 'ltr' }, money(r.total))));
  const vals = { brand: brandName(), date: fmtDay(r.date), code, title: r.title, party: r.party, amount: money(r.total), project: r.project, cat: r.cat };
  const extras = d.extra.map((e) => { const s = lkFill(e.text, vals, code); return s.trim() ? h('div', { class: 'lk-x lk-x-' + e.size + (e.b ? ' b' : '') + (e.i ? ' i' : ''), dir: 'auto', style: 'text-align:' + e.align }, s) : null; }).filter(Boolean);
  const qi = has('qr') ? lkQrOf(d, vals, code) : null;
  const codes = has('qr') || has('barcode') ? h('div', { class: 'lk-rc-codes' }, qi ? h('div', { class: 'lbl-qrbox' }, lblQr(qi.text)) : null, has('barcode') ? h('div', { class: 'lbl-barbox' }, lblBarcode(code)) : null) : null;
  const sign = has('signatures') ? h('div', { class: 'lk-rc-sign' }, h('div', {}, h('span', {}, t('lk.rc.by'))), h('div', {}, h('span', {}, t('lk.rc.rec')))) : null;
  const el = h('div', { class: 'lk-rc', 'data-kind': 'receipt', 'data-code': code, 'data-border': d.border, 'data-align': d.align, 'data-paper': d.size, dir: document.documentElement.getAttribute('dir') || 'ltr' },
    head, meta, table, has('notes') && r.notes ? h('p', { class: 'lk-rc-notes', dir: 'auto' }, r.notes) : null, sign, extras.length ? h('div', { class: 'lk-rc-extra' }, extras) : null, codes);
  if (qi && qi.note) el.setAttribute('data-qr-note', qi.note);
  const st = el.style;
  st.setProperty('--w', w + 'mm'); st.setProperty('--hh', hh ? hh + 'mm' : 'auto'); st.setProperty('--k', String(k)); st.setProperty('--sc', String(d.scale / 100));
  st.setProperty('--lk-bg', d.bg); st.setProperty('--lk-fg', d.fg); st.setProperty('--lk-ac', d.accent); st.setProperty('--lk-st', lkdContrast(d.accent, d.bg) >= 4.5 ? d.accent : d.fg);
  st.fontFamily = LK_FONTS[d.font];
  return el;
}
const lkReceiptK = (d) => { const w = lkDims('receipt', d)[0]; return Math.max(0.55, Math.min(1, (Math.min(window.innerWidth, 900) - 48) / (w * LK_PX_MM))); };      // real size, a little smaller on a phone
const lkReceiptPicture = (r, d) => lkPicture((k) => lkReceiptEl(r, d, k), lkDims('receipt', d)[0], d.bg);
