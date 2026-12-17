/* Accounts: sign in with Google or Apple and your progress follows you to every device (website, iPhone, Android).
 * Signed out, nothing changes: progress stays on the device and nothing is sent anywhere.
 *
 * Sync is a three-way merge. Each device remembers the copy it last agreed with the server ("base"). When it syncs it
 * takes what changed on this device since then and adds it to what is on the server, key by key:
 *   counts (questions per day, answers per lesson) are added together, best scores keep the highest, the mistakes list
 *   keeps what each device added and removed, review cards and settings take whichever side changed.
 * The server only saves if nobody else saved since this device read it (a version number), so two devices can't
 * overwrite each other; on a clash the device merges again with the newer copy and retries. */
(function () {
'use strict';

/* ---- set these once the accounts are switched on (see NEEDS-YOU.md, "Accounts") ---- */
const CONFIG = {
  url: 'https://drive-theory-tutor.ranovalabs.workers.dev', // the Worker, e.g. https://drive-theory-tutor.<name>.workers.dev (same one as the tutor)
  googleWeb: '628351488247-qugl61anf6ah39ru9dn6eqh3d44opve3.apps.googleusercontent.com',           // Google Cloud "Web application" client id (website + Android)
  googleIOS: '628351488247-eormm3epdk30t37bdploke764ka3o20v.apps.googleusercontent.com',           // Google Cloud "iOS" client id (iPhone app)
  appleServices: 'com.ranovalabs.drivetheory.web',       // Apple Services ID (website + Android), e.g. com.ranovalabs.drivetheory.signin
  appleReturn: 'https://ranovalabs.github.io/drivetheory/', // the website's address, registered with the Services ID
};

const LS = window.localStorage;
const SYNC = ['dt-lessons', 'dt-stats', 'dt-recent', 'dt-days', 'dt-mistakes', 'dt-saved', 'dt-srs', 'dt-mock-best', 'dt-signs-best', 'dt-hp-best', 'dt-hp-scores', 'dt-badges', 'dt-settings'];
const ACC = 'dt-account', LAST = 'dt-sync-last';
const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform()), platform = native ? C.getPlatform() : 'web';
const tr = (s) => (window.DT_I18N ? DT_I18N.t(s) : s);
const read = (k, d) => { try { const v = JSON.parse(LS.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { try { if (v === undefined) LS.removeItem(k); else LS.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } };
const url = () => (LS.getItem('dt-account-url') || CONFIG.url).replace(/\/+$/, '');
const testMode = () => LS.getItem('dt-account-test') === '1';

/* ---- the merge ---- */
const stable = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}') : JSON.stringify(v === undefined ? null : v));
const eq = (a, b) => stable(a) === stable(b);
const keys = (...o) => [...new Set(o.flatMap((x) => (x && typeof x === 'object' ? Object.keys(x) : [])))];
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
/* items appended to a capped list on this device since base (the list keeps only its last `max` items) */
const appended = (b, l) => {
  b = b || []; l = l || [];
  for (let m = 0; m <= b.length; m++) { const tail = b.slice(m); if (tail.length <= l.length && eq(tail, l.slice(0, tail.length))) return l.slice(tail.length); }
  return l;
};
const perKey = (b, l, s, f) => { const o = {}; keys(l, s).forEach((k) => { const v = f(b && b[k], l && l[k], s && s[k], k); if (v !== undefined) o[k] = v; }); return o; };
const changedWins = (b, l, s) => (eq(l, b) ? s : l);
const higher = (l, s, f) => (l == null ? s : s == null ? l : f(l) >= f(s) ? l : s);
/* a list of question texts: keep what either device added, drop what either removed */
const mergeList = (b, l, s) => { b = b || []; l = l || []; const add = l.filter((q) => !b.includes(q)), del = b.filter((q) => !l.includes(q)); return (s || []).filter((q) => !del.includes(q)).concat(add.filter((q) => !(s || []).includes(q))); };
const MERGE = {
  'dt-days': (b, l, s) => perKey(b, l, s, (bv, lv, sv) => (lv === undefined && sv === undefined ? undefined : num(sv) + Math.max(0, num(lv) - num(bv)))),
  'dt-stats': (b, l, s) => perKey(b, l, s, (bv, lv, sv) => { bv = bv || [0, 0]; lv = lv || [0, 0]; sv = sv || [0, 0]; return [0, 1].map((i) => num(sv[i]) + Math.max(0, num(lv[i]) - num(bv[i]))); }),
  'dt-lessons': (b, l, s) => perKey(b, l, s, (bv, lv, sv) => higher(lv, sv, (x) => num(x.best))),
  'dt-recent': (b, l, s) => perKey(b, l, s, (bv, lv, sv) => (eq(lv, bv) ? sv : eq(sv, bv) ? lv : ((sv || '') + appended([...(bv || '')], [...(lv || '')]).join('')).slice(-30))),
  'dt-mistakes': mergeList,
  'dt-saved': mergeList,
  'dt-srs': (b, l, s) => perKey(b, l, s, changedWins),
  'dt-mock-best': (b, l, s) => higher(l, s, (x) => num(x.score)),
  'dt-signs-best': (b, l, s) => higher(l, s, (x) => num(x.score)),
  'dt-hp-best': (b, l, s) => perKey(b, l, s, (bv, lv, sv) => Math.max(num(lv), num(sv))),
  'dt-hp-scores': (b, l, s) => (s || []).concat(appended(b, l)).slice(-45),
  'dt-badges': (b, l, s) => (s == null && l == null ? undefined : [...new Set((s || []).concat(l || []))]),
  'dt-settings': (b, l, s) => perKey(b, l, s, changedWins),
};
function merge3(base, local, server) {
  const out = {};
  Object.keys(server || {}).forEach((k) => { if (!SYNC.includes(k)) out[k] = server[k]; }); // saved by a newer version of the app: pass it through untouched
  SYNC.forEach((k) => {
    const b = base[k], l = local[k], s = server[k];
    let v;
    if (eq(l, b)) v = s;                          // nothing changed here: take the server's
    else if (eq(s, b)) v = l;                     // nothing changed there: take ours
    else if (l === undefined && b !== undefined) v = undefined;   // cleared here ("Clear my progress") wins
    else if (s === undefined && b !== undefined) v = l;           // cleared elsewhere, but used here since: keep ours
    else v = MERGE[k](b, l, s);
    if (v !== undefined && v !== null) out[k] = v;
  });
  return out;
}
const snapshot = () => { const o = {}; SYNC.forEach((k) => { const v = read(k, undefined); if (v !== undefined && v !== null) o[k] = v; }); return o; };

/* ---- talking to the Worker ---- */
const acct = () => read(ACC, null);
async function api(path, opt = {}) {
  const a = acct(), stop = window.AbortController ? new AbortController() : null, late = setTimeout(() => stop && stop.abort(), 20000); let res; // a connection that hangs counts as none
  try { res = await fetch(url() + path, { signal: stop ? stop.signal : undefined, method: opt.method || 'GET', keepalive: !!opt.keepalive, headers: { 'Content-Type': 'application/json', ...(a && a.token ? { Authorization: 'Bearer ' + a.token } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined }); }
  catch (e) { console.warn('network', e); return { status: 0, body: { error: 'network' } }; } finally { clearTimeout(late); }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && a) { signOutLocal(); render(); }
  return { status: res.status, body };
}

/* apply merged data to this device; returns true if anything here changed */
let applying = false;
function apply(merged) {
  let changed = false; applying = true;
  try { SYNC.forEach((k) => { const cur = read(k, undefined); if (!eq(cur, merged[k])) { write(k, merged[k]); changed = true; } }); } finally { applying = false; }
  if (changed && window.DT_THEME) DT_THEME.apply();
  return changed;
}

let busy = null, again = false;
async function sync(opts = {}) {
  const a = acct(); if (!a || !url()) return false;
  if (busy) { again = true; return busy; }
  busy = (async () => {
    let changed = false;
    try {
      let server, version;
      let base = a.base || {}; const local = snapshot();
      if (opts.pull || !Number.isInteger(a.version)) {
        const r = await api('/sync'); if (r.status !== 200) throw new Error(r.body.error || r.status); server = r.body.data; version = r.body.version;
        if (Number.isInteger(a.version) && version < a.version) base = {}; // the account was deleted and made again elsewhere: start fresh, don't treat old progress as cleared
      }
      else { if (eq(local, base)) return false; server = base; version = a.version; } // nothing new here and no pull asked: skip the read
      for (let tries = 0; tries < 4; tries++) {
        const merged = merge3(base, snapshot(), server);
        if (eq(merged, server) && version > 0) { changed = apply(merged) || changed; save({ base: merged, version }); break; }
        const r = await api('/sync', { method: 'PUT', body: { data: merged, version }, keepalive: opts.keepalive });
        if (r.status === 200) { changed = apply(merged) || changed; save({ base: merged, version: r.body.version }); break; }
        if (r.status === 409) { server = r.body.data; version = r.body.version; continue; } // another device saved first: merge with theirs
        throw new Error(r.body.error || r.status);
      }
      save({ last: Date.now(), error: '' });
    } catch (e) { console.warn('sync', e); save({ error: String(e.message || e) }); }
    return changed;
  })();
  const out = await busy; busy = null;
  if (again) { again = false; setTimeout(() => sync(), 0); }
  renderStatus();
  return out;
}
function save(patch) { const a = acct(); if (a) write(ACC, Object.assign(a, patch)); }

/* sync shortly after progress changes, and before the page goes away */
let timer = 0;
const schedule = () => { if (applying || !acct()) return; clearTimeout(timer); timer = setTimeout(() => sync(), 4000); };
const SP = Storage.prototype, setI = SP.setItem, remI = SP.removeItem;
SP.setItem = function (k, v) { setI.call(this, k, v); if (this === LS && SYNC.includes(k)) schedule(); };
SP.removeItem = function (k) { remI.call(this, k); if (this === LS && SYNC.includes(k)) schedule(); };
window.addEventListener('online', () => { if (acct()) sync(); }); // back on the internet: save what was done without it
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); timer = 0; sync({ keepalive: true }); } });

/* ---- signing in ---- */
const loadScript = (src) => new Promise((ok, no) => { if (document.querySelector('script[src="' + src + '"]')) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.append(s); });
let SL = null;
async function nativeLogin(provider) {
  if (!SL) {
    SL = C.Plugins.SocialLogin;
    if (!SL) throw new Error('Sign-in is not available in this version of the app.');
    await SL.initialize({
      google: { webClientId: CONFIG.googleWeb, iOSClientId: CONFIG.googleIOS, iOSServerClientId: CONFIG.googleWeb, mode: 'online' },
      apple: platform === 'android' ? { clientId: CONFIG.appleServices, redirectUrl: url() + '/apple/callback', useProperTokenExchange: true } : { clientId: 'com.ranovalabs.drivetheory', useProperTokenExchange: true },
    });
  }
  const r = await SL.login(provider === 'google' ? { provider, options: {} } : { provider, options: { scopes: ['email', 'name'] } });
  const res = r && r.result || {}, p = res.profile || {};
  // Apple's one-time code lets the server cancel Sign in with Apple if the account is ever deleted (Android does this in /apple/callback)
  return { idToken: res.idToken, code: provider === 'apple' ? res.authorizationCode || '' : '', name: p.name || [p.givenName, p.familyName].filter(Boolean).join(' ') };
}
async function googleWeb(slot) {
  await loadScript('https://accounts.google.com/gsi/client');
  google.accounts.id.initialize({ client_id: CONFIG.googleWeb, ux_mode: 'popup', callback: (r) => finish('google', { idToken: r.credential }) });
  google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 260 });
}
async function appleWeb() {
  await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_GB/appleid.auth.js');
  AppleID.auth.init({ clientId: CONFIG.appleServices, scope: 'name email', redirectURI: CONFIG.appleReturn, usePopup: true });
  const r = await AppleID.auth.signIn(), n = r.user && r.user.name;
  return { idToken: r.authorization && r.authorization.id_token, code: r.authorization && r.authorization.code, name: n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : '' };
}
async function signIn(provider) {
  setMsg('Signing in…');
  try {
    let got;
    if (provider === 'test') got = { idToken: LS.getItem('dt-account-test-sub') || 'tester', name: 'Test learner' };
    else if (native) got = await nativeLogin(provider);
    else if (provider === 'apple') got = await appleWeb();
    if (!got || !got.idToken) throw new Error('cancelled');
    await finish(provider, got);
  } catch (e) {
    const m = String(e && (e.message || e.error) || e);
    setMsg(navigator.onLine === false || /Could not load/.test(m) ? 'That didn’t work. Please check your connection and try again.' : /cancel|closed|1001|popup_closed|user/i.test(m) ? '' : 'Sign-in didn’t work. Please try again.');
    console.warn('sign in', e);
  }
}
async function finish(provider, got) {
  setMsg('Signing in…');
  const r = await api('/auth', { method: 'POST', body: { provider, idToken: got.idToken, code: got.code || undefined } });
  if (r.status !== 200) { setMsg(r.status ? 'Sign-in didn’t work. Please try again.' : 'That didn’t work. Please check your connection and try again.'); return; }
  const u = r.body.user, last = read(LAST, null), same = last && last.uid === u.id;
  // same account as last time on this device: carry on from where it left off, so nothing is counted twice
  write(ACC, { token: r.body.token, user: { id: u.id, provider, name: got.name || u.name || '', email: u.email || '' }, base: same ? last.base : {}, version: same ? last.version : undefined });
  setMsg('');
  const [changed] = await Promise.all([sync({ pull: true }), window.DT_PLAN && DT_PLAN.refresh()]); // a purchase on this phone joins the account, and the account's purchase unlocks this device
  render();
  if (changed && /index\.html$|\/$/.test(location.pathname)) location.reload();
}
function signOutLocal() {
  const a = acct(); if (a) write(LAST, { uid: a.user.id, base: a.base, version: a.version });
  LS.removeItem(ACC);
  if (SL && a) SL.logout({ provider: a.user.provider }).catch(() => {});
}
async function signOut() { clearTimeout(timer); await sync(); signOutLocal(); render(); }
async function deleteAccount() {
  if (!confirm(tr('Delete your account and the progress saved in it? Your progress stays on this device.'))) return;
  const r = await api('/account/delete', { method: 'POST' });
  if (r.status !== 200) { alert(tr('That didn’t work. Please check your connection and try again.')); return; }
  LS.removeItem(ACC); LS.removeItem(LAST); render();
}

/* ---- the card at the top of Your progress ---- */
let box = null;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const G_ICON = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
const A_ICON = '<svg viewBox="0 0 170 170" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M150 130c-3 7-6 13-10 19-5 8-10 13-13 16-5 5-11 7-17 7-4 0-9-1-15-4-6-2-11-4-16-4-5 0-11 1-17 4-6 2-11 4-14 4-6 0-12-2-17-8-4-3-9-9-14-17C11 138 7 128 3 117 0 106-1 95-1 84c0-12 3-23 8-31 4-7 10-13 17-17 7-4 15-6 23-6 4 0 10 1 17 4s12 4 14 4c2 0 7-2 16-5 8-3 15-4 21-3 16 1 28 7 36 19-14 9-21 21-21 37 0 12 5 23 13 31 4 4 9 7 14 9-1 3-2 6-4 9zM119 3c0 9-3 18-10 26-8 10-18 15-29 14v-3c0-9 4-18 11-26 3-4 8-7 13-10 5-2 10-4 15-4v3z"/></svg>';
function card() {
  const a = acct();
  if (a) {
    const who = a.user.name || a.user.email || '';
    return `<p class="acct-who"><b>${a.user.provider === 'apple' ? 'Signed in with Apple' : a.user.provider === 'google' ? 'Signed in with Google' : 'Signed in (test)'}</b>${who ? `<br><span class="acct-name" data-noi18n>${esc(who)}</span>` : ''}</p>
      <p class="note" id="acctStatus"></p>
      <div class="acct-btns"><button class="btn" id="acctSync" type="button">Sync now</button><button class="btn sec" id="acctOut" type="button">Sign out</button></div>
      <p class="note">Your progress and settings are saved to your account, so they are the same on the website and in the app on every phone you sign in on.</p>
      <button class="acct-del" id="acctDel" type="button">Delete my account</button>`;
  }
  return `<p class="note">Sign in to keep your progress on every device: the website, your phone and a new phone. Without an account, progress stays on this device only.</p>
    <div class="acct-btns">
      ${native || !CONFIG.googleWeb ? `<button class="acct-g" id="acctG" type="button">${G_ICON}<span>Continue with Google</span></button>` : '<div id="acctGslot"></div>'}
      <button class="acct-a" id="acctA" type="button">${A_ICON}<span>Continue with Apple</span></button>
      ${testMode() ? '<button class="btn sec" id="acctT" type="button">Test sign-in</button>' : ''}
    </div>
    <p class="note" id="acctMsg" role="status"></p>
    <p class="note">We keep only your progress and an account number from Google or Apple: no password, and your name and email stay on your device. <a href="${location.pathname.indexOf('/lessons/') >= 0 ? '' : 'lessons/'}privacy.html">Privacy</a></p>`;
}
/* the Sign in button in the top bar of every page (your initial and first name once signed in); both go to the account card */
let chip = null;
function renderChip() {
  if (!chip) return;
  const a = acct(), who = a && String(a.user.name || a.user.email || '').trim();
  chip.className = 'acct-chip' + (a ? ' in' : '');
  chip.innerHTML = !a ? 'Sign in' : who ? `<b data-noi18n>${esc([...who][0].toUpperCase())}</b><span data-noi18n>${esc(who.split(/[\s@]/)[0])}</span>` : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.4-8 5.5V21h16v-1.5c0-3.1-3.6-5.5-8-5.5z"/></svg>';
  if (a) chip.setAttribute('aria-label', 'Your account'); else chip.removeAttribute('aria-label');
}
function mountChip() {
  const bar = document.querySelector('.topbar .wrap'); if (!bar || !url()) return;
  chip = document.createElement('a'); chip.href = (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'index.html#account';
  if (document.getElementById('account')) chip.setAttribute('href', '#account');
  (bar.querySelector('.tb-tools') || bar).append(chip); renderChip();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountChip); else mountChip();

function setMsg(t) { const m = document.getElementById('acctMsg'); if (m) m.textContent = t; }
function ago(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'Synced just now' : m < 60 ? 'Synced {0} min ago'.replace('{0}', m) : 'Synced at ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
function renderStatus() {
  const s = document.getElementById('acctStatus'), a = acct(); if (!s || !a) return;
  s.textContent = a.error ? 'Couldn’t sync: check your connection. Your progress is safe on this device.' : a.last ? ago(a.last) : 'Syncing…'; // page text: js/i18n.js translates it
}
function render() {
  renderChip(); if (window.DT_PLAN) DT_PLAN.card();
  if (!box) return;
  box.innerHTML = card();
  const pn = document.getElementById('progNote'); // the line under Your progress
  if (pn) pn.textContent = acct() ? 'Lesson quizzes, practice rounds and mock tests all count.' : 'Saved on this device only. Lesson quizzes, practice rounds and mock tests all count.';
  const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = (ev) => { ev.preventDefault(); f(); }; };
  const ready = { google: native && !!CONFIG.googleWeb && (platform !== 'ios' || !!CONFIG.googleIOS), apple: platform === 'ios' || !!CONFIG.appleServices };
  on('acctG', () => (ready.google ? signIn('google') : setMsg('Sign-in isn’t switched on yet.')));
  on('acctA', () => (ready.apple ? signIn('apple') : setMsg('Sign-in isn’t switched on yet.')));
  on('acctT', () => signIn('test'));
  on('acctSync', async () => { const b = document.getElementById('acctSync'); b.disabled = true; const ch = await sync({ pull: true }); b.disabled = false; if (ch) location.reload(); });
  on('acctOut', signOut); on('acctDel', deleteAccount);
  const slot = document.getElementById('acctGslot'); if (slot) googleWeb(slot).catch((e) => { console.warn('google', e); setMsg('That didn’t work. Please check your connection and try again.'); });
  renderStatus();
}

window.DT_ACCOUNT = {
  enabled: () => !!url(),
  signedIn: () => !!acct(),
  user: () => (acct() || {}).user || null,
  api,
  mount(before) {
    if (!url()) return;
    const h = document.createElement('h3'); h.textContent = 'Your account'; h.id = 'account';
    box = document.createElement('div'); box.className = 'settings account';
    before.before(h, box); render(); if (window.DT_PLAN) DT_PLAN.mount(box);
    if (location.hash === '#account') window.addEventListener('load', () => h.scrollIntoView());
  },
  sync, merge3, snapshot, // merge3/snapshot exposed for tests
};

/* on every page: pull other devices' changes now and then (at most every 30 seconds), push ours */
if (acct() && url()) {
  const a = acct(), pull = !a.last || Date.now() - a.last > 30000;
  window.addEventListener('load', () => sync({ pull }).then((ch) => { if (ch && document.getElementById('prog') && !sessionStorage.getItem('dt-sync-reloaded')) { sessionStorage.setItem('dt-sync-reloaded', '1'); location.reload(); } else sessionStorage.removeItem('dt-sync-reloaded'); }));
}
})();
