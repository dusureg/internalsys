/**
 * <admin>/js/views/look-editor.js  -  the theme editor of Settings and the documents card (read on demand with js/lazy.js, group "look")
 * lookEditorCard() is one editor used twice: for the client portal's look (public, published with the company profile) and for the admin site's own look (sealed settings).
 * It edits a draft: a theme (16, with the menu and dashboard layout each brings), a main and a secondary colour for the dark and for the light theme, the fonts, the corner shape,
 * the spacing, the icon style and size, and (admin site only) the menu and dashboard layout and the icon of each menu entry. A preview shows both themes. docLookCard() edits the colours and fonts of the printed documents.
 * Loaded by: admin page (on demand, with the skins of assets/js/core/skins.js)
 */
'use strict';

/* =====================================================================
   Preview: one look drawn in a small box with its own variables, in the dark or the light theme (the box has no layout of its own: the theme's menu and dashboard are described in words)
   ===================================================================== */
function lkePreviewCss(look, id, mode) {
  look = normLook(look); const f = lookFonts(look), q = (x) => (x ? '"' + x[0] + '",' : ''), skin = lookSkinsReady() && SKINS[look.skin] ? look.skin : 'classic', own = skinColours(skin, mode);
  const main = look.main[mode] || own[0], sec = look.second[mode] || own[1], tn = lookTones(main, mode, skinSurfaces(skin, mode)), shape = skinShape(Object.assign({}, look, { skin }));
  const v = [skinTokens(skin, mode), shape, '--radius:calc(14px*' + shape.match(/--rk:([\d.]+)/)[1] + ')', '--accent:' + tn.text, '--btn-1:' + tn.btn, '--btn-2:' + tn.btnDark, '--btn-fg:' + tn.fg, '--btn-b:' + tn.edge, '--accent-2:' + lookSecond(sec), '--accent-2-fg:' + lookSecondInk(sec),
    'font-family:' + q(LOOK_FONTS.en[f[0]]) + q(LOOK_FONTS.ar[f[1]]) + LOOK_SYS];
  return '#' + id + '{' + v.join(';') + '}';
}
const lkePreviewBox = (id, mode) => h('div', { class: 'lkprev', id, 'data-theme': mode },
  h('div', { class: 'lkprev-top' }, h('strong', {}, t('lkd.prevTitle')), h('span', { class: 'badge progress' }, t(mode === 'dark' ? 'look.darkTheme' : 'look.lightTheme'))),
  h('p', { class: 'muted small', dir: 'ltr', lang: 'en' }, t('look.sampleEn')), h('p', { class: 'muted small', dir: 'rtl', lang: 'ar' }, t('look.sampleAr')),
  h('div', { class: 'lkprev-ics' }, ['home', 'search', 'box', 'chart', 'tag', 'lock'].map((n) => icon(n))),
  h('div', { class: 'bar' }, h('i', { style: 'width:62%' })),
  h('div', { class: 'actions' }, h('span', { class: 'btn primary' }, t('lkd.prevBtn1')), h('span', { class: 'btn' }, t('lkd.prevBtn2')), h('span', { class: 'lnk', 'aria-hidden': 'true' }, t('lkd.prevLink'))));

/* =====================================================================
   The editor
   o: { pre: id prefix, title, intro, badge, look: the draft look (changed in place), nav: show the menu / dashboard choices, own: { get, set } (admin site: separate look or not), live: (look) => void }
   ===================================================================== */
function lookEditorCard(o) {
  const pre = o.pre, lk = o.look, fontsOk = lookFontsMode() === 'google';
  const fix = () => { lk.main = lk.main || { dark: '', light: '' }; lk.second = lk.second || { dark: '', light: '' }; };
  fix();
  const clean = () => normLook(lk);                                                                      // the draft without wrong values (they stay in the draft, so Save can say so)
  const prevD = lkePreviewBox(pre + 'PrevD', 'dark'), prevL = lkePreviewBox(pre + 'PrevL', 'light'), prevCss = h('style', { id: pre + 'PrevCss' });
  const gallery = h('div', { class: 'skins', role: 'radiogroup', 'aria-label': t('lkd.skin'), id: pre + 'Skins' });
  const ctl = {};                                                                                         // the controls that follow the draft
  const themeColour = (slot, mode) => { const c = skinColours(lk.skin, mode); return c ? c[slot === 'main' ? 0 : 1] : '#2563eb'; };

  const colourRow = (slot, mode) => {
    const id = pre + (slot === 'main' ? 'Main' : 'Second') + (mode === 'dark' ? 'Dark' : 'Light'), name = t('lkd.' + slot) + ' · ' + t(mode === 'dark' ? 'look.darkTheme' : 'look.lightTheme');
    const hex = h('input', { id: id + 'Hex', dir: 'ltr', maxlength: 7, spellcheck: 'false', autocomplete: 'off', 'aria-label': name }), pick = h('input', { type: 'color', id, 'aria-label': name });
    const tone = h('span', { class: 'muted small', id: id + 'Tone' });
    const set = (v) => { lk[slot][mode] = v; hex.value = v; sync(); };
    pick.addEventListener('input', () => set(pick.value.toLowerCase()));
    hex.addEventListener('input', () => { lk[slot][mode] = hex.value.trim().toLowerCase(); sync(); });
    const clear = h('button', { class: 'btn small ghost', type: 'button', id: id + 'Clear', onclick: () => set('') }, t('lkd.useTheme'));
    ctl[id] = () => {
      const own = lk[slot][mode], ok = /^#[0-9a-f]{6}$/.test(own), eff = ok ? own : themeColour(slot, mode);
      if (document.activeElement !== hex) hex.value = own; hex.placeholder = themeColour(slot, mode); pick.value = eff; hex.setAttribute('aria-invalid', String(own !== '' && !ok));
      const sk = lk.skin !== 'classic' && lookSkinsReady() ? lk.skin : '', tn = slot === 'main' ? lookTones(eff, mode, sk ? skinSurfaces(sk, mode) : null) : null, sec = slot === 'second' ? lookSecond(eff) : '';
      const chip = (c) => h('span', { class: 'lkchip', style: 'background:' + c, 'aria-hidden': 'true' }), ink = (c) => t(c === '#000000' ? 'look.black' : 'look.white');
      tone.replaceChildren(chip(eff), t('look.toneFill', { c: eff, ink: ink(tn ? tn.fg : lookSecondInk(eff)) }),
        ...(tn ? [' · ', chip(tn.text), t('look.toneText', { c: tn.text }) + (tn.text !== eff ? ' (' + t('look.adjusted') + ')' : '')] : []));
    };
    return h('div', { class: 'lkrow' }, h('span', { class: 'lkrow-n small' }, name), h('div', { class: 'actions' }, pick, hex, clear), tone);
  };

  const fontOpts = (L) => [['skin', t('lkd.byTheme')]].concat(Object.keys(LOOK_FONTS[L]).map((k) => [k, LOOK_FONTS[L][k] ? LOOK_FONTS[L][k][0] : t('look.system')]));
  const sel = (key, opts, label, id) => { const s = selectEl(opts, lk[key] || '', (v) => { lk[key] = v; sync(); }, pre + id, label); ctl[pre + id] = () => { s.value = lk[key] || ''; }; return s; };
  const byTheme = (list, ns) => [['', t('lkd.byTheme')]].concat(list.map((k) => [k, t('lkd.' + ns + '.' + k)]));

  function sync() {
    prevCss.textContent = lkePreviewCss(lk, pre + 'PrevD', 'dark') + '\n' + lkePreviewCss(lk, pre + 'PrevL', 'light');
    lookLoadFonts(clean(), 'dsLookPrev' + pre);
    [prevD, prevL].forEach((b) => { if (lk.icStyle) b.setAttribute('data-ics', lk.icStyle); else b.removeAttribute('data-ics'); if (lk.icSize) b.setAttribute('data-icz', lk.icSize); else b.removeAttribute('data-icz'); });
    gallery.querySelectorAll('[role=radio]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === lk.skin)));
    Object.keys(ctl).forEach((k) => ctl[k]());
    if (o.live) o.live(clean());
  }
  const pickSkin = (id) => {                                                                              // a theme brings its own fonts, shape, spacing and layout; colours the person chose stay
    Object.assign(lk, { skin: id, fontEn: 'skin', fontAr: 'skin', radius: '', density: '', nav: '', dash: '' }); sync();
  };
  LOOK_SKIN_IDS.forEach((id) => {
    const s = SKINS[id], sw = (m) => h('span', { class: 'skin-sw' }, [s[m][0], s[m][2], s[m][13], s[m][14]].map((c) => h('i', { style: 'background:' + c })));
    gallery.append(h('button', { class: 'skin', type: 'button', role: 'radio', 'aria-checked': 'false', id: pre + 'Skin-' + id, 'data-skin': id, onclick: () => pickSkin(id) },
      h('span', { class: 'skin-pal' }, sw('d'), sw('l')), h('strong', {}, lang === 'ar' ? s.n[1] : s.n[0]), h('span', { class: 'hint' }, t('lkd.sk.' + id))));
  });

  const optI = (list, ns) => [['', t('lkd.iconDefault')]].concat(list.map((k) => [k, t('lkd.' + ns + '.' + k)]));
  const menuIcons = h('div', { class: 'lkicons', id: pre + 'Icons' });
  function drawMenuIcons() {                                                                              // one row per menu entry: the icon on show and a list of icons to take instead
    menuIcons.replaceChildren(...NAV.reduce((a, g) => a.concat(g.items), []).map(([route, key, dflt]) => {
      const cur = (lk.icons || {})[route] || '', pv = h('span', { class: 'lkic-pv' }, icon(ICONS[cur] ? cur : dflt));
      const pick = selectEl([['', t('lkd.iconDefault')]].concat(ICON_PICK.map((n) => [n, t('ico.' + n)])), cur, (v) => { lk.icons = lk.icons || {}; if (v) lk.icons[route] = v; else delete lk.icons[route]; pv.replaceChildren(icon(ICONS[v] ? v : dflt)); sync(); }, pre + 'Ic-' + route, t(key));
      return h('label', { class: 'lkic' }, pv, h('span', { class: 'lkic-n' }, t(key)), pick);
    }));
  }
  lk.icons = lk.icons && typeof lk.icons === 'object' ? lk.icons : {};
  if (o.nav) drawMenuIcons();
  const colourRows = [colourRow('main', 'dark'), colourRow('main', 'light'), colourRow('second', 'dark'), colourRow('second', 'light')];
  const reset = h('button', { class: 'btn small ghost', type: 'button', id: pre + 'Reset', onclick: () => { const keep = { icStyle: lk.icStyle, icSize: lk.icSize, icons: lk.icons }; Object.keys(lk).forEach((k) => { delete lk[k]; }); Object.assign(lk, LOOK_DEFAULT(), keep); sync(); } }, t('lkd.reset'));
  const wrapOwn = o.own ? h('label', { class: 'check' }, h('input', { type: 'checkbox', id: pre + 'Own', checked: !!o.own.get(), onchange: (e) => { o.own.set(e.target.checked); body.disabled = !e.target.checked; sync(); } }), h('span', {}, t('lkd.own'))) : null;
  const body = h('fieldset', { class: 'lkbody stack-sm', id: pre + 'Body', disabled: o.own ? !o.own.get() : false },
    h('strong', {}, t('lkd.skin')), h('p', { class: 'hint' }, t('lkd.skinHint')), gallery,
    h('strong', {}, t('lkd.colours')), h('p', { class: 'hint' }, t('lkd.coloursHint')), h('div', { class: 'grid2' }, colourRows),
    h('strong', {}, t('lkd.fonts')), fontsOk ? null : h('p', { class: 'msg info', id: pre + 'NoGoogle' }, t('look.noGoogle')),
    h('div', { class: 'grid2' }, fld('look.fontEn', sel('fontEn', fontOpts('en'), t('look.fontEn'), 'FontEn')), fld('look.fontAr', sel('fontAr', fontOpts('ar'), t('look.fontAr'), 'FontAr'))),
    h('strong', {}, t('lkd.shape')),
    h('div', { class: 'grid2' }, fld('lkd.radius', sel('radius', byTheme(LOOK_OPT.radius, 'radius'), t('lkd.radius'), 'Radius')), fld('lkd.density', sel('density', byTheme(LOOK_OPT.density, 'density'), t('lkd.density'), 'Density'))),
    o.nav ? h('div', { class: 'grid2' }, fld('lkd.nav', sel('nav', byTheme(LOOK_OPT.nav, 'nav'), t('lkd.nav'), 'Nav')), fld('lkd.dash', sel('dash', byTheme(LOOK_OPT.dash, 'dash'), t('lkd.dash'), 'Dash'))) : h('p', { class: 'hint' }, t('lkd.adminOnly')),
    h('strong', {}, t('lkd.icons')), h('p', { class: 'hint' }, o.nav ? t('lkd.iconsHint') : t('lkd.iconsClientHint')),
    h('div', { class: 'grid2' }, fld('lkd.icStyle', sel('icStyle', optI(LOOK_OPT.icStyle, 'icStyle'), t('lkd.icStyle'), 'IcStyle')), fld('lkd.icSize', sel('icSize', optI(LOOK_OPT.icSize, 'icSize'), t('lkd.icSize'), 'IcSize'))),
    o.nav ? h('strong', { class: 'small' }, t('lkd.menuIcons')) : null, o.nav ? menuIcons : null,
    h('div', { class: 'actions' }, reset, h('button', { class: 'btn small ghost', type: 'button', id: pre + 'IcReset', onclick: () => { lk.icStyle = ''; lk.icSize = ''; lk.icons = {}; drawMenuIcons(); sync(); } }, t('lkd.iconsReset'))));
  const card = h('div', { class: 'card stack-sm', id: o.pre + 'Card' }, h('div', { class: 'card-head' }, h('h2', {}, o.title), o.badge),
    h('p', { class: 'notice' }, o.intro), wrapOwn, body, h('strong', {}, t('lkd.preview')), h('div', { class: 'lkprevs', id: pre + 'Prevs' }, prevD, prevL), prevCss);
  sync();
  return card;
}

/* =====================================================================
   Documents: reports, contracts, labels, receipts and the Excel header
   ===================================================================== */
function docLookCard(d) {
  const dl = d.docLook = Object.assign(normDocLook(null), d.docLook || {});
  const fontOpts = (L) => [['follow', t('lkd.follow')]].concat(Object.keys(LOOK_FONTS[L]).map((k) => [k, LOOK_FONTS[L][k] ? LOOK_FONTS[L][k][0] : t('look.system')])).concat(L === 'en' ? [['serif', t('lkd.serif')]] : []);
  const prev = h('div', { class: 'paper doclook-prev', id: 'docPrev' }), css = h('style', { id: 'docPrevCss' });
  const show = () => {
    const c = normDocLook(dl); css.textContent = docLookCss(c).replace(/^\.paper\{/, '#docPrev{'); lookLoadFonts({ fontEn: LOOK_FONTS.en[c.fontEn] ? c.fontEn : 'plex', fontAr: LOOK_FONTS.ar[c.fontAr] ? c.fontAr : 'plex' }, 'dsLookPrevDoc');
    prev.replaceChildren(h('div', { class: 'rp-head' }, h('strong', { style: 'color:var(--navy);font-size:18px' }, t('lkd.docSampleTitle'))),
      h('table', { class: 'rp-tbl' }, h('thead', {}, h('tr', {}, h('th', {}, t('lkd.docCol1')), h('th', {}, t('lkd.docCol2')))), h('tbody', {}, h('tr', {}, h('td', {}, t('lkd.docRow')), h('td', {}, '1,250.00')), h('tr', { class: 'total' }, h('td', {}, t('lkd.docTotal')), h('td', {}, '1,250.00')))),
      h('p', { dir: 'ltr', lang: 'en', class: 'small' }, t('look.sampleEn')), h('p', { dir: 'rtl', lang: 'ar', class: 'small' }, t('look.sampleAr')),
      h('div', { style: 'height:6px;border-radius:3px;background:var(--orange)' }));
    ['Main', 'Second'].forEach((k) => { const hx = document.getElementById('doc' + k + 'Hex'); if (hx) hx.setAttribute('aria-invalid', String(dl[k.toLowerCase()] !== '' && !/^#[0-9a-f]{6}$/.test(dl[k.toLowerCase()]))); });
  };
  const colour = (key, name, id, fallback) => {
    const hex = h('input', { id: id + 'Hex', dir: 'ltr', maxlength: 7, spellcheck: 'false', autocomplete: 'off', placeholder: fallback, value: dl[key], 'aria-label': name }), pick = h('input', { type: 'color', id, value: /^#[0-9a-f]{6}$/.test(dl[key]) ? dl[key] : fallback, 'aria-label': name });
    pick.addEventListener('input', () => { dl[key] = pick.value.toLowerCase(); hex.value = dl[key]; show(); });
    hex.addEventListener('input', () => { dl[key] = hex.value.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(dl[key])) pick.value = dl[key]; show(); });
    return h('div', { class: 'lkrow' }, h('span', { class: 'lkrow-n small' }, name), h('div', { class: 'actions' }, pick, hex, h('button', { class: 'btn small ghost', type: 'button', id: id + 'Clear', onclick: () => { dl[key] = ''; hex.value = ''; pick.value = fallback; show(); } }, t('lkd.docClear'))));
  };
  const paperSel = selectEl(Object.keys(PAPERS).map((p) => [p, t('look.paper.' + p)]), normPaper(d.paper), (v) => { d.paper = v; }, 'setPaper', t('look.paperLabel'));
  const card = h('div', { class: 'card stack-sm', id: 'docLookCard' }, h('div', { class: 'card-head' }, h('h2', {}, t('lkd.docTitle')), h('span', { class: 'badge enc' }, t('ct.private'))),
    h('p', { class: 'notice' }, t('lkd.docIntro')),
    h('div', { class: 'grid2' }, colour('main', t('lkd.docMain'), 'docMain', '#1c5cab'), colour('second', t('lkd.docSecond'), 'docSecond', '#eb6834')),
    h('p', { class: 'hint' }, t('lkd.docColoursHint')),
    h('div', { class: 'grid2' }, fld('lkd.docFontEn', selectEl(fontOpts('en'), dl.fontEn, (v) => { dl.fontEn = v; show(); }, 'docFontEn', t('lkd.docFontEn'))), fld('lkd.docFontAr', selectEl(fontOpts('ar'), dl.fontAr, (v) => { dl.fontAr = v; show(); }, 'docFontAr', t('lkd.docFontAr')))),
    h('strong', {}, t('lkd.preview')), prev, css, h('hr', { class: 'sep' }), fld('look.paperLabel', paperSel, 'look.paperHint'));
  show();
  return card;
}
// The loading screen card (Settings > Client portal and > This system): the logo screen, the spinner and the grey placeholders, each one set or cancelled. fx is the draft object; it is written as you tick.
function loadFxCard(o) {
  const pre = o.pre, fx = o.fx, rows = [['splash', 'Splash'], ['spinner', 'Spinner'], ['skeleton', 'Skel']];
  const box = (k, id) => h('label', { class: 'check' }, h('input', { type: 'checkbox', id: pre + id, checked: !!fx[k], onchange: (e) => { fx[k] = e.target.checked; } }),
    h('span', {}, h('strong', {}, t('ldx.' + k)), h('span', { class: 'hint' }, ' ' + t('ldx.' + k + 'Hint'))));
  return h('section', { class: 'card', id: pre + 'Card' }, h('div', { class: 'card-head' }, h('h2', {}, o.title), o.badge),
    h('p', { class: 'notice' }, o.intro), h('div', { class: 'stack' }, rows.map((r) => box(r[0], r[1]))),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', id: pre + 'Show', onclick: () => loadFxPreview() }, t('ldx.show')),
      h('button', { class: 'btn', type: 'button', id: pre + 'All', onclick: () => { Object.assign(fx, LOADFX_DEFAULT()); rows.forEach((r) => { $('#' + pre + r[1]).checked = true; }); } }, t('ldx.all'))));
}
// a colour typed into the draft that is not a #rrggbb colour: the text of the message, or ''
function lookDraftError(lk, dl) {
  const bad = (v) => v !== '' && v !== undefined && !/^#[0-9a-f]{6}$/.test(String(v).trim().toLowerCase());
  if (lk) for (const s of ['main', 'second']) for (const m of ['dark', 'light']) if (bad(lk[s] && lk[s][m])) return t('look.badAccent');
  if (dl && (bad(dl.main) || bad(dl.second))) return t('look.badAccent');
  return '';
}
