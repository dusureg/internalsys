/**
 * <admin>/i18n/access.en.js  -  English text of pausing and stopping access (read on demand with js/lazy.js, group "access")
 * Keys start with acA. {name} placeholders must be identical in en and ar (tools/check.py verifies this).
 */
'use strict';

Object.assign(window.__I18N.en, {
  "acA.title": "Client access",
  "acA.intro": "Pause or stop this client's access to the portal page. The client sees your note instead of the project. Nothing is deleted: you can resume at any time.",
  "acA.state.active": "Active",
  "acA.state.paused": "Paused",
  "acA.state.stopped": "Stopped",
  "acA.hint.active": "The client opens the project with the key as usual.",
  "acA.hint.paused": "The client page shows your note instead of the project, and opens again from the day you choose (if any). The encrypted project stays in the file: this is a switch on the page, not a lock, so someone who already holds the key and the file could still read it.",
  "acA.hint.stopped": "The project is taken out of the published file, so there is nothing to open. Older copies stay in the repository history, encrypted with the old key. To cut off someone who already has the key, also generate a new key above. Resume by choosing Active and saving.",
  "acA.noteEn": "Note for the client (English)",
  "acA.noteAr": "Note for the client (Arabic)",
  "acA.notePhEn": "e.g. Access is paused until the final payment is settled.",
  "acA.notePhAr": "مثال: تم إيقاف الوصول مؤقتًا حتى سداد الدفعة الأخيرة.",
  "acA.noteHint": "Shown to the client. It is public, so write nothing private.",
  "acA.until": "Opens again on",
  "acA.untilHint": "Optional. From this day (by the client's own device date) the page opens normally again, even if you have not saved a change.",
  "acA.saveNote": "Applied when you press Save: the client's file is published again with this state.",
  "acA.portalTitle": "Pause the whole client portal",
  "acA.portalIntro": "A master switch for the client page. While it is on, every search and every direct link shows your note instead of any project. The files stay as they are.",
  "acA.portalPause": "Pause the client portal",
  "acA.portalNoteHint": "Public note shown on the client page.",
  "acA.portalHint": "Applied when you save the settings. This is a switch on the page, not a lock: the encrypted files stay in the repository."
});
