/* Hazard perception practice page. Click (or tap, or press Space) when you see a hazard developing.
 * Scoring follows the DVSA idea: each hazard's window is split into five parts, worth 5, 4, 3, 2 and 1;
 * your first click inside the window counts. Clicking too often (a pattern, or constant clicking) scores 0 for the clip. */
(function () {
'use strict';
const P = window.P = new DT.Player('#player'); P._auto = false; P.cleanDriver = true; // clear windscreen view, like the real test
const box = document.getElementById('hp'), wrap = document.querySelector('.player');
wrap.classList.add('hp', 'hp-idle');
const bar = document.createElement('div'); bar.className = 'hp-bar'; wrap.querySelector('.stagebox').after(bar);
const over = document.createElement('div'); over.className = 'hp-over'; P.vp.append(over);
const toast = document.createElement('div'); toast.className = 'hp-toast'; P.vp.append(toast);
const BEST = 'dt-hp-best', MAX_CLICKS = 12;
const best = JSON.parse(localStorage.getItem(BEST) || '{}');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let run = null, results = {}, queue = [];

P.setScenarios(HP_CLIPS); P.pause();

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

/* ---- running a clip ---- */
function start(id) {
  window.HP_REVEAL = false; review = null; toast.classList.remove('on'); P.load(id); P.pause(); P.setCam('driver'); P.seek(0);
  run = { id, clicks: [], state: 'count' }; wrap.classList.remove('hp-idle', 'hp-review'); wrap.classList.add('hp-test');
  bar.innerHTML = ''; box.innerHTML = `<p class="section-note">Clip: <b>${esc(P.def.title)}</b>. Click the scene (or tap, or press Space) as soon as you see a hazard starting to develop.</p>`;
  let n = 3; over.textContent = n; over.style.display = 'grid';
  const iv = setInterval(() => { n--; if (n > 0) { over.textContent = n; return; } clearInterval(iv); over.style.display = 'none'; run.state = 'play'; P.play(); }, 800);
  P.vp.scrollIntoView({ block: 'center' });
}
function click() {
  if (!run || run.state !== 'play') return; const t = P.t; run.clicks.push(t);
  const f = document.createElement('span'); f.className = 'flag'; f.textContent = '⚑'; f.style.left = (t / P.dur * 100) + '%'; bar.append(f);
}
P.vp.addEventListener('pointerdown', (e) => { if (!run || run.state === 'review' || wrap.classList.contains('hp-idle')) return; e.stopPropagation(); e.preventDefault(); click(); }, true);
P.vp.addEventListener('wheel', (e) => { if (run && run.state !== 'review') { e.stopPropagation(); e.preventDefault(); } }, { capture: true, passive: false });
window.addEventListener('keydown', (e) => { if (run && run.state === 'play' && (e.code === 'Space' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); click(); } }, true);
setInterval(() => { if (run && run.state === 'play' && !P.playing && P.t >= P.dur - 0.01) finish(); }, 100);

/* ---- review replays: notes pop up as the hazard starts and at each of your clicks ---- */
let review = null, toastT = 0;
function note(html, ms) { toast.innerHTML = html; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), ms || 1800); }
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
  const pts = sc.reduce((a, b) => a + b.pts, 0); results[run.id] = { pts, max: hz.length * 5 };
  if (!(best[run.id] >= pts)) { best[run.id] = pts; localStorage.setItem(BEST, JSON.stringify(best)); }
  if (window.PROG && PROG.hazardScores) PROG.hazardScores(sc.map(x => x.pts));
  run.state = 'review'; wrap.classList.remove('hp-test'); wrap.classList.add('hp-review');
  // show each window's five scoring bands and your clicks
  bar.innerHTML = hz.map(h => { const w = (h.t1 - h.t0) / 5; return [0, 1, 2, 3, 4].map(k => `<span class="band b${5 - k}" style="left:${(h.t0 + k * w) / P.dur * 100}%;width:${w / P.dur * 100}%" title="${5 - k} points"></span>`).join(''); }).join('')
    + run.clicks.map(t => `<span class="flag" style="left:${t / P.dur * 100}%">⚑</span>`).join('');
  const next = queue.length ? queue[0] : null;
  box.innerHTML = `<div class="hp-result"><div class="big">${pts} / ${hz.length * 5}</div>${ch ? `<p class="bad">${esc(ch)}</p>` : ''}
    ${hz.map((h, i) => `<p><b>Hazard${hz.length > 1 ? ' ' + (i + 1) : ''}:</b> ${esc(h.what)} — ${sc[i].pts ? `you clicked ${sc[i].at.toFixed(1)} s in, <b>${sc[i].pts} point${sc[i].pts > 1 ? 's' : ''}</b>.` : ch ? '<b>0 points</b>.' : 'no click inside the scoring window, <b>0 points</b>.'}</p>`).join('')}
    <p class="section-note">The coloured bar under the scene shows each scoring window: green 5 points down to red 1. Your clicks are the flags.</p></div>
    <div class="mock-nav hp-nav"><button class="btn sec" id="watch">Watch again, hazard marked</button><button class="btn sec" id="above">Watch from above</button><button class="btn sec" id="when">Show when to click</button>${next ? `<button class="btn" id="next">Next clip →</button>` : `<button class="btn" id="list">See all my scores</button>`}</div>`;
  review = { hz, clicks: run.clicks.slice(), ch, last: 0 };
  box.querySelector('#watch').onclick = () => replay('driver');
  box.querySelector('#above').onclick = () => replay('above');
  box.querySelector('#when').onclick = showWhen;
  const nb = box.querySelector('#next'); if (nb) nb.onclick = () => start(queue.shift());
  const lb = box.querySelector('#list'); if (lb) lb.onclick = list;
}

/* ---- clip list and totals ---- */
function list() {
  run = null; queue = []; review = null; window.HP_REVEAL = false; P.pause(); toast.classList.remove('on'); wrap.classList.remove('hp-test', 'hp-review'); wrap.classList.add('hp-idle'); bar.innerHTML = '';
  const done = Object.keys(results), got = done.reduce((a, k) => a + results[k].pts, 0), max = done.reduce((a, k) => a + results[k].max, 0);
  box.innerHTML = `
    <div class="mock-nav"><button class="btn" id="test">Start a test: 14 clips</button> <button class="btn sec" id="all">Play all ${HP_CLIPS.length} clips</button></div>
    <div class="grid hp-list">${HP_CLIPS.map(c => `<div class="card"><h3>${esc(c.title)}</h3>
      <p>${results[c.id] ? `This time: <b>${results[c.id].pts} / ${results[c.id].max}</b>` : 'Not tried yet this visit.'}${best[c.id] !== undefined ? ` · Best: ${best[c.id]}` : ''}</p>
      <div class="meta"><button class="btn sec small" data-id="${c.id}">Start this clip</button></div></div>`).join('')}</div>
    ${max ? `<p class="section-note">Total this visit: <b>${got} / ${max}</b>${max >= 75 ? ` — about <b>${Math.round(got / max * 75)} / 75</b> on the real test’s scale, where the pass mark is 44.` : ''}</p>` : ''}`;
  box.querySelector('#all').onclick = () => { queue = HP_CLIPS.map(c => c.id); start(queue.shift()); };
  // like the real test: 14 clips and 15 hazards (the two-hazard country clip is always in), in a random order
  box.querySelector('#test').onclick = () => { for (const k in results) delete results[k]; const mix = (a) => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); queue = mix(['country'].concat(mix(HP_CLIPS.map(c => c.id).filter(id => id !== 'country')).slice(0, 13))); start(queue.shift()); };
  box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => start(b.dataset.id));
}
list();
})();
