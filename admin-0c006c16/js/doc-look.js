/**
 * <admin>/js/doc-look.js  -  the look of the printed documents (Settings > Documents)
 * One setting drives the report paper, the printable contract, the charts' first two colours, the Excel header colour and the starting colour and font of new labels and
 * receipts: a main colour, an accent colour, and an English and an Arabic font (or "same as the system"). The colours are adjusted so headings stay readable on white paper and
 * white text stays readable on the table header, whatever is picked. Kept in the sealed settings (settings.docLook); documents are always light, in either theme.
 * Loaded by: admin page
 */
'use strict';

/* =====================================================================
   Document look
   ===================================================================== */
const DOC_SERIF = 'Georgia,"Times New Roman","Noto Naskh Arabic",serif';
const DOC_FONTS_EN = Object.keys(LOOK_FONTS.en).concat(['serif']);
const DOC_ORIG = { p0: PALETTE[0], p1: PALETTE[1], font3: XFONTS[3], fill2: XFILLS[2] };           // the built-in colours, to put back when a colour is cleared
function normDocLook(j) {
  j = j && typeof j === 'object' ? j : {};
  return { main: lookHex(j.main), second: lookHex(j.second), fontEn: j.fontEn !== 'follow' && DOC_FONTS_EN.indexOf(j.fontEn) >= 0 ? j.fontEn : 'follow', fontAr: j.fontAr !== 'follow' && Object.prototype.hasOwnProperty.call(LOOK_FONTS.ar, j.fontAr) ? j.fontAr : 'follow' };
}
const docLookNow = () => normDocLook(session && session.settings ? session.settings.docLook : null);
// the font list of the documents: '' when they follow the system look
function docFontList(dl) {
  const q = (f) => (f ? '"' + f[0] + '"' : ''), en = dl.fontEn === 'serif' ? DOC_SERIF : dl.fontEn === 'follow' ? '' : dl.fontEn === 'system' ? LOOK_SYS : q(LOOK_FONTS.en[dl.fontEn]);
  const ar = dl.fontAr === 'follow' ? '' : dl.fontAr === 'system' ? LOOK_SYS : q(LOOK_FONTS.ar[dl.fontAr]);
  return [en, ar].filter(Boolean).join(',');
}
// the colours a document uses from a main and an accent colour: graphics (3 : 1 on white), headings (7 : 1), table header (white text 4.5 : 1)
function docTones(dl) {
  const g = (hx, min) => (hx ? lkTune(hx, LK_W, LK_K, min) : '');
  return { blue: g(dl.main, 3), navy: g(dl.main, 7), thead: g(dl.main, 4.5), orange: g(dl.second, 3) };
}
function docLookCss(dl) {
  dl = normDocLook(dl); const c = docTones(dl), v = [], fl = docFontList(dl);
  if (c.blue) v.push('--blue:' + c.blue, '--navy:' + c.navy, '--thead:' + c.thead);
  if (c.orange) v.push('--orange:' + c.orange);
  if (fl) v.push('font-family:' + fl + ',var(--font)');
  return v.length ? '.paper{' + v.join(';') + '}' : '';
}
function applyDocLook(dl) {
  dl = normDocLook(dl); let st = document.getElementById('dsDocLook');
  if (!st) { st = document.createElement('style'); st.id = 'dsDocLook'; document.head.appendChild(st); }
  st.textContent = docLookCss(dl);
  const c = docTones(dl), x = (hx) => hx.slice(1).toUpperCase();
  PALETTE[0] = c.blue || DOC_ORIG.p0; PALETTE[1] = c.orange || DOC_ORIG.p1;                                // the first two chart colours
  XFONTS[3] = c.navy ? DOC_ORIG.font3.replace(/rgb="FF[0-9A-F]{6}"/, 'rgb="FF' + x(c.navy) + '"') : DOC_ORIG.font3;                // the Excel title and header colour
  XFILLS[2] = c.thead ? DOC_ORIG.fill2.replace(/rgb="FF[0-9A-F]{6}"/, 'rgb="FF' + x(c.thead) + '"') : DOC_ORIG.fill2;
  lookLoadFonts({ fontEn: LOOK_FONTS.en[dl.fontEn] ? dl.fontEn : 'plex', fontAr: LOOK_FONTS.ar[dl.fontAr] ? dl.fontAr : 'plex' }, 'dsDocFont');
}
// the font a new label or receipt design starts with (the documents' own, or the usual one) and its accent colour
const docFontCss = () => { const l = docFontList(docLookNow()); return l ? l + ',system-ui,sans-serif' : '"IBM Plex Sans","IBM Plex Sans Arabic",system-ui,sans-serif'; };
const docAccent = () => { const m = docLookNow().main; return m ? lkTune(m, LK_W, LK_K, 4.5) : ''; };
