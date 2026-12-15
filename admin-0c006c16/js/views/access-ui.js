/**
 * <admin>/js/views/access-ui.js  -  pausing and stopping access (read on demand with js/lazy.js, group "access")
 * accessCard(rec): the "Client access" card of the client editor. Active / Paused / Stopped for one client, a short note for the client in both languages and, for a pause,
 * the day the client page opens again. It edits rec.access; the state is published with the client's file when the client is saved (store.js publishClient).
 * portalAccessCard(b): the switch for the whole client portal in Settings (b.portal, published in the company profile).
 * Pause is a switch on the page, not a lock: the texts say so. Stop takes the project out of the published file.
 * Loaded by: admin page (on demand)
 */
'use strict';

const ACC_NOTE_MAX = 300;
// a text box that writes into obj[key]; on = what to do after each change (the client editor marks the record as changed, Settings has its own Save)
function accTxt(obj, key, o, on) {
  const el = h('input', { id: o.id, type: o.type || 'text', dir: o.dir, maxlength: o.max, placeholder: o.ph, autocomplete: 'off', 'aria-label': o.ph || o.id }); el.value = obj[key] || '';
  el.addEventListener('input', () => { obj[key] = el.value; if (on) on(); }); el.addEventListener('change', () => { obj[key] = el.value; if (on) on(); });
  return el;
}
const accNote = (a, pre, hint, on) => [
  fld('acA.noteEn', accTxt(a.note, 'en', { id: pre + 'NoteEn', dir: 'ltr', max: ACC_NOTE_MAX, ph: t('acA.notePhEn') }, on)),
  fld('acA.noteAr', accTxt(a.note, 'ar', { id: pre + 'NoteAr', dir: 'rtl', max: ACC_NOTE_MAX, ph: t('acA.notePhAr') }, on), hint || 'acA.noteHint')];

function accessCard(rec) {
  const a = rec.access && typeof rec.access === 'object' ? rec.access : (rec.access = { state: 'active' });
  a.note = a.note && typeof a.note === 'object' ? a.note : { en: '', ar: '' }; a.until = a.until || '';
  const detail = h('div', { class: 'stack-sm', id: 'accDetail' }), hint = h('p', { class: 'hint', id: 'accHint' }), badge = h('span', { class: 'badge', id: 'accBadge' });
  const draw = () => {
    badge.className = 'badge ' + (a.state === 'paused' ? 'progress' : a.state === 'stopped' ? 'late' : 'done'); badge.textContent = t('acA.state.' + a.state); hint.textContent = t('acA.hint.' + a.state);
    detail.hidden = a.state === 'active';
    detail.replaceChildren(...(a.state === 'active' ? [] : accNote(a, 'acc', '', touch).concat(a.state === 'paused' ? [fld('acA.until', accTxt(a, 'until', { id: 'accUntil', type: 'date' }, touch), 'acA.untilHint')] : [])));
  };
  const radio = (v) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'accState', id: 'accState-' + v, value: v, checked: a.state === v, onchange: () => { a.state = v; touch(); draw(); } }), h('span', {}, t('acA.state.' + v)));
  const card = h('section', { class: 'card stack-sm', id: 'accCard' }, h('div', { class: 'card-head' }, h('h2', {}, t('acA.title')), badge),
    h('p', { class: 'notice' }, t('acA.intro')), h('div', { class: 'checks', role: 'radiogroup', 'aria-label': t('acA.title') }, ['active', 'paused', 'stopped'].map(radio)), hint, detail, h('p', { class: 'hint' }, t('acA.saveNote')));
  draw();
  return card;
}

function portalAccessCard(b) {
  const a = b.portal = Object.assign({ state: 'open', note: { en: '', ar: '' }, until: '' }, b.portal || {}); a.note = a.note || { en: '', ar: '' };
  const detail = h('div', { class: 'stack-sm', id: 'pacDetail' });
  const draw = () => {
    detail.hidden = a.state !== 'paused';
    detail.replaceChildren(...(a.state === 'paused' ? accNote(a, 'pac', 'acA.portalNoteHint').concat([fld('acA.until', accTxt(a, 'until', { id: 'pacUntil', type: 'date' }), 'acA.untilHint')]) : []));
  };
  const sw = h('input', { type: 'checkbox', id: 'pacPause', checked: a.state === 'paused', onchange: (e) => { a.state = e.target.checked ? 'paused' : 'open'; draw(); } });
  const card = h('div', { class: 'card stack-sm', id: 'pacCard' }, h('div', { class: 'card-head' }, h('h2', {}, t('acA.portalTitle')), h('span', { class: 'badge enc' }, t('set.public'))),
    h('p', { class: 'notice' }, t('acA.portalIntro')), h('label', { class: 'check' }, sw, h('span', {}, t('acA.portalPause'))), detail, h('p', { class: 'hint' }, t('acA.portalHint')));
  draw();
  return card;
}
