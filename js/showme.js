/* "See it in 3D": from a question to the moment in a lesson's 3D scene that shows it.
 * js/showme-map.js (made by tools/showme-map.html) lists, per lesson, the questions with a good match: question → [scene id, time].
 * Lesson pages opened with ?q=<question> jump there and play; the lesson's own quiz gets a link under each matched explanation. */
(function () {
'use strict';
const STOP = new Set('a an and are as at be been before by can do does for from has have how if in into is it its may must not of on or should than that the their them then there these they this to up was what when where which while who why will with you your yours youre dont just only also more most any all other some such so very about over under out off same each'.split(' '));
const words = (s) => String(s || '').replace(/<[^>]+>/g, ' ').toLowerCase().replace(/\b1st\b/g, 'first').replace(/\b2nd\b/g, 'second').replace(/\b3rd\b/g, 'third').replace(/[’']/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w)).map(w => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '').replace(/([lnpt])\1$/, '$1') : w);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lessonId = () => (window.LESSON && window.LESSON.id) || location.pathname.split('/').pop().replace('.html', '');

/* best scene and step for a text: words shared with the scene title (double weight), its summary, and one step */
function best(text) {
  const P = window.P; if (!P || !P.scenarios || !P.scenarios.length) return null;
  const q = new Set(words(text)), keep = P.def && P.def.id, auto = P._auto; P._auto = false;
  const score = (s) => { const w = new Set(words(s)); let n = 0; for (const x of w) if (q.has(x)) n++; return n; };
  let top = null;
  for (const def of P.scenarios) {
    P.load(def.id);
    const base = score(def.title) * 2 + score(def.summary || '');
    const steps = P.steps.length ? P.steps : [{ t: 0, text: '' }];
    for (const st of steps) { const ss = score(st.text + ' ' + (st.cap || '')), sc = base + ss; if (!top || sc > top.sc) top = { sc, ss, base, id: def.id, t: st.t }; }
  }
  P._auto = auto; if (keep) P.load(keep);
  return top;
}
/* a good match: tuned on the whole question bank (4+ words shared with one step, or 3 and a closely matching scene) */
const strong = (m) => !!m && (m.ss >= 4 || (m.ss >= 3 && m.base >= 6));
const mapped = (q) => ((window.SHOWME_MAP || {})[lessonId()] || {})[q];

function note(html) {
  let b = document.getElementById('showme-note');
  if (!b) { b = document.createElement('div'); b.id = 'showme-note'; b.className = 'callout showme'; document.getElementById('player').before(b); }
  let fromMock = false; try { fromMock = /\/mock\.html$/.test(new URL(document.referrer).pathname); } catch (e) { /* no referrer */ }
  b.innerHTML = html + (fromMock ? ' <a href="#" id="showme-back">← Back to my results</a>' : '');
  const back = b.querySelector('#showme-back'); if (back) back.onclick = (e) => { e.preventDefault(); history.back(); };
  b.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70);
}
function show(q) {
  const P = window.P; if (!P) return;
  if (P.root && P.root.dataset.locked) { P.play(); return; } // asks to unlock (js/view.js)
  const head = `<b>Your question:</b> ${esc(q)}<br>`, m = mapped(q);
  if (m && m[0] === 'hook' && window.SHOWME_SET) { window.SHOWME_SET(m.slice(1)); P.seek(0); }
  else if (m && P.scenarios && P.scenarios.some(d => d.id === m[0])) { P._auto = false; P.load(m[0]); P.seek(Math.max(0, m[1] - 1.5)); }
  else { note(head + 'None of the animations shows this exact situation, so read the explanation again. The scenes below cover the rest of this lesson.'); return; }
  note(head + 'Here it is in 3D, from just before the moment that matters. Use the camera buttons to look from another angle.');
  setTimeout(() => P.play(), 600);
}
window.DT_SHOWME = { show, best, strong, words };

function start() {
  if (/showme-dev/.test(location.search)) return;
  if (!window.P) { window.addEventListener('dt-player', start, { once: true }); return; } // the player comes just after the page (js/view.js)
  const q = new URLSearchParams(location.search).get('q');
  if (q) show(q);
  const quiz = document.getElementById('quiz'); if (!quiz) return;
  const add = () => quiz.querySelectorAll('.q').forEach((d) => {
    const exp = d.querySelector('.exp'), qt = (d.querySelector('.qt') || {}).textContent || '';
    if (!exp || exp.querySelector('.see3d')) return;
    const text = qt.replace(/🔊/g, '').replace(/^\s*\d+\.\s*/, '').trim(); if (!mapped(text)) return;
    const a = document.createElement('a'); a.href = '#player'; a.className = 'see3d'; a.textContent = '▶ See it in 3D';
    a.onclick = (e) => { e.preventDefault(); show(text); };
    exp.append(' ', a);
  });
  add(); new MutationObserver(add).observe(quiz, { childList: true, subtree: true });
}
if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
