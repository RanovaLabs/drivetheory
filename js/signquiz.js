/* Road signs quiz: show a sign, pick its meaning from 4. Wrong answers come mostly from signs of the same shape,
 * so you have to read the symbol, not just the shape. A round is 20 signs; then you can retry the ones you missed. */
(function () {
'use strict';
const root = document.getElementById('sq'), BEST = 'dt-signs-best', N = 20, NOW = 'dt-signs-now';
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GROUP = { order: 'Signs giving orders', warn: 'Warning signs', info: 'Information signs' };
const PR = window.PROG || { answer() {}, get: () => null, set() {} };
let R = null;
/* an unfinished quiz is kept on the device, so leaving the page by accident loses nothing */
const ids = (l) => l.map((s) => s.id), signs = (l) => l.map((id) => SIGNS.find((s) => s.id === id));
function keep() { if (R.i || R.picked >= 0) try { localStorage.setItem(NOW, JSON.stringify(Object.assign({}, R, { list: ids(R.list), miss: ids(R.miss), opts: ids(R.opts) }))); } catch (e) { /* storage full */ } }
function unfinished() {
  try { const s = JSON.parse(localStorage.getItem(NOW)); if (!s) return null; const q = Object.assign(s, { list: signs(s.list), miss: signs(s.miss), opts: signs(s.opts) }); return q.list.concat(q.miss, q.opts).every(Boolean) && q.list[q.i] ? q : null; } catch (e) { return null; }
}
const top = () => window.scrollTo(0, root.getBoundingClientRect().top + window.scrollY - 70);

function options(s) {
  const same = shuffle(SIGNS.filter(x => x !== s && x.group === s.group)), other = shuffle(SIGNS.filter(x => x.group !== s.group));
  return shuffle([s].concat(same.slice(0, 2), other.slice(0, 1)));
}
function start() {
  const best = PR.get(BEST, null);
  const row = (id, icon, title, n) => `<button type="button" class="pick" id="${id}">${VIEW.icon(icon, 34)}<div><h2>${title}</h2><p>${n} signs</p></div></button>`;
  document.body.classList.remove('testing'); const u = unfinished();
  root.innerHTML = `<div class="picks">${u ? `<button type="button" class="pick" id="on">${VIEW.icon('round', 34)}<div><h2>Carry on</h2><p><span>Sign <b>${u.i + 1}</b> of ${u.list.length}</span></p></div></button>` : ''}${row('go', 'circle', 'Start the quiz', N)}${row('every', 'warn', 'Every sign', SIGNS.length)}</div>
    ${best ? `<p class="v-best"><span>Road signs quiz (best)</span> <b>${best.score} / ${N}</b></p>` : ''}`;
  if (u) root.querySelector('#on').onclick = () => { document.body.classList.add('testing'); R = u; render(); top(); };
  root.querySelector('#go').onclick = () => begin(shuffle(SIGNS).slice(0, N));
  root.querySelector('#every').onclick = () => begin(shuffle(SIGNS));
}
function begin(list) { document.body.classList.add('testing'); R = { list, i: 0, ok: 0, miss: [], picked: -1, opts: options(list[0]) }; render(); top(); }
function render() {
  const s = R.list[R.i], p = R.picked, done = p >= 0; keep();
  root.innerHTML = `<div class="mock-bar"><span>Sign <b>${R.i + 1}</b> of ${R.list.length}</span><span>Score: ${R.ok}</span></div>
    <div class="sq-card"><div class="sq-sign">${s.svg}</div>
      <div class="quiz q mock-q"><div class="qt">What does this sign mean?</div>
        ${R.opts.map((o, k) => `<label class="${done ? (o === s ? 'right' : k === p ? 'wrong' : '') : ''}"><input type="radio" name="o" value="${k}" ${p === k ? 'checked' : ''} ${done ? 'disabled' : ''}>${esc(o.meaning)}</label>`).join('')}
        ${done ? `<div class="explain">${R.opts[p] === s ? '✔ Correct.' : '✘ Not quite: it means “' + esc(s.meaning) + '”.'} ${esc(s.note)}</div>` : ''}
      </div></div>
    <div class="mock-nav"><button class="btn" id="next" ${done ? '' : 'disabled'}>${R.i < R.list.length - 1 ? 'Next sign →' : 'See my score'}</button></div>`;
  root.querySelectorAll('input[name=o]').forEach(inp => inp.onchange = () => {
    if (R.picked >= 0) return; R.picked = +inp.value; const ok = R.opts[R.picked] === s;
    if (ok) R.ok++; else R.miss.push(s);
    PR.answer({ lesson: 'signs', q: 'Sign: ' + s.meaning, noReview: true }, ok); render(); root.querySelector('.explain').scrollIntoView({ block: 'nearest' });
  });
  root.querySelector('#next').onclick = () => { if (R.i < R.list.length - 1) { R.i++; R.picked = -1; R.opts = options(R.list[R.i]); render(); top(); } else finish(); };
}
function finish() {
  localStorage.removeItem(NOW);
  const n = R.list.length;
  if (n === N || n === SIGNS.length) { const b = PR.get(BEST, null), sc = Math.round(R.ok / n * N); if (!b || sc > b.score) PR.set(BEST, { score: sc, date: new Date().toLocaleDateString('en-GB') }); if (PR.soon) PR.soon(); }
  root.innerHTML = `<div class="mock-result ${R.ok === n ? 'pass' : ''}"><div class="big">${R.ok} / ${n}</div><div>${R.ok === n ? 'Every sign right.' : 'Have a look at the ones you missed below.'}</div></div>
    ${R.miss.length ? `<div class="sq-grid">${R.miss.map(s => `<div class="sq-item">${s.svg}<b>${esc(s.meaning)}</b></div>`).join('')}</div>` : ''}
    <div class="mock-nav">${R.miss.length ? '<button class="btn" id="miss">Try the ones I missed</button>' : ''}<button class="btn ${R.miss.length ? 'sec' : ''}" id="again">New quiz</button><button class="btn sec" id="menu">Back to the start</button></div>`;
  const m = root.querySelector('#miss'); if (m) { const miss = R.miss; m.onclick = () => begin(shuffle(miss)); }
  root.querySelector('#again').onclick = () => begin(shuffle(SIGNS).slice(0, N)); root.querySelector('#menu').onclick = start;
}
document.addEventListener('keydown', (e) => {
  if (!R || !root.querySelector('.sq-card')) return;
  if (/^[1-4]$/.test(e.key)) { const inp = root.querySelectorAll('input[name=o]')[+e.key - 1]; if (inp && !inp.disabled) { inp.checked = true; inp.dispatchEvent(new Event('change')); } }
  else if (e.key === 'Enter' || e.key === 'ArrowRight') { const b = root.querySelector('#next'); if (b && !b.disabled) b.click(); }
});
document.getElementById('gallery').innerHTML = Object.keys(GROUP).map(g => `<h3>${GROUP[g]}</h3><div class="sq-grid">${SIGNS.filter(s => s.group === g).map(s => `<div class="sq-item">${s.svg}<b>${esc(s.meaning)}</b>${s.note ? `<small>${esc(s.note)}</small>` : ''}</div>`).join('')}</div>`).join('');
window.SQ = { begin, get state() { return R; } };
start();
})();
