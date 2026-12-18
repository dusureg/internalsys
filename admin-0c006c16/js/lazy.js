/**
 * <admin>/js/lazy.js  -  code that is read only when a screen needs it
 * LAZY lists, for every part, the files to fetch (styles, texts, scripts) in the order they must run. lazyLoad(name) fetches them one after the other the first time and
 * returns the same answer afterwards, so the first visit of the admin site stays small. The files are ordinary classic scripts of the same global scope: tools/check.py reads this
 * list, so they are checked (names, load order, texts, headers) exactly like the files of the page itself.
 * Loaded by: admin page
 */
'use strict';

const LAZY = {
  costfeed: ['js/views/cost-feed.js'],
  labels: ['css/labels-hub.css', 'i18n/labels.en.js', 'i18n/labels.ar.js', 'js/views/labels-kinds.js', 'js/views/labels-render.js', 'js/views/labels-receipts.js', 'js/views/labels-hub.js'],
  invoices: ['i18n/invoices.en.js', 'i18n/invoices.ar.js', 'js/views/invoices.js'],
  service: ['css/service.css', 'i18n/service.en.js', 'i18n/service.ar.js', 'js/views/service.js'],
  access: ['i18n/access.en.js', 'i18n/access.ar.js', 'js/views/access-ui.js'],
  imgfonts: ['js/export/image-fonts.js'],
  import: ['js/views/import.js'],
  versions: ['i18n/versions.en.js', 'i18n/versions.ar.js', 'js/views/versions.js'],
  security: ['css/security.css', 'i18n/security.en.js', 'i18n/security.ar.js', 'js/views/security.js'],
  online: ['css/online.css', 'i18n/online.en.js', 'i18n/online.ar.js', 'js/views/online-images.js'],
  config: ['i18n/config.en.js', 'i18n/config.ar.js', 'js/views/config.js'],
  look: ['css/look-editor.css', 'i18n/look.en.js', 'i18n/look.ar.js', 'js/views/look-editor.js'],
};
const lazyDone = {};
function lazyLoad(name) {
  if (lazyDone[name]) return lazyDone[name];
  const files = LAZY[name];
  if (!files) return Promise.reject(new Error('lazy: ' + name));
  const one = (f) => new Promise((res, rej) => {
    const el = document.createElement(/\.css$/.test(f) ? 'link' : 'script');
    if (el.tagName === 'LINK') { el.rel = 'stylesheet'; el.href = f; } else el.src = f;
    el.onload = res; el.onerror = () => rej(new Error(t('lazy.fail', { f })));
    document.head.appendChild(el);
  });
  lazyDone[name] = files.reduce((p, f) => p.then(() => one(f)), Promise.resolve()).catch((e) => { delete lazyDone[name]; throw e; });
  return lazyDone[name];
}
