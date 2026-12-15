/**
 * <admin>/js/views/online-images.js  -  pictures from the internet (4.10)
 * A search window for free pictures: Wikimedia Commons and Openverse, both without a key or an account. The chosen pictures are copied into the project (the same way as a photo from the
 * device: made smaller, sealed, kept in the repository), so the client site never connects to those sites and a picture does not disappear when the other site changes. Only the admin
 * page talks to them, and the author and licence are written into the caption. At a free limit of a site the window says so and offers the other source: nothing is ever paid.
 * Loaded by: admin page (on demand, js/lazy.js 'online', from the Photos tab and the picture of a product)
 */
'use strict';

const OL_PAGE = 20, OL_TIMEOUT = 15000, OL_MAX_BYTES = 12 * 1024 * 1024, OL_MAX_PICK = 12;
const OL_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* ---- talking to the two sites ---- */
async function olFetch(url, as) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), OL_TIMEOUT);
  try {
    const res = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'default' });
    if (!res.ok) { const e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
    return as === 'blob' ? await res.blob() : await res.json();
  } finally { clearTimeout(timer); }
}
// text of a piece of HTML (the author of a Commons picture is a link), with no markup left
function olText(html, max) {
  const s = String(html || ''); if (!s) return '';
  let out = s; try { out = new DOMParser().parseFromString(s, 'text/html').body.textContent || ''; } catch (_) { out = s.replace(/<[^>]*>/g, ' '); }
  return out.replace(/\s+/g, ' ').trim().slice(0, max || 120);
}
const olHttps = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : '');
const olSlug = (s) => String(s || 'picture').normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'picture';

// Wikimedia Commons: files (namespace 6) found by a text search; the picture is asked for at 1280 px wide (a standard size), the small preview is the same file at 330 px
async function olCommons(q, cursor) {                              // cursor: where the next page starts (the site says so in its answer)
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=' + OL_PAGE + '&gsroffset=' + (Number(cursor) || 0) +
    '&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1280&iiextmetadatafilter=Artist|LicenseShortName|ObjectName';
  const d = await olFetch(u, 'json'), pages = d && d.query && d.query.pages ? Object.values(d.query.pages) : [];
  const items = pages.sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => {
    const ii = p.imageinfo && p.imageinfo[0]; if (!ii || OL_TYPES.indexOf(ii.mime) < 0) return null;
    const md = ii.extmetadata || {}, big = olHttps(ii.thumburl) || olHttps(ii.url), prev = big.replace(/\/1280px-/, '/330px-');
    if (!big) return null;
    return { id: 'c' + p.pageid, title: olText(md.ObjectName && md.ObjectName.value || String(p.title || '').replace(/^File:/, '').replace(/\.[A-Za-z0-9]+$/, ''), 90), author: olText(md.Artist && md.Artist.value, 60),
      licence: olText(md.LicenseShortName && md.LicenseShortName.value, 30), preview: prev, full: [big], page: olHttps(ii.descriptionurl), src: 'Wikimedia Commons' };
  }).filter(Boolean);
  const next = d && d.continue && Number(d.continue.gsroffset);
  return { items, more: !!next, cursor: next || 0 };
}
// Openverse: only pictures that allow commercial use (the brand sells furniture). Both the preview and the picture come from Openverse's own thumbnail address: the site that holds the original is
// never asked (the page may not connect to every site on the internet, and many of them do not allow it). The larger copy (full_size) is tried first, the usual thumbnail after it.
async function olOpenverse(q, page) {
  const u = 'https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page_size=' + OL_PAGE + '&page=' + page + '&license_type=commercial&mature=false';
  const d = await olFetch(u, 'json'), list = d && Array.isArray(d.results) ? d.results : [];
  const items = list.map((r) => {
    const prev = olHttps(r.thumbnail); if (!prev || prev.indexOf('https://api.openverse.org/') !== 0) return null;
    const lic = r.license ? ('CC ' + String(r.license).toUpperCase() + (r.license_version ? ' ' + r.license_version : '')).replace('CC CC0', 'CC0').replace('CC PDM', 'Public domain') : '';
    return { id: 'o' + String(r.id || '').slice(0, 40), title: olText(r.title, 90), author: olText(r.creator, 60), licence: lic, preview: prev, full: [prev + (prev.indexOf('?') < 0 ? '?full_size=true' : '&full_size=true'), prev], page: olHttps(r.foreign_landing_url), src: 'Openverse' };
  }).filter(Boolean);
  return { items, more: !!(d && d.page_count && page < d.page_count) };
}
const olSearch = (source, q, page, cursor) => (source === 'openverse' ? olOpenverse(q, page) : olCommons(q, cursor));

// what the start of a file says it is (a site may answer with a wrong type)
function olSniff(bytes) {
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return '';
}
// the chosen picture as a File (the larger copy first, else the usual one)
async function olGet(item) {
  let last = null;
  for (const url of item.full) {
    try {
      const blob = await olFetch(url, 'blob');
      if (blob.size > OL_MAX_BYTES) { last = new Error(t('ol.tooBig', { name: item.title })); continue; }
      const type = olSniff(new Uint8Array(await blob.slice(0, 12).arrayBuffer()));
      if (!type) { last = new Error(t('ol.notImage', { name: item.title })); continue; }
      return new File([blob], olSlug(item.title) + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg'), { type });
    } catch (e) { last = e.status === 429 ? new Error(t('ol.limit')) : new Error(t('ol.getFail', { name: item.title })); }
  }
  throw last || new Error(t('ol.getFail', { name: item.title }));
}
// "Title — Author · Licence" (the credit that many licences ask for), as long as a caption may be
const olCredit = (it) => [it.title, it.author].filter(Boolean).join(' — ').concat(it.licence ? ' · ' + it.licence : '').slice(0, 120);

/* ---- the window ---- */
// opts: { multi: true to choose several, onDone: async (files, credits) => {} }
function onlinePictures(opts) {
  const st = { source: 'commons', q: '', page: 0, cursor: 0, more: false, items: [], chosen: new Map(), token: 0, busy: false };
  const msg = msgBox(), grid = h('div', { class: 'olgrid', id: 'olGrid' });
  const src = selectEl([['commons', t('ol.src.commons')], ['openverse', t('ol.src.openverse')]], st.source, (v) => { st.source = v; if (st.q) go(false); }, 'olSource', t('ol.source'));
  const q = h('input', { id: 'olQuery', type: 'search', dir: 'auto', maxlength: 80, placeholder: t('ol.q'), 'aria-label': t('ol.q') });
  const goBtn = h('button', { class: 'btn primary', type: 'button', id: 'olGo' }, t('ol.go'));
  const more = h('button', { class: 'btn', type: 'button', id: 'olMore', hidden: true }, t('ol.more'));
  const use = opts.multi ? h('button', { class: 'btn primary', type: 'button', id: 'olUse', disabled: true }, t('ol.addN', { n: nf(0) })) : null;
  const dlg = h('dialog', { class: 'dlg ol', id: 'olDlg', 'aria-label': t('ol.title') },
    h('div', { class: 'dlg-head' }, h('strong', {}, t('ol.title')), h('button', { class: 'small ghost', type: 'button', id: 'olClose', onclick: () => dlg.close() }, t('act.close'))),
    h('div', { class: 'dlg-body stack-sm' }, h('p', { class: 'hint' }, t('ol.hint')),
      h('div', { class: 'olbar' }, src, q, goBtn), msg, grid, h('div', { class: 'actions' }, more, use), h('p', { class: 'small muted' }, t('ol.licenceNote'))));
  dlg.addEventListener('close', () => { st.token++; dlg.remove(); });

  const sync = () => {
    grid.querySelectorAll('.olt').forEach((n) => { const on = st.chosen.has(n.dataset.id); n.dataset.on = on ? '1' : '0'; n.querySelector('.olimg').setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (use) { use.disabled = st.busy || !st.chosen.size; use.textContent = t('ol.addN', { n: nf(st.chosen.size) }); }
  };
  const tile = (it) => {
    const img = h('img', { src: it.preview, alt: it.title, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', width: 220, height: 165 });
    img.addEventListener('error', () => img.replaceWith(h('span', { class: 'ph-fail' }, t('ol.noPreview'))));
    const btn = h('button', { class: 'imgbtn olimg', type: 'button', 'aria-pressed': 'false', 'aria-label': (opts.multi ? '' : t('ol.use') + ': ') + (it.title || it.src), onclick: () => {
      if (st.busy) return;
      if (!opts.multi) return finish([it]);
      if (st.chosen.has(it.id)) st.chosen.delete(it.id); else if (st.chosen.size < OL_MAX_PICK) st.chosen.set(it.id, it); else return setMsg(msg, 'warn', t('ol.maxPick', { n: nf(OL_MAX_PICK) }));
      setMsg(msg, ''); sync();
    } }, img);
    return h('div', { class: 'olt', 'data-id': it.id, 'data-on': '0' }, btn,
      h('div', { class: 'olcap' }, h('bdi', { dir: 'auto', class: 'oltitle' }, it.title || '—'), h('span', { class: 'small muted' }, [it.author ? t('ol.by', { a: it.author }) : '', it.licence].filter(Boolean).join(' · ')),
        it.page ? h('a', { class: 'small', href: it.page, target: '_blank', rel: 'noopener noreferrer' }, t('ol.openPage') + ' · ' + it.src) : h('span', { class: 'small muted' }, it.src)));
  };
  async function go(add) {
    const text = (add ? st.q : q.value).trim(); if (!text) return q.focus();
    if (!add) { st.q = text; st.page = 0; st.cursor = 0; st.items = []; grid.replaceChildren(); more.hidden = true; }
    const my = ++st.token; st.busy = true; goBtn.disabled = more.disabled = true; setMsg(msg, '', t('ol.searching'));
    try {
      const r = await olSearch(st.source, st.q, st.page + 1, st.cursor);
      if (my !== st.token) return;
      st.page++; st.cursor = r.cursor || 0; st.items = st.items.concat(r.items); grid.append(...r.items.map(tile)); st.more = r.more; more.hidden = !r.more;
      setMsg(msg, st.items.length ? 'ok' : 'warn', ...(st.items.length ? [t('ol.found', { n: nf(st.items.length) })] : [t('ol.none')]));
    } catch (e) {
      if (my !== st.token) return;
      setMsg(msg, 'bad', e.status === 429 ? t('ol.limit') : t('ol.failNet'));
    } finally { if (my === st.token) { st.busy = false; goBtn.disabled = more.disabled = false; sync(); } }
  }
  async function finish(list) {
    const files = [], credits = [], errors = [];
    st.busy = true; sync(); goBtn.disabled = more.disabled = true;
    for (let i = 0; i < list.length; i++) {
      setMsg(msg, '', t('ol.getting', { a: nf(i + 1), b: nf(list.length) }));
      try { files.push(await olGet(list[i])); credits.push(olCredit(list[i])); } catch (e) { errors.push(e.message); }
    }
    st.busy = false; goBtn.disabled = more.disabled = false; sync();
    if (!files.length) return setMsg(msg, 'bad', ...errors);
    dlg.close();
    if (errors.length) toast(errors[0], 'bad');
    await opts.onDone(files, credits);
  }
  goBtn.addEventListener('click', () => go(false));
  q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); go(false); } });
  more.addEventListener('click', () => go(true));
  if (use) use.addEventListener('click', () => finish([...st.chosen.values()]));
  msg.id = 'olMsg'; setMsg(msg, '');
  document.body.append(dlg); dlg.showModal(); q.focus();
}
