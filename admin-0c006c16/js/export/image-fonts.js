/**
 * <admin>/js/export/image-fonts.js  -  the web fonts of a saved picture
 * A picture of a report, a label or a service paper is drawn inside an SVG, and an SVG that is used as a picture can load nothing from the internet. So the fonts the paper uses (the ones of
 * Settings > Look > Documents, the IBM Plex pair, or a theme's font) are read here from the font style sheets the page already uses, only the weights and the letter ranges (Latin, Arabic...)
 * that the paper's own text needs are kept, and each file is written into the picture itself as a data address. Files are kept for the next picture. Where a font cannot be read
 * (offline, blocked) the picture falls back to the device's own font and the screen says which one.
 * Loaded by: admin page (on demand, js/lazy.js 'imgfonts', from domToPng in js/export/dom-image.js)
 */
'use strict';

const IMG_FONT_MAX = 6 * 1024 * 1024;                            // most the font files of one picture may weigh (as text)
const IMG_FONT_HOST = 'https://fonts.googleapis.com/';           // the one outside style sheet that is read (the page's own CSP allows exactly this address and the font files it names)
const IMG_GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', 'inherit', 'initial', 'unset']);
const imgFileCache = new Map();                                  // font file address -> data address
const imgSheetCache = new Map();                                 // style sheet address -> its text

// the font families (with the weights and styles) that the text of this element is drawn in
function imgUsedFonts(node) {
  const used = new Map(), els = [node].concat([...node.querySelectorAll('*')].slice(0, 800));
  for (const el of els) {
    const cs = getComputedStyle(el), w = Number(cs.fontWeight) || 400, it = /italic|oblique/.test(cs.fontStyle);
    const re = /"([^"]+)"|'([^']+)'|([^,]+)/g; let m;
    while ((m = re.exec(cs.fontFamily))) {
      const name = (m[1] || m[2] || m[3] || '').trim(); if (!name || IMG_GENERIC.has(name.toLowerCase())) continue;
      const k = name.toLowerCase(), u = used.get(k) || { name, weights: new Set(), italic: false };
      u.weights.add(w); if (it) u.italic = true; used.set(k, u);
    }
  }
  return used;
}
const imgUnicode = (text) => { const set = new Set([32]); for (const ch of text) set.add(ch.codePointAt(0)); return set; };
// "U+0600-06FF, U+20??" -> [[lo, hi], ...]
function imgRanges(s) {
  const out = [];
  for (const part of String(s || '').split(',')) {
    const m = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part); if (!m) continue;
    out.push(m[2] ? [parseInt(m[1], 16), parseInt(m[2], 16)] : [parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[1].replace(/\?/g, 'f'), 16)]);
  }
  return out;
}
// the @font-face rules written in a piece of style sheet text
function imgParseFaces(text, base) {
  const faces = [], re = /@font-face\s*\{([^}]*)\}/gi; let m;
  while ((m = re.exec(text))) {
    const p = {}; String(m[1]).replace(/([\w-]+)\s*:\s*([^;]+);?/g, (_, k, v) => { p[k.toLowerCase()] = v.trim(); return ''; });
    if (!p['font-family'] || !p.src) continue;
    const urls = [...p.src.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)(?:\s*format\(\s*["']?([\w-]+)["']?\s*\))?/gi)].map((x) => ({ url: x[1] || x[2] || x[3], format: (x[4] || '').toLowerCase() }));
    const pick = urls.find((u) => u.format === 'woff2') || urls.find((u) => u.format === 'woff') || urls[0]; if (!pick) continue;
    const wn = (p['font-weight'] || '400').match(/\d+/g) || ['400'];
    let abs; try { abs = new URL(pick.url, base).href; } catch (_) { continue; }
    faces.push({ family: p['font-family'].replace(/^["']|["']$/g, ''), style: /italic|oblique/.test(p['font-style'] || '') ? 'italic' : 'normal', lo: Number(wn[0]), hi: Number(wn[wn.length - 1]),
      range: p['unicode-range'] || '', ranges: imgRanges(p['unicode-range']), url: abs, format: pick.format });
  }
  return faces;
}
// every web font rule of the page: from the style sheets it can read, and from the font style sheet of Google Fonts (another site's sheet cannot be read, so it is asked for once)
async function imgPageFaces() {
  const faces = [], pending = [];
  const walk = (sheet, depth) => {
    let rules; try { rules = sheet.cssRules; } catch (_) { if (sheet.href && sheet.href.startsWith(IMG_FONT_HOST)) pending.push(sheet.href); return; }
    const base = sheet.href || document.baseURI;
    for (const r of rules) {
      if (r.type === CSSRule.FONT_FACE_RULE) faces.push(...imgParseFaces(r.cssText, base));
      else if (r.type === CSSRule.IMPORT_RULE && r.styleSheet && depth < 3) walk(r.styleSheet, depth + 1);
    }
  };
  for (const sh of document.styleSheets) walk(sh, 0);
  for (const href of new Set(pending)) {
    try {
      if (!imgSheetCache.has(href)) { const res = await fetch(href); if (!res.ok) throw new Error(String(res.status)); imgSheetCache.set(href, await res.text()); }
      faces.push(...imgParseFaces(imgSheetCache.get(href), href));
    } catch (_) { /* offline or blocked: the fonts of that sheet are reported as missing */ }
  }
  return faces;
}
// of the faces of one family, the weight the browser would use for a text of weight w (the CSS rule: bold looks upward first, light looks downward first)
function imgBestWeight(faces, w) {
  let best = null, bestScore = Infinity;
  for (const f of faces) {
    if (w >= f.lo && w <= f.hi) return w;
    const edge = w < f.lo ? f.lo : f.hi, wrong = (w > 500 && edge < w) || (w < 400 && edge > w);
    const score = Math.abs(edge - w) + (wrong ? 1000 : 0);
    if (score < bestScore) { bestScore = score; best = edge; }
  }
  return best;
}
const imgFileData = async (url) => {
  if (imgFileCache.has(url)) return imgFileCache.get(url);
  const res = await fetch(url); if (!res.ok) throw new Error(String(res.status));
  const blob = await res.blob();
  const data = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = () => no(fr.error); fr.readAsDataURL(blob); });
  imgFileCache.set(url, data); return data;
};
// the @font-face text to put into the picture, and the families that could not be read
async function imgFontsFor(node) {
  const used = imgUsedFonts(node), chars = imgUnicode(node.textContent || ''), all = await imgPageFaces();
  const out = [], missing = [], embedded = [];
  let total = 0;
  for (const u of used.values()) {
    const own = all.filter((f) => f.family.toLowerCase() === u.name.toLowerCase()); if (!own.length) continue;              // not a web font (a device font, or not loaded at all)
    const want = new Set();
    for (const style of u.italic ? ['normal', 'italic'] : ['normal']) {
      const ofStyle = own.filter((f) => f.style === style); if (!ofStyle.length) continue;
      for (const w of u.weights) { const best = imgBestWeight(ofStyle, w); if (best !== null) for (const f of ofStyle) if (best >= f.lo && best <= f.hi) want.add(f); }
    }
    let failed = false;
    for (const f of want) {
      if (f.ranges.length && !f.ranges.some(([lo, hi]) => { for (const c of chars) if (c >= lo && c <= hi) return true; return false; })) continue;       // none of the paper's letters are in this part of the font
      try {
        const data = await imgFileData(f.url); total += data.length; if (total > IMG_FONT_MAX) throw new Error('size');
        out.push('@font-face{font-family:"' + f.family.replace(/"/g, '') + '";font-style:' + f.style + ';font-weight:' + (f.lo === f.hi ? f.lo : f.lo + ' ' + f.hi) + (f.range ? ';unicode-range:' + f.range : '') + ';src:url("' + data + '")' + (f.format ? ' format("' + f.format + '")' : '') + '}');
      } catch (_) { failed = true; }
    }
    (failed ? missing : embedded).push(u.name);
  }
  // a family the page is using but whose style sheet could not be read at all (Google Fonts offline) is missing as well
  for (const u of used.values()) if (!all.some((f) => f.family.toLowerCase() === u.name.toLowerCase()) && imgFontPending(u.name)) missing.push(u.name);
  return { css: out.join('\n'), embedded, missing: [...new Set(missing)] };
}
// a family of the Google Fonts sheet that did not load: the page asked for it with a <link>, the family name is in its address
function imgFontPending(name) {
  const key = name.trim().replace(/ /g, '+').toLowerCase();
  return [...document.querySelectorAll('link[rel=stylesheet][href^="' + IMG_FONT_HOST + '"]')].some((l) => decodeURIComponent(l.href).replace(/ /g, '+').toLowerCase().includes('family=' + key));
}
