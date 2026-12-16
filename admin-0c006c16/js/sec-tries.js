/**
 * <admin>/js/sec-tries.js  -  wrong sign-in tries: the record, the wait, and the hand-over to the history
 * Every wrong password (administrator or team member) is noted on this device: the time, the kind of sign-in and a short fingerprint of the user name typed (never the password, never the name
 * itself: a password typed into the name box by mistake must not be kept). After a few wrong tries in a row the sign-in screen asks for a wait that grows with every further wrong try.
 * Nothing can be written to the repository before somebody is signed in, so the notes wait on the device and the next successful sign-in on it writes them into the tamper-evident
 * history (area "security"). The wait slows guessing at this screen only: it does not stop someone who reads the public key files and guesses offline (long passwords and the slow key
 * derivation do that), and clearing the browser's data clears the count. The screen says so.
 * Loaded by: admin page
 */
'use strict';

const LS_SEC = 'dsp.sec.v1', LS_SEC_P = 'dsp.sec.p';                  // localStorage: the notes of this device ({ dev, list, run, last, until }) and the last known policy
const SEC_LIST_MAX = 200;
function secRead() {
  let s = null; try { s = JSON.parse(ls.get(LS_SEC) || 'null'); } catch (_) { s = null; }
  s = s && typeof s === 'object' ? s : {};
  const list = (Array.isArray(s.list) ? s.list : []).filter((e) => Array.isArray(e) && Number.isFinite(e[0]) && /^(admin|team)$/.test(e[1]) && /^[0-9a-f]{0,10}$/.test(String(e[2] || '')))
    .map((e) => [e[0], e[1], String(e[2] || ''), Math.max(0, Math.round(Number(e[3]) || 0))]).slice(-SEC_LIST_MAX);
  return { dev: /^d-[0-9a-f]{6}$/.test(String(s.dev || '')) ? s.dev : 'd-' + hex(rand(3)), list, run: Math.max(0, Math.round(Number(s.run) || 0)), last: Number(s.last) || 0, until: Number(s.until) || 0 };
}
const secWrite = (s) => ls.set(LS_SEC, JSON.stringify(s));
// the policy: the one in the technical settings once they are loaded, otherwise the last one this device saw
function secPolicy() {
  let p = session && session.settings && session.settings.tech ? session.settings.tech.sec : null;
  if (!p) { try { p = JSON.parse(ls.get(LS_SEC_P) || 'null'); } catch (_) { p = null; } }
  return normSec(p);
}
const secCache = () => { if (session && session.settings) ls.set(LS_SEC_P, JSON.stringify(secPolicy())); };
// a short fingerprint of a user name, the same one the threat screen computes for the members it knows
async function secPrint(name) {
  const n = String(name == null ? '' : name).normalize('NFKC').trim().toLowerCase().slice(0, 60); if (!n) return '';
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('dsp-sec-v1:' + n)))).slice(0, 10);
}
const secLeft = () => Math.max(0, secRead().until - Date.now());            // milliseconds of waiting left on this device
// one wrong try. Returns { wait: seconds this try costs (0 = none), left: wrong tries left before a wait starts }.
// free = the first sign-in of the administrator on a device (they hold the GitHub token): the try is noted for the report but never counts toward a wait
async function secWrong(kind, name, free) {
  const s = secRead(), p = secPolicy(), now = Date.now(), fp = kind === 'team' ? await secPrint(name) : '';
  if (now - s.last > 864e5) s.run = 0;                                         // a day without a wrong try starts the count again
  if (!free) s.run++;
  s.last = now;
  const wait = !free && p.on && s.run >= p.tries ? Math.min(p.cap, Math.round(p.wait * Math.pow(p.mult, s.run - p.tries))) : 0;
  if (wait) s.until = now + wait * 1000;
  s.list.push([now, kind === 'team' ? 'team' : 'admin', fp, wait]); s.list = s.list.slice(-SEC_LIST_MAX);
  secWrite(s);
  return { wait, left: p.on ? Math.max(0, p.tries - s.run) : 99 };
}
// the wrong tries still waiting on this device (for the Security screen)
const secPending = () => secRead().list;
// after a successful sign-in: the notes of this device go into the history, the count and the wait start again
function secFlush(kind) {
  const s = secRead(), list = s.list; s.list = []; s.run = 0; s.until = 0; secWrite(s);
  for (const e of list.slice(-60)) audit({ area: 'security', act: e[3] ? 'wait' : 'wrong', ref: s.dev, title: e[2], at: new Date(e[0]).toISOString(), who: ak('sg.someone'), note: ak('sg.aud.' + (e[3] ? 'wait' : '') + e[1], e[3] ? { w: e[3] } : undefined) });
  if (list.length) audit({ area: 'security', act: 'ok', ref: s.dev, title: kind, note: ak('sg.aud.ok', { n: list.length }) });
}
