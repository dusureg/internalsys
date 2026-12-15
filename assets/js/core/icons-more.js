/**
 * assets/js/core/icons-more.js  -  the extra icons the person can choose for the menu (Settings > Look > Icons)
 * Read on demand with look.js (together with skins.js) when a look changes an icon (style, size or a menu entry's icon). It adds about forty line icons to ICONS and lists, in ICON_PICK,
 * every icon that may be chosen. Icons are drawn the same way as the built-in ones (24 x 24, stroke = the text colour), so the icon style and size of the look apply to them all.
 * Loaded by: both pages (on demand)
 */
'use strict';

Object.assign(ICONS, {
  barcode: SVG('<path d="M4 5v14M7 5v14M11 5v14M14 5v14M18 5v14M20 5v14"/>'),
  bell: SVG('<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'),
  bolt: SVG('<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'),
  briefcase: SVG('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
  building: SVG('<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2"/>'),
  camera: SVG('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  clipboard: SVG('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h6"/>'),
  cog: SVG('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
  compass: SVG('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  eye: SVG('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  flag: SVG('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  folder: SVG('<path d="M3 6a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>'),
  gift: SVG('<rect x="3" y="9" width="18" height="4"/><path d="M5 13v8h14v-8M12 9v12M12 9c-3 0-4-4-1.5-4S12 9 12 9zM12 9c3 0 4-4 1.5-4S12 9 12 9z"/>'),
  globe: SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  grid: SVG('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
  hammer: SVG('<path d="M13 4l7 7-3 3-7-7z"/><path d="M11 9L4 16l4 4 7-7"/>'),
  heart: SVG('<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>'),
  inbox: SVG('<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>'),
  layers: SVG('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
  list: SVG('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  map: SVG('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  palette: SVG('<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.4.4-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5-4-10-9-10z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10" r="1"/>'),
  pin: SVG('<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  printer: SVG('<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>'),
  qr: SVG('<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 14h2v6h-4M14 18v2"/>'),
  receipt: SVG('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  ruler: SVG('<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/>'),
  scale: SVG('<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 6h6zM19 7l-3 6h6z"/>'),
  scan: SVG('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>'),
  send: SVG('<path d="M21 3L3 11l7 3 3 7z"/><path d="M10 14l5-5"/>'),
  shop: SVG('<path d="M4 9l1-5h14l1 5M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0 2.5 2.5 0 0 0 5 0M5 11v9h14v-9M10 20v-5h4v5"/>'),
  sparkle: SVG('<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'),
  target: SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  trend: SVG('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
  wallet: SVG('<path d="M4 7a2 2 0 0 1 2-2h12v4M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2zM16 14h2"/>'),
  wrench: SVG('<path d="M14 6a4 4 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l9-9z"/>'),
});
// the icons offered in the picker, in the order of the list
const ICON_PICK = ['alert', 'barcode', 'bell', 'bolt', 'bookmark', 'box', 'briefcase', 'building', 'calendar', 'camera', 'chart', 'chat', 'check', 'clipboard', 'clock', 'cog', 'coins', 'compass', 'doc', 'eye', 'factory', 'flag', 'folder', 'gift', 'globe', 'grid', 'hammer', 'heart', 'history', 'home', 'image', 'inbox', 'key', 'layers', 'list', 'lock', 'mail', 'map', 'moon', 'palette', 'phone', 'pin', 'printer', 'progress', 'pulse', 'qr', 'receipt', 'refresh', 'ruler', 'scale', 'scan', 'search', 'send', 'shield', 'shop', 'sliders', 'sparkle', 'star', 'sun', 'tag', 'target', 'trend', 'truck', 'user', 'users', 'wallet', 'wrench'];
