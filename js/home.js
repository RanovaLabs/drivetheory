/* Home page: today's numbers over the 3D scene, the road of lessons, practice and progress. One view shows at a time,
 * chosen by the address (#home, #lessons, #practice, #progress, or anything inside one of them). */
(function () {
'use strict';
const $ = (id) => document.getElementById(id), S = PROG.settings(), done = PROG.lessons(), R = PROG.readiness(), rd = Math.round(R.overall * 100);

/* today */
(function () {
  const n = PROG.todayCount(), streak = PROG.streak(), dt = PROG.daysToTest();
  $('when').textContent = dt > 1 ? dt + ' days to your test' : dt === 1 ? 'Your test is tomorrow' : dt === 0 ? 'Your test is today: good luck!' : 'Pass your theory test';
  $('setWhen').hidden = dt !== null && dt >= 0;
  $('stats').innerHTML = `<a href="#badges"><b>${streak} ${streak === 1 ? 'day' : 'days'}</b><span>in a row</span></a><a href="#progress"><b>${n} / ${S.goal}</b><span>questions today</span></a><a href="#readiness"><b>${rd}%</b><span>test readiness</span></a>`;
  $('start').textContent = n && n < S.goal ? 'Carry on' : 'Start';
})();

/* the road */
const CAR = '<rect x="-13" y="-22" width="26" height="44" rx="9" fill="#c8202f"/><rect x="-10" y="-11" width="20" height="10" rx="3" fill="#1b2636"/><rect x="-9" y="9" width="18" height="6" rx="2" fill="#1b2636"/><rect x="-10" y="-1" width="20" height="9" rx="2" fill="#e04452"/>';
const TICK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19.500 7"/></svg>';
const road = $('road'), next = LESSONS.findIndex((L) => !done[L.id]), at = next < 0 ? LESSONS.length - 1 : next;
$('roadCount').textContent = LESSONS.filter((L) => done[L.id]).length + ' of ' + LESSONS.length;
let width = 0, place = null;
const open = (L) => !window.DT_PLAN || DT_PLAN.lesson(L.id);
function draw() {
  const W = road.clientWidth; if (!W || W === width) return; width = W;
  const STEP = W < 600 ? 116 : 104, amp = Math.min(W * 0.2, 170), P = LESSONS.map((_, i) => [W / 2 + Math.sin(i * 1.05 + 0.6) * amp, 80 + i * STEP]), H = P[P.length - 1][1] + 110;
  let d = `M${P[0][0]} -20`, a = [P[0][0], -20];
  for (const p of P.concat([[W / 2, H + 20]])) { const m = (a[1] + p[1]) / 2; d += ` C${a[0]} ${m} ${p[0]} ${m} ${p[0]} ${p[1]}`; a = p; }
  let trees = ''; const nt = W < 600 ? 30 : 70;
  for (let i = 0; i < nt; i++) { const span = W < 600 ? 46 : W / 2 - amp - 330, off = 18 + (i * 53) % Math.max(46, span), x = i % 2 ? W - off : off, y = 50 + i * H / nt, r = 13 + i % 3 * 3; trees += `<circle cx="${x + 4}" cy="${y + 5}" r="${r}" fill="#0003"/><circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--tree)"/><circle cx="${x - 3}" cy="${y - 4}" r="${r / 2}" style="fill:var(--tree2)"/>`; }
  road.innerHTML = `<svg class="map" height="${H}" aria-hidden="true">${trees}<path d="${d}" fill="none" stroke="#fff" stroke-width="66"/><path id="roadLine" d="${d}" fill="none" style="stroke:var(--road)" stroke-width="59"/><path d="${d}" fill="none" stroke="#fff" stroke-width="3.500" stroke-dasharray="20 18"/><g id="car">${CAR}</g></svg>` +
    LESSONS.map((L, i) => { const l = P[i][0] > W / 2, x = P[i][0] + (l ? -64 : 64), room = Math.min(W < 600 ? 190 : 260, (l ? x : W - x) - 46), q = done[L.id];
      return `<a class="stop${l ? ' l' : ''}${q ? ' done' : i === next ? ' now' : ''}"${open(L) ? '' : ' data-locked'} href="lessons/${L.id}.html" style="left:${x}px;top:${P[i][1]}px"><i>${q ? TICK : open(L) ? i + 1 : DT_PLAN.lock(22)}</i><span style="max-width:${room}px">${L.title}${q ? `<small>${q.best} / ${q.total}</small>` : i === next ? '<small>Next lesson</small>' : ''}</span></a>`; }).join('');
  const line = $('roadLine'), car = $('car'), len = line.getTotalLength();
  place = (i) => { // i may be between two lessons: the road only ever goes down, so find the point at that height
    const y = 80 + i * STEP; let lo = 0, hi = len; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (line.getPointAtLength(m).y < y) lo = m; else hi = m; }
    const p = line.getPointAtLength(lo), q = line.getPointAtLength(Math.min(len, lo + 3)); car.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90})`);
  };
  place(from);
}
/* after a lesson quiz the car drives on from where it was last seen */
const seen = PROG.get('dt-road', at), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let from = seen < at && !still ? seen : at, moving = false;
if (from === at) PROG.set('dt-road', at);
new ResizeObserver(draw).observe(road);
function drive() { // once the next lesson is on screen
  if (moving || from >= at || !place || document.body.dataset.show !== 'home') return;
  const s = road.querySelectorAll('.stop')[at], r = s.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
  moving = true; PROG.set('dt-road', at);
  const a = from, T = Math.min(2600, 1200 + (at - a) * 300); let t0 = 0;
  const step = (t) => { t0 = t0 || t + 500; const k = Math.max(0, Math.min(1, (t - t0) / T)), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; from = a + (at - a) * e; place(from); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
window.addEventListener('scroll', drive, { passive: true }); window.addEventListener('load', drive);

/* progress */
const col = (p) => (p >= 80 ? 'var(--ok)' : p >= 55 ? 'var(--amber)' : 'var(--bad)');
(function () {
  const ls = done, nDone = LESSONS.filter((L) => ls[L.id]).length, st = PROG.stats(), mock = PROG.get('dt-mock-best', null), signs = PROG.get('dt-signs-best', null);
  const hp = PROG.get('dt-hp-best', {}), hpN = Object.keys(hp).length, hpPts = Object.values(hp).reduce((a, b) => a + b, 0), nm = PROG.mistakes().length, ns = PROG.saved().length;
  const title = (id) => (id === 'signs' ? 'Road signs quiz' : (LESSONS.find((L) => L.id === id) || { title: id }).title);
  const href = (id) => (id === 'signs' ? 'lessons/signs-quiz.html' : 'lessons/' + id + '.html');
  const weak = Object.entries(st).filter(([, s]) => s[1] >= 3).map(([id, s]) => ({ id, ok: s[0], n: s[1], p: s[0] / s[1] })).filter((x) => x.p < 0.85).sort((a, b) => a.p - b.p).slice(0, 4);
  const tile = (big, label, sub, href) => `<a class="prog-tile" ${href ? `href="${href}"` : ''}><div class="big">${big}</div><div>${label}</div>${sub ? `<small>${sub}</small>` : ''}</a>`;
  const el = $('prog'), any = nDone || Object.keys(st).length || mock || hpN || signs;
  el.innerHTML = `<div class="prog-tiles">
    ${tile(nDone + ' / ' + LESSONS.length, 'Lesson quizzes done', '', '#lessons')}
    ${tile(mock ? mock.score + ' / 50' : '–', 'Best mock test', mock ? (mock.score >= 43 ? 'A pass (43 needed)' : '43 needed to pass') : 'Not taken yet', 'lessons/mock.html')}
    ${tile(hpN ? hpPts + ' / ' + (hpN + (hp.country !== undefined ? 1 : 0)) * 5 : '–', 'Hazard clips (best)', hpN ? hpN + ' of ' + HP_COUNT + ' clips tried' : 'Not tried yet', 'lessons/hazard-practice.html')}
    ${tile(signs ? signs.score + ' / 20' : '–', 'Road signs quiz (best)', signs ? signs.date : 'Not tried yet', 'lessons/signs-quiz.html')}
    ${nm ? tile(nm, 'Questions to review', '', 'lessons/mock.html') : ''}
    ${ns ? tile(ns, 'Saved questions', '', 'lessons/search.html') : ''}
  </div>
  ${weak.length ? `<h3>Topics to work on</h3><ul class="prog-weak">${weak.map((w) => `<li><a href="${href(w.id)}">${title(w.id)}</a> — ${w.ok} of ${w.n} right (${Math.round(w.p * 100)}%)</li>`).join('')}</ul>` : ''}
  ${any ? '<p class="prog-actions"><button class="btn small" id="shareProg">Share my progress</button> <button class="btn sec small" id="resetProg">Clear my progress</button></p><div id="shareBox" class="share-box" hidden></div>' : ''}`;
  const sp = $('shareProg');
  if (sp) sp.onclick = () => {
    const box = $('shareBox'), text = PROG.summary();
    const C = window.Capacitor, native = C && C.isNativePlatform && C.isNativePlatform() && ((C.Plugins && C.Plugins.Share) || (C.registerPlugin && C.registerPlugin('Share')));
    const canShare = native || !!navigator.share;
    box.hidden = false;
    box.innerHTML = `<p class="section-note">For a parent, carer or driving instructor. It only includes what is shown below, nothing else from this device.</p><pre></pre>
      <p>${canShare ? '<button class="btn small" id="shSend">Share…</button> ' : ''}<button class="btn sec small" id="shCopy">Copy text</button> <button class="btn sec small" id="shClose">Close</button></p>`;
    box.querySelector('pre').textContent = text;
    const send = $('shSend');
    if (send) send.onclick = async () => { try { if (native) await native.share({ title: 'My theory test progress', text, dialogTitle: 'Share my progress' }); else await navigator.share({ title: 'My theory test progress', text }); } catch (e) { /* cancelled */ } };
    $('shCopy').onclick = async (e) => {
      try { await navigator.clipboard.writeText(text); } catch (err) { const r = document.createRange(); r.selectNodeContents(box.querySelector('pre')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); }
      e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy text'; }, 1500);
    };
    $('shClose').onclick = () => { box.hidden = true; };
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const r = $('resetProg'); if (r) r.onclick = () => { if (confirm(((s) => (window.DT_I18N ? DT_I18N.t(s) : s))('Clear all your saved scores and progress on this device?'))) { PROG.reset(); PROG.set('dt-road', 0); location.reload(); } };
})();

/* readiness, prediction and badges */
(function () {
  function predHtml() {
    const F = PROG.predict(), pc = (x) => Math.round(x * 100), word = (x) => (x >= 0.8 ? 'likely' : x >= 0.5 ? 'about even' : x >= 0.2 ? 'not yet likely' : 'unlikely');
    const part = (name, d, need, max, link, missing) => (d
      ? `<div class="pred-part"><div class="big" style="color:${col(pc(d.chance))}">${pc(d.chance)}%</div><b>${name}</b><small>chance of ${need}+ out of ${max} today (${word(d.chance)}). Expected about ${d.expect} / ${max}.</small></div>`
      : `<div class="pred-part"><div class="big muted">–</div><b>${name}</b><small>${missing} <a href="${link}">Start</a></small></div>`);
    return `<div class="pred"><h3>Pass prediction</h3>
      <div class="pred-grid">
        ${part('Multiple choice', F.mc, 43, 50, 'lessons/mock.html?mode=daily', `Answer at least 40 questions first (${F.answered} so far).`)}
        ${part('Hazard perception', F.hp, 44, 75, 'lessons/hazard-practice.html', `Score at least 5 hazards first (${F.hazards} so far).`)}
        ${F.both !== null ? `<div class="pred-part both"><div class="big" style="color:${col(pc(F.both))}">${pc(F.both)}%</div><b>Both parts</b><small>you need to pass both on the day</small></div>` : ''}
      </div></div>`;
  }
  const prog = $('prog'), rw = document.createElement('div'); rw.className = 'ready-wrap'; rw.id = 'readiness';
  rw.innerHTML = `<div class="ready-top"><div class="ready-dial" style="--p:${rd};--rc:${col(rd)}"><b>${rd}%</b></div><h2 style="margin:0">Test readiness</h2></div>
    ${predHtml()}
    <details><summary>How this is worked out</summary><p>Your recent accuracy in each of the 14 theory test topics, counted fully once you have answered 15 questions in a topic. Aim for 80% or more in every topic.</p>
      <p>An estimate from your recent answers, not a promise. The pass mark is 43 of 50 (86%), so readiness in the low 80s is still borderline. Topics you haven’t practised count as a coin toss, so it rises as you cover all 14. It gets more reliable after a full mock test and all 14 hazard clips.</p></details>
    <ul class="ready-areas">${R.areas.map((a) => { const p = Math.round(a.score * 100), first = a.lessons.slice().sort((x, y) => PROG.lessonScore(x) - PROG.lessonScore(y))[0]; return `<li><a href="${first ? 'lessons/' + first + '.html' : '#areas'}">${a.n}. ${a.name}</a> <small>${a.answered ? Math.round(a.acc * 100) + '% of ' + a.answered : 'not started'}</small><div class="bar"><i style="width:${p}%;background:${col(p)}"></i></div></li>`; }).join('')}</ul>`;
  prog.before(rw);
  const B = PROG.badges(), nb = B.filter((b) => b.got).length; PROG.newBadges(); // shown here, so no toast for these
  const bw = document.createElement('div'); bw.className = 'badges'; bw.id = 'badges';
  bw.innerHTML = `<h3>Badges <small>${nb} of ${B.length}</small></h3><ul>${B.map((b) => `<li class="${b.got ? 'got' : ''}" title="${b.how}"><span class="bi">${b.icon}</span><b>${b.name}</b><small>${b.got ? 'Earned' : b.how}</small></li>`).join('')}</ul>`;
  prog.after(bw);
  if (window.DT_ACCOUNT) DT_ACCOUNT.mount(rw);
  $('areaGrid').innerHTML = AREAS.map((name, i) => `<div class="topic"><h3><span class="n">${i + 1}</span>${name}</h3><ul>${LESSONS.filter((L) => L.area.includes(i + 1)).map((L) => `<li><a href="lessons/${L.id}.html">${L.title}</a></li>`).join('')}</ul></div>`).join('');
})();

/* which view shows */
function route() {
  const id = location.hash.slice(1), el = id && $(id), view = el && el.closest('[data-view]'), name = view ? view.dataset.view : 'home';
  document.body.dataset.show = name;
  document.querySelectorAll('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
  document.querySelectorAll('.topbar nav a[data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === name));
  VIEW.tab(name);
  const det = el && el.closest('details'); if (det) det.open = true;
  draw();
  if (!id) return;
  if (id === 'lessons' && next !== 0) { const s = road.querySelectorAll('.stop')[at]; s.scrollIntoView({ block: 'center' }); } // where you are on the road
  else if (!el || el === view || el.tagName === 'H1') scrollTo(0, 0); else el.scrollIntoView();
}
window.addEventListener('hashchange', route);
document.addEventListener('click', (e) => { const a = e.target.closest('a[href]'); if (a && a.hash && a.hash === location.hash && a.pathname === location.pathname) { e.preventDefault(); route(); } }); // the tab you are already on
route(); window.addEventListener('load', () => { if (location.hash) route(); });
})();
