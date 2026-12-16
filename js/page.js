/* Renders a lesson page from window.LESSON (content) + window.SCENES (3D scenarios).
 * LESSON: { id, lead, keys: [[bold, text]], body: html, table: html, quiz: [...], sources: [[url, text]] }
 * Title, rule pill, topic areas and previous/next links come from js/topics.js. */
(function () {
'use strict';
const L = window.LESSON, meta = LESSONS.find(x => x.id === L.id), i = LESSONS.indexOf(meta);
const area = meta.area.map(a => AREAS[a - 1]);
const ready = LESSONS.filter(x => x.status === 'ready'), j = ready.indexOf(meta);
const prev = ready[j - 1], next = ready[j + 1];
document.title = meta.title + ' — Drive Theory 3D';
const main = document.querySelector('main');
const src = (L.sources || []).map(([u, t]) => u ? `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>` : `<li>${t}</li>`).join('');
main.innerHTML = `
  <div class="crumbs"><a href="../index.html#lessons">← All lessons</a></div>
  <div class="v-lesson">
    <div id="player"></div>
    <div class="v-side"><h1>${meta.title}</h1><ul class="v-points" id="points"></ul><button class="go" type="button" id="startQuiz">Quiz</button></div>
  </div>
  <details class="v-more"><summary>Read more</summary>
    <p class="lead">${L.lead}</p>
    <span class="pill">Highway Code: ${meta.hc}</span><span class="pill">Theory test: ${area.join(' · ')}</span>
    <div class="keypoints"><h3>The short version</h3><ul>${L.keys.map(([b, t]) => `<li><b>${b}</b> ${t}</li>`).join('')}</ul></div>
    ${L.body || ''}
    <h2>Sources</h2>
    <ul class="sources">${src}<li><em>The Official DVSA Guide to Driving — the essential skills</em>.</li></ul>
  </details>
  <div id="quiz"></div>
  <div class="nextprev">${prev ? `<a href="${prev.id}.html"><small>Previous</small>${prev.title}</a>` : `<a href="../index.html#lessons"><small>Back to</small>All lessons</a>`}${next ? `<a class="next" href="${next.id}.html"><small>Next</small>${next.title}</a>` : `<a class="next" href="../index.html#lessons"><small>Back to</small>All lessons</a>`}</div>`;
const P = window.P = new DT.Player('#player');
VIEW.lesson(P, () => (L.setup ? L.setup(P) : P.setScenarios(SCENES)), L.quiz);
})();
