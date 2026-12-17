/* Pages in the "View" look (body.v2): the bottom tabs on phones, and on lessons the play button over the scene and the
 * one-question-at-a-time quiz. The quiz itself is DT.quiz (js/engine.js); this shows its questions one by one. */
(function () {
'use strict';
const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '', $ = (s, r) => (r || document).querySelector(s);
const ic = (p, n = 26) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TABS = [['home', 'Home', 'index.html#home', '<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"/>'], ['practice', 'Practice', 'index.html#practice', '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>'],
  ['progress', 'Progress', 'index.html#progress', '<path d="M4 20V13M10 20V8M16 20v-5M21 20H3M20 20V4"/>'], ['search', 'Search', 'lessons/search.html', '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>']];
const nav = document.createElement('nav'); nav.className = 'tabs4';
nav.innerHTML = TABS.map(([id, t, h, p]) => `<a href="${base && h.indexOf('lessons/') === 0 ? h.slice(8) : base + h}" data-tab="${id}">${ic(p)}<span>${t}</span></a>`).join('');
document.body.append(nav);
const V = window.VIEW = { ic, tab(id) { nav.querySelectorAll('a').forEach((a) => { a.classList.toggle('on', a.dataset.tab === id); if (a.dataset.tab === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); } };

const ICON = { star: '<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z"/>', right: '<path d="M20 12H5M11 6l-6 6 6 6"/>', left: '<path d="M20 12H5M11 6l-6 6 6 6"/>', round: '<path d="M19.500 9A8 8 0 1 0 20 13.500M20 3.500V9h-5.500"/>', signal: '<path d="M12 5l-7 7 7 7M19 5l-7 7 7 7"/>',
  line: '<path d="M3 9h4M10 9h4M17 9h4M3 15h4M10 15h4M17 15h4"/>', stop: '<path d="M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300zM8 12h8"/>', box: '<path d="M4 4h16v16H4zM4 4l16 16M20 4L4 20"/>', person: '<circle cx="12" cy="5" r="2"/><path d="M12 8v6M8 11h8M12 14l-3 6M12 14l3 6"/>',
  light: '<path d="M8 3h8v18H8z"/><path d="M12 7v.1M12 12v.1M12 17v.1" stroke-width="3.400"/>', no: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>', gap: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>', rain: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  ice: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>', speed: '<path d="M4 19a9 9 0 1 1 16 0M12 14l4-5"/>', mirror: '<rect x="3" y="7" width="18" height="9" rx="4"/><path d="M8 13l3-3"/>', eye: '<path d="M2.500 12c5-8 14-8 19 0-5 8-14 8-19 0z"/><circle cx="12" cy="12" r="2.600"/>',
  bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M10 8H8M12 16l3-8"/>', check: '<path d="M5 12.500l5 5L19.500 7"/>', circle: '<circle cx="12" cy="12" r="8.500"/>', warn: '<path d="M12 3.500l9.500 16.500h-19zM12 9.500v5M12 17.200v.1"/>', doc: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>',
  road: '<path d="M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>', car: '<path d="M4 16v-4l2-6h12l2 6v4zM4 12h16M6.500 16v3M17.500 16v3"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>' };
V.icon = (k, n) => ic(ICON[k], n);
V.points = (list) => { $('#points').innerHTML = list.map(([i, t]) => `<li><i>${ic(ICON[i])}</i><span>${t}</span></li>`).join(''); };

V.poster = (label) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'poster'; b.setAttribute('aria-label', label);
  b.innerHTML = '<span><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.500l14 8.500-14 8.500z"/></svg></span>'; return b;
};

/* shows the page with an empty picture first, then builds the 3D player; make(P) sets it up */
V.player = function (cls, make) {
  const el = $('#player'); el.classList.add('player', ...cls.split(' ')); el.innerHTML = '<div class="stagebox"><div class="viewport"></div></div>'; el.setAttribute('aria-busy', 'true');
  DT.afterPaint(() => { el.innerHTML = ''; el.removeAttribute('aria-busy'); make(window.P = new DT.Player(el)); window.dispatchEvent(new Event('dt-player')); });
};

/* load: puts the first scene in the player P; before: anything the page needs to do to P first */
V.lesson = function (load, questions, before) {
  V.tab('home');
  const meta = LESSONS.find((L) => location.pathname.endsWith('/' + L.id + '.html')); V.points(meta.points); $('#quiz').hidden = true;
  V.player('still', (P) => { if (before) before(P); lesson(P, meta, () => load(P), questions); });
};
function lesson(P, meta, load, questions) {
  /* a still from the middle of the scene, with a play button, until it first plays; after that, choosing another scene plays it */
  const poster = V.poster('Play');
  const play = P.play, cam = P.setCam; let mode = null;
  const begin = () => { if (!poster.isConnected) return; poster.remove(); P.root.classList.remove('still'); P.play = play; P.setCam = cam; P.setCam(mode); };
  P.play = function () { begin(); P.play(); };
  poster.onclick = () => { begin(); P.seek(0); P.play(); P.playBtn.focus({ preventScroll: true }); };
  P._auto = false; load(); P._auto = true;
  mode = P.camMode; const [where, from] = meta.still || [0.4, P.sc.focus ? 'follow' : mode];
  const locked = window.DT_PLAN && !DT_PLAN.lesson(meta.id);
  P.setCam(from); P.seek(P.dur * where); P.setCam = function (k) { mode = k; begin(); }; P.root.classList.add('still'); P.vp.append(poster);
  if (locked) { // not in the free part: the picture, the three points and the text stay; playing and the quiz ask to unlock
    const ask = () => DT_PLAN.ask('lesson'), b = $('#startQuiz');
    P.root.dataset.locked = b.dataset.locked = '1'; poster.querySelector('span').innerHTML = DT_PLAN.lock(36); poster.setAttribute('aria-label', 'Unlock everything');
    P.play = ask; P.setCam = () => {}; poster.onclick = b.onclick = ask; b.innerHTML = DT_PLAN.lock(22) + ' <span>Unlock everything</span>'; $('#quiz').hidden = true; return;
  }

  const root = $('#quiz'), outside = () => [...document.body.children].filter((e) => e !== root && e.tagName !== 'SCRIPT' && !e.classList.contains('badge-toast'));
  root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Quiz'); document.body.append(root);
  let at = 0, score = 0, qs = [], opener = null;
  const go = (txt, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = txt; b.onclick = f; return b; };
  function build() {
    DT.quiz(root, questions); at = score = 0; qs = [...root.querySelectorAll('.q')];
    const top = document.createElement('div'); top.className = 'qz-top';
    top.innerHTML = `<button type="button" class="qz-x" aria-label="Close">${ic('<path d="M5 5l14 14M19 5L5 19"/>')}</button><div class="qz-seg" aria-hidden="true">${qs.map(() => '<i></i>').join('')}</div>`;
    $('.qz-x', top).onclick = () => history.back();
    const foot = document.createElement('div'); foot.className = 'qz-go'; root.prepend(top); root.append(foot); show();
  }
  function show() {
    qs.forEach((q, i) => { q.hidden = i !== at; });
    root.querySelectorAll('.qz-seg i')[at].className = 'cur'; $('.qz-go', root).innerHTML = ''; root.scrollTop = 0;
  }
  root.addEventListener('change', (e) => {
    const q = qs[at]; if (!q || !q.contains(e.target) || $('.qz-go', root).children.length) return;
    const ok = !q.querySelector('.wrong'); if (ok) score++;
    root.querySelectorAll('.qz-seg i')[at].className = ok ? 'ok' : 'no';
    const last = at === qs.length - 1, b = go(last ? 'Finish' : 'Next question', () => { at++; if (last) end(); else { show(); $('input', qs[at]).focus({ preventScroll: true }); } });
    $('.qz-go', root).append(b); b.focus({ preventScroll: true }); $('.exp', q).scrollIntoView({ block: 'nearest' });
  });
  function end() {
    qs.forEach((q) => { q.hidden = true; });
    const S = PROG.settings(), nx = $('.nextprev .next'), d = document.createElement('div'); d.className = 'qz-end';
    d.innerHTML = `<div class="pic"></div><div class="big">${score} / ${qs.length}</div><p>${score === qs.length ? 'Full marks' : 'The ones you missed will come back.'}</p>
      <div class="qz-rows"><div><span>questions today</span><b>${PROG.todayCount()} / ${S.goal}</b></div><div><span>test readiness</span><b>${Math.round(PROG.readiness().overall * 100)}%</b></div></div>`;
    $('.qz-go', root).before(d);
    const f = $('.qz-go', root); f.innerHTML = '';
    const a = document.createElement('a'); a.className = 'go'; a.href = base + 'index.html#lessons'; a.textContent = 'See my road'; f.append(a);
    if (nx) { const n = document.createElement('a'); n.className = 'plain'; n.href = nx.getAttribute('href'); n.textContent = 'Next lesson'; f.append(n); }
    const r = document.createElement('button'); r.type = 'button'; r.className = 'plain'; r.textContent = 'Try again'; r.onclick = () => { build(); $('input', qs[0]).focus(); }; f.append(r);
    root.scrollTop = 0; a.focus({ preventScroll: true });
  }
  function close() { if (root.hidden) return; root.hidden = true; document.body.classList.remove('quizzing'); outside().forEach((e) => { e.inert = false; }); if (window.DT_SPEAK) DT_SPEAK.stop(); if (opener) opener.focus({ preventScroll: true }); }
  build();
  $('#startQuiz').onclick = (e) => {
    opener = e.currentTarget; P.pause(); if ($('.qz-end', root)) build();
    root.hidden = false; document.body.classList.add('quizzing'); outside().forEach((x) => { x.inert = true; });
    history.pushState({ dtQuiz: 1 }, ''); $('.qz-x', root).focus({ preventScroll: true }); // the phone's Back button closes the quiz, not the page
  };
  window.addEventListener('popstate', () => { if (!(history.state && history.state.dtQuiz)) close(); });
  if (history.state && history.state.dtQuiz) history.replaceState(null, ''); // after a reload the quiz is closed
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.hidden) history.back(); });
  root.addEventListener('click', (e) => { if (e.target.closest('.see3d')) { opener = null; close(); history.replaceState(null, ''); } }, true); // "See it in 3D" shows the scene on the page
}
})();
