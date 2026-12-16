/* Theme on every page (web and app): the "theme" setting is auto (follow the device), light or dark. Runs in <head> so there is no flash. */
(function () {
  const html = document.documentElement, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const pick = () => { let t = 'auto'; try { t = (JSON.parse(localStorage.getItem('dt-settings')) || {}).theme || 'auto'; } catch (e) { /* none saved */ } return t === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : t; };
  const easy = () => { try { return (JSON.parse(localStorage.getItem('dt-settings')) || {}).easyRead || ''; } catch (e) { return ''; } };
  window.DT_THEME = { apply() { html.classList.toggle('dark', pick() === 'dark'); const e = easy(); html.classList.toggle('easyread', !!e); html.classList.toggle('easyread-font', e === 'font'); } };
  DT_THEME.apply(); if (mq && mq.addEventListener) mq.addEventListener('change', DT_THEME.apply);
  window.addEventListener('storage', (e) => { if (e.key === 'dt-settings') DT_THEME.apply(); });
})();
/* Translations (js/i18n.js): loaded only when a language other than English is chosen, before the page is parsed */
(function () { let L = '', c = false; try { L = (JSON.parse(localStorage.getItem('dt-settings')) || {}).lang || ''; c = /[?&]i18ncollect/.test(location.search) || !!localStorage.getItem('dt-i18n-collect'); } catch (e) { /* none */ }
  if (L || c) document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/i18n.js?v=23"><\/script>'); })();
/* Language and settings buttons in the top bar (js/settings.js) */
document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/settings.js?v=1"><\/script>');
/* Accounts and progress sync (js/account.js): loaded before the page so the Progress page can show the account card */
document.write('<script src="' + (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'js/account.js?v=9"><\/script>');
/* AI tutor panel (js/tutor.js) and read-aloud buttons (js/speak.js), loaded after the page so it can see which lesson this is */
document.addEventListener('DOMContentLoaded', function () { const b = location.pathname.indexOf('/lessons/') >= 0 ? '../' : ''; ['tutor.js?v=3', 'speak.js?v=7'].concat(b ? ['save.js?v=1'] : [], b && !/(mock|search|hazard-practice|signs-quiz|privacy)\.html$/.test(location.pathname) ? ['showme-map.js?v=4', 'showme.js?v=5'] : []).forEach((f) => { const s = document.createElement('script'); s.src = b + 'js/' + f; s.async = false; document.body.append(s); }); });
/* In the iOS / Android app (Capacitor) only: a bottom tab bar instead of the top links, and room for the notch. */
(function () {
'use strict';
const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
const html = document.documentElement; html.classList.add('app', 'app-' + C.getPlatform());
const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '';
const page = location.pathname.split('/').pop() || 'index.html';
const TABS = [['📚', 'Lessons', 'index.html#lessons'], ['📝', 'Mock test', 'lessons/mock.html'], ['🎬', 'Hazards', 'lessons/hazard-practice.html'], ['🚸', 'Signs', 'lessons/signs-quiz.html'], ['📈', 'Progress', 'index.html#progress']];
function build() {
  const nav = document.createElement('nav'); nav.className = 'appnav';
  nav.innerHTML = TABS.map(([i, t, h]) => { const on = h.split('#')[0].split('/').pop() === page && (page !== 'index.html' || (location.hash.replace('#account', '#progress') || '#lessons') === '#' + h.split('#')[1]); return `<a href="${base + h}" class="${on ? 'on' : ''}"><span>${i}</span>${t}</a>`; }).join('');
  nav.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.getAttribute('href').indexOf('#') > 0 && page === 'index.html') setTimeout(build2, 0); });
  document.body.append(nav);
  function build2() { nav.querySelectorAll('a').forEach(a => { const h = a.getAttribute('href'); a.classList.toggle('on', h.indexOf('index.html') === 0 && h.endsWith(location.hash.replace('#account', '#progress'))); }); }
  window.addEventListener('hashchange', () => { if (page === 'index.html') build2(); });
}
if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);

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
