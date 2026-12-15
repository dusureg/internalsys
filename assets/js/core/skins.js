/**
 * assets/js/core/skins.js  -  the named themes (skins) of the portal: palette of each theme in dark and light, shape, density, menu and dashboard layout, fonts
 * Read on demand (look.js asks for it when a theme other than Classic is chosen) by both pages. skinCss() turns a skin and the person's own choices into CSS variables;
 * the structural rules (menu on the side / top / icon rail, dashboard layouts, details of each theme) are in assets/css/skins.css.
 * Palette order: bg, bg2, card, card2, line, line2, text, muted, ok, warn, bad, input, glow, main colour, secondary colour. Every text colour has 4.5 : 1 or more on every surface (tests check it).
 * Loaded by: both pages (on demand)
 */
'use strict';

/* =====================================================================
   Skins
   ===================================================================== */
const SKINS = {
  classic: { n: ['Classic', 'كلاسيكي'], rk: 1, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['plex', 'plex'],
    d: ['#0f172a', '#0b1224', '#1e293b', '#17233a', '#334155', '#475569', '#e2e8f0', '#94a3b8', '#4ade80', '#fbbf24', '#f87171', '#0f172a', '#1b2a4e', '#38bdf8', '#2563eb'],
    l: ['#f1f5f9', '#e2e8f0', '#ffffff', '#f8fafc', '#cbd5e1', '#94a3b8', '#0f172a', '#475569', '#166534', '#92400e', '#b91c1c', '#ffffff', '#dbeafe', '#0369a1', '#2563eb'] },
  corporate: { n: ['Corporate / Enterprise', 'مؤسسي'], rk: 0.55, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['inter', 'cairo'],
    d: ['#0d1521', '#0a111b', '#152033', '#111b2c', '#2a3a52', '#3f5370', '#e6ebf2', '#9aa8bd', '#4ade80', '#fbbf24', '#f87171', '#0d1521', '#14233d', '#5b9bff', '#2f5fd0'],
    l: ['#f3f5f8', '#e6eaf0', '#ffffff', '#f7f9fb', '#d3d9e2', '#98a3b5', '#17202e', '#4c5a70', '#166534', '#8a4b08', '#b42318', '#ffffff', '#e4ecf8', '#1d4ed8', '#1e40af'],
    sh: ['0 1px 2px rgba(0,0,0,.35)', '0 1px 3px rgba(16,24,40,.08)'] },
  minimal: { n: ['Minimalist', 'بسيط'], rk: 0.7, bw: 1, dn: 1.2, nav: 'side', dash: 'cards', f: ['dmsans', 'almarai'],
    d: ['#0b0b0c', '#080809', '#141415', '#101011', '#262628', '#3a3a3d', '#ededed', '#9a9a9f', '#5be38a', '#f2c14e', '#ff7b72', '#0b0b0c', '#0b0b0c', '#d4d4d8', '#3f3f46'],
    l: ['#fafafa', '#f0f0f0', '#ffffff', '#fafafa', '#e4e4e7', '#a1a1aa', '#18181b', '#52525b', '#166534', '#854d0e', '#b91c1c', '#ffffff', '#fafafa', '#27272a', '#18181b'],
    sh: ['none', 'none'] },
  material: { n: ['Material Design', 'ماتيريال'], rk: 1.3, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['roboto', 'cairo'],
    d: ['#141218', '#0f0d13', '#211f26', '#1d1b20', '#49454f', '#79747e', '#e6e0e9', '#cac4d0', '#81c995', '#fdd663', '#f2b8b5', '#141218', '#2b2930', '#d0bcff', '#6750a4'],
    l: ['#fef7ff', '#f3edf7', '#ffffff', '#f7f2fa', '#cac4d0', '#79747e', '#1d1b20', '#49454f', '#1b6e3a', '#7a5900', '#b3261e', '#ffffff', '#f3edf7', '#6750a4', '#6750a4'],
    sh: ['0 1px 3px 1px rgba(0,0,0,.4),0 1px 2px rgba(0,0,0,.5)', '0 1px 3px 1px rgba(60,40,100,.15),0 1px 2px rgba(60,40,100,.2)'] },
  glass: { n: ['Glassmorphism', 'زجاجي'], rk: 1.6, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['dmsans', 'tajawal'],
    d: ['#0a0f1f', '#070b17', '#1a2540', '#151e36', '#34436b', '#4e6091', '#eef2ff', '#aab6d8', '#4ade80', '#fcd34d', '#fca5a5', '#0e1530', '#25326b', '#8bd3ff', '#4259e0'],
    l: ['#e6ecff', '#d9e2fb', '#ffffff', '#f3f6ff', '#c0cdf0', '#8a9cd0', '#0f1a3d', '#44527e', '#166534', '#8a4b08', '#b42318', '#ffffff', '#cfd9ff', '#2447c8', '#3b5bdb'],
    sh: ['0 8px 32px rgba(0,0,20,.45)', '0 8px 32px rgba(36,71,200,.18)'] },
  neumorph: { n: ['Neumorphism', 'نيومورفيزم'], rk: 1.5, bw: 0, dn: 1, nav: 'side', dash: 'cards', f: ['nunito', 'tajawal'],
    d: ['#262b33', '#1f242b', '#262b33', '#2b3039', '#343b46', '#566073', '#e4e9f2', '#a9b3c6', '#4ade80', '#fbbf24', '#f87171', '#262b33', '#262b33', '#8fb0ff', '#4864d6'],
    l: ['#e0e5ec', '#d5dae2', '#e0e5ec', '#e6ebf2', '#c9cfd9', '#8e97a8', '#2b3445', '#4a566e', '#166534', '#8a4b08', '#b42318', '#e0e5ec', '#e0e5ec', '#3550c4', '#3550c4'],
    sh: ['8px 8px 16px #1b1f25,-8px -8px 16px #31373f', '9px 9px 16px #a3b1c6,-9px -9px 16px #ffffff'] },
  darkent: { n: ['Dark Enterprise', 'مؤسسي داكن'], rk: 0.5, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['inter', 'plex'],
    d: ['#090c11', '#06080c', '#11161d', '#0e1318', '#222b37', '#364356', '#e3e8ef', '#8f9db0', '#3fcf72', '#e6b422', '#f26b6b', '#090c11', '#0e1622', '#4c9aff', '#2a62c9'],
    l: ['#eceff3', '#dde2e9', '#ffffff', '#f4f6f9', '#cdd4de', '#8b97a8', '#111723', '#4a566a', '#166534', '#86480a', '#b42318', '#ffffff', '#dfe7f3', '#1f5fc9', '#1a4fa8'],
    sh: ['0 2px 8px rgba(0,0,0,.5)', '0 1px 4px rgba(15,23,42,.1)'] },
  scandi: { n: ['Scandinavian', 'إسكندنافي'], rk: 1.1, bw: 1, dn: 1.15, nav: 'side', dash: 'cards', f: ['nunito', 'tajawal'],
    d: ['#1d1a17', '#171512', '#28241f', '#231f1b', '#3a342d', '#5c5346', '#eee8de', '#b3a99a', '#7cd99a', '#f0c36d', '#f19a8c', '#1d1a17', '#26211b', '#9ccdbc', '#3f7466'],
    l: ['#f5f2ec', '#ebe6dd', '#fffdf9', '#faf6ef', '#e0d8ca', '#a79d8c', '#2c2823', '#675e52', '#2f6b3f', '#8a5a0a', '#b23a2a', '#fffdf9', '#efe9dd', '#3f7466', '#356556'],
    sh: ['0 6px 20px rgba(0,0,0,.3)', '0 6px 20px rgba(80,60,30,.09)'] },
  industrial: { n: ['Industrial / Manufacturing', 'صناعي'], rk: 0.2, bw: 2, dn: 0.85, nav: 'side', dash: 'dense', f: ['barlow', 'tajawal'],
    d: ['#14171a', '#0f1215', '#1f2328', '#1a1e22', '#363c44', '#4f5863', '#eceff1', '#a3adb8', '#5fd37f', '#ffb300', '#ff7a6b', '#14171a', '#1f242a', '#ffb300', '#b45309'],
    l: ['#e8eaed', '#d9dce1', '#ffffff', '#f3f4f6', '#b9bfc8', '#7c8591', '#14181c', '#444d58', '#14632d', '#8a4b00', '#b3261e', '#ffffff', '#dde0e5', '#a04a00', '#b45309'],
    sh: ['none', 'none'] },
  swiss: { n: ['Swiss / International', 'سويسري'], rk: 0, bw: 1, dn: 1, nav: 'top', dash: 'cards', f: ['inter', 'almarai'],
    d: ['#0a0a0a', '#050505', '#141414', '#101010', '#444444', '#888888', '#f5f5f5', '#b0b0b0', '#4ade80', '#fbbf24', '#ff6b6b', '#0a0a0a', '#0a0a0a', '#ff5252', '#c00000'],
    l: ['#ffffff', '#f2f2f2', '#ffffff', '#f7f7f7', '#111111', '#6b6b6b', '#111111', '#4d4d4d', '#0a6b2d', '#8a4b00', '#b3000c', '#ffffff', '#ffffff', '#c00000', '#111111'],
    sh: ['none', 'none'] },
  bento: { n: ['Bento Grid', 'بينتو'], rk: 1.8, bw: 1, dn: 1.15, nav: 'side', dash: 'bento', f: ['manrope', 'cairo'],
    d: ['#0c0d14', '#08090f', '#171925', '#12141e', '#262a3b', '#3f4560', '#eceef7', '#a1a8c4', '#4ade80', '#fbbf24', '#f87171', '#0c0d14', '#151833', '#a5b4fc', '#4f46e5'],
    l: ['#eef0f5', '#e3e6ee', '#ffffff', '#f6f7fb', '#dfe3ec', '#9aa3b8', '#141824', '#50596f', '#166534', '#86480a', '#b42318', '#ffffff', '#e9ecf6', '#4338ca', '#4f46e5'],
    sh: ['0 2px 12px rgba(0,0,0,.35)', '0 2px 14px rgba(40,50,90,.08)'] },
  datadense: { n: ['Data-Dense Dashboard', 'لوحة بيانات كثيفة'], rk: 0.4, bw: 1, dn: 0.7, nav: 'rail', dash: 'dense', f: ['worksans', 'almarai'],
    d: ['#0e1214', '#0a0d0f', '#161c1f', '#12171a', '#27313a', '#3d4b57', '#dfe6ea', '#8fa0ab', '#3dd68c', '#e8b53a', '#ef6a6a', '#0e1214', '#0e1214', '#2dd4bf', '#0f766e'],
    l: ['#f1f4f5', '#e3e8ea', '#ffffff', '#f6f8f9', '#cfd8dc', '#8a9aa3', '#11191d', '#41525c', '#0f6b3d', '#854d0e', '#b42318', '#ffffff', '#e6eef0', '#0f766e', '#115e59'],
    sh: ['none', 'none'] },
  neobrutal: { n: ['Neo-Brutalism', 'بروتالي'], rk: 0, bw: 3, dn: 1, nav: 'side', dash: 'cards', f: ['space', 'cairo'],
    d: ['#111111', '#0a0a0a', '#1c1c1c', '#171717', '#f5f5f5', '#bdbdbd', '#ffffff', '#c2c2c2', '#5ee08a', '#ffd43b', '#ff8a80', '#111111', '#111111', '#ffd43b', '#a23b00'],
    l: ['#fff4cf', '#ffe99a', '#ffffff', '#fffaf0', '#000000', '#000000', '#000000', '#3d3d3d', '#0b6b2a', '#7a4a00', '#b00020', '#ffffff', '#fff4cf', '#b5300b', '#b5300b'],
    sh: ['5px 5px 0 #f5f5f5', '5px 5px 0 #000'] },
  fluent: { n: ['Fluent Design', 'فلونت'], rk: 0.5, bw: 1, dn: 1, nav: 'side', dash: 'cards', f: ['system', 'system'],
    d: ['#1b1b1b', '#141414', '#292929', '#242424', '#3d3d3d', '#707070', '#f5f5f5', '#c0c0c0', '#6bd88b', '#f7d86b', '#ff99a4', '#1b1b1b', '#202a36', '#479ef5', '#0f6cbd'],
    l: ['#f5f5f5', '#ebebeb', '#ffffff', '#fafafa', '#e0e0e0', '#8a8886', '#242424', '#5a5a5a', '#0f6b2e', '#7a4a00', '#b10e1c', '#ffffff', '#f0f4fa', '#0f6cbd', '#115ea3'],
    sh: ['0 2px 4px rgba(0,0,0,.4),0 0 2px rgba(0,0,0,.4)', '0 2px 4px rgba(0,0,0,.12),0 0 2px rgba(0,0,0,.12)'] },
  apple: { n: ['Apple / Premium Minimal', 'أنيق بسيط'], rk: 1.4, bw: 1, dn: 1.15, nav: 'side', dash: 'cards', f: ['system', 'system'],
    d: ['#000000', '#000000', '#1c1c1e', '#161618', '#2c2c2e', '#636366', '#f5f5f7', '#a1a1a6', '#30d158', '#ffd60a', '#ff6961', '#1c1c1e', '#0a0a0a', '#2997ff', '#0071e3'],
    l: ['#f5f5f7', '#ebebef', '#ffffff', '#fafafc', '#d8d8de', '#8e8e93', '#1d1d1f', '#5c5c61', '#1a6b34', '#8a4a00', '#c4261d', '#ffffff', '#f5f5f7', '#0066cc', '#0071e3'],
    sh: ['0 4px 24px rgba(0,0,0,.5)', '0 4px 24px rgba(0,0,0,.08)'] },
  command: { n: ['Command Center / Control Room', 'غرفة التحكم'], rk: 0.3, bw: 1, dn: 0.8, nav: 'rail', dash: 'dense', f: ['jetbrains', 'cairo'],
    d: ['#04070b', '#020407', '#0b121a', '#08101a', '#16324a', '#1f4a6e', '#cfe8ff', '#7fa3c4', '#2bf07a', '#ffcc33', '#ff5c6c', '#04070b', '#06223a', '#22e1ff', '#0b7ea0'],
    l: ['#e8f0f6', '#d8e3ec', '#ffffff', '#f1f6fa', '#b6c8d8', '#6f8aa3', '#0a1a28', '#3d566c', '#0f6b3d', '#8a5200', '#b3261e', '#ffffff', '#dbe8f2', '#006d8f', '#0b6a88'],
    sh: ['0 0 0 1px #16324a,0 0 18px rgba(34,225,255,.12)', '0 1px 4px rgba(10,26,40,.12)'] }
};
const SKIN_VARS = ['bg', 'bg-2', 'card', 'card-2', 'line', 'line-2', 'text', 'muted', 'ok', 'warn', 'bad', 'input', 'glow'];
const SKIN_RADIUS = { sharp: 0.15, soft: 1, round: 1.7 }, SKIN_DENSITY = { compact: 0.75, cozy: 1, roomy: 1.3 };
// The status colours (done, warning, late) are drawn as text on a 14 % tint of themselves, on every surface of the theme. Darken them (light theme) or lighten them (dark theme)
// until that reads at 5 : 1 on the worst of the four surfaces, so every theme keeps its badges readable.
Object.keys(SKINS).forEach((id) => ['d', 'l'].forEach((m) => {
  const p = SKINS[id][m], hex = /^#[0-9a-f]{6}$/i;
  if (!p.slice(0, 4).every((c) => hex.test(c))) return;
  ['ok', 'warn', 'bad'].forEach((k) => {
    const i = SKIN_VARS.indexOf(k), worst = (c) => Math.min.apply(null, [0, 1, 2, 3].map((j) => lkContrast(lkRgb(c), lkToward(lkRgb(p[j]), lkRgb(c), 0.14))));
    let c = p[i];
    for (let n = 0; n < 40 && hex.test(c) && worst(c) < 5; n++) c = lkHex(lkToward(lkRgb(c), m === 'l' ? LK_K : LK_W, 0.05));
    p[i] = c;
  });
}));

// the variables of one skin in one theme ('dark' | 'light'); the main and secondary colour are left to lookCss() so a colour the person picked wins
function skinTokens(id, mode) {
  const s = SKINS[id]; if (!s) return '';
  const p = s[mode === 'light' ? 'l' : 'd'], sh = s.sh ? s.sh[mode === 'light' ? 1 : 0] : null;
  return SKIN_VARS.map((k, i) => '--' + k + ':' + p[i]).join(';') + (sh ? ';--shadow:' + sh : '');
}
// [main, secondary] colours of a skin in a theme
const skinColours = (id, mode) => { const s = SKINS[id]; if (!s) return null; const p = s[mode === 'light' ? 'l' : 'd']; return [p[13], p[14]]; };
// the surface a colour has to be readable on in a skin: the card in the dark theme, the darker of the two backgrounds in the light theme (the least favourable one)
const skinSurfaces = (id, mode) => { const s = SKINS[id]; if (!s) return null; const p = s[mode === 'light' ? 'l' : 'd']; return mode === 'light' ? p[1] : p[2]; };
// the shape of a skin as variables (the person's own radius / density choice wins over the skin's)
function skinShape(look) {
  const s = SKINS[look.skin] || SKINS.classic, rk = look.radius ? SKIN_RADIUS[look.radius] : s.rk, dn = look.density ? SKIN_DENSITY[look.density] : s.dn;
  return '--rk:' + rk + ';--bw:' + s.bw + 'px;--dn:' + dn;
}
