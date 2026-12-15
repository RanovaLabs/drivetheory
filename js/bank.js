/* The question bank, shared by the mock test and search. DT_BANK.load() gives { bank, lessons }:
 * bank = every lesson's quiz plus js/questions.js; lessons = window.LESSON by id (hand-written lesson pages have none). */
(function () {
'use strict';
const V = (document.querySelector('script[src*="engine.js"]').src.match(/v=(\d+)/) || [])[1] || '1';
function loadScript(src) { return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('could not load ' + src)); document.body.appendChild(s); }); }
async function load() {
  const bank = [], lessons = {};
  for (const L of LESSONS.filter(x => x.status === 'ready')) {
    let qs = window.QUIZ_CORE && QUIZ_CORE[L.id];
    if (!qs) { window.LESSON = null; await loadScript('../js/scenes/' + L.id + '.js?v=' + V); const own = window.LESSON && window.LESSON.id === L.id ? window.LESSON : null; if (own) lessons[L.id] = own; qs = own ? own.quiz : []; }
    for (const q of (qs || []).concat((window.EXTRA_Q || {})[L.id] || [])) bank.push(Object.assign({ lesson: L.id, title: L.title }, q));
  }
  return { bank, lessons };
}
window.DT_BANK = { load };
})();
