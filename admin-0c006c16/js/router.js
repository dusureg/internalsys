/**
 * <admin>/js/router.js  -  admin routing
 * Hash routes: #dashboard, #progress[/<id>/<n>], #logistics | #suppliers | #inventory [/<id> | /new], #finance, #collections, #contracting, #documents (opens its first tab), #service[/<id>|/new], #versions, #security, #labels[/<kind>], #labels/<id>/<n>, #reports[/<type>[/<id>]], #audit[/<ref>], #team, #account, #doctor,
 * #settings, #config, #new, #manage/<id>, #contract/<id>/<n>, #signin, #join/<owner>/<repo>. Guards unsaved changes and the rights of the signed-in role.
 * Loaded by: admin page
 */
'use strict';

/* =====================================================================
   Routing (admin site)
   ===================================================================== */
// The editor, the progress screen and the contract screen all work on the same open record `ed`: moving between them keeps unsaved changes.
const editorHash = () => (ed ? (ed.isNew ? '#new' : ed.hash || '#manage/' + ed.id) : '');
const inEditor = (hash) => !!ed && (ed.isNew ? hash === '#new' : ['#manage/', '#progress/', '#contract/'].some((x) => hash === x + ed.id || hash.startsWith(x + ed.id + '/')));

const opsView = (hash) => { const m = /^#(logistics|suppliers|inventory)(?:\/([\w-]+))?$/.exec(hash) || /^#(expenses|people)\/([\w-]+)$/.exec(hash); return m ? { view: m[1], sub: m[2] || '' } : null; };

let layoutFn = null;                                                       // a screen whose drawing depends on the window width sets this; shell.js calls it when the window changes class (phone <-> desktop)
async function route(opts = {}) {
  const token = ++routeToken, hash = location.hash; layoutFn = null;
  if (ed && ed.dirty && !opts.keep && !inEditor(hash)) {
    if (!confirm(t('ed.discardConfirm'))) { location.replace(editorHash()); return; }
    ed = null;
  }
  if (ed && !ed.dirty && !inEditor(hash)) ed = null;
  if (opsEd && hash !== opsEd.hash) {                      // leaving a supplier / material / shipment form
    if (opsEd.dirty && !opts.keep && !confirm(t('ed.discardConfirm'))) { location.replace(opsEd.hash); return; }
    opsEd = null;
  }
  syncTools(); applyStatic(); paintOpsBadge();
  document.title = brandName() + ' — ' + t('app.adminTag');
  const cfg = loadCfg();
  if (hash === '#doctor') { setNav(!!session); if (session) paintNav('doctor'); return renderDoctor(token); }     // the check that explains a failed start works without signing in
  if (!cfg) { // first run: nothing to protect yet, go straight to setup (a team member's device has no setup: they sign in)
    setNav(false);
    if (hash === '#config') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('config').then(() => (token === routeToken ? renderConfig() : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }                                                                        // the administrator's first sign-in (GitHub token) always opens, also on a device where a member signed in before
    if (hash === '#signin' || /^#join\//.test(hash) || ls.get(LS_TEAM)) return renderLocked();                         // a device that already signed a member in opens the sign-in page
    location.replace('#config'); return;
  }
  if (!session) { setNav(false); return renderLocked(); }

  setNav(true); armIdle(); attBegin();
  const ov = opsView(hash);
  const m = hash.match(/^#manage\/([\w-]+)$/), mp = hash.match(/^#progress\/([\w-]+)(?:\/(\d+))?$/), mc = hash.match(/^#contract\/([\w-]+)(?:\/(\d+))?$/), ml = hash.match(/^#labels\/([\w-]+)(?:\/(\d+))?$/);
  const view = hash === '#config' ? 'config' : /^#settings(\/[a-z]+)?$/.test(hash) ? 'settings' : hash === '#team' ? 'team' : /^#staff(\/|$)/.test(hash) ? 'staff' : hash === '#control' ? 'control' : hash === '#security' ? 'security' : hash === '#account' ? 'account' : hash === '#versions' ? 'versions' : /^#import(\/|$)/.test(hash) ? 'import' : /^#finance$/.test(hash) ? 'finance' : hash === '#collections' ? 'collections' : hash === '#contracting' ? 'contracting' : /^#labels(\/|$)/.test(hash) ? 'labels' : /^#service(\/|$)/.test(hash) ? 'service' : /^#invoices(\/|$)/.test(hash) ? 'invoices' : hash === '#documents' ? 'documents' : /^#audit(\/|$)/.test(hash) ? 'audit'
    : /^#reports(\/|$)/.test(hash) ? 'reports' : /^#progress(\/|$)/.test(hash) ? 'progress' : /^#contract\//.test(hash) ? 'contract' : ov ? ov.view : hash === '#new' ? 'new' : m ? 'manage' : 'dashboard';
  paintNav(view === 'reports' ? reportsNav(hash) : view);
  if (session.must && view !== 'account') { location.replace('#account'); return; }                          // a new member chooses their own password first
  if (!viewAllowed(view)) return mount(notice(t('perm.denied'), t('perm.deniedSub'), 'bad', { actions: [h('a', { class: 'btn', href: '#dashboard' }, t('nav.dashboard'))] }));
  if (view === 'config') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('config').then(() => (token === routeToken ? renderConfig() : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'team') return renderTeam(token);
  if (view === 'staff') return renderStaff(token, hash.split('/').slice(1).join('/'));
  if (view === 'control') return renderControl(token);
  if (view === 'account') return renderAccount();
  if (view === 'versions') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('versions').then(() => (token === routeToken ? renderVersions(token) : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'security') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('security').then(() => (token === routeToken ? renderSecurity(token) : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'import') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('import').then(() => (token === routeToken ? renderImport(token, hash.split('/')[1] || '') : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'documents') { location.replace(docsHome()); return; }                     // the Documents entry of the menu opens its first tab
  if (view === 'service') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('service').then(() => (token === routeToken ? renderService(token, hash.split('/')[1] || '') : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'invoices') { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('costfeed').then(() => lazyLoad('invoices')).then(() => (token === routeToken ? renderInvoices(token, hash.split('/')[1] || '') : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
  if (view === 'finance') return renderFinance(token);
  if (view === 'collections') return renderCollections(token);
  if (view === 'contracting') return renderContracting(token);
  if (view === 'labels') {                                       // #labels, #labels/<kind>: the Labels screen (read on demand); #labels/<client id>/<n>: the labels of one project
    const mk = /^#labels(?:\/(project|part|inventory|shipment|receipt))?$/.exec(hash);
    if (mk) { mount(notice(t('ops.loading'), t('ops.loadingSub'), 'info', { spinner: true, skel: 'table' })); return lazyLoad('costfeed').then(() => lazyLoad('labels')).then(() => (token === routeToken ? renderLabelHub(token, mk[1] || '') : null)).catch((e) => { if (token === routeToken) mount(notice(t('err.load'), e.message, 'bad', { actions: [h('button', { class: 'btn', type: 'button', onclick: () => route() }, t('act.retry'))] })); }); }
    return ml ? renderLabels(token, ml[1], ml[2]) : (location.hash = '#dashboard');
  }
  if (view === 'audit') return renderAudit(token, (() => { try { return decodeURIComponent(hash.split('/')[1] || ''); } catch (_) { return ''; } })());
  if (view === 'settings') return renderSettings(token, !!opts.keep);
  if (view === 'reports') return renderReports(token, !!opts.keep, hash.split('/').slice(1));
  if (ov && view === 'suppliers') return renderSuppliers(token, ov.sub);
  if (ov && view === 'inventory') return renderInventory(token, ov.sub);
  if (ov && view === 'logistics') return renderLogistics(token, ov.sub);
  if (ov && view === 'expenses') return renderExpense(token, ov.sub);
  if (ov && view === 'people') return renderPerson(token, ov.sub);
  if (view === 'progress') return renderProgress(token, !!opts.keep, mp && mp[1], mp && mp[2]);
  if (view === 'contract') return mc ? renderContract(token, mc[1], mc[2]) : (location.hash = '#dashboard');
  if (hash === '#new') return openNew(token);
  if (m) return openEditor(m[1], token);
  return renderDashboard(token, !!opts.keep);
}
