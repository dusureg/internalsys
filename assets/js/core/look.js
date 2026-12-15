/**
 * assets/js/core/look.js  -  the look of the portal (published in data/public/brand.json for the client site; the admin site can have its own, kept in the sealed settings)
 * normLook() is the whitelist: a theme (skin) from a fixed list, a font from a short list, a main and a secondary colour for the dark and for the light theme, the shape of the
 * corners, the density, the menu and dashboard layout and the icon style. applyLook() writes the CSS variables and the html attributes the stylesheets key on, loads the Google
 * fonts when the site uses them, and keeps the result on this device so the next visit paints in the right look from the first frame (guard.js puts it back before the first paint).
 * The colours a person picks are used as they are for fills (buttons, tabs) with black or white text chosen on top; only the colour of text and links is adjusted per theme so it keeps a readable contrast (4.5 : 1) on the surfaces of the chosen skin.
 * The skins themselves (skins.js, skins.css) are read on demand, only when something other than the Classic look is in use.
 * Loaded by: both pages (before brand.js)
 */
'use strict';

/* =====================================================================
   Look: theme, fonts, colours, shape
   ===================================================================== */
// key -> [family name, Google Fonts name]. 'plex' is the design's own font; 'system' uses the device's own font; 'skin' (the default) takes the font the chosen theme brings.
const LOOK_FONTS = {
  en: { plex: ['IBM Plex Sans', 'IBM+Plex+Sans'], inter: ['Inter', 'Inter'], roboto: ['Roboto', 'Roboto'], opensans: ['Open Sans', 'Open+Sans'], lato: ['Lato', 'Lato'], poppins: ['Poppins', 'Poppins'],
    dmsans: ['DM Sans', 'DM+Sans'], manrope: ['Manrope', 'Manrope'], nunito: ['Nunito', 'Nunito'], barlow: ['Barlow', 'Barlow'], space: ['Space Grotesk', 'Space+Grotesk'], worksans: ['Work Sans', 'Work+Sans'], jetbrains: ['JetBrains Mono', 'JetBrains+Mono'], system: null },
  ar: { plex: ['IBM Plex Sans Arabic', 'IBM+Plex+Sans+Arabic'], cairo: ['Cairo', 'Cairo'], tajawal: ['Tajawal', 'Tajawal'], almarai: ['Almarai', 'Almarai'], kufi: ['Noto Kufi Arabic', 'Noto+Kufi+Arabic'], naskh: ['Noto Naskh Arabic', 'Noto+Naskh+Arabic'], amiri: ['Amiri', 'Amiri'], system: null },
};
const LOOK_SYS = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic","Noto Naskh Arabic",Tahoma,sans-serif';
const LOOK_SKIN_IDS = ['classic', 'corporate', 'minimal', 'material', 'glass', 'neumorph', 'darkent', 'scandi', 'industrial', 'swiss', 'bento', 'datadense', 'neobrutal', 'fluent', 'apple', 'command'];
const LOOK_OPT = { radius: ['sharp', 'soft', 'round'], density: ['compact', 'cozy', 'roomy'], nav: ['side', 'rail', 'top'], dash: ['cards', 'bento', 'dense', 'list'], icStyle: ['line', 'bold', 'soft'], icSize: ['sm', 'md', 'lg'] };
const LOOK_DEFAULT = () => ({ skin: 'classic', fontEn: 'skin', fontAr: 'skin', main: { dark: '', light: '' }, second: { dark: '', light: '' }, radius: '', density: '', nav: '', dash: '', icStyle: '', icSize: '', icons: {} });
const lookHex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : '');
function normLook(j) {
  const d = LOOK_DEFAULT(); j = j && typeof j === 'object' ? j : {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), opt = (k, v) => (LOOK_OPT[k].indexOf(v) >= 0 ? v : ''), pair = (o, legacy) => ({ dark: lookHex(o && o.dark) || legacy, light: lookHex(o && o.light) || legacy });
  const legacy = lookHex(j.accent), ic = {};                                                              // an older look had one accent colour for both themes
  if (j.icons && typeof j.icons === 'object') Object.keys(j.icons).slice(0, 40).forEach((k) => { if (/^[a-z]{3,14}$/.test(k) && typeof j.icons[k] === 'string' && /^[a-z][a-z0-9]{1,15}$/.test(j.icons[k])) ic[k] = j.icons[k]; });
  return { skin: LOOK_SKIN_IDS.indexOf(j.skin) >= 0 ? j.skin : d.skin,
    fontEn: j.fontEn === 'skin' || (typeof j.fontEn === 'string' && has(LOOK_FONTS.en, j.fontEn)) ? j.fontEn : d.fontEn, fontAr: j.fontAr === 'skin' || (typeof j.fontAr === 'string' && has(LOOK_FONTS.ar, j.fontAr)) ? j.fontAr : d.fontAr,
    main: pair(j.main, legacy), second: pair(j.second, ''), radius: opt('radius', j.radius), density: opt('density', j.density), nav: opt('nav', j.nav), dash: opt('dash', j.dash),
    icStyle: opt('icStyle', j.icStyle), icSize: opt('icSize', j.icSize), icons: ic };
}
// does this look need the skins (a theme other than Classic, a shape / layout choice, or a change of icons)?
const lookNeedsSkins = (look) => look.skin !== 'classic' || !!(look.radius || look.density || look.nav || look.dash || look.icStyle || look.icSize || Object.keys(look.icons || {}).length);
const lookSkinsReady = () => typeof SKINS !== 'undefined';
// the fonts in use: the person's own choice, else the font the theme brings, else the design's own
function lookFonts(look) {
  const sk = lookSkinsReady() && SKINS[look.skin] ? SKINS[look.skin].f : ['plex', 'plex'];
  return [look.fontEn === 'skin' ? sk[0] : look.fontEn, look.fontAr === 'skin' ? sk[1] : look.fontAr];
}

/* ---- colours: contrast (WCAG) and nudging a colour until it is readable ---- */
const lkRgb = (hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));
const lkHex = (rgb) => '#' + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('');
const lkLum = (rgb) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
const lkContrast = (a, b) => { const x = lkLum(a), y = lkLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const lkToward = (rgb, to, k) => rgb.map((c, i) => c + (to[i] - c) * k);
// move a colour toward `to` (white or black) in small steps until it has `min` : 1 contrast against `bg`
function lkTune(hx, bg, to, min) {
  let c = lkRgb(hx), k = 0;
  while (lkContrast(c, bg) < min && k < 1) { k = Math.min(1, k + 0.04); c = lkToward(lkRgb(hx), to, k); }
  return lkHex(c);
}
// the same, for text that also sits on a tint of its own colour (notices, badges: about 12 % of the colour over the surface): that tint is lighter than the surface in the
// dark theme and darker in the light theme, so the text has to be readable on the tint as well (the contrast is measured against the worse of the two)
function lkTuneTint(hx, bg, to, min, tint) {
  const on = (c) => bg.map((b, i) => b + (c[i] - b) * tint);
  let c = lkRgb(hx), k = 0;
  while ((lkContrast(c, bg) < min || lkContrast(c, on(c)) < min) && k < 1) { k = Math.min(1, k + 0.04); c = lkToward(lkRgb(hx), to, k); }
  return lkHex(c);
}
const LK_W = [255, 255, 255], LK_K = [0, 0, 0];
// the text colour (black or white) that reads best on a fill of this colour: the two meet at a luminance of about 0.18, so one of them always reaches 4.5 : 1
const lkInk = (rgb) => (lkContrast(rgb, LK_K) >= lkContrast(rgb, LK_W) ? '#000000' : '#ffffff');
// what a main colour gives in one theme: the colour itself for fills (the primary button, with black or white text chosen on top; the gradient ends away from the text colour, so
// the text only gets more readable), and a version for text and links that is nudged until it is readable on the surface (4.6 : 1) and on its own tint
function lookTones(accent, mode, surface) {
  if (!accent) return null;
  const dark = mode !== 'light', s = lkRgb(surface || (dark ? '#1e293b' : '#e2e8f0')), fg = lkInk(lkRgb(accent));
  return { text: lkTuneTint(accent, s, dark ? LK_W : LK_K, 4.6, 0.14), btn: accent, btnDark: lkHex(lkToward(lkRgb(accent), fg === '#000000' ? LK_W : LK_K, 0.16)), fg, edge: dark ? lkTune(accent, lkRgb('#0f172a'), LK_W, 3) : accent };
}
// kept for the Settings preview and the tests: both themes of the Classic surfaces
function lookColors(accent) {
  const a = lookTones(accent, 'dark'), b = lookTones(accent, 'light');
  return a && { dark: a.text, light: b.text, btn: a.btn, btnDark: a.btnDark, btnFg: a.fg, btnEdge: a.edge };
}
// the secondary colour is used as it is (selected tabs, the start of progress bars, hover edges); the text on it is black or white
const lookSecond = (hx) => hx || '';
const lookSecondInk = (hx) => (hx ? lkInk(lkRgb(hx)) : '');

// the colours, per theme, of a look: the person's own choice, else the theme's own
function lookModeCss(look, mode) {
  const skin = look.skin !== 'classic' && lookSkinsReady() && SKINS[look.skin] ? look.skin : '', own = skin ? skinColours(skin, mode) : null;
  const main = look.main[mode] || (own && own[0]) || '', sec = look.second[mode] || (own && own[1]) || '', decl = [];
  if (skin) decl.push(skinTokens(skin, mode));
  const tn = lookTones(main, mode, skin ? skinSurfaces(skin, mode) : null);
  if (tn) decl.push('--accent:' + tn.text, '--btn-1:' + tn.btn, '--btn-2:' + tn.btnDark, '--btn-fg:' + tn.fg, '--btn-b:' + tn.edge);
  if (sec) decl.push('--accent-2:' + lookSecond(sec), '--accent-2-fg:' + lookSecondInk(sec));
  return decl.length ? 'html[data-theme=' + mode + ']{' + decl.join(';') + '}' : '';
}
function lookCss(look) {
  look = normLook(look); const out = [], f = lookFonts(look);
  if (f[0] !== 'plex' || f[1] !== 'plex') {
    const en = LOOK_FONTS.en[f[0]], ar = LOOK_FONTS.ar[f[1]], q = (x) => (x ? '"' + x[0] + '",' : '');
    out.push('html:root{--font:' + q(en) + q(ar) + LOOK_SYS + '}', 'html:root[lang=ar]{--font:' + q(ar) + q(en) + LOOK_SYS + '}');
  }
  if (lookSkinsReady() && lookNeedsSkins(look)) out.push('html:root{' + skinShape(look) + '}');
  out.push(lookModeCss(look, 'dark'), lookModeCss(look, 'light'));
  return out.filter(Boolean).join('\n');
}
// the html attributes the stylesheets key on (theme, menu, dashboard, icons); the person's choice wins over the theme's
function lookAttrs(look) {
  const s = lookSkinsReady() ? SKINS[look.skin] : null, a = {};
  if (look.skin !== 'classic') a['data-skin'] = look.skin;
  if (look.nav || (s && look.skin !== 'classic')) a['data-nav'] = look.nav || s.nav;
  if (look.dash || (s && look.skin !== 'classic')) a['data-dash'] = look.dash || s.dash;
  if (look.icStyle) a['data-ics'] = look.icStyle;
  if (look.icSize) a['data-icz'] = look.icSize;
  return a;
}
const LOOK_ATTRS = ['data-skin', 'data-nav', 'data-dash', 'data-ics', 'data-icz'];
// the Google Fonts address for the chosen families (null when the design's own fonts are used, or the site does not use Google Fonts)
function lookFontUrl(look) {
  look = normLook(look); const fam = [], f = lookFonts(look);
  if (f[0] !== 'plex' && LOOK_FONTS.en[f[0]]) fam.push(LOOK_FONTS.en[f[0]][1]);
  if (f[1] !== 'plex' && LOOK_FONTS.ar[f[1]]) fam.push(LOOK_FONTS.ar[f[1]][1]);
  return fam.length ? 'https://fonts.googleapis.com/css2?' + fam.map((x) => 'family=' + x + ':wght@400;700').join('&') + '&display=swap' : null;
}
const lookFontsMode = () => document.documentElement.getAttribute('data-fonts') || 'google';

/* ---- the skins are read on demand: only when something other than the Classic look is in use ---- */
let lookSkinsP = null;
function lookLoadSkins() {
  if (lookSkinsP) return lookSkinsP;
  const me = document.querySelector('script[src*="core/look.js"]'), base = me ? me.src.replace(/js\/core\/look\.js.*$/, '') : '';
  return (lookSkinsP = new Promise((resolve) => {
    if (!base) return resolve(false);
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'css/skins.css'; css.id = 'dsSkinsCss'; if (!document.getElementById('dsSkinsCss')) document.head.appendChild(css);
    let left = 2, ok = true;                                                                              // skins.js (themes) and icons-more.js (the icons that can be chosen)
    const done = (good) => { ok = ok && good; if (--left === 0) resolve(ok); };
    ['skins', 'icons-more'].forEach((f) => { const js = document.createElement('script'); js.src = base + 'js/core/' + f + '.js'; js.onload = () => done(true); js.onerror = () => done(false); document.head.appendChild(js); });
  }));
}
let lookCur = null;                                                                                          // the look that is applied now
// the icon to draw for a menu entry: the one the look chose for it, else the built-in one
const navIcon = (key, dflt) => { const n = lookCur && lookCur.icons ? lookCur.icons[key] : ''; return n && typeof ICONS !== 'undefined' && ICONS[n] ? n : dflt; };
const lookIconsKey = () => (lookCur && typeof ICON_PICK !== 'undefined' ? JSON.stringify(lookCur.icons || {}) : '');
const lookIsAdmin = () => /\/admin-[^/]*\//.test(location.pathname);
function applyLook(look) {
  look = normLook(look); lookCur = look;
  if (lookNeedsSkins(look) && !lookSkinsReady()) lookLoadSkins().then((ok) => { if (ok && lookSkinsReady()) applyLook(look); });
  let st = document.getElementById('dsLook');
  if (!st) { st = document.createElement('style'); st.id = 'dsLook'; document.head.appendChild(st); }
  const css = lookCss(look), at = lookAttrs(look), d = document.documentElement;
  st.textContent = css;
  LOOK_ATTRS.forEach((k) => { if (at[k]) d.setAttribute(k, at[k]); else d.removeAttribute(k); });
  lookLoadFonts(look, 'dsLookFont');
  document.dispatchEvent(new Event('dsp-look'));                                                          // the menu of the admin site draws itself again when its icons changed
  if (!lookNeedsSkins(look) || lookSkinsReady()) { try { localStorage.setItem('dsp.look.' + (lookIsAdmin() ? 'a' : 'c'), JSON.stringify({ css, at })); } catch (_) { /* private mode: no early paint next time */ } }
}
// load the Google font files of a choice (id: the <link> that carries them; the Settings preview uses a second one so it can show a font before it is saved)
function lookLoadFonts(look, id) {
  const url = lookFontsMode() === 'google' ? lookFontUrl(look) : null; let lk = document.getElementById(id);
  if (!url) { if (lk) lk.remove(); return; }
  if (lk && lk.getAttribute('href') === url) return;
  if (lk) lk.remove();
  lk = document.createElement('link'); lk.id = id; lk.rel = 'stylesheet'; lk.href = url; lk.media = 'print'; lk.onload = () => { lk.media = 'all'; }; document.head.appendChild(lk);     // media=print first: does not block the first paint
}
