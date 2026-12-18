/**
 * <admin>/js/views/config.js  -  Configuration screen
 * Connection (owner, repository, token), admin password change, connection code for other devices, wipe.
 * Loaded by: admin page (on demand)
 */
'use strict';

/* =====================================================================
   Configuration (connection + admin password)
   ===================================================================== */
const CONN_PREFIX = 'DSPCONN1.';
function connCode() { const c = loadCfg(); return CONN_PREFIX + textToB64(JSON.stringify({ v: 1, user: c.user, repo: c.repo, salt: c.salt, iv: c.iv, ct: c.ct })); }
function importConn(code) {
  const raw = String(code || '').trim(); let o = null;
  try { if (raw.startsWith(CONN_PREFIX)) o = JSON.parse(b64ToText(raw.slice(CONN_PREFIX.length))); } catch (_) { o = null; }
  const b64 = /^[A-Za-z0-9+/]+={0,2}$/;
  if (!o || !/^[A-Za-z0-9-]{1,39}$/.test(o.user) || !/^[A-Za-z0-9._-]{1,100}$/.test(o.repo) || !b64.test(o.salt || '') || !b64.test(o.iv || '') || !b64.test(o.ct || '') || o.ct.length > 4000) throw new Error(t('cfg.connBad'));
  try { localStorage.setItem(LS_CFG, JSON.stringify({ user: o.user, repo: o.repo, salt: o.salt, iv: o.iv, ct: o.ct })); } catch (_) { throw new Error(t('cfg.storage')); }
}
function importCard() {
  const box = h('textarea', { id: 'connIn', rows: 3, dir: 'ltr', spellcheck: 'false', placeholder: 'DSPCONN1.…' }), m = msgBox();
  return h('div', { class: 'card stack-sm' }, h('h2', {}, t('cfg.connImportTitle')), h('p', { class: 'hint' }, t('cfg.connImportHint')), box,
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', id: 'btnConnImport', onclick: () => { try { importConn(box.value); if (location.hash === '#dashboard') route(); else location.hash = '#dashboard'; } catch (e) { setMsg(m, 'bad', e.message); } } }, t('cfg.connImport'))), m);
}
function thisPageCard() {
  const url = location.origin + location.pathname;
  return h('div', { class: 'card stack-sm' }, h('h2', {}, t('cfg.thisPage')), h('p', { class: 'hint' }, t('cfg.thisPageHint')), h('code', { class: 'link', id: 'thisPageUrl' }, url), h('div', { class: 'actions' }, copyBtn(() => url, 'small')));
}
function connCard() {
  const out = h('textarea', { id: 'connOut', rows: 3, readonly: true, dir: 'ltr', hidden: true });
  const cp = copyBtn(() => out.value, 'small'); cp.hidden = true;
  const make = h('button', { class: 'btn', type: 'button', id: 'btnConnMake', onclick: () => { out.value = connCode(); out.hidden = false; cp.hidden = false; } }, t('cfg.connMake'));
  return h('div', { class: 'card stack-sm' }, h('h2', {}, t('cfg.conn')), h('p', { class: 'hint' }, t('cfg.connHint')), h('div', { class: 'actions' }, make, cp), out);
}

// The repository as people write it: owner/name, a GitHub address (also with .git or a page of the repository) or an SSH address.
function parseRepoText(s) {
  const x = String(s || '').trim().replace(/^git@github\.com:/i, '').replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\.git(?=\/|$)/i, '');
  const m = /^([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})(?:\/.*)?$/.exec(x);
  return m ? { user: m[1], repo: m[2] } : null;
}
// A token as it is pasted: without spaces, line breaks, quotes or a leading "Bearer".
const cleanPat = (s) => String(s || '').replace(/^\s*(?:bearer|token)\s+/i, '').replace(/[\s"'`‘’“”​-‍﻿]/g, '');
const PAT_LOOK = /^(?:github_pat_|gh[pousr]_)[A-Za-z0-9_]{10,}$/;
// What the token can see: the repository, whether the account may write, and whether the private vault is already there (vault: null = none, else its text).
async function probeRepo(user, repo, pat) {
  const base = repoBase(user, repo), r = await gh(base, { pat });
  let vault = null;
  try { const v = await gh(base + '/contents/data/private/vault.json', { pat }); vault = v && !Array.isArray(v) && v.encoding === 'base64' ? b64ToText(v.content) : ''; } catch (e) { if (e.status !== 404) throw e; }
  return { name: r.full_name, isPrivate: !!r.private, noPush: !!(r.permissions && r.permissions.push === false), vault };
}

function renderConfig() {
  const cfg = loadCfg(), first = !cfg, saveLabel = t(first ? 'cfg.connect' : 'cfg.save');
  const f = {
    user: h('input', { id: 'cfgUser', required: true, maxlength: first ? 200 : 39, spellcheck: 'false', autocapitalize: 'off', placeholder: 'octocat', dir: 'ltr', readonly: !!cfg }),
    repo: h('input', { id: 'cfgRepo', required: true, maxlength: first ? 200 : 100, spellcheck: 'false', autocapitalize: 'off', placeholder: 'my-portal', dir: 'ltr', readonly: !!cfg }),
    exp: h('input', { id: 'cfgExp', type: 'date', dir: 'ltr' }),
    pat: h('input', { id: 'cfgPat', type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', placeholder: cfg ? t('cfg.keepBlank') : 'github_pat_…', dir: 'ltr' }),
    pw: h('input', { id: 'cfgPw', type: 'password', autocomplete: 'new-password', minlength: MIN_ADMIN_PW, placeholder: cfg ? t('cfg.keepBlank') : '' }),
    pw2: h('input', { id: 'cfgPw2', type: 'password', autocomplete: 'new-password', minlength: MIN_ADMIN_PW }),
  };
  if (cfg) { f.user.value = cfg.user; f.repo.value = cfg.repo; } else { const g = parseRepoText(guessRepo()); if (g) { f.user.value = g.user; f.repo.value = g.repo; } }       // first time: the repository this page was opened from
  const expWas = (cfg && session && session.settings && session.settings.tokenExpires) || ''; f.exp.value = expWas;       // the date the administrator typed for the token (optional)
  const msg = msgBox();
  const btnSave = h('button', { class: 'btn primary', type: 'submit', id: 'btnSaveCfg' }, saveLabel);
  const btnTest = h('button', { class: 'btn', type: 'button', id: 'btnTest', onclick: onTest }, t('cfg.test'));
  const btnWipe = h('button', { class: 'btn danger', type: 'button', id: 'btnWipe', onclick: wipeConfig, hidden: !cfg }, t('cfg.reset'));
  const rowPw2 = fld('cfg.pw2', f.pw2), hintPw = h('p', { class: 'hint', id: 'cfgPwHint' }, t('cfg.pwHint', { n: MIN_ADMIN_PW }));
  const btnShow = h('button', { class: 'btn ghost small', type: 'button', id: 'btnShowPat', 'aria-pressed': 'false', onclick: () => { const on = f.pat.type === 'password'; f.pat.type = on ? 'text' : 'password'; btnShow.setAttribute('aria-pressed', String(on)); btnShow.textContent = t(on ? 'cfg.hidePat' : 'cfg.showPat'); } }, t('cfg.showPat'));
  // a repository that already has its vault asks for its admin password once; a new one asks for a new password twice
  const vaultMode = (v) => { if (!first) return; rowPw2.hidden = !!v; hintPw.textContent = v ? t('cfg.pwExisting') : t('cfg.pwHint', { n: MIN_ADMIN_PW }); f.pw.autocomplete = v ? 'current-password' : 'new-password'; if (v) f.pw2.value = ''; };
  // owner/name or a GitHub address pasted into either box fills both
  const splitRepo = (box) => { const p = parseRepoText(box.value); if (p && /[/:]/.test(box.value)) { f.user.value = p.user; f.repo.value = p.repo; } };
  if (first) { f.user.addEventListener('change', () => splitRepo(f.user)); f.repo.addEventListener('change', () => splitRepo(f.repo)); }
  const readConn = () => { if (first) { splitRepo(f.user); splitRepo(f.repo); } return { user: f.user.value.trim(), repo: f.repo.value.trim() }; };
  // what to do next after a failure: the token (rejected, no access) or the way it was copied
  const helpLines = (e) => [].concat(e && (e.status === 401 || e.status === 403 || e.status === 404) ? [t('cfg.tokenHelp')] : [], first && f.pat.value.trim() && !PAT_LOOK.test(cleanPat(f.pat.value)) ? [t('cfg.patLooks')] : []);

  async function onTest() {
    const { user, repo } = readConn(), pat = cleanPat(f.pat.value) || (session && session.pat);
    if (!user || !repo || !pat) return setMsg(msg, 'bad', t('cfg.fillFirst'));
    setMsg(msg, '', t('cfg.testing'));
    try {
      const p = await probeRepo(user, repo, pat);
      const lines = [t('cfg.connected', { repo: p.name })]; let kind = 'ok';
      if (p.isPrivate) { kind = 'warn'; lines.push(t('cfg.private')); }
      if (p.noPush) { kind = 'bad'; lines.push(t('cfg.noPush')); }
      lines.push(t(p.vault !== null ? 'cfg.vaultFound' : 'cfg.vaultNew')); vaultMode(p.vault !== null);
      lines.push(t('cfg.writeNote'));
      setMsg(msg, kind, ...lines);
    } catch (e) { setMsg(msg, 'bad', e.message, ...helpLines(e)); }
  }

  // First sign-in on this device: the token, the repository and the password are checked before anything is saved here.
  async function firstCheck(user, repo, pat, pw, pw2) {
    let p;
    try { p = await probeRepo(user, repo, pat); } catch (e) { return { lines: [e.message].concat(helpLines(e)) }; }
    vaultMode(p.vault !== null);
    if (p.noPush) return { lines: [t('cfg.noPush'), t('cfg.noPushHow')] };
    if (p.vault === null) {
      if (pw.length < MIN_ADMIN_PW) return { lines: [t('cfg.pwShort', { n: MIN_ADMIN_PW })] };
      if (pw !== pw2) return { lines: [t('cfg.pwMismatch')] };
    } else if (p.vault) {
      let ok = true; try { await unwrapMaster(pw, JSON.parse(p.vault)); } catch (_) { ok = false; }
      if (!ok) { await secWrong('admin', '', true); return { lines: [t('cfg.wrongVaultPw', { repo: p.name })] }; }       // noted for the Security report; the holder of the token is never made to wait
    }
    return { ok: true, existing: p.vault !== null };
  }

  async function onSave(e) {
    e.preventDefault();
    const { user, repo } = readConn(), pat = cleanPat(f.pat.value), pw = f.pw.value, pw2 = f.pw2.value;
    if (!/^[A-Za-z0-9-]{1,39}$/.test(user)) return setMsg(msg, 'bad', t('cfg.badUser'));
    if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo)) return setMsg(msg, 'bad', t('cfg.badRepo'));
    const exp = f.exp.value.trim();
    if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) return setMsg(msg, 'bad', t('cfg.badExp'));
    if (cfg && pat && expWas && exp === expWas) return setMsg(msg, 'bad', t('cfg.expOld'));      // a new token with the old token's date would remind at the wrong time
    if (first && !pat) return setMsg(msg, 'bad', t('cfg.needPat'), t('cfg.tokenHelp'));
    if (first && !pw) return setMsg(msg, 'bad', t('cfg.needPw'));
    if (!first && pw && pw.length < MIN_ADMIN_PW) return setMsg(msg, 'bad', t('cfg.pwShort', { n: MIN_ADMIN_PW }));
    if (!first && pw && pw !== pw2) return setMsg(msg, 'bad', t('cfg.pwMismatch'));
    btnSave.disabled = true; btnSave.textContent = t('cfg.saving'); setMsg(msg, '', t('cfg.checking'));
    let known = false;                                       // the repository already holds a vault: a new token for an existing system
    if (first) {
      const c = await firstCheck(user, repo, pat, pw, pw2);
      known = !!c.existing;
      if (!c.ok) { setMsg(msg, 'bad', ...c.lines); btnSave.disabled = false; btnSave.textContent = saveLabel; return; }
    }
    const prevRaw = ls.get(LS_CFG), prevSession = session, prevMasterP = masterP;
    try {
      const patPlain = pat || (session && session.pat);
      let salt, key;
      if (pw || !cfg) { salt = rand(16); key = await deriveVaultKey(pw, salt); } else { salt = b64ToBytes(cfg.salt); key = session.key; }
      const sealed = await vaultSeal(key, patPlain);
      try { localStorage.setItem(LS_CFG, JSON.stringify({ user, repo, salt: bytesToB64(salt), iv: sealed.iv, ct: sealed.ct })); } catch (_) { throw new Error(t('cfg.storage')); }
      // Work with the NEW token but the OLD password until the vault is open: the vault in the repo is still wrapped with the old one.
      session = { key: cfg ? prevSession.key : key, pat: patPlain, pw: cfg ? prevSession.pw : pw, master: (prevSession && prevSession.master) || null, settings: (prevSession && prevSession.settings) || null, user: ownerUser(), teamSha: null };
      masterP = null;
      const master = await needMaster();                       // creates or opens data/private/vault.json: first real write to the repository
      if (cfg && pw) await putFile('data/private/vault.json', JSON.stringify(await wrapMaster(pw, master.raw)), 'Update vault');
      await loadSettings(); session.settings.tokenExpires = exp; await saveSettings();             // proves the token can write (and keeps the date the bell reminds about)
      await publishBrand();                                    // public company profile for the client site
      session.key = key; session.pw = null;
      audit({ area: 'config', act: cfg ? 'update' : 'create', ref: 'connection', title: user + '/' + repo, ch: [].concat(pat ? [['token', '•••', '•••']] : [], pw ? [['password', '•••', '•••']] : []) });
      let note = '';
      if (pat && (cfg || known)) { try { const r = await reissueAccess(); if (r.failed) note = t('cfg.reissuePartial', { n: nf(r.failed) }); } catch (_) { note = t('cfg.reissueFail'); } }       // team members keep working with the new token
      if (first) secFlush('admin'); armIdle(); toast(note || (first ? t('cfg.savedFirst', { repo: user + '/' + repo }) : t('cfg.saved')), note ? 'bad' : 'ok');
      if (location.hash === '#dashboard') route(); else location.hash = '#dashboard';
    } catch (err) {
      if (prevRaw === null) { try { localStorage.removeItem(LS_CFG); } catch (_) { /* ignore */ } } else ls.set(LS_CFG, prevRaw);
      session = prevSession; masterP = prevMasterP;
      setMsg(msg, 'bad', t('cfg.failed'), err.message);
    } finally { btnSave.disabled = false; btnSave.textContent = saveLabel; }
  }

  mount(h('section', { class: 'stack' },
    h('div', { class: 'page-head' }, h('h1', {}, t('nav.config')), encBadge()),
    h('form', { class: 'card', autocomplete: 'off', novalidate: true, onsubmit: onSave },
      h('p', { class: 'notice' }, cfg ? t('cfg.noticeEdit') : t('cfg.noticeNew')),
      h('div', { class: 'grid2' }, fld('cfg.user', f.user), fld('cfg.repo', f.repo)),
      cfg ? h('p', { class: 'hint' }, t('cfg.repoLocked')) : null,
      fld('cfg.pat', f.pat, 'cfg.patHint'),
      fld('cfg.exp', f.exp, 'cfg.expHint'),
      first ? h('div', { class: 'actions' }, btnShow) : null,
      h('div', { class: 'grid2' }, fld('cfg.pw', f.pw), rowPw2),
      hintPw,
      h('p', { class: 'hint' }, t('cfg.publicHint')),
      h('div', { class: 'actions' }, btnSave, btnTest, btnWipe), msg,
      first ? h('a', { class: 'small', href: '#signin', id: 'lnkMember' }, t('cfg.iAmMember')) : null),
    ...(cfg ? [thisPageCard(), connCard()] : [importCard()])));
  if (first) setTimeout(() => (f.user.value ? f.pat : f.user).focus(), 0);
}
