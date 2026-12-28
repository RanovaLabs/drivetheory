/* Android app: localStorage reaches the disk late, so each change is also saved at once by the app (Keep.java) and put back when it starts */
(function () {
  const K = window.DTKeep, ON = 'dt-keep'; if (!K) return;
  try {
    const LS = localStorage, SP = Storage.prototype, setI = SP.setItem, remI = SP.removeItem, mine = (k) => String(k).startsWith('dt-');
    const got = K.start(), old = got ? JSON.parse(got) : null, keys = Object.keys(LS).filter(mine);
    if (old && old[ON]) { keys.forEach((k) => { if (!(k in old)) remI.call(LS, k); }); Object.keys(old).forEach((k) => { if (LS.getItem(k) !== old[k]) setI.call(LS, k, old[k]); }); }
    else if (old) { keys.forEach((k) => K.set(k, LS.getItem(k))); K.set(ON, '1'); } // first time: copy what is there
    SP.setItem = function (k, v) { setI.call(this, k, v); if (this === LS && mine(k)) K.set(String(k), String(v)); };
    SP.removeItem = function (k) { remI.call(this, k); if (this === LS && mine(k)) K.remove(String(k)); };
  } catch (e) { /* localStorage alone, as before */ }
})();
/* Theme on every page (web and app): the "theme" setting is auto (follow the device), light or dark. Runs in <head> so there is no flash. */
(function () {
  const html = document.documentElement, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const pick = () => { let t = 'auto'; try { t = (JSON.parse(localStorage.getItem('dt-settings')) || {}).theme || 'auto'; } catch (e) { /* none saved */ } return t === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : t; };
  const easy = () => { try { return (JSON.parse(localStorage.getItem('dt-settings')) || {}).easyRead || ''; } catch (e) { return ''; } };
  /* in the app: the clock and battery follow this theme, not the phone's */
  const C = window.Capacitor, SB = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.SystemBars;
  const bars = () => { if (SB) SB.setStyle({ style: html.classList.contains('dark') ? 'DARK' : 'LIGHT' }).catch(() => {}); };
  window.DT_THEME = { apply() { html.classList.toggle('dark', pick() === 'dark'); const e = easy(); html.classList.toggle('easyread', !!e); html.classList.toggle('easyread-font', e === 'font'); bars(); } };
  DT_THEME.apply(); if (mq && mq.addEventListener) mq.addEventListener('change', DT_THEME.apply);
  window.addEventListener('storage', (e) => { if (e.key === 'dt-settings') DT_THEME.apply(); });
})();
/* Translations (js/i18n.js): loaded only when a language other than English is chosen, before the page is parsed */
(function () { let L = '', c = false; try { L = (JSON.parse(localStorage.getItem('dt-settings')) || {}).lang || ''; c = /[?&]i18ncollect/.test(location.search) || !!localStorage.getItem('dt-i18n-collect'); } catch (e) { /* none */ }
  if (L || c) document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/i18n.js?v=30"><\/script>'); })();
/* Language and settings buttons in the top bar (js/settings.js) */
document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/settings.js?v=3"><\/script>');
/* Accounts and progress sync (js/account.js): loaded before the page so the Progress page can show the account card */
document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/account.js?v=11"><\/script>');
/* Voice and driving sounds in the 3D scenes (js/sound.js): before js/engine.js makes a player */
if (location.pathname.indexOf('/lessons/') >= 0) document.write('<script src="../js/sound.js?v=3"><\/script>');
/* The one-time unlock and what is free without it (js/plan.js) */
document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/plan.js?v=3"><\/script>');
/* AI tutor panel (js/tutor.js) and read-aloud buttons (js/speak.js), loaded after the page so it can see which lesson this is */
document.addEventListener('DOMContentLoaded', function () { const b = location.pathname.indexOf('/lessons/') >= 0 ? '../' : ''; ['tutor.js?v=3', 'speak.js?v=7'].concat(b ? ['save.js?v=1'] : [], b && !/(mock|search|hazard-practice|signs-quiz|privacy)\.html$/.test(location.pathname) ? ['showme-map.js?v=5', 'showme.js?v=7'] : []).forEach((f) => { const s = document.createElement('script'); s.src = b + 'js/' + f; s.async = false; document.body.append(s); }); });
/* In the iOS / Android app (Capacitor) only: room for the notch, and the daily reminder. The bottom tabs are in js/view.js. */
(function () {
'use strict';
const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
const html = document.documentElement; html.classList.add('app', 'app-' + C.getPlatform());
const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '';
const page = location.pathname.split('/').pop() || 'index.html';
const slid = () => html.classList.toggle('slid', scrollY > 60); addEventListener('scroll', slid, { passive: true }); addEventListener('pageshow', slid); // home: a plain strip behind the clock once the top bar has scrolled away

/* Daily reminder (local notification, set on the home page). Rescheduled on every app start so the text stays current. */
const LN = C.Plugins && C.Plugins.LocalNotifications || (C.registerPlugin && C.registerPlugin('LocalNotifications'));
const ID = 1001;
window.DT_REMIND = {
  async schedule() {
    if (!LN) return;
    let S = {}; try { S = JSON.parse(localStorage.getItem('dt-settings')) || {}; } catch (e) { /* none */ }
    try {
      await LN.cancel({ notifications: [{ id: ID }] });
      if (!S.remind) return;
      let p = await LN.checkPermissions(); if (p.display !== 'granted') p = await LN.requestPermissions();
      if (p.display !== 'granted') { alert(((s) => (window.DT_I18N ? DT_I18N.t(s) : s))('Notifications are turned off for Drive Theory 3D. You can allow them in your phone’s Settings.')); return; }
      const [hour, minute] = S.remind.split(':').map(Number), goal = S.goal || 20;
      const due = window.PROG ? PROG.dueList().length : 0, st = window.PROG ? PROG.streak() : 0, dt = window.PROG ? PROG.daysToTest() : null;
      const body = (dt !== null && dt > 0 ? dt + (dt === 1 ? ' day' : ' days') + ' to your test. ' : '') + (due ? due + ' questions are due for review. ' : '') + (st ? 'Keep your ' + st + '-day streak going: ' : '') + goal + ' questions today.';
      await LN.schedule({ notifications: [{ id: ID, title: 'Time for today’s theory practice', body, schedule: { on: { hour, minute }, allowWhileIdle: true }, extra: { open: 'daily' } }] });
    } catch (e) { console.warn('reminder', e); }
  },
};
if (LN) {
  LN.addListener('localNotificationActionPerformed', (a) => { if (a && a.notification && a.notification.extra && a.notification.extra.open === 'daily') location.href = base + 'lessons/mock.html?mode=daily'; });
  if (page === 'index.html') window.addEventListener('load', () => DT_REMIND.schedule());
}
})();
