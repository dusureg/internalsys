/**
 * <admin>/i18n/online.en.js  -  English text of the window "Pictures from the internet" (read on demand with js/lazy.js, after the shared and admin dictionaries)
 * Keys start with ol. {name} placeholders must be identical in en and ar (tools/check.py verifies this).
 */
'use strict';

Object.assign(window.__I18N.en, {
  "ol.title": "Pictures from the internet",
  "ol.hint": "Search free pictures on Wikimedia Commons or Openverse. A picture you choose is copied into this project and sealed like your own photos; the client never connects to those sites.",
  "ol.source": "Where to search",
  "ol.src.commons": "Wikimedia Commons",
  "ol.src.openverse": "Openverse (commercial use allowed)",
  "ol.q": "Search for a picture, e.g. oak kitchen",
  "ol.go": "Search",
  "ol.more": "More results",
  "ol.use": "Use this picture",
  "ol.addN": "Add {n} selected",
  "ol.maxPick": "At most {n} pictures at a time.",
  "ol.searching": "Searching…",
  "ol.found": "{n} pictures found. Choose the ones you want.",
  "ol.none": "Nothing found. Try another word (English words find the most).",
  "ol.failNet": "The search site could not be reached. Check your internet connection, or try the other source.",
  "ol.limit": "The free limit of this site is reached for now. Try the other source or wait a while. Nothing is charged.",
  "ol.getting": "Copying picture {a} of {b}…",
  "ol.getFail": "{name}: this picture could not be copied (the site did not allow it). Choose another one.",
  "ol.tooBig": "{name}: this picture is too large to copy. Choose another one.",
  "ol.notImage": "{name}: the site did not send a usable picture. Choose another one.",
  "ol.by": "by {a}",
  "ol.openPage": "Source page",
  "ol.noPreview": "No preview",
  "ol.licenceNote": "Every picture has its own licence. Wikimedia Commons holds only free licences, and for Openverse only pictures that allow commercial use are shown. Many licences ask you to name the author: the author and licence are written into the caption. Look at the source page before you use a picture in sales material.",
  "ol.credit": "Credit for this picture: {c}"
});
