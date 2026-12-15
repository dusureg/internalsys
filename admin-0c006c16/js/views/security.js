/**
 * <admin>/js/views/security.js  -  the Security screen (4.11): wrong sign-in tries, the threats they point to, the wait policy, and the Security report
 * #security (a tab of the IT hub). Read on demand (js/lazy.js 'security'); texts in i18n/security.en.js and security.ar.js (keys sy.*).
 * The wrong tries are written by js/sec-tries.js into the history (area "security"); this screen reads the history for the chosen period, adds the sign-ins and the
 * sensitive changes, and turns them into threats with a level (info / low / medium / high) and a piece of advice. The user names typed on the sign-in screen are kept only as a
 * short fingerprint, so a name can be matched to a member but never read back. The printable report (#reports/security) uses the same analysis.
 * Loaded by: admin page (on demand)
 */
'use strict';

const SY_DAYS = ['7', '30', '90'];
const SY_RANK = { none: 0, info: 1, low: 2, medium: 3, high: 4 };
const SY_BADGE = { none: 'done', info: 'pending', low: 'progress', medium: 'progress sy-med', high: 'late' };
const SY_SENSITIVE = new Set(['rotate', 'role', 'roles', 'reset', 'password', 'block', 'pause', 'delete', 'create']);        // acts of the Team and Connection areas that are worth a look
let sySel = { days: '30' };
let syData = null;                                                                        // the last analysis: the report reads it

// the {values} inside a system-written note ('@key|{"w":30}')
const syVars = (note) => { const m = /^@[\w.]+\|(\{.*\})$/.exec(String(note || '')); if (!m) return {}; try { return JSON.parse(m[1]); } catch (_) { return {}; } };
const syKind = (e) => (/^@sg\.aud\.(wait)?admin/.test(String(e.note || '')) ? 'admin' : 'team');
const syDur = (s) => (s < 120 ? t('sy.u.s', { n: nf(s) }) : s < 7200 ? t('sy.u.m', { n: nf(Math.round(s / 60)) }) : t('sy.u.h', { n: nf(Math.round(s / 360) / 10) }));
const syDayKey = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };

// the history of the period: only what matters for security
async function syLoad(days) {
  const since = Date.now() - days * 864e5, first = auditMonthOf(new Date(since).toISOString());
  const months = await auditMonths(), cur = auditMonthOf(oiso());
  if (auditQ.length && !months.includes(cur)) months.unshift(cur);
  let items = [];
  for (const m of months.filter((x) => x >= first)) items = items.concat((await loadAuditMonth(m)).items);
  items = items.filter((e) => Date.parse(e.at) >= since && (e.area === 'security' || (e.area === 'session' && (e.act === 'signin' || e.act === 'forced')) || ((e.area === 'team' || e.area === 'config') && SY_SENSITIVE.has(e.act))));
  await loadTeam();
  const fp = new Map();
  for (const u of team.data.users) fp.set(await secPrint(u.username), u.name || u.username);
  if (team.data.ownerLogin) fp.set(await secPrint(team.data.ownerLogin.username), ownerLabel());
  return { days, since, items, fp };
}

function syAnalyse(d) {
  const tries = d.items.filter((e) => e.area === 'security' && (e.act === 'wrong' || e.act === 'wait')).map((e) => {
    const kind = syKind(e), v = syVars(e.note);
    return { at: Date.parse(e.at), kind, fp: e.title || '', dev: e.ref || '', wait: Number(v.w) || 0, who: kind === 'team' && e.title ? d.fp.get(e.title) || '' : '' };
  }).sort((a, b) => a.at - b.at);
  const oks = d.items.filter((e) => e.area === 'security' && e.act === 'ok').map((e) => ({ at: Date.parse(e.at), n: Number(syVars(e.note).n) || 0, dev: e.ref || '' }));
  const signins = d.items.filter((e) => e.area === 'session' && e.act === 'signin').length;
  const sens = d.items.filter((e) => e.area === 'team' || e.area === 'config' || (e.area === 'session' && e.act === 'forced'));
  const T = [], add = (id, level, n, last, vars) => T.push({ id, level, n, last: last || 0, vars: vars || {} });
  const lastOf = (a) => a.reduce((m, x) => Math.max(m, x.at), 0);

  const byDev = new Map();
  for (const x of tries) { const a = byDev.get(x.dev) || []; a.push(x); byDev.set(x.dev, a); }
  let burst = { n: 0, dev: '', at: 0 };
  for (const [dev, a] of byDev) { let j = 0; for (let i = 0; i < a.length; i++) { while (a[i].at - a[j].at > 600000) j++; if (i - j + 1 > burst.n) burst = { n: i - j + 1, dev, at: a[i].at }; } }
  if (burst.n >= 5) add('burst', burst.n >= 10 ? 'high' : 'medium', burst.n, burst.at, { n: nf(burst.n), dev: burst.dev });
  const after = oks.filter((x) => x.n >= 3);
  if (after.length) { const top = Math.max(...after.map((x) => x.n)); add('after', top >= 8 ? 'high' : 'medium', after.length, lastOf(after), { c: nf(after.length), n: nf(top) }); }
  const unknown = tries.filter((x) => x.kind === 'team' && x.fp && !x.who), names = new Set(unknown.map((x) => x.fp));
  if (unknown.length >= 3) add('unknown', names.size >= 3 ? 'medium' : 'low', unknown.length, lastOf(unknown), { n: nf(unknown.length), k: nf(names.size) });
  const byWho = new Map();
  for (const x of tries) if (x.who) byWho.set(x.who, (byWho.get(x.who) || []).concat(x));
  for (const [who, a] of byWho) if (a.length >= 3) add('member', a.length >= 8 ? 'high' : 'medium', a.length, lastOf(a), { who, n: nf(a.length) });
  const adm = tries.filter((x) => x.kind === 'admin');
  if (adm.length >= 3) add('admin', adm.length >= 10 ? 'high' : adm.length >= 5 ? 'medium' : 'low', adm.length, lastOf(adm), { n: nf(adm.length) });
  const devs = new Set(tries.map((x) => x.dev));
  if (devs.size >= 3) add('devices', 'medium', devs.size, lastOf(tries), { n: nf(devs.size) });
  const waits = tries.filter((x) => x.wait);
  if (waits.length) { const longest = Math.max(...waits.map((x) => x.wait)); add('waits', longest >= 900 ? 'medium' : 'low', waits.length, lastOf(waits), { n: nf(waits.length), s: syDur(longest) }); }
  if (sens.length) add('sens', 'info', sens.length, sens.reduce((m, e) => Math.max(m, Date.parse(e.at)), 0), { n: nf(sens.length) });
  T.sort((a, b) => SY_RANK[b.level] - SY_RANK[a.level] || b.last - a.last);
  const real = T.filter((x) => x.level !== 'info'), level = real.length ? real.reduce((m, x) => (SY_RANK[x.level] > SY_RANK[m] ? x.level : m), 'low') : 'none';
  const perDay = new Map();
  for (let i = d.days - 1; i >= 0; i--) perDay.set(syDayKey(Date.now() - i * 864e5), 0);
  for (const x of tries) { const k = syDayKey(x.at); if (perDay.has(k)) perDay.set(k, perDay.get(k) + 1); }
  return { d, tries, oks, signins, sens, threats: T, level, perDay, devices: devs.size, unknownNames: names.size, waitsN: waits.length, afterN: oks.filter((x) => x.n >= 1).length };
}

const syThreatText = (x) => ({ title: t('sy.th.' + x.id), text: t('sy.th.' + x.id + '.d', x.vars), advice: t('sy.th.' + x.id + '.a') });

function syThreatCard(x) {
  const w = syThreatText(x);
  return h('section', { class: 'card stack-sm sy-th', 'data-level': x.level, id: 'syTh-' + x.id },
    h('div', { class: 'card-head' }, h('h3', {}, w.title), h('span', { class: 'badge ' + SY_BADGE[x.level] }, t('sy.lv.' + x.level))),
    h('p', { dir: 'auto' }, w.text), h('p', { class: 'hint', dir: 'auto' }, h('strong', {}, t('sy.advice') + ' '), w.advice),
    x.last ? h('p', { class: 'small muted' }, t('sy.last', { w: fmtDateTime(x.last) })) : null);
}

function syPolicyCard() {
  const ro = readOnly('technical'), s = normSec(techNow().sec), f = { on: s.on, tries: s.tries, wait: s.wait, mult: s.mult, capMin: Math.round(s.cap / 60) };
  const num = (key, id, lo, hi, step) => h('input', { id, type: 'number', min: lo, max: hi, step: step || 1, inputmode: 'numeric', dir: 'ltr', value: f[key], 'aria-label': t('sy.p.' + key), oninput: (e) => { f[key] = e.target.value; } });
  const on = h('input', { id: 'syOn', type: 'checkbox', checked: f.on, onchange: (e) => { f.on = e.target.checked; } });
  const msg = h('p', { class: 'msg', id: 'syPolMsg', role: 'status', hidden: true });
  const save = h('button', { class: 'btn primary', type: 'button', id: 'btnSyPolicy', onclick: async (ev) => {
    const b = ev.currentTarget; b.disabled = true; msg.hidden = true;
    try {
      await loadSettings();
      const before = clone(session.settings.tech || normTech(null)), sec = normSec({ on: f.on, tries: f.tries, wait: f.wait, mult: f.mult, cap: Number(f.capMin) * 60 }), nt = normTech(Object.assign({}, before, { sec }));
      session.settings = Object.assign({}, session.settings, { tech: nt }); await saveSettings();
      auditSave('settings', 'update', 'security', ak('sy.auditTitle'), { sec: before.sec }, { sec: nt.sec });
      secCache(); toast(t('sy.p.saved'), 'ok'); route({ keep: true });
    } catch (e) { msg.hidden = false; msg.className = 'msg bad'; msg.textContent = e.message; } finally { b.disabled = false; }
  } }, t('act.save'));
  const left = secLeft(), pend = secPending().length;
  return h('section', { class: 'card stack-sm', id: 'syPolicy' }, h('div', { class: 'card-head' }, h('h2', {}, t('sy.p.title'))), h('p', { class: 'hint' }, t('sy.p.hint')),
    ...roWrap(ro, h('label', { class: 'check' }, on, ' ', t('sy.p.on')),
      h('div', { class: 'grid2' }, fld('sy.p.tries', num('tries', 'syTries', SEC_LIMIT.tries[0], SEC_LIMIT.tries[1])), fld('sy.p.wait', num('wait', 'syWait', SEC_LIMIT.wait[0], SEC_LIMIT.wait[1]))),
      h('div', { class: 'grid2' }, fld('sy.p.mult', num('mult', 'syMult', SEC_LIMIT.mult[0], SEC_LIMIT.mult[1])), fld('sy.p.capMin', num('capMin', 'syCap', 1, 1440))),
      h('p', { class: 'hint' }, t('sy.p.example', { a: syDur(s.wait), b: syDur(Math.min(s.cap, s.wait * s.mult)), c: syDur(Math.min(s.cap, s.wait * s.mult * s.mult)) })),
      ro ? null : h('div', { class: 'actions' }, save), msg),
    h('p', { class: 'small muted', id: 'syDevice' }, t('sy.device', { n: nf(pend) }) + (left > 0 ? ' ' + t('sy.deviceWait', { m: syDur(Math.ceil(left / 1000)) }) : '')));
}

function syTriesTable(a) {
  const rows = a.tries.slice(-30).reverse();
  if (!rows.length) return h('p', { class: 'hint', id: 'syNoTries' }, t('sy.noTries'));
  return h('div', { class: 'tablewrap' }, h('table', { class: 'tbl', id: 'syTries-table' },
    h('thead', {}, h('tr', {}, ['sy.c.when', 'sy.c.kind', 'sy.c.who', 'sy.c.dev', 'sy.c.wait'].map((k) => h('th', {}, t(k))))),
    h('tbody', {}, rows.map((x) => h('tr', {}, h('td', { class: 'nw' }, fmtDateTime(x.at)), h('td', {}, t('sy.kind.' + x.kind)), h('td', { dir: 'auto' }, x.kind === 'admin' ? '—' : x.who ? x.who : x.fp ? t('sy.unknownName') : '—'),
      h('td', { class: 'mono small', dir: 'ltr' }, x.dev || '—'), h('td', { class: 'n' }, x.wait ? syDur(x.wait) : '—'))))));
}

async function renderSecurity(token) {
  let d;
  try { d = await syLoad(parseInt(sySel.days, 10)); } catch (e) { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); return; }
  if (token !== routeToken) return;
  const a = syAnalyse(d); syData = a;
  const days = selectEl(SY_DAYS.map((x) => [x, t('sy.days', { n: x })]), sySel.days, (v) => { sySel.days = v; route({ keep: true }); }, 'syDays', t('sy.period'));
  const real = a.threats.filter((x) => x.level !== 'info'), info = a.threats.filter((x) => x.level === 'info');
  mount(h('section', { class: 'stack', id: 'syScreen' },
    h('div', { class: 'page-head' }, h('h1', {}, t('sy.title')), h('div', { class: 'actions' }, h('span', { class: 'badge ' + SY_BADGE[a.level], id: 'syLevel', 'data-level': a.level }, t('sy.level', { l: t('sy.lv.' + a.level) })), days,
      h('a', { class: 'btn', href: '#reports/security', id: 'btnSyReport' }, t('sy.report')))),
    sectionTabs('it', 'security'),
    h('p', { class: 'hint' }, t('sy.hint')),
    kpis(kpi(t('sy.k.tries'), nf(a.tries.length), a.tries.length ? 'warn' : 'pos'), kpi(t('sy.k.waits'), nf(a.waitsN), a.waitsN ? 'warn' : ''), kpi(t('sy.k.after'), nf(a.afterN), a.afterN ? 'warn' : ''), kpi(t('sy.k.devices'), nf(a.devices), a.devices > 2 ? 'warn' : ''), kpi(t('sy.k.signins'), nf(a.signins))),
    h('h2', {}, t('sy.h.threats')),
    real.length ? h('div', { class: 'stack', id: 'syThreats' }, real.map(syThreatCard)) : h('section', { class: 'card', id: 'syNone' }, h('p', {}, t('sy.none', { n: d.days }))),
    info.length ? h('div', { class: 'stack' }, info.map(syThreatCard)) : null,
    h('h2', {}, t('sy.h.recent')), syTriesTable(a),
    syPolicyCard(),
    h('section', { class: 'card stack-sm', id: 'syLimits' }, h('h2', {}, t('sy.limits.h')), h('p', { dir: 'auto' }, t('sy.limits.1')), h('p', { dir: 'auto' }, t('sy.limits.2')), h('p', { dir: 'auto' }, t('sy.limits.3')))));
}

/* ---------------- the Security report (documents): the same analysis on paper ---------------- */
let syRep = null;                                              // { days, a } loaded before the report is drawn
async function secPrepReport(sel) {
  const days = SY_DAYS.includes(String(sel.sdays)) ? parseInt(sel.sdays, 10) : 30; sel.sdays = String(days);
  syRep = { days, a: syAnalyse(await syLoad(days)) };
}
function securityModel(sel) {
  const days = SY_DAYS.includes(String(sel.sdays)) ? parseInt(sel.sdays, 10) : 30;
  if (!syRep || syRep.days !== days) return { private: true, land: false, period: t('sy.days', { n: days }), scope: t('sy.rpScope'), empty: true };
  const a = syRep.a;
  const kpis2 = [{ label: t('sy.k.level'), v: t('sy.lv.' + a.level), kind: 'text', tone: a.level === 'high' ? 'neg' : a.level === 'medium' ? 'warn' : a.level === 'none' ? 'pos' : '' }, { label: t('sy.k.tries'), v: a.tries.length, kind: 'int', tone: a.tries.length ? 'warn' : 'pos' },
    { label: t('sy.k.waits'), v: a.waitsN, kind: 'int' }, { label: t('sy.k.after'), v: a.afterN, kind: 'int', tone: a.afterN ? 'warn' : '' }, { label: t('sy.k.devices'), v: a.devices, kind: 'int' }, { label: t('sy.k.signins'), v: a.signins, kind: 'int' }];
  const keys = [...a.perDay.keys()], charts = [];
  if (a.tries.length) {
    charts.push({ kind: 'vbar', title: t('sy.rp.perDay'), fmt: 'int', cats: keys.map((k) => fmtDay(k)), series: [{ name: t('sy.k.tries'), color: PALETTE[7], values: keys.map((k) => a.perDay.get(k)) }] });
    const adm = a.tries.filter((x) => x.kind === 'admin').length, known = a.tries.filter((x) => x.kind === 'team' && x.who).length, unk = a.tries.filter((x) => x.kind === 'team' && !x.who).length;
    charts.push(donutOf(t('sy.rp.byKind'), 'int', [[t('sy.rp.admin'), adm, PALETTE[0]], [t('sy.rp.member'), known, PALETTE[3]], [t('sy.rp.unknown'), unk, PALETTE[7]]], true));
  }
  const tables = [];
  if (a.threats.length) tables.push({ title: t('sy.h.threats'), cols: [{ h: t('sy.c.level'), kind: 'text', nw: true }, { h: t('sy.c.threat'), kind: 'text', nw: true }, { h: t('sy.c.what'), kind: 'text', wide: true }, { h: t('sy.advice'), kind: 'text', wide: true }, { h: t('sy.c.last'), kind: 'text', nw: true }],
    rows: a.threats.map((x) => { const w = syThreatText(x); return [t('sy.lv.' + x.level), w.title, w.text, w.advice, x.last ? fmtDateTime(x.last) : '—']; }) });
  else tables.push({ title: t('sy.h.threats'), cols: [{ h: t('sy.c.what'), kind: 'text', wide: true }], rows: [[t('sy.none', { n: days })]] });
  if (a.tries.length) tables.push({ title: t('sy.h.recent'), cols: [{ h: t('sy.c.when'), kind: 'text', nw: true }, { h: t('sy.c.kind'), kind: 'text', nw: true }, { h: t('sy.c.who'), kind: 'text' }, { h: t('sy.c.dev'), kind: 'text', nw: true }, { h: t('sy.c.wait'), kind: 'text', nw: true }],
    rows: a.tries.slice(-60).reverse().map((x) => [fmtDateTime(x.at), t('sy.kind.' + x.kind), x.kind === 'admin' ? '—' : x.who || (x.fp ? t('sy.unknownName') : '—'), x.dev || '—', x.wait ? syDur(x.wait) : '—']) });
  return { private: true, land: false, period: t('sy.days', { n: days }), scope: t('sy.rpScope'), kpis: kpis2, charts, tables };
}

