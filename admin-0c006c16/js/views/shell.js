/**
 * <admin>/js/views/shell.js  -  the frame around every screen: side menu, who is signed in, the menu drawer on phones
 * The menu is built from the rights of the signed-in role: a link a person may not use is not drawn at all.
 * Loaded by: admin page
 */
'use strict';

/* =====================================================================
   Shell: side menu, user chip, drawer
   ===================================================================== */
const NAV = [
  { head: 'nav.g.work', items: [['dashboard', 'nav.dashboard', 'home'], ['contracting', 'nav.contracting', 'doc']] },
  { head: 'nav.g.prod', items: [['progress', 'nav.progress', 'progress'], ['documents', 'nav.documents', 'tag']] },
  { head: 'nav.g.ops', items: [['logistics', 'nav.logistics', 'truck'], ['suppliers', 'nav.suppliers', 'factory'], ['inventory', 'nav.inventory', 'box']] },
  { head: 'nav.g.money', items: [['finance', 'nav.finance', 'coins'], ['collections', 'nav.collections', 'calendar']] },
  { head: 'nav.g.admin', items: [['staff', 'nav.staff', 'user'], ['audit', 'nav.audit', 'history'], ['team', 'nav.team', 'users'], ['settings', 'nav.settings', 'sliders'], ['control', 'nav.control', 'shield'], ['config', 'nav.config', 'key'], ['doctor', 'nav.doctor', 'pulse'], ['versions', 'nav.versions', 'bookmark']] },
];
const initials = (name) => (String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] || '').join('') || '?').toUpperCase();

function navOpen(open) {
  const shell = $('.shell'); if (!shell) return;
  shell.classList.toggle('navopen', !!open);
  const b = $('#btnMenu'); if (b) b.setAttribute('aria-expanded', String(!!open));
  const sc = $('#navScrim'); if (sc) sc.hidden = !open;
  if (open) { const a = $('#navLinks a'); if (a) a.focus(); } else if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#adminNav') && matchMedia('(max-width:899px)').matches && b) b.focus();
}
function setNav(visible) {
  const nav = $('#adminNav'), shell = $('.shell'), b = $('#btnMenu'); if (!nav || !shell) return;
  nav.hidden = !visible; shell.classList.toggle('hasnav', !!visible); if (b) b.hidden = !visible;
  if (!visible) navOpen(false);
}
function paintUser() {
  const box = $('#navUser'), u = session && session.user; if (!box) return;
  if (!u) { box.replaceChildren(); return; }
  const name = u.owner ? ownerLabel() : u.name || u.username, role = u.owner ? t('team.owner') : roleLabel(teamRole(u.role));
  const pr = profiles[u.id];
  box.replaceChildren(avatarNode(name, pr && pr.pic),
    h('a', { class: 'navwho', href: '#account', id: 'navWho', title: t('nav.account') }, h('strong', { dir: 'auto' }, name), h('span', { class: 'small muted' }, role)));
  const lockBtn = $('#btnLock'); if (lockBtn) lockBtn.textContent = u.owner ? t('nav.lock') : t('nav.signout');
}
/* ---- sections made of several screens (4.10): Documents = labels and receipts, reports, service papers; Finance = finance, collections, the financial reports.
   Each screen draws the same strip of tabs under its heading; the menu shows one entry for the section. A report type belongs to Finance when it is about money, else to Documents. ---- */
const FIN_REPORT_TYPES = ['finance', 'collections', 'costs', 'overview', 'payroll', 'invoices'];
const reportSection = (type) => (FIN_REPORT_TYPES.includes(type) ? 'finance' : 'documents');
const repLast = { finance: '', documents: '' };                  // the report type that was open last in each section: its tab goes back to it
const repFirst = (scope) => { const ok = REPORT_TYPES.filter((ty) => reportSection(ty) === scope && reportAllowed(ty)); return ok.includes(repLast[scope]) ? repLast[scope] : ok[0] || ''; };
const reportsNav = (hash) => { const ty = String(hash || '').split('/')[1], type = REPORT_TYPES.includes(ty) ? ty : reportSel.type; return reportSection(type); };
const SEC_TABS = {
  documents: [['labels', 'sec.labels', () => '#labels', () => viewAllowed('labels')], ['reports', 'sec.reports', () => '#reports/' + repFirst('documents'), () => !!repFirst('documents')], ['service', 'sec.service', () => '#service', () => viewAllowed('service')]],
  finance: [['finance', 'sec.finance', () => '#finance', () => viewAllowed('finance')], ['collections', 'sec.collections', () => '#collections', () => viewAllowed('collections')], ['invoices', 'sec.invoices', () => '#invoices', () => viewAllowed('invoices')], ['reports', 'sec.finReports', () => '#reports/' + repFirst('finance'), () => !!repFirst('finance')]],
  // 4.11: the IT hub = the technical settings and the Security screen
  it: [['control', 'sec.control', () => '#control', () => viewAllowed('control')], ['security', 'sec.security', () => '#security', () => viewAllowed('security')]],
};
const docsHome = () => { const f = SEC_TABS.documents.find((x) => x[3]()); return f ? f[2]() : '#dashboard'; };
function sectionTabs(group, active) {
  const tabs = SEC_TABS[group].filter((x) => x[3]());
  if (tabs.length < 2) return null;
  return h('nav', { class: 'tabs rp-noprint sectabs', id: 'secTabs-' + group, 'aria-label': t('sec.' + group) }, tabs.map((x) => h('a', { class: 'tab pill', id: 'secTab-' + group + '-' + x[0], href: x[2](), 'aria-selected': String(x[0] === active), 'aria-current': x[0] === active ? 'page' : null }, t(x[1]))));
}
// draw the menu for the signed-in role; view = the screen that is open
const NAV_OF = { manage: 'dashboard', new: 'dashboard', contract: 'progress', expenses: 'finance', people: 'staff', labels: 'documents', service: 'documents', invoices: 'finance', security: 'control' };      // sub-screens light up the menu entry they belong to
let navView = '', navIconsKey = '';
// draw the menu again for the screen that is open (the technical settings are read after the first screen is drawn: a switched-off section disappears then)
const refreshNav = () => { if (session && session.user && navView) paintNav(navView); };
// the look chose other icons for the menu (or they have just been read): draw the menu again
document.addEventListener('dsp-look', () => { if (session && session.user && navView && lookIconsKey() !== navIconsKey) paintNav(navView); });
function paintNav(view) {
  const box = $('#navLinks'); if (!box || !session || !session.user) return;
  view = NAV_OF[view] || view; navView = view; navIconsKey = lookIconsKey();
  box.replaceChildren(...NAV.map((g) => {
    const items = g.items.filter(([r]) => navAllowed(r)); if (!items.length) return null;
    return h('div', { class: 'navgroup', role: 'group', 'aria-label': t(g.head) }, h('span', { class: 'navhead' }, t(g.head)),
      items.map(([r, k, ic]) => h('a', { href: '#' + r, 'data-route': r, title: t(k), 'aria-current': r === view ? 'page' : null, onclick: () => navOpen(false) }, icon(navIcon(r, ic)), h('span', { class: 'navtx' }, t(k)))));
  }));
  paintUser(); paintOpsBadge(); paintAuditPill(); applyRoleUi(); navOpen(false);
  if (!session.profTried) { session.profTried = true; ensureMyProfile(); }
}
function initShell() {
  const b = $('#btnMenu'), sc = $('#navScrim'); if (!b) return;
  b.replaceChildren(icon('menu'), h('span', {}, t('nav.menu')));
  b.onclick = () => navOpen(!$('.shell').classList.contains('navopen'));
  if (sc) sc.onclick = () => navOpen(false);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.shell').classList.contains('navopen')) navOpen(false); });
  // the window changes size (a phone turned, the browser's device mode switched, a window dragged across the menu's break): an open drawer is closed, and a screen that chose its layout
  // when it was drawn (layoutFn, set by that screen) draws itself again. Only a change of WIDTH counts: a phone's address bar sliding away changes the height and must not redraw anything.
  let lastW = innerWidth, rz = 0;
  const relayout = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { lastW = innerWidth; if (typeof layoutFn === 'function') layoutFn(); }); };
  try {
    matchMedia('(max-width:899px)').addEventListener('change', () => { navOpen(false); relayout(); });
    for (const q of ['(max-width:759px)', '(max-width:559px)']) matchMedia(q).addEventListener('change', relayout);
  } catch (_) { /* an old browser without change events on media queries keeps the resize listener below */ }
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth !== lastW) relayout(); }, 250); });
}
