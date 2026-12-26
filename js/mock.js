/* Mock theory test: 50 questions in 57 minutes, pass mark 43, including a video case study (like the DVSA car theory test).
 * Also: a 10-question practice round, a case study on its own, a round of the questions you got wrong before and one of
 * the questions you saved. The time allowed can be longer (extraTime, % on top), like the extra time some people get.
 * An unfinished test is kept on the device (dt-mock-now), so leaving the page by accident loses nothing.
 * Questions come from every lesson's quiz plus js/questions.js; case studies from js/cases.js play a clip from js/hazclips.js. */
(function () {
'use strict';
const root = document.getElementById('mock');
const show3d = (q) => ((window.SHOWME_MAP || {})[q.lesson] || {})[q.q] ? `<a class="see3d" href="${q.lesson}.html?q=${encodeURIComponent(q.q)}">▶ See it in 3D</a>` : '';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const saveAttr = (q) => (q.case ? '' : ` data-q="${esc(q.q)}"`); // js/save.js puts a ☆ on these; case study questions need their clip
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const BEST = 'dt-mock-best', LAST = 'dt-mock-last', NOW = 'dt-mock-now', OPEN = 'dt-mock-open';
// keep the finished test when a "See it in 3D" link is followed, so Back shows the results again
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('.see3d') || !T || !T.done) return;
  try { sessionStorage.setItem(LAST, JSON.stringify(Object.assign({}, T, { qs: T.qs.map(q => Object.assign({}, q, { case: q.case ? 1 : undefined })) }))); } catch (err) { /* storage full: Back shows the start page */ }
});

/* ---- question bank (js/bank.js) ---- */
/* spread the questions across lessons: a random round-robin over shuffled lessons */
function pick(bank, n) {
  const by = {}; for (const q of bank) (by[q.lesson] = by[q.lesson] || []).push(q);
  const lists = shuffle(Object.values(by)).map(shuffle), out = [];
  while (out.length < n && lists.some(l => l.length)) for (const l of shuffle(lists)) { if (out.length >= n) break; if (l.length) out.push(l.pop()); }
  return out.map(mix);
}
/* shuffle a question's options */
function mix(q) { const order = shuffle(q.options.map((_, i) => i)); return Object.assign({}, q, { options: order.map(i => q.options[i]), answer: order.indexOf(q.answer) }); }
const lessonTitle = (id) => (LESSONS.find(L => L.id === id) || { title: id }).title;
let lastCase = null;
function caseQs(c) {
  if (!c) { const pool = (window.CASES || []).filter(x => x !== lastCase); c = pool[Math.floor(Math.random() * pool.length)]; }
  lastCase = c; return c.qs.map(q => mix(Object.assign({ title: lessonTitle(q.lesson), case: c, noReview: true }, q)));
}
const PLAN = window.DT_PLAN || { left: () => Infinity, count() {}, mock: () => true, mockAnswered() {}, free: () => false };
const PR = window.PROG || { answer() {}, mistakes: () => [], saved: () => [] };
/* time allowed for the full test, in minutes */
const EXTRA = [0, 25, 50, 100], minutes = (x) => Math.floor(57 * (1 + (EXTRA.includes(+x) ? +x : 0) / 100));

/* ---- the case study video, above the questions ---- */
const caseBox = document.createElement('div'); caseBox.className = 'case'; caseBox.hidden = true; root.before(caseBox);
let CP = null, shownCase = null;
function showCase(c) {
  if (!c) { if (!caseBox.hidden) { caseBox.hidden = true; if (CP) CP.pause(); } shownCase = null; return; }
  caseBox.hidden = false; if (shownCase === c) return; shownCase = c;
  if (!CP) {
    caseBox.innerHTML = '<div class="case-head"></div><div id="casePlayer"></div>';
    CP = window.CP = new DT.Player('#casePlayer'); CP._auto = false; CP.cleanDriver = true; CP.setScenarios(HP_CLIPS);
  }
  caseBox.querySelector('.case-head').innerHTML = `<span class="pill ready">Case study</span><h3>${esc(c.title)}</h3><p>${esc(c.intro)} Watch the clip, then answer the 3 questions below. You can watch it again at any time.</p>`;
  CP.load(c.clip); CP.setCam('driver'); CP.seek(0); CP.play();
}

/* ---- screens ---- */
let bank = [], T = null;
/* ---- the unfinished test of each kind: kept after every answer, taken up again at the same question with the same time left ---- */
const day = () => new Date().toDateString();
const kept = () => { try { return JSON.parse(localStorage.getItem(NOW)) || {}; } catch (e) { return {}; } };
const put = (k) => { try { localStorage.setItem(NOW, JSON.stringify(k)); } catch (e) { /* storage full */ } };
const openMode = (m) => { try { if (m) sessionStorage.setItem(OPEN, m); else sessionStorage.removeItem(OPEN); } catch (e) { /* none */ } }; // the one on screen, so Back or a reload returns to it
function keep() {
  if (!T || T.done || !T.ans.some((a) => a >= 0)) return; // nothing to lose yet, so an older unfinished one stays
  const k = kept(); k[T.mode] = { day: day(), qs: T.qs.map((q) => (q.case ? Object.assign({}, q, { case: q.case.title }) : q)), ans: T.ans, flag: T.flag, i: T.i, left: T.full ? Math.max(0, T.end - Date.now()) : 0 };
  put(k);
}
function drop(mode) { const k = kept(); delete k[mode]; put(k); }
function unfinished(mode) {
  const s = kept()[mode]; if (!s || !s.qs || !s.qs.length || (mode === 'daily' && s.day !== day())) return null; // yesterday's session is over
  const qs = s.qs.map((q) => (q.case ? Object.assign({}, q, { case: (window.CASES || []).find((c) => c.title === q.case) }) : q));
  return qs.some((q, k) => s.qs[k].case && !q.case) ? null : Object.assign({}, s, { qs });
}
function resume(mode) {
  const s = unfinished(mode); if (!s) return false;
  if (T) clearInterval(T.timer);
  document.body.classList.add('testing'); sessionStorage.removeItem(LAST); openMode(mode);
  const full = mode === 'full';
  T = { full, mode, qs: s.qs, ans: s.ans, flag: s.flag, i: s.i, end: full ? Date.now() + s.left : 0, done: false };
  if (full) T.timer = setInterval(tick, 500);
  render(); if (T && !T.done) window.scrollTo(0, (T.qs[T.i].case ? caseBox : root).offsetTop - 70);
  return true;
}
window.addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
window.addEventListener('pageshow', (e) => { if (e.persisted && !(T && T.done)) { if (!T || !resume(T.mode)) start(); } }); // the browser kept the page itself: the clock stood still meanwhile
/* today's session: questions due for review first, then new ones from your weakest lessons, up to the daily goal */
function dailyPlan() {
  const byText = new Map(); bank.forEach(q => { if (!byText.has(q.q)) byText.set(q.q, q); });
  const goal = PR.settings().goal, left = goal - PR.todayCount(), size = Math.min(30, left > 0 ? left : 10, PLAN.left() || 30);
  const due = PR.dueList().filter(t => byText.has(t)).map(t => byText.get(t));
  const srs = PR.srs(), score = {}, fresh = shuffle([...byText.values()].filter(q => !srs[q.q]))
    .map(q => ({ q, k: (score[q.lesson] !== undefined ? score[q.lesson] : (score[q.lesson] = PR.lessonScore(q.lesson))) + Math.random() * 0.25 }))
    .sort((a, b) => a.k - b.k).map(x => x.q);
  const d = due.slice(0, size), f = fresh.slice(0, size - d.length);
  return { qs: d.concat(f), due: due.length, fresh: f.length, size, left, goal };
}
function start() {
  document.body.classList.remove('testing');
  const best = JSON.parse(localStorage.getItem(BEST) || 'null'), have = new Set(bank.map(q => q.q)), nm = PR.mistakes().filter(q => have.has(q)).length, ns = PR.saved().filter(q => have.has(q)).length, xt = +PR.settings().extraTime || 0;
  if (T) clearInterval(T.timer); T = null; showCase(null); openMode('');
  const num = (k) => (k === 1 ? '1 question' : k + ' questions');
  const left = {}; ['full', 'daily', 'quick', 'case', 'review', 'saved'].forEach((m) => { left[m] = unfinished(m); });
  const row = (mode, icon, title, what, off) => { const u = left[mode]; if (u) { off = false; what = ['Carry on', `Question <b>${u.i + 1}</b> of ${u.qs.length}`]; } return `<button type="button" class="pick" data-mode="${mode}" ${off ? 'disabled' : ''}>${VIEW.icon(icon, 34)}<div><h2>${title}</h2><p>${what.map((w) => `<span>${w}</span>`).join('')}</p></div>${u || (mode === 'full' ? PLAN.mock() : PLAN.left()) || off ? '' : PLAN.lock(24)}</button>`; };
  const p = dailyPlan();
  root.innerHTML = `<div class="picks">
      ${row('full', 'clock', 'Full mock test', ['50 questions', `<b id="mins">${minutes(xt)} minutes</b>`])}
      ${row('daily', 'check', 'Today’s session', [num(p.qs.length)], !p.qs.length)}
      ${row('quick', 'doc', 'Quick practice', ['10 questions'])}
      ${row('case', 'eye', 'Video case study', ['3 questions'])}
      ${row('review', 'round', 'Review my mistakes', [num(nm)], !nm)}
      ${row('saved', 'star', 'Saved questions', [num(ns)], !ns)}
    </div>
    ${left.full ? '<button type="button" class="go alt" id="anew" style="margin-bottom:28px">Take another mock test</button>' : ''}
    ${PLAN.free() ? `<p class="v-best"><span>Free questions left today</span> <b>${PLAN.left()}</b></p><button type="button" class="go alt" id="unlock" data-locked>${PLAN.lock(22)} <span>Unlock everything</span></button>` : ''}
    ${best ? `<p class="v-best"><span>Best mock test</span> <b>${best.score} / 50</b></p>` : ''}
    <details class="v-more"><summary>Who gets extra time?</summary><p>If you have a reading difficulty, a disability or a health condition, you can ask for more time in the real test. Say so when you book; you will need to send proof. Choose the same time here to practise with it.</p>
      <label class="xtime"><span>Time allowed</span><select id="xtime">${EXTRA.map(x => `<option value="${x}" ${x === xt ? 'selected' : ''}>${minutes(x)} minutes${x ? x === 100 ? ' (double time)' : ` (${x}% extra)` : ' (standard)'}</option>`).join('')}</select></label></details>`;
  root.querySelector('#xtime').onchange = (e) => { PR.setSetting('extraTime', +e.target.value); const m = root.querySelector('#mins'); if (m) m.textContent = minutes(e.target.value) + ' minutes'; };
  const an = root.querySelector('#anew'); if (an) an.onclick = () => begin('full', true);
  const ul = root.querySelector('#unlock'); if (ul) ul.onclick = () => PLAN.ask();
  root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => begin(b.dataset.mode));
}
function begin(mode, anew) {
  if (!anew && resume(mode)) return;
  const full = mode === 'full';
  if (full ? !PLAN.mock() : !PLAN.left()) { if (T) start(); PLAN.ask(full ? 'mock' : 'day'); return; }
  let qs;
  if (full) qs = pick(bank, 47).concat(caseQs());
  else if (mode === 'case') qs = caseQs();
  else if (mode === 'daily') qs = dailyPlan().qs.map(mix);
  else if (mode === 'review' || mode === 'saved') { const m = new Set(mode === 'saved' ? PR.saved() : PR.mistakes()), seen = new Set(); qs = shuffle(bank.filter(q => m.has(q.q) && !seen.has(q.q) && seen.add(q.q))).slice(0, 20).map(mix); }
  else qs = pick(bank, 10);
  if (!full) qs = qs.slice(0, PLAN.left());
  if (!qs.length) return start();
  document.body.classList.add('testing');
  const n = qs.length;
  sessionStorage.removeItem(LAST); openMode(mode);
  T = { full, mode, qs, ans: new Array(n).fill(-1), flag: new Array(n).fill(false), i: 0, end: full ? Date.now() + minutes(PR.settings().extraTime) * 60 * 1000 : 0, done: false };
  if (full) T.timer = setInterval(tick, 500);
  render(); window.scrollTo(0, (qs[0].case ? caseBox : root).offsetTop - 70);
}
function tick() {
  if (!T || T.done) return; const left = Math.max(0, T.end - Date.now()), el = root.querySelector('.mock-timer');
  if (el) { const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60; el.textContent = m + ':' + String(s).padStart(2, '0') + ' left'; el.classList.toggle('low', left < 5 * 60000); }
  if (left <= 0) finish(true);
}
function render() {
  const q = T.qs[T.i], n = T.qs.length, a = T.ans[T.i], reveal = !T.full && a >= 0;
  keep();
  showCase(q.case);
  root.innerHTML = `
    <div class="mock-bar"><span>Question <b>${T.i + 1}</b> of ${n}</span>${T.full ? '<span class="mock-timer"></span>' : ''}
      ${T.full ? `<button class="btn sec small" id="flag">${T.flag[T.i] ? '⚑ Flagged' : '⚐ Flag for review'}</button>` : ''}</div>
    <div class="mock-q quiz q"${saveAttr(q)}>
      ${q.case ? `<div class="case-tag">Case study: ${esc(q.case.title)}</div>` : ''}<div class="qt">${esc(q.q)}</div>
      ${q.options.map((o, k) => `<label class="${reveal ? (k === q.answer ? 'right' : k === a ? 'wrong' : '') : ''}"><input type="radio" name="o" value="${k}" ${a === k ? 'checked' : ''} ${reveal ? 'disabled' : ''}>${esc(o)}</label>`).join('')}
      ${reveal ? `<div class="explain">${a === q.answer ? '✔ Correct. ' : '✘ Not quite. '}${esc(q.explain || '')} <a href="${q.lesson}.html">Lesson: ${esc(q.title)}</a>${a !== q.answer && !q.case ? ' ' + show3d(q) : ''}</div>` : ''}
    </div>
    <div class="mock-nav">
      <button class="btn sec" id="prev" ${T.i === 0 ? 'disabled' : ''}>← Previous</button>
      ${T.i < n - 1 ? `<button class="btn" id="next" ${!T.full && a < 0 ? 'disabled' : ''}>Next →</button>` : `<button class="btn" id="finish" ${!T.full && a < 0 ? 'disabled' : ''}>${T.full ? 'Finish the test' : 'See my score'}</button>`}
    </div>
    ${T.full ? `<div class="mock-grid">${T.qs.map((_, k) => `<button class="${k === T.i ? 'cur ' : ''}${T.ans[k] >= 0 ? 'ans ' : ''}${T.flag[k] ? 'flag' : ''}" data-k="${k}" title="Question ${k + 1}">${k + 1}</button>`).join('')}</div>
      <p class="section-note">Blue: answered · ⚑ orange: flagged · click a number to jump to it. Keys 1–4 choose an answer, ← → move.</p>` : ''}`;
  root.querySelectorAll('input[name=o]').forEach(inp => inp.onchange = () => { if (!T.full && T.ans[T.i] >= 0) return; T.ans[T.i] = +inp.value; if (T.full) PLAN.mockAnswered(T.ans.filter((a) => a >= 0).length); else { PR.answer(q, +inp.value === q.answer); PLAN.count(); } render(); const ex = root.querySelector('.explain'); if (ex) ex.scrollIntoView({ block: 'nearest' }); });
  const on = (id, f) => { const b = root.querySelector('#' + id); if (b) b.onclick = f; };
  on('prev', () => { T.i--; render(); }); on('next', () => { T.i++; render(); }); on('finish', () => finish(false));
  on('flag', () => { T.flag[T.i] = !T.flag[T.i]; render(); });
  root.querySelectorAll('.mock-grid button').forEach(b => b.onclick = () => { T.i = +b.dataset.k; render(); });
  if (T.full) tick();
}
function finish(timeUp, restored) {
  if (T.done) return;
  if (!timeUp && !restored && T.full) {
    const blank = T.ans.filter(a => a < 0).length, flagged = T.flag.filter(Boolean).length;
    if ((blank || flagged) && !confirm([blank && blank + ' question(s) not answered.', flagged && flagged + ' flagged.', 'Finish the test anyway?'].filter(Boolean).map((s) => (window.DT_I18N ? DT_I18N.t(s) : s)).join(' '))) return;
  }
  document.body.classList.add('testing'); T.done = true; clearInterval(T.timer); showCase(null); openMode(''); if (!restored) drop(T.mode);
  if (T.full && !restored) T.qs.forEach((q, k) => { if (T.ans[k] >= 0) PR.answer(q, T.ans[k] === q.answer); else if (!q.noReview) PR.answer(q, false); });
  const n = T.qs.length, score = T.qs.filter((q, k) => T.ans[k] === q.answer).length, pass = T.full ? score >= 43 : null;
  if (T.full && !restored) { const best = JSON.parse(localStorage.getItem(BEST) || 'null'); if (!best || score > best.score) localStorage.setItem(BEST, JSON.stringify({ score, date: new Date().toLocaleDateString('en-GB') })); if (PR.soon) PR.soon(); }
  const per = {}; T.qs.forEach((q, k) => { const p = per[q.lesson] = per[q.lesson] || { title: q.title, id: q.lesson, ok: 0, n: 0 }; p.n++; if (T.ans[k] === q.answer) p.ok++; });
  const rows = Object.values(per).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n);
  const wrong = T.qs.map((q, k) => ({ q, a: T.ans[k] })).filter(x => x.a !== x.q.answer);
  root.innerHTML = `
    <div class="mock-result ${pass === null ? '' : pass ? 'pass' : 'fail'}">
      <div class="big">${score} / ${n}</div>
      <div>${timeUp ? 'Time is up. ' : ''}${pass === null ? (T.mode === 'daily' ? `Session complete. Today: ${PR.todayCount()} of ${PR.settings().goal} questions${PR.streak() ? ` · 🔥 ${PR.streak()}-day streak` : ''}.` : T.mode === 'review' ? 'Review round complete. Questions you got right have left your review list.' : T.mode === 'saved' ? 'Saved questions round complete.' : T.mode === 'case' ? 'Case study complete.' : 'Practice round complete.') : pass ? 'Pass — the pass mark is 43.' : 'Not a pass this time — the pass mark is 43. Look at the topics below, then try again.'}</div>
    </div>
    <h2>By lesson</h2>
    <table class="data"><tr><th>Lesson</th><th>Correct</th></tr>${rows.map(r => `<tr class="${r.ok < r.n ? 'hl' : ''}"><td><a href="${r.id}.html">${esc(r.title)}</a></td><td>${r.ok} / ${r.n}</td></tr>`).join('')}</table>
    ${wrong.length ? `<h2>Questions to look at again</h2><div class="quiz">${wrong.map(({ q, a }) => `<div class="q answered"${saveAttr(q)}><div class="qt">${esc(q.q)}</div>
      ${a >= 0 ? `<label class="wrong">Your answer: ${esc(q.options[a])}</label>` : '<label class="wrong">Not answered</label>'}<label class="right">Correct answer: ${esc(q.options[q.answer])}</label>
      <div class="explain">${esc(q.explain || '')} <a href="${q.lesson}.html">Lesson: ${esc(q.title)}</a>${q.case ? '' : ' ' + show3d(q)}</div></div>`).join('')}</div>` : '<p>Every answer right. 🎉</p>'}
    <div class="mock-nav"><button class="btn" id="again">${{ full: 'Take another mock test', quick: 'Another practice round', case: 'Another case study', review: 'Review again', saved: 'Practise saved questions again', daily: 'Another session' }[T.mode]}</button><button class="btn sec" id="menu">Back to the start</button></div>`;
  root.querySelector('#again').onclick = () => begin(T.mode); root.querySelector('#menu').onclick = start;
  window.scrollTo(0, root.offsetTop - 70);
}
document.addEventListener('keydown', (e) => {
  if (!T || T.done || !root.querySelector('.mock-q') || e.target.closest && e.target.closest('input,textarea,select') && e.target.type !== 'radio') return;
  const k = e.key; if (/^[1-4]$/.test(k)) { const inp = root.querySelectorAll('input[name=o]')[+k - 1]; if (inp && !inp.disabled) { inp.checked = true; inp.dispatchEvent(new Event('change')); } }
  else if (k === 'ArrowRight') { e.preventDefault(); const b = root.querySelector('#next'); if (b && !b.disabled) b.click(); }
  else if (k === 'ArrowLeft') { e.preventDefault(); const b = root.querySelector('#prev'); if (b && !b.disabled) b.click(); }
});

root.innerHTML = '<p>Loading the question bank…</p>';
DT_BANK.load().then((b) => {
  let was = ''; try { was = sessionStorage.getItem(OPEN) || ''; } catch (e) { /* none */ } // before start() clears it
  bank = b.bank; window.MOCK = { bank, pick, dailyPlan, get state() { return T; }, begin, finish }; start();
  // back from a "See it in 3D" lesson: show the same results again
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], saved = sessionStorage.getItem(LAST);
  if (saved && nav && nav.type === 'back_forward') { T = Object.assign(JSON.parse(saved), { done: false, timer: 0 }); finish(true, true); }
  else {
    if (was && nav && nav.type !== 'navigate' && resume(was)) return; // Back or a reload in the middle of a test
    const m = /[?&]mode=(daily|saved)\b/.exec(location.search); if (m) begin(m[1]);
  }
})
  .catch((e) => { root.innerHTML = '<p>Sorry, the questions could not be loaded: ' + esc(e.message) + '</p>'; });
})();
