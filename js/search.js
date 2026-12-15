/* Search lessons, road signs and questions by word or Highway Code rule number. Works on the page itself, so nothing
 * typed here leaves the device. With no words typed, the page lists the learner's saved questions. */
(function () {
'use strict';
const box = document.getElementById('find'), out = document.getElementById('found'), form = document.getElementById('findForm'), STEP = 15;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
const norm = (s) => plain(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, '');
/* words, with simple English endings removed so "overtaking" finds "overtake" */
const stem = (w) => (/^[a-z]{5,}$/.test(w) ? w.replace(/(ings?|ed|es|s|e)$/, '').replace(/([bdgmnprt])\1$/, '$1') : w);
const words = (s) => norm(s).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const STOP = new Set('a an and are as at be by can do does for from how i if in is it me my of on or should the to what when where which who why with you your'.split(' '));
const tr = (s) => (window.DT_I18N && DT_I18N.lang ? ' ' + DT_I18N.t(plain(s)) : ''); // the translation is searchable too
const entry = (item, ...fields) => Object.assign({ f: fields.map(([t, w]) => ({ w, set: [...new Set(words(t).map(stem))] })), raw: norm(fields.map(x => x[0]).join(' . ')) }, item);
/* everyday words for the ones the questions use */
const SAME = { mobile: 'phone', cellphone: 'phone', drink: 'alcohol', drinking: 'alcohol', drunk: 'alcohol', truck: 'lorry', trucks: 'lorry', tire: 'tyre', tires: 'tyre', bike: 'cyclist', bikes: 'cyclist', bicycle: 'cyclist', motorbike: 'motorcycle', freeway: 'motorway', highway: 'motorway', crosswalk: 'crossing', insure: 'insurance' };
/* a word nobody uses is probably a typo: take the closest one that is used (1 slip, or 2 in a long word) */
const slips = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
function known(w) {
  if (w.length < 5 || [...D.vocab].some(v => v.startsWith(w))) return w;
  const max = w.length >= 8 ? 2 : 1; let best = w, d = max + 1; for (const v of D.vocab) { const n = slips(w, v, max); if (n < d) { d = n; best = v; } } return best;
}
/* rule numbers a text mentions: "rules 184–190", "rule 126" */
const hasRule = (raw, n) => { for (const m of raw.matchAll(/rules? ((?:h?\d+[a-z]?(?:\s*(?:[–-]|,|and|to)\s*)?)+)/g)) for (const p of m[1].split(/,|and/)) { const r = p.match(/\d+/g); if (r && !/h/.test(p) && n >= +r[0] && n <= +(r[1] || r[0])) return true; } return false; };

let D = null, bank = new Map(), shown = STEP;
async function build() {
  const { bank: all, lessons } = await DT_BANK.load();
  all.forEach(q => { if (!bank.has(q.q)) bank.set(q.q, q); });
  const L = [];
  for (const x of LESSONS.filter(l => l.status === 'ready')) {
    let more = '';
    if (lessons[x.id]) more = lessons[x.id].lead + ' ' + (lessons[x.id].keys || []).flat().join(' ');
    else try { const d = new DOMParser().parseFromString(await (await fetch(x.id + '.html')).text(), 'text/html'); more = [...d.querySelectorAll('.lead,.keypoints li')].map(e => e.textContent).join(' '); } catch (e) { /* title and summary only */ }
    L.push(entry({ L: x }, [x.title + tr(x.title), 6], [x.blurb + ' ' + x.hc + tr(x.blurb), 3], [more, 1]));
  }
  D = { lessons: L, signs: SIGNS.map(s => entry({ s }, [s.meaning + tr(s.meaning), 5], [(s.note || '') + tr(s.note || ''), 1])),
    questions: [...bank.values()].map(q => entry({ q }, [q.q + tr(q.q), 4], [q.options[q.answer], 2], [q.options.join(' ') + ' ' + (q.explain || '') + ' ' + q.title, 1])) };
  D.vocab = new Set([...D.lessons, ...D.signs, ...D.questions].flatMap(e => e.f.flatMap(f => f.set)));
}
/* each word scores by the best field it is in; the last word typed may be unfinished */
function rank(list, ws, need) {
  return list.map(e => {
    let hit = 0, sc = 0;
    for (const w of ws) { let b = 0; for (const f of e.f) for (const x of f.set) { const m = x === w ? 1 : w.length >= 3 && x.startsWith(w) ? 0.7 : 0; if (m * f.w > b) b = m * f.w; } if (b) { hit++; sc += b; } }
    return { e, hit, sc };
  }).filter(r => r.hit >= need).sort((a, b) => b.hit - a.hit || b.sc - a.sc).map(r => r.e);
}
function find(text) {
  const rule = /^\s*(?:(?:highway code )?rules?\s*)(\d{1,3})\s*$/i.exec(text);
  if (rule) { const n = +rule[1], f = (l) => l.filter(e => hasRule(e.raw, n)); return { lessons: f(D.lessons), signs: f(D.signs), questions: f(D.questions) }; }
  let ws = words(text).filter(w => !STOP.has(w) && (w.length > 1 || /\d/.test(w))); ws = [...new Set(ws.map(w => known(stem(SAME[w] || w))))];
  if (!ws.length) return { lessons: [], signs: [], questions: [] };
  const go = (need) => ({ lessons: rank(D.lessons, ws, need), signs: rank(D.signs, ws, need), questions: rank(D.questions, ws, need) });
  let r = go(ws.length), n = r.lessons.length + r.signs.length + r.questions.length;
  if (!n && ws.length > 1) { r = go(Math.max(1, ws.length - 1)); r.loose = true; }
  return r;
}
const see3d = (q) => (((window.SHOWME_MAP || {})[q.lesson] || {})[q.q] ? ` <a class="see3d" href="${q.lesson}.html?q=${encodeURIComponent(q.q)}">▶ See it in 3D</a>` : '');
const qHtml = (q) => `<div class="q" data-q="${esc(q.q)}"><div class="qt">${esc(q.q)}</div><details class="ans"><summary>Show the answer</summary>
  <label class="right">${esc(q.options[q.answer])}</label><div class="explain">${esc(q.explain || '')} <a href="${q.lesson}.html">Lesson: ${esc(q.title)}</a>${see3d(q)}</div></details></div>`;
function draw() {
  if (!D) return;
  const text = box.value.trim();
  if (!text) {
    const s = PROG.saved().filter(q => bank.has(q)).reverse().map(q => bank.get(q));
    out.innerHTML = s.length ? `<h2>Your saved questions</h2><p><a class="btn" href="mock.html?mode=saved">Practise saved questions</a></p><div class="quiz">${s.map(qHtml).join('')}</div>`
      : '<p class="section-note">Tap the ☆ on any question to save it. Your saved questions are listed here.</p>';
    return;
  }
  const r = find(text), n = r.lessons.length + r.signs.length + r.questions.length;
  if (!n) { out.innerHTML = '<p>Nothing found. Try fewer words or a different word.</p>'; return; }
  out.innerHTML = `${r.loose ? '<p class="section-note">Nothing has all of those words, so these have most of them.</p>' : ''}
    ${r.lessons.length ? `<h2>Lessons</h2><div class="grid">${r.lessons.slice(0, 6).map(({ L }) => `<a class="card" href="${L.id}.html"><div class="ico">${L.icon}</div><h3>${L.title}</h3><p>${L.blurb}</p><div class="meta"><span class="pill">${L.hc}</span></div></a>`).join('')}</div>` : ''}
    ${r.signs.length ? `<h2>Road signs</h2><div class="sq-grid">${r.signs.slice(0, 12).map(({ s }) => `<div class="sq-item">${s.svg}<b>${esc(s.meaning)}</b>${s.note ? `<small>${esc(s.note)}</small>` : ''}</div>`).join('')}</div>` : ''}
    ${r.questions.length ? `<h2>Questions</h2><div class="quiz">${r.questions.slice(0, shown).map(({ q }) => qHtml(q)).join('')}</div>${r.questions.length > shown ? '<p><button class="btn sec" id="more">Show more questions</button></p>' : ''}` : ''}`;
  const m = document.getElementById('more'); if (m) m.onclick = () => { shown += STEP; draw(); };
}
let wait = 0;
const changed = () => { shown = STEP; draw(); try { history.replaceState(null, '', box.value.trim() ? '?q=' + encodeURIComponent(box.value.trim()) : location.pathname); } catch (e) { /* not allowed here */ } };
box.oninput = () => { clearTimeout(wait); wait = setTimeout(changed, 180); };
form.onsubmit = (e) => { e.preventDefault(); clearTimeout(wait); changed(); box.blur(); };
box.value = new URLSearchParams(location.search).get('q') || '';
out.innerHTML = '<p>Loading the question bank…</p>';
const ready = () => build().then(() => { window.FIND = { find, data: D }; draw(); }).catch((e) => { out.innerHTML = '<p>Sorry, the questions could not be loaded: ' + esc(e.message) + '</p>'; });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(ready, 0)); else ready();
})();
