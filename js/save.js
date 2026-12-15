/* Saved questions: a ☆ on every question that carries data-q (its English text): lesson quizzes, the mock test and
 * search. Saved ones (dt-saved, see js/progress.js) can be practised from the mock test page. */
(function () {
'use strict';
const PR = window.PROG; if (!PR || !PR.toggleSaved) return;
const tr = (s) => (window.DT_I18N ? DT_I18N.t(s).split('\n').pop() : s);
function paint(b, on) { b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.title = tr(on ? 'Saved: tap to remove' : 'Save this question'); b.setAttribute('aria-label', tr('Save this question')); }
function add() {
  document.querySelectorAll('.q[data-q]').forEach((d) => {
    if (d.querySelector(':scope > .star')) return;
    const q = d.dataset.q, b = document.createElement('button'); b.type = 'button'; b.className = 'star'; b.setAttribute('data-noi18n', '');
    paint(b, PR.isSaved(q));
    b.onclick = (e) => { e.preventDefault(); const on = PR.toggleSaved(q); document.querySelectorAll('.q[data-q]').forEach((o) => { const s = o.dataset.q === q && o.querySelector(':scope > .star'); if (s) paint(s, on); }); };
    d.prepend(b);
  });
}
add(); new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
})();
