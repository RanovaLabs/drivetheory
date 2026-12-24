/* "Unlock everything": a one-time purchase made in the app. Until then some of it is free: the first lessons, some practice
 * questions a day, one mock test, a few hazard clips and the road signs quiz.
 *
 * Who has everything:
 *   early   had used Drive Theory 3D on this device before there was anything to buy: keeps it all
 *   store   this phone's App Store or Google Play says it was bought (no account needed)
 *   account the signed-in account has the purchase (bought on another phone, or an account older than the purchase):
 *           the server answers (worker/src/plan.js), and this device remembers the answer for when it is offline
 * The limits only apply where it can be bought: in the app once the store has given its price, and on the website when
 * WEB is on. Nobody is ever stopped with no way to go on. They are a fair-use nudge kept on the device, not a lock. */
(function () {
'use strict';
const WEB = true; // the website's free limits: on since the app with the purchase went public (24 December 2026)
const STORES = { play: 'https://play.google.com/store/apps/details?id=com.ranovalabs.drivetheory', apple: '' }; // links to the app's public store pages, shown on the website
const PRODUCT = 'unlock_everything', PRICE = '£4.99', LESSONS_FREE = 5, CLIPS_FREE = 3, DAY = 10, MOCK_AFTER = 10;
const KEY = 'dt-plan', DAYS = 864e5;
const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform()), ios = native && C.getPlatform() === 'ios';
const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
let S = load();
const save = (p) => { S = Object.assign(load(), p); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full */ } };
const test = () => localStorage.getItem('dt-plan-test') === '1'; // shows the limits anywhere, for testing
const A = () => window.DT_ACCOUNT, uid = () => (A() && A().user() ? A().user().id : '');

const on = () => test() || (native ? !!S.price : WEB);
const USED = ['dt-lessons', 'dt-stats', 'dt-days', 'dt-mock-best', 'dt-signs-best', 'dt-hp-best'];
const sells = native && !!(C.Plugins && C.Plugins.NativePurchases); // iPhone 1.0 has nothing to buy, so its users count as early ones later
if (native && !sells) document.documentElement.classList.add('no-buy'); // hides what the privacy page says about buying
if (!S.start && (sells || on())) save({ start: USED.some((k) => localStorage.getItem(k)) ? 'early' : 'new' });
const fromAccount = () => (S.acct && S.acct.paid && S.acct.uid === uid() ? S.acct.why : '');
const why = () => (S.store ? 'bought' : fromAccount() === 'bought' ? 'bought' : S.start === 'early' || fromAccount() ? 'early' : '');
const free = () => on() && !why();

/* ---- what is free ---- */
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const usedToday = () => (S.day === today() ? S.n || 0 : 0);
const P = window.DT_PLAN = {
  on, free, why, CLIPS_FREE,
  lesson: (id) => !free() || LESSONS.findIndex((L) => L.id === id) < LESSONS_FREE,
  clip: (i) => !free() || i < CLIPS_FREE,
  left: () => (free() ? Math.max(0, DAY - usedToday()) : Infinity), // practice questions left today
  count() { const n = usedToday() + 1; save({ day: today(), n }); },
  mock: () => !free() || !S.mock,
  mockAnswered(n) { if (n >= MOCK_AFTER && !S.mock) save({ mock: true }); }, // opening a test and leaving again doesn't use it up
  ask, refresh,
};

/* ---- the phone's store ---- */
const NP = () => (native && C.Plugins && C.Plugins.NativePurchases) || null;
async function fromStore() {
  const np = NP(); if (!np) return;
  try { const r = await np.getProducts({ productIdentifiers: [PRODUCT], productType: 'inapp' }), p = (r.products || [])[0]; if (p && p.priceString) save({ price: p.priceString }); }
  catch (e) { console.warn('store price', e); } // offline, or not on sale here: the last known price stays
  let list; try { list = (await np.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true })).purchases || []; } catch (e) { console.warn('store purchases', e); return; }
  const mine = list.find((p) => p.productIdentifier === PRODUCT && (ios ? !p.revocationDate : String(p.purchaseState) === '1')); // 1 = paid for; 2 = still being paid
  if (mine) {
    save({ store: true, gone: 0 });
    if (!ios && mine.isAcknowledged === false) np.acknowledgePurchase({ purchaseToken: mine.purchaseToken }).catch((e) => console.warn('acknowledge', e)); // or Google refunds it after 3 days
    return { store: ios ? 'apple' : 'google', token: ios ? mine.jwsRepresentation : mine.purchaseToken };
  }
  // not there: refunded, or the store isn't answering properly. Only believe it once it has been missing for 3 days
  if (S.store) { if (!S.gone) save({ gone: Date.now() }); else if (Date.now() - S.gone > 3 * DAYS) save({ store: false, gone: 0 }); }
}
/* ---- the account ---- */
async function fromServer(bought) {
  const u = uid(); if (!u) return;
  const a = S.acct && S.acct.uid === u ? S.acct : {};
  try {
    const r = bought && !(a.paid && a.why === 'bought') ? await A().api('/plan', { method: 'POST', body: bought }) : await A().api('/plan');
    if (r.status === 200 && uid() === u) save({ acct: { uid: u, paid: !!r.body.paid, why: r.body.why || '', at: Date.now() } });
  } catch (e) { console.warn('plan', e); } // offline: the last answer stays
}
let busy = null;
function refresh() {
  if (!busy) busy = (async () => {
    const was = free();
    await fromServer(await fromStore());
    if (!native || S.price) try { sessionStorage.setItem(KEY, Date.now()); } catch (e) { /* none */ } // no price yet: ask again on the next page
    if (was && !free()) { // just unlocked: take the padlocks off, unless the thank-you is showing or a test is under way
      if (!(dlg && dlg.open) && document.querySelector('[data-locked]') && !document.querySelector('.mock-bar,.hp-test') && !document.body.classList.contains('quizzing')) location.reload();
    }
    card();
  })().finally(() => { busy = null; });
  return busy;
}

/* ---- the panel ---- */
const LOCK = '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>';
P.lock = (n) => `<svg class="lock" width="${n || 18}" height="${n || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LOCK}</svg>`;
const REASON = { lesson: 'This lesson is in the full version', day: 'You’ve done today’s 10 free questions', mock: 'You’ve done your free mock test', clip: 'This clip is in the full version' };
const price = () => `<b data-noi18n>${native && S.price ? String(S.price).replace(/[<&]/g, '') : PRICE}</b>`;
let dlg = null;
function say(t) { const m = dlg && dlg.querySelector('#planMsg'); if (m) m.textContent = t; }
function ask(reason) {
  if (dlg) dlg.remove();
  dlg = document.createElement('dialog'); dlg.className = 'plan-dlg'; dlg.setAttribute('aria-labelledby', 'planTitle');
  const I = window.DT_I18N; if (I && !I.both && /^(ar|ur)$/.test(I.lang)) dlg.dir = 'rtl';
  const tick = window.VIEW ? VIEW.icon('check', 24) : '✓', signedIn = !!uid();
  const buy = native ? `<button class="go" id="planBuy" type="button"><span>Unlock everything</span> ${price()}</button>
      <p class="plan-once">Pay once. No subscription.</p>
      <p id="planMsg" role="status"></p>
      <button class="plain" id="planRestore" type="button">Already bought it? Restore</button>`
    : `<p class="plan-price">${price()} <span>Pay once. No subscription.</span></p>
      <ol class="plan-how"><li>Get the app and unlock it there</li><li>Sign in here with the same account</li></ol>
      ${STORES.play ? `<a class="go" href="${STORES.play}" rel="noopener">Google Play</a>` : ''}${STORES.apple ? `<a class="go" href="${STORES.apple}" rel="noopener">App Store</a>` : ''}
      <p id="planMsg" role="status"></p>
      ${signedIn ? '<button class="go alt" id="planCheck" type="button">I’ve bought it</button>' : `<a class="go alt" href="${base}index.html#account" id="planSign">Sign in</a>`}`;
  dlg.innerHTML = `<button class="plan-x" type="button" aria-label="Close">${'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>'}</button>
    ${REASON[reason] ? `<p class="plan-why">${REASON[reason]}</p>` : ''}<h2 id="planTitle">Unlock everything</h2>
    <ul class="plan-list">${['All 23 lessons', 'As many questions and mock tests as you like', 'All 18 hazard clips', 'In the app and on the website'].map((t) => `<li>${tick}<span>${t}</span></li>`).join('')}</ul>
    ${buy}${reason === 'day' ? '<p class="plan-once">Or come back tomorrow for 10 more.</p>' : ''}`;
  document.body.append(dlg);
  const on = (id, f) => { const b = dlg.querySelector('#' + id); if (b) b.onclick = f; };
  dlg.querySelector('.plan-x').onclick = close; dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  on('planBuy', buyIt); on('planRestore', restore); on('planCheck', async () => { say('Checking…'); await refresh(); if (free()) say('Not found yet. In the app, sign in with this same account, then try again.'); else thanks(); });
  on('planSign', (e) => { if (document.getElementById('account')) { e.preventDefault(); shut(); location.hash = '#account'; } });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  if (!ours()) history.pushState({ dtPlan: 1 }, ''); // the phone's Back button closes this, not the page
}
const ours = () => !!(history.state && history.state.dtPlan);
let reload = false;
function shut() { if (dlg) { if (dlg.close) dlg.close(); dlg.remove(); dlg = null; } if (ours()) history.replaceState(null, ''); if (reload) location.reload(); }
function close() { if (ours()) history.back(); else shut(); }
window.addEventListener('popstate', () => { if (dlg && !ours()) shut(); });
if (ours()) history.replaceState(null, ''); // after a reload the panel is closed
function thanks() {
  if (!dlg) return; reload = true;
  const tick = window.VIEW ? VIEW.icon('check', 44) : '✓';
  dlg.innerHTML = `<div class="plan-done">${tick}</div><h2 id="planTitle">Everything is unlocked</h2>${native && !uid() ? `<p>Sign in to use it on the website and your other phones too.</p><a class="go" href="${base}index.html#account">Sign in</a><button class="plain" id="planGo" type="button">Not now</button>` : '<button class="go" id="planGo" type="button">Carry on</button>'}`;
  dlg.querySelector('#planGo').onclick = close;
  const s = dlg.querySelector('a.go'); if (s) s.onclick = (e) => { e.preventDefault(); reload = false; shut(); location.href = s.href; if (document.getElementById('account')) location.reload(); };
}
const setBusy = (b) => { if (dlg) dlg.querySelectorAll('button').forEach((x) => { x.disabled = b; }); };
async function buyIt() {
  const np = NP(); if (!np) { say('This didn’t work. Please try again later.'); return; }
  setBusy(true); say('');
  try { await np.purchaseProduct({ productIdentifier: PRODUCT, productType: 'inapp' }); save({ store: true, gone: 0 }); await refresh(); thanks(); }
  catch (e) {
    const m = ((e && e.code) || '') + ' ' + ((e && e.message) || e); console.warn('buy', m);
    if (/pending/i.test(m)) say('Your payment isn’t finished yet. Everything unlocks as soon as it is.');
    else if (/cancel/i.test(m)) say('');
    else { await refresh(); if (S.store) thanks(); else say('This didn’t work. Please try again later.'); } // it may already be owned
  } finally { setBusy(false); }
}
async function restore() {
  const np = NP(); if (!np) return;
  setBusy(true); say('Checking…');
  try { await np.restorePurchases(); } catch (e) { console.warn('restore', e); }
  await refresh(); setBusy(false);
  if (!free()) thanks(); else say('No purchase found. Use the same Google or Apple account you bought it with.');
}

/* ---- the line on the Progress page, under the account card ---- */
let box = null;
function card() {
  if (!box) return; box.hidden = !on(); if (!on()) return;
  box.innerHTML = free() ? `<button class="go" type="button">${P.lock(22)} <span>Unlock everything</span> ${price()}</button>` : `<p class="plan-have">${window.VIEW ? VIEW.icon('check', 24) : '✓'}<span>${why() === 'early' ? 'You were here early, so everything is free for you' : 'Everything is unlocked'}</span></p>`;
  const b = box.querySelector('button'); if (b) b.onclick = () => ask();
}
P.card = card;
P.mount = (after) => { box = document.createElement('div'); box.className = 'plan-card'; after.after(box); card(); };

if (NP()) NP().addListener('transactionUpdated', () => refresh()); // a payment that finished later, or a refund
/* ask the store and the server now and then: at most every 10 minutes in one visit, and only when there is something to ask */
window.addEventListener('load', () => {
  let last = 0; try { last = +sessionStorage.getItem(KEY) || 0; } catch (e) { /* none */ }
  if (Date.now() - last > 6e5 && (native || (on() && uid()))) refresh();
});
})();
