/* Language and settings in the top bar of every page: a globe that changes the language, and a gear that opens all the
 * settings in a panel on the same page. Settings are kept in localStorage dt-settings (read by app.js, i18n.js,
 * speak.js and progress.js). Most are read when a page loads, so closing the panel reloads the page if one changed. */
(function () {
'use strict';
const LANGS = [['', 'English'], ['cy', 'Cymraeg (Welsh)'], ['pl', 'Polski (Polish)'], ['ro', 'Română (Romanian)'], ['pa', 'ਪੰਜਾਬੀ (Punjabi)'], ['ur', 'اردو (Urdu)'], ['pt', 'Português (Portuguese)'], ['es', 'Español (Spanish)'], ['ar', 'العربية (Arabic)'], ['bn', 'বাংলা (Bengali)'], ['si', 'සිංහල (Sinhala)']];
const REOPEN = 'dt-settings-open';
const get = () => { try { return JSON.parse(localStorage.getItem('dt-settings')) || {}; } catch (e) { return {}; } };
const set = (k, v) => { const s = get(); s[k] = v; try { localStorage.setItem('dt-settings', JSON.stringify(s)); } catch (e) { /* storage full */ } };
const tr = (s) => (window.DT_I18N ? DT_I18N.t(s) : s);
const opts = (list, cur) => list.map(([v, t]) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${t}</option>`).join('');
const inTest = () => !!document.querySelector('.mock-bar'); // a test or quiz round is under way: a reload would lose it
const reopen = (on) => { try { if (on) sessionStorage.setItem(REOPEN, '1'); else sessionStorage.removeItem(REOPEN); } catch (e) { /* none */ } };

/* a language change shows straight away, so it reloads the page */
function changeLang(key, value, sel, old) {
  if (inTest() && !confirm(tr('This reloads the page and you will lose the test you are doing. Change it now?'))) { sel.value = old; return; }
  reopen(!!dlg && dlg.open);
  set(key, value); location.reload();
}

let dlg = null, dirty = false;
function build() {
  const S = get(), isApp = document.documentElement.classList.contains('app');
  dlg = document.createElement('dialog'); dlg.className = 'set-dlg'; dlg.id = 'settings'; dlg.setAttribute('aria-labelledby', 'setTitle');
  dlg.innerHTML = `<div class="set-head"><h2 id="setTitle">Settings</h2><button class="btn small" id="setClose" type="button">Close</button></div>
  <div class="settings">
    <label>Language<select id="setLang" data-noi18n>${opts(LANGS, S.lang || '')}</select></label>
    ${S.lang ? `<label>Show English too<select id="setBoth">${opts([['on', 'Yes: English with the translation under it'], ['off', 'No: translation only']], S.langBoth === false ? 'off' : 'on')}</select></label>` : ''}
    <label>Theme<select id="setTheme">${opts([['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']], S.theme || 'auto')}</select></label>
    <label>Easier reading<select id="setEasy">${opts([['', 'Off'], ['on', 'On: bigger text, more spacing'], ['font', 'On, with a clearer font']], S.easyRead || '')}</select></label>
    <label>Video sound<select id="setSound">${opts([['all', 'Voice and sounds'], ['voice', 'Voice only'], ['fx', 'Sounds only'], ['off', 'Off']], S.sound || 'all')}</select></label>
    <label>Read-aloud buttons<select id="setSpeak">${opts([['on', 'On (🔊 on every question)'], ['off', 'Off']], S.speak || 'on')}</select></label>
    <label>Reading speed<select id="setRate">${opts([['0.8', 'Slower'], ['1', 'Normal'], ['1.2', 'Faster']], S.speakRate || 1)}</select></label>
    <label>Test date<input type="date" id="setDate" value="${/^\d{4}-\d\d-\d\d$/.test(S.testDate) ? S.testDate : ''}"></label>
    <label>Daily goal<select id="setGoal">${opts([10, 20, 30, 50].map((g) => [g, g + ' questions a day']), S.goal || 20)}</select></label>
    ${isApp ? `<label>Daily reminder<select id="setRemind">${opts([['', 'Off']].concat(['07:30', '08:00', '12:30', '17:00', '18:00', '19:00', '20:00', '21:00'].map((t) => [t, t])), S.remind || '')}</select></label>` : ''}
    <p class="note">The theory test in England, Scotland and Wales is in English or Welsh only (with a British Sign Language video if you need it). Translations help you learn; keep English on so the test wording is familiar.</p>
    <p class="note" id="setSaved"></p>
  </div>`;
  document.body.append(dlg);
  const $ = (id) => dlg.querySelector('#' + id), on = (id, f) => { const e = $(id); if (e) e.onchange = () => f(e.value, e); };
  on('setLang', (v, e) => changeLang('lang', v, e, S.lang || ''));
  on('setBoth', (v, e) => changeLang('langBoth', v !== 'off', e, S.langBoth === false ? 'off' : 'on'));
  on('setTheme', (v) => { set('theme', v); DT_THEME.apply(); });
  on('setEasy', (v) => { set('easyRead', v); DT_THEME.apply(); });
  on('setSound', (v) => { set('sound', v); if (window.DT_SOUND) DT_SOUND.change(v); });
  on('setRemind', (v) => { set('remind', v); if (window.DT_REMIND) DT_REMIND.schedule(); });
  [['setSpeak', 'speak'], ['setRate', 'speakRate'], ['setDate', 'testDate'], ['setGoal', 'goal', Number]].forEach(([id, k, f]) => on(id, (v) => { set(k, f ? f(v) : v); dirty = true; }));
  $('setClose').onclick = close;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // a tap outside the panel
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });  // Escape
}
function open(focusId) {
  if (dlg) dlg.remove();
  dirty = false; build();
  dlg.querySelector('#setSaved').textContent = window.DT_ACCOUNT && DT_ACCOUNT.signedIn() ? 'Settings are saved on this device and in your account.' : 'Settings are saved on this device only.';
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  if (!ours()) history.pushState({ dtSettings: 1 }, ''); // so the phone's Back button closes the panel, not the page
  const f = focusId && dlg.querySelector('#' + focusId); if (f) f.focus();
}
const ours = () => !!(history.state && history.state.dtSettings);
function close() { if (ours()) history.back(); else shut(); } // going back runs shut(), below
window.addEventListener('popstate', () => { if (dlg && dlg.open && !ours()) shut(); });
function shut() {
  if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  if (dirty && !inTest()) location.reload(); // during a test the change shows from the next page
}

const GLOBE = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.300 6.400-3.900 9c-2.600-2.600-3.900-5.600-3.900-9S9.400 5.600 12 3z"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><circle cx="12" cy="12" r="3.200"/><path d="M10.200 3h3.600l.5 2.500 1.900 1.100 2.400-.8 1.800 3.100-1.900 1.700v2.200l1.900 1.700-1.800 3.100-2.400-.8-1.900 1.100-.5 2.500h-3.600l-.5-2.500-1.900-1.100-2.400.8-1.800-3.100 1.900-1.700v-2.200L3.600 8.900l1.800-3.100 2.400.8 1.900-1.100z"/></svg>';
function mount() {
  const bar = document.querySelector('.topbar .wrap'); if (!bar) return;
  const cur = get().lang || '', box = document.createElement('div'); box.className = 'tb-tools';
  box.innerHTML = `<label class="tb-btn tb-lang">${GLOBE}<b data-noi18n>${(cur || 'en').toUpperCase()}</b><span class="sr">Language</span><select data-noi18n>${opts(LANGS, cur)}</select></label>
    <button class="tb-btn" type="button">${GEAR}<span class="sr">Settings</span></button>`;
  bar.append(box);
  const sel = box.querySelector('select'); sel.onchange = () => changeLang('lang', sel.value, sel, cur);
  box.querySelector('button').onclick = () => open();
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-settings]'); if (b) { e.preventDefault(); open(b.dataset.settings); } });
  let again = false; try { again = sessionStorage.getItem(REOPEN) === '1'; } catch (e) { /* none */ }
  if (again) { reopen(false); open('setLang'); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
window.DT_SETTINGS = { open };
})();
