/* Hazard perception practice page. Click (or tap, or press Space) when you see a hazard developing.
 * Scoring follows the DVSA idea: each hazard's window is split into five parts, worth 5, 4, 3, 2 and 1;
 * your first click inside the window counts. Clicking too often (a pattern, or constant clicking) scores 0 for the clip. */
VIEW.player('hp hp-idle', function (P) {
'use strict';
P._auto = false; P.cleanDriver = true; // clear windscreen view, like the real test
P.fixedCam = true; // no dragging or zooming the view, in the test or the replays: the real clips can't be moved
const box = document.getElementById('hp'), wrap = document.querySelector('.player');
const bar = document.createElement('div'); bar.className = 'hp-bar'; wrap.querySelector('.stagebox').after(bar);
const over = document.createElement('div'); over.className = 'hp-over'; P.vp.append(over);
const toast = document.createElement('div'); toast.className = 'hp-toast'; P.vp.append(toast);
const back = document.createElement('button'); back.type = 'button'; back.className = 'hp-back'; back.setAttribute('aria-label', 'Back'); back.innerHTML = VIEW.icon('left', 24); P.vp.append(back);
const BEST = 'dt-hp-best', MAX_CLICKS = 12;
const best = JSON.parse(localStorage.getItem(BEST) || '{}');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let run = null, results = {}, queue = [], tour = null, total = null; // tour: the clips of the test being taken; total: the finished test whose total the list shows on top
const PLAN = window.DT_PLAN || { clip: () => true, free: () => false }, open = (id) => PLAN.clip(HP_CLIPS.findIndex((c) => c.id === id));

P.setScenarios(HP_CLIPS); P.pause();
/* in full screen the clip list and the results sit beside the scene, so a whole test can be done without leaving it */
P.onfull = (on) => { if (on) wrap.querySelector('.stagebox').append(box); else document.querySelector('.v-lesson').after(box); };

/* ---- scoring ---- */
function cheat(clicks) {
  if (clicks.length > MAX_CLICKS) return 'You clicked ' + clicks.length + ' times — clicking constantly scores zero.';
  for (let i = 0; i + 4 < clicks.length; i++) if (clicks[i + 4] - clicks[i] < 2.5) return 'Five clicks in under 2½ seconds counts as a pattern, which scores zero.';
  return null;
}
function score(hz, clicks) {
  const c = clicks.find(t => t >= hz.t0 && t <= hz.t1); if (c === undefined) return { pts: 0, at: null };
  return { pts: 5 - Math.min(4, Math.floor((c - hz.t0) / ((hz.t1 - hz.t0) / 5))), at: c };
}
window.HP_SCORE = { score, cheat }; // exposed for testing

/* ---- back to the clips: the arrow on the result, or the phone's own Back ---- */
let listY = 0;
const inClip = () => !!(history.state && history.state.dtClip);
function leave() { if (inClip()) history.back(); else { list(); if (!total) scrollTo(0, listY); } } // going back runs the line below
window.addEventListener('popstate', () => {
  if (inClip()) { if (!run) history.back(); } // the clip was already closed (in full screen)
  else if (run && !history.state) { list(); if (!total) requestAnimationFrame(() => scrollTo(0, listY)); }
});
if (inClip()) history.replaceState(null, ''); // after a reload no clip is open
back.onclick = leave;

/* ---- running a clip ---- */
function start(id) {
  if (!open(id)) { if (run) list(); PLAN.ask('clip'); return; }
  total = null; if (!run) { listY = scrollY; if (!history.state) history.pushState({ dtClip: 1 }, ''); }
  window.HP_REVEAL = false; review = null; toast.classList.remove('on'); P.pause();
  const me = run = { id, clicks: [], state: 'load' }; wrap.classList.remove('hp-idle', 'hp-review'); wrap.classList.add('hp-test');
  bar.innerHTML = ''; box.innerHTML = `<p class="hp-now"><b>${esc(HP_CLIPS.find((c) => c.id === id).title)}</b></p>`;
  over.textContent = '…'; over.style.display = 'grid'; P.vp.scrollIntoView({ block: 'center' });
  DT.afterPaint(() => { if (run !== me) return; P.load(id); P.pause(); P.setCam('driver'); P.seek(0); me.state = 'count'; count(me); }); // the answer to the tap shows first, then the clip is built
}
function count(me) {
  let n = 3; over.textContent = n;
  const iv = setInterval(() => { n--; if (n > 0) { over.textContent = n; return; } clearInterval(iv); if (run !== me) return; over.style.display = 'none'; me.state = 'play'; P.play(); }, 800);
}
function click() {
  if (!run || run.state !== 'play') return; const t = P.t; run.clicks.push(t);
  const f = document.createElement('span'); f.className = 'flag'; f.textContent = '⚑'; f.style.left = (t / P.dur * 100) + '%'; bar.append(f);
}
P.vp.addEventListener('pointerdown', (e) => { if (e.target.closest('.fs-btn,.snd-btn,.poster,.hp-back')) return; if (!run || run.state === 'review' || wrap.classList.contains('hp-idle')) return; e.stopPropagation(); e.preventDefault(); click(); }, true);
P.vp.addEventListener('wheel', (e) => { if (run && run.state !== 'review') { e.stopPropagation(); e.preventDefault(); } }, { capture: true, passive: false });
window.addEventListener('keydown', (e) => { if (run && run.state === 'play' && (e.code === 'Space' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); click(); } }, true);
setInterval(() => { if (run && run.state === 'play' && !P.playing && P.t >= P.dur - 0.01) finish(); }, 100);

/* Again and Replay are a new try at the clip, with scoring; "Watch again" and "Watch from above" only show it */
const retry = () => { if (run && run.state === 'review') start(run.id); }, playPause = P.playBtn.onclick;
P.playBtn.onclick = () => { if (!P.playing && P.t >= P.dur - 0.01) retry(); else playPause(); };
P.playBtn.nextElementSibling.onclick = retry;

/* ---- review replays: notes pop up as the hazard starts and at each of your clicks ---- */
let review = null, toastT = 0;
function note(html, ms) { if (window.DT_SOUND) DT_SOUND.say(html.replace('⚑', '')); toast.innerHTML = html; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), ms || 1800); }
function replay(cam) {
  window.HP_REVEAL = true;
  if (cam === 'above') { // closer than the usual bird's eye: just behind and above your car, looking up the road
    const f = () => P.sc.focus;
    P.sc.overview = { target: () => ({ x: f().x + Math.sin(f().h) * 38, z: f().z - Math.cos(f().h) * 38 }), yaw: () => -f().h, pitch: 1.0, dist: 72 };
  }
  P.setCam(cam); P.seek(0); P.snap = true; review.last = 0; P.play();
  P.vp.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
setInterval(() => {
  if (review && over.firstElementChild && (P.playing || P.t < P.dur - 0.05)) { over.textContent = ''; over.style.display = 'none'; } // the points on the picture go once you replay
  if (!review || !P.playing) { if (review) review.last = P.t; return; }
  const a = review.last, b = P.t; review.last = b; if (b < a) return; // a seek backwards
  review.hz.forEach((h, i) => { if (h.t0 > a && h.t0 <= b) note(`<b>Hazard${review.hz.length > 1 ? ' ' + (i + 1) : ''} starts to develop</b>: clicking now scores 5`, 2200); });
  review.clicks.forEach((t) => { if (t > a && t <= b) { const i = review.hz.findIndex(h => t >= h.t0 && t <= h.t1), p = i >= 0 && !review.ch ? score(review.hz[i], [t]).pts : 0; note(`⚑ <b>You clicked</b>${p ? `: ${p} point${p > 1 ? 's' : ''}` : i >= 0 ? '' : ': outside the scoring window'}`, 1500); } });
}, 60);
function showWhen() {
  const h = review.hz[0]; window.HP_REVEAL = true; P.pause(); P.setCam('driver'); P.seek(h.t0 + 0.05); P.snap = true;
  note(`<b>Click about now.</b> ${esc(h.what)}`, 6000);
  P.vp.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function finish() {
  const hz = P.sc.hazards, ch = cheat(run.clicks), sc = hz.map(h => ch ? { pts: 0, at: null } : score(h, run.clicks));
  const pts = sc.reduce((a, b) => a + b.pts, 0); const res = results[run.id] = { pts, max: hz.length * 5 };
  if (tour) { tour.res = tour.res || {}; tour.res[run.id] = tour.res[run.id] || res; } // in a test the first try counts, as in the real one
  if (!(best[run.id] >= pts)) { best[run.id] = pts; localStorage.setItem(BEST, JSON.stringify(best)); }
  if (window.PROG && PROG.hazardScores) PROG.hazardScores(sc.map(x => x.pts));
  run.state = 'review'; wrap.classList.remove('hp-test'); wrap.classList.add('hp-review');
  // show each window's five scoring bands and your clicks
  bar.innerHTML = hz.map(h => { const w = (h.t1 - h.t0) / 5; return [0, 1, 2, 3, 4].map(k => `<span class="band b${5 - k}" style="left:${(h.t0 + k * w) / P.dur * 100}%;width:${w / P.dur * 100}%" title="${5 - k} points"></span>`).join(''); }).join('')
    + run.clicks.map(t => `<span class="flag" style="left:${t / P.dur * 100}%">⚑</span>`).join('');
  over.innerHTML = `<div class="hp-pts"><b>${pts} / ${hz.length * 5}</b><span>Points earned</span></div>`; over.style.display = 'grid';
  const next = queue.length ? queue[0] : null, ended = !next && tour; total = ended || null; // shown however the last clip is left
  box.innerHTML = `<div class="hp-result"><div class="big">${pts} / ${hz.length * 5}</div>${ch ? `<p class="bad">${esc(ch)}</p>` : ''}
    ${hz.map((h, i) => `<p><b>Hazard${hz.length > 1 ? ' ' + (i + 1) : ''}:</b> ${esc(h.what)} — ${sc[i].pts ? `you clicked ${sc[i].at.toFixed(1)} s in, <b>${sc[i].pts} point${sc[i].pts > 1 ? 's' : ''}</b>.` : ch ? '<b>0 points</b>.' : 'no click inside the scoring window, <b>0 points</b>.'}</p>`).join('')}
    <p class="section-note">Green: 5 points. Red: 1 point. ⚑ Your taps.</p></div>
    <div class="mock-nav hp-nav"><button class="btn sec" id="watch">Watch again, hazard marked</button><button class="btn sec" id="above">Watch from above</button><button class="btn sec" id="when">Show when to click</button>${next ? `<button class="btn" id="next">Next clip →</button>` : `<button class="btn" id="list">${ended ? 'See my score' : 'See all my scores'}</button>`}</div>`;
  review = { hz, clicks: run.clicks.slice(), ch, last: 0 };
  if (window.DT_SOUND) DT_SOUND.say(hz.map((h) => esc(h.what) + '.').join(' ').replace(/\.\./g, '.')); // what the hazard was
  box.querySelector('#watch').onclick = () => replay('driver');
  box.querySelector('#above').onclick = () => replay('above');
  box.querySelector('#when').onclick = showWhen;
  const nb = box.querySelector('#next'); if (nb) nb.onclick = () => start(queue.shift());
  const lb = box.querySelector('#list'); if (lb) lb.onclick = leave;
}

/* ---- clip list and totals ---- */
/* the end of a test: all the points together, then each clip's. The full test (75 points) also has the real pass mark */
function totals() {
  const res = total.res, got = total.reduce((a, k) => a + res[k].pts, 0), max = total.reduce((a, k) => a + res[k].max, 0), pass = max === 75 ? got >= 44 : null;
  return `<div class="mock-result ${pass === null ? '' : pass ? 'pass' : 'fail'}" id="total"><div class="big">${got} / ${max}</div><div>Points earned</div>${pass === null ? '' : `<div>${pass ? 'Pass — the pass mark is 44.' : 'Not a pass this time — the pass mark is 44.'}</div>`}
    <ol class="hp-each">${total.map((k) => `<li><span>${esc(HP_CLIPS.find((c) => c.id === k).title)}</span><b>${res[k].pts} / ${res[k].max}</b></li>`).join('')}</ol></div>`;
}
function list() {
  if (window.DT_SOUND) DT_SOUND.hush(); run = null; queue = []; tour = null; review = null; window.HP_REVEAL = false; P.pause(); over.textContent = ''; over.style.display = 'none'; toast.classList.remove('on'); wrap.classList.remove('hp-test', 'hp-review'); wrap.classList.add('hp-idle'); bar.innerHTML = '';
  const done = Object.keys(results), got = done.reduce((a, k) => a + results[k].pts, 0), max = done.reduce((a, k) => a + results[k].max, 0);
  box.innerHTML = `${total ? totals() : ''}
    <div class="picks hp-list">${HP_CLIPS.map((c, i) => `<button type="button" class="pick" data-id="${c.id}"${PLAN.clip(i) ? '' : ' data-locked'}><i>${i + 1}</i><h2>${esc(c.title)}</h2>${best[c.id] !== undefined ? `<b>${best[c.id]} / ${c.id === 'country' ? 10 : 5}</b>` : ''}${PLAN.clip(i) ? '' : PLAN.lock(22)}</button>`).join('')}</div>
    <button class="plain" id="all">Play all ${HP_CLIPS.length} clips</button>
    ${max && !total ? `<p class="section-note">Total this visit: <b>${got} / ${max}</b>${max >= 75 ? ` — about <b>${Math.round(got / max * 75)} / 75</b> on the real test’s scale, where the pass mark is 44.` : ''}</p>` : ''}`;
  box.querySelector('#all').onclick = () => { if (PLAN.free()) { PLAN.ask('clip'); return; } queue = HP_CLIPS.map(c => c.id); tour = queue.slice(); start(queue.shift()); };
  box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => start(b.dataset.id));
  if (total) { const el = box.querySelector('#total'); requestAnimationFrame(() => el.scrollIntoView({ block: 'start' })); }
}
// like the real test: 14 clips and 15 hazards (the two-hazard country clip is always in), in a random order
const test = () => { for (const k in results) delete results[k]; if (PLAN.free()) { queue = HP_CLIPS.slice(0, PLAN.CLIPS_FREE).map((c) => c.id); tour = queue.slice(); start(queue.shift()); return; } const mix = (a) => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); queue = mix(['country'].concat(mix(HP_CLIPS.map(c => c.id).filter(id => id !== 'country')).slice(0, 13))); tour = queue.slice(); start(queue.shift()); };
const poster = VIEW.poster('Start a test'); P.vp.append(poster); poster.onclick = document.getElementById('test').onclick = test;
if (PLAN.free()) document.getElementById('test').textContent = 'Play the 3 free clips';
list();
});
