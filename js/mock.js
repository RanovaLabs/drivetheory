/* Mock theory test: 50 questions in 57 minutes, pass mark 43, including a video case study (like the DVSA car theory test).
 * Also: a 10-question practice round, a case study on its own, a round of the questions you got wrong before and one of
 * the questions you saved. The time allowed can be longer (extraTime, % on top), like the extra time some people get.
 * Questions come from every lesson's quiz plus js/questions.js; case studies from js/cases.js play a clip from js/hazclips.js. */
(function () {
'use strict';
const root = document.getElementById('mock');
const show3d = (q) => ((window.SHOWME_MAP || {})[q.lesson] || {})[q.q] ? `<a class="see3d" href="${q.lesson}.html?q=${encodeURIComponent(q.q)}">▶ See it in 3D</a>` : '';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const saveAttr = (q) => (q.case ? '' : ` data-q="${esc(q.q)}"`); // js/save.js puts a ☆ on these; case study questions need their clip
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const BEST = 'dt-mock-best', LAST = 'dt-mock-last';
// keep the finished test when a "See it in 3D" link is followed, so Back shows the results again
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('.see3d') || !T) return;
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
/* today's session: questions due for review first, then new ones from your weakest lessons, up to the daily goal */
function dailyPlan() {
  const byText = new Map(); bank.forEach(q => { if (!byText.has(q.q)) byText.set(q.q, q); });
  const goal = PR.settings().goal, left = goal - PR.todayCount(), size = Math.min(30, left > 0 ? left : 10);
  const due = PR.dueList().filter(t => byText.has(t)).map(t => byText.get(t));
  const srs = PR.srs(), score = {}, fresh = shuffle([...byText.values()].filter(q => !srs[q.q]))
    .map(q => ({ q, k: (score[q.lesson] !== undefined ? score[q.lesson] : (score[q.lesson] = PR.lessonScore(q.lesson))) + Math.random() * 0.25 }))
    .sort((a, b) => a.k - b.k).map(x => x.q);
  const d = due.slice(0, size), f = fresh.slice(0, size - d.length);
  return { qs: d.concat(f), due: due.length, fresh: f.length, size, left, goal };
}
function start() {
  const best = JSON.parse(localStorage.getItem(BEST) || 'null'), have = new Set(bank.map(q => q.q)), nm = PR.mistakes().filter(q => have.has(q)).length, ns = PR.saved().filter(q => have.has(q)).length, xt = +PR.settings().extraTime || 0;
  if (T) clearInterval(T.timer); T = null; showCase(null);
  root.innerHTML = `
    ${(() => { const p = dailyPlan(); return `<div class="mock-choice today-card">
        <h3>Today’s session</h3>
        <p>${p.left > 0 ? `<b>${p.qs.length} questions</b> towards your daily goal of ${p.goal}` : `Daily goal of ${p.goal} done. 🎉 Here are <b>${p.qs.length} more</b> if you want them`}: ${p.due ? `<b>${Math.min(p.due, p.qs.length)}</b> due for review` : 'nothing due for review'}${p.fresh ? `${p.due ? ' and' : ','} <b>${p.fresh}</b> new from your weakest topics` : ''}. Questions you get wrong come back soon; ones you get right come back after a few days, then weeks.</p>
        <button class="btn" data-mode="daily" ${p.qs.length ? '' : 'disabled'}>Start today’s session</button>
      </div>`; })()}
    <div class="mock-start">
      <div class="mock-choice">
        <h3>Full mock test</h3>
        <p><b>50 questions</b> in <b>57 minutes</b>, including a <b>video case study</b>. You need <b>43</b> to pass. Answers are marked at the end, like the real test. You can flag questions and go back to them.</p>
        <label class="xtime"><span>Time allowed</span><select id="xtime">${EXTRA.map(x => `<option value="${x}" ${x === xt ? 'selected' : ''}>${minutes(x)} minutes${x ? x === 100 ? ' (double time)' : ` (${x}% extra)` : ' (standard)'}</option>`).join('')}</select></label>
        <details class="xnote"><summary>Who gets extra time?</summary><p>If you have a reading difficulty, a disability or a health condition, you can ask for more time in the real test. Say so when you book; you will need to send proof. Choose the same time here to practise with it.</p></details>
        <button class="btn" data-mode="full">Start the mock test</button>
      </div>
      <div class="mock-choice">
        <h3>Quick practice</h3>
        <p><b>10 questions</b>, no time limit. See the answer and an explanation straight after each one.</p>
        <button class="btn sec" data-mode="quick">Start practice</button>
      </div>
      <div class="mock-choice">
        <h3>Video case study</h3>
        <p>Watch a short 3D clip from the driver’s seat, then answer <b>3 questions</b> about it, like the case study in the real test.</p>
        <button class="btn sec" data-mode="case">Start a case study</button>
      </div>
      <div class="mock-choice">
        <h3>Review my mistakes</h3>
        <p>${nm ? `<b>${nm} question${nm > 1 ? 's' : ''}</b> you got wrong before, here, in a lesson quiz or a mock test. Answer one right and it leaves the list.` : 'Questions you get wrong in lessons and practice collect here. Nothing to review yet.'}</p>
        <button class="btn sec" data-mode="review" ${nm ? '' : 'disabled'}>Review ${nm ? Math.min(nm, 20) : ''} question${nm === 1 ? '' : 's'}</button>
      </div>
      <div class="mock-choice">
        <h3>Saved questions</h3>
        <p>${ns ? `You have saved <b>${ns}</b>. They stay here until you tap the star again. <a href="search.html">See the list</a>` : 'Tap the ☆ on any question to save it, then practise just those here. Nothing saved yet.'}</p>
        <button class="btn sec" data-mode="saved" ${ns ? '' : 'disabled'}>Practise saved questions</button>
      </div>
      <div class="mock-choice">
        <h3>Find a question</h3>
        <p>Search every question, road sign and lesson by word or by Highway Code rule number.</p>
        <a class="btn sec" href="search.html">Search</a>
      </div>
    </div>
    <p class="section-note">${bank.length} questions in the bank, drawn from all ${new Set(bank.map(q => q.lesson)).size} lessons.${best ? ` Your best mock score so far: <b>${best.score} / 50</b> (${best.date}).` : ''}</p>`;
  root.querySelector('#xtime').onchange = (e) => PR.setSetting('extraTime', +e.target.value);
  root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => begin(b.dataset.mode));
}
function begin(mode) {
  const full = mode === 'full';
  let qs;
  if (full) qs = pick(bank, 47).concat(caseQs());
  else if (mode === 'case') qs = caseQs();
  else if (mode === 'daily') qs = dailyPlan().qs.map(mix);
  else if (mode === 'review' || mode === 'saved') { const m = new Set(mode === 'saved' ? PR.saved() : PR.mistakes()), seen = new Set(); qs = shuffle(bank.filter(q => m.has(q.q) && !seen.has(q.q) && seen.add(q.q))).slice(0, 20).map(mix); }
  else qs = pick(bank, 10);
  if (!qs.length) return start();
  const n = qs.length;
  sessionStorage.removeItem(LAST);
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
  root.querySelectorAll('input[name=o]').forEach(inp => inp.onchange = () => { if (!T.full && T.ans[T.i] >= 0) return; T.ans[T.i] = +inp.value; if (!T.full) PR.answer(q, +inp.value === q.answer); render(); });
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
  T.done = true; clearInterval(T.timer); showCase(null);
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
  bank = b.bank; window.MOCK = { bank, pick, dailyPlan, get state() { return T; }, begin, finish }; start();
  // back from a "See it in 3D" lesson: show the same results again
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], saved = sessionStorage.getItem(LAST);
  if (saved && nav && nav.type === 'back_forward') { T = Object.assign(JSON.parse(saved), { done: false, timer: 0 }); finish(true, true); }
  else { const m = /[?&]mode=(daily|saved)\b/.exec(location.search); if (m) begin(m[1]); }
})
  .catch((e) => { root.innerHTML = '<p>Sorry, the questions could not be loaded: ' + esc(e.message) + '</p>'; });
})();
