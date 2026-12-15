/**
 * <admin>/js/views/versions.js  -  the Versions screen (4.10): the version you are on, what each earlier version brought, and what is coming next with its details
 * #versions. Read on demand (js/lazy.js 'versions'); the texts are in i18n/versions.en.js and versions.ar.js (keys ver.<id>.title / .goal / .i1 .. .iN / .limits).
 * The list below is the only place that knows the versions; when a version is delivered its state changes from 'next' to 'done' and a new one is added to the end.
 * Loaded by: admin page (on demand)
 */
'use strict';

const APP_VERSION = '4.10';
// n = the number shown; st = now (this one) | done | next | later | approval (waits for management); items = how many bullet texts the version has; plan = has a goal and limits text
const VER_LIST = [
  { id: 'v410', n: '4.10', st: 'now', items: 9 },
  { id: 'v411', n: '4.11', st: 'next', items: 5, plan: true },
  { id: 'v412', n: '4.12', st: 'later', items: 7, plan: true },
  { id: 'v413', n: '4.13', st: 'later', items: 8, plan: true },
  { id: 'v50', n: '5.0 – 5.5', st: 'later', items: 6, plan: true },
  { id: 'v56', n: '5.6', st: 'later', items: 4, plan: true },
  { id: 'v57', n: '5.7', st: 'later', items: 3, plan: true },
  { id: 'vai', n: '', st: 'approval', items: 4, plan: true },
  { id: 'v49', n: '4.9', st: 'done', items: 6 },
  { id: 'v48', n: '4.8', st: 'done', items: 5 },
  { id: 'v47', n: '4.7', st: 'done', items: 4 },
];
const VER_BADGE = { now: 'progress', done: 'done', next: 'progress', later: 'pending', approval: 'late' };

function verCard(v) {
  const list = [];
  for (let i = 1; i <= v.items; i++) list.push(h('li', { dir: 'auto' }, t('ver.' + v.id + '.i' + i)));
  const body = [
    v.plan ? h('p', { class: 'hint', dir: 'auto' }, t('ver.' + v.id + '.goal')) : null,
    h('ul', { class: 'verlist' }, ...list),
    v.plan ? h('p', { class: 'small', dir: 'auto' }, h('strong', {}, t('ver.limits') + ' '), t('ver.' + v.id + '.limits')) : null,
    v.plan ? h('p', { class: 'small muted' }, t('ver.free')) : null,
  ];
  const head = h('span', { class: 'verhead' }, h('strong', {}, (v.n ? v.n + ' · ' : '') + t('ver.' + v.id + '.title')), ' ', h('span', { class: 'badge ' + VER_BADGE[v.st] }, t('ver.st.' + v.st)));
  if (v.st === 'done') return h('details', { class: 'card ver', id: 'ver-' + v.id, 'data-state': v.st }, h('summary', {}, head), ...body);          // delivered versions are folded away
  return h('section', { class: 'card ver stack-sm', id: 'ver-' + v.id, 'data-state': v.st }, h('div', {}, head), ...body);
}

function renderVersions(token) {
  if (token !== routeToken) return;
  const by = (st) => VER_LIST.filter((v) => v.st === st).map(verCard);
  mount(h('section', { class: 'stack', id: 'verScreen' },
    h('div', { class: 'page-head' }, h('h1', {}, t('ver.title')), h('span', { class: 'badge progress', id: 'verNow' }, t('ver.you', { v: APP_VERSION }))),
    h('p', { class: 'hint' }, t('ver.hint')),
    h('h2', {}, t('ver.h.now')), ...by('now'),
    h('h2', {}, t('ver.h.next')), ...by('next'), ...by('later'), ...by('approval'),
    h('h2', {}, t('ver.h.done')), ...by('done'),
    h('p', { class: 'small muted' }, t('ver.order'))));
}
