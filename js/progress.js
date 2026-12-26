/* Progress kept on this device (localStorage): lesson quiz scores, answers per lesson, spaced-repetition review,
 * daily goal and streak, test date, readiness per theory test topic, and best scores. Nothing leaves the device.
 *
 * Spaced repetition (Leitner boxes): a wrong answer goes to box 1 and is due again straight away; each right answer
 * moves it up a box, due again after BOX_DAYS[box] days. A question you get right the first time starts in box 2. */
(function () {
'use strict';
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
const DAY = 864e5, BOX_DAYS = [0, 0, 3, 7, 16, 35], RECENT = 30, CONF_N = 15;
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => new Date().toLocaleDateString('en-GB');
const SETTINGS = { goal: 20, testDate: '', theme: 'auto', remind: '' };

const P = window.PROG = {
  get, set, dayKey, DAY,
  settings: () => Object.assign({}, SETTINGS, get('dt-settings', {})),
  setSetting(k, v) { const s = get('dt-settings', {}); s[k] = v; set('dt-settings', s); },

  /* a lesson's own quiz finished: keep the best score */
  lessonQuiz(id, score, total) {
    P.soon();
    const all = get('dt-lessons', {}), was = all[id];
    if (!was || score >= was.best) all[id] = { best: score, total, date: today() };
    set('dt-lessons', all);
  },
  lessons: () => get('dt-lessons', {}),

  /* one question answered anywhere */
  answer(q, ok) {
    if (!q || !q.q) return;
    P.soon();
    if (q.lesson) {
      const st = get('dt-stats', {}), s = st[q.lesson] = st[q.lesson] || [0, 0]; s[1]++; if (ok) s[0]++; set('dt-stats', st);
      const rc = get('dt-recent', {}); rc[q.lesson] = ((rc[q.lesson] || '') + (ok ? '1' : '0')).slice(-RECENT); set('dt-recent', rc);
    }
    const days = get('dt-days', {}), k = dayKey(); days[k] = (days[k] || 0) + 1; set('dt-days', days);
    if (q.noReview) return;
    const m = get('dt-mistakes', []), i = m.indexOf(q.q);
    if (!ok && i < 0) m.push(q.q); else if (ok && i >= 0) m.splice(i, 1);
    set('dt-mistakes', m);
    const srs = get('dt-srs', {}), was = srs[q.q], now = Date.now();
    const b = ok ? (was ? Math.min(5, was.b + 1) : 2) : 1;
    srs[q.q] = { b, due: now + BOX_DAYS[b] * DAY, l: q.lesson || (was && was.l) || '' };
    set('dt-srs', srs);
  },
  stats: () => get('dt-stats', {}),
  mistakes: () => get('dt-mistakes', []),
  srs: () => get('dt-srs', {}),
  /* questions the learner starred (by text), newest last */
  saved: () => get('dt-saved', []),
  isSaved: (q) => get('dt-saved', []).includes(q),
  toggleSaved(q) { const s = get('dt-saved', []), i = s.indexOf(q); if (i < 0) s.push(q); else s.splice(i, 1); set('dt-saved', s); return i < 0; },
  /* question texts due for review now, most overdue first */
  dueList() { const s = get('dt-srs', {}), now = Date.now(); return Object.keys(s).filter(k => s[k].due <= now).sort((a, b) => s[a].due - s[b].due); },

  /* daily goal and streak: a day counts when you answered at least the goal */
  todayCount: () => get('dt-days', {})[dayKey()] || 0,
  streak() {
    const days = get('dt-days', {}), goal = P.settings().goal, d = new Date();
    if ((days[dayKey(d)] || 0) < goal) d.setDate(d.getDate() - 1); // today not finished yet: count up to yesterday
    let n = 0; while ((days[dayKey(d)] || 0) >= goal) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  daysToTest() { const t = P.settings().testDate; if (!t) return null; const [y, m, dd] = t.split('-').map(Number); return Math.round((new Date(y, m - 1, dd) - new Date(new Date().toDateString())) / DAY); },

  /* readiness: recent accuracy, scaled down until you have answered enough (CONF_N) questions */
  lessonScore(id) { const r = get('dt-recent', {})[id] || ''; if (!r.length) return 0; const ok = [...r].filter(c => c === '1').length; return ok / r.length * Math.min(1, r.length / CONF_N); },
  readiness() {
    const rc = get('dt-recent', {}), areas = (window.AREAS || []).map((name, i) => {
      const ids = (window.LESSONS || []).filter(L => L.area.includes(i + 1)).map(L => L.id);
      const s = ids.map(id => rc[id] || '').join(''), n = s.length, ok = [...s].filter(c => c === '1').length;
      return { n: i + 1, name, answered: n, acc: n ? ok / n : 0, score: n ? ok / n * Math.min(1, n / CONF_N) : 0, lessons: ids };
    });
    const overall = areas.length ? areas.reduce((a, b) => a + b.score, 0) / areas.length : 0;
    return { overall, areas };
  },

  /* hazard perception: the points of each hazard you were scored on (latest 45) */
  hazardScores(list) {
    P.soon(); set('dt-hp-scores', get('dt-hp-scores', []).concat(list).slice(-45)); },
  /* pass prediction. Multiple choice: each topic's recent accuracy with a weak 50:50 prior (topics you haven't
     studied count as a coin toss), averaged over the 14 topics like the real test, then the chance of 43+ out of 50.
     Hazard perception: your mean points per hazard, then the chance of 44+ out of 75 (15 hazards). Normal approximations. */
  predict() {
    const phi = (z) => { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
    const R = P.readiness(), answered = R.areas.reduce((a, b) => a + b.answered, 0);
    let mc = null;
    if (answered >= 40) {
      let m = 0, v = 0;
      for (const a of R.areas) { const k = a.acc * a.answered, al = k + 1, be = a.answered - k + 1, mu = al / (al + be); m += mu; v += mu * (1 - mu) / (al + be + 1); }
      m /= R.areas.length; v /= R.areas.length * R.areas.length;
      const sd = Math.sqrt(50 * m * (1 - m) + 2500 * v);
      mc = { chance: 1 - phi((42.5 - 50 * m) / sd), expect: Math.round(50 * m), answered };
    }
    const h = get('dt-hp-scores', []);
    let hp = null;
    if (h.length >= 5) {
      const m = h.reduce((a, b) => a + b, 0) / h.length, v = Math.max(0.5, h.reduce((a, b) => a + (b - m) * (b - m), 0) / (h.length - 1));
      const sd = Math.sqrt(15 * v + 225 * v / h.length);
      hp = { chance: 1 - phi((43.5 - 15 * m) / sd), expect: Math.round(15 * m), hazards: h.length };
    }
    return { mc, hp, both: mc && hp ? mc.chance * hp.chance : null, answered, hazards: h.length };
  },

  /* badges: worked out from what is already saved; dt-badges remembers which ones you have been told about */
  badges() {
    const L = get('dt-lessons', {}), done = Object.keys(L).length, perfect = Object.values(L).some(x => x.total && x.best >= x.total);
    const total = Object.values(get('dt-days', {})).reduce((a, b) => a + b, 0), mock = get('dt-mock-best', null), signs = get('dt-signs-best', null);
    const hp = get('dt-hp-best', {}), hpTried = Object.keys(hp).length, hpFive = get('dt-hp-scores', []).some(x => x >= 5) || Object.values(hp).some(x => x >= 5);
    let best = 0, run = 0; const days = get('dt-days', {}), goal = P.settings().goal;
    Object.keys(days).sort().forEach((k, i, a) => { const ok = days[k] >= goal, prev = i && (new Date(k) - new Date(a[i - 1])) / DAY === 1; run = ok ? (prev && run ? run + 1 : 1) : 0; best = Math.max(best, run); });
    const R = P.readiness(), allRound = R.areas.length && R.areas.every(x => x.score >= 0.8);
    const nLessons = (window.LESSONS || []).filter(x => x.status === 'ready').length || 23, nClips = window.HP_COUNT || 18;
    return [
      ['first', '🚦', 'First steps', 'Answer 10 questions', total >= 10],
      ['hundred', '💯', 'Century', 'Answer 100 questions', total >= 100],
      ['fivehundred', '📚', 'Bookworm', 'Answer 500 questions', total >= 500],
      ['quiz5', '✅', 'Getting going', 'Finish 5 lesson quizzes', done >= 5],
      ['allquiz', '🎓', 'Every lesson', 'Finish all ' + nLessons + ' lesson quizzes', done >= nLessons],
      ['perfect', '⭐', 'Full marks', 'Get every question right in a lesson quiz', perfect],
      ['streak3', '🔥', 'On a roll', 'Meet your daily goal 3 days in a row', best >= 3],
      ['streak7', '📅', 'Week strong', 'Meet your daily goal 7 days in a row', best >= 7],
      ['streak30', '🏆', 'Habit formed', 'Meet your daily goal 30 days in a row', best >= 30],
      ['mockpass', '📝', 'Mock pass', 'Score 43 or more in a full mock test', !!mock && mock.score >= 43],
      ['mockace', '🥇', 'Mock ace', 'Score 48 or more in a full mock test', !!mock && mock.score >= 48],
      ['spotter', '👀', 'Early spotter', 'Score 5 points on a hazard', hpFive],
      ['allclips', '🎬', 'Seen them all', 'Try all ' + nClips + ' hazard clips', hpTried >= nClips],
      ['signs', '🛑', 'Sign reader', 'Score 18 or more in the road signs quiz', !!signs && signs.score >= 18],
      ['allround', '🧭', 'All-rounder', 'Reach 80% readiness in all 14 topics', !!allRound],
    ].map(([id, icon, name, how, got]) => ({ id, icon, name, how, got: !!got }));
  },
  newBadges() {
    const seen = get('dt-badges', null), got = P.badges().filter(b => b.got);
    if (seen === null) { set('dt-badges', got.map(b => b.id)); return []; } // first run: don't announce old achievements
    const fresh = got.filter(b => !seen.includes(b.id));
    if (fresh.length) set('dt-badges', seen.concat(fresh.map(b => b.id)));
    return fresh;
  },

  /* plain-text summary to send to a parent or instructor */
  summary() {
    const S = P.settings(), R = P.readiness(), F = P.predict(), pc = (x) => Math.round(x * 100) + '%';
    const days = get('dt-days', {}), total = Object.values(days).reduce((a, b) => a + b, 0), d = new Date();
    let week = 0; for (let i = 0; i < 7; i++) { week += days[dayKey(d)] || 0; d.setDate(d.getDate() - 1); }
    const mock = get('dt-mock-best', null), hp = get('dt-hp-best', {}), L = get('dt-lessons', {}), B = P.badges(), dt = P.daysToTest();
    const started = R.areas.filter(a => a.answered), weak = started.filter(a => a.score < 0.8).sort((a, b) => a.score - b.score), notYet = R.areas.filter(a => !a.answered);
    const out = ['Drive Theory 3D: theory test progress, ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })];
    if (S.testDate) out.push('Test date: ' + new Date(S.testDate + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + (dt > 0 ? ' (' + dt + ' days to go)' : ''));
    out.push('', 'Test readiness: ' + pc(R.overall) + ' (aim for 80% or more in all 14 topics)');
    out.push('Chance of passing multiple choice (43+ of 50): ' + (F.mc ? pc(F.mc.chance) + ', expected about ' + F.mc.expect + ' / 50' : 'not enough answers yet'));
    out.push('Chance of passing hazard perception (44+ of 75): ' + (F.hp ? pc(F.hp.chance) + ', expected about ' + F.hp.expect + ' / 75' : 'not enough hazard clips yet'));
    out.push('', 'Questions answered: ' + total + ' in all, ' + week + ' in the last 7 days. Streak: ' + P.streak() + (P.streak() === 1 ? ' day' : ' days') + ' (goal ' + S.goal + ' a day).');
    out.push('Lesson quizzes finished: ' + Object.keys(L).length + ' of ' + ((window.LESSONS || []).length || 23) + '.');
    out.push('Best full mock test: ' + (mock ? mock.score + ' / 50 (' + (mock.score >= 43 ? 'pass' : 'not a pass yet') + ')' : 'not taken yet') + '.');
    out.push('Hazard clips tried: ' + Object.keys(hp).length + ' of ' + (window.HP_COUNT || 18) + '.');
    if (weak.length) out.push('', 'Topics to work on: ' + weak.slice(0, 5).map(a => a.name + ' ' + pc(a.score)).join(', ') + '.');
    if (notYet.length) out.push('Not started: ' + notYet.map(a => a.name).join(', ') + '.');
    out.push('Badges: ' + B.filter(b => b.got).length + ' of ' + B.length + (B.some(b => b.got) ? ' (' + B.filter(b => b.got).map(b => b.name).join(', ') + ')' : '') + '.');
    return out.join('\n');
  },

  reset() { ['dt-lessons', 'dt-stats', 'dt-mistakes', 'dt-srs', 'dt-recent', 'dt-days', 'dt-mock-best', 'dt-mock-now', 'dt-signs-now', 'dt-hp-best', 'dt-signs-best', 'dt-hp-scores', 'dt-badges', 'dt-saved'].forEach(k => localStorage.removeItem(k)); },
};
/* tell the learner about a new badge with a small toast */
let timer = 0;
P.soon = () => { clearTimeout(timer); timer = setTimeout(P.announce, 900); };
P.announce = () => {
  const fresh = P.newBadges(); if (!fresh.length || !document.body) return;
  const t = document.createElement('a'); t.className = 'badge-toast'; t.href = (location.pathname.indexOf('/lessons/') >= 0 ? '../' : '') + 'index.html#badges';
  t.innerHTML = fresh.map(b => `<div class="bt-row"><span class="bt-i">${b.icon}</span><span><b>Badge earned: ${b.name}</b><small>${b.how}</small></span></div>`).join('');
  document.body.append(t); requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 5000);
};
window.addEventListener('load', () => setTimeout(P.announce, 600));
})();
